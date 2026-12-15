import { env, runDurableObjectAlarm, runInDurableObject, SELF } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { playersOf, TestClient, type Msg } from './helpers';

// Back to School: questions come from D1 (seeded by migrations 0007+), the right option never reaches a browser
// before the reveal, the cheat sheet copies a classmate's whole result, detention benches the lowest scorer,
// questions are remembered per player in seen_items and can be rated.
const BASE = 'https://play.test';
const GAME = 'back-to-school';
const stub = (code: string) => env.ROOMS.get(env.ROOMS.idFromName(`${GAME}:${code}`));
type AnyRoom = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const inside = <T>(code: string, fn: (i: AnyRoom, room: AnyRoom) => T): Promise<T> =>
  runInDurableObject(stub(code), (i) => fn(i as AnyRoom, (i as AnyRoom).game.room));
const rows = async (sql: string, ...args: unknown[]) => (await env.DB.prepare(sql).bind(...args).all<Record<string, unknown>>()).results;
const is = (status: string, qKey?: string) => (s: Msg) => s.status === status && (qKey === undefined || s.qKey === qKey);
const bell = (period: number) => (s: Msg) => s.status === 'bell' && s.period === period;
const key = (n: number, per = 3) => `${Math.floor(n / per)}.${n % per}`;

async function newGuest() {
  const res = await SELF.fetch(`${BASE}/api/guest`, { method: 'POST' });
  const { token } = (await res.json()) as { token: string };
  return { token, key: `g:${token.slice(0, token.lastIndexOf('.'))}` };
}
/** Real people send a few messages a question; a test sends dozens a second. Pace them under the room's rate limit. */
function pace(c: TestClient): TestClient {
  const raw = c.send.bind(c);
  let chain = Promise.resolve();
  c.send = (m) => { chain = chain.then(() => { raw(m); return new Promise((r) => setTimeout(r, 100)); }); };
  return c;
}
async function seat(name: string, query: string, token?: string) {
  const c = pace(await TestClient.open(`/${GAME}/ws?${query}`));
  c.join(name, token ? { guest: token } : {});
  const w = await c.next((m) => m.t === 'welcome');
  return { c, id: w.id as string, code: w.code as string };
}
async function school(names: string[], tokens: string[] = []) {
  const host = await seat(names[0], 'create=1', tokens[0]);
  const others = [];
  for (const [i, n] of names.slice(1).entries()) others.push(await seat(n, `code=${host.code}`, tokens[i + 1]));
  const clients = [host.c, ...others.map((o) => o.c)];
  await host.c.state((s) => playersOf(s).length === names.length);
  return { code: host.code, clients, ids: [host.id, ...others.map((o) => o.id)] };
}
async function fire(code: string, timer: string) {
  await inside(code, (i) => {
    expect(i.timers[timer]).toBeGreaterThan(0);
    i.timers[timer] = Date.now() - 1;
  });
  await runDurableObjectAlarm(stub(code));
}
const act = (c: TestClient, s: Msg, msg: Msg) => c.send({ game: s.game, q: s.qKey, ...msg });
/** The right option of the question this player has now (read from inside the room: the browser never gets it). */
const rightFor = (code: string, id: string) => inside(code, (_i, r) => {
  const p = r.players.find((x: AnyRoom) => x.id === id);
  return r.deck[r.plan[r.period].slots[r.q][p.grade]].correct as number;
});
async function start(code: string, host: TestClient, settings: Msg = {}) {
  host.send({ t: 'settings', periods: 3, perPeriod: 3, seconds: 20, ...settings });
  await host.state((s) => is('lobby')(s) && (s.settings as Msg).perPeriod === (settings.perPeriod ?? 3));
  host.send({ t: 'begin' });
  await host.state(is('bell'));
  await fire(code, 'bell');
}

describe('Back to School', { timeout: 30000 }, () => {
  it('deals a game from D1, hides answers until the reveal, scores grades and writes report cards', async () => {
    const { code, clients: [ann, bob], ids } = await school(['Ann', 'Bob']);
    await start(code, ann);
    const deck = await inside(code, (_i, r) => ({ plan: r.plan, size: Object.keys(r.deck).length }));
    expect(deck.plan).toHaveLength(3);
    expect(new Set(deck.plan.map((p: AnyRoom) => p.subject)).size).toBe(3);
    expect(deck.size).toBe(3 * 3 * 6);

    let annScore = 0;
    let bobScore = 0;
    for (let n = 0; n < 9; n++) {
      const pick = await ann.state(is('pick', key(n)));
      const g1 = (n % 6) + 1;
      const g2 = 6 - (n % 6);
      act(ann, pick, { t: 'grade', grade: g1 });
      act(bob, pick, { t: 'grade', grade: g2 });
      act(bob, pick, { t: 'grade', grade: 1 });   // a second pick is ignored
      const answer = await ann.state(is('answer', key(n)));
      const bobView = await bob.state(is('answer', key(n)));
      // Each student gets their own grade's question; no right option, no classmate's question
      expect((answer.me as Msg).question).toMatchObject({ grade: g1 });
      expect(((answer.me as Msg).question as Msg).options).toHaveLength(4);
      for (const v of [answer, bobView]) {
        expect(JSON.stringify(v)).not.toMatch(/"correct"|explanation/);
        expect(v.reveal).toBeNull();
      }
      if (g1 !== g2) expect(JSON.stringify(answer)).not.toContain(JSON.stringify(((bobView.me as Msg).question as Msg).options));
      expect(playersOf(answer).map((p) => p.grade)).toEqual([g1, g2]);
      const right = await rightFor(code, ids[0]);
      const wrong = ((await rightFor(code, ids[1])) + 1) % 4;
      act(ann, answer, { t: 'answer', choice: right });
      act(bob, answer, { t: 'answer', choice: wrong });
      annScore += g1 * 10;
      bobScore -= g2 * 10;
      const reveal = await bob.state((x) => is('reveal', key(n))(x) && playersOf(x)[0].score === annScore);
      expect((reveal.reveal as Msg).outcome).toMatchObject({ [ids[0]]: { correct: true, delta: g1 * 10 }, [ids[1]]: { correct: false, delta: -g2 * 10 } });
      expect(((reveal.reveal as Msg).question as Msg).correct).toBe((wrong + 3) % 4);
      expect(playersOf(reveal).map((p) => p.score)).toEqual([annScore, bobScore]);
      if (n === 8) break;
      if (n % 3 === 2) {
        await fire(code, 'reveal');
        const atBell = await ann.state(bell(Math.floor(n / 3) + 1));
        expect(atBell.nextDetention).toBe(ids[1]);   // Bob is the single lowest scorer
        await fire(code, 'bell');
        // Bob sits out the first question of the next subject; Ann plays it alone
        const p2 = await ann.state(is('pick', key(n + 1)));
        expect(p2.detention).toBe(ids[1]);
        act(ann, p2, { t: 'grade', grade: 1 });
        const a2 = await ann.state(is('answer', key(n + 1)));
        act(ann, a2, { t: 'answer', choice: await rightFor(code, ids[0]) });
        annScore += 10;
        await ann.state(is('reveal', key(n + 1)));
        ann.send({ t: 'next' });
        n++;
      } else {
        ann.send({ t: 'next' });   // the host may move on early
      }
    }
    await fire(code, 'reveal');
    const report = await bob.state(is('report'));
    const cards = report.report as Msg[];
    expect(cards.map((c) => c.id)).toEqual([ids[0], ids[1]]);
    expect(cards[0]).toMatchObject({ score: annScore, place: 1 });
    expect((cards[0].card as Msg).rows).toHaveLength(3);
    expect((cards[1].card as Msg).letter).toBe('F');
    const matches = await rows("SELECT winner FROM matches WHERE game = ? AND room = ? ORDER BY rowid DESC LIMIT 1", GAME, code);
    expect(matches[0]?.winner ?? null).toBe('Ann');
  });

  it('sends the single lowest scorer to detention for the next question', async () => {
    const { code, clients, ids } = await school(['Ann', 'Bob', 'Cai']);
    const [ann, bob, cai] = clients;
    await start(code, ann, { perPeriod: 3 });
    for (let n = 0; n < 3; n++) {
      const pick = await ann.state(is('pick', key(n)));
      for (const c of clients) act(c, pick, { t: 'grade', grade: 2 });
      const answer = await ann.state(is('answer', key(n)));
      const rightA = await rightFor(code, ids[0]);
      const rightB = await rightFor(code, ids[1]);
      const rightC = await rightFor(code, ids[2]);
      act(ann, answer, { t: 'answer', choice: rightA });
      act(bob, answer, { t: 'answer', choice: rightB });
      act(cai, answer, { t: 'answer', choice: (rightC + 1) % 4 });
      await ann.state(is('reveal', key(n)));
      if (n < 2) ann.send({ t: 'next' });
    }
    await fire(code, 'reveal');
    expect(await cai.state(bell(1))).toMatchObject({ nextDetention: ids[2] });
    await fire(code, 'bell');
    const pick = await cai.state(is('pick', '1.0'));
    expect(pick).toMatchObject({ detention: ids[2], me: { student: false } });
    act(cai, pick, { t: 'grade', grade: 6 });   // ignored: in detention
    act(ann, pick, { t: 'grade', grade: 1 });
    act(bob, pick, { t: 'grade', grade: 1 });
    const answer = await cai.state(is('answer', '1.0'));   // didn't wait for Cai
    expect((answer.me as Msg).question).toBeNull();
    act(ann, answer, { t: 'answer', choice: 0 });
    act(bob, answer, { t: 'answer', choice: 0 });
    const reveal = await cai.state(is('reveal', '1.0'));
    expect((reveal.reveal as Msg).outcome).not.toHaveProperty(ids[2]);
    expect(playersOf(reveal)[2].score).toBe(-60);
    ann.send({ t: 'next' });
    const back = await cai.state(is('pick', '1.1'));
    expect(back).toMatchObject({ detention: null, me: { student: true } });
  });

  it('the cheat sheet copies a classmate’s grade and result, once a game, with no chains', async () => {
    const { code, clients: [ann, bob, cai], ids } = await school(['Ann', 'Bob', 'Cai']);
    await start(code, ann);
    let pick = await ann.state(is('pick'));
    act(ann, pick, { t: 'grade', grade: 6 });
    act(bob, pick, { t: 'grade', grade: 1 });
    act(cai, pick, { t: 'grade', grade: 2 });
    let answer = await bob.state(is('answer'));
    act(bob, answer, { t: 'copy', id: ids[0] });
    await bob.state((s) => is('answer')(s) && (s.me as Msg).copy === ids[0]);
    act(ann, answer, { t: 'copy', id: ids[2] });   // someone is copying Ann: refused
    expect(await ann.next((m) => m.t === 'toast')).toMatchObject({ text: expect.stringMatching(/copying you/) });
    act(cai, answer, { t: 'copy', id: ids[1] });   // Bob is copying: refused
    expect(await cai.next((m) => m.t === 'toast')).toBeTruthy();
    act(bob, answer, { t: 'answer', choice: 0 });  // already handed in a copy: ignored
    act(ann, answer, { t: 'answer', choice: await rightFor(code, ids[0]) });
    act(cai, answer, { t: 'answer', choice: ((await rightFor(code, ids[2])) + 1) % 4 });
    const reveal = await bob.state(is('reveal'));
    expect((reveal.reveal as Msg).outcome).toMatchObject({ [ids[1]]: { grade: 6, correct: true, delta: 60, copied: ids[0] } });
    // Bob sees Ann's question with the answer, and which option Ann chose
    expect((reveal.reveal as Msg).question).toMatchObject({ grade: 6, from: ids[0], theirChoice: await rightFor(code, ids[0]) });
    expect(playersOf(reveal).map((p) => p.score)).toEqual([60, 60, -20]);
    ann.send({ t: 'next' });
    pick = await bob.state(is('pick', '0.1'));
    for (const c of [ann, bob, cai]) act(c, pick, { t: 'grade', grade: 3 });
    answer = await bob.state(is('answer', '0.1'));
    act(bob, answer, { t: 'copy', id: ids[0] });   // used up
    act(bob, answer, { t: 'answer', choice: 2 });   // still free to answer for himself
    await bob.state((s) => is('answer', '0.1')(s) && (s.me as Msg).choice === 2);
    expect(await inside(code, (_i, r) => r.players[1].copy)).toBeNull();
  });

  it('time runs out: an unpicked grade is the last one (3 to begin with), a silent student loses the stake', async () => {
    const { code, clients: [ann, bob], ids } = await school(['Ann', 'Bob']);
    await start(code, ann);
    const pick = await ann.state(is('pick'));
    act(ann, pick, { t: 'grade', grade: 5 });
    await bob.state((s) => is('pick')(s) && playersOf(s)[0].picked === true);
    await fire(code, 'pick');
    const answer = await bob.state(is('answer'));
    expect(playersOf(answer).map((p) => p.grade)).toEqual([5, 3]);
    act(ann, answer, { t: 'answer', choice: await rightFor(code, ids[0]) });
    await bob.state((s) => is('answer')(s) && playersOf(s)[0].done === true);
    await fire(code, 'answer');
    const reveal = await bob.state(is('reveal'));
    expect((reveal.reveal as Msg).outcome).toMatchObject({ [ids[1]]: { grade: 3, correct: false, delta: -30 } });
  });

  it('practice on your own: one student, no detention, nothing on the win column', async () => {
    const g = await newGuest();
    const { code, clients: [solo] } = await school(['Sol'], [g.token]);
    await start(code, solo, { perPeriod: 3, subjects: ['maths', 'history'] });
    for (let n = 0; n < 9; n++) {
      const pick = await solo.state(is('pick', key(n)));
      expect(pick.detention).toBeNull();
      act(solo, pick, { t: 'grade', grade: 4 });
      const answer = await solo.state(is('answer', key(n)));
      act(solo, answer, { t: 'answer', choice: 0 });
      await solo.state(is('reveal', key(n)));
      if (n === 8) break;
      if (n % 3 === 2) {
        await fire(code, 'reveal');
        expect(await solo.state(bell(Math.floor(n / 3) + 1))).toMatchObject({ nextDetention: null });
        await fire(code, 'bell');
      } else solo.send({ t: 'next' });
    }
    const subjects = await inside(code, (_i, r) => r.plan.map((p: AnyRoom) => p.subject));
    expect(subjects.every((s: string) => s === 'maths' || s === 'history')).toBe(true);
    await fire(code, 'reveal');
    const report = await solo.state(is('report'));
    expect((report.report as Msg[])[0]).toMatchObject({ place: 1 });
    const stats = async () => Object.fromEntries((await rows('SELECT stat, value FROM player_stats WHERE player_id = ? AND game = ?', g.key, GAME)).map((r) => [r.stat, r.value]));
    for (let i = 0; i < 50 && !(await stats()).solo; i++) await new Promise((r) => setTimeout(r, 20));
    const mine = await stats();
    expect(mine).toMatchObject({ games: 1, solo: 1, answered: 9 });
    expect(mine.wins ?? 0).toBe(0);
  });

  it('remembers questions per player in seen_items, prefers new ones next game, and takes 👍/👎', async () => {
    const a = await newGuest();
    const b = await newGuest();
    const { code, clients: [ann, bob], ids } = await school(['Ann', 'Bob'], [a.token, b.token]);
    await start(code, ann, { subjects: ['science'], periods: 3, perPeriod: 3 });
    const pick = await ann.state(is('pick'));
    act(ann, pick, { t: 'grade', grade: 2 });
    act(bob, pick, { t: 'grade', grade: 2 });
    const answer = await ann.state(is('answer'));
    const qid = await inside(code, (_i, r) => r.plan[0].slots[0][2] as string);
    act(ann, answer, { t: 'answer', choice: 1 });
    act(bob, answer, { t: 'copy', id: ids[0] });
    const reveal = await ann.state(is('reveal'));
    act(ann, reveal, { t: 'rate', vote: -1 });
    expect(await ann.next((m) => m.t === 'rated')).toMatchObject({ vote: -1 });
        for (let i = 0; i < 50 && !(await rows('SELECT 1 FROM item_votes WHERE game = ? AND player_id = ?', GAME, a.key)).length; i++) await new Promise((r) => setTimeout(r, 20));
    expect(await rows('SELECT item, vote FROM item_votes WHERE game = ? AND player_id = ?', GAME, a.key)).toEqual([{ item: qid, vote: -1 }]);
    // Seen rows are written at the next bell (or at the end)
    await inside(code, (_i, r) => { r.q = r.settings.perPeriod - 1; });
    ann.send({ t: 'next' });
    await ann.state(bell(1));
    let seen: Record<string, unknown>[] = [];
    for (let i = 0; i < 50 && !(seen = await rows('SELECT item FROM seen_items WHERE game = ? AND player_id = ?', GAME, a.key)).length; i++) await new Promise((r) => setTimeout(r, 20));
    expect(seen.map((r) => r.item)).toEqual([qid]);
    // A new room for Ann never deals her that question again while unseen ones are left
    const again = await school(['Ann'], [a.token]);
    await start(again.code, again.clients[0], { subjects: ['science'], periods: 3, perPeriod: 5 });
    const ids2 = await inside(again.code, (_i, r) => r.plan.flatMap((p: AnyRoom) => p.slots.flatMap((s: AnyRoom) => Object.values(s))) as string[]);
    expect(ids2).not.toContain(qid);
  });

  it('only the host changes settings or starts; settings are cleaned', async () => {
    const { clients: [ann, bob] } = await school(['Ann', 'Bob']);
    bob.send({ t: 'settings', periods: 5 });
    bob.send({ t: 'begin' });
    ann.send({ t: 'settings', periods: 4, perPeriod: 99, seconds: 15, subjects: ['english', 'nope'] });
    const s = await ann.state((x) => (x.settings as Msg).periods === 4);
    expect(s.settings).toEqual({ periods: 4, perPeriod: 4, seconds: 15, subjects: ['english'] });
    expect(s.status).toBe('lobby');
  });
});
