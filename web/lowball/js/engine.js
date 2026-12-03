// Lowball: the rules, shared by the server (server/src/games/lowball.ts) and the tests.
// Everyone holds cards 1–15, each usable once. A prize is shown, everyone secretly plays a card:
// a positive pot goes to the lowest card nobody else played, a negative pot sticks to the highest
// such card. Matching cards cancel; if nothing is left, the pot rolls over onto the next prize.

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 8;
export const HAND = Array.from({ length: 15 }, (_, i) => i + 1);
export const PRIZES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, -1, -2, -3, -4, -5];
export const ROUNDS = PRIZES.length;
/** Time to pick a card. */
export const PICK_MS = 15_000;
/** The reveal plus a beat on the scores before the next prize. */
export const REVEAL_MS = 5_000;

export function shuffled(values, random) {
  const copy = [...values];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** What a pot does: 'win' (lowest unique takes it), 'stuck' (highest unique is stuck with it), 'free' (0: nothing at stake). */
export const potKind = (pot) => (pot > 0 ? 'win' : pot < 0 ? 'stuck' : 'free');

/** The one-line hint under the prize. */
export function hint(pot) {
  const kind = potKind(pot);
  if (kind === 'win') return 'Lowest card nobody else played wins';
  if (kind === 'stuck') return 'Highest unique card gets stuck with it';
  return 'Nothing at stake: a free round to dump a card';
}

/** "a 3", "an 8", "an 11". */
export const aCard = (n) => (n === 8 || n === 11 ? 'an ' : 'a ') + n;

export const signed = (n) => (n > 0 ? '+' + n : n < 0 ? '−' + Math.abs(n) : '0');

/** Is this a card the player still holds? */
export const canPlay = (hand, card) => Number.isInteger(card) && hand.includes(card);

/**
 * Settle one round. plays: [{ id, card }]. Returns
 *   { taker: id|null, card: number|null, outcome: 'won'|'stuck'|'rollover'|'free',
 *     unique: number[] (ascending), cancelled: number[] (ascending, each value once) }
 * A 'free' round (pot 0) never has a taker and never rolls over.
 */
export function settle(plays, pot) {
  const count = new Map();
  for (const { card } of plays) count.set(card, (count.get(card) || 0) + 1);
  const values = [...count.keys()].sort((a, b) => a - b);
  const unique = values.filter((v) => count.get(v) === 1);
  const cancelled = values.filter((v) => count.get(v) > 1);
  const kind = potKind(pot);
  if (kind === 'free') return { taker: null, card: null, outcome: 'free', unique, cancelled };
  if (!unique.length) return { taker: null, card: null, outcome: 'rollover', unique, cancelled };
  const card = kind === 'win' ? unique[0] : unique[unique.length - 1];
  const taker = plays.find((p) => p.card === card).id;
  return { taker, card, outcome: kind === 'win' ? 'won' : 'stuck', unique, cancelled };
}

/** Finishing places: most points, then most prizes won; anyone still level shares the place. */
export function places(players) {
  const order = [...players].sort((a, b) => b.score - a.score || b.prizes - a.prizes);
  const out = new Map();
  order.forEach((p, i) => {
    const prev = order[i - 1];
    out.set(p.id, prev && prev.score === p.score && prev.prizes === p.prizes ? out.get(prev.id) : i + 1);
  });
  return out;
}

/**
 * A few fun lines for the final screen, from the round history.
 * history: [{ pot, carry, taker, card, outcome, plays: [{ id, card }] }]; names: id -> name.
 */
export function funStats(history, names) {
  const name = (id) => names[id] || 'Someone';
  const lines = [];
  const won = history.filter((h) => h.outcome === 'won');
  const rolled = won.filter((h) => h.carry > 0).sort((a, b) => b.pot - a.pot)[0];
  if (rolled) lines.push(`Biggest pot: ${name(rolled.taker)} scooped ${signed(rolled.pot)} with ${aCard(rolled.card)}`);
  const best = won.filter((h) => h !== rolled).sort((a, b) => b.pot - a.pot || a.card - b.card)[0];
  if (best) lines.push(`Best grab: ${name(best.taker)} took ${signed(best.pot)} with ${aCard(best.card)}`);
  const bold = won.filter((h) => h !== rolled && h !== best).sort((a, b) => b.card - a.card)[0];
  if (bold && bold.card >= 6) lines.push(`Boldest win: ${name(bold.taker)} won with ${aCard(bold.card)}`);
  const stuck = history.filter((h) => h.outcome === 'stuck').sort((a, b) => a.pot - b.pot)[0];
  if (stuck) lines.push(`Ouch: ${name(stuck.taker)} got stuck with ${signed(stuck.pot)}`);
  const crashes = {};
  for (const h of history) {
    const count = {};
    for (const p of h.plays) count[p.card] = (count[p.card] || 0) + 1;
    for (const p of h.plays) if (count[p.card] > 1) crashes[p.id] = (crashes[p.id] || 0) + 1;
  }
  const [crashId, crashN] = Object.entries(crashes).sort((a, b) => b[1] - a[1])[0] || [];
  if (crashN >= 3) lines.push(`Great minds: ${name(crashId)}’s cards collided ${crashN} times`);
  const rollovers = history.filter((h) => h.outcome === 'rollover').length;
  if (!lines.length && rollovers) lines.push(`${rollovers} prize${rollovers === 1 ? '' : 's'} rolled over`);
  return lines.slice(0, 3);
}
