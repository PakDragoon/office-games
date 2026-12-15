// Back to School: school trivia in subjects ("periods"). Every question, each student secretly picks a grade
// (1–6), then answers that grade's question from 4 options. The questions come from D1 (school_questions), a
// game's worth at a time; the right answers stay in this room until the reveal. Rules: web/back-to-school/js/engine.js
import * as E from '../../../web/back-to-school/js/engine.js';
import type { GameModule, Msg } from '../core/game';
import { type BaseRoom, reportPlayer, restoreSeats, type Seat, SeatRoom } from '../core/seats';
import { crewKey } from '../db/stats';

const GAME = E.GAME;
/** How many ids of earlier games a room remembers, so a long session doesn't repeat itself. */
const USED_MAX = 900;

type Settings = ReturnType<typeof E.cleanSettings>;
interface Result { subject: string; grade: number; correct: boolean | null; delta: number; copied: string | null }
interface Player extends Seat {
  score: number;
  /** This question: the grade picked (null: not yet), the option chosen, the classmate copied. */
  grade: number | null;
  choice: number | null;
  copy: string | null;
  lastGrade: number;
  cheatUsed: boolean;
  /** 👍 / 👎 on this question (1 / -1, 0 none). */
  vote: number;
  results: Result[];
  detentions: number;
}
interface Question { id: string; subject: string; grade: number; question: string; options: string[]; correct: number; explanation: string }
interface Period { subject: string; slots: Record<string, string>[] }
interface Room extends BaseRoom<Player> {
  settings: Settings;
  plan: Period[];
  deck: Record<string, Question>;
  used: string[];
  period: number;
  q: number;
  deadline: number;
  /** Sitting out the current question (set at its pick), and the one named for the next subject's first question. */
  detention: string | null;
  nextDetention: string | null;
  outcome: Record<string, { grade: number; correct: boolean | null; delta: number; copied: string | null }> | null;
  /** Questions people have had this subject, written to D1 seen_items at the next bell (person / crew key → ids). */
  pendingSeen: Record<string, string[]>;
  error: string;
}

const personKey = (p: { uid: string | null; guest: string | null }) => (p.uid ? `u:${p.uid}` : p.guest ? `g:${p.guest}` : '');
const crewSeenKey = (crew: { name: string } | null) => {
  const k = crew ? crewKey(crew.name) : '';
  return k ? `c:${k}` : '';
};

class BackToSchoolRoom extends SeatRoom<Player, Room> {
  protected readonly gameId = GAME;
  protected readonly maxPlayers = E.MAX_PLAYERS;
  protected perPlayerView = true;

  protected newSeat(base: Seat): Player {
    return { ...base, score: 0, grade: null, choice: null, copy: null, lastGrade: 3, cheatUsed: false, vote: 0, results: [], detentions: 0 };
  }

  protected remap(oldId: string, newId: string): void {
    const room = this.room;
    if (room.detention === oldId) room.detention = newId;
    if (room.nextDetention === oldId) room.nextDetention = newId;
    for (const p of room.players) if (p.copy === oldId) p.copy = newId;
    for (const p of room.players) for (const r of p.results) if (r.copied === oldId) r.copied = newId;
    if (room.outcome) {
      const o = room.outcome;
      if (o[oldId]) { o[newId] = o[oldId]; delete o[oldId]; }
      for (const v of Object.values(o)) if (v.copied === oldId) v.copied = newId;
    }
  }

  protected watching(): boolean {
    return !['lobby', 'report', 'loading'].includes(this.room.status);
  }

  protected hostMessage(_p: Player, msg: Msg): boolean {
    const room = this.room;
    switch (msg.t) {
      case 'settings':
        if (room.status === 'lobby') {
          room.settings = E.cleanSettings(msg);
          this.broadcast();
        }
        return true;
      case 'begin':
        if (room.status === 'lobby' || room.status === 'report') this.begin();
        return true;
      case 'next':
        if (room.status === 'reveal') this.advance();
        return true;
      case 'lobby':
        if (room.status === 'report') {
          room.status = 'lobby';
          room.players = room.players.filter((p) => p.connected);
          this.broadcast();
        }
        return true;
      default:
        return false;
    }
  }

  protected playerMessage(p: Player, msg: Msg): void {
    const room = this.room;
    if (msg.game !== room.game || msg.q !== this.qKey()) return;
    if (msg.t === 'grade') this.pick(p, msg.grade);
    else if (msg.t === 'answer') this.answer(p, msg.choice);
    else if (msg.t === 'copy') this.copy(p, msg.id);
    else if (msg.t === 'rate') this.rate(p, msg.vote);
  }

  /** Which question a message is about: "period.q", so a late tap can't land on the next one. */
  private qKey(): string {
    return `${this.room.period}.${this.room.q}`;
  }

  private student = (p: Player) => p.inGame && p.id !== this.room.detention;
  private students = () => this.room.players.filter(this.student);

  protected afterPresence(): void {
    const status = this.room.status;
    if (status === 'pick') this.checkPicks();
    else if (status === 'answer') this.checkAnswers();
  }

  protected gameTimer(name: string): void {
    const status = this.room.status;
    if (name === 'bell' && status === 'bell') this.startPick();
    else if (name === 'pick' && status === 'pick') this.startAnswer();
    else if (name === 'answer' && status === 'answer') this.reveal();
    else if (name === 'reveal' && status === 'reveal') this.advance();
  }

  /* ---------- Starting: fetch a game of questions from D1 ---------- */

  private begin(): void {
    const room = this.room;
    const players = room.players.filter((p) => p.connected && !p.bot);
    if (players.length < E.MIN_PLAYERS) return;
    for (const p of players) Object.assign(p, this.newSeat(p), { inGame: true, lastGrade: 3 });
    Object.assign(room, {
      players, game: room.game + 1, status: 'loading', plan: [], deck: {}, period: 0, q: -1, deadline: 0,
      detention: null, nextDetention: null, outcome: null, pendingSeen: {}, error: '',
    });
    this.ctx.track('game_started', { players: players.length });
    this.broadcast();
    const game = room.game;
    this.ctx.later(async () => {
      try {
        const keys = [...players.map(personKey), crewSeenKey(room.crew)].filter(Boolean);
        const seen = keys.length ? await this.ctx.seenItems(GAME, keys) : {};
        const subjects = E.pickSubjects(room.settings, () => this.ctx.random());
        const pool = await this.ctx.schoolPool(subjects);
        const plan = E.pickQuestions(pool, subjects, room.settings.perPeriod, Object.values(seen), room.used, () => this.ctx.random()) as Period[];
        if (plan.length < subjects.length) throw new Error('not enough questions');
        const ids = plan.flatMap((period) => period.slots.flatMap((slot) => Object.values(slot)));
        const rows = await this.ctx.schoolQuestions(ids);
        if (rows.length < ids.length) throw new Error('missing questions');
        if (room.game !== game || room.status !== 'loading') return;
        room.plan = plan;
        room.deck = Object.fromEntries(rows.map((r) => [r.id, r]));
        room.used = [...room.used, ...ids].slice(-USED_MAX);
        this.startBell(0);
      } catch (err) {
        console.error('back-to-school: loading questions failed', err);
        if (room.game !== game || room.status !== 'loading') return;
        room.status = 'lobby';
        room.error = 'Couldn’t hand out the question papers. Try again in a moment.';
        this.tellAll({ t: 'toast', text: room.error });
        this.broadcast();
      }
    });
  }

  /* ---------- The flow ---------- */

  private startBell(period: number): void {
    const room = this.room;
    this.flushSeen();
    Object.assign(room, { status: 'bell', period, q: -1, outcome: null, deadline: this.ctx.now() + E.TIMES.bellMs });
    this.ctx.setTimer('bell', room.deadline);
    this.broadcast();
  }

  private startPick(): void {
    const room = this.room;
    room.q++;
    room.detention = room.q === 0 ? room.nextDetention : null;
    if (room.q === 0) room.nextDetention = null;
    const sitting = this.byId(room.detention);
    if (sitting) sitting.detentions++;
    for (const p of room.players) Object.assign(p, { grade: null, choice: null, copy: null, vote: 0 });
    Object.assign(room, { status: 'pick', outcome: null, deadline: this.ctx.now() + E.TIMES.pickMs });
    this.ctx.setTimer('pick', room.deadline);
    if (!this.checkPicks()) this.broadcast();
  }

  private pick(p: Player, raw: unknown): void {
    const grade = E.cleanGrade(raw);
    if (this.room.status !== 'pick' || !this.student(p) || grade === null || p.grade !== null) return;
    p.grade = grade;
    p.lastGrade = grade;
    if (!this.checkPicks()) this.broadcast();
  }

  private checkPicks(): boolean {
    if (this.room.status !== 'pick') return false;
    const waiting = this.students().filter((p) => this.active(p) && p.grade === null);
    if (waiting.length) return false;
    this.startAnswer();
    return true;
  }

  private startAnswer(): void {
    const room = this.room;
    this.ctx.clearTimer('pick');
    // Nobody picked in time: the grade they took last (Grade 3 to begin with)
    for (const p of this.students()) if (p.grade === null) p.grade = p.lastGrade;
    Object.assign(room, { status: 'answer', deadline: this.ctx.now() + room.settings.seconds * 1000 });
    this.ctx.setTimer('answer', room.deadline);
    if (!this.checkAnswers()) this.broadcast();
  }

  private questionOf(p: Player): Question | null {
    const room = this.room;
    const id = p.grade ? room.plan[room.period]?.slots[room.q]?.[p.grade] : undefined;
    return id ? room.deck[id] ?? null : null;
  }

  private answer(p: Player, raw: unknown): void {
    const choice = E.cleanChoice(raw);
    if (this.room.status !== 'answer' || !this.student(p) || choice === null || p.choice !== null || p.copy) return;
    if (this.ctx.now() >= this.room.deadline) return;
    p.choice = choice;
    if (!this.checkAnswers()) this.broadcast();
  }

  /** The cheat sheet: once a game, hand in a classmate's answer instead of your own (their result, right or wrong). */
  private copy(p: Player, rawId: unknown): void {
    const room = this.room;
    const from = this.byId(typeof rawId === 'string' ? rawId : null);
    if (room.status !== 'answer' || !this.student(p) || p.cheatUsed || p.choice !== null || p.copy) return;
    if (this.ctx.now() >= room.deadline) return;
    if (!from || from === p || !this.student(from) || from.copy) {
      this.tell(p.id, { t: 'toast', text: 'You can’t copy that classmate.' });
      return;
    }
    if (room.players.some((o) => o.copy === p.id)) {
      this.tell(p.id, { t: 'toast', text: 'Someone is copying you, so you can’t copy this time.' });
      return;
    }
    p.copy = from.id;
    p.cheatUsed = true;
    if (!this.checkAnswers()) this.broadcast();
  }

  private checkAnswers(): boolean {
    if (this.room.status !== 'answer') return false;
    if (this.students().some((p) => this.active(p) && p.choice === null && !p.copy)) return false;
    this.reveal();
    return true;
  }

  private reveal(): void {
    const room = this.room;
    this.ctx.clearTimer('answer');
    const entries: Record<string, { grade: number; choice: number | null; copy: string | null; live: boolean }> = {};
    const correct: Record<string, number> = {};
    for (const p of this.students()) {
      const q = this.questionOf(p);
      if (!q || !p.grade) continue;
      entries[p.id] = { grade: p.grade, choice: p.choice, copy: p.copy, live: this.active(p) };
      correct[p.id] = q.correct;
    }
    const outcome = E.settle(entries, correct) as NonNullable<Room['outcome']>;
    const subject = room.plan[room.period].subject;
    const crew = crewSeenKey(room.crew);
    for (const p of this.students()) {
      const o = outcome[p.id];
      if (!o) continue;
      p.score += o.delta;
      p.results.push({ subject, ...o });
      // Remember what they read: their own question, and the copied one they see at the reveal
      const read = [this.questionOf(p)?.id, p.copy ? this.questionOf(this.byId(p.copy)!)?.id : undefined].filter((x): x is string => Boolean(x));
      for (const key of [personKey(p), crew].filter(Boolean)) {
        const list = (room.pendingSeen[key] ??= []);
        for (const id of read) if (!list.includes(id)) list.push(id);
      }
    }
    Object.assign(room, { status: 'reveal', outcome, deadline: this.ctx.now() + E.TIMES.revealMs });
    this.ctx.setTimer('reveal', room.deadline);
    this.broadcast();
  }

  private advance(): void {
    const room = this.room;
    this.ctx.clearTimer('reveal');
    if (room.q + 1 < room.settings.perPeriod) return this.startPick();
    if (room.period + 1 < room.plan.length) {
      const sitting = E.detentionFor(this.inGame().map((p) => ({ id: p.id, score: p.score })));
      room.nextDetention = sitting;
      return this.startBell(room.period + 1);
    }
    this.finish();
  }

  private rate(p: Player, raw: unknown): void {
    const vote = raw === 1 || raw === -1 || raw === 0 ? raw : null;
    const q = this.questionOf(p);
    const key = personKey(p);
    if (this.room.status !== 'reveal' || !this.student(p) || vote === null || !q || p.vote === vote) return;
    p.vote = vote;
    this.tell(p.id, { t: 'rated', vote });
    if (key) this.ctx.later(() => this.ctx.voteItem(GAME, key, q.id, vote));
    this.ctx.dirty();
  }

  /** Write the questions people had this subject to D1, one call per person / crew (at most 10 ids each). */
  private flushSeen(): void {
    const pending = this.room.pendingSeen;
    this.room.pendingSeen = {};
    for (const [key, ids] of Object.entries(pending)) {
      for (let i = 0; i < ids.length; i += 10) {
        const chunk = ids.slice(i, i + 10);
        this.ctx.later(() => this.ctx.markSeen(GAME, [key], chunk));
      }
    }
  }

  private cards() {
    const room = this.room;
    const subjects = room.plan.map((x) => x.subject);
    const students = this.inGame();
    const placeOf = E.places(students.map((p) => ({ id: p.id, score: p.score })));
    return students.map((p) => {
      const card = E.reportCard(p.results, subjects);
      const copiedRow = p.results.find((r) => r.copied);
      const comment = E.teacherComment(card, {
        copied: Boolean(copiedRow), copiedRight: copiedRow ? copiedRow.correct === true : undefined, detentions: p.detentions,
      });
      return { id: p.id, score: p.score, place: placeOf[p.id], card, comment, detentions: p.detentions, cheatUsed: p.cheatUsed };
    }).sort((a, b) => a.place - b.place);
  }

  private finish(): void {
    const room = this.room;
    for (const t of ['bell', 'pick', 'answer', 'reveal']) this.ctx.clearTimer(t);
    this.flushSeen();
    Object.assign(room, { status: 'report', deadline: 0, detention: null, nextDetention: null });
    const students = this.inGame();
    const cards = this.cards();
    const together = students.length >= 2;
    const winners = cards.filter((c) => c.place === 1);
    this.saveGame(cards.map((c) => {
      const p = this.byId(c.id)!;
      const answered = p.results.filter((r) => r.correct !== null);
      return reportPlayer(p, c.place, together && c.place === 1, {
        points: Math.max(0, p.score),
        right: answered.filter((r) => r.correct).length,
        answered: answered.length,
        aPlus: c.card.rows.filter((r) => r.letter === 'A+').length,
        ...(together ? {} : { solo: 1 }),
      });
    }), together && winners.length === 1 ? this.byId(winners[0].id)?.name ?? null : null);
    this.broadcast();
  }

  /* ---------- What each player sees ---------- */

  protected view(forId: string | null): Msg {
    const room = this.room;
    const { code, public: open, status, game, settings, crew, crewStatus, period, q, detention } = room;
    const me = this.byId(forId);
    const live = ['bell', 'pick', 'answer', 'reveal'].includes(status);
    const answering = status === 'answer';
    const revealing = status === 'reveal';
    const myQ = me && this.student(me) && (answering || revealing) ? this.questionOf(me) : null;
    const copied = me?.copy ? this.byId(me.copy) : undefined;
    const shownQ = revealing && copied ? this.questionOf(copied) : myQ;
    return {
      t: 'state', code, public: open, status, game, settings, crew, crewStatus, error: room.error,
      subjects: room.plan.map((x) => x.subject),
      period, q, qKey: this.qKey(), perPeriod: settings.perPeriod,
      endsIn: live && room.deadline ? Math.max(0, room.deadline - this.ctx.now()) : null,
      detention: live ? detention : null,
      nextDetention: status === 'bell' ? room.nextDetention : null,
      me: me ? {
        grade: me.grade, choice: me.choice, copy: me.copy, cheatUsed: me.cheatUsed, vote: me.vote,
        student: this.student(me),
        // The question text and options only; the right option never leaves the room before the reveal
        question: myQ && (answering || revealing) ? { grade: myQ.grade, subject: myQ.subject, text: myQ.question, options: myQ.options } : null,
      } : null,
      reveal: revealing ? {
        outcome: room.outcome,
        question: shownQ ? {
          grade: shownQ.grade, text: shownQ.question, options: shownQ.options, correct: shownQ.correct,
          explanation: shownQ.explanation, from: copied ? copied.id : null, theirChoice: copied ? copied.choice : null,
        } : null,
      } : null,
      report: status === 'report' ? this.cards() : null,
      players: room.players.map((p) => ({
        id: p.id, name: p.name, isHost: p.isHost, connected: p.connected, away: p.away, inGame: p.inGame, color: p.color,
        score: p.score, cheatUsed: p.cheatUsed,
        picked: status === 'pick' ? p.grade !== null : undefined,
        // Grades are public once everyone has picked: that's what a copier goes on
        grade: answering || revealing ? p.grade : null,
        done: answering ? p.choice !== null || Boolean(p.copy) : undefined,
      })),
    };
  }
}

export const backToSchool: GameModule = {
  id: GAME,
  maxMsgBytes: 512,
  rate: { perSec: 8, burst: 24 },
  create(ctx, opts) {
    return new BackToSchoolRoom(ctx, {
      code: ctx.code, public: opts.public, status: 'lobby', game: 0, players: [], crew: null, crewStatus: '',
      settings: E.cleanSettings(), plan: [], deck: {}, used: [], period: 0, q: -1, deadline: 0,
      detention: null, nextDetention: null, outcome: null, pendingSeen: {}, error: '',
    });
  },
  restore(ctx, snap) {
    const room = snap as Room;
    restoreSeats(ctx, room);
    // A restart while fetching questions: the fetch is gone, so go back to the lobby
    if (room.status === 'loading') room.status = 'lobby';
    return new BackToSchoolRoom(ctx, room);
  },
};
