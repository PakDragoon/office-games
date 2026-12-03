// Lettuce Party: game rules. Pure functions, no network or page code, so the server and the tests share them.
//
// Four modes:
//   classic  every guess is coloured tile by tile (green right place, yellow wrong place, grey not in the word)
//   counts   no tile colours: each guess only reports HOW MANY letters are green, yellow and red
//   ladder   everyone gets the same start and target word; change one letter at a time, every step a real word
//   hotcold  any word of any length: each guess gets a rank for how close its MEANING is (1 = the word);
//            timed, the closest guess when time runs out wins (ranks come from js/hotcold.js on the server)

export const COLS = 5;
export const MODES = ['classic', 'counts', 'ladder', 'hotcold'];
export const ATTEMPTS = { min: 4, max: 10, default: 6 };
export const ROUND_LIMITS = [0, 3, 5, 10];            // rounds per game (0 = unlimited)
export const TIMERS = [0, 60, 120, 180, 300];         // seconds per round in classic and counts (0 = no timer)
export const LADDER_TIMES = [60, 120, 180, 300];      // seconds per ladder round (always a time limit)
export const HOT_TIMES = [120, 180, 300];             // seconds per Hot & Cold round (always a time limit)
export const HOT = { maxGuesses: 300, maxHints: 3 };

export const DEFAULT_SETTINGS = {
  strict: true,         // guesses must be in the word list
  winRule: 'first',     // first | fewest
  hard: false,          // classic only
  maxRounds: 0,
  timer: 0,
  mode: 'classic',
  attempts: ATTEMPTS.default,   // classic and counts only
  ladderTime: 180,              // ladder only
  ladderReuse: true,            // ladder only: a word already in your ladder may be typed again (go back a step)
  hotTime: 180,                 // hotcold only
  hotHints: true,               // hotcold only: players may ask for up to HOT.maxHints hints a round
};

function apply(into, raw) {
  if (!raw || typeof raw !== 'object') return into;
  if (typeof raw.strict === 'boolean') into.strict = raw.strict;
  if (raw.winRule === 'first' || raw.winRule === 'fewest') into.winRule = raw.winRule;
  if (typeof raw.hard === 'boolean') into.hard = raw.hard;
  if (ROUND_LIMITS.includes(raw.maxRounds)) into.maxRounds = raw.maxRounds;
  if (TIMERS.includes(raw.timer)) into.timer = raw.timer;
  if (MODES.includes(raw.mode)) into.mode = raw.mode;
  if (Number.isInteger(raw.attempts) && raw.attempts >= ATTEMPTS.min && raw.attempts <= ATTEMPTS.max) into.attempts = raw.attempts;
  if (LADDER_TIMES.includes(raw.ladderTime)) into.ladderTime = raw.ladderTime;
  if (typeof raw.ladderReuse === 'boolean') into.ladderReuse = raw.ladderReuse;
  if (HOT_TIMES.includes(raw.hotTime)) into.hotTime = raw.hotTime;
  if (typeof raw.hotHints === 'boolean') into.hotHints = raw.hotHints;
  return into;
}

/**
 * The room's settings after a host's patch: `current` is what the room has now (or a saved snapshot, which may be
 * from before modes existed: anything missing falls back to the defaults, so an old room is a classic one), `patch`
 * is whatever the browser sent. Everything unexpected is thrown away. Hard mode only exists in classic.
 */
export function cleanSettings(patch, current) {
  const out = apply(apply({ ...DEFAULT_SETTINGS }, current), patch);
  if (out.mode !== 'classic') out.hard = false;
  return out;
}

/** The time limit in seconds that applies to a round in this mode (0 = none). */
export const effectiveTimer = (s) => (s.mode === 'ladder' ? s.ladderTime : s.mode === 'hotcold' ? s.hotTime : s.timer);

/* ---------- Classic and counts: scoring a guess ---------- */

/** Pattern of 'h' (right place), 'n' (in the word, wrong place) and 'm' (not in the word); duplicates handled like Wordle. */
export function score(guess, answer) {
  const out = Array(COLS).fill('m');
  const left = {};
  for (let i = 0; i < COLS; i++) {
    if (guess[i] === answer[i]) out[i] = 'h';
    else left[answer[i]] = (left[answer[i]] || 0) + 1;
  }
  for (let i = 0; i < COLS; i++) {
    if (out[i] !== 'h' && left[guess[i]] > 0) {
      out[i] = 'n';
      left[guess[i]]--;
    }
  }
  return out.join('');
}

/** [green, yellow, red] for a pattern: right place, in the word but misplaced, not in the word. */
export function counts(pattern) {
  let g = 0;
  let y = 0;
  for (const c of pattern) {
    if (c === 'h') g++;
    else if (c === 'n') y++;
  }
  return [g, y, COLS - g - y];
}

/** The three counts for a guess against the answer. */
export const countsFor = (guess, answer) => counts(score(guess, answer));

/* ---------- Word ladder ---------- */

/** How many positions the two words differ in. */
export function diffCount(a, b) {
  let n = 0;
  for (let i = 0; i < COLS; i++) if (a[i] !== b[i]) n++;
  return n;
}

/** How many letters of `word` are in the same place in `target`. */
export const matchCount = (word, target) => COLS - diffCount(word, target);

/**
 * Why `word` can't be the next step of this ladder (the start word followed by the steps so far), or null if it can.
 * `isWord(w)` says whether w is in the word list. With `allowReuse` a word already in the ladder (the start word
 * included) may come round again, as a new step; without it (the default here) a repeat is refused.
 */
export function ladderStepProblem(ladder, word, isWord, allowReuse = false) {
  if (typeof word !== 'string' || !/^[a-z]{5}$/.test(word)) return 'Not enough letters';
  if (diffCount(ladder[ladder.length - 1], word) !== 1) return 'Change exactly one letter';
  if (!allowReuse && ladder.includes(word)) return 'Already used';
  if (!isWord(word)) return 'Not a word';
  return null;
}

/**
 * Ladder pairs live in words/ladders.txt, one line each: `start target par step step ...` (par = fewest steps, then the
 * words of one shortest path between start and target). Built by tools/build-ladders.mjs, never searched at runtime.
 */
export function parsePair(line) {
  const f = String(line).trim().split(' ');
  const par = Number(f[2]);
  if (f.length < 5 || !/^[a-z]{5}$/.test(f[0]) || !/^[a-z]{5}$/.test(f[1]) || !Number.isInteger(par) || f.length !== par + 2) return null;
  const path = [f[0], ...f.slice(3), f[1]];
  return { start: f[0], target: f[1], par, path };
}

/**
 * A random pair from the file's text without splitting it: jump to a random place and take the line around it.
 * `skip(key)` gets "start target" and can refuse pairs already played; after a few misses the next one is simply accepted.
 */
export function pickPair(text, random, skip = (_key) => false) {
  const lines = text.length;
  let found = null;
  for (let tries = 0; tries < 12 && !found; tries++) {
    const at = Math.floor(random() * lines);
    const from = text.lastIndexOf('\n', at - 1) + 1;
    let to = text.indexOf('\n', from);
    if (to < 0) to = text.length;
    const line = text.slice(from, to);
    const pair = parsePair(line);
    if (pair && (!skip(`${pair.start} ${pair.target}`) || tries === 11)) found = pair;
  }
  return found;
}

/* ---------- Hot & Cold ---------- */

/** A typed guess tidied up: lower case letters only, or '' when it can't be a word. */
export function cleanHotWord(raw) {
  const w = String(raw ?? '').trim().toLowerCase();
  return /^[a-z]{2,14}$/.test(w) ? w : '';
}

/** Your best rank from the words you typed yourself (hints never count), or null before any guess. */
export function bestRank(guesses) {
  let best = null;
  for (const g of guesses) if (!g.hint && typeof g.rank === 'number' && (best === null || g.rank < best)) best = g.rank;
  return best;
}

/**
 * The rank a hint aims for: halfway from your best to the word. Before any guess it starts at 1000;
 * at rank 3 or better there is nothing left to give away (null).
 */
export function hintRank(best) {
  if (best === null) return 1000;
  if (best <= 3) return null;
  return Math.max(2, Math.floor(best / 2));
}

/** How warm a rank is, for colours and words on screen. */
export function temperature(rank) {
  if (rank === 1) return 'found';
  if (rank <= 10) return 'burning';
  if (rank <= 100) return 'hot';
  if (rank <= 500) return 'warm';
  if (rank <= 2000) return 'cool';
  return 'cold';
}

/**
 * Hot & Cold standings: whoever found the word first, then the best rank, then fewer guesses.
 * Players are { best, solved, finishMs, used }; nobody without a guess is ranked.
 */
export function hotOrder(players) {
  return players.filter((p) => p.best !== null).sort((a, b) => (a.solved !== b.solved ? (a.solved ? -1 : 1) : 0)
    || (a.solved && b.solved ? (a.finishMs ?? 0) - (b.finishMs ?? 0) : 0)
    || a.best - b.best || a.used - b.used);
}

/* ---------- Dailies: one puzzle per mode for everyone each UTC day (run by server/src/daily/lettuce.ts) ---------- */

export const DAILY_ONE = '2026-11-18';
/** Guesses allowed in the daily: Counts tells you less, so it gets more. The ladder has no limit but a cap on steps. */
export const DAILY_ATTEMPTS = { classic: 6, counts: 8, ladder: 60, hotcold: HOT.maxGuesses };
/** Hot & Cold daily: each hint counts as this many words in the ranking. */
export const DAILY_HINT_COST = 5;
export const DAILY_MODES = Object.keys(DAILY_ATTEMPTS);

export function dayNumber(day) {
  const [y, m, d] = day.split('-').map(Number);
  const [y0, m0, d0] = DAILY_ONE.split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(y0, m0 - 1, d0)) / 86400000) + 1;
}
export const utcDay = (now = new Date()) => now.toISOString().slice(0, 10);

function hashString(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** Seeded random numbers for one mode's daily (each mode gets its own stream from the server's secret seed). */
export function dailyRandom(seed, mode) {
  let a = hashString(`lettuce:${mode}:${seed}`);
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Today's word for a mode, from the server's secret seed (each mode gets its own word). */
export function dailyWord(answers, seed, mode) {
  return answers[Math.floor(dailyRandom(seed, mode)() * answers.length)];
}

/** Today's ladder: a precomputed pair from words/ladders.txt, picked with the seed. */
export function dailyLadder(text, seed) {
  return pickPair(text, dailyRandom(seed, 'ladder'));
}

/**
 * From this day on, each mode's daily walks through its whole pool in a secret shuffled order, so nothing repeats
 * until everything has been played (the picks above, by day key alone, can repeat within weeks). Days before it keep
 * the word lists and picks they had, so a daily already being played never changes. Changing a pool (answers.txt,
 * hotcold-targets.txt, ladders.txt) changes every day from here on: move this to a day after the change goes live.
 */
export const DAILY_POOLS_FROM = '2026-12-10';

/** Days since DAILY_POOLS_FROM (0 on that day), or -1 for a day before it, which keeps the first lists and picks. */
export function dailyStep(day) {
  return day < DAILY_POOLS_FROM ? -1 : dayNumber(day) - dayNumber(DAILY_POOLS_FROM);
}

/**
 * The day's place in a pool of n: step `step` in a shuffle of 0..n-1 made from the server's secret `orderKey`.
 * Each full pass through the pool gets a fresh shuffle, and nothing repeats within a pass. One Fisher-Yates over n.
 */
export function dailyPlace(n, orderKey, mode, step) {
  const pass = Math.floor(step / n);
  const random = dailyRandom(`${orderKey}:${pass}`, mode);
  const order = new Uint32Array(n);
  for (let i = 0; i < n; i++) order[i] = i;
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const t = order[i]; order[i] = order[j]; order[j] = t;
  }
  return order[step - pass * n];
}

// One number ranks a finished daily, lower is better: solved first, by fewest guesses, then fastest.
// Not solved ranks below every solve (by time). Time is capped just under 10,000 s.
const SLOT = 1e7;
export function dailyScore(solved, used, attempts, ms) {
  const time = Math.min(SLOT - 1, Math.max(0, Math.round(ms)));
  return (solved ? used : attempts + 1) * SLOT + time;
}
/**
 * Hot & Cold's daily score, lower is better: found it first, by words used (each hint counts as
 * DAILY_HINT_COST), then time; not found (given up) ranks below every find, by the closest word.
 */
export function hotDailyScore(solved, used, hints, ms, best) {
  if (solved) return dailyScore(true, used + hints * DAILY_HINT_COST, HOT.maxGuesses, ms);
  return (HOT.maxGuesses + HOT.maxHints * DAILY_HINT_COST + 1) * SLOT + Math.min(SLOT - 1, best ?? SLOT - 1);
}
export function dailyParts(score) {
  const n = Math.floor(score / SLOT);
  return { n, ms: score - n * SLOT };
}
