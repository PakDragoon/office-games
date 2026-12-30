// Leonardo's rounds, kept for a while so his marks can be compared with the players' own picks
// (scripts/judge-players.mjs). Tables: migration 0021. No names are stored.
import type { Stroke } from '../core/png';
import { randomId } from '../core/util';

export const ROUND_DAYS = 30;
export interface SavedDrawing { k: number; player: string; strokes: Stroke[]; scores: object; mark: number; comment: string }
export interface SavedRound { word: string; mood: string; judge: number; picks: Array<[own: number, pick: number]>; drawings: SavedDrawing[] }

export async function saveRound(db: D1Database, r: SavedRound, at = Date.now()): Promise<void> {
  const id = randomId();
  await db.batch([
    db.prepare('INSERT INTO cringey_rounds (id, at, word, mood, judge, picks) VALUES (?1, ?2, ?3, ?4, ?5, ?6)')
      .bind(id, at, r.word, r.mood, r.judge, JSON.stringify(r.picks)),
    ...r.drawings.map((d) => db.prepare(
      'INSERT INTO cringey_drawings (round_id, k, player_id, strokes, scores, mark, comment) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)')
      .bind(id, d.k, d.player, JSON.stringify(d.strokes), JSON.stringify(d.scores), d.mark, d.comment)),
  ]);
}

export async function pruneRounds(db: D1Database, now = Date.now()): Promise<void> {
  const cutoff = now - ROUND_DAYS * 86400000;
  await db.batch([
    db.prepare('DELETE FROM cringey_drawings WHERE round_id IN (SELECT id FROM cringey_rounds WHERE at < ?1)').bind(cutoff),
    db.prepare('DELETE FROM cringey_rounds WHERE at < ?1').bind(cutoff),
  ]);
}
