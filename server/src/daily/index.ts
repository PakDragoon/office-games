import type { Env } from '../env';
import { automatedRequest } from '../core/integrity';
import { hmac } from '../auth';
import { dailyStreakWrites } from '../db/stats';
import { fastfingersDaily } from './fastfingers';
import { guesstimateDaily } from './guesstimate';
import { melonburstDaily } from './melonburst';
import { lettuceDaily } from './lettuce';
import { rottenDaily } from './rotten';

/**
 * Global daily puzzles. The server shows one step at a time and measures time itself, so a
 * result on the leaderboard is one the server watched happen. One day for everyone: UTC.
 */
export interface DailyGame<S = unknown> {
  /** The game's id, or `<game>:<mode>` for one of several dailies in a game (asked for with ?mode=). */
  id: string;
  /**
   * Where the player's daily stats go when they aren't the game's own `dailies` / `bestDaily`: a game
   * with several dailies writes `<key>:plays` and `<key>:best` under `game` (see bestDailyStat).
   */
  stats?: { game: string; key: string };
  /** 'asc': lower score wins (time). 'desc': higher score wins (points). */
  order: 'asc' | 'desc';
  /** Keep a day streak (days in a row with a finished daily) as the `streak` / `bestStreak` stats. */
  streak?: boolean;
  /** Today's puzzle number, as shown in the game. */
  number(day: string): number;
  /**
   * A fresh session for this day. `key` is secret: different from the public date, so nobody can work out tomorrow's puzzle.
   * `orderKey` is secret too but the same every day, for a daily that walks through its puzzles in a shuffled order.
   */
  start(day: string, key: string, orderKey?: string, puzzle?: string): S;
  /** For a daily whose puzzles live in D1: read the day's. `start` gets it as `puzzle`. */
  read?(db: D1Database, day: string, key: string): Promise<string>;
  /** What the player may see right now. */
  view(s: S, now: number): Record<string, unknown>;
  /** Apply one action ('next', 'answer', 'skip'...). Returns the new state, or an error to show. */
  act(s: S, action: string, body: Record<string, unknown>, now: number): { state: S; error?: string; extra?: Record<string, unknown> };
  /** The final score once finished, else null. */
  result(s: S): { score: number; detail: string } | null;
}

export const DAILIES: Record<string, DailyGame> = {
  rotten: rottenDaily as DailyGame,
  guesstimate: guesstimateDaily as DailyGame,
  melonburst: melonburstDaily as DailyGame,
  'fast-fingers': fastfingersDaily as DailyGame,
  'lettuce-party:classic': lettuceDaily('classic') as DailyGame,
  'lettuce-party:counts': lettuceDaily('counts') as DailyGame,
  'lettuce-party:ladder': lettuceDaily('ladder') as DailyGame,
  'lettuce-party:hotcold': lettuceDaily('hotcold') as DailyGame,
};

/** The player_stats rows a daily writes: [game, played counter, best score] (BEST_STATS must list `<game>:<best>`). */
export function dailyStats(d: DailyGame): [string, string, string] {
  return d.stats ? [d.stats.game, `${d.stats.key}Plays`, `${d.stats.key}Best`] : [d.id, 'dailies', 'bestDaily'];
}

export const utcDay = (d = new Date()) => d.toISOString().slice(0, 10);

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

type PlayerOf = (request: Request, env: Env) => Promise<string | null>;

export async function handleDaily(request: Request, env: Env, gameId: string, action: string | undefined, playerOf: PlayerOf): Promise<Response> {
  // A game with several dailies (one per mode) is asked with ?mode=
  const mode = new URL(request.url).searchParams.get('mode');
  const daily = DAILIES[mode && /^[a-z]{1,20}$/.test(mode) ? `${gameId}:${mode}` : gameId];
  if (!daily) return json({ error: 'no daily for this game' }, 404);
  const game = daily.id;
  const [statGame, playedStat, bestStat] = dailyStats(daily);
  const day = utcDay();
  if (action === 'board' && request.method === 'GET') {
    const asked = new URL(request.url).searchParams.get('day');
    const which = asked && /^\d{4}-\d{2}-\d{2}$/.test(asked) ? asked : day;
    const player = await playerOf(request, env);
    return json(await board(env.DB, daily, which, player));
  }
  if (request.method !== 'POST') return json({ error: 'not found' }, 404);
  const player = await playerOf(request, env);
  if (!player) return json({ error: 'not signed in' }, 401);
  const body = ((await request.json().catch(() => ({}))) || {}) as Record<string, unknown>;
  const now = Date.now();
  const row = await env.DB.prepare('SELECT state FROM daily_sessions WHERE game = ?1 AND day = ?2 AND player_id = ?3')
    .bind(game, day, player)
    .first<{ state: string }>();
  let state: unknown = row ? JSON.parse(row.state) : null;
  if (!state) {
    const secret = env.SERVER_SECRET || 'dev-only-secret-change-me';
    const key = await hmac(secret, `daily:${game}:${day}`);
    state = daily.start(day, key, await hmac(secret, `daily:${game}:order`), await daily.read?.(env.DB, day, key));
  }
  let extra: Record<string, unknown> = {};
  if (action && action !== 'state') {
    const before = daily.result(state);
    if (before) return json({ day, number: daily.number(day), ...daily.view(state, now), done: true });
    const out = daily.act(state, action, body, now);
    if (out.error) return json({ day, number: daily.number(day), error: out.error, ...daily.view(state, now) });
    state = out.state;
    extra = out.extra || {};
  }
  const acting = Boolean(action && action !== 'state');
  // The session is saved only if nobody else changed it since we read it. Two requests at once
  // (two tabs, a script firing every letter in parallel) can't both be applied, so a player can't
  // learn answers from a request whose result is then thrown away. Everything after it in the batch
  // only runs when that save took (`changes()` is the save's row count, then each insert's).
  const save = row
    ? env.DB.prepare('UPDATE daily_sessions SET state = ?1, updated_at = ?2 WHERE game = ?3 AND day = ?4 AND player_id = ?5 AND state = ?6').bind(
        JSON.stringify(state), now, game, day, player, row.state,
      )
    : env.DB.prepare(
        `INSERT INTO daily_sessions (game, day, player_id, state, updated_at) VALUES (?1, ?2, ?3, ?4, ?5)
         ON CONFLICT (game, day, player_id) DO NOTHING`,
      ).bind(game, day, player, JSON.stringify(state), now);
  const stmts = [save];
  const res = daily.result(state);
  // An automated browser plays the daily but never reaches the board or stats (core/integrity.ts)
  if (res && !automatedRequest(request, gameId)) {
    const name = typeof body.name === 'string' ? body.name.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16) : '';
    stmts.push(
      env.DB.prepare(
        `INSERT INTO daily_results (game, day, player_id, name, score, detail, at) SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7 WHERE changes() > 0
         ON CONFLICT (game, day, player_id) DO NOTHING`,
      ).bind(game, day, player, name || 'Player', res.score, res.detail, now),
      env.DB.prepare(
        `INSERT INTO player_stats (player_id, game, stat, value) SELECT ?1, ?2, ?3, 1 WHERE changes() > 0
         ON CONFLICT (player_id, game, stat) DO UPDATE SET value = value + 1`,
      ).bind(player, statGame, playedStat),
      env.DB.prepare(
        `INSERT INTO player_stats (player_id, game, stat, value) SELECT ?1, ?2, ?3, ?4 WHERE changes() > 0
         ON CONFLICT (player_id, game, stat) DO UPDATE SET value = ${daily.order === 'asc' ? 'MIN' : 'MAX'}(value, excluded.value)`,
      ).bind(player, statGame, bestStat, res.score),
    );
    if (daily.streak) stmts.push(...(await dailyStreakWrites(env.DB, player, statGame, day)));
  }
  if (!row || acting) {
    const out = await env.DB.batch(stmts);
    if (acting && out[0].meta.changes === 0) {
      // Someone else moved first: show where things really stand
      const fresh = await env.DB.prepare('SELECT state FROM daily_sessions WHERE game = ?1 AND day = ?2 AND player_id = ?3')
        .bind(game, day, player)
        .first<{ state: string }>();
      const current = fresh ? JSON.parse(fresh.state) : state;
      return json({ day, number: daily.number(day), error: 'busy', ...daily.view(current, now), done: Boolean(daily.result(current)) });
    }
  }
  return json({ day, number: daily.number(day), ...daily.view(state, now), ...extra, done: Boolean(res) });
}

async function board(db: D1Database, daily: DailyGame, day: string, player: string | null) {
  const dir = daily.order === 'asc' ? 'ASC' : 'DESC';
  const { results } = await db
    .prepare(`SELECT player_id, name, score, detail FROM daily_results WHERE game = ?1 AND day = ?2 ORDER BY score ${dir}, at ASC LIMIT 50`)
    .bind(daily.id, day)
    .all<{ player_id: string; name: string; score: number; detail: string }>();
  const count = await db.prepare('SELECT COUNT(*) AS n FROM daily_results WHERE game = ?1 AND day = ?2').bind(daily.id, day).first<{ n: number }>();
  let me: { rank: number; score: number } | null = null;
  if (player) {
    const mine = await db
      .prepare('SELECT score FROM daily_results WHERE game = ?1 AND day = ?2 AND player_id = ?3')
      .bind(daily.id, day, player)
      .first<{ score: number }>();
    if (mine) {
      const cmp = daily.order === 'asc' ? '<' : '>';
      const better = await db
        .prepare(`SELECT COUNT(*) AS n FROM daily_results WHERE game = ?1 AND day = ?2 AND score ${cmp} ?3`)
        .bind(daily.id, day, mine.score)
        .first<{ n: number }>();
      me = { rank: (better?.n ?? 0) + 1, score: mine.score };
    }
  }
  return {
    day,
    number: daily.number(day),
    players: count?.n ?? 0,
    top: results.map((r, i) => ({ rank: i + 1, name: r.name, score: r.score, detail: r.detail, me: r.player_id === player })),
    me,
  };
}

/** Cron, just after midnight UTC: forget sessions older than a few days (results stay). */
export async function rollDaily(env: Env): Promise<void> {
  const cutoff = utcDay(new Date(Date.now() - 3 * 86400000));
  await env.DB.prepare('DELETE FROM daily_sessions WHERE day < ?1').bind(cutoff).run();
}
