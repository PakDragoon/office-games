// The Liar: game rules. Pure functions, no network or page code, so they can be tested.

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 8;
export const ROUNDS = 3;
// The drawing is a fixed 4:3 sheet, scaled to each screen
export const BOARD = { w: 800, h: 600 };
// One-stroke mode: time to start your line, and the longest a line may last
export const STROKE = { startMs: 15000, maxMs: 10000 };
export const FREE_SECONDS = [5, 8, 12, 15, 20, 30];
// Words game: seconds to type your word each turn
export const WORD_SECONDS = [20, 30, 45, 60];
export const CLUE = { maxChars: 24, maxWords: 2 };
export const TIMES = { roleMs: 15000, handoffMs: 1400, guessMs: 10000 };
// Time and Numbers: seconds to talk it over once everyone's answers are revealed
export const DISCUSS_SECONDS = [60, 120, 180];
// Numbers: seconds to lock in an answer (host setting; rooms from before it get the default)
export const ANSWER_SECONDS = [30, 60, 90];
export const DEFAULT_ANSWER_SECONDS = 60;
// Every mode: seconds to vote (host setting; rooms from before it get the default)
export const VOTE_SECONDS = [60, 90, 120, 180];
export const DEFAULT_VOTE_SECONDS = 60;
// Time game: everyone stops their clock at once, or one at a time in a random order
export const TIME_TURNS = ['all', 'turns'];
export const OPTION_COUNT = 12;
export const MAX_INK = 4000;   // numbers (x, y pairs) allowed in one stroke

// ---------- Randomness ----------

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

export const randomSeed = () => Math.floor(Math.random() * 4294967296) >>> 0;

export function shuffle(list, rnd) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---------- Words ----------

export const wordKey = (category, word) => `${category}|${word}`.toLowerCase();

// The words live in D1 (table liar_words) and only the server reads them. `deck` below is a list of
// { category, word, look }: words of one category with the same `look` number are close enough to swap.
export const CATEGORY_NAMES = [
  'Food', 'Desi food', 'Drinks', 'Fruit & veg', 'Animals', 'Birds', 'Sea life', 'Bugs', 'Office', 'Home', 'Kitchen',
  'Clothing', 'Sports', 'Cricket', 'Transport', 'Jobs', 'Places', 'Pakistan', 'Nature', 'Tech', 'Music', 'Tools',
  'School', 'Fantasy', 'Space', 'Celebrations', 'Body', 'Feelings', 'Toys', 'Actions', 'Symbols', 'Landmarks',
  'Garden', 'Street', 'Desi home',
];

// A word from `deck` that hasn't been used yet. When everything has been used, it starts over rather than failing.
export function pickWord(deck, used, rnd) {
  const fresh = deck.filter((p) => !used.has(wordKey(p.category, p.word)));
  const from = fresh.length ? fresh : deck;
  const { category, word } = from[Math.floor(rnd() * from.length)];
  return { category, word };
}

// The words the liar chooses from at the end: the real word plus others from its category.
// skip: a word to leave out (the decoy a liar who didn't know was given, or they'd just pick it).
export function liarOptions(deck, category, word, rnd, n = OPTION_COUNT, skip = '') {
  const same = deck.filter((p) => p.category === category && p.word !== word && p.word !== skip).map((p) => p.word);
  return shuffle([word, ...shuffle(same, rnd).slice(0, n - 1)], rnd);
}

// "The liar doesn't know": the liar's word instead of the real one. A close word from the same
// group (tea → coffee) when there is one, otherwise any other word from the category.
export function pickDecoy(deck, category, word, rnd) {
  const same = deck.filter((p) => p.category === category);
  const look = same.find((p) => p.word === word)?.look ?? null;
  const others = same.filter((p) => p.word !== word);
  const close = look === null ? [] : others.filter((p) => p.look === look);
  const pool = close.length ? close : others;
  return pool.length ? pool[Math.floor(rnd() * pool.length)].word : word;
}

// Numbers: the accepted answers per band (the scale a question's answers live on). Generous on purpose:
// nobody's honest answer should be refused.
export const BANDS = {
  scale: { min: 1, max: 10 },          // "On a scale of 1 to 10…"
  percent: { min: 0, max: 100 },       // "What percentage of…"
  age: { min: 0, max: 120 },           // "At what age…"
  ones: { min: 0, max: 100 },          // most answers under about 10
  tens: { min: 0, max: 1000 },         // most answers about 10 to 200
  hundreds: { min: 0, max: 100000 },   // most answers about 100 to 2,000
  thousands: { min: 0, max: 10000000 }, // most answers in the thousands or more
};

// The questions live in D1 (`deck`: { id, band, topic, q }, `bands`: { [band]: { min, max } }).
// The real question is one the room hasn't had (`used`, ids). `seen` lists what the people seated (and
// their crew) had in other rooms, most recent first. While unseen questions are left, REPEAT_CHANCE of
// games still bring back a seen one, picked from the least recently seen; once none are left, every
// game does. The liar's question is on the same scale (band) but about another topic, so their number
// fits on the board but their reasons don't; it is unseen when it can be. Both are added to `used`;
// when the room has had the whole deck, it starts over.
export const REPEAT_CHANCE = 0.2;
const OLDEST_FEW = 10;

export function pickNumberPair(deck, bands, used, rnd, seen = [], repeatChance = REPEAT_CHANCE) {
  const ids = new Set(deck.map((x) => x.id));
  let had = new Set((used || []).filter((id) => ids.has(id)));   // old rooms remembered indexes: ignored
  if (had.size >= deck.length - 1) had = new Set();
  const age = new Map();                                         // id -> how recently seen (0 = latest)
  for (const id of seen) if (!age.has(id)) age.set(id, age.size);
  const open = deck.filter((x) => !had.has(x.id));
  const fresh = open.filter((x) => !age.has(x.id));
  const stale = open.filter((x) => age.has(x.id)).sort((x, y) => age.get(y.id) - age.get(x.id));
  const repeat = stale.length && (!fresh.length || rnd() < repeatChance);
  const pool = repeat ? stale.slice(0, OLDEST_FEW) : fresh;
  const real = pool[Math.floor(rnd() * pool.length)];
  const others = deck.filter((x) => x.band === real.band && x.topic !== real.topic);
  if (!others.length) throw new Error(`Numbers band ${real.band} needs a second topic`);
  const tiers = [others.filter((x) => !had.has(x.id) && !age.has(x.id)), others.filter((x) => !had.has(x.id)), others];
  const decoys = tiers.find((t) => t.length);
  const decoy = decoys[Math.floor(rnd() * decoys.length)];
  const { min, max } = bands[real.band];
  return {
    used: [...had, real.id, decoy.id].filter((id, k, a) => a.indexOf(id) === k),
    pair: { q: real.q, decoy: decoy.q, unit: '', min, max, tag: real.topic, ids: [real.id, decoy.id] },
  };
}

// "No repeat questions": judged per person, for the card they get. `team` holds one history per team-mate
// and `liar` is the liar's (ids, most recent first). The real question is one nobody on the team has had
// and the liar's is one the liar hasn't had; questions new to the whole table come first. When that can't
// be done the question fewest of them have had comes back, the least recently seen first (`repeat`: true).
export function pickUnseenPair(deck, bands, used, rnd, team, liar) {
  const teamSeen = team.map((ids) => new Map(ids.map((id, i) => [id, i])));
  const liarSeen = new Map(liar.map((id, i) => [id, i]));
  const any = (list) => list[Math.floor(rnd() * list.length)];
  const firstOf = (...tiers) => tiers.find((t) => t.length) || [];
  const oldest = (list, recency) => list.map((x) => [recency(x), x]).sort((a, b) => b[0] - a[0]).slice(0, OLDEST_FEW).map(([, x]) => x);

  const topics = {};   // band -> topics that still have a question the liar hasn't had
  for (const x of deck) if (!liarSeen.has(x.id)) (topics[x.band] ??= new Set()).add(x.topic);
  const liarCan = (x) => { const t = topics[x.band]; return Boolean(t) && t.size > (t.has(x.topic) ? 1 : 0); };

  const count = new Map(deck.map((x) => [x.id, teamSeen.filter((m) => m.has(x.id)).length]));
  const fewest = Math.min(...count.values());
  const best = deck.filter((x) => count.get(x.id) === fewest);
  const fair = firstOf(best.filter(liarCan), best);
  const real = any(fewest
    ? oldest(fair, (x) => Math.min(...teamSeen.map((m) => m.get(x.id) ?? Infinity)))
    : firstOf(fair.filter((x) => !liarSeen.has(x.id)), fair));

  const others = deck.filter((x) => x.band === real.band && x.topic !== real.topic);
  if (!others.length) throw new Error(`Numbers band ${real.band} needs a second topic`);
  const fresh = others.filter((x) => !liarSeen.has(x.id));
  const decoy = any(firstOf(fresh.filter((x) => !count.get(x.id)), fresh, oldest(others, (x) => liarSeen.get(x.id))));
  const { min, max } = bands[real.band];
  return {
    used: [...new Set([...(used || []), real.id, decoy.id])],
    pair: { q: real.q, decoy: decoy.q, unit: '', min, max, tag: real.topic, ids: [real.id, decoy.id] },
    repeat: fewest > 0 || !fresh.length,
  };
}

// Both cards share the same bounds, so validation cannot identify the decoy.
export function cleanNumberAnswer(raw, { min, max }) {
  return typeof raw === 'number' && Number.isFinite(raw) && raw >= min && raw <= max ? raw : null;
}

// ---------- Turns ----------

// Pick the liar at random, but not the same person two games running (when there's a choice)
export function pickLiar(ids, previous, rnd) {
  const pool = ids.length > 1 ? ids.filter((id) => id !== previous) : ids;
  return pool[Math.floor(rnd() * pool.length)];
}

// Random order for round 1 (kept for rounds 2 and 3). The liar never goes first,
// so there is always something on the paper before they draw. A liar who doesn't know
// needs no help, and "never first" would clear whoever is, so then anyone may start.
export function turnOrder(ids, liar, rnd, liarKnows = true) {
  const order = shuffle(ids, rnd);
  if (liarKnows && order.length > 1 && order[0] === liar) {
    const j = 1 + Math.floor(rnd() * (order.length - 1));
    [order[0], order[j]] = [order[j], order[0]];
  }
  return order;
}

// "Vote now" needs everyone but one, so a single holdout can't stall the game.
export const voteNeeded = (active) => (active <= 2 ? Math.max(1, active) : active - 1);

// ---------- Voting and points ----------

// votes: { voterId: suspectId }. The most-voted player is accused; a tie accuses nobody.
export function tally(votes) {
  const counts = {};
  for (const target of Object.values(votes)) counts[target] = (counts[target] || 0) + 1;
  const ranked = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  const accused = ranked.length && (ranked.length === 1 || ranked[0][1] > ranked[1][1]) ? ranked[0][0] : null;
  return { counts, accused };
}

// escaped: the liar wasn't the one accused (or the vote was split)
// caught: the liar was accused and didn't guess the word
// stolen: the liar was accused but guessed the word
export function outcome({ liar, accused, guess, word, canSteal = true }) {
  if (accused !== liar) return 'escaped';
  return canSteal && guess === word ? 'stolen' : 'caught';
}

export const POINTS = { catch: 2, correctVote: 1, escape: 3, steal: 2 };

// Points for one game. Everyone who voted for the liar gets a point whatever happens.
export function points({ result, liar, votes, players }) {
  const delta = Object.fromEntries(players.map((id) => [id, 0]));
  for (const [voter, target] of Object.entries(votes)) {
    if (target === liar && voter in delta) delta[voter] += POINTS.correctVote;
  }
  if (result === 'caught') {
    for (const id of players) if (id !== liar) delta[id] += POINTS.catch;
  } else if (liar in delta) {
    delta[liar] += result === 'escaped' ? POINTS.escape : POINTS.steal;
  }
  return delta;
}

// ---------- Ink from the network ----------

// Points arrive from other browsers: keep whole numbers inside the sheet, in x,y pairs.
export function cleanInk(pts, room = MAX_INK) {
  if (!Array.isArray(pts)) return [];
  const out = [];
  const n = Math.min(pts.length - (pts.length % 2), Math.max(0, room));
  for (let i = 0; i < n; i += 2) {
    const x = Number(pts[i]), y = Number(pts[i + 1]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    out.push(Math.max(0, Math.min(BOARD.w, Math.round(x))), Math.max(0, Math.min(BOARD.h, Math.round(y))));
  }
  return out;
}

// ---------- Words game: the clue each player types ----------

// Tidy what was typed: single spaces, no odd characters, not too long
export function cleanClue(raw) {
  return String(raw ?? '').normalize('NFKC').replace(/[\u2018\u2019]/g, "'")
    .replace(/[^\p{L}\p{N}' -]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, CLUE.maxChars + 8);
}

// Letters and numbers only, lower case: how two clues (or a clue and the word) are compared
export const clueKey = (s) => String(s ?? '').toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]/gu, '');

/**
 * Can this clue be played? Returns '' when it's fine, or the reason.
 * word: the secret word (checked only for players who know it, so the liar learns nothing
 * from a refusal). said: clues already played this game.
 */
/** @param {unknown} raw @param {{ word?: string, said?: string[] }} [opts] */
export function clueProblem(raw, { word = '', said = [] } = {}) {
  const c = cleanClue(raw);
  if (!clueKey(c)) return 'Type a word';
  if (c.length > CLUE.maxChars) return `At most ${CLUE.maxChars} letters`;
  if (c.split(' ').length > CLUE.maxWords) return CLUE.maxWords === 1 ? 'Just one word' : `At most ${CLUE.maxWords} words`;
  const k = clueKey(c);
  if (word && givesAway(c, word)) return 'That gives the word away';
  if (said.some((x) => clueKey(x) === k)) return 'Someone already said that';
  return '';
}

// The word itself, a word made from it (teapot, teas, cricketer), or a main part of a
// two-word answer (cricket for "cricket bat"). Words that merely contain it (steam) are fine.
function givesAway(clue, word) {
  const w = clueKey(word);
  if (!w) return false;
  if (clueKey(clue) === w) return true;
  const parts = String(word).split(/[\s-]+/).map(clueKey).filter((x) => x.length >= 4);
  return String(clue).split(/[\s-]+/).map(clueKey).filter(Boolean)
    .some((t) => t === w || (w.length >= 3 && t.startsWith(w)) || parts.includes(t) || (parts.length > 1 && parts.some((x) => t.startsWith(x))));
}

// ---------- Room chat ----------

export const CHAT_MAX = 180;
export const CHAT_HISTORY = 30;
// Chat is closed while you read your card, while the clock is running in Time (a "stopped at 6.7" would
// help the liar) and during the liar's last guess (nobody may hint the word)
export const CHAT_PHASES = ['lobby', 'draw', 'discuss', 'vote', 'result'];

/** A chat message tidied: no control characters, single spaces, at most CHAT_MAX characters ('' if empty). */
export function cleanChat(raw) {
  if (typeof raw !== 'string') return '';
  return raw.normalize('NFKC').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, CHAT_MAX).trim();
}

/**
 * Does a chat message say your own word? Gentler than the clue check, because a sentence has many words:
 * the word itself or its plural (tea, teas), a main part of a two-word answer (chai in "karak chai"), or a
 * longer word written anywhere (elephant in "babyelephant"). Words that merely start the same (team, steam) are fine.
 */
export function chatGivesAway(text, word) {
  const w = clueKey(word);
  if (!w) return false;
  const tokens = String(text).split(/[^\p{L}\p{N}']+/u).map(clueKey).filter(Boolean);
  const plural = (t, x) => t === x || t === `${x}s` || t === `${x}es`;
  if (tokens.some((t) => plural(t, w))) return true;
  if (w.length >= 5 && tokens.join('').includes(w)) return true;
  const all = String(word).split(/[\s-]+/).map(clueKey).filter(Boolean);
  // The whole of a short two-part word, written with a space or hyphen (yo-yo, yo yo)
  if (all.length > 1 && tokens.some((_, i) => all.every((x, j) => tokens[i + j] === x))) return true;
  const parts = all.filter((x) => x.length >= 4);
  return all.length > 1 && tokens.some((t) => parts.some((x) => plural(t, x)));
}

// ---------- Time game: stop a hidden clock ----------

// Targets in hundredths of a second, never a whole second (so it always sits inside the
// liar's range, not on its edge). The liar gets a whole-second range this wide around it.
export const TIME_GAME = { lo: 301, hi: 1199, span: 6, minStop: 0.12, maxStop: 60 };

// The target (e.g. 6.71) and the liar's range (e.g. 3 to 9), with the target anywhere inside it
export function pickTime(rnd) {
  let cents;
  do cents = TIME_GAME.lo + Math.floor(rnd() * (TIME_GAME.hi - TIME_GAME.lo + 1)); while (cents % 100 === 0);
  const target = cents / 100;
  const whole = Math.floor(target);
  const first = Math.max(1, whole - TIME_GAME.span + 1);
  const lo = first + Math.floor(rnd() * (whole - first + 1));
  return { target, lo, hi: lo + TIME_GAME.span };
}

// "The liar doesn't know": the liar's own secret time, 1.5 to 3 s away from the real one (either
// way, whichever fits), inside the usual targets and never a whole second.
export const DECOY_TIME = { min: 150, max: 300 };
export function pickDecoyTime(target, rnd) {
  const t = Math.round(target * 100);
  for (let tries = 0; tries < 50; tries++) {
    const off = DECOY_TIME.min + Math.floor(rnd() * (DECOY_TIME.max - DECOY_TIME.min + 1));
    const sides = rnd() < 0.5 ? [-1, 1] : [1, -1];
    for (const side of sides) {
      const c = t + side * off;
      if (c >= TIME_GAME.lo && c <= TIME_GAME.hi && c % 100 !== 0) return c / 100;
    }
  }
  // Can't happen with the usual targets; a safe fallback all the same
  const c = t + (t + DECOY_TIME.min <= TIME_GAME.hi ? DECOY_TIME.min : -DECOY_TIME.min);
  return (c % 100 === 0 ? c + 1 : c) / 100;
}

// How long everyone gets to stop the clock: room to read, press Start and count past the
// top of the liar's range. Based on the range, not the target, so the clock gives nothing away.
export const timeLimitMs = (hi) => Math.ceil(hi * 1.5 + 15) * 1000;

// Turn by turn: how long one player gets to press Start and Stop (after the hand-off banner).
// Also based on the range, for the same reason.
export const timeTurnMs = (hi) => Math.ceil(hi * 1.5 + 8) * 1000;

// A stop time from another browser: seconds, to the hundredth, or null when it makes no sense
export function cleanStop(raw) {
  const n = Number(raw);
  if (typeof raw !== 'number' || !Number.isFinite(n) || n < TIME_GAME.minStop || n > TIME_GAME.maxStop) return null;
  return Math.round(n * 100) / 100;
}

export const fmtSecs = (n) => `${Number(n).toFixed(2)} s`;
