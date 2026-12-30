export const MIN_PLAYERS = 1;
export const MAX_PLAYERS = 8;
export const ROUNDS = 10;
export const READY_MS = 2500;
/** Seconds to pick a film, the host's choice. The first one is the default. */
export const PICK_SECONDS = [15, 30, 60, 90, 120];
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

/**
 * Ten rounds of three films. No film appears twice in a game, because the reveal shows the colours of all three.
 * `previous`: films already answered, oldest to newest. Unseen films come first, then the least recent.
 * `shown`: films lately revealed as wrong options. They wait behind the other unseen films.
 */
export function deal(films, previous, random, hard = false, shown = []) {
  const pool = hard ? films : films.filter((f) => f.easy);
  if (pool.length < ROUNDS * 3) throw Error('Not enough films');
  const rank = new Map(previous.map((id, i) => [id, i]));
  const glimpsed = new Set(shown);
  const answers = draw(pool, pool.length, random)
    .sort((a, b) => (rank.get(a.id) ?? -1) - (rank.get(b.id) ?? -1) || glimpsed.has(a.id) - glimpsed.has(b.id))
    .slice(0, ROUNDS);
  const used = new Set(answers.map((f) => f.id));
  return draw(answers, ROUNDS, random).map((answer) => {
    const rivals = answer.rivals.split(',').map(Number);
    const free = pool.filter((f) => !used.has(f.id));
    const alike = rivals.map((id) => free.find((f) => f.id === id)).filter(Boolean);
    const apart = free.filter((f) => !rivals.includes(f.id));
    // Hard: films with nearly the same colours. Easy: films that look clearly different.
    const [first, second] = hard ? [alike.slice(0, LOOKALIKES), apart] : [apart, alike];
    const wrong = draw(first, Math.min(2, first.length), random);
    wrong.push(...draw(second, 2 - wrong.length, random));
    for (const f of wrong) used.add(f.id);
    const options = draw([answer, ...wrong], 3, random);
    return { choices: options.map(({ id, title, year, source }) => ({ id, title, year, source })), correct: options.indexOf(answer) };
  });
}

/** 500 for the right film, plus up to 500 for the share of the time that is left. */
export function points(remaining, seconds = PICK_SECONDS[0]) {
  const all = seconds * 1000;
  return 500 + Math.floor(500 * Math.min(all, Math.max(0, remaining)) / all);
}

export function title(hits) {
  return hits >= 9 ? 'Has seen everything' : hits >= 7 ? 'Film buff'
    : hits >= 5 ? 'Weekend watcher' : hits >= 3 ? 'Fell asleep halfway' : 'Here for the popcorn';
}
