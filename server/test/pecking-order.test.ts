import { env, runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { inDeck, ROUNDS } from '../src/data/pecking-order-rounds.js';
import { type Msg, playersOf, room, type TestClient } from './helpers';

const GAME = 'pecking-order';
interface Inner {
  game: { room: { answer: number[]; endsAt: number; nextAt: number; items: { label: string }[]; plan: { prompt: string }[]; used: string[] } };
  timers: Record<string, number>;
}
const stub = (code: string) => env.ROOMS.get(env.ROOMS.idFromName(GAME + ':' + code));
const insideRoom = <T>(code: string, read: (r: Inner) => T) =>
  runInDurableObject(stub(code), (object) => read(object as unknown as Inner));
const answerOf = (code: string) => insideRoom(code, (i) => [...i.game.room.answer]);
/** Run a room timer now ('round' ends the sorting, 'next' leaves the reveal). */
async function fire(code: string, timer: 'round' | 'next') {
  await insideRoom(code, (i) => {
    if (timer === 'round') i.game.room.endsAt = Date.now() - 1;
    i.timers[timer] = Date.now() - 1;
  });
  await runDurableObjectAlarm(stub(code));
}
const result = (s: Msg, id: string) => playersOf(s).find((p) => p.id === id)!.result as { order: number[]; points: number; locked: boolean; marks: string[] };

async function start(names: string[], rounds = 5) {
  const r = await room(GAME, names);
  const [host] = r.clients;
  host.send({ t: 'settings', rounds });
  await host.state((s) => s.rounds === rounds);
  host.send({ t: 'begin' });
  const sorting = await Promise.all(r.clients.map((c: TestClient) => c.state((s) => s.status === 'sort' && s.round === 1)));
  return { ...r, sorting };
}

describe('Pecking Order', () => {
  it('hides values, the answer and everyone’s order until the reveal, then scores', async () => {
    const { code, clients, ids, sorting } = await start(['Ann', 'Bob', 'Cat']);
    const [ann, bob, cat] = clients;
    const view = sorting[1];
    expect(view.items).toHaveLength(5);
    for (const item of view.items as Msg[]) expect(Object.keys(item).sort()).toEqual(['id', 'name']);
    expect(view.answer).toEqual([]);
    expect(view.note).toBe('');
    for (const p of playersOf(view)) expect(p.result).toBeNull();
    const labels = await insideRoom(code, (i) => i.game.room.items.map((item) => item.label));
    const text = JSON.stringify(view.items) + JSON.stringify(view.players);
    for (const label of labels.filter((l) => /\D/.test(l))) expect(text).not.toContain(label);

    const answer = await answerOf(code);
    ann.send({ t: 'lock', round: 1, order: answer });
    const seen = await bob.state((s) => playersOf(s).some((p) => p.id === ids[0] && p.locked));
    // Bob learns that Ann locked in, never what she chose
    expect(JSON.stringify(seen)).not.toContain(JSON.stringify(answer));
    expect(seen.order).toEqual([0, 1, 2, 3, 4]);
    expect(seen.answer).toEqual([]);

    bob.send({ t: 'order', round: 1, order: [...answer].reverse() });
    bob.send({ t: 'lock', round: 1 });
    const swapped = [answer[1], answer[0], ...answer.slice(2)];
    cat.send({ t: 'lock', round: 1, order: swapped });
    const reveal = await cat.state((s) => s.status === 'reveal');
    expect(reveal.answer).toEqual(answer);
    expect((reveal.items as Msg[]).every((item) => typeof item.value === 'string' && item.value)).toBe(true);
    expect(result(reveal, ids[0])).toMatchObject({ points: 13, locked: true });
    expect(result(reveal, ids[1])).toMatchObject({ points: 2, order: [...answer].reverse() });
    expect(result(reveal, ids[2])).toMatchObject({ points: 8, marks: ['near', 'near', 'exact', 'exact', 'exact'] });
    expect(playersOf(reveal).map((p) => p.score)).toEqual([13, 2, 8]);

    // Too late to change anything now
    bob.send({ t: 'lock', round: 1, order: answer });
    ann.send({ t: 'next', round: 1 });
    const second = await bob.state((s) => s.status === 'sort' && s.round === 2);
    expect(second.prompt).not.toBe(reveal.prompt);
    expect(playersOf(second).map((p) => p.score)).toEqual([13, 2, 8]);
  });

  it('keeps the order of players who never lock in (or never touch a card) when time runs out', async () => {
    const { code, clients, ids } = await start(['Ann', 'Bob', 'Cat']);
    const [ann, bob] = clients;
    bob.send({ t: 'lock', round: 1, order: await answerOf(code) });
    await ann.state((s) => s.status === 'sort' && playersOf(s).some((p) => p.id === ids[1] && p.locked === true));
    ann.drain();

    const moved = [4, 1, 3, 0, 2];
    ann.send({ t: 'order', round: 1, order: moved });
    ann.send({ t: 'order', round: 1, order: [0, 0, 1, 2, 3] });   // not a real order: ignored
    // Order edits are silent. Request a fresh view on the same socket to flush both edits before forcing the timeout.
    ann.send({ t: 'crew', name: '' });
    const updated = await ann.state((s) => s.status === 'sort');
    expect(updated).toMatchObject({ order: moved, locked: false });

    await fire(code, 'round');
    const reveal = await ann.state((s) => s.status === 'reveal');
    expect(result(reveal, ids[0])).toMatchObject({ order: moved, locked: false });
    expect(result(reveal, ids[2])).toMatchObject({ order: [0, 1, 2, 3, 4], locked: false });
  });

  it('stops waiting for a player who leaves mid-round', async () => {
    const { code, clients, ids } = await start(['Ann', 'Bob', 'Cat']);
    const [ann, bob, cat] = clients;
    const answer = await answerOf(code);
    ann.send({ t: 'lock', round: 1, order: answer });
    bob.send({ t: 'lock', round: 1 });
    await ann.state((s) => playersOf(s).filter((p) => p.locked).length === 2);
    cat.close();
    const reveal = await ann.state((s) => s.status === 'reveal');
    expect(result(reveal, ids[2])).toMatchObject({ locked: false });
    expect(playersOf(reveal).find((p) => p.id === ids[2])!.connected).toBe(false);
  });

  it('lets a player unlock and change their mind before time is up', async () => {
    const { code, clients, ids } = await start(['Ann', 'Bob']);
    const [ann, bob] = clients;
    const answer = await answerOf(code);
    ann.send({ t: 'lock', round: 1, order: [...answer].reverse() });
    await ann.state((s) => s.locked === true);
    ann.send({ t: 'unlock', round: 1 });
    await ann.state((s) => s.locked === false);
    ann.send({ t: 'lock', round: 1, order: answer });
    bob.send({ t: 'lock', round: 1 });
    const reveal = await bob.state((s) => s.status === 'reveal');
    expect(result(reveal, ids[0]).points).toBe(13);
  });

  it('hands the host role on, keeps playing to the final screen and counts newcomers in next round', async () => {
    const { code, clients, ids } = await start(['Ann', 'Bob', 'Cat'], 5);
    const [ann, bob, cat] = clients;
    ann.close();
    const handed = await bob.state((s) => playersOf(s).find((p) => p.id === ids[1])!.isHost === true);
    expect(handed.status).toBe('sort');
    bob.send({ t: 'lock', round: 1 });
    cat.send({ t: 'lock', round: 1, order: await answerOf(code) });
    await bob.state((s) => s.status === 'reveal' && s.round === 1);
    // Only the host moves things on
    cat.send({ t: 'next', round: 1 });
    bob.send({ t: 'next', round: 1 });
    await bob.state((s) => s.status === 'sort' && s.round === 2);

    for (let round = 2; round <= 5; round++) {
      await fire(code, 'round');
      await bob.state((s) => s.status === 'reveal' && s.round === round);
      if (round < 5) {
        await fire(code, 'next');
        await bob.state((s) => s.status === 'sort' && s.round === round + 1);
      }
    }
    await fire(code, 'next');
    const final = await cat.state((s) => s.status === 'final');
    expect((final.stats as string[])[0]).toMatch(/^Perfect orders: Cat ×1/);
    expect(final.stats).toEqual(expect.arrayContaining([expect.stringMatching(/^Best round: Cat, 13 points on /)]));
    // The match log keeps the winner's name, not the seat id
    const saved = () => env.DB.prepare('SELECT winner FROM matches WHERE game = ? AND room = ?').bind(GAME, code).first('winner');
    await expect.poll(saved).toBe('Cat');
    bob.send({ t: 'begin' });
    const again = await cat.state((s) => s.status === 'sort' && s.round === 1);
    expect(playersOf(again).every((p) => p.score === 0)).toBe(true);
  });

  it('only the host changes settings, and only real choices', async () => {
    const { clients } = await room(GAME, ['Ann', 'Bob']);
    const [ann, bob] = clients;
    bob.send({ t: 'settings', rounds: 12, deck: 'pk' });
    ann.send({ t: 'settings', rounds: 7, deck: 'moon' });
    ann.send({ t: 'settings', rounds: 12, deck: 'pk' });
    const s = await bob.state((v) => v.rounds === 12);
    expect(s.deck).toBe('pk');
    ann.send({ t: 'begin' });
    const sorting = await bob.state((v) => v.status === 'sort');
    expect(sorting.prompt).toBeTruthy();
  });

  it('reads its categories from D1 once per game, and a data change does not touch a game in progress', async () => {
    const rows = await env.DB.prepare('SELECT deck, COUNT(*) AS n FROM pecking_categories WHERE active = 1 GROUP BY deck ORDER BY deck')
      .all<{ deck: string; n: number }>();
    expect(rows.results).toEqual(['pk', 'world'].map((deck) => ({ deck, n: ROUNDS.filter((r) => inDeck(r, deck)).length })));

    const { code, clients: [ann] } = await room(GAME, ['Ann']);
    ann.send({ t: 'settings', rounds: 5, deck: 'pk' });
    await ann.state((s) => s.deck === 'pk');
    ann.send({ t: 'begin' });
    let now = await ann.state((s) => s.status === 'sort');
    const { plan, used } = await insideRoom(code, (i) => ({ plan: i.game.room.plan.map((c) => c.prompt), used: [...i.game.room.used] }));
    expect(plan).toHaveLength(5);
    expect(new Set(used).size).toBe(5);
    const pk = new Set(ROUNDS.filter((r) => inDeck(r, 'pk')).map((r) => r.id));
    expect(used.every((id) => pk.has(id))).toBe(true);
    // Only the current round's prompt is out, never the coming ones
    const upcoming = plan.slice(1).filter((p) => p !== plan[0]);
    for (const m of ann.msgs) for (const p of upcoming) expect(JSON.stringify(m)).not.toContain(JSON.stringify(p));

    await env.DB.prepare('UPDATE pecking_categories SET active = 0').run();
    try {
      for (let round = 1; round <= 5; round++) {
        if (round > 1) now = await ann.state((v) => v.status === 'sort' && v.round === round);
        expect(now.prompt).toBe(plan[round - 1]);
        ann.send({ t: 'lock', round });
        await ann.state((v) => v.status === 'reveal' && v.round === round);
        ann.send({ t: 'next', round });
      }
      await ann.state((v) => v.status === 'final');
      // Nothing to deal: the host is told and the room stays usable
      ann.send({ t: 'begin' });
      expect((await ann.next((m) => m.t === 'toast')).text).toMatch(/Couldn’t load/);
    } finally {
      await env.DB.prepare('UPDATE pecking_categories SET active = 1').run();
    }
    ann.send({ t: 'begin' });
    await ann.state((v) => v.status === 'sort' && v.round === 1);
  });

  it('a game that was running when the deck moved to D1 draws the rounds it still needs', async () => {
    const { code, clients: [ann] } = await start(['Ann']);
    await insideRoom(code, (i) => { i.game.room.plan = []; });
    ann.send({ t: 'lock', round: 1 });
    await ann.state((s) => s.status === 'reveal');
    ann.send({ t: 'next', round: 1 });
    await ann.state((s) => s.status === 'sort' && s.round === 2);
    expect(new Set(await insideRoom(code, (i) => [...i.game.room.used])).size).toBe(9);   // 5 at the start, 4 drawn again
  });
});
