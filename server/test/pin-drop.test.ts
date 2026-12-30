import { env, runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import * as E from '../../web/pin-drop/js/engine.js';
import { PAKISTAN } from '../src/data/pin-drop-pakistan.js';
import { WORLD } from '../src/data/pin-drop-world.js';
import { type Msg, playersOf, room, TestClient } from './helpers';

const GAME = 'pin-drop';
interface Place { name: string; lat: number; lng: number }
interface Inner {
  game: { room: { places: Place[]; round: number; roundEnds: number; revealEnds: number; status: string } };
  timers: Record<string, number>;
}
const stub = (code: string) => env.ROOMS.get(env.ROOMS.idFromName(GAME + ':' + code));
const inside = <T>(code: string, read: (r: Inner) => T) => runInDurableObject(stub(code), (o) => read(o as unknown as Inner));
const answerOf = (code: string) => inside(code, (i) => i.game.room.places[i.game.room.round - 1]);
/** Run the room's clock forward to the end of the round (or reveal) and fire the alarm. */
async function expire(code: string, timer: 'round' | 'next') {
  await inside(code, (i) => {
    const past = Date.now() - 1;
    if (timer === 'round') i.game.room.roundEnds = past;
    else i.game.room.revealEnds = past;
    i.timers[timer] = past;
  });
  await runDurableObjectAlarm(stub(code));
}
const pin = (c: TestClient, s: Msg, lat: number, lng: number, lock = false) =>
  c.send({ t: 'pin', game: s.game, round: s.round, lat, lng, lock });
const results = (s: Msg) => s.results as Array<{ id: string; km: number | null; points: number; bullseye: boolean; lat: number | null }>;

describe('Pin Drop', () => {
  it('plays a Pakistan game to the end: names only during a round, scores by distance, podium and awards', async () => {
    const { code, clients, ids } = await room(GAME, ['Ann', 'Bob']);
    const [ann, bob] = clients;
    ann.send({ t: 'settings', map: 'pakistan', rounds: 5 });
    await bob.state((s) => s.map === 'pakistan' && s.rounds === 5);
    ann.send({ t: 'begin' });

    for (let round = 1; round <= 5; round++) {
      const s = await bob.state((x) => x.status === 'play' && x.round === round);
      const answer = await answerOf(code);
      expect(PAKISTAN.some(([name, lat, lng]) => name === answer.name && lat === answer.lat && lng === answer.lng)).toBe(true);
      // Only the name and kind go out before the reveal: no coordinates anywhere in the view
      expect(s.place).toEqual({ name: answer.name, kind: expect.any(String) });
      expect(s.answer).toBeNull();
      expect(JSON.stringify(s)).not.toContain(String(answer.lat));
      expect(JSON.stringify(s)).not.toContain(String(answer.lng));

      // Ann pins the exact spot; Bob is 0.5° north (about 56 km)
      pin(ann, s, answer.lat, answer.lng, true);
      const waiting = await bob.state((x) => playersOf(x).some((p) => p.id === ids[0] && p.locked));
      expect(waiting.status).toBe('play');
      expect(JSON.stringify(waiting)).not.toContain(String(answer.lat));
      pin(bob, s, answer.lat + 0.5, answer.lng);
      bob.send({ t: 'lock', game: s.game, round });
      const r = await ann.state((x) => x.status === 'reveal' && x.round === round);
      expect(r.answer).toMatchObject({ name: answer.name, lat: answer.lat, lng: answer.lng });
      const [a, b] = results(r);
      expect(a).toMatchObject({ id: ids[0], points: 1200, bullseye: true });
      expect(a.km).toBeLessThan(0.01);
      expect(b.km).toBeCloseTo(55.6, 0);
      expect(b.points).toBe(E.scorePin(b.km, 'pakistan').points);
      expect(b.bullseye).toBe(false);
      if (round < 5) ann.send({ t: 'next', round });
    }
    await expire(code, 'next');
    const over = await bob.state((x) => x.status === 'over');
    const scores = playersOf(over).map((p) => p.score as number);
    expect(scores[0]).toBe(6000);
    expect(scores[1]).toBeLessThan(scores[0]);
    // The match log keeps the winner's name, not the seat id
    const saved = () => env.DB.prepare('SELECT winner FROM matches WHERE game = ? AND room = ?').bind(GAME, code).first('winner');
    await expect.poll(saved).toBe('Ann');
    const awards = over.awards as Array<{ title: string; text: string }>;
    expect(awards.map((a) => a.title)).toEqual(expect.arrayContaining(['Closest pin', 'Worst miss', 'Most bullseyes', 'Quickest lock-in']));
    expect(awards.find((a) => a.title === 'Most bullseyes')!.text).toBe('Ann, 5 bullseyes');
    expect(awards.find((a) => a.title === 'Worst miss')!.text).toMatch(/^Bob, 5\d km off on /);

    ann.send({ t: 'lobby' });
    await bob.state((x) => x.status === 'lobby');
  });

  it('world games use world places; other players never see where you pinned', async () => {
    const { code, clients, ids } = await room(GAME, ['Ann', 'Bob', 'Cat']);
    const [ann, bob, cat] = clients;
    ann.send({ t: 'begin' });
    const s = await cat.state((x) => x.status === 'play');
    expect(s).toMatchObject({ map: 'world', rounds: 10, round: 1, total: 10, myPin: null });
    const answer = await answerOf(code);
    expect(WORLD.some(([name]) => name === answer.name)).toBe(true);
    pin(ann, s, 12.3456, 45.6789);
    expect((await ann.state((x) => x.myPin !== null)).myPin).toEqual({ lat: 12.3456, lng: 45.6789 });
    const seen = await bob.state((x) => playersOf(x).some((p) => p.id === ids[0] && p.pinned));
    expect(JSON.stringify(seen)).not.toContain('12.3456');
    expect(seen.myPin).toBeNull();
    // Moving the pin before locking in is fine
    pin(ann, s, 1.5, 2.5);
    expect((await ann.state((x) => (x.myPin as { lat: number } | null)?.lat === 1.5)).myPin).toEqual({ lat: 1.5, lng: 2.5 });
    for (const c of [bob, cat]) expect(c.msgs.filter((m) => m.t === 'state').every((m) => !JSON.stringify(m).includes('2.5,'))).toBe(true);
  });

  it('time running out reveals: an unlocked pin still counts, no pin scores 0; bad pins are ignored', async () => {
    const { code, clients, ids } = await room(GAME, ['Ann', 'Bob']);
    const [ann, bob] = clients;
    ann.send({ t: 'begin' });
    const s = await ann.state((x) => x.status === 'play');
    const answer = await answerOf(code);
    for (const [lat, lng] of [[91, 0], [Number.NaN, 0]]) ann.send({ t: 'pin', game: s.game, round: s.round, lat, lng });
    ann.send({ t: 'pin', game: s.game, round: 99, lat: answer.lat, lng: answer.lng });   // stale round
    ann.send({ t: 'lock', game: s.game, round: s.round });                               // no pin to lock
    pin(bob, s, answer.lat, answer.lng);                                                  // placed, never locked
    await ann.state((x) => playersOf(x).some((p) => p.id === ids[1] && p.pinned));
    await expire(code, 'round');
    const r = await ann.state((x) => x.status === 'reveal');
    expect(results(r)).toEqual([
      { id: ids[0], lat: null, lng: null, km: null, points: 0, bullseye: false },
      expect.objectContaining({ id: ids[1], points: 1200, bullseye: true }),
    ]);
    // Late pins after the reveal change nothing
    pin(ann, s, answer.lat, answer.lng, true);
    await expire(code, 'next');
    const next = await bob.state((x) => x.status === 'play' && x.round === 2);
    expect(playersOf(next).map((p) => p.score)).toEqual([0, 1200]);
  });

  it('a player leaving does not hold up the round, and the host role passes on', async () => {
    const { clients, ids } = await room(GAME, ['Ann', 'Bob', 'Cat']);
    const [ann, bob, cat] = clients;
    ann.send({ t: 'begin' });
    const s = await bob.state((x) => x.status === 'play');
    pin(bob, s, 10, 10, true);
    pin(cat, s, 20, 20, true);
    await bob.state((x) => playersOf(x).filter((p) => p.locked).length === 2);
    ann.close();   // the host leaves without locking in
    const r = await bob.state((x) => x.status === 'reveal');
    expect(playersOf(r).find((p) => p.id === ids[1])!.isHost).toBe(true);
    expect(results(r).find((x) => x.id === ids[0])).toMatchObject({ km: null, points: 0 });
    // Non-hosts can't skip; the new host can
    cat.send({ t: 'next', round: r.round });
    bob.send({ t: 'next', round: r.round });
    const two = await cat.state((x) => x.status === 'play' && x.round === 2);
    expect(two.round).toBe(2);
  });

  it('only the host changes settings and starts; latecomers watch until the next game', async () => {
    const { code, clients } = await room(GAME, ['Ann', 'Bob']);
    const [ann, bob] = clients;
    bob.send({ t: 'settings', map: 'pakistan', rounds: 15 });
    bob.send({ t: 'begin' });
    ann.send({ t: 'settings', rounds: 7 });   // not a choice
    ann.send({ t: 'settings', map: 'mars' });
    ann.send({ t: 'settings', rounds: 15 });
    const set = await bob.state((x) => x.rounds === 15);
    expect(set).toMatchObject({ status: 'lobby', map: 'world' });
    ann.send({ t: 'begin' });
    await bob.state((x) => x.status === 'play');
    const dee = await TestClient.open(`/${GAME}/ws?code=${code}`);
    dee.join('Dee');
    const view = await dee.state((x) => x.status === 'play');
    expect(playersOf(view).find((p) => p.name === 'Dee')).toMatchObject({ inGame: false });
    expect(view.place).toMatchObject({ name: expect.any(String) });
    dee.send({ t: 'pin', game: view.game, round: view.round, lat: 1, lng: 1, lock: true });
    pin(ann, view, 1, 1, true);
    pin(bob, view, 2, 2, true);
    const r = await dee.state((x) => x.status === 'reveal');
    expect(results(r).map((x) => x.id)).toHaveLength(2);
  });

  it('reads both maps from D1, and tells the host when the places cannot be loaded', async () => {
    const rows = await env.DB.prepare('SELECT map, COUNT(*) AS n FROM pin_places WHERE active = 1 GROUP BY map ORDER BY map')
      .all<{ map: string; n: number }>();
    expect(rows.results).toEqual([{ map: 'pakistan', n: PAKISTAN.length }, { map: 'world', n: WORLD.length }]);

    const { code, clients: [ann] } = await room(GAME, ['Ann']);
    ann.send({ t: 'begin' });
    await ann.state((x) => x.status === 'play');
    const places = await inside(code, (i) => i.game.room.places.map((p) => p.name));
    await env.DB.prepare('UPDATE pin_places SET active = 0').run();
    try {
      // The game in progress keeps its own copy
      await expire(code, 'round');
      await expire(code, 'next');
      expect((await ann.state((x) => x.status === 'play' && x.round === 2)).place).toMatchObject({ name: places[1] });
      const other = await room(GAME, ['Bob']);
      other.clients[0].send({ t: 'begin' });
      expect((await other.clients[0].next((m) => m.t === 'toast')).text).toMatch(/Couldn’t load/);
      await env.DB.prepare('UPDATE pin_places SET active = 1').run();
      other.clients[0].send({ t: 'begin' });
      await other.clients[0].state((x) => x.status === 'play');
    } finally {
      await env.DB.prepare('UPDATE pin_places SET active = 1').run();
    }
  });
});
