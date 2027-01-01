// How much AI judging has been used, so one group can't use up the free allowance: one AI game a day (UTC) per host,
// and a ceiling for the whole site over the last 24 hours. Table: judge_usage (migration 0018); the site's rows are per
// hour. Cloudflare's docs say its allowance resets at 00:00 UTC, but on Dec 27 2026 it still refused at 01:15 UTC and
// worked again by 12:30, a day after the heavy use. A rolling sum stays under the limit either way.

/** Workers AI gives 10,000 units ("neurons") a day for free. Stop a little before that. */
export const SITE_UNITS = 9000;
/** Measured Dec 26 and rounded up: Gemma about 7.1 a drawing, Mistral about 34.4 a challenge. */
export const DRAWING_UNITS = 8;
export const CHALLENGE_UNITS = 35;
export const GAMES_A_DAY = 1;
const SITE = 'site';
/** Bad Alibi: about 7 units a question or roast (700 tokens in, 60 out, at Cloudflare's prices of Dec 31 2026). */
export const STORY_UNITS = 8;
/** Games a day per host in which the AI rules. After that the detectives do. */
export const STORY_GAMES_A_DAY = 10;
/** Its games are counted apart from Leonardo's. The day still comes first, so pruning works, and the id stays whole, so "Delete my data" does. */
const STORIES = '+stories';

const day = (now: number) => new Date(now).toISOString().slice(0, 10);
const hour = (now: number) => new Date(now).toISOString().slice(0, 13);

/** Add to this hour's site total unless the last 24 hours would pass `max`. One statement, so two rooms can't both squeeze in. */
async function takeSite(db: D1Database, now: number, n: number, max: number): Promise<boolean> {
  const r = await db.prepare(`INSERT INTO judge_usage (day, player_id, used)
    SELECT ?1, ?2, ?3 WHERE ?3 + (SELECT COALESCE(SUM(used), 0) FROM judge_usage WHERE player_id = ?2 AND day >= ?4 AND day <= ?1) <= ?5
    ON CONFLICT (day, player_id) DO UPDATE SET used = used + excluded.used`).bind(hour(now), SITE, n, hour(now - 86400000), max).run();
  return (r.meta.changes ?? 0) > 0;
}

/** Add to a counter unless that would pass its limit. */
async function take(db: D1Database, at: string, who: string, n: number, max: number): Promise<boolean> {
  if (n > max) return false;
  const r = await db.prepare(`INSERT INTO judge_usage (day, player_id, used) VALUES (?1, ?2, ?3)
    ON CONFLICT (day, player_id) DO UPDATE SET used = used + excluded.used WHERE used + excluded.used <= ?4`).bind(at, who, n, max).run();
  return (r.meta.changes ?? 0) > 0;
}
const give = (db: D1Database, at: string, who: string, n: number) =>
  db.prepare('UPDATE judge_usage SET used = MAX(0, used - ?3) WHERE day = ?1 AND player_id = ?2').bind(at, who, n);

/** Book a whole game before it starts: 'ok', or whose limit is reached. */
export async function bookJudge(db: D1Database, host: string, units: number, now = Date.now()): Promise<'ok' | 'host' | 'site'> {
  const at = day(now);
  if (!(await take(db, at, host, 1, GAMES_A_DAY))) return 'host';
  if (await takeSite(db, now, units, SITE_UNITS)) return 'ok';
  await give(db, at, host, 1).run();
  return 'site';
}

/** The same for Bad Alibi. The site's ceiling is shared with Leonardo. */
export async function bookStories(db: D1Database, host: string, units: number, now = Date.now()): Promise<boolean> {
  const at = day(now) + STORIES;
  if (!(await take(db, at, host, 1, STORY_GAMES_A_DAY))) return false;
  if (await takeSite(db, now, units, SITE_UNITS)) return true;
  await give(db, at, host, 1).run();
  return false;
}

/** Does this code match the secret? Too short a secret is ignored, so nobody can guess their way in. */
export function passOk(secret: string | undefined, code: unknown): boolean {
  if (!secret || secret.length < 12 || typeof code !== 'string' || code.length !== secret.length) return false;
  let diff = 0;
  for (let i = 0; i < secret.length; i++) diff |= secret.charCodeAt(i) ^ code.charCodeAt(i);
  return diff === 0;
}
/** A host with the pass: no limits, but still counted in the site's total, so other hosts see an honest number. */
export async function bookUnlimited(db: D1Database, units: number, now = Date.now()): Promise<'ok'> {
  await takeSite(db, now, units, Number.MAX_SAFE_INTEGER);
  return 'ok';
}

/** Hand back what a game didn't use. `host` too when the AI never judged a round for them. */
export async function returnJudge(db: D1Database, units: number, host: string | null, bookedAt: number): Promise<void> {
  const jobs = [...(units > 0 ? [give(db, hour(bookedAt), SITE, units)] : []), ...(host ? [give(db, day(bookedAt), host, 1)] : [])];
  if (jobs.length) await db.batch(jobs);
}

export async function pruneJudge(db: D1Database, now = Date.now()): Promise<void> {
  await db.prepare('DELETE FROM judge_usage WHERE day < ?1').bind(day(now - 7 * 86400000)).run();
}
