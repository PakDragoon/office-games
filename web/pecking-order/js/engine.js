// Pecking Order rules shared by the server (server/src/games/pecking-order.ts) and the browser.
// The rounds themselves live on the server only (D1, seeded from server/src/data/pecking-order-rounds.js).

export const ITEMS = 5;
export const MIN_PLAYERS = 1;
export const MAX_PLAYERS = 12;
export const SORT_MS = 30_000;
/** After the reveal the next round starts on its own after this long, unless the host moves on sooner. */
export const REVEAL_MS = 20_000;
export const ROUND_CHOICES = [5, 8, 12];
export const DECKS = ['mix', 'pk', 'world'];

/** Scoring: 2 points for each item in the exact spot, 1 if it is one place off, +3 for a perfect order. */
export const EXACT_POINTS = 2;
export const NEAR_POINTS = 1;
export const PERFECT_BONUS = 3;
export const MAX_POINTS = ITEMS * EXACT_POINTS + PERFECT_BONUS;

/**
 * Score one player's order against the answer (both are lists of item ids, top to bottom).
 * `marks[i]` says how the item the player put at position i did: 'exact', 'near' or 'miss'.
 */
export function scoreOrder(order, answer) {
  const marks = order.map((id, i) => {
    const right = answer.indexOf(id);
    if (right === i) return 'exact';
    return Math.abs(right - i) === 1 ? 'near' : 'miss';
  });
  const exact = marks.filter((m) => m === 'exact').length;
  const near = marks.filter((m) => m === 'near').length;
  const perfect = exact === answer.length;
  return { marks, exact, near, perfect, points: exact * EXACT_POINTS + near * NEAR_POINTS + (perfect ? PERFECT_BONUS : 0) };
}

/** A real order of `n` items: each id 0..n-1 exactly once. Anything else is null. */
export function cleanOrder(raw, n = ITEMS) {
  if (!Array.isArray(raw) || raw.length !== n) return null;
  const seen = new Set();
  for (const id of raw) {
    if (!Number.isInteger(id) || id < 0 || id >= n || seen.has(id)) return null;
    seen.add(id);
  }
  return [...raw];
}

/** Move the item at `from` to `to`, shifting the others (a drag). */
export function moveItem(order, from, to) {
  const next = [...order];
  const [id] = next.splice(from, 1);
  next.splice(to, 0, id);
  return next;
}

/** Swap two positions (tap one card, then another). */
export function swapItems(order, a, b) {
  const next = [...order];
  [next[a], next[b]] = [next[b], next[a]];
  return next;
}

export function shuffled(values, random) {
  const copy = [...values];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Draw the categories for a game's rounds from a deck of { id, prompt }. Skips what the room has `used` until the
 * deck runs out, and two rounds in a row (or the first one and `lastPrompt`) never share a prompt where it can.
 * Returns the drawn ids and the room's new `used` list.
 */
export function pickRounds(pool, count, used, lastPrompt, random) {
  if (!pool.length) throw new Error('empty deck');
  const ids = [];
  let taken = new Set(used);
  let prompt = lastPrompt;
  while (ids.length < count) {
    let fresh = pool.filter((c) => !taken.has(c.id));
    if (!fresh.length) {
      // Ran out: this deck starts over (other decks keep their history), still without repeats inside this game
      const deck = new Set(pool.map((c) => c.id));
      const again = pool.filter((c) => !ids.includes(c.id));
      fresh = again.length ? again : pool;
      taken = new Set([...[...taken].filter((id) => !deck.has(id)), ...(again.length ? ids : [])]);
    }
    const varied = fresh.filter((c) => c.prompt !== prompt);
    const from = varied.length ? varied : fresh;
    const next = from[Math.floor(random() * from.length)];
    ids.push(next.id);
    taken.add(next.id);
    prompt = next.prompt;
  }
  return { ids, used: [...taken] };
}

/** Final places with ties: equal scores share a place (1, 1, 3...). */
export function places(scores) {
  return scores.map((s) => 1 + scores.filter((t) => t > s).length);
}
