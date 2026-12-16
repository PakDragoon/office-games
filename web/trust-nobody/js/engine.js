export const MIN_PLAYERS = 4;
export const MAX_PLAYERS = 8;
export const ROUNDS = 8;

export function deal(rows, random) {
  const standard = rows.find(r => r.rule === 'normal');
  const pool = rows.filter(r => r.rule !== 'normal');
  if (!standard || pool.length < ROUNDS - 1) throw Error('Incomplete route deck');
  const deck = [standard];
  while (deck.length < ROUNDS) deck.push(pool.splice(Math.floor(random() * pool.length), 1)[0]);
  return deck;
}

export function rides(row, count, random) {
  const seats = row.rule === 'pairs' ? [2, 2, 2] : [1, 2, Math.ceil(count / 2) + 1];
  const bonus = Math.floor(random() * 3);
  // Keep the van open during raids so a large group still has a chance.
  if (row.rule === 'raid') seats[Math.floor(random() * 2)] = 0;
  return [row.heli, row.car, row.van].map((cash, i) => ({
    seats: seats[i], cash: cash * (row.rule === 'jackpot' && i === bonus ? 3 : 1),
  }));
}

export function counts(players) {
  return [1, 2, 3].map(n => players.filter(p => p.pick === n).length);
}

export function settle(rule, routes, players) {
  const sizes = counts(players);
  const crowded = routes.map((r, i) => sizes[i] > r.seats);
  const leader = Math.max(...players.map(p => p.score));
  return players.map(p => {
    const i = p.pick - 1;
    if (i < 0) return 0;
    if (rule === 'pairs' && sizes[i] !== 2) return 0;
    if (rule === 'risk' && crowded[i]) return p.score ? -Math.min(4, p.score) : 0;
    const bounty = rule === 'snitch' && crowded[p.report - 1] ? 4 : 0;
    const double = rule === 'leader' && p.score < leader &&
      players.some(q => q.pick === p.pick && q.score === leader);
    return bounty + (crowded[i] ? 0 : routes[i].cash * (double ? 2 : 1));
  });
}
