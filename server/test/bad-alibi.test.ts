import { env, runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { cleanComment, judgeStory, readRuling, roastStory } from '../src/core/story-judge';
import { bookStories, pruneJudge, SITE_UNITS, STORY_GAMES_A_DAY } from '../src/db/judge';
import type { Env } from '../src/env';
import { type Msg, playersOf, room, sleep, TestClient } from './helpers';

const GAME = 'bad-alibi';
interface Inner {
  timers: Record<string, number>;
  game: { ctx: { judgeStory: unknown; roastStory: unknown; bookStories: unknown; returnJudge: unknown; judgeLimits: boolean }; room: Record<string, unknown> & { plot: unknown[]; pairs: unknown[] } };
}
const stub = (code: string) => env.ROOMS.get(env.ROOMS.idFromName(GAME + ':' + code));
const inside = <T>(code: string, fn: (r: Inner) => T) => runInDurableObject(stub(code), (o) => fn(o as unknown as Inner));
async function skip(code: string) {
  await inside(code, (i) => { i.timers.phase = Date.now() - 1; });
  await runDurableObjectAlarm(stub(code));
}
const status = (c: TestClient, want: string, more: (s: Msg) => boolean = () => true) => c.state((s) => s.status === want && more(s));
const at = (s: Msg) => ({ game: s.game, round: s.round, q: s.q });
const scores = (s: Msg) => Object.fromEntries(playersOf(s).map((p) => [p.name, p.score]));

/** A game of `names`, in its first crime: who is who, and how to play a question. */
async function start(names = ['Ann', 'Bob', 'Cat'], prepare: (i: Inner) => void = () => {}) {
  const made = await room(GAME, names);
  const { clients, ids, code } = made;
  await inside(code, prepare);
  clients[0].send({ t: 'begin' });
  const first = await status(clients[0], 'crime');
  const [x, y] = (first.suspects as string[]).map((id) => clients[ids.indexOf(id)]);
  const detectives = clients.filter((c) => c !== x && c !== y);
  const asker = (s: Msg) => clients[ids.indexOf(s.asker as string)];
  /** One question with these answers, up to the moment both are in. */
  const question = async (a: string, b: string, text = 'What colour was the goat?') => {
    const s = await status(x, 'ask');
    asker(s).send({ t: 'ask', ...at(s), text });
    const open = await status(y, 'answer', (m) => m.q === s.q);
    x.send({ t: 'answer', ...at(open), text: a });
    y.send({ t: 'answer', ...at(open), text: b });
  };
  return { ...made, first, x, y, detectives, d: detectives[0], question };
}

describe('Bad Alibi', () => {
  it('keeps the plot and the answers secret, scores matches and gives everyone each role', async () => {
    const { code, clients: [a, b, c], ids, first, x, y, d, question } = await start();
    expect(first.evidence).toHaveLength(3);
    expect(first.rounds).toBe(3);
    await skip(code);
    const plotting = await status(x, 'plot');
    x.send({ t: 'plot', ...at(plotting), text: 'We say the goat is called Sheru' });
    d.send({ t: 'plot', ...at(plotting), text: 'let me in' });
    const heard = await status(y, 'plot', (s) => (s.plot as unknown[]).length > 0);
    expect((heard.plot as Array<{ text: string }>).map((l) => l.text)).toEqual(['We say the goat is called Sheru']);
    expect(heard).not.toHaveProperty('hints');
    const prep = await status(d, 'plot');
    expect((prep.hints as string[]).length).toBeGreaterThan(5);
    expect(prep.mineToAsk).toEqual([0, 1, 2]);
    for (const p of [x, y, d]) p.send({ t: 'ready', ...at(plotting), on: true });
    const asking = await status(x, 'ask');
    expect(asking).not.toHaveProperty('plot');
    await inside(code, (i) => expect(i.game.room.plot).toEqual([]));
    expect(JSON.stringify(d.msgs)).not.toContain('Sheru');

    // Only the detective asks; one answer never shows before the other is in
    x.send({ t: 'ask', ...at(asking), text: 'How are we?' });
    d.send({ t: 'ask', ...at(asking), text: 'What was the goat’s name?' });
    const open = await status(y, 'answer');
    expect(open.question).toBe('What was the goat’s name?');
    d.send({ t: 'answer', ...at(open), text: 'I am not a suspect' });
    x.send({ t: 'answer', ...at(open), text: 'Sheru' });
    const half = await status(y, 'answer', (s) => (s.answered as boolean[]).includes(true));
    expect(JSON.stringify(half)).not.toContain('Sheru');
    expect((await status(x, 'answer', (s) => s.mine !== undefined)).mine).toBe('Sheru');
    x.send({ t: 'answer', ...at(open), text: 'Changed my mind' });
    y.send({ t: 'answer', ...at(open), text: 'sheru!' });
    const ruled = await status(d, 'ruling');
    expect((ruled.answers as string[]).map((t) => t.toLowerCase().replace('!', ''))).toEqual(['sheru', 'sheru']);
    expect((ruled.statements as Array<{ match: boolean }>)[0].match).toBe(true);

    a.send({ t: 'next', ...at(ruled), phase: 'ruling' });
    a.send({ t: 'next', ...at(ruled), phase: 'ruling' });   // a double tap counts once
    await question('White', 'Brown with spots');
    await status(d, 'ruling', (s) => s.q === 1);
    await skip(code);
    await question('I don’t remember', 'I don’t remember');
    await status(d, 'ruling', (s) => s.q === 2);
    await skip(code);
    const verdict = await status(d, 'verdict', (s) => Boolean(s.roast));
    expect((verdict.statements as Array<{ match: boolean }>).map((s) => s.match)).toEqual([true, false, false]);
    const points = playersOf(verdict).map((p) => [p.id, p.score]);
    expect(Object.fromEntries(points)).toEqual(Object.fromEntries(ids.map((id, i) => [id, [a, b, c][i] === d ? 2 : 1])));

    // Everybody is the detective once in three rounds
    const faced = new Set([ids.find((id) => !(first.suspects as string[]).includes(id))]);
    for (let round = 2; round <= 3; round++) {
      await skip(code);
      const s = await status(a, 'crime', (m) => m.round === round);
      expect(s.crime).not.toBe(first.crime);
      faced.add(ids.find((id) => !(s.suspects as string[]).includes(id)));
      await inside(code, (i) => { i.game.room.status = 'verdict'; });
    }
    expect(faced.size).toBe(3);
    await skip(code);
    await status(a, 'result');
    await sleep(100);
    const seen = await env.DB.prepare('SELECT COUNT(DISTINCT item) AS n FROM seen_items WHERE game = ?1').bind(GAME).first<{ n: number }>();
    expect(seen!.n).toBe(3);
    const stat = await env.DB.prepare("SELECT SUM(value) AS n FROM player_stats WHERE game = ?1 AND stat = 'points'").bind(GAME).first<{ n: number }>();
    expect(stat!.n).toBe(4);
  });

  it('borrows a question for a silent detective, and counts silence as a mismatch', async () => {
    const { code, x, y, d } = await start();
    await skip(code);
    const prep = await status(d, 'plot');
    await skip(code);
    await status(x, 'ask');
    await skip(code);
    const open = await status(x, 'answer');
    expect(prep.hints).toContain(open.question);
    x.send({ t: 'answer', ...at(open), text: 'Ali' });
    await status(y, 'answer', (s) => (s.answered as boolean[]).includes(true));
    await skip(code);
    const ruled = await status(d, 'ruling');
    expect((ruled.statements as Array<{ match: boolean }>)[0].match).toBe(false);
    expect(ruled.answers).toContain(null);
  });

  it('asks the AI about different words, and the detectives when it does not answer', async () => {
    const { code, x, d, question } = await start(undefined, (i) => {
      i.game.ctx.judgeStory = async (h: { answers: string[] }) => {
        if (h.answers.includes('broken')) throw new Error('out of units');
        return { match: true, comment: 'Close enough.' };
      };
      i.game.ctx.roastStory = async () => { throw new Error('out of units'); };
    });
    await skip(code);
    await skip(code);
    await question('9 pm', 'around nine');
    const ruled = await status(d, 'ruling');
    expect(ruled.comment).toBe('Close enough.');
    expect((ruled.statements as Array<{ match: boolean }>)[0].match).toBe(true);
    await skip(code);
    await question('broken', 'bust');
    const asked = await status(d, 'rule');
    expect(asked.answers).toContain('broken');
    x.send({ t: 'rule', ...at(asked), match: true });   // suspects have no say
    d.send({ t: 'rule', ...at(asked), match: false });
    const second = await status(d, 'ruling', (s) => s.q === 1);
    expect((second.statements as Array<{ match: boolean }>)[1].match).toBe(false);
    await skip(code);
    await question('same', 'same');
    await status(d, 'ruling', (s) => s.q === 2);
    await skip(code);
    expect((await status(d, 'verdict', (s) => Boolean(s.roast))).roast).toMatch(/goat/);   // the standby line for 2 of 3
  });

  it('starts without the AI when its allowance is used up, and returns what a game did not use', async () => {
    const back: number[] = [];
    const none = await start(undefined, (i) => { Object.assign(i.game.ctx, { judgeLimits: true, bookStories: async () => false }); });
    expect(none.first.noAi).toBe(true);
    await skip(none.code);
    await skip(none.code);
    await none.question('9 pm', 'around nine');
    expect((await status(none.d, 'rule')).noAi).toBe(true);

    const some = await start(undefined, (i) => {
      Object.assign(i.game.ctx, { judgeLimits: true, bookStories: async (_h: string, units: number) => { back.push(units); return true; }, returnJudge: async (units: number) => { back.push(units); } });
    });
    await skip(some.code);
    await skip(some.code);
    await some.question('9 pm', 'around nine');
    await status(some.d, 'ruling');
    await inside(some.code, (i) => { i.game.room.pairs = []; i.game.room.status = 'verdict'; });
    await skip(some.code);
    await status(some.d, 'result');
    expect(back).toEqual([96, 88]);
  });

  it('shares the questions between two detectives and calls a round off when a suspect leaves', async () => {
    const { code, x, y, detectives: [d, e] } = await start(['Ann', 'Bob', 'Cat', 'Dan']);
    await skip(code);
    const [p, q] = [await status(d, 'plot'), await status(e, 'plot')];
    expect([...(p.mineToAsk as number[]), ...(q.mineToAsk as number[])].sort()).toEqual([0, 1, 2]);
    await skip(code);
    await skip(code);
    const open = await status(d, 'answer');
    x.send({ t: 'answer', ...at(open), text: 'Ali' });
    y.close();
    await status(d, 'answer', (s) => playersOf(s).some((m) => !m.connected));
    await skip(code);
    const off = await status(d, 'verdict');
    expect(off.off).toBeTruthy();
    expect(Object.values(scores(off))).toEqual([0, 0, 0, 0]);
  });

  it('waits for a player who drops out between rounds and keeps a suspect’s seat through a refresh', async () => {
    const { code, clients, first, ids } = await start();
    const i = clients.findIndex((_, n) => (first.suspects as string[]).includes(ids[n]) && n > 0);
    const name = playersOf(first)[i].name as string;
    const other = clients.find((_, n) => n !== i)!;
    await skip(code);
    const again = await TestClient.open(`/${GAME}/ws?code=${code}`);
    again.join(name);
    const back = await status(again, 'plot');
    expect(back.plot).toEqual([]);
    again.close();
    await other.state((s) => playersOf(s)[i]?.connected === false);
    await inside(code, (r) => { r.game.room.status = 'verdict'; });
    await skip(code);
    await status(other, 'pause');
    const third = await TestClient.open(`/${GAME}/ws?code=${code}`);
    third.join(name);
    expect((await status(third, 'crime')).round).toBe(2);
  });
});

describe('Bad Alibi: time limits', () => {
  it('lets only the host choose, and has no "no limit" with strangers around', async () => {
    const { clients: [a, b] } = await room(GAME, ['Ann', 'Bob', 'Cat']);
    b.send({ t: 'settings', settings: { plot: 300 } });
    a.send({ t: 'settings', settings: { plot: 0, ask: 120, answer: 7 } });
    const set = await b.state((s) => (s.settings as Msg).plot !== 60);
    expect(set.settings).toMatchObject({ length: 'quick', plot: 0, ask: 120, answer: 30, result: 8 });
    a.send({ t: 'public', on: true });
    expect((await b.state((s) => s.public === true)).settings).toMatchObject({ plot: 300, ask: 120 });
    a.send({ t: 'public', on: false });
    expect((await b.state((s) => s.public === false && (s.settings as Msg).plot === 0)).settings).toMatchObject({ plot: 0 });
  });

  it('uses the time the host chose for each step', async () => {
    const { code, x, d, question } = await start(undefined, (i) => { i.game.room.settings = { length: 'quick', plot: 180, ask: 120, answer: 60, result: 30 }; });
    await skip(code);
    expect((await status(x, 'plot')).endsIn).toBeGreaterThan(170000);
    await skip(code);
    const asking = await status(d, 'ask');
    expect(asking.endsIn).toBeGreaterThan(110000);
    await question('same', 'same');
    expect((await status(d, 'answer')).endsIn).toBeGreaterThan(50000);
    const ruled = await status(d, 'ruling');
    expect(ruled.endsIn).toBeGreaterThan(25000);
    expect(ruled.open).toBe(false);
  });

  it('with no limit waits for the players, and moves on without one who is away', async () => {
    const { code, clients, ids, x, y, d, first } = await start(undefined, (i) => { i.game.room.settings = { length: 'quick', plot: 0, ask: 0, answer: 0, result: 0 }; });
    await skip(code);
    const plotting = await status(d, 'plot');
    expect(plotting.open).toBe(true);
    d.send({ t: 'skip', ...at(plotting), phase: 'plot' });   // nobody is away
    d.send({ t: 'ready', ...at(plotting), on: true });
    x.send({ t: 'ready', ...at(plotting), on: true });
    await status(d, 'plot', (s) => playersOf(s).filter((p) => p.ready).length === 2);
    y.send({ t: 'ready', ...at(plotting), on: true });
    const asking = await status(d, 'ask');
    d.send({ t: 'ask', ...at(asking), text: 'Who was driving?' });
    const open = await status(x, 'answer');
    expect(open.endsIn).toBeGreaterThan(600000);
    x.send({ t: 'answer', ...at(open), text: 'Ali' });
    d.send({ t: 'skip', ...at(open), phase: 'answer' });
    await status(d, 'answer', (s) => (s.answered as boolean[]).includes(true));
    expect(d.msgs.some((m) => m.status === 'verdict')).toBe(false);
    y.close();
    const gone = await status(d, 'answer', (s) => (s.stuck as string[]).length > 0);
    const name = playersOf(first).find((p) => p.id === ids[clients.indexOf(y)])!.name;
    expect(gone.stuck).toEqual([name]);
    d.send({ t: 'skip', ...at(open), phase: 'answer' });
    expect((await status(d, 'verdict')).off).toBe(name);
  });
});

describe('the story judge', () => {
  it('reads rulings, refuses broken ones and drops unkind jokes', () => {
    const say = (content: string) => ({ choices: [{ message: { content } }] });
    expect(readRuling(say('Sure: {"means":["a","b"],"match":true,"comment":"Two <b>men</b>, one goat."}'))).toEqual({ match: true, comment: 'Two b men /b , one goat.' });
    expect(() => readRuling(say('{"match":"yes"}'))).toThrow();
    expect(() => readRuling(say('no idea'))).toThrow();
    expect(cleanComment('What a retarded plan')).toBe('');
    expect(cleanComment('word '.repeat(80)).length).toBeLessThanOrEqual(200);
  });

  it('sends who said what, and tries twice', async () => {
    const sent: Array<{ messages: Array<{ content: string }> }> = [];
    const AI = { run: async (_m: string, input: never) => { sent.push(input); if (sent.length === 1) throw new Error('busy'); return { response: { match: false, comment: 'No.' } }; } };
    const ruling = await judgeStory({ AI } as unknown as Env, { crime: 'c', evidence: ['e'], question: 'Whose shoe?', suspects: ['Ann', 'Bob'], answers: ['mine', 'mine'] });
    expect(ruling.match).toBe(false);
    expect(sent).toHaveLength(2);
    expect(JSON.parse(sent[1].messages[1].content).answers).toEqual([{ suspect: 'Ann', answer: 'mine' }, { suspect: 'Bob', answer: 'mine' }]);
    await expect(roastStory({ AI: { run: async () => ({ response: '{}' }) } } as unknown as Env, 'c', ['A', 'B'], [])).rejects.toThrow();
  });

  it('counts its games apart from Leonardo’s, under the same site ceiling', async () => {
    const now = Date.UTC(2031, 5, 1, 12);
    for (let n = 0; n < STORY_GAMES_A_DAY; n++) expect(await bookStories(env.DB, 'g:host', 10, now)).toBe(true);
    expect(await bookStories(env.DB, 'g:host', 10, now)).toBe(false);
    expect(await bookStories(env.DB, 'g:other', SITE_UNITS, now)).toBe(false);
    expect(await bookStories(env.DB, 'g:host', 10, now + 86400000)).toBe(true);
    await pruneJudge(env.DB, now + 30 * 86400000);
    expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM judge_usage').first<{ n: number }>())!.n).toBe(0);
  });

  it('has 200 complete cases', async () => {
    const { results } = await env.DB.prepare('SELECT id, crime, evidence, questions FROM alibi_cases WHERE active = 1')
      .all<{ id: string; crime: string; evidence: string; questions: string }>();
    expect(results).toHaveLength(200);
    expect(new Set(results.map((c) => c.crime)).size).toBe(200);
    for (const c of results) {
      for (const list of [c.evidence, c.questions]) expect(list.split('|').map((x) => x.trim()).filter(Boolean), c.id).toHaveLength(3);
      expect(c.questions.split('|').every((q) => q.endsWith('?')), c.id).toBe(true);
    }
  });
});
