import { env, runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { aiMark } from '../../web/leonardo-da-cringey/js/engine.js';
import { judgeArt, readVerdict, STRICT_STYLES } from '../src/core/judge';
import { dataUrl, png, raster } from '../src/core/png';
import { bookJudge, bookUnlimited, passOk, pruneJudge, returnJudge, SITE_UNITS } from '../src/db/judge';
import { pruneRounds, ROUND_DAYS } from '../src/db/rounds';
import { deletePlayer, mergePlayer } from '../src/db/stats';
import { type Msg, playersOf, room, type TestClient } from './helpers';

const GAME = 'leonardo-da-cringey';
interface Seat { id: string; name: string; uid: string | null; strokes: unknown[] }
interface Inner { timers: Record<string, number>; game: { challenges: boolean; ctx: { judgeArt: unknown; bookJudge: unknown; judgeLimits: boolean }; room: Record<string, unknown> & { players: Seat[]; judgeId: string } } }
const stub = (code: string) => env.ROOMS.get(env.ROOMS.idFromName(GAME + ':' + code));
const inside = <T>(code: string, fn: (r: Inner) => T) => runInDurableObject(stub(code), (o) => fn(o as unknown as Inner));
async function skip(code: string) {
  await inside(code, (i) => { i.timers.phase = Date.now() - 1; });
  await runDurableObjectAlarm(stub(code));
}
const line = (n: number, c = 0) => ({ c, w: 0, p: Array.from({ length: n * 2 }, (_, i) => 100 + i * 3) });
const at = (s: Msg) => ({ game: s.game, round: s.round });
const status = (c: TestClient, want: string, round?: number) => c.state((s) => s.status === want && (round === undefined || s.round === round));
interface Shown { name: string; mark: number; comment: string; best: boolean; loser: boolean; k: number; votes: number; second?: { asking: boolean; raised: boolean } }
const shown = (s: Msg) => s.entries as Shown[];

describe('Leonardo Da Cringey: AI judge', () => {
  it('keeps drawings private, reveals them worst first and names the Mona Loser', async () => {
    const { clients: [a, b], code } = await room(GAME, ['Ann', 'Bob']);
    b.send({ t: 'begin' });
    a.send({ t: 'begin' });
    const draw = await status(a, 'draw', 1);
    expect(typeof draw.word).toBe('string');
    const m = at(draw);
    a.send({ t: 'stroke', ...m, s: line(20) });
    a.send({ t: 'stroke', ...m, round: 9, s: line(20) });
    a.send({ t: 'stroke', ...m, s: { c: 77, w: 0, p: [1, 1] } });
    b.send({ t: 'stroke', ...m, s: line(2) });
    b.send({ t: 'stroke', ...m, s: line(5) });
    b.send({ t: 'undo', ...m });
    a.send({ t: 'done', ...m, on: true });
    const waiting = await b.state((s) => playersOf(s)[0].done === true);
    expect(JSON.stringify(waiting)).not.toContain('strokes');
    expect(b.msgs.some((x) => x.t === 'pile' || x.t === 'stroke')).toBe(false);
    b.send({ t: 'done', ...m, on: true });
    const pile = await b.next((x) => x.t === 'pile');
    expect((pile.items as unknown[][]).map((x) => x.length)).toEqual([1, 1]);
    const first = await status(b, 'show');
    expect(shown(first)).toHaveLength(1);
    expect(shown(first)[0].name).toBe('Bob');
    expect(shown(first)[0].comment).toMatch(/1 lines/);
    a.send({ t: 'next', ...m, shown: 1 });
    a.send({ t: 'next', ...m, shown: 1 });   // a double tap only counts once
    const second = await b.state((s) => s.status === 'show' && s.shown === 2);
    expect(shown(second)[1].name).toBe('Ann');
    await skip(code);
    const board = await status(b, 'board');
    expect(shown(board).map((e) => [e.name, e.best, e.loser])).toEqual([['Bob', false, true], ['Ann', true, false]]);
    expect(playersOf(board).map((p) => p.score)).toEqual([shown(board)[1].mark, shown(board)[0].mark]);
  });

  it('lets a player challenge once a game; the second mark can only help', async () => {
    const { clients: [a, b], code } = await room(GAME, ['Ann', 'Bob']);
    await inside(code, (i) => { i.game.challenges = true; });   // switched off for now, still working
    a.send({ t: 'begin' });
    const m = at(await status(a, 'draw'));
    a.send({ t: 'stroke', ...m, s: line(5) });
    b.send({ t: 'stroke', ...m, s: line(8) });
    await b.next((x) => x.t === 'state');
    await skip(code);
    await status(a, 'show');
    await skip(code);
    await skip(code);
    const board = await status(a, 'board');
    expect(board.canChallenge).toBe(true);
    const before = shown(board).find((e) => e.name === 'Ann')!.mark;
    await inside(code, (i) => { i.game.ctx.judgeArt = async () => ({ likeness: 90, effort: 90, charm: 90, bribe: false, comment: 'Better than my own face.' }); });
    a.send({ t: 'challenge', ...m });
    a.send({ t: 'challenge', ...m });
    const after = await a.state((s) => s.status === 'board' && shown(s).some((e) => e.second && !e.second.asking));
    const mine = shown(after).find((e) => e.name === 'Ann')!;
    expect(mine.second!.raised).toBe(true);
    expect(mine.mark).toBeGreaterThan(before);
    expect(mine.best).toBe(true);
    expect(playersOf(after)[0].score).toBe(mine.mark);
    expect(after.canChallenge).toBe(false);
  });

  it('asks the players when the judge does not answer, and marks nothing with two players', async () => {
    const three = await room(GAME, ['Ann', 'Bob', 'Cat']);
    const break_ = (code: string) => inside(code, (i) => { i.game.ctx.judgeArt = async () => { throw new Error('out of units'); }; });
    await break_(three.code);
    three.clients[0].send({ t: 'begin' });
    const m = at(await status(three.clients[0], 'draw'));
    for (const c of three.clients) c.send({ t: 'stroke', ...m, s: line(6) });
    for (const c of three.clients) c.send({ t: 'done', ...m, on: true });
    const vote = await status(three.clients[0], 'vote');
    expect(vote.fainted).toBe(true);

    const two = await room(GAME, ['Dan', 'Eve']);
    await break_(two.code);
    two.clients[0].send({ t: 'begin' });
    const n = at(await status(two.clients[0], 'draw'));
    for (const c of two.clients) c.send({ t: 'stroke', ...n, s: line(6) });
    for (const c of two.clients) c.send({ t: 'done', ...n, on: true });
    const show = await status(two.clients[0], 'show');
    expect(shown(show)[0]).toMatchObject({ mark: 0, comment: expect.stringMatching(/fainted/) });
  });

  it('plays to the end, saves the game with names, remembers the words and returns unused units', async () => {
    const { clients: [a, b], code } = await room(GAME, ['Ann', 'Bob']);
    await inside(code, (i) => { i.game.ctx.judgeLimits = true; });
    await inside(code, (i) => { i.game.room.players[0].uid = 'host1'; });
    a.send({ t: 'begin' });
    for (let r = 1; r <= 5; r++) {
      const m = at(await status(a, 'draw', r));
      a.send({ t: 'stroke', ...m, s: line(12) });
      b.send({ t: 'stroke', ...m, s: line(3) });
      a.send({ t: 'done', ...m, on: true });
      b.send({ t: 'done', ...m, on: true });
      await status(a, 'show', r);
      for (let i = 0; i < 3; i++) await skip(code);
    }
    const end = await status(a, 'result');
    expect(playersOf(end).map((p) => [p.bests, p.losers])).toEqual([[5, 0], [0, 5]]);
    const gallery = await b.next((x) => x.t === 'gallery');
    expect(gallery.items).toHaveLength(10);
    await expect.poll(async () => (await env.DB.prepare("SELECT winner FROM matches WHERE game = ?").bind(GAME).first<{ winner: string }>())?.winner).toBe('Ann');
    await expect.poll(async () => (await env.DB.prepare("SELECT COUNT(*) n FROM seen_items WHERE game = ? AND player_id = 'u:host1'").bind(GAME).first<{ n: number }>())?.n).toBe(5);
    // 10 drawings of 8 units were used; the two challenges went back
    await expect.poll(async () => (await env.DB.prepare("SELECT SUM(used) used FROM judge_usage WHERE player_id = 'site'").first<{ used: number }>())?.used).toBe(80);
    a.send({ t: 'begin' });
    expect((await a.next((x) => x.t === 'toast')).text).toMatch(/one game a day/);
  });
});

describe('Leonardo Da Cringey: people judge', () => {
  it('gives every player a turn as the judge, who picks the word and marks unnamed drawings', async () => {
    const { clients, ids, code } = await room(GAME, ['Ann', 'Bob', 'Cat']);
    const [a, b, c] = clients;
    a.send({ t: 'settings', settings: { judge: 'human', seconds: 60 } });
    a.send({ t: 'begin' });
    const word = await status(a, 'word');
    expect(word.judge).toBe(ids[0]);
    expect(word.rounds).toBe(3);
    expect(word.choices).toHaveLength(3);
    const other = await status(b, 'word');
    expect(other).not.toHaveProperty('choices');
    expect(other).not.toHaveProperty('word');
    const m = at(word);
    b.send({ t: 'word', ...m, text: 'cheating' });
    a.send({ t: 'word', ...m, text: 'you gandu' });
    expect((await a.next((x) => x.t === 'toast')).text).toMatch(/another word/);
    a.send({ t: 'word', ...m, text: ' a tired  camel ' });
    expect((await status(b, 'draw')).word).toBe('a tired camel');
    a.send({ t: 'stroke', ...m, s: line(3) });
    b.send({ t: 'stroke', ...m, s: line(4) });
    c.send({ t: 'stroke', ...m, s: line(9) });
    b.send({ t: 'done', ...m, on: true });
    c.send({ t: 'done', ...m, on: true });
    const mark = await status(a, 'mark');
    expect(mark.count).toBe(2);
    expect(mark).not.toHaveProperty('entries');
    const pile = await a.next((x) => x.t === 'pile');
    const cat = (pile.items as { p: number[] }[][]).findIndex((s) => s[0].p.length === 18);
    b.send({ t: 'marks', ...m, marks: [10, 10] });
    a.send({ t: 'marks', ...m, marks: [11, 1] });
    a.send({ t: 'marks', ...m, marks: cat === 0 ? [9, 4] : [4, 9] });
    await status(a, 'show');
    await skip(code);
    await skip(code);
    const board = await status(a, 'board');
    expect(playersOf(board).map((p) => p.score)).toEqual([0, 40, 90]);
    expect(board.canChallenge).toBe(false);
    a.send({ t: 'next', ...m });
    expect((await status(a, 'word', 2)).judge).toBe(ids[1]);
    await skip(code);   // the judge says nothing: the first word is used
    expect((await status(a, 'draw', 2)).word).toBeTruthy();
  });

  it('counts votes, never for yourself, and needs three players', async () => {
    const pair = await room(GAME, ['Dan', 'Eve']);
    pair.clients[0].send({ t: 'settings', settings: { judge: 'vote', seconds: 0 } });
    pair.clients[0].send({ t: 'begin' });
    expect((await pair.clients[0].next((x) => x.t === 'toast')).text).toMatch(/3 players/);

    const { clients } = await room(GAME, ['Ann', 'Bob', 'Cat']);
    clients[0].send({ t: 'settings', settings: { judge: 'vote', seconds: 0 } });
    clients[0].send({ t: 'begin' });
    const m = at(await status(clients[0], 'draw'));
    for (const c of clients) c.send({ t: 'stroke', ...m, s: line(4) });
    for (const c of clients) c.send({ t: 'done', ...m, on: true });
    const views = await Promise.all(clients.map((c) => status(c, 'vote')));
    const mine = views.map((v) => v.mine as number);
    expect([...mine].sort()).toEqual([0, 1, 2]);
    clients[0].send({ t: 'vote', ...m, k: mine[0] });
    clients[0].send({ t: 'vote', ...m, k: mine[1] });
    clients[1].send({ t: 'vote', ...m, k: mine[2] });
    clients[2].send({ t: 'vote', ...m, k: mine[1] });
    await status(clients[0], 'show');
    clients[0].send({ t: 'next', ...m, shown: 1 });
    clients[0].send({ t: 'next', ...m, shown: 2 });
    clients[0].send({ t: 'next', ...m, shown: 3 });
    const board = await status(clients[0], 'board');
    expect(shown(board).map((e) => [e.name, e.mark, e.votes])).toEqual([['Ann', 0, 0], ['Cat', 50, 1], ['Bob', 100, 2]]);
  });

  it('gives a refreshed tab its drawing back', async () => {
    const { clients: [a, b], code } = await room(GAME, ['Ann', 'Bob']);
    a.send({ t: 'begin' });
    const m = at(await status(b, 'draw'));
    b.send({ t: 'stroke', ...m, s: line(4) });
    b.send({ t: 'done', ...m, on: true });
    await a.state((s) => playersOf(s)[1]?.done === true);
    const { TestClient: C } = await import('./helpers');
    const again = await C.open(`/${GAME}/ws?code=${code}`);
    again.join('Bob');
    const sheet = await again.next((x) => x.t === 'sheet');
    expect(sheet.strokes).toEqual([line(4)]);
  });
});

describe('Leonardo Da Cringey: the AI side', () => {
  it('limits a host to one game a day and the site to its allowance', async () => {
    const now = Date.UTC(2030, 0, 5, 12);
    expect(await bookJudge(env.DB, 'u:x', 600, now)).toBe('ok');
    expect(await bookJudge(env.DB, 'u:x', 600, now)).toBe('host');
    expect(await bookJudge(env.DB, 'u:x', 600, now + 86400000)).toBe('ok');
    expect(await bookJudge(env.DB, 'u:y', SITE_UNITS - 599, now)).toBe('site');
    expect(await bookJudge(env.DB, 'u:y', SITE_UNITS - 600, now)).toBe('ok');   // the refusal didn't cost them their game
    expect(await bookJudge(env.DB, 'u:z', 1, now)).toBe('site');
    await returnJudge(env.DB, 600, 'u:x', now);
    expect(await bookJudge(env.DB, 'u:x', 600, now)).toBe('ok');
    await pruneJudge(env.DB, now + 30 * 86400000);
    expect((await env.DB.prepare('SELECT COUNT(*) n FROM judge_usage WHERE day LIKE ?').bind('2030%').first<{ n: number }>())!.n).toBe(0);
  });

  it('counts the site limit over the last 24 hours, not since midnight', async () => {
    const late = Date.UTC(2032, 0, 5, 22);
    expect(await bookJudge(env.DB, 'u:a', SITE_UNITS - 100, late)).toBe('ok');
    expect(await bookJudge(env.DB, 'u:b', 200, late + 4 * 3600000)).toBe('site');   // a new day, but not 24 hours yet
    expect(await bookJudge(env.DB, 'u:b', 100, late + 4 * 3600000)).toBe('ok');
    expect(await bookJudge(env.DB, 'u:c', 200, late + 26 * 3600000)).toBe('ok');
  });

  it('lets a host with the secret code play without limits or an account', async () => {
    const secret = 'grumpy-old-master';
    expect(['grumpy-old-master', 'grumpy-old-mastex', 'grumpy', '', null, 7].map((c) => passOk(secret, c))).toEqual([true, false, false, false, false, false]);
    expect(passOk(undefined, '')).toBe(false);
    expect(passOk('', '')).toBe(false);
    expect(passOk('short', 'short')).toBe(false);
    const now = Date.UTC(2031, 0, 5);
    expect(await bookJudge(env.DB, 'u:other', SITE_UNITS, now)).toBe('ok');
    expect(await bookUnlimited(env.DB, 600, now)).toBe('ok');
    expect((await env.DB.prepare("SELECT SUM(used) used FROM judge_usage WHERE day LIKE '2031-01-05%' AND player_id = 'site'").first<{ used: number }>())!.used).toBe(SITE_UNITS + 600);

    const { clients: [a, b], code } = await room(GAME, ['Ann', 'Bob']);
    await inside(code, (i) => { i.game.ctx.judgeLimits = true; });
    a.send({ t: 'pass', code: 'wrong-code-here!' });
    expect((await a.next((x) => x.t === 'pass')).ok).toBe(false);
    // Today's games are used up for everybody else (SITE_UNITS above is another day)
    await inside(code, (i) => { i.game.ctx.bookJudge = async (_h: string, _u: number, unlimited: boolean) => (unlimited ? 'ok' : 'host'); });
    a.send({ t: 'begin' });
    expect((await a.next((x) => x.t === 'toast')).text).toMatch(/free game/);
    a.send({ t: 'pass', code: 'test-judge-pass' });
    expect((await a.next((x) => x.t === 'pass')).ok).toBe(true);
    a.drain();
    b.drain();
    a.send({ t: 'begin' });
    const seen = await status(b, 'draw');
    expect(JSON.stringify([seen, ...b.msgs])).not.toMatch(/"pass"|test-judge-pass/);
  });

  it('asks again when the joke was out of bounds', async () => {
    const say = (comment: string) => ({ response: JSON.stringify({ likeness: 40, effort: 40, charm: 40, bribe: false, comment }) });
    const lines = ['A lion having a seizure.', 'A sausage with ambition.'];
    const AI = { run: async () => say(lines.shift()!) };
    expect((await judgeArt({ AI } as never, 'savage', 'cat', [{ c: 0, w: 0, p: [1, 1] }], '')).comment).toBe('A sausage with ambition.');
  });

  it('gives a guest one game a day, then offers signing in', async () => {
    const { clients: [a, , c], code } = await room(GAME, ['Ann', 'Bob', 'Cat']);
    await inside(code, (i) => { i.game.ctx.judgeLimits = true; });
    a.send({ t: 'begin' });
    await status(a, 'draw');
    await inside(code, (i) => { i.game.room.status = 'lobby'; });
    a.send({ t: 'begin' });
    expect((await a.next((x) => x.t === 'toast')).text).toMatch(/Sign in with Google for one more/);
    expect(a.msgs.some((x) => x.t === 'offer-signin')).toBe(true);
    expect(c.msgs.some((x) => x.t === 'offer-signin')).toBe(false);
    await inside(code, (i) => { i.game.room.players[0].uid = 'ann-now-signed-in'; });
    a.drain();
    a.send({ t: 'begin' });
    await status(a, 'draw');
  });

  it('asks the judge in the mood the host picked', async () => {
    const { clients: [a, b], code } = await room(GAME, ['Ann', 'Bob']);
    const asked: string[][] = [];
    await inside(code, (i) => { i.game.ctx.judgeArt = async (who: string, _w: string, _s: unknown, style: string) => { asked.push([who, style]); return { faults: 5, parts: 6, likeness: 50, effort: 50, charm: 50, bribe: false, comment: 'Hm.' }; }; });
    b.send({ t: 'settings', settings: { mood: 'strict' } });
    a.send({ t: 'settings', settings: { mood: 'kind' } });
    a.send({ t: 'settings', settings: { mood: 'strict' } });
    const lobby = await b.state((s) => (s.settings as { mood: string }).mood === 'strict');
    expect(lobby.settings).toEqual({ judge: 'ai', mood: 'strict', seconds: 120 });
    a.send({ t: 'begin' });
    const m = at(await status(a, 'draw'));
    a.send({ t: 'stroke', ...m, s: line(5) });
    a.send({ t: 'done', ...m, on: true });
    b.send({ t: 'done', ...m, on: true });
    await status(a, 'show');
    await skip(code);
    const board = await status(a, 'board').catch(async () => { await skip(code); return status(a, 'board'); });
    expect(shown(board).find((e) => e.name === 'Ann')).toMatchObject({ faults: 5, mark: aiMark({ faults: 5, parts: 6, likeness: 50, effort: 50, charm: 50 }) });
    expect(asked).toHaveLength(1);
    expect(asked[0][0]).toBe('strict');
    expect(STRICT_STYLES).toContain(asked[0][1]);
  });

  it('takes a point off for a bribe, and a challenge does not win it back', async () => {
    const { clients: [a, b], code } = await room(GAME, ['Ann', 'Bob']);
    await inside(code, (i) => { i.game.ctx.judgeArt = async () => ({ parts: 6, likeness: 50, effort: 50, charm: 50, bribe: true, comment: 'Shameless.' }); });
    const fined = aiMark({ parts: 6, likeness: 50, effort: 50, charm: 50 }) - 10;
    await inside(code, (i) => { i.game.challenges = true; });
    a.send({ t: 'begin' });
    const m = at(await status(a, 'draw'));
    for (const c of [a, b]) {
      c.send({ t: 'stroke', ...m, s: line(5) });
      c.send({ t: 'done', ...m, on: true });
    }
    await status(a, 'show');
    await skip(code);
    await skip(code);
    const board = await status(a, 'board');
    expect(shown(board)[0].mark).toBe(fined);
    a.send({ t: 'challenge', ...m });
    const after = await a.state((s) => s.status === 'board' && shown(s).some((e) => e.second && !e.second.asking));
    expect(shown(after).map((e) => e.mark)).toEqual([fined, fined]);
  });

  it('draws the PNG itself from the lines', async () => {
    const strokes = [{ c: 1, w: 1, p: [100, 100, 300, 100] }, { c: 9, w: 1, p: [200, 100] }];
    const px = raster(strokes);
    const get = (x: number, y: number) => px[y * 801 + 1 + x];
    expect([get(100, 100), get(150, 104), get(150, 120), get(200, 100), get(300, 100)]).toEqual([1, 1, 9, 9, 1]);
    const bytes = await png(strokes);
    expect([...bytes.slice(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
    expect(bytes.length).toBeLessThan(20000);
    expect(dataUrl(bytes)).toMatch(/^data:image\/png;base64,iVBOR/);
  });

  it('reads both answer shapes, refuses rubbish and tries once more', async () => {
    const good = '{"sees":"a cat","likeness":61,"effort":120,"charm":-4,"bribe":false,"comment":"Fine\\nwhiskers <b>."}';
    expect(readVerdict({ choices: [{ message: { content: 'Sure! ' + good } }] })).toMatchObject({ likeness: 61, effort: 100, charm: 0, comment: 'Fine whiskers b .' });
    expect(readVerdict({ response: JSON.parse(good) }).likeness).toBe(61);
    expect(readVerdict({ response: good.replace(':61', ': 08') }).likeness).toBe(8);
    expect(readVerdict({ response: good.replace('"likeness"', '"faults":14,"likeness"') }).faults).toBe(10);
    expect(readVerdict({ response: good })).not.toHaveProperty('faults');
    expect(readVerdict({ response: good }).parts).toBe(0);
    expect(readVerdict({ response: good.replace('"likeness"', '"parts":40,"likeness"') }).parts).toBe(15);
    expect(readVerdict({ response: good.replace('whiskers', 'shit') }).comment).toBe('Words fail me. So did the drawing.');
    for (const unkind of ['Drawn by a cripple.', 'It is having a seizure.']) expect(readVerdict({ response: good.replace(/Fine.*?\./, unkind) }).comment).toBe('Words fail me. So did the drawing.');
    expect(readVerdict({ response: good.replace(/Fine.*?\./, 'Blind as a mole.') }).comment).toBe('Blind as a mole.');
    for (const bad of [null, {}, { response: 'no' }, { response: '{"comment":"x"}' }]) expect(() => readVerdict(bad)).toThrow();
    let calls = 0;
    const seen: { model: string; input: { messages: { content: unknown }[] } }[] = [];
    const AI = { run: async (model: string, input: never) => { seen.push({ model, input }); if (!calls++) throw new Error('busy'); return { response: good }; } };
    const verdict = await judgeArt({ AI, DB: env.DB } as never, 'savage', 'cat', [{ c: 0, w: 0, p: [1, 1] }], 'Style.');
    expect(verdict.likeness).toBe(61);
    expect(calls).toBe(2);
    expect(seen[0].model).toContain('gemma');
    expect(JSON.stringify(seen[1].input)).toContain('The word is: cat. Style');
  });
});

describe('Leonardo Da Cringey: the players’ picks', () => {
  /** One round to the board: everybody named in `drawers` draws a line, the longer the better the mark. */
  async function toBoard(names: string[], drawers = names) {
    const r = await room(GAME, names);
    await inside(r.code, (i) => i.game.room.players.forEach((p) => { p.uid = 'art-' + p.name; }));
    r.clients[0].send({ t: 'begin' });
    const m = at(await status(r.clients[0], 'draw'));
    for (const [n, c] of r.clients.entries()) {
      if (drawers.includes(names[n])) c.send({ t: 'stroke', ...m, s: line(4 + n * 4) });
      c.send({ t: 'done', ...m, on: true });
    }
    await status(r.clients[0], 'show');
    for (let i = 0; i < names.length; i++) await skip(r.code);
    return { ...r, m };
  }
  const k = (s: Msg, name: string) => shown(s).find((e) => e.name === name)!.k as number;
  const count = async (table: string, where = '1') => (await env.DB.prepare(`SELECT COUNT(*) n FROM ${table} WHERE ${where}`).first<{ n: number }>())!.n;

  it('offers no challenge, takes one changeable pick each, never your own, and saves the round without names', async () => {
    await env.DB.batch(['cringey_rounds', 'cringey_drawings'].map((t) => env.DB.prepare(`DELETE FROM ${t}`)));   // other tests play rounds too
    const { clients: [a, b, c], code, m } = await toBoard(['Ann', 'Bob', 'Cat']);
    const board = await status(a, 'board');
    expect(board.canChallenge).toBe(false);
    a.send({ t: 'challenge', ...m });
    expect((board.fairChoices as number[]).sort()).toEqual([k(board, 'Bob'), k(board, 'Cat')].sort());
    expect(board.fair).toBe(-1);
    for (const key of ['scores', 'owner', 'strokes']) expect(shown(board)[0]).not.toHaveProperty(key);
    a.send({ t: 'fair', ...m, k: k(board, 'Ann') });
    a.send({ t: 'fair', ...m, k: 99 });
    a.send({ t: 'fair', ...m, k: k(board, 'Cat') });
    a.send({ t: 'fair', ...m, k: k(board, 'Bob') });
    c.send({ t: 'fair', ...m, k: k(board, 'Bob') });
    expect((await a.state((s) => s.fair === k(board, 'Bob'))).fair).toBe(k(board, 'Bob'));
    expect((await c.state((s) => (s.fair as number) >= 0)).fair).toBe(k(board, 'Bob'));
    expect((await b.state((s) => s.status === 'board')).fair).toBe(-1);   // nobody sees another player's pick
    await skip(code);
    await expect.poll(() => count('cringey_rounds')).toBe(1);
    const round = (await env.DB.prepare('SELECT * FROM cringey_rounds').first<Record<string, unknown>>())!;
    expect(round).toMatchObject({ mood: 'savage', word: board.word });
    expect(JSON.parse(round.picks as string)).toEqual([[k(board, 'Ann'), k(board, 'Bob')], [k(board, 'Cat'), k(board, 'Bob')]]);
    const { results } = await env.DB.prepare('SELECT * FROM cringey_drawings ORDER BY k').all<Record<string, unknown>>();
    expect(results).toHaveLength(3);
    expect(JSON.parse(results[0].scores as string)).toMatchObject({ likeness: expect.any(Number), parts: expect.any(Number) });
    expect(JSON.parse(results[0].strokes as string)[0].p.length).toBeGreaterThan(2);
    for (const name of ['Ann', 'Bob', 'Cat']) expect(JSON.stringify([round, results.map(({ player_id: _p, ...d }) => d)])).not.toContain(name);

    // Delete my data takes that player's drawing, a guest's drawings follow them to their account, and old rounds go
    await deletePlayer(env.DB, ['u:art-Ann']);
    expect(await count('cringey_drawings')).toBe(2);
    await mergePlayer(env.DB, 'u:art-Bob', 'u:art-new');
    expect(await count('cringey_drawings', "player_id = 'u:art-new'")).toBe(1);
    await pruneRounds(env.DB, Date.now() + (ROUND_DAYS - 1) * 86400000);
    expect(await count('cringey_rounds')).toBe(1);
    await pruneRounds(env.DB, Date.now() + (ROUND_DAYS + 1) * 86400000);
    expect(await count('cringey_rounds') + await count('cringey_drawings')).toBe(0);
  });

  it('asks nobody with only two drawings to compare, and saves nothing people judged', async () => {
    const { clients: [a, , c] } = await toBoard(['Ann', 'Bob', 'Cat'], ['Ann', 'Bob']);
    expect((await status(a, 'board')).fairChoices).toEqual([]);
    expect((await status(c, 'board')).fairChoices).toHaveLength(2);   // Cat drew nothing, so has two to choose from
    const before = await count('cringey_rounds');
    const vote = await room(GAME, ['Dan', 'Eve', 'Fay']);
    vote.clients[0].send({ t: 'settings', settings: { judge: 'vote' } });
    vote.clients[0].send({ t: 'begin' });
    const m = at(await status(vote.clients[0], 'draw'));
    for (const x of vote.clients) { x.send({ t: 'stroke', ...m, s: line(6) }); x.send({ t: 'done', ...m, on: true }); }
    await status(vote.clients[0], 'vote');
    for (let i = 0; i < 4; i++) await skip(vote.code);
    expect((await status(vote.clients[0], 'board')).fairChoices).toEqual([]);
    await skip(vote.code);
    await status(vote.clients[0], 'draw', 2);
    expect(await count('cringey_rounds')).toBe(before);
  });
});
