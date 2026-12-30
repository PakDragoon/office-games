import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { deal, mergeSeen, points, PICK_SECONDS, title } from '../js/engine.js';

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
  let shown = [];
  for (let game = 0; game < Math.floor(pool.length / 10); game++) {
    const deck = deal(films, previous, random, hard, shown);
    assert.equal(deck.length, 10);
    assert.equal(new Set(deck.flatMap((q) => q.choices.map((c) => c.id))).size, 30, 'no film twice in a game');
    // While enough films are left, last game's wrong options are not this game's answers
    if (pool.length - previous.length - shown.length >= 10) {
      assert.ok(deck.every((q) => !shown.includes(q.choices[q.correct].id)));
    }
    shown = deck.flatMap((q) => q.choices.filter((_, i) => i !== q.correct).map((c) => c.id));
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
assert.deepEqual(PICK_SECONDS, [15, 30, 60, 90, 120]);
for (const s of PICK_SECONDS) assert.deepEqual([0, s * 500, s * 1000, s * 2000].map((left) => points(left, s)), [500, 750, 1000, 1000]);
assert.equal(title(10), 'Has seen everything');
assert.throws(() => deal([], [], random));
console.log('spoiler-stripes engine ok');
