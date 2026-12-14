export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 8;
export const TIMERS = [0, 15, 30, 60];
export const LENGTHS = [3, 4, 5, 6];
export const TARGETS = [3, 5, 7];

export function cleanSettings(raw = {}) {
  return {
    letters: raw.letters === 'duel' ? 'duel' : 'random',
    timer: TIMERS.includes(raw.timer) ? raw.timer : 15,
    minLength: LENGTHS.includes(raw.minLength) ? raw.minLength : 3,
    target: TARGETS.includes(raw.target) ? raw.target : 5,
  };
}

export function cleanLetter(raw) {
  if (typeof raw !== 'string' || !/^[a-z]$/i.test(raw)) return '';
  return raw.toLowerCase();
}

export function guessProblem(word, pair, minLength) {
  if (!/^[a-z]{1,20}$/.test(word)) return 'Enter a single word using letters A–Z.';
  if (word.length < minLength) return `Use at least ${minLength} letters.`;
  if (word[0] !== pair[0] || word.at(-1) !== pair[1]) {
    return `Start with ${pair[0].toUpperCase()} and end with ${pair[1].toUpperCase()}.`;
  }
  return '';
}
