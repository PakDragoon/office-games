// Return one unordered-by-question media pack, without sending any clip-to-picture links.
export async function brainrotPack(db: D1Database, kind: 'sounds' | 'photos'): Promise<Response> {
  const field = kind === 'sounds' ? 'clip' : 'photo';
  const row = await db.prepare(`
    SELECT json_group_object(id, data) AS payload, COUNT(*) AS n FROM (
      SELECT id, data FROM brainrot_media
      JOIN brainrot_clips ON id = ${field}
      WHERE kind = ? AND active = 1 ORDER BY id
    )
  `).bind(kind).first<{ payload: string; n: number }>();
  if (!row?.n) return new Response('No media available', { status: 503 });
  return new Response(row.payload, { headers: {
    'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=300',
  } });
}
