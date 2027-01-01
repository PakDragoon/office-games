// Decks that live in D1, seeded by scripts/build-decks.mjs.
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
/** A word of The Liar's. Words of one category with the same `look` number are close enough to swap. */
export interface LiarWord { category: string; word: string; look: number | null }
export interface LiarQuestion { id: string; band: string; topic: string; q: string }
/** A Secret Sauce rule; kind and value say how to check a word (`checkRule` in the game's engine). */
export interface SauceRule { id: number; family: string; label: string; kind: string; value: string; inside: string; outside: string }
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

/** The Liar's words in these categories (all of them when none is given). */
export async function liarWords(db: D1Database, categories: string[]): Promise<LiarWord[]> {
  const res = await db.prepare(`SELECT category, word, look FROM liar_words
                                WHERE active = 1 AND (?1 = '[]' OR category IN (SELECT value FROM json_each(?1)))`)
    .bind(JSON.stringify(categories)).all<LiarWord>();
  return res.results;
}

/** Every Numbers question of The Liar's. */
export async function liarQuestions(db: D1Database): Promise<LiarQuestion[]> {
  return (await db.prepare('SELECT id, band, topic, question AS q FROM liar_questions WHERE active = 1').all<LiarQuestion>()).results;
}

/** `count` random words of The Liar's, things that are easy to draw (for Alzheimer's empty boxes). */
export async function drawableWords(db: D1Database, count: number): Promise<string[]> {
  const res = await db.prepare('SELECT word FROM liar_words WHERE active = 1 ORDER BY random() LIMIT ?1').bind(count).all<{ word: string }>();
  return res.results.map((r) => r.word);
}

/** Every rule of The Secret Sauce's Bot Judge. */
export async function sauceRules(db: D1Database): Promise<SauceRule[]> {
  return (await db.prepare('SELECT id, family, label, kind, value, inside, outside FROM sauce_rules WHERE active = 1 ORDER BY id').all<SauceRule>()).results;
}

/** One of Forehead's decks as text, a card per line (`Name|alias|alias`), in the order rooms number the cards by. */
export async function foreheadCards(db: D1Database, deck: string): Promise<string> {
  const res = await db.prepare('SELECT card FROM forehead_cards WHERE deck = ?1 AND active = 1 ORDER BY position').bind(deck).all<{ card: string }>();
  return res.results.map((r) => r.card).join('\n');
}

/** Wordwich's letter pairs for a minimum word length, each with its example words. */
export async function wordwichPairs(db: D1Database, minLength: number): Promise<Record<string, string[]>> {
  const res = await db.prepare('SELECT pair, examples FROM wordwich_pairs WHERE min_length = ?1 AND active = 1')
    .bind(minLength).all<{ pair: string; examples: string }>();
  return Object.fromEntries(res.results.map((r) => [r.pair, r.examples.split(' ')]));
}

/** How many paragraphs Fast Fingers has (numbered from 0). */
export async function passageCount(db: D1Database): Promise<number> {
  return (await db.prepare('SELECT COUNT(*) AS n FROM typing_passages').first<{ n: number }>())?.n ?? 0;
}

/** One paragraph. Throws if there is none with this number. */
export async function passage(db: D1Database, id: number): Promise<string> {
  const row = await db.prepare('SELECT text FROM typing_passages WHERE id = ?1').bind(id).first<{ text: string }>();
  if (!row) throw new Error('missing passage ' + id);
  return row.text;
}

/** Every paragraph, in order (for practice, which runs in the browser). */
export async function passages(db: D1Database): Promise<string[]> {
  return (await db.prepare('SELECT text FROM typing_passages ORDER BY id').all<{ text: string }>()).results.map((r) => r.text);
}
