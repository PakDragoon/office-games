import { env, runDurableObjectAlarm, runInDurableObject, SELF } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { playersOf, room, TestClient, type Msg } from './helpers';

const stub = (code: string) => env.ROOMS.get(env.ROOMS.idFromName(`the-liar:${code}`));
type Pair = { q: string; decoy: string; min: number; max: number; unit: string };
type Inside = { timers: Record<string, number>; game: { room: {
  liar: string;
  deadline: number;
  numbers: { pair: Pair; answers: Record<string, number> };
} } };
const inside = <T>(code: string, fn: (r: Inside) => T) =>
  runInDurableObject(stub(code), (i) => fn(i as unknown as Inside));
const numbersSettings = (liarKnows: boolean) => ({ play: 'numbers', liarKnows, discussSeconds: 120 });
const isPhase = (phase: string) => (s: Msg) => s.status === phase;
const hasAnswered = (s: Msg, id: string) => playersOf(s).find((p) => p.id === id)?.answered === true;

async function startNumbers(liarKnows: boolean, names = ['Anum', 'Bilal', 'Cora']) {
  const game = await room('the-liar', names);
  game.clients[0].send({ t: 'begin', settings: numbersSettings(liarKnows) });
  const cards = await Promise.all(game.clients.map((c) => c.next((m) => m.t === 'secret')));
  const { liar, numbers: { pair } } = await inside(game.code, (r) => r.game.room);
  return { ...game, cards, liar, pair };
}

async function openAnswers(clients: TestClient[]) {
  for (const c of clients) c.send({ t: 'ready' });
  return Promise.all(clients.map((c) => c.state(isPhase('answer'))));
}

async function finishPhase(code: string) {
  await inside(code, (r) => {
    r.game.room.deadline = r.timers.phase = Date.now() - 1;
  });
  await runDurableObjectAlarm(stub(code));
}

function expectSealed(state: Msg, pair: Pair) {
  expect(state).toMatchObject({ liar: null, numbers: null, stops: {}, word: '', decoy: '' });
  expect(JSON.stringify(state)).not.toContain(pair.q);
  expect(JSON.stringify(state)).not.toContain(pair.decoy);
}

describe('The Liar: Numbers', () => {
  it.each([true, false])('deals private cards and reveals only the real question with the answers (Knows: %s)', async (knows) => {
    const { clients, ids, code, cards, liar, pair } = await startNumbers(knows);
    cards.forEach((card, i) => {
      const isLiar = ids[i] === liar;
      expect(card).toEqual({
        t: 'secret', game: 1, liar: knows && isLiar, question: isLiar ? pair.decoy : pair.q,
        unit: pair.unit, min: pair.min, max: pair.max,
      });
    });
    for (const c of clients) expectSealed(await c.state(isPhase('role')), pair);

    const spectator = await TestClient.open(`/the-liar/ws?code=${code}`);
    spectator.join('Observer');
    await spectator.next((m) => m.t === 'welcome');
    expect(await spectator.next((m) => m.t === 'secret')).toEqual({
      t: 'secret', game: 1, spectator: true, category: 'Numbers',
    });
    expectSealed(await spectator.state(isPhase('role')), pair);

    clients[0].send({ t: 'chat', text: 'role chat' });
    await clients[0].next((m) => m.t === 'chat-error');
    for (const state of await openAnswers(clients)) {
      expectSealed(state, pair);
      expect(state.endsIn).toBeGreaterThan(59000);   // default answer time: 60 s
      expect(state.endsIn).toBeLessThanOrEqual(60000);
    }
    const answer = pair.min + 0.1234567;
    clients[0].send({ t: 'answer', value: answer });
    for (const c of [...clients, spectator]) {
      const state = await c.state((s) => s.status === 'answer' && hasAnswered(s, ids[0]));
      expectSealed(state, pair);
      expect(JSON.stringify(state)).not.toContain(String(answer));
    }
    const forged = { t: 'answer', value: pair.max, pid: ids[1] };
    spectator.send(forged);
    clients[0].send(forged); // already answered, even when claiming a different id
    for (const value of [pair.min - 1, pair.max + 1, String(answer), null, [answer]]) {
      clients[1].send({ t: 'answer', value });
    }
    for (const c of [spectator, clients[0], clients[1]]) {
      c.send({ t: 'chat', text: 'answer chat' });
      await c.next((m) => m.t === 'chat-error');
    }
    expect(await inside(code, (r) => r.game.room.numbers.answers)).toEqual({ [ids[0]]: answer });

    clients[1].send({ t: 'answer', value: pair.min });
    clients[2].send({ t: 'answer', value: pair.max });
    const answers = { [ids[0]]: answer, [ids[1]]: pair.min, [ids[2]]: pair.max };
    const discussion = await Promise.all([...clients, spectator].map((c) => c.state(isPhase('discuss'))));
    for (const state of discussion) {
      expect(state.numbers).toEqual({ question: pair.q, unit: pair.unit, answers });
      expect(state.liar).toBeNull();
      expect(state.endsIn).toBeGreaterThan(119000);
    }
    clients[1].send({ t: 'chat', text: 'How did you pick your number?' });
    await clients[0].next((m) => m.t === 'chat');

    for (const c of clients.slice(0, 2)) c.send({ t: 'votenow', on: true });
    const vote = await clients[0].state(isPhase('vote'));
    expect(vote.numbers).toEqual(discussion[0].numbers);
    const votes = Object.fromEntries(ids.map((id) => [id, id === liar ? ids.find((other) => other !== liar) : liar]));
    clients.forEach((c, i) => c.send({ t: 'vote', target: votes[ids[i]] }));
    const result = await clients[0].state(isPhase('result'));
    expect(result).toMatchObject({ result: 'caught', liar, votes, guess: null, replayId: null, options: [] });
    expect(result.numbers).toEqual({ question: pair.q, unit: pair.unit, answers, decoy: pair.decoy });
    expect(result.delta).toEqual(Object.fromEntries(ids.map((id) => [id, id === liar ? 0 : 3])));
    expect(clients[0].msgs.some((m) => m.status === 'guess')).toBe(false);

    const winner = clients[ids.findIndex((id) => id !== liar)];
    const token = (await winner.next((m) => m.t === 'guest')).token as string;
    await expect.poll(async () => {
      const res = await SELF.fetch('https://play.test/api/me/stats?game=the-liar', { headers: { 'X-Guest': token } });
      return (await res.json() as { stats: Record<string, number> }).stats;
    }).toMatchObject({ games: 1, wins: 1, plays: 1, points: 3 });
  });

  it('starts at role timeout, reveals a missing answer at the deadline and scores a split vote', async () => {
    const { clients, ids, code, liar, pair } = await startNumbers(false);
    await finishPhase(code);
    await clients[0].state(isPhase('answer'));
    for (const c of clients.slice(0, 2)) c.send({ t: 'answer', value: pair.min });
    await clients[0].state((s) => s.status === 'answer' && hasAnswered(s, ids[0]) && hasAnswered(s, ids[1]));
    await finishPhase(code);
    const discussion = await clients[0].state(isPhase('discuss'));
    const answers = { [ids[0]]: pair.min, [ids[1]]: pair.min };
    expect(discussion.numbers).toEqual({ question: pair.q, unit: pair.unit, answers });
    clients[2].send({ t: 'answer', value: pair.max });
    await finishPhase(code);
    await clients[0].state(isPhase('vote'));
    clients.forEach((c, i) => c.send({ t: 'vote', target: ids[(i + 1) % ids.length] }));
    const result = await clients[0].state(isPhase('result'));
    expect(result).toMatchObject({ result: 'escaped', liar, accused: null, replayId: null });
    expect(result.numbers).toEqual({ question: pair.q, unit: pair.unit, answers, decoy: pair.decoy });
    expect(result.delta).toEqual(Object.fromEntries(ids.map((id, i) => [
      id, id === liar ? 3 : ids[(i + 1) % ids.length] === liar ? 1 : 0,
    ])));
  });

  it('remaps a locked answer on reconnect and advances when the unanswered host leaves', async () => {
    const { clients, ids, code, pair, cards } = await startNumbers(false, ['Anum', 'Bilal', 'Cora', 'Dani']);
    await openAnswers(clients);
    clients[2].send({ t: 'answer', value: pair.min });
    await clients[1].state((s) => s.status === 'answer' && hasAnswered(s, ids[2]));
    const again = await TestClient.open(`/the-liar/ws?code=${code}`);
    again.join('Cora');
    const newId = (await again.next((m) => m.t === 'welcome')).id as string;
    expect(await again.next((m) => m.t === 'secret')).toEqual(cards[2]);
    const afterReconnect = await again.state(isPhase('answer'));
    expectSealed(afterReconnect, pair);
    expect(hasAnswered(afterReconnect, newId)).toBe(true);
    again.send({ t: 'answer', value: pair.max });
    for (const c of [clients[1], clients[3]]) c.send({ t: 'answer', value: pair.min });
    await clients[1].state((s) => s.status === 'answer' && hasAnswered(s, ids[1]) && hasAnswered(s, ids[3]));
    clients[0].close();
    const discussion = await clients[1].state(isPhase('discuss'));
    const players = playersOf(discussion);
    expect(players.find((p) => p.id === ids[0])).toMatchObject({ connected: false, isHost: false });
    expect(players.find((p) => p.id === ids[1])).toMatchObject({ isHost: true });
    expect(discussion.numbers).toMatchObject({ answers: { [ids[1]]: pair.min, [newId]: pair.min, [ids[3]]: pair.min } });
    expect(Object.keys((discussion.numbers as { answers: object }).answers)).toHaveLength(3);

    for (const c of [clients[1], again]) c.send({ t: 'votenow', on: true });
    await clients[1].state(isPhase('vote'));
    for (const c of [clients[1], again, clients[3]]) c.send({ t: 'vote', target: ids[0] });
    await clients[1].state(isPhase('result'));
    clients[1].send({ t: 'begin' });
    const next = await clients[1].state((s) => s.status === 'role' && s.game === 2);
    expect(next.settings).toMatchObject(numbersSettings(false));
    const card = await clients[1].next((m) => m.t === 'secret' && m.game === 2);
    expect([pair.q, pair.decoy]).not.toContain(card.question);
  });
  it.each([[30, 30], [60, 60], [90, 90], [45, 60], [undefined, 60]])('gives %s s to answer (gets %s s)', async (asked, seconds) => {
    const game = await room('the-liar', ['Anum', 'Bilal', 'Cora']);
    game.clients[0].send({ t: 'begin', settings: { play: 'numbers', answerSeconds: asked } });
    const role = await game.clients[0].state(isPhase('role'));
    expect(role.settings).toMatchObject({ answerSeconds: seconds });
    const before = Date.now();
    await openAnswers(game.clients);
    const deadline = await inside(game.code, (r) => r.game.room.deadline);
    expect(deadline - before).toBeGreaterThan(seconds * 1000 - 2000);
    expect(deadline - before).toBeLessThanOrEqual(seconds * 1000 + 2000);
  });
  it.each([[60, 60], [90, 90], [120, 120], [180, 180], [45, 60], [undefined, 60]])('gives %s s to vote (gets %s s)', async (asked, seconds) => {
    const game = await room('the-liar', ['Anum', 'Bilal', 'Cora']);
    game.clients[0].send({ t: 'begin', settings: { play: 'numbers', voteSeconds: asked } });
    expect((await game.clients[0].state(isPhase('role'))).settings).toMatchObject({ voteSeconds: seconds });
    await openAnswers(game.clients);
    await finishPhase(game.code);
    await game.clients[0].state(isPhase('discuss'));
    await finishPhase(game.code);
    const vote = await game.clients[0].state(isPhase('vote'));
    expect(vote.endsIn).toBeGreaterThan(seconds * 1000 - 2000);
    expect(vote.endsIn).toBeLessThanOrEqual(seconds * 1000);
  });
});
