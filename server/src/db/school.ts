// Back to School's question bank in D1 (table school_questions, migrations 0006+).
// A room asks for the small id list of its subjects once per game, then for the full rows of the ~100 it picked.

export interface PoolRow { id: string; subject: string; grade: number }
export interface SchoolQuestion {
  id: string;
  subject: string;
  grade: number;
  question: string;
  options: string[];
  correct: number;
  explanation: string;
}

/** Every active question id of these subjects (indexed: active, subject, grade, id). */
export async function schoolPool(db: D1Database, subjects: string[]): Promise<PoolRow[]> {
  const list = [...new Set(subjects)].slice(0, 10);
  if (!list.length) return [];
  const res = await db.prepare(`SELECT id, subject, grade FROM school_questions
                                WHERE active = 1 AND subject IN (SELECT value FROM json_each(?1))`).bind(JSON.stringify(list)).all<PoolRow>();
  return res.results;
}

/** The full rows of these questions (at most 200). */
export async function schoolQuestions(db: D1Database, ids: string[]): Promise<SchoolQuestion[]> {
  const list = [...new Set(ids)].slice(0, 200);
  if (!list.length) return [];
  const res = await db.prepare(`SELECT id, subject, grade, question, option_a, option_b, option_c, option_d, correct, explanation
                                FROM school_questions WHERE id IN (SELECT value FROM json_each(?1))`).bind(JSON.stringify(list))
    .all<{ id: string; subject: string; grade: number; question: string; option_a: string; option_b: string; option_c: string; option_d: string; correct: number; explanation: string | null }>();
  return res.results.map((r) => ({
    id: r.id, subject: r.subject, grade: r.grade, question: r.question,
    options: [r.option_a, r.option_b, r.option_c, r.option_d], correct: r.correct, explanation: r.explanation ?? '',
  }));
}
