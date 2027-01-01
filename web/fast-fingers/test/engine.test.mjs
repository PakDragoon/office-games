// Engine tests: node test/engine.test.mjs
import { readFileSync } from 'node:fs';
import * as E from '../js/engine.js';
import { PASSAGES } from '../../../server/src/data/fast-fingers-passages.js';
import { DECKS, newestSeed } from '../../../scripts/build-decks.mjs';

/** The whole daily paragraph, as the server builds it. */
const dailyText = (seed, day) => E.dailyText(seed, PASSAGES[E.dailyPassage(seed, day)]);

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; } catch (err) { failed++; console.log(`✗ ${name}\n  ${err.message}`); }
}
function eq(a, b, msg = '') {
  const x = JSON.stringify(a), y = JSON.stringify(b);
  if (x !== y) throw new Error(`${msg} expected ${y}, got ${x}`);
}
function ok(v, msg = 'expected true') { if (!v) throw new Error(msg); }

test('settings: defaults and cleaning', () => {
  eq(E.cleanSettings(null), E.DEFAULT_SETTINGS);
  eq(E.cleanSettings({ length: 'long', caps: 'off', punct: 'off', x: 1 }), { length: 'long', caps: 'off', punct: 'off', mistakes: 'fix' });
  eq(E.cleanSettings({ mistakes: 'go' }).mistakes, 'go');
  eq(E.cleanSettings({ mistakes: 'skip' }).mistakes, 'fix');
  eq(E.DAILY_SETTINGS.mistakes, 'fix');
  eq(E.cleanSettings({ length: 'huge', caps: true, punct: 0 }), E.DEFAULT_SETTINGS);
});

test('passages: plenty, plain keys only, no repeats', () => {
  ok(PASSAGES.length >= 20, `only ${PASSAGES.length}`);
  eq(new Set(PASSAGES).size, PASSAGES.length);
  for (const p of PASSAGES) {
    const bad = p.match(/[^A-Za-z0-9 .,?!:;"'-]/);
    if (bad) throw new Error(`"${bad[0]}" in: ${p.slice(0, 40)}`);
    ok(!/ {2}/.test(p) && p === p.trim(), `spacing in: ${p.slice(0, 40)}`);
    ok(/[.?!]$/.test(p), `no ending: ${p.slice(0, 40)}`);
  }
});

test('lengths: short, medium and long are the sizes they say', () => {
  const range = { short: [20, 50], medium: [45, 85], long: [90, 135] };
  for (const [i, p] of PASSAGES.entries()) {
    for (const length of ['short', 'medium', 'long']) {
      const text = E.cut(p, length);
      const n = E.wordCount(text);
      const [lo, hi] = range[length];
      ok(n >= lo && n <= hi, `passage ${i} ${length}: ${n} words`);
      ok(p.startsWith(text), `passage ${i} ${length} isn't the start of the passage`);
      ok(/[.?!]"?$/.test(text), `passage ${i} ${length} ends mid-sentence`);
    }
    ok(E.cut(p, 'short').length < E.cut(p, 'medium').length && E.cut(p, 'medium').length < E.cut(p, 'long').length, `passage ${i} sizes don't grow`);
  }
});

test('options: capitals and punctuation can be switched off', () => {
  const raw = 'Wait, what? It is sixty-four: "check" and the 1870s.';
  eq(E.strip(raw, { caps: 'on', punct: 'on' }), raw);
  eq(E.strip(raw, { caps: 'off', punct: 'on' }), 'wait, what? it is sixty-four: "check" and the 1870s.');
  eq(E.strip(raw, { caps: 'on', punct: 'off' }), 'Wait what It is sixty four check and the 1870s');
  eq(E.strip(raw, { caps: 'off', punct: 'off' }), 'wait what it is sixty four check and the 1870s');
  for (const i of PASSAGES.keys()) {
    for (const length of ['short', 'medium', 'long']) {
      const plain = E.makeText(PASSAGES[i], { length, caps: 'off', punct: 'off' });
      ok(/^[a-z0-9]+( [a-z0-9]+)*$/.test(plain), `passage ${i} ${length} plain: ${plain.slice(0, 50)}`);
      const full = E.makeText(PASSAGES[i], { length, caps: 'on', punct: 'on' });
      eq(E.wordCount(plain) >= E.wordCount(full), true, 'word count');
      ok(/[A-Z]/.test(full) && /[.,]/.test(full));
    }
  }
});

test('passage picking avoids repeats until all are used', () => {
  const rnd = E.mulberry32(5);
  const used = new Set();
  for (let k = 0; k < PASSAGES.length; k++) {
    const i = E.pickPassage(PASSAGES.length, rnd, used);
    ok(!used.has(i), 'repeat');
    used.add(i);
  }
  const again = E.pickPassage(PASSAGES.length, rnd, used);
  ok(again >= 0 && again < PASSAGES.length);
});

test('keys: right, wrong, capitals, curly quotes', () => {
  const on = { caps: 'on' }, off = { caps: 'off' };
  ok(E.hit('a', 'a', on));
  ok(!E.hit('a', 'b', on));
  ok(!E.hit('A', 'a', on), 'capitals matter when on');
  ok(E.hit('a', 'A', off), 'caps lock is fine when off');
  ok(E.hit(' ', ' ', on));
  ok(E.hit(' ', ' ', on));
  ok(E.hit("'", '’', on) && E.hit('"', '“', on) && E.hit('-', '—', on));
  ok(!E.hit('a', '', on) && !E.hit('a', 'ab', on) && !E.hit('', 'a', on) && !E.hit(undefined, 'a', on));
});

test('speed and accuracy', () => {
  eq(E.wpm(300, 60000), 60);
  eq(E.wpm(250, 30000), 100);
  eq(E.wpm(0, 1000), 0);
  eq(E.wpm(100, 0), 0);
  eq(E.wpm(5000, 1000), E.MAX_WPM, 'capped');
  eq(E.accuracy(0, 0), 100);
  eq(E.accuracy(95, 5), 95);
  eq(E.accuracy(0, 3), 0);
});

test('made-up progress is refused, real typing is not', () => {
  ok(E.plausible(0, 0));
  ok(E.plausible(100, 10000), '120 wpm');
  ok(E.plausible(180, 10000), '216 wpm');
  ok(!E.plausible(600, 2000), 'a whole paragraph in two seconds');
  ok(!E.plausible(400, 10000));
});

test('time limits', () => {
  eq(E.limitMs('one two three'), 45000);
  eq(E.limitMs(Array(100).fill('word').join(' ')), 400000);
  eq(E.graceMs(10000), 20000);
  eq(E.graceMs(60000), 90000);
});

test('ranking: finishers by time, then the furthest along', () => {
  const rows = [
    { id: 'a', done: false, pos: 90, err: 1, ms: 0 },
    { id: 'b', done: true, pos: 100, err: 9, ms: 31000 },
    { id: 'c', done: true, pos: 100, err: 0, ms: 28000 },
    { id: 'd', done: false, pos: 95, err: 0, ms: 0 },
    { id: 'e', done: false, pos: 95, err: 4, ms: 0 },
  ];
  eq(E.rank(rows).map((r) => r.id), ['c', 'b', 'd', 'e', 'a']);
});

test('formatting', () => {
  eq(E.formatMs(12340), '12.3s');
  eq(E.formatMs(75000), '1:15');
});

test('the daily paragraph: from the seed, about 45 words of whole sentences, varied across days', () => {
  eq(dailyText('seed-one'), dailyText('seed-one'), 'same seed');
  const texts = new Set();
  for (let i = 0; i < 200; i++) {
    const t = dailyText(`k${i}`);
    texts.add(t);
    ok(E.wordCount(t) >= E.TARGET_WORDS.medium && E.wordCount(t) < 80, `about 45 words, got ${E.wordCount(t)}`);
    ok(/[.?!]"?$/.test(t), 'ends on a whole sentence');
    ok(/^[\x20-\x7e]+$/.test(t), 'plain keyboard characters');
  }
  ok(texts.size > 60, `only ${texts.size} different daily paragraphs in 200 days`);
  eq(E.dayNumber(E.DAILY_ONE), 1);
  eq(E.dayNumber('2026-11-25'), 8);
});

test('every passage works with every length, capitals and punctuation setting', () => {
  ok(PASSAGES.length >= 100, `only ${PASSAGES.length}`);
  for (const [i, p] of PASSAGES.entries()) {
    // Plain keys only: no curly quotes, long dashes, tabs, accents or other odd characters
    ok(/^[A-Za-z0-9 .,?!:;"'-]+$/.test(p), `passage ${i} has an odd character`);
    ok(!/\.\d|\b(Mr|Mrs|Dr|St|etc|e\.g|i\.e)\./.test(p), `passage ${i} has a full stop that would cut a sentence short`);
    const total = E.wordCount(p);
    ok(total >= 90 && total <= 135, `passage ${i}: ${total} words`);
    for (const length of ['short', 'medium', 'long']) {
      for (const caps of ['on', 'off']) {
        for (const punct of ['on', 'off']) {
          const st = { length, caps, punct, mistakes: 'fix' };
          const t = E.makeText(PASSAGES[i], st);
          const n = E.wordCount(t);
          ok(n >= E.TARGET_WORDS[length], `passage ${i} ${length}/${caps}/${punct}: ${n} words`);
          ok(t === t.trim() && !/ {2}/.test(t), `passage ${i} ${length}/${caps}/${punct}: spacing`);
          if (punct === 'off') ok(/^[A-Za-z0-9]+( [A-Za-z0-9]+)*$/.test(t), `passage ${i} ${length}/${caps}/punct off: ${t.slice(0, 40)}`);
          if (caps === 'off') ok(t === t.toLowerCase(), `passage ${i} ${length}/caps off has capitals`);
          ok(E.limitMs(t) >= 45000, 'time limit');
        }
      }
    }
  }
});

test('the daily: adding passages never changes an earlier day, new ones join from a later date', () => {
  // Paragraphs the daily gave before more passages were added (hash of the text, Dec 3 2026)
  const before = { 'seed-one': 1897599525, k1: 2616570450, k2: 1803410117, abc123: 2244752101, 'daily-key-xyz': 1293155992 };
  for (const day of [E.DAILY_ONE, '2026-12-03', '2026-12-09']) {
    for (const [seed, hash] of Object.entries(before)) eq(E.hashString(dailyText(seed, day)), hash, `${seed} on ${day}`);
  }
  // The same for the days between Dec 10 and Jan 4, before the 60 paragraphs of Dec 30
  const second = { 'seed-one': 2794836643, k1: 2215465780, k2: 1187374819, abc123: 3648521752, 'daily-key-xyz': 853761059 };
  for (const day of ['2026-12-10', '2026-12-30', '2027-01-04']) {
    for (const [seed, hash] of Object.entries(second)) eq(E.hashString(dailyText(seed, day)), hash, `${seed} on ${day}`);
  }
  // The pool table: dates go forward, pools only grow, and the last one covers every passage
  for (let k = 1; k < E.DAILY_POOLS.length; k++) {
    ok(E.DAILY_POOLS[k][0] > E.DAILY_POOLS[k - 1][0] && E.DAILY_POOLS[k][1] > E.DAILY_POOLS[k - 1][1], 'pools in order');
  }
  eq(E.DAILY_POOLS.at(-1)[1], PASSAGES.length, 'add a DAILY_POOLS row (with a future date) when adding passages');
  eq(E.dailyPool('2026-11-01'), 24);
  eq(E.dailyPool(E.DAILY_POOLS.at(-1)[0]), PASSAGES.length);
  // From the new date, the new passages are reachable
  const day = E.DAILY_POOLS.at(-1)[0];
  const old = new Set(PASSAGES.slice(0, 24).flatMap(E.sentences));
  let fresh = 0;
  for (let i = 0; i < 200; i++) if (!E.sentences(dailyText(`k${i}`, day)).every((s) => old.has(s))) fresh++;
  ok(fresh > 100, `only ${fresh} of 200 days used a new passage`);
});

test('the daily score: finishes by speed, an unfinished run under every finish', () => {
  eq(E.dailyScore(250, 250, 60000, true), 50);
  ok(E.dailyScore(200, 250, 90000, false) < 1);
  // The slowest finish the time limit allows (15 wpm) still beats any unfinished run
  ok(E.dailyScore(249, 250, 90000, false) < E.dailyScore(250, 250, 200000, true));
});

test('keep going past mistakes: words, judging and what counts', () => {
  const st = { caps: 'on', mistakes: 'go' };
  const text = 'The cat sat.';
  eq(E.wordsOf(text), [{ start: 0, word: 'The' }, { start: 4, word: 'cat' }, { start: 8, word: 'sat.' }]);
  eq(E.judgeWord('cat', 'cat', st), { right: 3, exact: true });
  eq(E.judgeWord('cat', 'cut', st), { right: 2, exact: false });
  eq(E.judgeWord('cat', 'ca', st), { right: 2, exact: false });
  eq(E.judgeWord('cat', 'cats', st), { right: 3, exact: false });
  eq(E.judgeWord('The', 'the', st).exact, false);
  eq(E.judgeWord('The', 'the', { caps: 'off' }).exact, true);
  // Right words count their letters and the space after; a wrong word counts only its right letters
  eq(E.goodChars(text, ['The', 'cut'], 'sa', st), 4 + 2 + 2);
  // The last word has no space after it
  eq(E.goodChars(text, ['The', 'cat', 'sat.'], '', st), 4 + 4 + 4);
  eq(E.countedChars({ pos: 12, good: 7 }, st), 7);
  eq(E.countedChars({ pos: 12, good: 7 }, { mistakes: 'fix' }), 12);
  eq(E.countedChars({ pos: 5 }, st), 5);   // an old page that sends no `good`
});

test('keep going: ranking by speed, and a mashed finish does not start the clock', () => {
  const st = { mistakes: 'go' };
  const rows = [
    { id: 'masher', done: true, ms: 5000, wpm: 2, good: 10, pos: 300, err: 200 },
    { id: 'typist', done: true, ms: 60000, wpm: 55, good: 280, pos: 300, err: 6 },
    { id: 'slow', done: false, ms: 90000, wpm: 30, good: 150, pos: 160, err: 3 },
  ];
  eq(E.rank(rows, st).map((r) => r.id), ['typist', 'masher', 'slow']);
  eq(E.rank(rows, { mistakes: 'fix' })[0].id, 'masher');   // fixing: first to finish wins, as before
  ok(!E.finishCounts({ good: 10 }, 300, st), 'a mashed finish');
  ok(E.finishCounts({ good: 200 }, 300, st), 'a real finish');
  ok(E.finishCounts({}, 300, { mistakes: 'fix' }), 'fixing: every finish counts');
});

test('the D1 seed matches the source (run node scripts/build-decks.mjs after an edit)', () => {
  ok(readFileSync(newestSeed('fast_fingers'), 'utf8') === DECKS.fast_fingers(), 'the newest fast_fingers migration is out of date');
});

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);

