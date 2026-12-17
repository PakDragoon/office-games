import { SELF, env, runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { beforeEach, describe, expect, it } from 'vitest';
import { playersOf, room } from './helpers';

const GAME = 'guess-that-brainrot';
const stub = (code: string) => env.ROOMS.get(env.ROOMS.idFromName(GAME + ':' + code));
const inside = <T>(code: string, fn: (r: Inner) => T) => runInDurableObject(stub(code), (o) => fn(o as unknown as Inner));
/** Fire one of the room's timers now. */
async function fire(code: string, name: string) {
  await inside(code, (i) => { i.timers[name] = Date.now() - 1; });
  await runDurableObjectAlarm(stub(code));
}
interface Inner { timers: Record<string, number> }

describe('Guess That Brainrot', () => {
  beforeEach(async () => {
    await env.DB.prepare(`INSERT OR REPLACE INTO brainrot_media(id,kind,data)
      SELECT clip, 'sounds', 'YWJj' FROM brainrot_clips
      UNION ALL SELECT photo, 'photos', 'ZGVm' FROM brainrot_clips`).run();
  });

  it('serves one active binary asset by kind and rejects unmatched IDs', async () => {
    const row = await env.DB.prepare('SELECT clip, photo FROM brainrot_clips LIMIT 1').first<{ clip: string; photo: string }>();
    const get = (path: string) => SELF.fetch('https://play.test/api/' + GAME + '/' + path);
    const audio = await get('sounds/' + row!.clip);
    expect(audio.headers.get('Content-Type')).toBe('audio/mpeg');
    expect(audio.headers.get('Cache-Control')).toContain('immutable');
    expect(await audio.text()).toBe('abc');
    expect(await (await get('photos/' + row!.photo)).text()).toBe('def');
    expect((await get('photos/' + row!.clip)).status).toBe(404);
    expect((await get('sounds/invalid')).status).toBe(404);
    await env.DB.prepare('UPDATE brainrot_clips SET active = 0 WHERE clip = ?').bind(row!.clip).run();
    expect((await get('sounds/' + row!.clip)).status).toBe(404);
  });

  it('lets the host select cats in the lobby and keeps the mode fixed during play', async () => {
    const { clients, code } = await room(GAME, ['Ann', 'Bob']);
    const [host, guest] = clients;
    host.send({ t: 'mode', catsOnly: true, hard: true });
    await guest.state(s => s.catsOnly === true && s.hard === true);
    guest.send({ t: 'mode', catsOnly: false, hard: false });
    host.send({ t: 'begin' });
    await host.state(s => s.status === 'ready');
    host.send({ t: 'mode', catsOnly: false, hard: false });
    await fire(code, 'phase');
    const s = await host.state(v => v.status === 'pick');
    expect(s.catsOnly).toBe(true);
    expect(s.hard).toBe(true);
    expect(s.choices).toEqual(expect.arrayContaining([expect.objectContaining({ focus: expect.any(String) })]));
    const catPhotos = await env.DB.prepare('SELECT photo FROM brainrot_clips WHERE cat = 1').all<{ photo: string }>();
    const photos = new Set(catPhotos.results.map(r => r.photo));
    for (const option of s.choices as { photo: string }[]) expect(photos.has(option.photo)).toBe(true);
  });
  it('keeps answers private until reveal, locks the first valid pick and times out late players', async () => {
    const { clients, code } = await room(GAME, ['Ann', 'Bob']);
    const [a, b] = clients;
    a.send({ t: 'begin' });
    const start = await a.state(s => s.status === 'ready');
    expect(start).not.toHaveProperty('choices');
    expect(start).not.toHaveProperty('deck');
    expect(start.preload).toHaveLength(3);
    await fire(code, 'phase');
    const pick = await a.state(s => s.status === 'pick');
    expect(pick.choices).toHaveLength(3);
    expect(pick).not.toHaveProperty('correct');
    expect(pick).not.toHaveProperty('label');
    const move = { t: 'pick', game: start.game, round: 1 };
    a.send({ ...move, index: 2, round: 0 });
    a.send({ ...move, index: -1 });
    a.send({ ...move, index: 1 });
    a.send({ ...move, index: 0 });
    const hidden = await b.state(s => playersOf(s).some(p => p.locked));
    expect(playersOf(hidden)[0]).toMatchObject({ score: 0, hits: 0 });
    expect(playersOf(hidden)[0]).not.toHaveProperty('pick');
    expect(playersOf(hidden)[0]).not.toHaveProperty('gain');
    await fire(code, 'phase');
    const result = await a.state(s => s.status === 'reveal');
    expect(playersOf(result).map(p => p.pick)).toEqual([1, -1]);
    expect(playersOf(result)[1].score).toBe(0);
    expect([0, 1, 2]).toContain(result.correct);
  });
});
