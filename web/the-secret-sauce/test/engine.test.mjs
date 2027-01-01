import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { CHECKS, checkRule, cleanWord, isTopic, judgeOptions, ORIGINAL_DECK_SIZE } from '../js/engine.js';
import { RULES as DECK } from '../../../server/src/data/secret-sauce-rules.js';
import { DECKS, newestSeed } from '../../../scripts/build-decks.mjs';

test('normalizes one word without truncating invalid entries', () => {
  assert.equal(cleanWord(' COFFEE '), 'coffee');
  for (const input of ['coffee tea', '123', 'café', 'a'.repeat(41), null]) {
    assert.equal(cleanWord(input), '');
  }
});

test('everyday categories recognize common examples and plural forms', () => {
  assert.ok(DECK.filter((rule) => isTopic(rule.family)).length >= 60);
  for (const [label, inside, outside] of [
    ['Is a fruit', ['apple', 'blueberries', 'mangoes'], ['broom', 'broccoli']],
    ['Is a fruit commonly yellow when ripe or cut open', ['banana', 'lemons', 'pineapple'], ['raspberry', 'lime', 'yellow']],
    ['Is an animal commonly known for running fast', ['cheetah', 'horses', 'grayhound'], ['tortoise', 'train']],
  ]) {
    const rule = DECK.find((entry) => entry.label === label);
    assert.ok(rule);
    for (const word of inside) assert.ok(checkRule(rule, word), label + ': ' + word);
    for (const word of outside) assert.ok(!checkRule(rule, word), label + ': ' + word);
  }
});

test('the bot deck has at least 150 unique rules with accurate examples and three fair distractors', () => {
  assert.ok(DECK.length >= 150);
  assert.equal(new Set(DECK.map(({ label }) => label)).size, DECK.length);
  for (const rule of DECK) {
    assert.ok(checkRule(rule, rule.inside), rule.label + ' should accept ' + rule.inside);
    assert.ok(!checkRule(rule, rule.outside), rule.label + ' should reject ' + rule.outside);
    const options = judgeOptions(DECK, rule, () => 0.57);
    assert.equal(new Set(options).size, 4);
    assert.ok(options.includes(rule));
    for (const option of options) {
      assert.equal(checkRule(option, rule.inside), true, option.label + ' disagrees with the in clue of ' + rule.label);
      assert.equal(checkRule(option, rule.outside), false, option.label + ' disagrees with the out clue of ' + rule.label);
    }
  }
});

test('new rules are appended after the earlier 296, so saved room queues keep pointing at the same rules', () => {
  assert.ok(DECK.length >= 380);
  assert.ok(DECK.filter((rule) => isTopic(rule.family)).length >= 150);
  const labels = DECK.slice(0, 296).map(({ label }) => label).join('|');
  let hash = 2166136261;
  for (let i = 0; i < labels.length; i++) { hash ^= labels.charCodeAt(i); hash = Math.imul(hash, 16777619); }
  assert.equal(hash >>> 0, 692385112);
  for (const rule of DECK) {
    for (const word of [rule.inside, rule.outside]) assert.match(word, /^[a-z]{1,40}$/, rule.label + ': ' + word);
  }
});

test('the added rules accept and reject what their labels say', () => {
  for (const [label, inside, outside] of [
    ['Is a rodent', ['mouse', 'mice', 'squirrels', 'guineapig'], ['rabbit', 'cat']],
    ['Is a baby animal', ['puppy', 'puppies', 'calves', 'lambs'], ['dog', 'sheep']],
    ['Is a unit for measuring length or distance', ['metre', 'feet', 'miles', 'kilometers'], ['litre', 'kilogram']],
    ['Is a family member', ['sister', 'cousins', 'grandmother'], ['friend', 'neighbour']],
    ['Is a sound an animal makes', ['moo', 'barks', 'quack'], ['sing', 'talk']],
    ['Is something you would see at a cricket match', ['wicket', 'stumps', 'umpire'], ['goalpost', 'net']],
    ['Has its letters in alphabetical order', ['almost', 'bee', 'chimp'], ['banana', 'zebra']],
    ['Has the same letter three or more times', ['banana', 'bubble', 'eleven'], ['apple', 'coffee']],
    ['Starts and ends with a consonant (Y counts as a consonant)', ['carrot', 'sky'], ['apple', 'mango']],
    ['Ends with two consonants (Y counts as a consonant)', ['desk', 'party'], ['desktop', 'tea']],
    ['Ends with a double letter', ['grass', 'coffee'], ['glasses', 'apple']],
    ['Starts with a letter from A to M', ['apple', 'mango'], ['nut', 'zebra']],
    ['Starts with a letter from N to Z', ['nut', 'zebra'], ['apple', 'mango']],
    ['Has vowels and consonants taking turns all the way (Y counts as a consonant)', ['tomato', 'animal'], ['carrot', 'boat']],
    ['Has a first letter that comes later in the alphabet than its last', ['pizza', 'sofa'], ['carrot', 'tent']],
    ['Is a city in Pakistan', ['lahore', 'karachi'], ['mumbai', 'pakistan']],
    ['Is a country in Asia', ['pakistan', 'japan'], ['france', 'lahore']],
    ['Is a part of a tree or plant', ['leaf', 'leaves', 'roots'], ['paw', 'soil']],
    ['Is sharp', ['needles', 'knives', 'teeth'], ['spoon', 'pillow']],
  ]) {
    const rule = DECK.find((entry) => entry.label === label);
    assert.ok(rule, label);
    for (const word of inside) assert.ok(checkRule(rule, word), label + ': ' + word);
    for (const word of outside) assert.ok(!checkRule(rule, word), label + ': ' + word);
  }
});

test('rules are data: ids in order, known kinds, and working patterns', () => {
  assert.ok(ORIGINAL_DECK_SIZE < DECK.length);
  DECK.forEach((rule, i) => {
    assert.equal(rule.id, i);
    if (rule.kind === 'regex') assert.doesNotThrow(() => new RegExp(rule.value), rule.label);
    else if (rule.kind === 'words') assert.match(rule.value, /^[a-z]+( [a-z]+)*$/, rule.label);
    else assert.ok(rule.kind === 'code' && Object.hasOwn(CHECKS, rule.value), rule.label);
  });
});

test('the D1 seed matches the source (run node scripts/build-decks.mjs after an edit)', () => {
  assert.equal(readFileSync(newestSeed('secret_sauce'), 'utf8'), DECKS.secret_sauce());
});
