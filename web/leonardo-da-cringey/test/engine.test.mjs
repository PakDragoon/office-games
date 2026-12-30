import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import * as E from '../js/engine.js';

// The words
const db = new DatabaseSync(':memory:');
db.exec(readFileSync(new URL('../../../migrations/0018_leonardo_da_cringey.sql', import.meta.url), 'utf8'));
const words = db.prepare('SELECT word FROM cringey_words').all().map((r) => r.word);
db.close();
assert.ok(words.length >= 250);
assert.equal(new Set(words.map((w) => w.toLowerCase())).size, words.length);
for (const w of words) assert.equal(E.cleanWord(w), w, w);

// Settings
assert.deepEqual(E.cleanSettings({ judge: 'boss', seconds: 7 }), E.DEFAULTS);
assert.deepEqual(E.cleanSettings({ judge: 'human', seconds: 0 }), { judge: 'human', mood: 'savage', seconds: 0 });
assert.equal(E.cleanSettings({ mood: 'strict' }).mood, 'strict');
assert.equal(E.cleanSettings({}, { judge: 'ai', seconds: 60 }).mood, 'savage');   // rooms from before moods

// Lines
assert.deepEqual(E.cleanStroke({ c: 1, w: 0, p: [-5, 10.4, 900, 700] }, 100), { c: 1, w: 0, p: [0, 10, 800, 600] });
assert.equal(E.cleanStroke({ c: 1, w: 0, p: [1, 2, 3, 4, 5, 6] }, 2).p.length, 4);
for (const bad of [null, {}, { c: 99, w: 0, p: [1, 1] }, { c: 0, w: 3, p: [1, 1] }, { c: 0, w: 0, p: [] }, { c: 0, w: 0, p: ['a', 1] }, { c: 0, w: 0, p: [NaN, 1] }]) {
  assert.equal(E.cleanStroke(bad, 100), null);
}
assert.equal(E.cleanStroke({ c: 0, w: 0, p: [1, 1] }, 0), null);
const art = [{ c: 0, w: 0, p: [1, 1] }, { c: 0, w: 0, p: [2, 2] }, { c: 0, w: 0, j: true, p: [3, 3] }, { c: 0, w: 0, j: true, p: [4, 4] }];
assert.equal(E.points(art), 4);
assert.equal(E.undo(art).length, 1);   // the long line goes in one step
assert.equal(E.undo(art).length, 0);
assert.equal(E.undo(art).length, 0);
assert.ok(E.isBlank([]) && E.isBlank([{ c: E.RUBBER, w: 2, p: [1, 1] }]) && !E.isBlank([{ c: 0, w: 0, p: [1, 1] }]));

// Typed words
assert.equal(E.cleanWord('  a   <b>ship</b>!! '), 'a bshipb');
assert.equal(E.cleanWord('ہاتھی'), 'ہاتھی');
for (const bad of ['', 'x', '12', null, '!!']) assert.equal(E.cleanWord(bad), '');

// Marks: the scale opens up but nobody overtakes anybody
const all = (n, faults) => E.aiMark({ likeness: n, parts: n / 7, effort: n, charm: n, faults });
const m = (n) => all(n);
assert.equal(m(0), 0);
assert.ok(m(100) > 95 && m(100) <= 100);
assert.ok(Math.abs(Object.values(E.WEIGHTS).reduce((a, b) => a + b) - 1) < 1e-9);
for (let i = 1; i <= 100; i++) assert.ok(m(i) >= m(i - 1));
assert.ok(m(12) < 15 && m(24) < 40 && m(50) > 65 && m(50) < 85, 'decent and bad drawings are points apart');
const strict = all;
assert.ok(strict(50, 4) < 65 && strict(42, 8) < 50 && strict(50, 4) - strict(24, 8) > 35);
assert.ok(strict(85, 1) > 80, 'a really good drawing still gets there');
for (let f = 1; f <= 10; f++) assert.ok(strict(50, f) < strict(50, f - 1) && strict(50, f) > 0);
assert.ok(E.aiMark({ likeness: 5, parts: 12, effort: 90, charm: 90 }) < 15, 'a lovely cat is still not an elephant');
// Dec 30, a real complaint: a cloud with one bolt beat a cloud with three bolts and rain. The scores Leonardo really gave
const plain = { likeness: 72, parts: 2, effort: 41, charm: 12, faults: 5 };
const busy = { likeness: 74, parts: 7, effort: 52, charm: 12, faults: 7 };
assert.ok(E.aiMark(busy) > E.aiMark(plain) + 5, 'drawing more of the word is worth it, even with more faults');
for (const mood of [0, 5]) for (let p = 1; p <= 15; p++) assert.ok(E.aiMark({ ...plain, parts: p, faults: mood }) >= E.aiMark({ ...plain, parts: p - 1, faults: mood }));
assert.equal(E.aiMark({ likeness: 50, parts: 50 / 7, effort: 50, charm: 50 }, true), m(50) - 10);
assert.equal(E.aiMark({ likeness: 2, effort: 0, charm: 0 }, true), 0);
assert.equal(E.voteMark(2, 2), 100);
assert.equal(E.voteMark(1, 3), 33);
assert.equal(E.voteMark(0, 0), 0);
assert.equal(E.secondMark(40, 60), 50);
assert.equal(E.secondMark(40, 20), 40);
assert.equal(E.secondMark(20, 90), 35);   // no rescue for a wrong drawing
assert.equal(E.showMark(73) + E.showMark(100), '7.310');
assert.deepEqual([90, 70, 50, 10].map(E.stamp), ['Bellissimo', 'Not bad', 'Meh', 'Cringe']);
assert.deepEqual(E.extremes([10, 50, 80]).map((x) => [x.best, x.loser]), [[false, true], [false, false], [true, false]]);
assert.deepEqual(E.extremes([50, 50]).map((x) => x.loser), [false, false]);
assert.deepEqual(E.extremes([0, 0]).map((x) => x.best), [false, false]);

// Words nobody has had come first, then the ones had longest ago
const deal = E.dealWords(['a', 'b', 'c', 'd'], ['c', 'a'], Math.random, 4);
assert.deepEqual(deal.slice(0, 2).sort(), ['b', 'd']);
assert.deepEqual(deal.slice(2), ['c', 'a']);
assert.deepEqual(E.mergeSeen([['a', 'b', 'c'], ['c']]), ['b', 'a', 'c']);
assert.equal(E.roundsFor('human', 4), 4);
assert.equal(E.roundsFor('ai', 4), 5);
console.log('leonardo-da-cringey engine: ok');
