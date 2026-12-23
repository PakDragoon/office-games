export const MIN_PLAYERS = 1;
export const MAX_PLAYERS = 8;
export const ROUNDS = 10;
export const READY_MS = 2500;
export const PICK_MS = 15000;
export const REVEAL_MS = 6000;
/** How long the strip takes to roll from the first scene to the last. */
export const ROLL_MS = 6000;
/** Hard Mode draws its wrong answers from this many of a film's closest colour matches. */
const LOOKALIKES = 8;

function draw(items, count, random) {
  const pool = [...items];
  const out = [];
  while (out.length < count) out.push(pool.splice(Math.floor(random() * pool.length), 1)[0]);
  return out;
}

/** Join several "seen" lists (each newest first) into one, oldest first, keeping each film's latest sighting. */
export function mergeSeen(lists) {
  const latest = new Map();
  for (const list of lists) list.forEach((id, i) => latest.set(id, Math.min(i, latest.get(id) ?? Infinity)));
  return [...latest].sort((a, b) => b[1] - a[1]).map(([id]) => id);
}

/** Ten rounds. `previous` is film ids, oldest to newest: unseen films come first, then the least recent. */
export function deal(films, previous, random, hard = false) {
  const pool = hard ? films : films.filter((f) => f.easy);
  if (pool.length < ROUNDS + 2) throw Error('Not enough films');
  const rank = new Map(previous.map((id, i) => [id, i]));
  const answers = draw(pool, pool.length, random)
    .sort((a, b) => (rank.get(a.id) ?? -1) - (rank.get(b.id) ?? -1)).slice(0, ROUNDS);
  return draw(answers, ROUNDS, random).map((answer) => {
    const rivals = answer.rivals.split(',').map(Number);
    const close = new Set(hard ? rivals.slice(0, LOOKALIKES) : rivals);
    const others = pool.filter((f) => f.id !== answer.id);
    const alike = others.filter((f) => close.has(f.id));
    const apart = others.filter((f) => !close.has(f.id));
    // Hard: films with nearly the same colours. Easy: films that look clearly different.
    const [first, second] = hard ? [alike, apart] : [apart, alike];
    const wrong = draw(first, Math.min(2, first.length), random);
    wrong.push(...draw(second, 2 - wrong.length, random));
    const options = draw([answer, ...wrong], 3, random);
    return { choices: options.map(({ id, title, year, source }) => ({ id, title, year, source })), correct: options.indexOf(answer) };
  });
}

export function points(remaining) {
  return 500 + Math.floor(500 * Math.min(PICK_MS, Math.max(0, remaining)) / PICK_MS);
}

export function title(hits) {
  return hits >= 9 ? 'Has seen everything' : hits >= 7 ? 'Film buff'
    : hits >= 5 ? 'Weekend watcher' : hits >= 3 ? 'Fell asleep halfway' : 'Here for the popcorn';
}
