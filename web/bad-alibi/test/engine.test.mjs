import assert from 'node:assert/strict';
import * as E from '../js/engine.js';

// Everyone is a suspect equally often, and a full game covers every pair
for (const n of [3, 4, 5]) {
  const ids = ['a', 'b', 'c', 'd', 'e'].slice(0, n);
  for (const length of E.LENGTHS) {
    const pairs = E.schedule(ids, length);
    assert.equal(pairs.length, E.roundsFor(n, length));
    const times = ids.map((id) => pairs.filter((p) => p.includes(id)).length);
    assert.equal(new Set(times).size, 1, `${n} ${length}: ${times}`);
    assert.ok(pairs.every(([a, b]) => a !== b));
    const different = new Set(pairs.map((p) => [...p].sort().join('')));
    if (length === 'full' || n === 3) assert.equal(different.size, (n * (n - 1)) / 2);
    // Questions are shared out as evenly as they can be
    pairs.forEach((p, r) => {
      const detectives = ids.filter((id) => !p.includes(id));
      const asked = [0, 1, 2].map((q) => E.askerOf(detectives, r + 1, q));
      assert.equal(new Set(asked).size, Math.min(3, detectives.length));
    });
  }
}
assert.equal(E.askerOf([], 1, 0), null);

for (const t of ['I don’t remember', "i don't remember", 'I dont remember the colour', 'IDK', 'no idea!', 'I forgot', 'dunno', 'Pata nahi', '', '...', 'I really don’t know']) assert.ok(E.isDodge(t), t);
for (const t of ['I don’t know him', 'No', 'Nothing', 'Nobody', 'I forgot my shoe', 'White', '9 pm', 'We do not remember-me-not flowers']) assert.ok(!E.isDodge(t), t);
assert.ok(E.isDodge(null));

assert.ok(E.sameWords('Sheru', ' sheru! '));
assert.ok(E.sameWords('9 PM', '9 pm.'));
assert.ok(!E.sameWords('Mine', 'mine'), 'each means themselves');
assert.ok(!E.sameWords('My partner', 'my partner'));
assert.ok(!E.sameWords('9 pm', 'around nine'));
assert.ok(!E.sameWords('', ''));

assert.equal(E.cleanLine('  what\n goat?\u202e ', 60), 'what goat?');
assert.equal(E.cleanLine('?!', 60), '');
assert.equal(E.cleanLine('🐐', 60), '🐐');
assert.equal(E.cleanLine(42, 60), '');
assert.equal(E.cleanLine('grapes', 3), 'gra');

assert.equal(E.ruleVotes([]), true);
assert.equal(E.ruleVotes([true, false]), true);
assert.equal(E.ruleVotes([false]), false);
assert.equal(E.ruleVotes([true, false, false]), false);

const dealt = E.dealCases(['a', 'b', 'c', 'd'], [['c', 'b']], () => 0.5, 4);
assert.deepEqual(new Set(dealt.slice(0, 2)), new Set(['a', 'd']), 'new ones first');
assert.deepEqual(dealt.slice(2), ['b', 'c'], 'then the one had longest ago');

assert.deepEqual(E.cleanSettings({ length: 'full', plot: 0, ask: 45, answer: '60' }), { ...E.DEFAULTS, length: 'full', plot: 0 });
assert.deepEqual(E.cleanSettings({ length: 'x' }, { length: 'full' }), { ...E.DEFAULTS, length: 'full' }, 'rooms from before the time limits');
for (const [step, choices] of Object.entries(E.TIMES)) assert.ok(choices.includes(E.DEFAULTS[step]) && choices.at(-1) === 0);
const openGame = { ...E.DEFAULTS, plot: 0, answer: 0 };
assert.deepEqual(E.effective(openGame, false), openGame);
assert.deepEqual(E.effective(openGame, true), { ...E.DEFAULTS, plot: 300, answer: 180 });
assert.equal(E.minutesFor(3, openGame), 0);
assert.ok(E.minutesFor(3, E.DEFAULTS) >= 11 && E.minutesFor(3, E.DEFAULTS) <= 13);
assert.deepEqual(E.cleanSettings(null), E.DEFAULTS);
assert.equal(E.closing(3), E.CLOSING[3]);
console.log('bad-alibi engine ok');
