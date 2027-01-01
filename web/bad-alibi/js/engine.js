// Bad Alibi: the rules both sides share (no DOM, no network).
export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 5;
export const QUESTIONS = 3;

export const CRIME_MS = 10000;
export const JUDGING_MS = 18000;
/** The AI didn't rule: the detectives get this long to do it. */
export const RULE_MS = 20000;
/** The verdict has more to read than a ruling. */
export const VERDICT_EXTRA_MS = 10000;
/** "No limit" still ends if everybody wandered off. */
export const OPEN_CAP_MS = 20 * 60000;
/** Too few players left for a round: this long to come back. */
export const PAUSE_MS = 25000;
/** A question or answer still on its way when the clock runs out is welcome this long. */
export const GRACE_MS = 1500;

export const CHAT_MAX = 140;
export const CHAT_KEEP = 60;
export const QUESTION_MAX = 100;
export const ANSWER_MAX = 60;

/** quick: everyone is a suspect twice. full: more rounds, and with four or five players every possible pair. */
export const LENGTHS = ['quick', 'full'];
/** Seconds the host can give each step; 0 = no limit, the step ends when the players say so. */
export const TIMES = {
  plot: [60, 120, 180, 300, 0],
  ask: [30, 60, 120, 180, 0],
  answer: [30, 60, 120, 180, 0],
  result: [8, 15, 30, 60, 0],
};
export const DEFAULTS = { length: 'quick', plot: 60, ask: 30, answer: 30, result: 8 };
export function cleanSettings(raw, old = DEFAULTS) {
  const out = { length: LENGTHS.includes(raw?.length) ? raw.length : old.length };
  for (const [step, choices] of Object.entries(TIMES)) out[step] = choices.includes(raw?.[step]) ? raw[step] : old[step] ?? DEFAULTS[step];
  return out;
}
/** What counts in this room: with strangers from Quick Play "no limit" becomes the longest time there is. */
export function effective(settings, isPublic) {
  const out = { ...settings };
  if (isPublic) for (const step of Object.keys(TIMES)) out[step] ||= TIMES[step].at(-2);
  return out;
}
/** Roughly how long a game takes, in minutes; 0 when a step has no limit. People use about 70% of the time they get. */
export function minutesFor(players, settings) {
  const { plot, ask, answer, result } = settings;
  if (!plot || !ask || !answer || !result) return 0;
  const round = (CRIME_MS + VERDICT_EXTRA_MS) / 1000 + plot + result + QUESTIONS * ((ask + answer) * 0.7 + result);
  return Math.round((roundsFor(players, settings.length) * round) / 60);
}

// Pairs of seats, ordered so the same person isn't a suspect again and again where that can be helped.
const PAIRS = {
  3: { quick: [[0, 1], [1, 2], [2, 0]], full: [[0, 1], [1, 2], [2, 0], [0, 1], [1, 2], [2, 0]] },
  4: { quick: [[0, 1], [2, 3], [1, 2], [3, 0]], full: [[0, 1], [2, 3], [0, 2], [1, 3], [1, 2], [3, 0]] },
  5: {
    quick: [[0, 1], [2, 3], [4, 0], [1, 2], [3, 4]],
    full: [[0, 1], [2, 3], [4, 0], [1, 2], [3, 4], [0, 2], [1, 3], [2, 4], [0, 3], [1, 4]],
  },
};
/** Who are the suspects in each round, as pairs of ids. Everyone is a suspect equally often. */
export const schedule = (ids, length) => PAIRS[ids.length][length].map(([a, b]) => [ids[a], ids[b]]);
export const roundsFor = (players, length) => PAIRS[Math.max(MIN_PLAYERS, Math.min(MAX_PLAYERS, players))][length].length;

/** Which detective asks question `q` (0-based). Starting from the round number spreads the extra questions. */
export const askerOf = (detectives, round, q) => (detectives.length ? detectives[(round + q) % detectives.length] : null);

/** One line typed by a player. Empty when there is nothing to read in it. */
export function cleanLine(raw, max) {
  if (typeof raw !== 'string') return '';
  const text = [...raw.normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u200b\u2028-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim()].slice(0, max).join('').trim();
  return /[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(text) ? text : '';
}

const plain = (text) => text.toLowerCase().replace(/['’]/g, '').replace(/[^\p{L}\p{N}\p{Extended_Pictographic}]+/gu, ' ').trim();
const DODGES = [
  /^(sorry )?(i )?(really |honestly |just )*(dont|do not|cant|cannot|can not) (really )?(remember|recall)( \S+){0,3}$/,
  /^(sorry )?(i )?(really |honestly |just )*(dont|do not) (really )?know( (sorry|bro|yaar|man|that|it))?$/,
  /^(i )?(have )?(no idea|no clue|not sure|dunno|idk|idr|forgot|no comment|im not sure|am not sure)( (sorry|bro|yaar|man))?$/,
  /^(mujhe )?(pata|yaad|yad) (nahi|nahin|nai|nhi)( hai)?$/,
];
/** "I don't remember" in any of its forms, or nothing at all. Always a mismatch, or both suspects could say it every time. */
export const isDodge = (answer) => { const t = plain(answer ?? ''); return !t || DODGES.some((d) => d.test(t)); };

// "Mine" and "mine" are two different people, so words that point at somebody need a judge
const POINTING = /(^| )(i|im|ive|me|my|mine|myself|he|him|his|she|her|hers|they|them|their|partner|friend|other|you|your|yours|main|mein|mai|maine|mera|meri|mere|mujhe|wo|woh|uska|uski|usne|us)( |$)/;
/** The same words, so no judge is needed. */
export const sameWords = (a, b) => { const x = plain(a), y = plain(b); return Boolean(x) && x === y && !POINTING.test(x); };

/** The detectives' votes on a pair of answers (true: they match). A tie, or no votes, goes to the suspects. */
export const ruleVotes = (votes) => votes.filter((v) => v).length * 2 >= votes.length;

/** Cases in a random order: ones nobody here has had come first, then the ones had longest ago. `seen` lists are newest first. */
export function dealCases(ids, seenLists, random, count) {
  const last = new Map();
  for (const list of seenLists) list.forEach((id, i) => last.set(id, Math.min(i, last.get(id) ?? Infinity)));
  return ids.map((id) => [last.get(id) ?? Infinity, random(), id])
    .sort((a, b) => (a[0] === b[0] ? 0 : b[0] - a[0]) || a[1] - b[1]).slice(0, count).map((x) => x[2]);
}

/** What the judge says at the end of a round when the AI has nothing to say, by number of matches. */
export const CLOSING = [
  'Not one answer in common. Have these two even met?',
  'One answer in common. I have seen better teamwork from pigeons.',
  'Nearly convincing. The goat would have done better.',
  'Three out of three. I don’t believe a word, and I can’t prove a thing.',
];
export const closing = (matches) => CLOSING[Math.max(0, Math.min(QUESTIONS, matches))];
