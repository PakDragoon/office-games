// Back to School: the rules, shared by the server room and the page. Pure: no DOM, no network.
//
// A game is a few subjects ("periods"). For every question each student secretly picks a grade (1–6):
// a right answer earns grade × 10 points, a wrong one (or none) loses them. Once per game a student may
// hand in a classmate's work instead (the cheat sheet) and take that classmate's result. After every
// subject but the last, the single lowest scorer sits out the next question (detention).

export const GAME = 'back-to-school';
export const MIN_PLAYERS = 1;          // 1 = practice on your own
export const MAX_PLAYERS = 8;
export const GRADES = [1, 2, 3, 4, 5, 6];
export const POINTS_PER_GRADE = 10;
export const SUBJECTS = ['maths', 'science', 'geography', 'english', 'history'];
export const SUBJECT_NAMES = { maths: 'Maths', science: 'Science', geography: 'Geography', english: 'English', history: 'History' };
export const SUBJECT_ICONS = { maths: '➗', science: '🔬', geography: '🌍', english: '📖', history: '🏛️' };

export const PERIOD_CHOICES = [3, 4, 5];
export const PER_PERIOD_CHOICES = [3, 4, 5];
export const SECONDS_CHOICES = [15, 20, 30];

export const TIMES = { bellMs: 5000, pickMs: 10000, revealMs: 8000 };

export function cleanSettings(raw = {}) {
  const pickSubjects = Array.isArray(raw.subjects) ? SUBJECTS.filter((s) => raw.subjects.includes(s)) : [];
  return {
    periods: PERIOD_CHOICES.includes(raw.periods) ? raw.periods : 3,
    perPeriod: PER_PERIOD_CHOICES.includes(raw.perPeriod) ? raw.perPeriod : 4,
    seconds: SECONDS_CHOICES.includes(raw.seconds) ? raw.seconds : 20,
    // Empty = any subjects (picked at random). Otherwise only these, in random order.
    subjects: pickSubjects.length >= 1 && pickSubjects.length < SUBJECTS.length ? pickSubjects : [],
  };
}

export const stakeOf = (grade) => grade * POINTS_PER_GRADE;
export const cleanGrade = (raw) => (GRADES.includes(raw) ? raw : null);
export const cleanChoice = (raw) => (Number.isInteger(raw) && raw >= 0 && raw <= 3 ? raw : null);

function shuffle(list, rnd) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** The subjects of one game, in play order. Repeats only if the host asked for more periods than subjects. */
export function pickSubjects(settings, rnd) {
  const from = settings.subjects.length ? settings.subjects : SUBJECTS;
  const out = [];
  while (out.length < settings.periods) out.push(...shuffle(from, rnd));
  return out.slice(0, settings.periods);
}

/**
 * Choose the questions of a game. `pool` is [{ id, subject, grade }] (every active question of these subjects),
 * `seen` is one list per person / crew of ids they had in other rooms, newest first, `used` the ids this room
 * already had. Unseen questions come first; when a subject and grade runs out, the least recently seen.
 * Returns one entry per period: { subject, slots: [{ 1: id, …, 6: id }] } (perPeriod slots).
 */
export function pickQuestions(pool, subjects, perPeriod, seen, used, rnd) {
  const recent = new Map();   // id -> how recently anybody here saw it (0 = most recent)
  for (const list of seen) list.forEach((id, i) => { if (!recent.has(id) || recent.get(id) > i) recent.set(id, i); });
  const usedSet = new Set(used);
  const byCell = new Map();
  for (const q of pool) {
    const key = `${q.subject}:${q.grade}`;
    if (!byCell.has(key)) byCell.set(key, []);
    byCell.get(key).push(q.id);
  }
  const taken = new Set();
  const cellOrder = new Map();
  const order = (subject, grade) => {
    const key = `${subject}:${grade}`;
    if (!cellOrder.has(key)) {
      const ids = byCell.get(key) || [];
      const fresh = shuffle(ids.filter((id) => !recent.has(id) && !usedSet.has(id)), rnd);
      const old = shuffle(ids.filter((id) => recent.has(id) && !usedSet.has(id)), rnd).sort((a, b) => recent.get(b) - recent.get(a));
      const again = shuffle(ids.filter((id) => usedSet.has(id)), rnd);
      cellOrder.set(key, [...fresh, ...old, ...again]);
    }
    return cellOrder.get(key);
  };
  return subjects.map((subject) => {
    const slots = [];
    for (let i = 0; i < perPeriod; i++) {
      const slot = {};
      for (const g of GRADES) {
        const id = order(subject, g).find((x) => !taken.has(x));
        if (!id) return null;
        taken.add(id);
        slot[g] = id;
      }
      slots.push(slot);
    }
    return { subject, slots };
  }).filter(Boolean);
}

/**
 * Settle one question. `entries` maps a student id to { grade, choice, copy, live }:
 * choice = the option they picked (null: none), copy = the classmate they copied (or null), live = still here
 * (connected and not Away) when time ran out. `correct` maps a student id to the right option of their question.
 * Returns id -> { grade, correct: true | false | null, delta, copied }. A student who is gone scores 0 for a
 * missing answer; one who is here and let the clock run out loses the stake. A copy takes the classmate's
 * whole result (grade and points), right or wrong.
 */
export function settle(entries, correct) {
  const own = {};
  for (const [id, e] of Object.entries(entries)) {
    if (e.copy) continue;
    if (e.choice === null || e.choice === undefined) {
      own[id] = { grade: e.grade, correct: e.live ? false : null, delta: e.live ? -stakeOf(e.grade) : 0, copied: null };
    } else {
      const right = e.choice === correct[id];
      own[id] = { grade: e.grade, correct: right, delta: right ? stakeOf(e.grade) : -stakeOf(e.grade), copied: null };
    }
  }
  const out = { ...own };
  for (const [id, e] of Object.entries(entries)) {
    if (!e.copy) continue;
    const from = own[e.copy];
    out[id] = from ? { ...from, copied: e.copy } : { grade: e.grade, correct: null, delta: 0, copied: e.copy };
  }
  return out;
}

/** The one student with the lowest score goes to detention; a tie at the bottom (or under 2 students) sends nobody. */
export function detentionFor(students) {
  if (students.length < 2) return null;
  const low = Math.min(...students.map((s) => s.score));
  const bottom = students.filter((s) => s.score === low);
  return bottom.length === 1 ? bottom[0].id : null;
}

/* ---------- Report card ---------- */

// A right answer is worth 50 % plus grade/12 (Grade 1 ≈ 58 %, Grade 6 = 100 %); a wrong one 0.
// A subject's mark is the average over the questions answered (detention isn't counted).
export const LETTERS = [[95, 'A+'], [85, 'A'], [70, 'B'], [55, 'C'], [40, 'D'], [0, 'F']];

export function questionPercent(r) {
  return r.correct ? 50 + (r.grade * 50) / 6 : 0;
}

export function letterFor(percent) {
  if (percent === null || percent === undefined) return '–';
  return LETTERS.find(([min]) => percent >= min - 1e-9)[1];
}

/** results: [{ subject, grade, correct, delta, copied }] for one student. */
export function reportCard(results, subjects) {
  const rows = [];
  for (const subject of [...new Set(subjects)]) {
    const mine = results.filter((r) => r.subject === subject && r.correct !== null);
    const pct = mine.length ? mine.reduce((n, r) => n + questionPercent(r), 0) / mine.length : null;
    rows.push({
      subject,
      letter: letterFor(pct),
      percent: pct === null ? null : Math.round(pct),
      right: mine.filter((r) => r.correct).length,
      total: mine.length,
      level: mine.length ? Math.round((mine.reduce((n, r) => n + r.grade, 0) / mine.length) * 10) / 10 : null,
      points: results.filter((r) => r.subject === subject).reduce((n, r) => n + r.delta, 0),
    });
  }
  const marked = rows.filter((r) => r.percent !== null);
  const overall = marked.length ? marked.reduce((n, r) => n + r.percent, 0) / marked.length : null;
  return { rows, overall: overall === null ? null : Math.round(overall), letter: letterFor(overall) };
}

/** One line from the teacher, from the card alone (no randomness, so every view agrees). */
export function teacherComment(card, extra = {}) {
  const marked = card.rows.filter((r) => r.percent !== null);
  if (!marked.length) return 'Absent for most of term. We missed you.';
  const best = [...marked].sort((a, b) => b.percent - a.percent || b.level - a.level)[0];
  const worst = [...marked].sort((a, b) => a.percent - b.percent || a.level - b.level)[0];
  const name = (r) => SUBJECT_NAMES[r.subject] || r.subject;
  const avgLevel = marked.reduce((n, r) => n + (r.level || 0), 0) / marked.length;
  if (marked.every((r) => r.letter === 'A+')) return 'Top of the class in everything. Please stop showing off.';
  if (card.letter === 'F') return best.percent > 0 ? `Sits near the window a lot. A glimmer of hope in ${name(best)}. See me after class.` : 'Sits near the window a lot. Let’s try again next term.';
  const parts = [];
  if (best.percent >= 85) parts.push(`A real talent for ${name(best)}.`);
  else parts.push(`Strongest in ${name(best)}.`);
  if (worst !== best && worst.percent < 55) parts.push(`${name(worst)} needs more homework.`);
  if (avgLevel >= 5) parts.push('Always reaches for the hardest questions.');
  else if (avgLevel <= 2) parts.push('Plays it safe with the easy ones.');
  if (extra.copied && extra.copiedRight === false) parts.push('Copied the wrong classmate.');
  else if (extra.copied && extra.copiedRight) parts.push('Copying worked this time. We saw that.');
  if (extra.detentions) parts.push(extra.detentions > 1 ? 'Frequent visitor to detention.' : 'Spent some time in detention.');
  return parts.join(' ');
}

/** Places by score: equal scores share a place. */
export function places(students) {
  return Object.fromEntries(students.map((s) => [s.id, 1 + students.filter((o) => o.score > s.score).length]));
}

/** The text a student shares: their letters and points, no answers. */
export function shareText(name, card, score, place, count, url) {
  const subjects = card.rows.map((r) => `${SUBJECT_ICONS[r.subject] || ''} ${SUBJECT_NAMES[r.subject] || r.subject} ${r.letter}`).join('\n');
  const where = count > 1 ? ` · ${ordinal(place)} of ${count}` : '';
  return `Back to School report card: ${name}\n${subjects}\nOverall ${card.letter} · ${String(score).replace('-', '−')} points${where}\n${url}`;
}

export function ordinal(n) {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}
