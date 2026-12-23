import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { deal, mergeSeen, points, PICK_MS, title } from '../js/engine.js';

const db = new DatabaseSync(':memory:');
db.exec(readFileSync(new URL('../../../migrations/0017_spoiler_stripes.sql', import.meta.url), 'utf8'));
const films = db.prepare('SELECT * FROM stripe_films WHERE active = 1').all();
db.close();

// The catalogue
assert.equal(films.length, 550);
const byId = new Map(films.map((f) => [f.id, f]));
for (const f of films) {
  assert.ok(f.year >= 1990, f.title);
  assert.equal(Buffer.from(f.strip, 'base64').length, 160 * 3, f.title);
  const rivals = f.rivals.split(',').map(Number);
  assert.equal(new Set(rivals).size, 24);
  assert.ok(rivals.every((id) => byId.has(id) && id !== f.id));
}
assert.equal(new Set(films.map((f) => f.strip)).size, 550);

let seed = 7;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (const hard of [false, true]) {
  const pool = hard ? films : films.filter((f) => f.easy);
  const answered = new Set();
  const places = [0, 0, 0];
  let previous = [];
  for (let game = 0; game < Math.floor(pool.length / 10); game++) {
    const deck = deal(films, previous, random, hard);
    assert.equal(deck.length, 10);
    for (const { choices, correct } of deck) {
      assert.equal(new Set(choices.map((c) => c.id)).size, 3);
      assert.ok(choices.every((c) => !('strip' in c)));
      const answer = byId.get(choices[correct].id);
      const rivals = answer.rivals.split(',').map(Number);
      for (const c of choices.filter((x) => x.id !== answer.id)) {
        assert.equal(rivals.includes(c.id), hard);
        if (!hard) assert.ok(byId.get(c.id).easy);
      }
      assert.ok(!answered.has(answer.id), 'no repeats until every film has been dealt');
      answered.add(answer.id);
      places[correct]++;
      previous.push(answer.id);
    }
  }
  const total = places.reduce((a, b) => a + b);
  assert.ok(places.every((n) => n > total * 0.22), 'the answer is spread over the three places');
}

// Seen lists arrive newest first; the merged list runs oldest to newest
assert.deepEqual(mergeSeen([[3, 2, 1], [9, 1]]), [2, 1, 3, 9]);
assert.deepEqual([0, PICK_MS / 2, PICK_MS, PICK_MS * 2].map(points), [500, 750, 1000, 1000]);
assert.equal(title(10), 'Has seen everything');
assert.throws(() => deal([], [], random));
console.log('spoiler-stripes engine ok');
