import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { cleanSettings, guessProblem, LENGTHS } from '../js/engine.js';
import { BLOCKED_SET } from '../../rotten/js/engine.js';
import { DECKS, newestSeed } from '../../../scripts/build-decks.mjs';

test('settings preserve timer Off and enforce the listed options', () => {
  assert.deepEqual(cleanSettings({ letters: 'duel', timer: 0, minLength: 6, target: 7 }),
    { letters: 'duel', timer: 0, minLength: 6, target: 7 });
  assert.deepEqual(cleanSettings({ letters: 'x', timer: '0', minLength: 2, target: 99 }), cleanSettings());
});

test('guesses must use the two ends and reach the minimum length', () => {
  assert.equal(guessProblem('see', 'se', 3), '');
  assert.equal(guessProblem('radar', 'rr', 5), '');
  assert.match(guessProblem('se', 'se', 3), /at least 3/);
  assert.match(guessProblem('stone', 'st', 5), /end with T/);
  assert.match(guessProblem('sea horse', 'se', 3), /single word/);
});

test('3–6 letter minimums have broad pair coverage with three valid examples each', () => {
  const dictionary = new Set(readFileSync(new URL('../../rotten/words/en.txt', import.meta.url), 'utf8').trim().split('\n'));
  const data = JSON.parse(readFileSync(new URL('../../../server/src/data/wordwich-pairs.txt', import.meta.url), 'utf8'));
  for (const minLength of LENGTHS) {
    const entries = Object.entries(data[minLength]);
    assert.ok(entries.length >= 300);
    for (const [pair, words] of entries) {
      assert.equal(new Set(words).size, 3);
      for (const word of words) {
        assert.equal(guessProblem(word, pair, minLength), '');
        assert.ok(dictionary.has(word));
        assert.ok(!BLOCKED_SET.has(word));
      }
    }
  }
});

test('the D1 seed matches the source (run node scripts/build-decks.mjs after an edit)', () => {
  assert.equal(readFileSync(newestSeed('wordwich'), 'utf8'), DECKS.wordwich());
});
