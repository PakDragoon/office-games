// A content hash addresses one binary asset. Never send a catalogue of answer pairs.
export async function brainrotMedia(db: D1Database, kind: 'sounds' | 'photos', id: string): Promise<Response> {
  if (!/^[a-f0-9]{16}$/.test(id)) return new Response(null, { status: 404 });
  const field = kind === 'sounds' ? 'clip' : 'photo';
  const data = await db.prepare(`
    SELECT m.data FROM brainrot_media m JOIN brainrot_clips c ON c.${field} = m.id
    WHERE m.id = ? AND m.kind = ? AND c.active = 1
  `).bind(id, kind).first<string>('data');
  if (!data) return new Response(null, { status: 404 });
  return new Response(Uint8Array.from(atob(data), c => c.charCodeAt(0)), { headers: {
    'Content-Type': kind === 'sounds' ? 'audio/mpeg' : 'image/webp',
    'Cache-Control': 'public, max-age=86400, immutable',
    'X-Content-Type-Options': 'nosniff',
  } });
}
