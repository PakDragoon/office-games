import { env, runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { playersOf, room } from './helpers';

const GAME = 'trust-nobody';
const stub = (code: string) => env.ROOMS.get(env.ROOMS.idFromName(GAME + ':' + code));
const inside = <T>(code: string, fn: (r: Inner) => T) => runInDurableObject(stub(code), (o) => fn(o as unknown as Inner));
/** Fire one of the room's timers now. */
async function fire(code: string, name: string) {
  await inside(code, (i) => { i.timers[name] = Date.now() - 1; });
  await runDurableObjectAlarm(stub(code));
}
interface Inner { timers: Record<string, number> }

describe('Trust Nobody', () => {
  it('keeps rides private, rejects stale picks and settles a crowded helicopter', async () => {
    const { clients, code } = await room(GAME, ['Ann', 'Bob', 'Cat', 'Dan']);
    const [a, b, c, d] = clients;
    a.send({ t: 'begin' });
    const start = await a.state(s => s.status === 'talk');
    expect(start.rule).toBe('normal');
    expect(start).not.toHaveProperty('deck');
    const move = { t: 'ride', game: start.game, round: 1, phase: 'pick' };
    await fire(code, 'phase');
    await a.state(s => s.status === 'pick');
    a.send({ ...move, pick: 3, round: 0 });
    a.send({ ...move, pick: 9 });
    a.send({ ...move, pick: 1 });
    const secret = await b.state(s => playersOf(s).some(p => p.locked));
    expect(playersOf(secret)[0]).not.toHaveProperty('pick');
    a.send({ ...move, pick: 2 });
    b.send({ ...move, pick: 1 });
    c.send({ ...move, pick: 2 });
    d.send({ ...move, pick: 3 });
    const result = await a.state(s => s.status === 'reveal');
    expect(playersOf(result).map(p => p.score)).toEqual([0, 0, 6, 3]);
  });
});
