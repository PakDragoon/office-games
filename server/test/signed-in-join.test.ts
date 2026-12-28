import { env, runInDurableObject } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { GAMES } from '../src/games';
import { hostRoom, playersOf, room, TestClient } from './helpers';

// A Google ID token is 1,000 characters or more, longer than the messages many games allow
const LONG_TOKEN = `${'h'.repeat(700)}.${'p'.repeat(900)}.${'s'.repeat(342)}`;

describe('signed-in players', () => {
  it.each(Object.keys(GAMES))('%s lets someone with a full-size Google token into a room', async (game) => {
    const host = await TestClient.open(`/${game}/ws?create=1`);
    host.join('Hana', { token: LONG_TOKEN });
    expect((await host.next((m) => m.t === 'welcome', 1500)).code).toMatch(/^[A-Z]{4}$/);
    host.close();
  });

  it('still ignores oversized messages once seated', async () => {
    const { host } = await hostRoom('Hana', 'create=1', 'spoiler-stripes');
    await host.state();
    host.send({ t: 'mode', hard: true, pad: 'x'.repeat(600) });
    host.send({ t: 'mode', hard: false });
    expect((await host.state()).hard).toBe(false);
  });

  it('keeps the host the host when they sign in inside the lobby', async () => {
    const { clients: [a, b], code, ids } = await room('leonardo-da-cringey', ['Ann', 'Bob']);
    a.send({ t: 'signin', token: LONG_TOKEN });
    expect((await a.next((m) => m.t === 'signin')).ok).toBe(false);

    const stub = env.ROOMS.get(env.ROOMS.idFromName(`leonardo-da-cringey:${code}`));
    await runInDurableObject(stub, (o) => {
      // Stands in for Google saying yes
      (o as unknown as { verify: unknown }).verify = async () => ({ uid: 'ann-google', name: 'Ann', photo: '' });
    });
    a.drain();
    b.drain();
    a.send({ t: 'signin', token: LONG_TOKEN });
    expect((await a.next((m) => m.t === 'signin')).ok).toBe(true);
    const seen = await b.state();
    expect(playersOf(seen).map((p) => [p.id, p.isHost])).toEqual([[ids[0], true], [ids[1], false]]);
    expect(JSON.stringify(seen)).not.toContain('ann-google');
    const seat = await runInDurableObject(stub, (o) => (o as unknown as { game: { room: { players: { uid: string; guest: string | null }[] } } }).game.room.players[0]);
    expect([seat.uid, seat.guest]).toEqual(['ann-google', null]);
  });
});
