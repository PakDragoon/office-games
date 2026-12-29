// Decks that live in D1: Pecking Order's categories and Pin Drop's places (seeded by scripts/build-decks.mjs).
// A room reads them once per game and keeps a copy, so a data change never shifts a game in progress.

/** One Pecking Order category with everything a round needs. Items are [name, value, label shown at the reveal]. */
export interface PeckingCategory {
  id: string;
  prompt: string;
  ends: [string, string];
  dir: 'asc' | 'desc';
  cmp: string;
  note: string;
  items: [string, number, string][];
}
export interface PinPlace { name: string; lat: number; lng: number; diff: string; kind: string; fact: string }

/** Every category in a deck, id and prompt only: 'pk', 'world' or both ('mix'). */
export async function peckingPool(db: D1Database, deck: string): Promise<Array<{ id: string; prompt: string }>> {
  const decks = deck === 'mix' ? ['pk', 'world'] : [deck];
  const res = await db.prepare(`SELECT id, prompt FROM pecking_categories
                                WHERE active = 1 AND deck IN (SELECT value FROM json_each(?1))`)
    .bind(JSON.stringify(decks)).all<{ id: string; prompt: string }>();
  return res.results;
}

/** The full rows of these categories, in the order asked for. Throws if one is missing. */
export async function peckingCategories(db: D1Database, ids: string[]): Promise<PeckingCategory[]> {
  const res = await db.prepare(`SELECT id, prompt, top, bottom, dir, cmp, note, items FROM pecking_categories
                                WHERE id IN (SELECT value FROM json_each(?1))`)
    .bind(JSON.stringify(ids))
    .all<{ id: string; prompt: string; top: string; bottom: string; dir: 'asc' | 'desc'; cmp: string; note: string; items: string }>();
  const rows = new Map(res.results.map((r) => [r.id, r]));
  return ids.map((id) => {
    const r = rows.get(id);
    if (!r) throw new Error('missing category ' + id);
    return { id, prompt: r.prompt, ends: [r.top, r.bottom], dir: r.dir, cmp: r.cmp, note: r.note, items: JSON.parse(r.items) };
  });
}

/** Every place on one of Pin Drop's maps. */
export async function pinPlaces(db: D1Database, map: string): Promise<PinPlace[]> {
  const res = await db.prepare('SELECT name, lat, lng, diff, kind, fact FROM pin_places WHERE map = ?1 AND active = 1')
    .bind(map).all<PinPlace>();
  return res.results;
}
