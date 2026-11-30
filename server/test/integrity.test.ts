// Fair-play signs (core/integrity.ts): the Cheater badge for automated browsers (never saved)
// and "on another tab or app" during a round.
import { env, runInDurableObject, SELF } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { playersOf, sleep, TestClient, type Msg } from './helpers';

const BASE = 'https://play.test';

async function newGuest() {
  const res = await SELF.fetch(`${BASE}/api/guest`, { method: 'POST' });
  const { token } = (await res.json()) as { token: string };
  return { token, key: `g:${token.slice(0, token.lastIndexOf('.'))}` };
}
type Guest = Awaited<ReturnType<typeof newGuest>>;

async function seat(game: string, name: string, g: Guest, query: string, extra: Msg = {}) {
  const c = await TestClient.open(`/${game}/ws?${query}`);
  c.join(name, { guest: g.token, ...extra });
  const w = await c.next((m) => m.t === 'welcome');
  return { c, id: w.id as string, code: w.code as string };
}

const rows = async (sql: string, ...args: unknown[]) => (await env.DB.prepare(sql).bind(...args).all<Record<string, unknown>>()).results;
const who = (s: Msg, name: string) => ((playersOf(s) || []).find((p) => p.name === name) || {}) as Record<string, unknown>;
/** The newest view: everything older is dropped. */
async function newest(c: TestClient): Promise<Msg> {
  await sleep(150);
  const all = c.msgs.filter((m) => m.t === 'state');
  c.drain();
  return all[all.length - 1];
}
type AnyRoom = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const inside = <T>(game: string, code: string, fn: (room: AnyRoom) => T) =>
  runInDurableObject(env.ROOMS.get(env.ROOMS.idFromName(`${game}:${code}`)), (i) => fn((i as AnyRoom).game.room));

describe('Cheater badge (navigator.webdriver)', () => {
  it('marks the automated player for everyone, keeps it through a refresh, and saves nothing of theirs', async () => {
    const hana = await newGuest();
    const robo = await newGuest();
    const h = await seat('fast-fingers', 'Hana', hana, 'create=1');
    const r = await seat('fast-fingers', 'Robo', robo, `code=${h.code}`, { wd: true });
    const lobby = await h.c.state((s) => playersOf(s).length === 2);
    expect(who(lobby, 'Robo').automated).toBe(true);
    expect(who(lobby, 'Hana').automated).toBeUndefined();

    h.c.send({ t: 'start' });
    const race = await h.c.next((m) => m.t === 'state' && m.phase === 'race', 6000);

    // A refresh mid-game that no longer reports it keeps the badge (it belongs to the seat)
    r.c.close();
    const again = await seat('fast-fingers', 'Robo', robo, `code=${h.code}`);
    expect(who(await again.c.state((x) => who(x, 'Robo').connected === true), 'Robo').automated).toBe(true);
    const len = String(race.text).length;
    await inside('fast-fingers', h.code, (room) => { room.raceStart = Date.now() - 120000; });
    h.c.send({ t: 'prog', pos: len, err: 0, ms: 60000 });
    again.c.send({ t: 'prog', pos: len, err: 0, ms: 50000 });
    await h.c.state((s) => s.status === 'over');

    // Hana's game is saved, Robo is nowhere
    let match: Array<Record<string, unknown>> = [];
    for (let i = 0; i < 40 && !match.length; i++) {
      match = await rows('SELECT players, winner FROM matches WHERE game = ?1 AND room = ?2', 'fast-fingers', h.code);
      if (!match.length) await sleep(50);
    }
    expect(String(match[0].players)).toContain('Hana');
    expect(String(match[0].players)).not.toContain('Robo');
    expect(match[0].winner).toBe('Hana');
    expect(await rows('SELECT * FROM player_stats WHERE player_id = ?1', robo.key)).toEqual([]);
    expect((await rows('SELECT * FROM player_stats WHERE player_id = ?1', hana.key)).length).toBeGreaterThan(0);
  });

  it('only applies in the games that show it', async () => {
    const g = await newGuest();
    const h = await seat('guesstimate', 'Hana', g, 'create=1', { wd: true });
    const s = await h.c.state((x) => Boolean(who(x, 'Hana').name));
    expect(who(s, 'Hana').automated).toBeUndefined();
  });

  it('dailies and practice from an automated browser are played but never saved', async () => {
    const g = await newGuest();
    const call = (action: string, body: Msg = {}) => SELF.fetch(`${BASE}/api/fast-fingers/daily/${action}`, {
      method: 'POST',
      headers: { 'X-Guest': g.token, 'X-Automated': '1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Robo', ...body }),
    }).then((res) => res.json() as Promise<Record<string, any>>); // eslint-disable-line @typescript-eslint/no-explicit-any
    const { text } = await call('next');
    const day = new Date().toISOString().slice(0, 10);
    const row = await env.DB.prepare('SELECT state FROM daily_sessions WHERE game = ?1 AND day = ?2 AND player_id = ?3')
      .bind('fast-fingers', day, g.key).first<{ state: string }>();
    const st = JSON.parse(row!.state);
    st.startedAt = Date.now() - 60000;
    await env.DB.prepare('UPDATE daily_sessions SET state = ?1 WHERE game = ?2 AND day = ?3 AND player_id = ?4')
      .bind(JSON.stringify(st), 'fast-fingers', day, g.key).run();
    const done = await call('finish', { pos: text.length, err: 0, ms: 55000 });
    expect(done.done).toBe(true);
    expect(await rows('SELECT * FROM daily_results WHERE player_id = ?1', g.key)).toEqual([]);
    expect(await rows('SELECT * FROM player_stats WHERE player_id = ?1', g.key)).toEqual([]);

    const practice = await SELF.fetch(`${BASE}/api/fast-fingers/practice`, {
      method: 'POST',
      headers: { 'X-Guest': g.token, 'X-Automated': '1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ chars: 200, ms: 60000 }),
    });
    expect(practice.status).toBe(200);
    expect(await rows('SELECT * FROM player_stats WHERE player_id = ?1', g.key)).toEqual([]);
  });
});

describe('Claude in Chrome on the page', () => {
  it('a player whose page reports the agent mid-race gets the badge (saying why) and nothing of theirs is saved', async () => {
    const hana = await newGuest();
    const ali = await newGuest();
    const h = await seat('fast-fingers', 'Hana', hana, 'create=1');
    const a = await seat('fast-fingers', 'Ali', ali, `code=${h.code}`);
    const lobby = await h.c.state((s) => playersOf(s).length === 2);
    expect(who(lobby, 'Ali').automated).toBeUndefined();
    h.c.send({ t: 'start' });
    const race = await h.c.next((m) => m.t === 'state' && m.phase === 'race', 6000);
    a.c.send({ t: 'agent' });
    const marked = await h.c.state((s) => who(s, 'Ali').automated === true);
    expect(who(marked, 'Ali').agent).toBe(true);
    expect(who(marked, 'Hana').automated).toBeUndefined();
    a.c.send({ t: 'agent' });   // again: nothing changes

    const len = String(race.text).length;
    await inside('fast-fingers', h.code, (room) => { room.raceStart = Date.now() - 120000; });
    h.c.send({ t: 'prog', pos: len, err: 0, ms: 60000 });
    await h.c.state((s) => (playersOf(s).find((p) => p.name === 'Hana')?.g as { done?: boolean } | null)?.done === true);
    a.c.send({ t: 'prog', pos: len, err: 0, ms: 50000 });
    await h.c.state((s) => s.status === 'over');
    let match: Array<Record<string, unknown>> = [];
    for (let i = 0; i < 40 && !match.length; i++) {
      match = await rows('SELECT players, winner FROM matches WHERE game = ?1 AND room = ?2', 'fast-fingers', h.code);
      if (!match.length) await sleep(50);
    }
    expect(String(match[0].players)).not.toContain('Ali');
    expect(match[0].winner).toBe('Hana');
    expect(await rows('SELECT * FROM player_stats WHERE player_id = ?1', ali.key)).toEqual([]);
  });

  it('works from the hello too, in Rotten as well, and not in other games', async () => {
    const r = await seat('rotten', 'Hana', await newGuest(), 'create=1', { agent: true });
    const rs = await r.c.state((x) => Boolean(who(x, 'Hana').name));
    expect(who(rs, 'Hana')).toMatchObject({ automated: true, agent: true });
    const g = await seat('guesstimate', 'Hana', await newGuest(), 'create=1', { agent: true });
    g.c.send({ t: 'agent' });
    await sleep(100);
    const gs = await g.c.state((x) => Boolean(who(x, 'Hana').name));
    expect(who(gs, 'Hana').automated).toBeUndefined();
  });
});

describe('On another tab or app', () => {
  it('shows only while a round is on, clears on coming back, and ignores junk', async () => {
    const h = await seat('melonburst', 'Hana', await newGuest(), 'create=1');
    const a = await seat('melonburst', 'Ali', await newGuest(), `code=${h.code}`);
    await h.c.state((s) => playersOf(s).length === 2);

    // In the lobby it's stored but not shown
    a.c.send({ t: 'focus', away: true });
    expect(who(await newest(h.c), 'Ali').elsewhere).toBeUndefined();
    a.c.send({ t: 'focus', away: false });

    h.c.send({ t: 'start' });
    await h.c.state((s) => s.status === 'play');
    a.c.send({ t: 'focus', away: true });
    await h.c.state((s) => who(s, 'Ali').elsewhere === true);
    a.c.send({ t: 'focus', away: 'yes' });   // not a real true/false: ignored
    a.c.send({ t: 'focus', away: false });
    await h.c.state((s) => who(s, 'Ali').elsewhere === undefined);

    // Leaving the room while away doesn't leave the sign behind after a rejoin
    a.c.send({ t: 'focus', away: true });
    await h.c.state((s) => who(s, 'Ali').elsewhere === true);
    a.c.close();
    await h.c.state((s) => who(s, 'Ali').connected === false && who(s, 'Ali').elsewhere === undefined);
  });

  it('works in Rotten too (its own seat code)', async () => {
    const h = await seat('rotten', 'Hana', await newGuest(), 'create=1');
    const a = await seat('rotten', 'Ali', await newGuest(), `code=${h.code}`, { wd: true });
    const lobby = await h.c.state((s) => playersOf(s).length === 2);
    expect(who(lobby, 'Ali').automated).toBe(true);
    h.c.send({ t: 'start' });
    await h.c.state((s) => s.status === 'play');
    a.c.send({ t: 'focus', away: true });
    await h.c.state((s) => who(s, 'Ali').elsewhere === true);
  });
});
