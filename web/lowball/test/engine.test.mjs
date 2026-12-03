import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canPlay, funStats, hint, HAND, places, PRIZES, ROUNDS, settle, shuffled } from '../js/engine.js';

const plays = (...cards) => cards.map((card, i) => ({ id: 'p' + i, card }));

test('the deck and hands', () => {
  assert.deepEqual(HAND, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
  assert.equal(ROUNDS, 15);
  assert.equal(PRIZES.filter((p) => p > 0).length, 10);
  assert.deepEqual([...PRIZES].sort((a, b) => a - b), [-5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  assert.deepEqual([...shuffled(PRIZES, rnd)].sort((a, b) => a - b), [...PRIZES].sort((a, b) => a - b));
  assert.ok(canPlay([1, 4, 9], 4));
  for (const bad of [2, 0, '4', 4.5, null]) assert.ok(!canPlay([1, 4, 9], bad));
});

test('a positive pot goes to the lowest unique card', () => {
  assert.deepEqual(settle(plays(3, 5, 9), 4), { taker: 'p0', card: 3, outcome: 'won', unique: [3, 5, 9], cancelled: [] });
});

test('matching cards cancel each other out', () => {
  const r = settle(plays(1, 1, 2, 7), 6);
  assert.equal(r.taker, 'p2');
  assert.equal(r.card, 2);
  assert.deepEqual(r.cancelled, [1]);
  // Three of a kind cancel too
  assert.equal(settle(plays(2, 2, 2, 8), 3).taker, 'p3');
});

test('a negative pot sticks to the highest unique card', () => {
  const r = settle(plays(4, 15, 15, 11), -3);
  assert.deepEqual(r, { taker: 'p3', card: 11, outcome: 'stuck', unique: [4, 11], cancelled: [15] });
});

test('nobody unique: the pot rolls over', () => {
  assert.deepEqual(settle(plays(5, 5, 9, 9), 7), { taker: null, card: null, outcome: 'rollover', unique: [], cancelled: [5, 9] });
  assert.equal(settle(plays(3, 3), -2).outcome, 'rollover');
});

test('a zero pot is a free round with no taker', () => {
  const r = settle(plays(1, 2), 0);
  assert.equal(r.outcome, 'free');
  assert.equal(r.taker, null);
  assert.match(hint(0), /free/);
  assert.match(hint(5), /Lowest/);
  assert.match(hint(-1), /Highest/);
});

test('places: points, then prizes won, then shared', () => {
  const p = places([
    { id: 'a', score: 10, prizes: 2 }, { id: 'b', score: 10, prizes: 3 },
    { id: 'c', score: 4, prizes: 1 }, { id: 'd', score: 4, prizes: 1 }, { id: 'e', score: -5, prizes: 0 },
  ]);
  assert.deepEqual(Object.fromEntries(p), { b: 1, a: 2, c: 3, d: 3, e: 5 });
});

test('fun stats read naturally', () => {
  const history = [
    { pot: 3, carry: 0, taker: null, card: null, outcome: 'rollover', plays: plays(2, 2) },
    { pot: 12, carry: 3, taker: 'p0', card: 1, outcome: 'won', plays: plays(1, 4) },
    { pot: 10, carry: 0, taker: 'p1', card: 8, outcome: 'won', plays: plays(9, 8) },
    { pot: -5, carry: 0, taker: 'p1', card: 15, outcome: 'stuck', plays: plays(14, 15) },
  ];
  const lines = funStats(history, { p0: 'Ali', p1: 'Sara' });
  assert.equal(lines[0], 'Biggest pot: Ali scooped +12 with a 1');
  assert.equal(lines[1], 'Best grab: Sara took +10 with an 8');
  assert.ok(lines.length <= 3);
  assert.deepEqual(funStats([], {}), []);
});
