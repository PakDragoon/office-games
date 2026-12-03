// Engine tests: node test/engine.test.mjs
import { readFileSync } from 'node:fs';
import * as E from '../js/engine.js';

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; } catch (err) { failed++; console.log(`✗ ${name}\n  ${err.message}`); }
}
function eq(a, b, msg = '') {
  const x = JSON.stringify(a), y = JSON.stringify(b);
  if (x !== y) throw new Error(`${msg} expected ${y}, got ${x}`);
}
function ok(v, msg = 'expected true') { if (!v) throw new Error(msg); }

const text = (f) => readFileSync(new URL(`../words/${f}`, import.meta.url), 'utf8');
const VALID = new Set([...text('valid.txt').split('\n'), ...text('answers.txt').split('\n')].filter(Boolean));
const isWord = (w) => VALID.has(w);

/* ---------- classic scoring (unchanged rules) ---------- */
test('score: plain cases', () => {
  eq(E.score('crane', 'crane'), 'hhhhh');
  eq(E.score('crane', 'ghost'), 'mmmmm');
  eq(E.score('slate', 'crane'), 'mmhmh');
});

test('score: duplicate letters are used up one by one', () => {
  // LEVEL has two E at 1 and 3. EERIE: the E at 1 is green, the first E takes the E at 3, the last E has none left
  eq(E.score('eerie', 'level'), 'nhmmm');
  eq(E.score('speed', 'abide'), 'mmnmn');
  eq(E.score('lever', 'level'), 'hhhhm');
});

/* ---------- counts ---------- */
test('counts: EERIE against LEVEL', () => {
  eq(E.countsFor('eerie', 'level'), [1, 1, 3]);
  eq(E.countsFor('level', 'eerie'), [1, 1, 3]);
});

test('counts: green + yellow + red is always 5, solved is 5 green', () => {
  eq(E.countsFor('crane', 'crane'), [5, 0, 0]);
  eq(E.countsFor('crane', 'ghost'), [0, 0, 5]);
  eq(E.countsFor('slate', 'crane'), [2, 0, 3]);
  for (const [a, b] of [['llama', 'lilac'], ['geese', 'elate'], ['sassy', 'asses'], ['array', 'rarer'], ['mamma', 'manga']]) {
    const [g, y, r] = E.countsFor(a, b);
    eq(g + y + r, 5, `${a}/${b}`);
  }
});

test('counts: a repeated guess letter is yellow only as often as the answer has it', () => {
  // answer ALLOY has two L; guess LLAMA has two L (one green at index 1? no: ALLOY = a,l,l,o,y; LLAMA = l,l,a,m,a)
  eq(E.score('llama', 'alloy'), 'nhnmm');
  eq(E.countsFor('llama', 'alloy'), [1, 2, 2]);
  // answer has one A, guess has A twice: only the first non-green A counts
  eq(E.countsFor('mamma', 'crane'), [0, 1, 4]);
});

test('counts: counts() reads a pattern directly', () => {
  eq(E.counts('hnmmh'), [2, 1, 2]);
  eq(E.counts('mmmmm'), [0, 0, 5]);
});

/* ---------- settings ---------- */
test('settings: defaults', () => {
  eq(E.cleanSettings(null), E.DEFAULT_SETTINGS);
  eq(E.DEFAULT_SETTINGS.mode, 'classic');
  eq(E.DEFAULT_SETTINGS.attempts, 6);
  eq(E.DEFAULT_SETTINGS.ladderTime, 180);
});

test('settings: old saved settings with no mode are a classic room', () => {
  const old = { strict: false, winRule: 'fewest', hard: true, maxRounds: 5, timer: 120 };
  const s = E.cleanSettings(null, old);
  eq(s.mode, 'classic');
  eq(s.attempts, 6);
  eq(s.hard, true);          // hard mode survives in a classic room
  eq(s.timer, 120);
  eq(s.winRule, 'fewest');
});

test('settings: bad mode, attempts and times are ignored', () => {
  const base = E.cleanSettings({ mode: 'counts', attempts: 8, ladderTime: 300 });
  eq(base.mode, 'counts');
  for (const bad of ['hard', 3, null, undefined, {}, [], 'ladder ', 'COUNTS']) {
    eq(E.cleanSettings({ mode: bad }, base).mode, 'counts', `mode ${JSON.stringify(bad)}`);
  }
  for (const bad of [3, 11, 0, -1, 6.5, '7', NaN, Infinity, null, [], {}]) {
    eq(E.cleanSettings({ attempts: bad }, base).attempts, 8, `attempts ${String(bad)}`);
  }
  for (const bad of [0, 30, 90, 600, '120', null]) {
    eq(E.cleanSettings({ ladderTime: bad }, base).ladderTime, 300, `ladderTime ${String(bad)}`);
  }
  for (const bad of [45, -60, '60', null]) eq(E.cleanSettings({ timer: bad }, base).timer, 0);
  eq(E.cleanSettings('nonsense', base), base);
  eq(E.cleanSettings(42, base), base);
  eq(E.cleanSettings({ mode: 'ladder', extra: 1, __proto__: { mode: 'classic' } }, base).mode, 'ladder');
});

test('settings: attempts 4 to 10 and the ladder times are accepted', () => {
  for (let a = 4; a <= 10; a++) eq(E.cleanSettings({ attempts: a }).attempts, a);
  for (const t of [60, 120, 180, 300]) eq(E.cleanSettings({ ladderTime: t }).ladderTime, t);
});

test('settings: hard mode only exists in classic', () => {
  eq(E.cleanSettings({ hard: true }).hard, true);
  eq(E.cleanSettings({ mode: 'counts', hard: true }).hard, false);
  eq(E.cleanSettings({ mode: 'ladder', hard: true }).hard, false);
  const hardClassic = E.cleanSettings({ hard: true });
  eq(E.cleanSettings({ mode: 'counts' }, hardClassic).hard, false);   // switching away turns it off
  eq(E.cleanSettings({ mode: 'classic', hard: true }, E.cleanSettings({ mode: 'ladder' })).hard, true);
});

test('settings: the time limit that applies depends on the mode', () => {
  eq(E.effectiveTimer(E.cleanSettings({ timer: 120, ladderTime: 60 })), 120);
  eq(E.effectiveTimer(E.cleanSettings({ mode: 'counts', timer: 0 })), 0);
  eq(E.effectiveTimer(E.cleanSettings({ mode: 'ladder', timer: 0, ladderTime: 60 })), 60);
  eq(E.effectiveTimer(E.cleanSettings({ mode: 'ladder' })), 180);
});

/* ---------- word ladder ---------- */
test('ladder step: one letter changed, real word, not used before', () => {
  const ladder = ['crane', 'crate'];
  eq(E.ladderStepProblem(ladder, 'irate', isWord), null);
  eq(E.ladderStepProblem(ladder, 'grate', isWord), null);
});

test('ladder step: rejected steps give a clear message', () => {
  const ladder = ['crane', 'crate'];
  eq(E.ladderStepProblem(ladder, 'crate', isWord), 'Change exactly one letter');   // same word
  eq(E.ladderStepProblem(ladder, 'slate', isWord), 'Change exactly one letter');   // two letters
  eq(E.ladderStepProblem(ladder, 'ghost', isWord), 'Change exactly one letter');
  eq(E.ladderStepProblem(ladder, 'crane', isWord), 'Already used');                // one letter, but already in my ladder
  eq(E.ladderStepProblem(ladder, 'qrate', isWord), 'Not a word');                  // one letter, not a word
  eq(E.ladderStepProblem(ladder, 'cra', isWord), 'Not enough letters');
  eq(E.ladderStepProblem(ladder, 'crates', isWord), 'Not enough letters');
  eq(E.ladderStepProblem(ladder, 'CRATE', isWord), 'Not enough letters');          // the server lower-cases first
  eq(E.ladderStepProblem(ladder, 5, isWord), 'Not enough letters');
});

test('ladder step: going back to an earlier word is a repeat', () => {
  eq(E.ladderStepProblem(['crane', 'crate', 'irate'], 'crate', isWord), 'Already used');
  eq(E.ladderStepProblem(['crane', 'crate', 'crape'], 'crane', isWord), 'Already used');
  eq(E.ladderStepProblem(['crane', 'crate', 'irate', 'orate'], 'crane', isWord), 'Change exactly one letter');
});

test('ladder step with reuse on: the start word, a middle word, but still one letter and a real word', () => {
  const ladder = ['crane', 'crate', 'grate'];
  eq(E.ladderStepProblem(ladder, 'crate', isWord, true), null);                          // back one step to a middle word
  eq(E.ladderStepProblem(['crane', 'crate'], 'crane', isWord, true), null);              // back to the start word
  eq(E.ladderStepProblem(['crane', 'crate', 'irate'], 'crate', isWord, true), null);
  eq(E.ladderStepProblem(['crane', 'crate', 'irate', 'orate'], 'crane', isWord, true), 'Change exactly one letter');   // not one letter away
  eq(E.ladderStepProblem(['crane', 'crate'], 'crate', isWord, true), 'Change exactly one letter');                     // same as current
  eq(E.ladderStepProblem(['crane', 'crate'], 'qrate', isWord, true), 'Not a word');
  eq(E.ladderStepProblem(['crane', 'crate'], 'cra', isWord, true), 'Not enough letters');
});

test('ladder step with reuse off (or left out) is the old rule', () => {
  eq(E.ladderStepProblem(['crane', 'crate'], 'crane', isWord, false), 'Already used');
  eq(E.ladderStepProblem(['crane', 'crate', 'irate'], 'crate', isWord, false), 'Already used');
  eq(E.ladderStepProblem(['crane', 'crate'], 'irate', isWord, false), null);
});

test('settings: ladderReuse defaults to true, bad values are ignored, an old snapshot gets true', () => {
  eq(E.DEFAULT_SETTINGS.ladderReuse, true);
  eq(E.cleanSettings(null).ladderReuse, true);
  eq(E.cleanSettings({ ladderReuse: false }).ladderReuse, false);
  const off = E.cleanSettings({ ladderReuse: false });
  for (const bad of ['false', 0, 1, null, undefined, [], {}]) eq(E.cleanSettings({ ladderReuse: bad }, off).ladderReuse, false, `bad ${JSON.stringify(bad)}`);
  eq(E.cleanSettings({ ladderReuse: true }, off).ladderReuse, true);
  const old = { strict: true, winRule: 'first', hard: false, maxRounds: 0, timer: 0, mode: 'ladder', attempts: 6, ladderTime: 120 };
  eq(E.cleanSettings(null, old).ladderReuse, true);
});

test('ladder: matchCount and diffCount', () => {
  eq(E.diffCount('crane', 'crate'), 1);
  eq(E.matchCount('crane', 'crate'), 4);
  eq(E.matchCount('abcde', 'vwxyz'), 0);
  eq(E.matchCount('crane', 'crane'), 5);
});

/* ---------- ladder pairs file ---------- */
const PAIRS = text('ladders.txt').split('\n').filter(Boolean);

test('ladders.txt: sorted, one pair per line, no duplicates', () => {
  ok(PAIRS.length >= 1000 && PAIRS.length <= 4000, `${PAIRS.length} pairs`);
  const sorted = [...PAIRS].sort();
  eq(PAIRS, sorted);
  eq(new Set(PAIRS.map((l) => l.split(' ').slice(0, 2).join(' '))).size, PAIRS.length);
});

test('ladders.txt: every line is a real shortest-looking path of 3 to 6 steps through real words', () => {
  const answers = new Set(text('answers.txt').split('\n').filter(Boolean));
  const par = { 3: 0, 4: 0, 5: 0, 6: 0 };
  for (const line of PAIRS) {
    const p = E.parsePair(line);
    ok(p, `unparseable: ${line}`);
    ok(p.par >= 3 && p.par <= 6, `par ${p.par}: ${line}`);
    ok(answers.has(p.start) && answers.has(p.target), `ends must be common words: ${line}`);
    eq(p.path.length, p.par + 1, line);
    for (let i = 1; i < p.path.length; i++) {
      eq(E.diffCount(p.path[i - 1], p.path[i]), 1, `step ${i} of ${line}`);
      ok(isWord(p.path[i]), `${p.path[i]} is not a word (${line})`);
    }
    eq(new Set(p.path).size, p.path.length, `repeated word in ${line}`);
    // A path of par steps can't be shorter than the letters that differ
    ok(E.diffCount(p.start, p.target) <= p.par, line);
    par[p.par]++;
  }
  for (const k of [3, 4, 5, 6]) ok(par[k] > 50, `par ${k} has only ${par[k]} pairs`);
});

test('ladders.txt: no blocked word anywhere in a path', async () => {
  const { BLOCKED_ANSWERS } = await import('../js/words.js');
  const blocked = new Set(BLOCKED_ANSWERS);
  for (const line of PAIRS) for (const w of line.split(' ').filter((x) => /^[a-z]{5}$/.test(x))) ok(!blocked.has(w), `${w} in ${line}`);
});

test('parsePair: rejects broken lines', () => {
  eq(E.parsePair('crane slate 3 crate'), null);          // wrong number of words for the par
  eq(E.parsePair('crane slate x crate irate'), null);
  eq(E.parsePair('crane slate 2 crate'), null);          // par under 3 is never used
  eq(E.parsePair('crane slate 3 crate irate').path, ['crane', 'crate', 'irate', 'slate']);
});

test('pickPair: any random number gives a whole line, and skipped lines are avoided', () => {
  for (const r of [0, 0.0001, 0.3, 0.5, 0.77, 0.9999999]) {
    const p = E.pickPair(PAIRS.join('\n') + '\n', () => r);
    ok(p && p.path.length === p.par + 1, `r=${r}`);
  }
  const two = 'aaaaa bbbbb 3 aaaab aaabb\nccccc ddddd 3 cccce ccdde\n';
  for (let i = 0; i < 40; i++) {
    let k = i;
    const rnd = () => ((k++ * 0.37 + 0.11) % 1);
    eq(E.pickPair(two, rnd, (l) => l.startsWith('aaaaa')).start, 'ccccc');
  }
  // The skip check gets "start target", the same key the server keeps in usedPairs (not the whole line with par and path)
  const keys = [];
  E.pickPair(two, () => 0.1, (k) => { keys.push(k); return false; });
  eq(keys[0], 'aaaaa bbbbb');
  const used = ['aaaaa bbbbb'];
  for (let i = 0; i < 20; i++) {
    let k = i;
    eq(E.pickPair(two, () => ((k++ * 0.37 + 0.11) % 1), (key) => used.includes(key)).start, 'ccccc');
  }
});

test('dailies: a word per mode from the seed, scores rank solves by guesses then time', () => {
  const answers = ['apple', 'beach', 'crane', 'delta', 'eagle', 'flame', 'grape', 'house'];
  eq(E.dailyWord(answers, 'k1', 'classic'), E.dailyWord(answers, 'k1', 'classic'), 'same seed, same word');
  const seen = new Set();
  for (let i = 0; i < 50; i++) seen.add(E.dailyWord(answers, `k${i}`, 'classic'));
  ok(seen.size >= 6, 'words vary by day');
  let differ = 0;
  for (let i = 0; i < 50; i++) if (E.dailyWord(answers, `k${i}`, 'classic') !== E.dailyWord(answers, `k${i}`, 'counts')) differ++;
  ok(differ > 35, 'modes get their own word');
  eq(E.dayNumber(E.DAILY_ONE), 1);
  eq(E.dailyParts(E.dailyScore(true, 3, 6, 61000)), { n: 3, ms: 61000 });
  ok(E.dailyScore(true, 2, 6, 900000) < E.dailyScore(true, 3, 6, 1000), 'fewer guesses beats faster');
  ok(E.dailyScore(true, 6, 6, 9e6) < E.dailyScore(false, 6, 6, 1000), 'any solve beats a miss');
  ok(E.dailyScore(true, 3, 6, 1000) < E.dailyScore(true, 3, 6, 2000), 'then time');
});

test('daily ladder: a real pair from the file, picked by the seed', () => {
  const lad = text('ladders.txt');
  const a = E.dailyLadder(lad, 'seed-1'), b = E.dailyLadder(lad, 'seed-1');
  eq(a, b, 'same seed, same ladder');
  ok(a && a.path.length === a.par + 1, 'a whole pair');
  const seen = new Set();
  for (let i = 0; i < 40; i++) seen.add(E.dailyLadder(lad, `s${i}`).start + E.dailyLadder(lad, `s${i}`).target);
  ok(seen.size > 30, 'ladders vary by day');
});

/* ---------- daily pools: shuffled from DAILY_POOLS_FROM, the first lists before it ---------- */
const fnv = (s) => { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; };

test('dailyPlace: every place once per pass, a new order each pass, fixed by the key', () => {
  for (const n of [1, 7, 50, 807]) {
    const seen = new Set();
    for (let s = 0; s < n; s++) seen.add(E.dailyPlace(n, 'order-key', 'classic', s));
    eq(seen.size, n, `n=${n}: a pass covers the whole pool`);
    ok([...seen].every((p) => p >= 0 && p < n), 'in range');
  }
  const pass = (k, mode, p) => Array.from({ length: 50 }, (_, s) => E.dailyPlace(50, k, mode, p * 50 + s)).join();
  eq(pass('k', 'classic', 0), pass('k', 'classic', 0), 'same key, same order');
  ok(pass('k', 'classic', 0) !== pass('k', 'classic', 1), 'the next pass is shuffled again');
  ok(pass('k', 'classic', 0) !== pass('other', 'classic', 0), 'another key, another order');
  ok(pass('k', 'classic', 0) !== pass('k', 'counts', 0), 'each mode its own order');
});

test('dailyStep: -1 before DAILY_POOLS_FROM, then 0, 1, 2…', () => {
  eq(E.dailyStep('2026-11-18'), -1);
  eq(E.dailyStep('2026-12-03'), -1);
  eq(E.dailyStep(E.DAILY_POOLS_FROM), 0);
  const [y, m, d] = E.DAILY_POOLS_FROM.split('-').map(Number);
  eq(E.dailyStep(new Date(Date.UTC(y, m - 1, d + 400)).toISOString().slice(0, 10)), 400);
});

test('answers: no retired or blocked word, every added word in, all valid guesses', async () => {
  const { ADDED_ANSWERS, BLOCKED_ANSWERS, RETIRED_ANSWERS } = await import('../js/words.js');
  const answers = new Set(text('answers.txt').split('\n').filter(Boolean));
  for (const w of [...RETIRED_ANSWERS, ...BLOCKED_ANSWERS]) ok(!answers.has(w), `${w} is still an answer`);
  for (const w of ADDED_ANSWERS) ok(answers.has(w), `${w} was not added`);
  const valid = new Set(text('valid.txt').split('\n'));
  for (const w of [...answers, ...RETIRED_ANSWERS]) ok(valid.has(w), `${w} can't be guessed`);
  eq(answers.size, 1590);
});

test('answers before DAILY_POOLS_FROM: undoing the Dec 2026 changes gives back the exact old list (1,907 words)', async () => {
  // The same rebuild as dailyPools() in server/src/games/lettuce.ts; days before the switch pick from it as they always did
  const { ADDED_ANSWERS, BLOCKED_ANSWERS, RETIRED_ANSWERS } = await import('../js/words.js');
  const blocked = new Set(BLOCKED_ANSWERS), added = new Set(ADDED_ANSWERS);
  const now = text('answers.txt').split('\n').filter((w) => /^[a-z]{5}$/.test(w) && !blocked.has(w));
  const before = [...now.filter((w) => !added.has(w)), ...RETIRED_ANSWERS.filter((w) => !blocked.has(w))].sort();
  eq(before.length, 1907);
  eq(fnv(before.join(' ')), 2495062134, 'checksum of the old answer list:');
});

test('ladders-before.txt: the old ladder list, unchanged, for days before DAILY_POOLS_FROM', () => {
  eq(fnv(text('ladders-before.txt')), 1916854098);
});

test('ladders.txt: no retired answer anywhere, 2,300 pairs', async () => {
  const { RETIRED_ANSWERS } = await import('../js/words.js');
  const retired = new Set(RETIRED_ANSWERS);
  for (const line of PAIRS) for (const w of line.split(' ')) ok(!retired.has(w), `${w} in ${line}`);
  eq(PAIRS.length, 2300);
});

test('Hot & Cold daily score: words then time, a hint costs 5 words, giving up ranks by closest below every find', () => {
  eq(E.dailyParts(E.hotDailyScore(true, 12, 0, 5000)).n, 12);
  eq(E.dailyParts(E.hotDailyScore(true, 12, 2, 5000)).n, 12 + 2 * E.DAILY_HINT_COST);
  ok(E.hotDailyScore(true, 9, 0, 900000) < E.hotDailyScore(true, 10, 0, 1000), 'fewer words beats faster');
  ok(E.hotDailyScore(true, E.HOT.maxGuesses, E.HOT.maxHints, 9e6) < E.hotDailyScore(false, 1, 0, 1, 2), 'any find beats giving up');
  ok(E.hotDailyScore(false, 50, 0, 1, 7) < E.hotDailyScore(false, 3, 0, 1, 40), 'given up: closer ranks higher');
  ok(E.hotDailyScore(false, 3, 0, 1, 40) < E.hotDailyScore(false, 0, 0, 1, null), 'no guess at all ranks last');
});

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
