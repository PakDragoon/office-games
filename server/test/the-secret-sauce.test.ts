import { env, runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { isTopic } from '../../web/the-secret-sauce/js/engine.js';
import { RULES as DECK } from '../src/data/secret-sauce-rules.js';
import { playersOf, room } from './helpers';

const GAME = 'the-secret-sauce';
interface Round {
  secret: string;
  roundEnds: number;
  players: { name: string; solveBy: number }[];
}
interface Inner {
  game: { room: Round };
  timers: Record<string, number>;
}
const stub = (code: string) => env.ROOMS.get(env.ROOMS.idFromName(GAME + ':' + code));
const insideRoom = <T>(code: string, read: (r: Inner) => T) =>
  runInDurableObject(stub(code), (object) => read(object as unknown as Inner));
/** The saved match of a room, once the background save is done. */
async function savedMatch(code: string) {
  const read = () => env.DB.prepare('SELECT winner, players FROM matches WHERE game = ? AND room = ?')
    .bind(GAME, code).first<{ winner: string | null; players: string }>();
  await expect.poll(read).not.toBeNull();
  const match = (await read())!;
  return { winner: match.winner, players: JSON.parse(match.players) as { name: string; won: boolean }[] };
}

describe('The Secret Sauce', () => {
  it('shows bot choices only after locking in, rejects repeat probes and draws a new rule next round', async () => {
    const { code, clients, ids } = await room(GAME, ['Ann', 'Bob']);
    const [ann, bob] = clients;
    ann.send({ t: 'begin' });
    const start = await ann.state((s) => s.status === 'play');
    const game = start.game;
    expect(start).toMatchObject({ mode: 'bot', choices: [], secret: '' });
    expect(start.examples).toHaveLength(2);

    const secret = await insideRoom(code, (i) => i.game.room.secret);
    expect(DECK.some((rule) => rule.label === secret && isTopic(rule.family))).toBe(true);
    ann.send({ t: 'solve', game });
    const choosing = await ann.state((s) => s.attempt === 'choosing');
    expect(choosing.choices).toHaveLength(4);
    expect(choosing.solveIn).toBeGreaterThan(9500);
    ann.send({ t: 'word', game, word: 'watermelon' });
    const seeds = (start.examples as { word: string }[]).map(({ word }) => word);
    const probe = ['zebra', 'tomato', 'penguin'].find((word) => !seeds.includes(word));
    bob.send({ t: 'word', game, word: probe });
    const board = await bob.state((s) => (s.examples as unknown[])?.length === 3);
    expect(board).toMatchObject({ choices: [], secret: '', attempt: 'ready' });
    expect(board.examples).toContainEqual(expect.objectContaining({ word: probe }));
    ann.send({ t: 'pick', game, index: (choosing.choices as string[]).indexOf(secret) });
    const won = await bob.state((s) => s.status === 'result');
    expect(won).toMatchObject({ winner: ids[0], secret });
    expect(playersOf(won)[0].score).toBe(1);

    ann.send({ t: 'begin' });
    await ann.state((s) => s.status === 'play' && s.game === 2);
    const nextSecret = await insideRoom(code, (i) => i.game.room.secret);
    expect(DECK.some((rule) => rule.label === nextSecret && !isTopic(rule.family))).toBe(true);
  });

  it('gives each player their own tests in private rooms and lets others test the same word', async () => {
    const { clients } = await room(GAME, ['Ann', 'Bob', 'Cat']);
    const [ann, bob, cat] = clients;
    ann.send({ t: 'testVisibility', shared: false });
    await cat.state((s) => s.shareTests === false);
    ann.send({ t: 'begin' });
    const start = await ann.state((s) => s.status === 'play');
    expect(start.shareTests).toBe(false);
    const game = start.game;
    const seeds = (start.examples as { word: string }[]).map(({ word }) => word);
    const [first, second] = ['zebra', 'tomato', 'penguin', 'pancake'].filter((word) => !seeds.includes(word));
    ann.send({ t: 'word', game, word: first });
    await ann.state((s) => (s.examples as unknown[])?.length === 3);
    bob.send({ t: 'word', game, word: first });
    await bob.state((s) => (s.examples as unknown[])?.length === 3);
    bob.send({ t: 'word', game, word: second });
    await bob.state((s) => (s.examples as unknown[])?.length === 4);
    const before = cat.msgs.filter((s) => s.status === 'play');
    expect(before.length).toBeGreaterThan(0);
    for (const s of before) expect(s.examples).toEqual(start.examples);
    const after = await ann.state((s) => (s.examples as unknown[])?.length === 3);
    expect(after.examples).not.toContainEqual(expect.objectContaining({ word: second }));
  });

  it('shows private human tests to the judge and tester while keeping them from other players', async () => {
    const { clients, ids } = await room(GAME, ['Ann', 'Bob', 'Cat']);
    const [ann, bob, cat] = clients;
    ann.send({ t: 'mode', mode: 'human' });
    ann.send({ t: 'testVisibility', shared: false });
    await cat.state((s) => s.mode === 'human' && s.shareTests === false);
    ann.send({ t: 'begin' });
    const { game } = await ann.state((s) => s.status === 'setup');
    ann.send({ t: 'rule', game, rule: 'Double letter', inside: 'coffee', outside: 'tea' });
    const initial = await cat.state((s) => s.status === 'play');
    cat.drain();
    bob.send({ t: 'word', game, word: 'llama' });
    await ann.state((s) => (s.submissions as { word: string }[]).some((p) => p.word === 'llama'));
    ann.send({ t: 'verdict', game, kind: 'word', text: 'llama', id: ids[1], accept: true });
    const tested = { word: 'llama', inside: true };
    expect((await ann.state((s) => (s.examples as unknown[])?.length === 3)).examples).toContainEqual(tested);
    expect((await bob.state((s) => (s.examples as unknown[])?.length === 3)).examples).toContainEqual(tested);
    const other = await cat.state((s) => s.status === 'play');
    expect(other).toMatchObject({ examples: initial.examples, submissions: [] });
  });

  it('honors each ten-second window after the round clock, then expires the attempt', async () => {
    const { code, clients } = await room(GAME, ['Ann', 'Bob']);
    const [ann, bob] = clients;
    ann.send({ t: 'begin' });
    const start = await ann.state((s) => s.status === 'play');
    ann.send({ t: 'solve', game: start.game });
    await ann.state((s) => s.attempt === 'choosing');
    await insideRoom(code, (i) => {
      i.game.room.roundEnds = Date.now() - 1;
      i.timers.round = Date.now() - 1;
    });
    await runDurableObjectAlarm(stub(code));
    const extended = await ann.state((s) => s.status === 'play' && s.endsIn === 0);
    expect(extended.attempt).toBe('choosing');
    expect(extended.solveIn).toBeGreaterThan(0);

    await insideRoom(code, (i) => {
      i.game.room.players[0].solveBy = Date.now() - 1;
      i.timers.solve = Date.now() - 1;
    });
    await runDurableObjectAlarm(stub(code));
    expect(await bob.state((s) => s.status === 'result')).toMatchObject({ winner: null });
  });

  it('keeps the human rule and guesses private, accepts a verdict and rotates judge', async () => {
    const { clients, ids } = await room(GAME, ['Ann', 'Bob', 'Cat']);
    const [ann, bob, cat] = clients;
    ann.send({ t: 'mode', mode: 'human' });
    await bob.state((s) => s.mode === 'human');
    ann.send({ t: 'begin' });
    const setup = await ann.state((s) => s.status === 'setup');
    expect(setup.judge).toBe(ids[0]);
    const game = setup.game;
    const secret = 'Has a double letter';
    ann.send({ t: 'rule', game, rule: secret, inside: 'coffee', outside: 'tea' });
    expect(await ann.state((s) => s.status === 'play')).toMatchObject({ secret });
    expect(await bob.state((s) => s.status === 'play')).toMatchObject({ secret: '' });
    bob.send({ t: 'word', game, word: 'llama' });
    await ann.state((s) => (s.submissions as { word: string }[]).some((p) => p.word === 'llama'));
    ann.send({ t: 'verdict', game, kind: 'word', text: 'llama', id: ids[1], accept: true });
    const board = await cat.state((s) => (s.examples as unknown[])?.length === 3);
    expect(board.examples).toContainEqual({ word: 'llama', inside: true });

    const guess = 'Two identical letters next to each other';
    bob.send({ t: 'guess', game, guess });
    const inbox = await ann.state((s) => (s.submissions as { guess: string }[]).some((p) => p.guess === guess));
    expect(inbox.secret).toBe(secret);
    expect(await cat.state((s) => (s.examples as unknown[])?.length === 3)).toMatchObject({ submissions: [], pendingGuess: '', secret: '' });
    ann.send({ t: 'verdict', game, kind: 'guess', text: guess, id: ids[1], accept: true });
    expect(await cat.state((s) => s.status === 'result')).toMatchObject({ winner: ids[1], secret });
    ann.send({ t: 'begin' });
    expect(await cat.state((s) => s.status === 'setup' && s.game === 2)).toMatchObject({ judge: ids[1] });
  });

  it('saves the winner by name', async () => {
    const { code, clients, ids } = await room(GAME, ['Ann', 'Bob']);
    const [ann, bob] = clients;
    ann.send({ t: 'begin' });
    const { game } = await bob.state((s) => s.status === 'play');
    const secret = await insideRoom(code, (i) => i.game.room.secret);
    bob.send({ t: 'solve', game });
    const { choices } = await bob.state((s) => s.attempt === 'choosing');
    bob.send({ t: 'pick', game, index: (choices as string[]).indexOf(secret) });
    // The view keeps the seat id; the match log gets the name
    expect(await ann.state((s) => s.status === 'result')).toMatchObject({ winner: ids[1] });
    const match = await savedMatch(code);
    expect(match.winner).toBe('Bob');
    expect(match.players.map((p) => [p.name, p.won])).toEqual([['Ann', false], ['Bob', true]]);
  });

  it('saves no winner when nobody cracks the rule', async () => {
    const { code, clients } = await room(GAME, ['Ann', 'Bob']);
    clients[0].send({ t: 'begin' });
    const { game } = await clients[0].state((s) => s.status === 'play');
    const secret = await insideRoom(code, (i) => i.game.room.secret);
    for (const client of clients) {
      client.send({ t: 'solve', game });
      const { choices } = await client.state((s) => s.attempt === 'choosing');
      client.send({ t: 'pick', game, index: (choices as string[]).findIndex((label) => label !== secret) });
    }
    expect(await clients[0].state((s) => s.status === 'result')).toMatchObject({ winner: null });
    const match = await savedMatch(code);
    expect(match.winner).toBeNull();
    expect(match.players.map((p) => [p.name, p.won])).toEqual([['Ann', false], ['Bob', false]]);
  });
});
