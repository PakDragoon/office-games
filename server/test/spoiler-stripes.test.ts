import { env, runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { playersOf, room } from './helpers';

const GAME = 'spoiler-stripes';
interface Round { choices: { id: number; title: string }[]; correct: number }
interface Inner { timers: Record<string, number>; game: { room: { deck: Round[]; recent: number[] } } }
const stub = (code: string) => env.ROOMS.get(env.ROOMS.idFromName(GAME + ':' + code));
const inside = <T>(code: string, fn: (r: Inner) => T) => runInDurableObject(stub(code), (o) => fn(o as unknown as Inner));
/** End the current phase now. */
async function skip(code: string) {
  await inside(code, (i) => { i.timers.phase = Date.now() - 1; });
  await runDurableObjectAlarm(stub(code));
}

describe('Spoiler Stripes', () => {
  it('keeps the answer private until the reveal, locks the first valid pick and scores it', async () => {
    const { clients, code } = await room(GAME, ['Ann', 'Bob']);
    const [a, b] = clients;
    b.send({ t: 'begin' });
    b.send({ t: 'mode', hard: true });
    a.send({ t: 'begin' });
    const ready = await a.state((s) => s.status === 'ready');
    expect(ready.hard).toBe(false);
    for (const key of ['strip', 'choices', 'deck', 'recap']) expect(ready).not.toHaveProperty(key);
    await skip(code);
    const pick = await a.state((s) => s.status === 'pick');
    expect(atob(pick.strip as string)).toHaveLength(480);
    expect(pick.choices).toHaveLength(3);
    for (const c of pick.choices as object[]) expect(Object.keys(c).sort()).toEqual(['title', 'year']);
    for (const key of ['correct', 'strips', 'source']) expect(pick).not.toHaveProperty(key);

    // The one right answer is the film whose colours were sent
    const rows = await env.DB.prepare('SELECT title, year FROM stripe_films WHERE strip = ?').bind(pick.strip as string).all<{ title: string; year: number }>();
    const right = (pick.choices as { title: string; year: number }[]).findIndex((c) => c.title === rows.results[0].title && c.year === rows.results[0].year);
    const move = { t: 'pick', game: ready.game, round: 1 };
    a.send({ ...move, index: right, round: 0 });
    a.send({ ...move, index: 3 });
    a.send({ ...move, index: right });
    a.send({ ...move, index: (right + 1) % 3 });
    const hidden = await b.state((s) => playersOf(s).some((p) => p.locked));
    expect(playersOf(hidden)[0]).toMatchObject({ score: 0, hits: 0 });
    expect(playersOf(hidden)[0]).not.toHaveProperty('pick');
    expect(playersOf(hidden)[0]).not.toHaveProperty('gain');
    await skip(code);
    const reveal = await a.state((s) => s.status === 'reveal');
    expect(reveal.correct).toBe(right);
    expect((reveal.strips as string[])[right]).toBe(pick.strip);
    expect(playersOf(reveal).map((p) => p.pick)).toEqual([right, -1]);
    expect(playersOf(reveal)[0].score).toBeGreaterThan(900);
    expect(playersOf(reveal)[1].score).toBe(0);
  });

  it('plays a whole game alone, remembers the films and deals new ones next time', async () => {
    const { clients: [a], code } = await room(GAME, ['Ann']);
    a.send({ t: 'mode', hard: true });
    a.send({ t: 'begin' });
    await a.state((s) => s.status === 'ready' && s.hard === true);
    for (let i = 0; i < 30; i++) await skip(code);
    const end = await a.state((s) => s.status === 'result');
    expect(end.recap).toHaveLength(10);
    const first = await inside(code, (i) => [...i.game.room.recent]);
    a.send({ t: 'begin' });
    await a.state((s) => s.status === 'ready' && s.game === 2);
    const all = await inside(code, (i) => [...i.game.room.recent]);
    expect(first).toHaveLength(10);
    expect(new Set(all).size).toBe(20);
  });

  it('lets the host choose the time to pick, in the lobby only', async () => {
    const { clients: [a, b], code } = await room(GAME, ['Ann', 'Bob']);
    expect((await b.state((s) => s.status === 'lobby')).seconds).toBe(15);
    b.send({ t: 'time', seconds: 90 });
    a.send({ t: 'time', seconds: 45 });
    a.send({ t: 'time', seconds: 120 });
    expect((await b.state((s) => s.seconds !== 15)).seconds).toBe(120);
    a.send({ t: 'begin' });
    await a.state((s) => s.status === 'ready');
    a.send({ t: 'time', seconds: 15 });
    await skip(code);
    const pick = await a.state((s) => s.status === 'pick');
    expect(pick.seconds).toBe(120);
    expect(pick.endsIn).toBeGreaterThan(115_000);
    // A quick right answer still scores near the top, measured against the longer clock
    const right = await inside(code, (i) => i.game.room.deck[0].correct);
    a.send({ t: 'pick', game: pick.game, round: 1, index: right });
    await b.state((s) => playersOf(s).some((p) => p.locked));
    await skip(code);
    const reveal = await a.state((s) => s.status === 'reveal');
    expect(playersOf(reveal)[0].score).toBeGreaterThan(950);
  });

  it('leaves out films that are switched off', async () => {
    await env.DB.prepare("UPDATE stripe_films SET active = 0 WHERE source <> 'fade' AND id > 200").run();
    const { clients: [a], code } = await room(GAME, ['Ann']);
    a.send({ t: 'mode', hard: true });
    a.send({ t: 'begin' });
    await a.state((s) => s.status === 'ready');
    const ids = await inside(code, (i) => i.game.room.deck.flatMap((q) => q.choices.map((c) => c.id)));
    const off = await env.DB.prepare('SELECT id FROM stripe_films WHERE active = 0').all<{ id: number }>();
    const gone = new Set(off.results.map((r) => r.id));
    expect(gone.size).toBeGreaterThan(300);
    expect(ids.filter((id) => gone.has(id))).toEqual([]);
  });
});
