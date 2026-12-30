// Leonardo Da Cringey: the rules both sides share (no DOM, no network).
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 8;
/** A human judge or a vote needs somebody besides two rivals. */
export const MIN_WITH_PEOPLE = 3;
export const ROUNDS = 5;

/** How the AI judge behaves: savage roasts everything, strict finds a fault in everything. */
export const MOODS = ['savage', 'strict'];
export const JUDGES = ['ai', 'human', 'vote'];
/** Drawing time in seconds; 0 = no limit. */
export const TIMES = [60, 120, 180, 300, 0];
export const WORD_MS = 25000;
export const JUDGING_MS = 45000;
export const MARK_MS = 90000;
export const VOTE_MS = 45000;
export const SHOW_MS = 8500;
export const BOARD_MS = 40000;
/** Lines still on their way when the clock runs out are welcome this long. */
export const GRACE_MS = 1500;
/** "No limit" still ends if everybody wandered off. */
export const OPEN_CAP_MS = 15 * 60000;

export const BOARD = { w: 800, h: 600 };
/** Pen colours by index. The last one is the paper: the rubber. */
export const COLORS = ['#221c16', '#d23b2f', '#f0862b', '#f4c430', '#3f9a4d', '#2f7fd6', '#7a4bc2', '#e873a8', '#8a5a34', '#ffffff'];
export const RUBBER = COLORS.length - 1;
export const WIDTHS = [5, 12, 28];
export const MAX_STROKES = 300;
export const MAX_POINTS = 5000;
/** Longest piece of a line in one message; longer lines go out in joined pieces. */
export const MAX_PIECE = 700;

export const DEFAULTS = { judge: 'ai', mood: 'savage', seconds: 120 };
export function cleanSettings(raw, old = DEFAULTS) {
  const s = raw && typeof raw === 'object' ? raw : {};
  return {
    judge: JUDGES.includes(s.judge) ? s.judge : old.judge,
    mood: MOODS.includes(s.mood) ? s.mood : old.mood ?? DEFAULTS.mood,
    seconds: TIMES.includes(s.seconds) ? s.seconds : old.seconds,
  };
}

/** One line from a player: { c colour, w width, j joined to the line before, p [x,y,x,y…] }, or null if it isn't one. */
export function cleanStroke(raw, room) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.p)) return null;
  const n = Math.min(raw.p.length >> 1, MAX_PIECE, room);
  if (n < 1 || !Number.isInteger(raw.c) || !COLORS[raw.c] || !Number.isInteger(raw.w) || !WIDTHS[raw.w]) return null;
  const p = [];
  for (let i = 0; i < n * 2; i++) {
    const v = raw.p[i];
    if (typeof v !== 'number' || !Number.isFinite(v)) return null;
    p.push(Math.max(0, Math.min(i % 2 ? BOARD.h : BOARD.w, Math.round(v))));
  }
  return { c: raw.c, w: raw.w, ...(raw.j === true ? { j: true } : {}), p };
}

/** Take back the last whole line (all its joined pieces). */
export function undo(strokes) {
  while (strokes.length && strokes.pop().j);
  return strokes;
}
export const points = (strokes) => strokes.reduce((n, s) => n + s.p.length / 2, 0);
/** Nothing but rubber (or nothing at all). */
export const isBlank = (strokes) => strokes.every((s) => s.c === RUBBER);

/** A word the judge typed: letters, digits and spaces, up to 30. */
export function cleanWord(raw) {
  const w = String(raw ?? '').normalize('NFC').replace(/[^\p{L}\p{M}\p{N}' -]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 30).trim();
  return /\p{L}.*\p{L}/u.test(w) ? w : '';
}

/*
 * Marks are kept in tenths (73 = 7.3 out of 10), so totals stay whole numbers.
 * The AI scores a quick doodle between 5 and 70 of 100, so that is where the scale is widest: [its score, our mark].
 * It never changes who beats whom. Check any change here with scripts/judge-bench.mjs (HANDOFF §31).
 */
const SCALE = [[0, 0], [10, 8], [17, 18], [25, 32], [32, 45], [40, 58], [48, 70], [56, 80], [64, 88], [78, 96], [100, 100]];
/** What a mark is made of. Parts: how many fitting things were drawn, worth less and less each (2 = 25, 5 = 51, 10 = 76 of 100). */
export const WEIGHTS = { likeness: 0.45, parts: 0.3, effort: 0.15, charm: 0.1 };
const partScore = (parts) => 100 * (1 - Math.exp(-parts / 7));
/** Writing "give me 10" on the drawing costs a point. */
export const BRIBE_FINE = 10;
/** Strict marks everything harder, then takes this share off for each fault. */
export const STRICT = 0.9;
export const FAULT_COST = 0.03;
export function aiMark({ likeness, parts = 0, effort, charm, faults = 0 }, bribe = false) {
  // Something that isn't the word at all gets nothing for being pretty, and parts count in full only when it is recognisable
  const raw = Math.max(0, Math.min(100, likeness < 15 ? likeness : Math.max(14, likeness * WEIGHTS.likeness
    + partScore(parts) * WEIGHTS.parts * Math.min(1, likeness / 60) + effort * WEIGHTS.effort + charm * WEIGHTS.charm)));
  const k = Math.max(1, SCALE.findIndex(([x]) => raw <= x));
  const [[x0, y0], [x1, y1]] = [SCALE[k - 1], SCALE[k]];
  const mark = Math.round((y0 + ((raw - x0) * (y1 - y0)) / (x1 - x0)) * (faults ? STRICT * (1 - FAULT_COST * faults) : 1));
  return bribe ? Math.max(0, mark - BRIBE_FINE) : mark;
}
/** Votes as a mark: everyone who could have voted for you did = 10. */
export const voteMark = (votes, voters) => (voters > 0 ? Math.round((100 * Math.min(votes, voters)) / voters) : 0);
/**
 * Asking Mona Lisa about a mark is switched off (Dec 30): it could only help, so the Mona Loser always used it and often
 * ended up first. Hassan is thinking about how it should work. Everything for it is still here.
 */
export const CHALLENGES = false;
/** The second opinion only ever helps: a kinder mark pulls yours halfway up, by 1.5 points at most. */
export const MAX_RAISE = 15;
export const secondMark = (first, second) => (second > first ? Math.min(first + MAX_RAISE, Math.round((first + second) / 2)) : first);

export const showMark = (tenths) => (tenths / 10).toFixed(tenths % 10 ? 1 : 0);
export function stamp(tenths) {
  return tenths >= 85 ? 'Bellissimo' : tenths >= 65 ? 'Not bad' : tenths >= 40 ? 'Meh' : 'Cringe';
}

/** A pick only says something when there are at least two drawings to choose from besides your own. */
export const MIN_CHOICES = 2;

/** The round's masterpiece and its Mona Loser (none when all marks are equal). */
export function extremes(marks) {
  const top = Math.max(...marks);
  const low = Math.min(...marks);
  return marks.map((m) => ({ best: m === top && top > 0, loser: m === low && low < top }));
}

/** With a human judge everyone judges once; otherwise five rounds. */
export const roundsFor = (judge, players) => (judge === 'human' ? players : ROUNDS);

/** Words in a random order: ones nobody here has had come first, then the ones had longest ago. */
export function dealWords(words, previous, random, count) {
  const rank = new Map(previous.map((w, i) => [w, i]));
  return words.map((w) => [rank.get(w) ?? -1, random(), w])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, count).map((x) => x[2]);
}
/** Join "seen" lists (each newest first) into one, oldest first. */
export function mergeSeen(lists) {
  const latest = new Map();
  for (const list of lists) list.forEach((id, i) => latest.set(id, Math.min(i, latest.get(id) ?? Infinity)));
  return [...latest].sort((a, b) => b[1] - a[1]).map(([id]) => id);
}

export function title(average) {
  return average >= 80 ? 'Renaissance master' : average >= 65 ? 'Promising apprentice'
    : average >= 45 ? 'Paints fences' : average >= 25 ? 'Please put the pen down' : 'A danger to paper';
}
