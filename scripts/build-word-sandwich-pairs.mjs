// Run from the repository root. Pass a local copy of Google's 20k list for an offline rebuild.
import { readFileSync, writeFileSync } from 'node:fs';
import { LENGTHS } from '../web/word-sandwich/js/engine.js';
import { BLOCKED_SET } from '../web/rotten/js/engine.js';

const source = 'https://raw.githubusercontent.com/first20hours/google-10000-english/master/20k.txt';
let raw;
if (process.argv[2]) {
  raw = readFileSync(process.argv[2], 'utf8');
} else {
  const response = await fetch(source);
  if (!response.ok) throw new Error(`Unable to download the common-word list (${response.status})`);
  raw = await response.text();
}
const dictionary = new Set(readFileSync('web/rotten/words/en.txt', 'utf8').trim().split(/\r?\n/));
const familiar = [...new Set(raw.trim().split(/\r?\n/))].filter(
  (word) => dictionary.has(word) && !BLOCKED_SET.has(word),
);

const data = {};
for (const length of LENGTHS) {
  const pairs = new Map();
  for (const word of familiar) {
    if (word.length < length) continue;
    const pair = word[0] + word.at(-1);
    const examples = pairs.get(pair) ?? [];
    if (examples.length < 3) examples.push(word);
    pairs.set(pair, examples);
  }
  data[length] = Object.fromEntries([...pairs].filter(([, words]) => words.length === 3).sort());
  console.log(`${length}+ letters: ${Object.keys(data[length]).length} pairs with at least three familiar answers`);
}
writeFileSync('server/src/data/word-sandwich-pairs.txt', JSON.stringify(data) + '\n');
