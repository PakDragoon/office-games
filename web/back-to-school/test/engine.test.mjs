import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as E from '../js/engine.js';
import { buildAll, seedFile, seedSql, SUBJECTS, MIN_PER_CELL } from '../../../scripts/build-back-to-school.mjs';

const seq = (...xs) => { let i = 0; return () => xs[i++ % xs.length]; };

test('settings keep the listed choices and fall back to defaults', () => {
  assert.deepEqual(E.cleanSettings(), { periods: 3, perPeriod: 4, seconds: 20, subjects: [] });
  assert.deepEqual(E.cleanSettings({ periods: 5, perPeriod: 3, seconds: 30, subjects: ['history', 'maths', 'x'] }),
    { periods: 5, perPeriod: 3, seconds: 30, subjects: ['maths', 'history'] });
  assert.deepEqual(E.cleanSettings({ periods: 9, perPeriod: '4', seconds: 0, subjects: E.SUBJECTS }), E.cleanSettings());
});

test('subjects: no repeats unless more periods than subjects', () => {
  const s = E.pickSubjects(E.cleanSettings({ periods: 5 }), Math.random);
  assert.equal(new Set(s).size, 5);
  const two = E.pickSubjects(E.cleanSettings({ periods: 4, subjects: ['maths', 'english'] }), Math.random);
  assert.equal(two.length, 4);
  assert.ok(two.every((x) => x === 'maths' || x === 'english'));
});

test('settle: stakes, no answers, and the cheat sheet copies the whole result', () => {
  const out = E.settle({
    a: { grade: 6, choice: 2, copy: null, live: true },
    b: { grade: 2, choice: 1, copy: null, live: true },
    c: { grade: 1, choice: null, copy: 'a', live: true },
    d: { grade: 4, choice: null, copy: null, live: true },
    e: { grade: 5, choice: null, copy: null, live: false },
    f: { grade: 3, choice: null, copy: 'b', live: true },
  }, { a: 2, b: 0, c: 3, d: 1, e: 1, f: 1 });
  assert.deepEqual(out.a, { grade: 6, correct: true, delta: 60, copied: null });
  assert.deepEqual(out.b, { grade: 2, correct: false, delta: -20, copied: null });
  assert.deepEqual(out.c, { grade: 6, correct: true, delta: 60, copied: 'a' });   // a's grade and result, not c's
  assert.deepEqual(out.d, { grade: 4, correct: false, delta: -40, copied: null }); // here and silent: loses
  assert.deepEqual(out.e, { grade: 5, correct: null, delta: 0, copied: null });    // gone: nothing
  assert.deepEqual(out.f, { grade: 2, correct: false, delta: -20, copied: 'b' });
});

test('detention: the single lowest score; ties and solo send nobody', () => {
  assert.equal(E.detentionFor([{ id: 'a', score: 30 }, { id: 'b', score: -10 }, { id: 'c', score: 0 }]), 'b');
  assert.equal(E.detentionFor([{ id: 'a', score: 30 }, { id: 'b', score: 0 }, { id: 'c', score: 0 }]), null);
  assert.equal(E.detentionFor([{ id: 'a', score: -50 }]), null);
});

test('report card letters follow grade and accuracy', () => {
  assert.equal(E.letterFor(100), 'A+');
  assert.equal(E.letterFor(95), 'A+');
  assert.equal(E.letterFor(94), 'A');
  assert.equal(E.letterFor(0), 'F');
  assert.equal(E.letterFor(null), '–');
  const card = E.reportCard([
    { subject: 'maths', grade: 6, correct: true, delta: 60 },
    { subject: 'maths', grade: 6, correct: true, delta: 60 },
    { subject: 'science', grade: 1, correct: true, delta: 10 },
    { subject: 'science', grade: 3, correct: false, delta: -30 },
    { subject: 'history', grade: 2, correct: null, delta: 0 },
  ], ['maths', 'science', 'history']);
  assert.deepEqual(card.rows.map((r) => r.letter), ['A+', 'F', '–']);
  assert.equal(card.rows[0].points, 120);
  assert.equal(card.rows[1].right, 1);
  assert.equal(card.rows[1].total, 2);
  assert.equal(card.rows[1].percent, 29);
  assert.equal(card.overall, 65);
  assert.equal(card.letter, 'C');
  assert.equal(typeof E.teacherComment(card), 'string');
  assert.match(E.shareText('Sara', card, 100, 1, 3, 'https://x/'), /Maths A\+[\s\S]*1st of 3/);
  assert.ok(!E.shareText('Sara', card, 100, 1, 1, 'https://x/').includes(' of 1'));
});

test('ordinals and places', () => {
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22, 101].map(E.ordinal), ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '101st']);
  assert.deepEqual(E.places([{ id: 'a', score: 5 }, { id: 'b', score: 9 }, { id: 'c', score: 5 }]), { a: 2, b: 1, c: 2 });
});

test('picking questions: unseen first, then least recently seen, never twice in a game', () => {
  const pool = [];
  for (const subject of ['maths', 'science']) for (const grade of E.GRADES) for (let i = 0; i < 6; i++) pool.push({ id: `${subject}${grade}-${i}`, subject, grade });
  const seen = [['maths1-0', 'maths1-1', 'maths1-2'], ['maths1-3', 'maths1-2']];   // newest first
  const plan = E.pickQuestions(pool, ['maths', 'science'], 3, seen, [], seq(0.3, 0.7, 0.1));
  assert.equal(plan.length, 2);
  const maths1 = plan[0].slots.map((s) => s[1]);
  // Two unseen (4, 5), then the least recently seen of 0..3: maths1-3 was 0th in one list → recent; maths1-2 index 1;
  // maths1-1 index 1; maths1-0 index 0. Least recent = highest best index: maths1-1 or maths1-2.
  assert.ok(maths1.includes('maths1-4') && maths1.includes('maths1-5'));
  assert.ok(['maths1-1', 'maths1-2'].includes(maths1.find((x) => x !== 'maths1-4' && x !== 'maths1-5')));
  const all = plan.flatMap((p) => p.slots.flatMap((s) => Object.values(s)));
  assert.equal(new Set(all).size, all.length);
  for (const p of plan) for (const slot of p.slots) for (const g of E.GRADES) assert.ok(slot[g].startsWith(`${p.subject}${g}-`));
  // Ids this room already used come last
  const again = E.pickQuestions(pool, ['science'], 2, [], ['science1-0', 'science1-1', 'science1-2', 'science1-3'], Math.random);
  assert.deepEqual(again[0].slots.map((s) => s[1]).sort(), ['science1-4', 'science1-5']);
  // Not enough questions for a subject: that period is dropped (the room then refuses to start)
  assert.equal(E.pickQuestions(pool, ['english'], 1, [], [], Math.random).length, 0);
});

test('question bank: source checks pass and the committed seeds match it', () => {
  const { all, errors } = buildAll();
  assert.deepEqual(errors, []);
  let total = 0;
  for (const subject of SUBJECTS) {
    for (const g of E.GRADES) assert.ok(all[subject].filter((q) => q.grade === g).length >= MIN_PER_CELL, `${subject} ${g}`);
    total += all[subject].length;
    for (const q of all[subject]) {
      assert.equal(q.options.length, 4);
      assert.ok(q.correct >= 0 && q.correct <= 3);
    }
    const committed = readFileSync(new URL(`../../../${seedFile(subject)}`, import.meta.url), 'utf8');
    assert.equal(committed, seedSql(subject, all[subject]), `${seedFile(subject)} is stale: run node scripts/build-back-to-school.mjs`);
  }
  assert.ok(total >= 2000, `${total} questions`);
});
