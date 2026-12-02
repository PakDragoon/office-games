// The browser never loads the deck. It receives starter words and, after Solve, four labels.
import { shuffled } from '../../../web/the-secret-sauce/js/engine.js';

const rules = [];
const add = (family, label, check, inside, outside) => {
  rules.push({ family, label, check, inside, outside });
};

const starts = 'apple banana candle donut egg flower grape hat ice jam kite lemon moon nut orange pizza queen rain sun tiger umbrella vase whale yogurt zebra';
for (const inside of starts.split(' ')) {
  const letter = inside[0];
  add('first', `Starts with ${letter.toUpperCase()}`, (word) => word.startsWith(letter), inside, letter === 'a' ? 'pear' : 'apple');
}

const ends = 'pasta crab music bread cake leaf frog brush taxi ski milk bell drum lion piano cup car bus cat menu snow box cherry buzz';
for (const inside of ends.split(' ')) {
  const letter = inside.at(-1);
  if (letter === 'i' && inside === 'ski') continue;
  add('last', `Ends with ${letter.toUpperCase()}`, (word) => word.endsWith(letter), inside, letter === 'e' ? 'cat' : 'cake');
}

const middle = 'cat book taco panda peach waffle tiger whale milk jacket skate olive dream onion lemon apple queen train desk boat gum oven kiwi taxi yogurt pizza';
for (const [index, inside] of middle.split(' ').entries()) {
  const letter = String.fromCharCode(97 + index);
  add('letter', `Contains the letter ${letter.toUpperCase()}`, (word) => word.includes(letter), inside, 'cat'.includes(letter) ? 'pie' : 'cat');
}

const prefixes = [
  ['un', 'unhappy'], ['re', 'rewind'], ['pre', 'preview'], ['over', 'overcook'], ['under', 'underwater'],
  ['out', 'outdoor'], ['up', 'upstairs'], ['down', 'downhill'], ['dis', 'dislike'], ['mis', 'misspell'],
  ['im', 'impossible'], ['ex', 'exit'], ['be', 'before'], ['air', 'airport'], ['sun', 'sunflower'],
  ['back', 'backpack'], ['play', 'playground'], ['book', 'bookshop'], ['snow', 'snowman'], ['sea', 'seaside'],
];
for (const [prefix, inside] of prefixes) {
  add('prefix', `Starts with “${prefix}”`, (word) => word.startsWith(prefix), inside, 'tomato');
}

const suffixes = [
  ['ing', 'jumping'], ['ed', 'baked'], ['ly', 'slowly'], ['er', 'farmer'], ['est', 'smallest'],
  ['ful', 'hopeful'], ['less', 'careless'], ['ness', 'kindness'], ['ment', 'payment'], ['able', 'washable'],
  ['tion', 'station'], ['y', 'sunny'], ['ship', 'friendship'], ['ous', 'famous'], ['ish', 'greenish'],
  ['ball', 'football'], ['man', 'snowman'], ['day', 'birthday'], ['light', 'moonlight'], ['berry', 'blueberry'],
];
for (const [suffix, inside] of suffixes) {
  if (suffix === 'y') continue; // Already in the last-letter family.
  add('suffix', `Ends with “${suffix}”`, (word) => word.endsWith(suffix), inside, 'tomato');
}

const fragments = [
  ['one', 'stone'], ['two', 'twofold'], ['three', 'threes'], ['four', 'fourth'], ['ten', 'tennis'],
  ['red', 'bored'], ['blue', 'bluebird'], ['green', 'greenhouse'], ['cat', 'scatter'], ['dog', 'hotdog'],
  ['ant', 'plant'], ['bee', 'beetle'], ['cow', 'cowboy'], ['egg', 'eggplant'], ['ice', 'rice'],
  ['pie', 'piece'], ['hat', 'what'], ['car', 'carpet'], ['ear', 'heart'], ['eye', 'eyelash'],
  ['rain', 'train'], ['star', 'restart'], ['moon', 'honeymoon'], ['fish', 'selfish'], ['tree', 'street'],
];
for (const [part, inside] of fragments) {
  add('hidden', `Contains “${part}”`, (word) => word.includes(part), inside, 'tomato');
}

const vowels = (word) => [...word].filter((letter) => 'aeiou'.includes(letter));
const lengthWords = ['ox', 'hat', 'cake', 'pizza', 'bottle', 'pumpkin', 'elephant', 'pineapple', 'watermelon'];
for (const [index, inside] of lengthWords.entries()) {
  const length = index + 2;
  add('length', `Has exactly ${length} letters`, (word) => word.length === length, inside, length === 3 ? 'cake' : 'hat');
}
for (const [index, inside] of ['sky', 'cat', 'cake', 'tomato', 'avocado', 'cauliflower'].entries()) {
  add('vowels', `Has exactly ${index} vowels (A, E, I, O, U)`, (word) => vowels(word).length === index, inside, index === 1 ? 'sky' : 'cat');
}
add('length', 'Has an even number of letters', (w) => w.length % 2 === 0, 'lime', 'plums');
add('length', 'Has an odd number of letters', (w) => w.length % 2 === 1, 'peach', 'plum');
add('length', 'Has more than six letters', (w) => w.length > 6, 'pumpkin', 'pear');
add('length', 'Has fewer than four letters', (w) => w.length < 4, 'cup', 'bottle');
add('pattern', 'Has two identical letters in a row', (w) => /(.)\1/.test(w), 'coffee', 'tea');
add('pattern', 'Starts and ends with the same letter', (w) => w.length > 1 && w[0] === w.at(-1), 'tent', 'train');
add('pattern', 'Reads the same backward and forward (at least two letters)', (w) => w.length > 1 && [...w].reverse().join('') === w, 'radar', 'radio');
add('pattern', 'Has a repeated letter anywhere', (w) => new Set(w).size < w.length, 'paper', 'desk');
add('pattern', 'Uses each letter only once', (w) => new Set(w).size === w.length, 'straw', 'berry');
add('pattern', 'Has two vowels next to each other (A, E, I, O, U)', (w) => /[aeiou]{2}/.test(w), 'boat', 'camp');
add('pattern', 'Has three consonants in a row (Y counts as a consonant)', (w) => /[^aeiou]{3}/.test(w), 'street', 'beach');
add('pattern', 'Has exactly one letter repeated twice in a row', (w) => (w.match(/([a-z])\1/g) || []).length === 1 && !/(.)\1\1/.test(w), 'apple', 'coffee');
add('vowels', 'Starts with a vowel (A, E, I, O, U)', (w) => /^[aeiou]/.test(w), 'orange', 'lemon');
add('vowels', 'Ends with a vowel (A, E, I, O, U)', (w) => /[aeiou]$/.test(w), 'banana', 'melon');
add('vowels', 'Has more vowels than consonants (Y counts as a consonant)', (w) => vowels(w).length * 2 > w.length, 'audio', 'pumpkin');
add('vowels', 'Only uses one kind of vowel (A, E, I, O, U)', (w) => new Set(vowels(w)).size === 1, 'banana', 'orange');
add('hidden', 'Contains a number word from one through ten', (w) => /one|two|three|four|five|six|seven|eight|nine|ten/.test(w), 'stone', 'chair');

const categories = [
  ['Is an English weekday', 'monday tuesday wednesday thursday friday saturday sunday', 'january'],
  ['Is an English month', 'january february march april may june july august september october november december', 'monday'],
  ['Is a whole number from zero through ten, spelled out', 'zero one two three four five six seven eight nine ten', 'eleven'],
  ['Names one of the four seasons', 'spring summer autumn fall winter', 'july'],
  ['Names a planet in our solar system', 'mercury venus earth mars jupiter saturn uranus neptune', 'pluto'],
  ['Names one of the four main compass directions', 'north east south west', 'up'],
  ['Names one of the four playing-card suits', 'hearts diamonds clubs spades', 'joker'],
  ['Names one of the seven colors of the rainbow', 'red orange yellow green blue indigo violet', 'pink'],
];
for (const [label, words, outside] of categories) {
  const members = words.split(' ');
  add('category', label, (w) => members.includes(w), members[0], outside);
}

export const DECK = rules;

export function judgeOptions(rule, random) {
  const others = shuffled(DECK.filter((entry) => entry !== rule), random);
  // Prefer distractors consistent with both starter examples. Testing fresh words then helps.
  const ranked = others.map((entry) => ({
    entry,
    distance: Number(!entry.check(rule.inside)) + Number(entry.check(rule.outside)),
  })).sort((a, b) => a.distance - b.distance);
  return shuffled([rule, ...ranked.slice(0, 3).map(({ entry }) => entry)], random);
}
