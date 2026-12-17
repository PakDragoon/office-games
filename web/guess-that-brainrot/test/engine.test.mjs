import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { deal, remember, points, title } from '../js/engine.js';

const db = new DatabaseSync(':memory:');
for (const name of ['0013_guess_that_brainrot', '0014_brainrot_cats', '0015_brainrot_hard']) {
  db.exec(readFileSync(new URL('../../../migrations/' + name + '.sql', import.meta.url), 'utf8'));
}
const rows = db.prepare('SELECT * FROM brainrot_clips WHERE active = 1').all();
db.close();
assert.equal(rows.length, 72);
assert.equal(rows.filter(r => r.cat).length, 17);
const random = () => .72;
const seen = new Set();
let previous = [];
for (let i = 0; i < 9; i++) {
  const deck = deal(rows, previous, random);
  const answers = deck.map(q => rows.find(r => r.clip === q.clip));
  assert.equal(new Set(answers).size, 10);
  assert.equal(answers.filter(r => r.cat).length, 2);
  assert.equal(answers.filter(r => r.region === 'PK').length, 2);
  assert.equal(answers.filter(r => r.region === 'IN').length, 3);
  assert.ok(answers.every(r => !previous.slice(-10).includes(r.clip)));
  previous = remember(previous, deck);
  for (const q of deck) {
    seen.add(q.clip);
    const answer = rows.find(r => r.clip === q.clip);
    assert.equal(q.choices[q.correct].photo, answer.photo);
    assert.equal(new Set(q.choices.map(c => c.photo)).size, 3);
    for (const option of q.choices) {
      assert.deepEqual(Object.keys(option).sort(), ['alt', 'photo']);
      const item = rows.find(r => r.photo === option.photo);
      assert.equal(item.cat, answer.cat);
      assert.equal(item.region === 'WW', answer.region === 'WW');
    }
  }
}
assert.equal(seen.size, rows.length);
const cats = deal(rows, [], random, true);
const more = deal(rows, remember([], cats), random, true);
assert.equal(new Set(cats.map(q => q.clip)).size, 10);
assert.equal(new Set([...cats, ...more].map(q => q.clip)).size, 17);
for (const q of [...cats, ...more]) {
  assert.equal(new Set(q.choices.map(c => c.photo)).size, 3);
  assert.ok(q.choices.every(c => rows.find(r => r.photo === c.photo).cat));
}
assert.deepEqual([0, 4000, 8000].map(points), [500, 750, 1000]);
assert.equal(title(9), 'Certified Brainrot');
assert.throws(() => deal([], [], random));

const hardSeen = new Set();
previous = [];
for (let i = 0; i < 9; i++) {
  const deck = deal(rows, previous, random, false, true);
  previous = remember(previous, deck);
  for (const q of deck) {
    hardSeen.add(q.clip);
    const answer = rows.find(r => r.clip === q.clip);
    assert.equal(q.choices[q.correct].photo, answer.photo);
    assert.equal(new Set(q.choices.map(c => c.photo)).size, 3);
    for (const choice of q.choices) {
      const row = rows.find(r => r.photo === choice.photo);
      assert.deepEqual(choice, { alt: row.alt, photo: row.photo, focus: row.focus });
      assert.match(choice.focus, /^\d+,\d+,\d+(?:\.\d+)?$/);
      if (row !== answer) assert.ok(answer.rivals.split(',').includes(row.clip));
    }
  }
}
assert.equal(hardSeen.size, rows.length);
const sparse = rows.filter(r => r.cat).slice(0, 10).map(r => ({ ...r, rivals: 'disabled' }));
for (const q of deal(sparse, [], random, true, true)) {
  assert.equal(new Set(q.choices.map(c => c.photo)).size, 3);
}
