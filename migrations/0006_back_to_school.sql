-- Back to School's question bank (server/src/data/back-to-school/*.tsv, loaded by the 0007+ seed migrations that
-- scripts/build-back-to-school.mjs writes). Rooms read only the questions of one game, never the whole bank.
CREATE TABLE school_questions (
  id TEXT PRIMARY KEY,                 -- made from subject, grade, wording and right answer: rewording makes a new question
  grade INTEGER NOT NULL CHECK (grade BETWEEN 1 AND 6),
  subject TEXT NOT NULL,               -- maths, science, geography, english, history
  question TEXT NOT NULL,
  option_a TEXT NOT NULL,
  option_b TEXT NOT NULL,
  option_c TEXT NOT NULL,
  option_d TEXT NOT NULL,
  correct INTEGER NOT NULL CHECK (correct BETWEEN 0 AND 3),
  explanation TEXT,
  active INTEGER NOT NULL DEFAULT 1    -- 0 = retired (bad rating, outdated); kept so old votes still resolve
);
CREATE INDEX school_questions_pick ON school_questions (active, subject, grade, id);
