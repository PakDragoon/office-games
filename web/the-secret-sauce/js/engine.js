export const SOLVE_MS = 10_000;
export const ROUND_MS = 120_000;
export const SETUP_MS = 90_000;
export const MAX_EXAMPLES = 60;
export const MAX_PLAYERS = 8;
export const MIN_PLAYERS = 2;

export function cleanText(raw, limit) {
  return typeof raw === 'string' ? raw.trim().replace(/\s+/g, ' ').slice(0, limit).trim() : '';
}

export function cleanWord(raw) {
  const word = cleanText(raw, 41).toLowerCase();
  return /^[a-z]{1,40}$/.test(word) ? word : '';
}

export function shuffled(values, random) {
  const copy = [...values];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/* ---------- The Bot Judge's rules (the deck itself lives in D1, on the server) ---------- */

/** Rooms from before rules had been added remember no deck size; they started with this many. */
export const ORIGINAL_DECK_SIZE = 178;

const vowelCount = (word) => word.replace(/[^aeiou]/g, '').length;
/** Checks a regular expression can't do, by the name a rule of kind 'code' gives. */
export const CHECKS = {
  palindrome: (w) => w.length > 1 && [...w].reverse().join('') === w,
  'one-double': (w) => (w.match(/(.)\1/g) || []).length === 1 && !/(.)\1\1/.test(w),
  'more-vowels': (w) => vowelCount(w) * 2 > w.length,
  'first-after-last': (w) => w[0] > w.at(-1),
};

/** Is this (clean) word In? A rule is data: { kind: 'regex' | 'words' | 'code', value }. */
export function checkRule({ kind, value }, word) {
  if (kind === 'words') return ` ${value} `.includes(` ${word} `);
  if (kind === 'regex') return new RegExp(value).test(word);
  return CHECKS[value](word);
}

export const isTopic = (family) => family.startsWith('topic:');

/** The four labels shown on Solve: the rule and three others from the deck. */
export function judgeOptions(deck, rule, random) {
  const others = shuffled(deck.filter((entry) => entry !== rule), random);
  // Prefer distractors consistent with both starter examples. Testing fresh words then helps.
  const topic = isTopic(rule.family);
  const ranked = others.map((entry) => ({
    entry,
    distance: Number(!checkRule(entry, rule.inside)) + Number(checkRule(entry, rule.outside)),
    differentStyle: Number(isTopic(entry.family) !== topic),
  })).sort((a, b) => a.distance - b.distance || a.differentStyle - b.differentStyle);
  return shuffled([rule, ...ranked.slice(0, 3).map(({ entry }) => entry)], random);
}
