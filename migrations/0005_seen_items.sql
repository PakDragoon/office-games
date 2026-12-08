-- Things a player has already had in a game, so a new room doesn't serve them again
-- (The Liar's Numbers questions: game 'the-liar:numbers', item = question id). Pruned after 120 days.
CREATE TABLE seen_items (
  player_id TEXT NOT NULL,
  game TEXT NOT NULL,
  item TEXT NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY (player_id, game, item)
);
CREATE INDEX seen_items_recent ON seen_items (player_id, game, at);
CREATE INDEX seen_items_at ON seen_items (at);

-- One vote per player per item (1 = good, -1 = bad), e.g. a 👍/👎 on a Numbers question
CREATE TABLE item_votes (
  game TEXT NOT NULL,
  item TEXT NOT NULL,
  player_id TEXT NOT NULL,
  vote INTEGER NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY (game, item, player_id)
);
CREATE INDEX item_votes_player ON item_votes (player_id);
