// Fast Fingers: game rules. Pure functions, no network or page code, so they can be tested.
//
// Everyone gets the same paragraph and types it as fast as they can. Speed is words per minute,
// where a word is 5 characters. Two ways to handle mistakes (setting `mistakes`):
// - fix (default): a wrong key doesn't move you on; you have to hit the right one.
// - go: keep going. Wrong letters show red, Backspace fixes the word you're on, and Space moves to the
//   next word whatever you typed. Only correct characters count towards your speed.
//
// The paragraphs live in D1 (table typing_passages), numbered from 0. Rooms and the daily read the one they need on the
// server; practice, which runs in the browser, fetches the list (js/cloud.js).

export const MAX_PLAYERS = 8;
export const MAX_CPS = 22;            // characters a second nobody can really type (about 260 wpm)
export const MAX_WPM = 300;
export const TIMES = { countdownMs: 3000, endPauseMs: 800 };

export const DEFAULT_SETTINGS = {
  length: 'medium',   // short | medium | long
  caps: 'on',         // on: capital letters matter. off: everything is lower case
  punct: 'on',        // on: commas, full stops and the rest. off: letters, numbers and spaces only
  mistakes: 'fix',    // fix: a wrong key stops you until you hit the right one. go: keep going (see above)
};
const CHOICES = { length: ['short', 'medium', 'long'], caps: ['on', 'off'], punct: ['on', 'off'], mistakes: ['fix', 'go'] };
export const keepGoing = (st) => Boolean(st && st.mistakes === 'go');

export function cleanSettings(raw) {
  const out = { ...DEFAULT_SETTINGS };
  if (raw && typeof raw === 'object') {
    for (const [key, options] of Object.entries(CHOICES)) {
      const v = String(raw[key]);
      if (options.includes(v)) out[key] = v;
    }
  }
  return out;
}

/* ---------- The paragraph ---------- */

// A race takes whole sentences from the start of a passage until it has this many words
export const TARGET_WORDS = { short: 20, medium: 45, long: 90 };
export const ABOUT_WORDS = { short: 30, medium: 55, long: 105 };

export const wordCount = (text) => (text.trim() ? text.trim().split(/\s+/).length : 0);

export function sentences(passage) {
  return (passage.match(/[^.?!]+[.?!]+"?/g) || [passage]).map((s) => s.trim()).filter(Boolean);
}

export function cut(passage, length) {
  const target = TARGET_WORDS[length] || TARGET_WORDS.medium;
  const out = [];
  let words = 0;
  for (const s of sentences(passage)) {
    out.push(s);
    words += wordCount(s);
    if (words >= target) break;
  }
  return out.join(' ');
}

/** Apply the room's options: no punctuation and/or no capitals. */
export function strip(text, st) {
  let t = text;
  if (st.punct === 'off') t = t.replace(/-/g, ' ').replace(/[^A-Za-z0-9 ]/g, '').replace(/ +/g, ' ').trim();
  if (st.caps === 'off') t = t.toLowerCase();
  return t;
}

export const makeText = (passage, st) => strip(cut(passage, st.length), st);

/** The number of a passage this room hasn't had yet, out of `count` (or any, once they've all been used). */
export function pickPassage(count, rnd = Math.random, used = new Set()) {
  const all = Array.from({ length: count }, (_, i) => i);
  const fresh = all.filter((i) => !used.has(i));
  const from = fresh.length ? fresh : all;
  return from[Math.floor(rnd() * from.length)];
}

/* ---------- Typing ---------- */

// Phones like to type curly quotes and long dashes: treat them as the plain keys
const SAME = { '‘': "'", '’': "'", '“': '"', '”': '"', '–': '-', '—': '-', ' ': ' ' };
export const normalKey = (ch) => SAME[ch] || ch;

/** Is `typed` the right key for the character `want`? */
export function hit(want, typed, st) {
  const ch = normalKey(String(typed || ''));
  if (ch.length !== 1 || !want) return false;
  return st.caps === 'off' ? ch.toLowerCase() === want.toLowerCase() : ch === want;
}

/* ---------- Keep going on mistakes (mistakes: 'go') ---------- */

/** Most letters a word box takes past the word's own length (extra letters are mistakes). */
export const EXTRA_LETTERS = 8;

/** The paragraph as words: where each starts and its letters (without the space after it). */
export function wordsOf(text) {
  const out = [];
  const re = /\S+/g;
  let m;
  while ((m = re.exec(text))) out.push({ start: m.index, word: m[0] });
  return out;
}

/** How many letters of `typed` are right in their place in `word`, and whether it's the word exactly. */
export function judgeWord(word, typed, st) {
  let right = 0;
  for (let i = 0; i < Math.min(word.length, typed.length); i++) if (hit(word[i], typed[i], st)) right++;
  return { right, exact: right === word.length && typed.length === word.length };
}

/**
 * The characters that count towards speed when keeping going: right letters in finished words,
 * plus the space after each word typed exactly, plus right letters in the word being typed.
 * `done`: the words already moved past, as typed. `current`: the word being typed now.
 */
export function goodChars(text, done, current, st) {
  const ws = wordsOf(text);
  let good = 0;
  done.forEach((typed, i) => {
    if (!ws[i]) return;
    const j = judgeWord(ws[i].word, typed, st);
    good += j.right + (j.exact && i < ws.length - 1 ? 1 : 0);
  });
  const w = ws[done.length];
  if (w && current) good += judgeWord(w.word, current, st).right;
  return good;
}

/** The characters that count towards speed: everything typed when fixing, only the right ones when keeping going. */
export const countedChars = (run, st) => (keepGoing(st) ? Math.min(run.good ?? run.pos, run.pos) : run.pos);

/** Words per minute: 5 characters count as a word. */
export function wpm(chars, ms) {
  if (!(ms > 0) || !(chars > 0)) return 0;
  return Math.min(MAX_WPM, Math.round((chars / 5) / (ms / 60000)));
}

/** Right keys out of all keys pressed, as a whole percentage. */
export function accuracy(pos, err) {
  const total = pos + err;
  return total > 0 ? Math.round((pos / total) * 100) : 100;
}

/** Could a person have typed `pos` characters in `elapsedMs`? (stops made-up finishes) */
export const plausible = (pos, elapsedMs) => pos <= ((elapsedMs + 1500) / 1000) * MAX_CPS + 5;

/** The longest a race may last: enough for a slow 15 words a minute, at least 45 seconds. */
export const limitMs = (text) => Math.max(45000, wordCount(text) * 4000);

/** Once the first player finishes, the rest get this much longer. */
export const graceMs = (winnerMs) => Math.max(20000, Math.round(winnerMs * 1.5));

/**
 * Order for the podium: finished first (fastest first), then whoever got furthest. Keeping going on
 * mistakes, finishers rank by speed (only right characters count), the rest by right characters.
 */
export function rank(rows, st) {
  if (keepGoing(st)) {
    return rows.slice().sort((a, b) => (b.done - a.done) || (a.done ? b.wpm - a.wpm || a.ms - b.ms : (b.good ?? 0) - (a.good ?? 0)) || (a.err - b.err));
  }
  return rows.slice().sort((a, b) => (b.done - a.done) || (a.done ? a.ms - b.ms : b.pos - a.pos) || (a.err - b.err));
}

/** Keeping going, a finish with less than half the paragraph right doesn't start the clock on everyone else. */
export const finishCounts = (run, len, st) => !keepGoing(st) || (run.good ?? 0) * 2 >= len;

/* ---------- The daily paragraph (run by the server: server/src/daily/fastfingers.ts) ---------- */

// One paragraph for everyone each UTC day, always medium length with capitals and punctuation
export const DAILY_SETTINGS = { length: 'medium', caps: 'on', punct: 'on', mistakes: 'fix' };
export const DAILY_ONE = '2026-11-18';

export function dayNumber(day) {
  const [y, m, d] = day.split('-').map(Number);
  const [y0, m0, d0] = DAILY_ONE.split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(y0, m0 - 1, d0)) / 86400000) + 1;
}
export const utcDay = (now = new Date()) => now.toISOString().slice(0, 10);

export function hashString(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/**
 * How many passages (numbers 0 to N - 1) the daily picks from, by UTC day. A day's paragraph
 * must never change once players may have seen it (leaderboards, shared results, and anyone who
 * opens the daily later that day), so adding passages must not change the pool for today or any
 * earlier day. New passages are added at the end and join the daily from a later date: add a
 * row here with a start date AFTER the day the change is deployed (a test checks the last row
 * covers every passage).
 */
export const DAILY_POOLS = [
  ['2026-11-18', 24],
  ['2026-12-10', 118],
  ['2027-01-05', 178],
];

export function dailyPool(day) {
  let size = DAILY_POOLS[0][1];
  for (const [from, n] of DAILY_POOLS) if (day >= from) size = n;
  return size;
}

const dailyRnd = (seed) => {
  const rnd = mulberry32(hashString(`fast-fingers:${seed}`));
  rnd();
  return rnd;
};

/** The number of the passage that day's paragraph comes from. `day` (YYYY-MM-DD, UTC) picks the pool, see DAILY_POOLS. */
export const dailyPassage = (seed, day = utcDay()) => Math.floor(dailyRnd(seed)() * dailyPool(day));

/**
 * Today's paragraph, from the server's secret seed: whole sentences of `dailyPassage`, starting at a
 * sentence the seed picks and going round to the start if needed, until it has about 45 words.
 * Starting mid-passage means it isn't just the opening of a paragraph you practised.
 */
export function dailyText(seed, passage) {
  const rnd = dailyRnd(seed);
  rnd();   // spent on picking the passage
  const ss = sentences(passage);
  const start = Math.floor(rnd() * ss.length);
  const out = [];
  let words = 0;
  for (let i = 0; i < ss.length && words < TARGET_WORDS.medium; i++) {
    const s = ss[(start + i) % ss.length];
    out.push(s);
    words += wordCount(s);
  }
  return out.join(' ');
}

/**
 * The daily's leaderboard score, higher is better: a finished run scores its speed to a tenth of a
 * wpm; a run that ran out of time scores under 1 (the share typed), so it ranks below every finish.
 */
export function dailyScore(chars, len, ms, done) {
  if (!done) return Math.floor((chars / Math.max(1, len)) * 99) / 100;
  return Math.min(MAX_WPM, Math.round(((chars / 5) / (ms / 60000)) * 10) / 10);
}

/* ---------- Random numbers, formatting ---------- */

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const randomSeed = () => Math.floor(Math.random() * 2 ** 31);
export function formatMs(ms) {
  const s = Math.max(0, ms) / 1000;
  return s < 60 ? `${s.toFixed(1)}s` : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
}
