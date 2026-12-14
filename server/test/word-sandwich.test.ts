import { env, runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { playersOf, room, TestClient, type Msg } from './helpers';

const GAME = 'word-sandwich';
const stub = (code: string) => env.ROOMS.get(env.ROOMS.idFromName(`${GAME}:${code}`));

async function fire(code: string, timer: string) {
  await runInDurableObject(stub(code), (object) => {
    const timers = (object as unknown as { timers: Record<string, number> }).timers;
    expect(timers[timer]).toBeGreaterThan(0);
    timers[timer] = Date.now() - 1;
  });
  await runDurableObjectAlarm(stub(code));
}

async function settings(host: TestClient, extra: Msg) {
  host.send({ t: 'settings', letters: 'duel', timer: 0, minLength: 3, target: 3, ...extra });
  await host.state((s) => s.status === 'lobby' && (s.settings as Msg).target === 3);
}

function send(client: TestClient, state: Msg, message: Msg) {
  client.send({ game: state.game, round: state.round, ...message });
}

function pick(client: TestClient, state: Msg, letter: string) {
  send(client, state, { t: 'letter', attempt: state.attempt, letter });
}

describe('Word Sandwich', () => {
  it('keeps picks private, skips stale guesses, and scores a rare dictionary word once', async () => {
    const { code, clients: [host, guest], ids } = await room(GAME, ['Ann', 'Bob']);
    await settings(host, { minLength: 5 });
    host.send({ t: 'begin' });
    const first = await host.state((s) => s.status === 'choose');
    expect(first).toMatchObject({ mySide: 'first', myLetter: '', pair: '' });
    pick(host, first, 'S');
    const hidden = await guest.state((s) => s.status === 'choose' && playersOf(s)[0].locked === true);
    expect(hidden).toMatchObject({ mySide: 'last', myLetter: '', pair: '' });
    expect(playersOf(hidden)[0]).not.toHaveProperty('letter');
    pick(guest, hidden, 'E');
    const play = await host.state((s) => s.status === 'race');
    expect(play).toMatchObject({ pair: 'se', endsIn: null, examples: [] });
    send(host, play, { t: 'guess', word: 'sea' });
    expect(await host.next((m) => m.t === 'invalidWord')).toMatchObject({ text: 'Use at least 5 letters.' });
    send(host, play, { t: 'guess', word: 'szzle' });
    expect(await host.next((m) => m.t === 'invalidWord')).toMatchObject({ text: 'That word isn’t in the game dictionary.' });
    send(host, play, { t: 'guess', round: 0, word: 'stone' });
    send(host, play, { t: 'guess', word: ' Saccharase ' });
    await host.state((s) => s.status === 'reveal');
    send(guest, play, { t: 'guess', word: 'snake' });
    const reveal = await guest.state((s) => s.status === 'reveal');
    expect(reveal.last).toMatchObject({ word: 'saccharase', winner: ids[0] });
    expect(playersOf(reveal).map((p) => p.score)).toEqual([1, 0]);
    expect(guest.msgs.some((m) => m.t === 'invalidWord')).toBe(false);
    await fire(code, 'next');
    expect(await host.state((s) => s.status === 'choose' && s.round === 2)).toMatchObject({ mySide: 'last' });
  });

  it('redraws an unplayable human pair and falls back to the computer after a second miss', async () => {
    const { clients: [host, guest] } = await room(GAME, ['Ann', 'Bob']);
    await settings(host, { minLength: 6 });
    host.send({ t: 'begin' });
    const first = await host.state((s) => s.status === 'choose');
    pick(host, first, 'q');
    pick(guest, first, 'q');
    const retry = await host.state((s) => s.status === 'choose' && s.attempt === 2);
    expect(retry).toMatchObject({ round: 1, myLetter: '', pair: '' });
    pick(host, first, 's');
    pick(host, retry, 'q');
    pick(guest, retry, 'q');
    const play = await host.state((s) => s.status === 'race');
    expect(play.round).toBe(1);
    expect(play.pair).not.toBe('qq');
  });

  it('uses computer picks with three players and handles pass, timeout, and spectators', async () => {
    const { code, clients: [host, guest, third] } = await room(GAME, ['Ann', 'Bob', 'Cat']);
    await settings(host, { timer: 15, minLength: 6 });
    host.send({ t: 'begin' });
    const first = await host.state((s) => s.status === 'race');
    expect(first.endsIn).toBeGreaterThan(0);
    const spectator = await TestClient.open(`/${GAME}/ws?code=${code}`);
    spectator.join('Dan');
    await spectator.next((m) => m.t === 'welcome');
    send(host, first, { t: 'pass', on: true });
    await host.state((s) => s.status === 'race' && playersOf(s)[0].passed === true);
    host.drain();
    send(host, first, { t: 'pass', on: false });
    await host.state((s) => s.status === 'race' && playersOf(s)[0].passed === false);
    send(guest, first, { t: 'pass', on: true });
    send(third, first, { t: 'pass', on: true });
    await host.state((s) => s.status === 'race' && playersOf(s)[2].passed === true);
    send(host, first, { t: 'pass', on: true });
    const passed = await host.state((s) => s.status === 'reveal');
    expect(passed.last).toMatchObject({ reason: 'passed', winner: null });
    const examples = passed.examples as string[];
    expect(examples).toHaveLength(3);
    expect(examples.every((word) => word.length >= 6)).toBe(true);
    expect(playersOf(passed).map((p) => p.score)).toEqual([0, 0, 0, 0]);

    await fire(code, 'next');
    const second = await host.state((s) => s.status === 'race' && s.round === 2);
    expect(second.pair).not.toBe(first.pair);
    await fire(code, 'race');
    expect(await host.state((s) => s.status === 'reveal' && s.round === 2)).toMatchObject({ last: { reason: 'time' } });
  });

  it('ends an untimed match if a player leaves and does not return', async () => {
    const { code, clients: [host, guest] } = await room(GAME, ['Ann', 'Bob']);
    await settings(host, { letters: 'random' });
    host.send({ t: 'begin' });
    await host.state((s) => s.status === 'race' && s.endsIn === null);
    guest.close();
    await host.state((s) => s.status === 'race' && playersOf(s)[1].connected === false);
    await fire(code, 'rejoin');
    expect(await host.state((s) => s.status === 'result')).toMatchObject({ winner: null });
  });

  it('finishes when someone reaches the selected target and can start a fresh match', async () => {
    const { code, clients: [host], ids } = await room(GAME, ['Ann', 'Bob']);
    await settings(host, { letters: 'random' });
    host.send({ t: 'begin' });
    const play = await host.state((s) => s.status === 'race');
    // Seed the match state and prompt so this test can exercise the last point deterministically.
    await runInDurableObject(stub(code), (object) => {
      const { room: inner } = (object as unknown as { game: { room: { pair: string; players: { score: number }[] } } }).game;
      inner.pair = 'se';
      inner.players[0].score = 2;
    });
    send(host, play, { t: 'guess', word: 'stone' });
    const result = await host.state((s) => s.status === 'result');
    expect(result).toMatchObject({ winner: ids[0], last: { word: 'stone' } });
    host.send({ t: 'begin' });
    const rematch = await host.state((s) => s.status === 'race' && s.game === 2);
    expect(playersOf(rematch).map((p) => p.score)).toEqual([0, 0]);
  });
});
