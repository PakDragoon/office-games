import { env, runDurableObjectAlarm, runInDurableObject, SELF } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { TestClient, type Msg } from './helpers';
import { QUESTIONS } from '../src/data/liar-numbers.js';
import { deletePlayer, mergePlayer } from '../src/db/stats';
import { pruneSeen } from '../src/db/items';

// The Liar's Numbers: questions remembered per player and per crew across rooms (mostly new ones,
// sometimes one of the least recently seen), and 👍/👎 on the result screen
const BASE = 'https://play.test';
const GAME = 'the-liar:numbers';
const stub = (code: string) => env.ROOMS.get(env.ROOMS.idFromName(`the-liar:${code}`));
type AnyRoom = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const inside = <T>(code: string, fn: (i: AnyRoom, room: AnyRoom) => T): Promise<T> =>
  runInDurableObject(stub(code), (i) => fn(i as AnyRoom, (i as AnyRoom).game.room));
const rows = async (sql: string, ...args: unknown[]) => (await env.DB.prepare(sql).bind(...args).all<Record<string, unknown>>()).results;
const isPhase = (phase: string) => (s: Msg) => s.status === phase;

async function newGuest() {
  const res = await SELF.fetch(`${BASE}/api/guest`, { method: 'POST' });
  const { token } = (await res.json()) as { token: string };
  return { token, key: `g:${token.slice(0, token.lastIndexOf('.'))}` };
}
async function seat(name: string, query: string, token: string) {
  const c = await TestClient.open(`/the-liar/ws?${query}`);
  c.join(name, { guest: token });
  const w = await c.next((m) => m.t === 'welcome');
  return { c, id: w.id as string, code: w.code as string };
}
async function liarRoom(guests: Array<{ token: string }>) {
  const host = await seat('Anum', 'create=1', guests[0].token);
  const others = [];
  for (const [i, g] of guests.slice(1).entries()) others.push(await seat(['Bilal', 'Cora', 'Dani'][i], `code=${host.code}`, g.token));
  const clients = [host.c, ...others.map((o) => o.c)];
  await host.c.state((s) => (s.players as unknown[]).length === guests.length);
  return { code: host.code, clients, ids: [host.id, ...others.map((o) => o.id)] };
}
async function until<T>(read: () => Promise<T>, ok: (v: T) => boolean, what: string): Promise<T> {
  for (let i = 0; i < 100; i++) {
    const v = await read();
    if (ok(v)) return v;
    await new Promise((r) => setTimeout(r, 20));
  }
  throw new Error(`timed out waiting for ${what}`);
}
async function skipPhase(code: string) {
  await inside(code, (i, r) => { r.deadline = i.timers.phase = Date.now() - 1; });
  await runDurableObjectAlarm(stub(code));
}
// From 'role' to 'result' without anyone answering or voting
async function playThrough(code: string, clients: TestClient[]) {
  for (const c of clients) c.send({ t: 'ready' });
  await clients[0].state(isPhase('answer'));
  for (const phase of ['discuss', 'vote', 'result']) {
    clients[0].drain();
    await skipPhase(code);
    await clients[0].state(isPhase(phase));
  }
}
const dealt = (code: string) => inside(code, (_i, r) => r.numbers.pair.ids as string[]);

describe('The Liar: Numbers questions across rooms', () => {
  it('remembers what each person had, and a new room deals new ones or the least recently seen', async () => {
    const guests = [await newGuest(), await newGuest(), await newGuest()];
    // Anum already had 400 questions in other rooms; before[0] is the one she had longest ago
    const before = QUESTIONS.slice(0, 400).map((x) => x.id);
    await env.DB.batch(before.map((id, i) => env.DB.prepare('INSERT INTO seen_items (player_id, game, item, at) VALUES (?1, ?2, ?3, ?4)')
      .bind(guests[0].key, GAME, id, 1000 + i)));
    const { code, clients } = await liarRoom(guests);
    await until(() => inside(code, (_i, r) => r.seen[guests[0].key] as string[]), (s) => s?.length === 400, 'history to load');
    expect(await inside(code, (_i, r) => r.seen[guests[1].key])).toEqual([]);

    const had = new Set(before);
    const games: string[][] = [];
    for (let g = 0; g < 5; g++) {
      for (const c of clients) c.drain();
      clients[0].send(g === 0 ? { t: 'begin', settings: { play: 'numbers' } } : { t: 'begin' });
      await clients[0].state((s) => s.status === 'role' && s.game === g + 1);
      const ids = await dealt(code);
      // The ten she had longest ago, not counting any this room has already brought back
      const oldest = before.filter((id) => !games.flat().includes(id)).slice(0, 10);
      expect(!had.has(ids[0]) || oldest.includes(ids[0]), 'real question new, or one of the least recently seen').toBe(true);
      expect(had.has(ids[1]), 'liar’s question already seen in another room').toBe(false);
      games.push(ids);
      await playThrough(code, clients);
    }
    // Every dealt question is written for all three, newest last
    const all = games.flat();
    for (const g of guests) {
      const got = await until(() => rows('SELECT item FROM seen_items WHERE player_id = ?1 AND game = ?2', g.key, GAME),
        (r) => all.every((id) => r.some((x) => x.item === id)), 'questions to be remembered');
      expect(got.length).toBe(g === guests[0] ? new Set([...before, ...all]).size : all.length);
    }
    for (const c of clients) c.close();

    // A brand-new room with Bilal: his history is loaded, and the liar's question is new to him
    const again = await liarRoom([guests[1], await newGuest(), await newGuest()]);
    await until(() => inside(again.code, (_i, r) => r.seen[guests[1].key] as string[]), (s) => s?.length === all.length, 'Bilal’s history');
    again.clients[0].send({ t: 'begin', settings: { play: 'numbers' } });
    await again.clients[0].state(isPhase('role'));
    const fresh = await dealt(again.code);
    expect(all).not.toContain(fresh[1]);
    for (const c of again.clients) c.close();
  });

  it('remembers what a crew had, so the crew in a new room with new people gets new questions too', async () => {
    const { code, clients } = await liarRoom([await newGuest(), await newGuest(), await newGuest()]);
    clients[0].send({ t: 'crew', name: 'Office Gang' });
    await until(() => inside(code, (_i, r) => r.seen['c:officegang'] as string[]), (s) => Array.isArray(s), 'crew history');
    clients[0].send({ t: 'begin', settings: { play: 'numbers' } });
    await clients[0].state(isPhase('role'));
    const first = await dealt(code);
    await until(() => rows('SELECT item FROM seen_items WHERE player_id = ?1 AND game = ?2', 'c:officegang', GAME),
      (r) => r.length === 2 && first.every((id) => r.some((x) => x.item === id)), 'crew rows');
    for (const c of clients) c.close();

    // Different people, same crew typed differently: the crew's questions are known, the liar's is new
    const again = await liarRoom([await newGuest(), await newGuest(), await newGuest()]);
    again.clients[0].send({ t: 'crew', name: 'office  gang!' });
    await until(() => inside(again.code, (_i, r) => r.seen['c:officegang'] as string[]), (s) => s?.length === 2, 'crew history in the new room');
    again.clients[0].send({ t: 'begin', settings: { play: 'numbers' } });
    await again.clients[0].state(isPhase('role'));
    expect(first).not.toContain((await dealt(again.code))[1]);
    for (const c of again.clients) c.close();
  });

  it('with No repeat questions on, deals nobody a question they have had, even right after joining', async () => {
    const guests = [await newGuest(), await newGuest(), await newGuest()];
    // Each has 100 of the 1,000 left, and only 50 are new to all three
    const left = [[0, 1], [0, 1], [1, 2]];
    const had = left.map((keep) => QUESTIONS.filter((_, i) => !keep.includes(i % 20)).map((x) => x.id));
    const sql = `INSERT INTO seen_items (player_id, game, item, at) SELECT ?1, ?2, value, key FROM json_each(?3)`;
    await env.DB.batch(guests.map((g, i) => env.DB.prepare(sql).bind(g.key, GAME, JSON.stringify(had[i]))));
    const { code, clients } = await liarRoom(guests);
    // As if the history had not arrived yet: starting must wait for it (and a double click starts one game)
    await inside(code, (i, r) => {
      r.seen = {};
      for (let n = 0; n < 2; n++) i.game.hostMessage(r.players[0], { t: 'begin', settings: { play: 'numbers', noRepeats: true } });
    });
    const role = await clients[0].state(isPhase('role'));
    expect(role).toMatchObject({ game: 1, settings: { noRepeats: true } });
    for (let g = 1; g <= 3; g++) {
      const { pair, liar, players } = await inside(code, (_i, r) => ({ pair: r.numbers.pair.ids as string[], liar: r.liar, players: r.players.map((p: AnyRoom) => p.id) }));
      players.forEach((id: string, i: number) => {
        const mine = pair[id === liar ? 1 : 0];
        expect(had[i], `game ${g}, player ${i}`).not.toContain(mine);
      });
      for (const h of had) h.push(...pair);
      await playThrough(code, clients);
      expect(clients[0].msgs.some((m) => m.t === 'toast')).toBe(false);
      if (g === 3) break;
      for (const c of clients) c.drain();
      clients[0].send({ t: 'begin' });
      await clients[0].state((s) => s.status === 'role' && s.game === g + 1);
    }
    for (const c of clients) c.close();
  });

  it('with No repeat questions on and nothing new left, says so and deals an old one', async () => {
    const guests = [await newGuest(), await newGuest(), await newGuest()];
    const ids = JSON.stringify(QUESTIONS.map((x) => x.id));
    await env.DB.batch(guests.map((g) => env.DB.prepare('INSERT INTO seen_items (player_id, game, item, at) SELECT ?1, ?2, value, key FROM json_each(?3)').bind(g.key, GAME, ids)));
    const { clients } = await liarRoom(guests);
    clients[0].send({ t: 'begin', settings: { play: 'numbers', noRepeats: true } });
    for (const c of clients) expect((await c.next((m) => m.t === 'toast')).text).toContain('run out of new questions');
    await clients[0].state(isPhase('role'));
    for (const c of clients) c.close();
  });

  it('forgets a player’s questions after 120 days and a crew’s after a year', async () => {
    const day = 86400000;
    const now = Date.now();
    const put = (who: string, ago: number) => env.DB.prepare('INSERT INTO seen_items (player_id, game, item, at) VALUES (?1, ?2, ?3, ?4)').bind(who, GAME, `x${ago}`, now - ago * day);
    await env.DB.batch([put('g:prune', 100), put('g:prune', 200), put('c:prunecrew', 200), put('c:prunecrew', 400)]);
    await pruneSeen(env.DB, now);
    const left = (await rows("SELECT player_id, item FROM seen_items WHERE player_id IN ('g:prune', 'c:prunecrew')")).map((r) => `${r.player_id} ${r.item}`).sort();
    expect(left).toEqual(['c:prunecrew x200', 'g:prune x100']);
  });

  it('takes one 👍 or 👎 per person on the real question at the end, which can be changed or taken back', async () => {
    const guests = [await newGuest(), await newGuest(), await newGuest()];
    const { code, clients } = await liarRoom(guests);
    clients[0].send({ t: 'begin', settings: { play: 'numbers' } });
    await clients[0].state(isPhase('role'));
    const [real] = await dealt(code);
    const byPlayer = (a: Record<string, unknown>, b: Record<string, unknown>) => (String(a.player_id) < String(b.player_id) ? -1 : 1);
    const votes = async () => (await rows('SELECT player_id, vote FROM item_votes WHERE game = ?1 AND item = ?2', GAME, real)).sort(byPlayer);

    clients[1].send({ t: 'rate', vote: 1 });   // too early: only on the result screen
    for (const c of clients) c.send({ t: 'ready' });
    await clients[0].state(isPhase('answer'));
    clients[1].send({ t: 'rate', vote: 1 });
    for (const phase of ['discuss', 'vote', 'result']) {
      await skipPhase(code);
      await clients[0].state(isPhase(phase));
    }
    expect(await votes()).toEqual([]);

    clients[1].send({ t: 'rate', vote: 1 });
    expect(await clients[1].next((m) => m.t === 'rated')).toMatchObject({ vote: 1 });
    clients[2].send({ t: 'rate', vote: -1 });
    expect(await clients[2].next((m) => m.t === 'rated')).toMatchObject({ vote: -1 });
    for (const bad of [2, '1', null, true]) clients[0].send({ t: 'rate', vote: bad });
    await until(votes, (v) => v.length === 2, 'two votes');
    expect(await votes()).toEqual([{ player_id: guests[1].key, vote: 1 }, { player_id: guests[2].key, vote: -1 }].sort(byPlayer));

    clients[1].send({ t: 'rate', vote: -1 });   // changed their mind
    expect(await clients[1].next((m) => m.t === 'rated')).toMatchObject({ vote: -1 });
    clients[2].send({ t: 'rate', vote: 0 });    // took it back
    expect(await clients[2].next((m) => m.t === 'rated')).toMatchObject({ vote: 0 });
    await until(votes, (v) => v.length === 1 && v[0].vote === -1, 'the changed vote');
    expect(await inside(code, (_i, r) => r.numbers.votes)).toEqual({ [await inside(code, (_i, r) => r.players[1].id)]: -1 });

    // A refresh on the result screen gets your vote back
    const back = await seat('Bilal', `code=${code}`, guests[1].token);
    expect(await back.c.next((m) => m.t === 'rated')).toMatchObject({ vote: -1 });
  });

  it('Delete my data and signing in take the history and votes along', async () => {
    const a = `g:mem-${crypto.randomUUID()}`;
    const u = `u:mem-${crypto.randomUUID()}`;
    const [q1, q2] = QUESTIONS.map((x) => x.id);
    await env.DB.batch([
      env.DB.prepare('INSERT INTO seen_items (player_id, game, item, at) VALUES (?1, ?2, ?3, 5)').bind(a, GAME, q1),
      env.DB.prepare('INSERT INTO seen_items (player_id, game, item, at) VALUES (?1, ?2, ?3, 9)').bind(u, GAME, q1),
      env.DB.prepare('INSERT INTO seen_items (player_id, game, item, at) VALUES (?1, ?2, ?3, 7)').bind(a, GAME, q2),
      env.DB.prepare('INSERT INTO item_votes (game, item, player_id, vote, at) VALUES (?1, ?2, ?3, 1, 1)').bind(GAME, q1, a),
      env.DB.prepare('INSERT INTO item_votes (game, item, player_id, vote, at) VALUES (?1, ?2, ?3, -1, 1)').bind(GAME, q2, a),
      env.DB.prepare('INSERT INTO item_votes (game, item, player_id, vote, at) VALUES (?1, ?2, ?3, -1, 1)').bind(GAME, q1, u),
    ]);
    await mergePlayer(env.DB, a, u);
    expect(await rows('SELECT item, at FROM seen_items WHERE player_id = ?1 ORDER BY item', u))
      .toEqual([{ item: q1, at: 9 }, { item: q2, at: 7 }].sort((x, y) => (x.item < y.item ? -1 : 1)));
    // the account's own vote wins over the guest's
    expect(await rows('SELECT item, vote FROM item_votes WHERE player_id = ?1 ORDER BY item', u))
      .toEqual([{ item: q1, vote: -1 }, { item: q2, vote: -1 }].sort((x, y) => (x.item < y.item ? -1 : 1)));
    expect(await rows('SELECT 1 FROM seen_items WHERE player_id = ?1 UNION ALL SELECT 1 FROM item_votes WHERE player_id = ?1', a)).toEqual([]);
    await deletePlayer(env.DB, [u]);
    expect(await rows('SELECT 1 FROM seen_items WHERE player_id = ?1 UNION ALL SELECT 1 FROM item_votes WHERE player_id = ?1', u)).toEqual([]);
  });
});
