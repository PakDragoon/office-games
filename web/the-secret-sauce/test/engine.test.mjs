import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanWord } from '../js/engine.js';
import { DECK, judgeOptions } from '../../../server/src/games/the-secret-sauce-deck.js';

test('normalizes one word without truncating invalid entries', () => {
  assert.equal(cleanWord(' COFFEE '), 'coffee');
  for (const input of ['coffee tea', '123', 'café', 'a'.repeat(41), null]) {
    assert.equal(cleanWord(input), '');
  }
});

test('the bot deck has at least 150 unique rules with accurate examples and three fair distractors', () => {
  assert.ok(DECK.length >= 150);
  assert.equal(new Set(DECK.map(({ label }) => label)).size, DECK.length);
  for (const rule of DECK) {
    assert.ok(rule.check(rule.inside), rule.label + ' should accept ' + rule.inside);
    assert.ok(!rule.check(rule.outside), rule.label + ' should reject ' + rule.outside);
    const options = judgeOptions(rule, () => 0.57);
    assert.equal(new Set(options).size, 4);
    assert.ok(options.includes(rule));
    for (const option of options) {
      assert.equal(option.check(rule.inside), true, option.label + ' disagrees with the in clue of ' + rule.label);
      assert.equal(option.check(rule.outside), false, option.label + ' disagrees with the out clue of ' + rule.label);
    }
  }
});
