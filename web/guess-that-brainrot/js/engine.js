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
  const cats = rows.filter(r => r.cat);
  const desi = rows.filter(r => !r.cat && r.region !== 'WW');
  const global = rows.filter(r => !r.cat && r.region === 'WW');
  function oldest(pool, count) {
    if (pool.length < count) throw Error('Not enough clips for this deck');
    return draw(pool, pool.length, random).sort((a, b) =>
      (rank.get(a.clip) ?? -1) - (rank.get(b.clip) ?? -1)).slice(0, count);
  }
  const selected = oldest(cats, catsOnly ? ROUNDS : 2);
  if (!catsOnly) {
    // Spread Pakistani clips across the cycle instead of exhausting them in the first few games.
    const pk = desi.filter(r => r.region === 'PK');
    const india = desi.filter(r => r.region === 'IN');
    const seen = desi.filter(r => rank.has(r.clip)).length;
    if (seen < desi.length) {
      const target = Math.ceil(Math.min(seen + 4, desi.length) * pk.length / desi.length);
      const count = Math.max(4 - india.length, Math.min(4, pk.length,
        Math.max(0, target - pk.filter(r => rank.has(r.clip)).length)));
      selected.push(...oldest(pk, count), ...oldest(india, 4 - count));
    } else {
      selected.push(...oldest(desi, 4));
    }
    selected.push(...oldest(global, 4));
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
  return [...previous.filter(key => !current.includes(key)), ...current];
}

export function points(remaining) {
  return 500 + Math.floor(500 * Math.min(PICK_MS, Math.max(0, remaining)) / PICK_MS);
}

export function title(hits) {
  return hits >= 9 ? 'Certified Brainrot' : hits >= 7 ? 'Chronically Online'
    : hits >= 5 ? 'Casual Scroller' : 'Touches Grass';
}
