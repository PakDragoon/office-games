-- Leonardo Da Cringey: rounds he judged, kept 30 days so his marks can be checked against what the players thought.
-- No names. player_id is only there so "Delete my data" can remove a player's drawings.
CREATE TABLE cringey_rounds (
  id TEXT PRIMARY KEY,
  at INTEGER NOT NULL,
  word TEXT NOT NULL,
  mood TEXT NOT NULL,
  judge INTEGER NOT NULL,        -- JUDGE_VERSION in core/judge.ts
  picks TEXT NOT NULL            -- JSON [[the voter's own drawing or -1, the drawing that deserved to win], …]
);
CREATE INDEX cringey_rounds_at ON cringey_rounds (at);

CREATE TABLE cringey_drawings (
  round_id TEXT NOT NULL,
  k INTEGER NOT NULL,
  player_id TEXT NOT NULL,
  strokes TEXT NOT NULL,
  scores TEXT NOT NULL,          -- JSON of the judge's own numbers: likeness, parts, effort, charm, faults, bribe
  mark INTEGER NOT NULL,         -- tenths
  comment TEXT NOT NULL,
  PRIMARY KEY (round_id, k)
);
CREATE INDEX cringey_drawings_player ON cringey_drawings (player_id);
