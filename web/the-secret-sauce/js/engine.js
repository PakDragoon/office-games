export const SOLVE_MS = 10_000;
export const ROUND_MS = 120_000;
export const SETUP_MS = 90_000;
export const MAX_EXAMPLES = 60;
export const MAX_PLAYERS = 8;
export const MIN_PLAYERS = 2;

export function cleanText(raw, limit) {
  return typeof raw === 'string' ? raw.trim().replace(/\s+/g, ' ').slice(0, limit).trim() : '';
}

export function cleanWord(raw) {
  const word = cleanText(raw, 41).toLowerCase();
  return /^[a-z]{1,40}$/.test(word) ? word : '';
}

export function shuffled(values, random) {
  const copy = [...values];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
