import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { cleanOrder, MAX_POINTS, moveItem, pickRounds, places, scoreOrder, swapItems } from '../js/engine.js';
import { DECKS, newestSeed } from '../../../scripts/build-decks.mjs';
import { inDeck, ROUNDS, valueLabel } from '../../../server/src/data/pecking-order-rounds.js';

test('scores 2 per exact spot, 1 per near miss and 3 for a perfect order', () => {
  const answer = [3, 1, 4, 0, 2];
  assert.deepEqual(scoreOrder(answer, answer), { marks: Array(5).fill('exact'), exact: 5, near: 0, perfect: true, points: 13 });
  assert.equal(MAX_POINTS, 13);
  // Two neighbours swapped: three exact, two one place off
  const swapped = scoreOrder([1, 3, 4, 0, 2], answer);
  assert.deepEqual(swapped.marks, ['near', 'near', 'exact', 'exact', 'exact']);
  assert.equal(swapped.points, 8);
  // Upside down: only the middle one is right
  const reversed = scoreOrder([...answer].reverse(), answer);
  assert.deepEqual(reversed.marks, ['miss', 'miss', 'exact', 'miss', 'miss']);
  assert.equal(reversed.points, 2);
});

test('accepts only real orders', () => {
  assert.deepEqual(cleanOrder([4, 3, 2, 1, 0]), [4, 3, 2, 1, 0]);
  for (const bad of [null, 'x', [0, 1, 2, 3], [0, 1, 2, 3, 3], [0, 1, 2, 3, 5], [0, 1, 2, 3, 1.5], [0, 1, 2, 3, '4']]) {
    assert.equal(cleanOrder(bad), null, JSON.stringify(bad));
  }
});

test('moves and swaps cards', () => {
  assert.deepEqual(moveItem([0, 1, 2, 3, 4], 0, 3), [1, 2, 3, 0, 4]);
  assert.deepEqual(moveItem([0, 1, 2, 3, 4], 4, 1), [0, 4, 1, 2, 3]);
  assert.deepEqual(swapItems([0, 1, 2, 3, 4], 0, 4), [4, 1, 2, 3, 0]);
});

test('ties share a place', () => {
  assert.deepEqual(places([20, 31, 20, 5]), [2, 1, 2, 4]);
});

test('the rounds: at least 150, 30 from Pakistan, fair and well formed', () => {
  assert.ok(ROUNDS.length >= 150, `${ROUNDS.length} rounds`);
  assert.ok(ROUNDS.filter((r) => inDeck(r, 'pk')).length >= 30);
  assert.ok(ROUNDS.filter((r) => inDeck(r, 'world')).length >= 100);
  assert.equal(new Set(ROUNDS.map((r) => r.id)).size, ROUNDS.length, 'round ids are unique');
  for (const round of ROUNDS) {
    const where = round.id;
    assert.ok(round.items.length >= 5, `${where}: at least 5 items`);
    assert.equal(new Set(round.items.map(([name]) => name.toLowerCase())).size, round.items.length, `${where}: no duplicate items`);
    assert.ok(round.prompt && round.ends.length === 2 && round.ends.every(Boolean), `${where}: prompt and both ends`);
    assert.ok(['asc', 'desc'].includes(round.dir) && round.cmp, `${where}: direction and comparison`);
    const sorted = [...round.items].sort((a, b) => a[1] - b[1]);
    for (let i = 1; i < sorted.length; i++) {
      const [lowName, low] = sorted[i - 1];
      const [highName, high] = sorted[i];
      assert.ok(Number.isFinite(low) && high > low, `${where}: ${lowName} and ${highName} tie`);
      // Clear gaps so a round is never decided by a hair
      const clear = round.gap != null ? high - low >= round.gap
        : round.fmt === 'year' ? high - low >= 2
          : low > 0 && high / low >= 1.1;
      assert.ok(clear, `${where}: ${lowName} (${low}) and ${highName} (${high}) are too close`);
    }
    for (const item of round.items) {
      assert.ok(item[0].length <= 48, `${where}: ${item[0]} is too long for a card`);
      assert.ok(valueLabel(round, item).length > 0, `${where}: ${item[0]} has a label`);
    }
  }
});

test('rounds never repeat in a room until the deck runs out, nor share a prompt back to back', () => {
  let seed = 11;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const pool = ROUNDS.filter((r) => inDeck(r, 'pk')).map(({ id, prompt }) => ({ id, prompt }));
  const prompts = new Map(pool.map((c) => [c.id, c.prompt]));
  let used = ['oceans'];   // from a game with another deck: kept when this one starts over
  let last = '';
  const seen = [];
  const games = Math.floor(pool.length / 12);
  for (let game = 0; game <= games; game++) {
    const drawn = pickRounds(pool, 12, used, last, random);
    assert.equal(new Set(drawn.ids).size, 12, 'no repeats inside a game');
    for (const id of drawn.ids) {
      if (seen.length < pool.length - 1) assert.notEqual(prompts.get(id), last, 'same prompt twice in a row');
      last = prompts.get(id);
      seen.push(id);
    }
    used = drawn.used;
  }
  assert.equal(new Set(seen.slice(0, pool.length)).size, pool.length, 'the whole deck comes round before any repeat');
  assert.ok(used.includes('oceans'));
  assert.ok(used.length < pool.length, 'the deck started over');
  assert.throws(() => pickRounds([], 5, [], '', random));
});

test('the D1 seed matches the source (run node scripts/build-decks.mjs after an edit)', () => {
  assert.equal(readFileSync(newestSeed('pecking_order'), 'utf8'), DECKS.pecking_order());
});

test('labels read naturally', () => {
  const find = (id) => ROUNDS.find((r) => r.id === id);
  const label = (id, name) => valueLabel(find(id), find(id).items.find(([n]) => n === name));
  assert.equal(label('inventions', 'Microwave oven'), '1945');
  assert.equal(label('structures', 'Great Pyramid of Giza'), 'c. 2560 BC');
  assert.equal(label('pk-peaks', 'K2'), '8,611 m');
  assert.equal(label('pop-1', 'Pakistan'), '251 million');
  assert.equal(label('pop-1', 'India'), '1.45 billion');
  assert.equal(label('pk-area', 'Balochistan'), '347,190 km²');
  assert.equal(label('kcal-100g', 'Butter'), '717 kcal');
  assert.equal(label('box-office', 'Avatar'), '$2.92 billion');
});
