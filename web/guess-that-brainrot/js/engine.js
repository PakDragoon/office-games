export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 8;
export const ROUNDS = 10;
export const PICK_MS = 8000;

function draw(items, count, random) {
  const pool = [...items];
  const out = [];
  while (out.length < count) out.push(pool.splice(Math.floor(random() * pool.length), 1)[0]);
  return out;
}

// Keep all three pools represented, favouring unheard clips on rematches.
export function deal(rows, previous, random) {
  if (rows.length < ROUNDS) throw Error('Not enough clips');
  const selected = [];
  for (const region of ['PK', 'IN', 'WW']) {
    const pool = rows.filter(r => r.region === region && !previous.includes(r.clip));
    selected.push(...draw(pool, Math.min(3, pool.length), random));
  }
  const rest = rows.filter(r => !selected.includes(r));
  const fresh = rest.filter(r => !previous.includes(r.clip));
  const needed = ROUNDS - selected.length;
  selected.push(...draw(fresh.length >= needed ? fresh : rest, needed, random));
  return draw(selected, ROUNDS, random).map(answer => {
    const other = rows.filter(r => r.clip !== answer.clip);
    const same = other.filter(r => (r.region === 'WW') === (answer.region === 'WW'));
    const decoys = draw(same.length >= 2 ? same : other, 2, random);
    const options = draw([answer, ...decoys], 3, random);
    const choices = options.map(({ photo, alt }) => ({ photo, alt }));
    return { clip: answer.clip, label: answer.label, choices, correct: options.indexOf(answer) };
  });
}

export function points(remaining) {
  return 500 + Math.floor(500 * Math.min(PICK_MS, Math.max(0, remaining)) / PICK_MS);
}

export function title(hits) {
  return hits >= 9 ? 'Certified Brainrot' : hits >= 7 ? 'Chronically Online'
    : hits >= 5 ? 'Casual Scroller' : 'Touches Grass';
}
