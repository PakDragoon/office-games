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

// Previous keys run oldest to newest. Shuffle unseen clips before recycling old ones.
export function deal(rows, previous, random, catsOnly = false, hard = false) {
  const rank = new Map(previous.map((key, index) => [key, index]));
  const pools = [
    [rows.filter(r => r.cat), catsOnly ? ROUNDS : 2],
    [rows.filter(r => !r.cat && r.region === 'PK'), 2],
    [rows.filter(r => !r.cat && r.region === 'IN'), 3],
    [rows.filter(r => !r.cat && r.region === 'WW'), 3],
  ];
  const selected = [];
  for (const [pool, count] of (catsOnly ? pools.slice(0, 1) : pools)) {
    if (pool.length < count) throw Error('Not enough clips for this deck');
    const ordered = draw(pool, pool.length, random).sort((a, b) =>
      (rank.get(a.clip) ?? -1) - (rank.get(b.clip) ?? -1));
    selected.push(...ordered.slice(0, count));
  }
  return draw(selected, ROUNDS, random).map(answer => {
    // A meow should never give away the answer just because only one picture is a cat.
    const pool = rows.filter(r => r.clip !== answer.clip && (answer.cat
      ? r.cat : !r.cat && (r.region === 'WW') === (answer.region === 'WW')));
    if (pool.length < 2) throw Error('Not enough matching pictures');
    // Disabled or newly added clips may have fewer than two active rivals.
    const rivals = hard ? new Set(answer.rivals?.split(',')) : new Set();
    const close = pool.filter(r => rivals.has(r.clip));
    const others = pool.filter(r => !rivals.has(r.clip));
    const wrong = draw(close, Math.min(2, close.length), random);
    wrong.push(...draw(others, 2 - wrong.length, random));
    const options = draw([answer, ...wrong], 3, random);
    const choices = options.map(({ photo, alt, focus }) =>
      hard ? { photo, alt, focus } : { photo, alt });
    return { clip: answer.clip, label: answer.label, choices, correct: options.indexOf(answer) };
  });
}

export function remember(previous, deck) {
  const current = deck.map(q => q.clip);
  return [...previous.filter(key => !current.includes(key)), ...current].slice(-100);
}

export function points(remaining) {
  return 500 + Math.floor(500 * Math.min(PICK_MS, Math.max(0, remaining)) / PICK_MS);
}

export function title(hits) {
  return hits >= 9 ? 'Certified Brainrot' : hits >= 7 ? 'Chronically Online'
    : hits >= 5 ? 'Casual Scroller' : 'Touches Grass';
}
