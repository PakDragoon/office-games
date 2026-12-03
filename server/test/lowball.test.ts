import { env, runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { playersOf, room, sleep, type TestClient } from './helpers';

const GAME = 'lowball';
interface Seat { id: string; name: string; hand: number[]; pick: number; offlineAt: number; score: number }
interface Inner {
  game: { room: { deck: number[]; round: number; carry: number; endsAt: number; status: string; players: Seat[] } };
  timers: Record<string, number>;
}
interface Last {
  pot: number; carry: number; taker: string | null; card: number | null; outcome: string;
  plays: { id: string; card: number; auto?: boolean }[]; cancelled: number[];
}
const stub = (code: string) => env.ROOMS.get(env.ROOMS.idFromName(GAME + ':' + code));
const inside = <T>(code: string, fn: (r: Inner) => T) => runInDurableObject(stub(code), (o) => fn(o as unknown as Inner));
/** Fire one of the room's timers now. */
async function fire(code: string, name: string) {
  await inside(code, (i) => { i.timers[name] = Date.now() - 1; });
  await runDurableObjectAlarm(stub(code));
}
/** Start a game with a known prize order. */
async function start(code: string, host: TestClient, deck: number[]) {
  host.send({ t: 'begin' });
  await host.state((s) => s.status === 'pick');
  await inside(code, (i) => { i.game.room.deck = [...deck, ...i.game.room.deck.filter((p) => !deck.includes(p))]; });
}
const handOf = (s: Record<string, unknown>, id: string) => playersOf(s).find((p) => p.id === id)!.hand as number[];

describe('Lowball', () => {
  it('keeps picks secret, gives a positive prize to the lowest unique card and cancels matches', async () => {
    const { code, clients, ids } = await room(GAME, ['Ann', 'Bob', 'Cat']);
    const [ann, bob, cat] = clients;
    await start(code, ann, [6]);
    ann.send({ t: 'begin' });   // ignored mid-game
    ann.send({ t: 'play', round: 1, card: 1 });
    const mine = await ann.state((s) => s.myPick === 1);
    expect(mine).toMatchObject({ status: 'pick', round: 1, rounds: 15 });
    const seen = await cat.state((s) => playersOf(s).some((p) => p.locked));
    expect(seen.myPick).toBe(0);
    for (const p of playersOf(seen)) expect(Object.keys(p)).not.toContain('pick');
    ann.send({ t: 'play', round: 1, card: 2 });   // already locked in: ignored
    bob.send({ t: 'play', round: 1, card: 1 });
    cat.send({ t: 'play', round: 1, card: 4 });
    const reveal = await bob.state((s) => s.status === 'reveal');
    const last = reveal.last as Last;
    expect(last).toMatchObject({ pot: 6, outcome: 'won', taker: ids[2], card: 4, cancelled: [1] });
    expect(last.plays.map((p) => p.card)).toEqual([1, 1, 4]);
    expect(playersOf(reveal).map((p) => p.score)).toEqual([0, 0, 6]);
    expect(handOf(reveal, ids[0])).not.toContain(1);
    expect(handOf(reveal, ids[0])).toHaveLength(14);
    expect(handOf(reveal, ids[2])).not.toContain(4);
  });

  it('rejects spent cards, cards out of range and the wrong round', async () => {
    const { code, clients } = await room(GAME, ['Ann', 'Bob']);
    const [ann, bob] = clients;
    await start(code, ann, [3, 5]);
    ann.send({ t: 'play', round: 1, card: 7 });
    bob.send({ t: 'play', round: 1, card: 2 });
    await ann.state((s) => s.status === 'reveal');
    await fire(code, 'next');
    await ann.state((s) => s.status === 'pick' && s.round === 2);
    for (const bad of [7, 0, 16, 2.5, '3']) ann.send({ t: 'play', round: 2, card: bad });
    ann.send({ t: 'play', round: 1, card: 3 });
    await sleep(50);
    expect(await inside(code, (i) => i.game.room.players[0].pick)).toBe(0);
    ann.send({ t: 'play', round: 2, card: 9 });
    await ann.state((s) => s.myPick === 9);
  });

  it('sticks a negative prize on the highest unique card', async () => {
    const { code, clients, ids } = await room(GAME, ['Ann', 'Bob', 'Cat']);
    const [ann, bob, cat] = clients;
    await start(code, ann, [-4]);
    ann.send({ t: 'play', round: 1, card: 15 });
    bob.send({ t: 'play', round: 1, card: 15 });
    cat.send({ t: 'play', round: 1, card: 9 });
    const reveal = await ann.state((s) => s.status === 'reveal');
    expect(reveal.last).toMatchObject({ pot: -4, outcome: 'stuck', taker: ids[2], card: 9 });
    expect(playersOf(reveal).find((p) => p.id === ids[2])!.score).toBe(-4);
    expect(playersOf(reveal).find((p) => p.id === ids[2])!.prizes).toBe(0);
  });

  it('rolls the pot over when nobody is unique and stacks it on the next prize', async () => {
    const { code, clients, ids } = await room(GAME, ['Ann', 'Bob']);
    const [ann, bob] = clients;
    await start(code, ann, [5, 9]);
    ann.send({ t: 'play', round: 1, card: 2 });
    bob.send({ t: 'play', round: 1, card: 2 });
    const reveal = await ann.state((s) => s.status === 'reveal');
    expect(reveal).toMatchObject({ rolling: 5 });
    expect(reveal.last).toMatchObject({ outcome: 'rollover', taker: null, cancelled: [2] });
    await fire(code, 'next');
    const next = await bob.state((s) => s.status === 'pick' && s.round === 2);
    expect(next).toMatchObject({ prize: 9, carry: 5, pot: 14 });
    ann.send({ t: 'play', round: 2, card: 1 });
    bob.send({ t: 'play', round: 2, card: 3 });
    const won = await bob.state((s) => s.status === 'reveal' && s.round === 2);
    expect(won.last).toMatchObject({ pot: 14, carry: 5, taker: ids[0], card: 1 });
    expect(won.rolling).toBe(0);
    expect(playersOf(won)[0]).toMatchObject({ score: 14, prizes: 1 });
  });

  it('plays a random card from the hand when time runs out', async () => {
    const { code, clients, ids } = await room(GAME, ['Ann', 'Bob']);
    const [ann, bob] = clients;
    await start(code, ann, [4]);
    ann.send({ t: 'play', round: 1, card: 3 });
    await bob.state((s) => playersOf(s)[0].locked === true);
    await fire(code, 'pick');
    const reveal = await ann.state((s) => s.status === 'reveal');
    const last = reveal.last as Last;
    const auto = last.plays.find((p) => p.id === ids[1])!;
    expect(auto.auto).toBe(true);
    expect(auto.card).toBeGreaterThanOrEqual(1);
    expect(handOf(reveal, ids[1])).not.toContain(auto.card);
    expect(handOf(reveal, ids[1])).toHaveLength(14);
  });

  it('does not wait for a player who leaves mid-round, and they sit out once gone', async () => {
    const { code, clients, ids } = await room(GAME, ['Ann', 'Bob', 'Cat']);
    const [ann, bob, cat] = clients;
    await start(code, ann, [7, 2]);
    ann.send({ t: 'play', round: 1, card: 5 });
    bob.send({ t: 'play', round: 1, card: 6 });
    cat.close();
    // Cat just dropped (could be a refresh): the round settles without waiting, a card is played for Cat
    const reveal = await ann.state((s) => s.status === 'reveal');
    expect((reveal.last as Last).plays.find((p) => p.id === ids[2])?.auto).toBe(true);
    expect(playersOf(reveal)[2].connected).toBe(false);
    // Long gone: Cat sits the next round out and keeps the cards
    await inside(code, (i) => { i.game.room.players[2].offlineAt = Date.now() - 60_000; });
    await fire(code, 'next');
    await ann.state((s) => s.status === 'pick' && s.round === 2);
    ann.send({ t: 'play', round: 2, card: 1 });
    bob.send({ t: 'play', round: 2, card: 2 });
    const second = await bob.state((s) => s.status === 'reveal' && s.round === 2);
    expect((second.last as Last).plays.map((p) => p.id)).toEqual([ids[0], ids[1]]);
    expect(handOf(second, ids[2])).toHaveLength(14);
  });

  it('passes the host role on when the host leaves mid-game and the game keeps going', async () => {
    const { code, clients, ids } = await room(GAME, ['Ann', 'Bob', 'Cat']);
    const [ann, bob, cat] = clients;
    await start(code, ann, [8]);
    ann.close();
    const handed = await bob.state((s) => playersOf(s)[1].isHost === true);
    expect(handed.status).toBe('pick');
    bob.send({ t: 'play', round: 1, card: 2 });
    cat.send({ t: 'play', round: 1, card: 3 });
    const reveal = await cat.state((s) => s.status === 'reveal');
    expect((reveal.last as Last).taker).not.toBeNull();
    // Down to two connected players: the game goes on to the end
    await inside(code, (i) => { i.game.room.round = 15; });
    await fire(code, 'next');
    const result = await bob.state((s) => s.status === 'result');
    expect(result.winners).toHaveLength(1);
    bob.send({ t: 'begin' });   // the new host can start again
    const again = await cat.state((s) => s.status === 'pick' && s.game === 2);
    expect(playersOf(again).map((p) => p.id)).toEqual([ids[1], ids[2]]);
  });

  it('ends after the last prize with places, shared wins on a full tie and fun stats', async () => {
    const { code, clients, ids } = await room(GAME, ['Ann', 'Bob']);
    const [ann, bob] = clients;
    await start(code, ann, [10]);
    ann.send({ t: 'play', round: 1, card: 1 });
    bob.send({ t: 'play', round: 1, card: 2 });
    await ann.state((s) => s.status === 'reveal');
    await inside(code, (i) => { i.game.room.round = 15; });
    await fire(code, 'next');
    const result = await bob.state((s) => s.status === 'result');
    expect(result.winners).toEqual([ids[0]]);
    expect(result.stats).toContain('Best grab: Ann took +10 with a 1');

    // A fresh game where nobody scores: everyone shares the win
    ann.send({ t: 'begin' });
    await ann.state((s) => s.status === 'pick' && s.game === 2);
    await inside(code, (i) => { i.game.room.round = 15; i.game.room.deck[14] = 3; });
    ann.send({ t: 'play', round: 15, card: 4 });
    bob.send({ t: 'play', round: 15, card: 4 });
    const rolled = await ann.state((s) => s.status === 'reveal' && s.game === 2);
    expect((rolled.last as Last).outcome).toBe('rollover');
    await fire(code, 'next');
    const tie = await bob.state((s) => s.status === 'result' && s.game === 2);
    expect(tie.winners).toEqual([ids[0], ids[1]]);
    ann.send({ t: 'lobby' });
    await bob.state((s) => s.status === 'lobby');
  });
});
