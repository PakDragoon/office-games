import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { deal, points, title } from '../js/engine.js';

const db = new DatabaseSync(':memory:');
db.exec(readFileSync(new URL('../../../migrations/0013_guess_that_brainrot.sql', import.meta.url), 'utf8'));
const rows = db.prepare('SELECT * FROM brainrot_clips WHERE active = 1').all();
db.close();
assert.equal(rows.length, 20);
const random = () => .72;
const deck = deal(rows, [], random);
assert.equal(deck.length, 10);
assert.equal(new Set(deck.map(q => q.clip)).size, 10);
const again = deal(rows, deck.map(q => q.clip), random);
assert.equal(new Set([...deck, ...again].map(q => q.clip)).size, 20);
for (const round of [...deck, ...again]) {
  const answer = rows.find(r => r.clip === round.clip);
  assert.equal(round.choices[round.correct].photo, answer.photo);
  assert.equal(new Set(round.choices.map(c => c.photo)).size, 3);
  for (const option of round.choices) {
    assert.deepEqual(Object.keys(option).sort(), ['alt', 'photo']);
    assert.equal(rows.find(r => r.photo === option.photo).region === 'WW', answer.region === 'WW');
  }
}
assert.deepEqual([0, 4000, 8000].map(points), [500, 750, 1000]);
assert.equal(title(9), 'Certified Brainrot');
assert.throws(() => deal([], [], random));
