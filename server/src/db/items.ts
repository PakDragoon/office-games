// Per-player memory of things already served (seen_items) and votes on them (item_votes).
// Used by The Liar's Numbers questions; game keys look like 'the-liar:numbers'.

// Rows are keyed by player ("u:…" / "g:…") or by crew ("c:<crew key>").

/** How many of a player's or crew's most recent items a room asks for (the whole Numbers deck). */
export const SEEN_LIMIT = 1000;
/** Older sightings are forgotten (nightly): players after 120 days, crews after a year. */
export const SEEN_DAYS = 120;
export const CREW_SEEN_DAYS = 365;

export async function seenItems(db: D1Database, game: string, players: string[]): Promise<Record<string, string[]>> {
  const out: Record<string, string[]> = {};
  const ids = [...new Set(players)].filter(Boolean).slice(0, 13);
  if (!ids.length) return out;
  const results = await db.batch(ids.map((id) =>
    db.prepare('SELECT item FROM seen_items WHERE player_id = ?1 AND game = ?2 ORDER BY at DESC LIMIT ?3').bind(id, game, SEEN_LIMIT)));
  ids.forEach((id, i) => { out[id] = (results[i].results as { item: string }[]).map((r) => r.item); });
  return out;
}

export async function markSeen(db: D1Database, game: string, players: string[], items: string[], at = Date.now()): Promise<void> {
  const ids = [...new Set(players)].filter(Boolean).slice(0, 13);
  const things = [...new Set(items)].filter(Boolean).slice(0, 10);
  if (!ids.length || !things.length) return;
  await db.batch(ids.flatMap((id) => things.map((item) =>
    db.prepare(`INSERT INTO seen_items (player_id, game, item, at) VALUES (?1, ?2, ?3, ?4)
                ON CONFLICT (player_id, game, item) DO UPDATE SET at = excluded.at`).bind(id, game, item, at))));
}

/** 1 = good, -1 = bad, 0 = take the vote back. */
export async function voteItem(db: D1Database, game: string, player: string, item: string, vote: number, at = Date.now()): Promise<void> {
  if (!player || !item) return;
  if (vote === 0) {
    await db.prepare('DELETE FROM item_votes WHERE game = ?1 AND item = ?2 AND player_id = ?3').bind(game, item, player).run();
    return;
  }
  await db.prepare(`INSERT INTO item_votes (game, item, player_id, vote, at) VALUES (?1, ?2, ?3, ?4, ?5)
                    ON CONFLICT (game, item, player_id) DO UPDATE SET vote = excluded.vote, at = excluded.at`)
    .bind(game, item, player, vote > 0 ? 1 : -1, at).run();
}

export async function pruneSeen(db: D1Database, now = Date.now()): Promise<void> {
  await db.batch([
    db.prepare("DELETE FROM seen_items WHERE at < ?1 AND player_id NOT LIKE 'c:%'").bind(now - SEEN_DAYS * 86400000),
    db.prepare("DELETE FROM seen_items WHERE at < ?1 AND player_id LIKE 'c:%'").bind(now - CREW_SEEN_DAYS * 86400000),
  ]);
}
