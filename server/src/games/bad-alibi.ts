// Bad Alibi: two suspects agree on a cover story in private, then the detectives question them apart.
// A judge (the AI in core/story-judge.ts, or the detectives when it can't) says whether their answers match.
// Rules: web/bad-alibi/js/engine.js
import * as E from '../../../web/bad-alibi/js/engine.js';
import type { AlibiCase, GameModule, Msg } from '../core/game';
import { type BaseRoom, reportPlayer, restoreSeats, type Seat, SeatRoom } from '../core/seats';
import type { Statement } from '../core/story-judge';
import { STORY_UNITS } from '../db/judge';
import { crewKey } from '../db/stats';

const GAME = 'bad-alibi';
interface Player extends Seat {
  score: number;
  /** Plotting: ready to go before the time is up. */
  ready: boolean;
  /** A detective's ruling when the AI didn't give one: do the answers match? */
  vote: boolean | null;
  /** Totals for the stats: questions answered as a suspect, how many matched, mismatches caught as a detective. */
  answered: number;
  matched: number;
  caught: number;
}
type Step = 'plot' | 'ask' | 'answer' | 'result';
type Settings = { length: 'quick' | 'full' } & Record<Step, number>;
interface Room extends BaseRoom<Player> {
  settings: Settings;
  /** This step has no time limit: it ends when the players say so. */
  open: boolean;
  round: number;
  endsAt: number;
  request: number;
  /** Pairs of suspects still to come, and the cases for them. */
  pairs: Array<[string, string]>;
  cases: AlibiCase[];
  questions: string[];
  /** Cases dealt in this game, and in this room, newest first. */
  used: string[];
  recent: string[];
  suspects: [string, string] | [];
  /** Their names stay when a seat changes hands. */
  names: [string, string];
  case: AlibiCase | null;
  /** The suspects' private chat. Gone as soon as the plotting ends. */
  plot: Array<{ pid: string; name: string; text: string }>;
  /** Questions the detectives can borrow. Never sent to the suspects. */
  hints: string[];
  q: number;
  asker: string | null;
  question: string;
  answers: [string | null, string | null];
  comment: string;
  /** What has been ruled this round. */
  statements: Array<Statement & { comment: string }>;
  roast: string;
  /** Somebody left before answering: the round stops. */
  off: string;
  /** The AI has had enough for today: the detectives rule all game. */
  noAi: boolean;
  /** This question went to the detectives. */
  fainted: boolean;
  booking: { host: string; units: number; spent: number; at: number } | null;
}

const personKey = (p: { uid: string | null; guest: string | null }) => (p.uid ? `u:${p.uid}` : p.guest ? `g:${p.guest}` : '');
const crewSeenKey = (crew: { name: string } | null) => {
  const k = crew ? crewKey(crew.name) : '';
  return k ? `c:${k}` : '';
};
/** Requests to the AI in a round: every question, and the roast. */
const ROUND_UNITS = (E.QUESTIONS + 1) * STORY_UNITS;
const LIVE = new Set(['crime', 'plot', 'ask', 'answer', 'judging', 'rule', 'ruling', 'verdict']);

class AlibiRoom extends SeatRoom<Player, Room> {
  protected readonly gameId = GAME;
  protected readonly maxPlayers = E.MAX_PLAYERS;
  protected perPlayerView = true;

  protected newSeat(base: Seat): Player {
    return { ...base, score: 0, ready: false, vote: null, answered: 0, matched: 0, caught: 0 };
  }

  protected remap(oldId: string, newId: string): void {
    const r = this.room;
    const swap = (id: string) => (id === oldId ? newId : id);
    r.suspects = r.suspects.map(swap) as Room['suspects'];
    r.pairs = r.pairs.map(([a, b]) => [swap(a), swap(b)]);
    if (r.asker === oldId) r.asker = newId;
    for (const line of r.plot) line.pid = swap(line.pid);
  }

  protected afterPresence(): void {
    const r = this.room;
    if (r.status === 'pause') {
      if (this.nextPair() >= 0) this.next();
    } else if (r.status === 'plot') this.checkReady();
    else if (r.status === 'rule') this.checkVotes();
  }

  private isSuspect = (id: string | null) => (this.room.suspects as string[]).includes(id ?? '');
  /** Playing this round and not a suspect, in seat order. */
  private detectives = () => this.inGame().filter((p) => !this.isSuspect(p.id));

  private settings = () => E.effective(this.room.settings, this.room.public) as Settings;

  /** Suspects or a detective the game is waiting for right now. */
  private waitingFor(): Player[] {
    const r = this.room;
    const ids = r.status === 'plot' ? r.suspects.filter((id) => !this.byId(id)?.ready)
      : r.status === 'ask' ? [r.asker]
      : r.status === 'answer' ? r.suspects.filter((_, i) => r.answers[i] === null) : [];
    return ids.map((id) => this.byId(id)).filter((p) => p !== undefined);
  }

  /** With no time limit, somebody who left would hold everyone up: the others may move on without them. */
  private stuck = () => (this.room.open ? this.waitingFor().filter((p) => !this.active(p)) : []);

  /* ---------- The host ---------- */

  protected hostMessage(_p: Player, msg: Msg): boolean {
    const r = this.room;
    switch (msg.t) {
      case 'settings':
        if (r.status === 'lobby') {
          r.settings = E.cleanSettings(msg.settings, r.settings) as Room['settings'];
          this.broadcast();
        }
        return true;
      case 'begin':
        if (r.status === 'lobby' || r.status === 'result') this.begin();
        return true;
      case 'lobby':
        if (r.status === 'result') {
          r.status = 'lobby';
          this.broadcast();
        }
        return true;
      case 'next':
        // A double tap must not skip two things
        if (msg.game !== r.game || msg.round !== r.round || msg.q !== r.q || msg.phase !== r.status) return true;
        if (r.status === 'ruling') this.afterRuling();
        else if (r.status === 'verdict') this.next();
        return true;
      default:
        return false;
    }
  }

  private begin(): void {
    const r = this.room;
    const connected = () => r.players.filter((p) => p.connected);
    if (connected().length < E.MIN_PLAYERS) return this.toHost({ t: 'toast', text: `This needs at least ${E.MIN_PLAYERS} players.` });
    const request = ++r.request;
    this.phase('loading', 15000);
    this.ctx.later(async () => {
      const stale = () => r.status !== 'loading' || request !== r.request;
      let booking: Room['booking'] = null;
      try {
        const seats = connected();
        const keys = [...seats.map(personKey), crewSeenKey(r.crew)].filter(Boolean);
        const [seen, deck] = await Promise.all([keys.length ? this.ctx.seenItems(GAME, keys) : {}, this.ctx.alibiCases()]);
        const rounds = E.roundsFor(E.MAX_PLAYERS, r.settings.length);
        const ids = E.dealCases(deck.cases.map((c) => c.id), [r.recent, ...Object.values(seen)], () => this.ctx.random(), rounds) as string[];
        if (ids.length < rounds) throw new Error('not enough cases');
        const host = r.players.find((p) => p.isHost);
        const key = (host && personKey(host)) || 'local';
        const units = E.roundsFor(seats.length, r.settings.length) * ROUND_UNITS;
        const at = this.ctx.now();
        // Without the AI the game still works, so this never stops a game from starting
        const ai = !this.ctx.judgeLimits || await this.ctx.bookStories(key, units).catch((err) => {
          console.error('bad-alibi: booking the judge failed', err);
          return false;
        });
        if (ai && this.ctx.judgeLimits) booking = { host: key, units, spent: 0, at };
        const players = connected();
        if (stale() || players.length < E.MIN_PLAYERS || players.length > seats.length) {
          if (booking) await this.ctx.returnJudge(booking.units, null, booking.at);
          if (!stale()) this.cancel('Somebody came or went. Start again.');
          return;
        }
        const order = players.map((p) => ({ id: p.id, at: this.ctx.random() })).sort((a, b) => a.at - b.at).map((x) => x.id);
        Object.assign(r, {
          booking, noAi: !ai, round: 0, game: r.game + 1, used: [], suspects: [], off: '',
          cases: ids.map((id) => deck.cases.find((c) => c.id === id)!), questions: deck.questions,
          pairs: E.schedule(order, r.settings.length),
          players: players.map((p) => this.newSeat({ ...p, inGame: true })),
        });
        this.ctx.track('game_started', { players: players.length, length: r.settings.length });
        this.next();
      } catch (err) {
        console.error('bad-alibi: starting failed', err);
        if (booking) await this.ctx.returnJudge(booking.units, null, booking.at).catch(() => {});
        if (!stale()) this.cancel('Couldn’t start the game. Try again in a moment.');
      }
    });
  }

  private cancel(text: string): void {
    this.ctx.clearTimer('phase');
    this.room.status = 'lobby';
    this.toHost({ t: 'toast', text });
    this.broadcast();
  }

  /** A step whose time the host chose. */
  private step(status: string, step: Step, extra = 0): void {
    const seconds = this.settings()[step];
    this.phase(status, seconds ? seconds * 1000 + extra : E.OPEN_CAP_MS, !seconds);
  }

  private phase(status: string, ms: number, open = false): void {
    const r = this.room;
    r.status = status;
    r.open = open;
    r.endsAt = this.ctx.now() + ms;
    this.ctx.setTimer('phase', r.endsAt + (status === 'ask' || status === 'answer' ? E.GRACE_MS : 0));
    this.broadcast();
  }

  /* ---------- A round ---------- */

  /** The next pair who are both here, with a detective to face them. Pairs with somebody missing wait their turn. */
  private nextPair(): number {
    const here = new Set(this.inGame().filter((p) => p.connected).map((p) => p.id));
    return here.size < E.MIN_PLAYERS ? -1 : this.room.pairs.findIndex((pair) => pair.every((id) => here.has(id)));
  }

  private next(): void {
    const r = this.room;
    if (!r.pairs.length) return this.finish();
    const i = this.nextPair();
    if (i < 0) {
      // Maybe only a refresh. With nobody to wait for (everyone is here, or too few ever were) this can't happen.
      r.suspects = [];
      return this.phase('pause', E.PAUSE_MS);
    }
    const [pair] = r.pairs.splice(i, 1);
    const file = r.cases.shift()!;
    r.round++;
    r.used.push(file.id);
    r.recent = [file.id, ...r.recent.filter((id) => id !== file.id)].slice(0, 60);
    for (const p of r.players) Object.assign(p, { ready: false, vote: null });
    const general = r.questions.map((text) => ({ text, at: this.ctx.random() })).sort((a, b) => a.at - b.at).slice(0, 9).map((x) => x.text);
    Object.assign(r, {
      suspects: pair, names: pair.map((id) => this.byId(id)!.name), case: file, plot: [], hints: [...file.questions, ...general],
      q: 0, asker: null, question: '', answers: [null, null], comment: '', statements: [], roast: '', off: '', fainted: false,
    });
    this.phase('crime', E.CRIME_MS);
  }

  protected playerMessage(p: Player, msg: Msg): void {
    const r = this.room;
    if (!p.inGame || msg.game !== r.game || msg.round !== r.round) return;
    if (msg.t === 'skip') {
      if (msg.q !== r.q || msg.phase !== r.status || !this.stuck().length) return;
      if (r.status === 'plot') this.lock();
      else if (r.status === 'ask') this.put(r.hints[0]);
      else this.closeAnswers();
      return;
    }
    if (r.status === 'plot') {
      if (msg.t === 'plot' && this.isSuspect(p.id)) {
        const text = E.cleanLine(msg.text, E.CHAT_MAX);
        if (!text) return;
        r.plot = [...r.plot, { pid: p.id, name: p.name, text }].slice(-E.CHAT_KEEP);
        this.broadcast();
      } else if (msg.t === 'ready' && typeof msg.on === 'boolean' && msg.on !== p.ready) {
        p.ready = msg.on;
        if (!this.checkReady()) this.broadcast();
      }
      return;
    }
    if (msg.q !== r.q) return;
    if (r.status === 'ask' && msg.t === 'ask' && p.id === r.asker) {
      const question = E.cleanLine(msg.text, E.QUESTION_MAX);
      if (question) this.put(question);
    } else if (r.status === 'answer' && msg.t === 'answer') {
      const i = (r.suspects as string[]).indexOf(p.id);
      if (i < 0 || r.answers[i] !== null) return;
      const answer = E.cleanLine(msg.text, E.ANSWER_MAX);
      if (!answer) return;
      r.answers[i] = answer;
      if (r.answers.every((a) => a !== null)) this.judge();
      else this.broadcast();
    } else if (r.status === 'rule' && msg.t === 'rule' && typeof msg.match === 'boolean' && !this.isSuspect(p.id)) {
      p.vote = msg.match;
      if (!this.checkVotes()) this.broadcast();
    }
  }

  /** Everyone is done preparing: no need to wait for the clock. */
  private checkReady(): boolean {
    const r = this.room;
    const here = this.inGame().filter(this.active);
    if (r.status !== 'plot' || here.length < E.MIN_PLAYERS || !here.every((p) => p.ready)) return false;
    // With no time limit nobody's story is cut short because their screen went dark
    if (r.open && this.waitingFor().length) return false;
    this.lock();
    return true;
  }

  /** The chat closes for good. */
  private lock(): void {
    this.room.plot = [];
    this.ask();
  }

  private ask(): void {
    const r = this.room;
    const all = this.detectives().map((p) => p.id);
    const planned = E.askerOf(all, r.round, r.q);
    // Somebody who left is replaced by a detective who is here
    r.asker = this.byId(planned)?.connected ? planned : this.detectives().find((p) => p.connected)?.id ?? planned;
    Object.assign(r, { question: '', answers: [null, null], comment: '', fainted: false });
    for (const p of r.players) p.vote = null;
    this.step('ask', 'ask');
  }

  private put(question: string): void {
    this.room.question = question;
    this.room.hints = this.room.hints.filter((h) => h !== question);
    this.step('answer', 'answer');
  }

  /** Time is up for the answers, or the others stopped waiting. */
  private closeAnswers(): void {
    const r = this.room;
    const gone = r.suspects.findIndex((id, i) => r.answers[i] === null && !(r.open ? this.active(this.byId(id)!) : this.byId(id)?.connected));
    if (gone >= 0) {
      // It wouldn't be fair on the partner
      r.off = r.names[gone];
      return this.verdict();
    }
    this.judge();
  }

  private judge(): void {
    const r = this.room;
    const [a, b] = r.answers;
    if (a === null || b === null) return this.rule(false, a === null && b === null ? 'Silence from both. That’s not a story.' : 'One of you went very quiet.');
    if (E.isDodge(a) || E.isDodge(b)) return this.rule(false, 'Forgetting is not an alibi.');
    if (E.sameWords(a, b)) return this.rule(true, 'Word for word. Suspiciously well rehearsed.');
    if (r.noAi) return this.toDetectives();
    const request = ++r.request;
    const hearing = { crime: r.case!.crime, evidence: r.case!.evidence, question: r.question, suspects: r.names, answers: [a, b] as [string, string] };
    if (r.booking) r.booking.spent += STORY_UNITS;
    this.phase('judging', E.JUDGING_MS);
    this.ctx.later(async () => {
      let ruling;
      try {
        ruling = await this.ctx.judgeStory(hearing);
      } catch (err) {
        console.error('bad-alibi: the judge failed', err);
      }
      if (r.status !== 'judging' || request !== r.request) return;
      if (ruling) this.rule(ruling.match, ruling.comment);
      else this.toDetectives();
    });
  }

  /** No ruling from the AI: the detectives say whether the answers match. */
  private toDetectives(): void {
    this.room.request++;
    this.room.fainted = true;
    this.phase('rule', E.RULE_MS);
  }

  private checkVotes(): boolean {
    const voters = this.detectives().filter(this.active);
    if (this.room.status !== 'rule' || !voters.length || voters.some((p) => p.vote === null)) return false;
    this.countVotes();
    return true;
  }

  private countVotes(): void {
    this.rule(E.ruleVotes(this.detectives().map((p) => p.vote).filter((v) => v !== null)), '');
  }

  private rule(match: boolean, comment: string): void {
    const r = this.room;
    r.comment = comment;
    r.statements.push({ question: r.question, answers: r.answers.map((a) => a ?? '') as [string, string], match, comment });
    for (const p of this.inGame()) {
      const suspect = this.isSuspect(p.id);
      if (suspect) {
        p.answered++;
        if (match) p.matched++;
      } else if (!match) p.caught++;
      if (suspect === match) p.score++;
    }
    if (r.statements.length === E.QUESTIONS) this.writeRoast();
    this.step('ruling', 'result');
  }

  private verdict = () => this.step('verdict', 'result', E.VERDICT_EXTRA_MS);

  private afterRuling(): void {
    const r = this.room;
    if (r.statements.length >= E.QUESTIONS) return this.verdict();
    r.q++;
    this.ask();
  }

  /** Asked while the last ruling is on screen, so the joke is ready for the verdict. */
  private writeRoast(): void {
    const r = this.room;
    const plain = E.closing(r.statements.filter((s) => s.match).length);
    if (r.noAi) {
      r.roast = plain;
      return;
    }
    const { game, round } = r;
    const statements = r.statements.map(({ question, answers, match }) => ({ question, answers, match }));
    if (r.booking) r.booking.spent += STORY_UNITS;
    this.ctx.later(async () => {
      let roast = plain;
      try {
        roast = await this.ctx.roastStory(r.case!.crime, r.names, statements);
      } catch (err) {
        console.error('bad-alibi: the roast failed', err);
      }
      if (r.game !== game || r.round !== round) return;
      r.roast = roast;
      if (r.status === 'verdict') this.broadcast();
      else this.ctx.dirty();
    });
  }

  protected gameTimer(name: string): void {
    if (name !== 'phase') return;
    const r = this.room;
    switch (r.status) {
      case 'loading': return this.cancel('Couldn’t start the game. Try again in a moment.');
      case 'pause': return this.finish();
      case 'crime': return this.step('plot', 'plot');
      case 'plot': return this.lock();
      case 'ask': return this.put(r.hints[0]);   // a detective with nothing to say borrows a question
      case 'answer': return this.closeAnswers();
      case 'judging': return this.toDetectives();
      case 'rule': return this.countVotes();
      case 'ruling': return this.afterRuling();
      case 'verdict': return this.next();
    }
  }

  private finish(): void {
    const r = this.room;
    const players = this.inGame();
    Object.assign(r, { status: 'result', suspects: [], asker: null, plot: [], pairs: [], cases: [], questions: [], hints: [] });
    this.ctx.clearTimer('phase');
    const keys = [...players.map(personKey), crewSeenKey(r.crew)].filter(Boolean);
    const used = [...r.used];
    if (keys.length && used.length) this.ctx.later(() => this.ctx.markSeen(GAME, keys, used));
    const b = r.booking;
    r.booking = null;
    if (b && b.units > b.spent) this.ctx.later(() => this.ctx.returnJudge(b.units - b.spent, null, b.at));
    const top = Math.max(0, ...players.map((p) => p.score));
    const first = players.filter((p) => top > 0 && p.score === top);
    this.saveGame(players.map((p) => reportPlayer(p, 1 + players.filter((q) => q.score > p.score).length, first.includes(p), {
      points: p.score, answers: p.answered, matches: p.matched, caught: p.caught,
    })), first.length === 1 ? first[0].name : null);
    this.broadcast();
  }

  protected view(id: string | null): Msg {
    const r = this.room;
    const live = LIVE.has(r.status);
    const suspect = live && this.isSuspect(id);
    const detective = live && !suspect && Boolean(this.byId(id)?.inGame);
    // Both answers come out together, never one before the other is in
    const open = ['judging', 'rule', 'ruling'].includes(r.status);
    const mine = suspect ? r.answers[(r.suspects as string[]).indexOf(id!)] : null;
    return {
      t: 'state', code: r.code, public: r.public, status: r.status, game: r.game, crew: r.crew, crewStatus: r.crewStatus,
      settings: this.settings(), round: r.round, rounds: r.round + r.pairs.length, endsIn: Math.max(0, r.endsAt - this.ctx.now()), noAi: r.noAi, open: r.open,
      ...(live ? {
        suspects: r.suspects, names: r.names, crime: r.case!.crime, evidence: r.case!.evidence, q: r.q, questions: E.QUESTIONS,
        asker: r.asker, question: r.question, statements: r.statements, off: r.off, fainted: r.fainted,
        answered: r.answers.map((a) => a !== null), stuck: this.stuck().map((p) => p.name),
      } : {}),
      ...(suspect && r.status === 'plot' ? { plot: r.plot } : {}),
      ...(suspect && r.status === 'answer' && mine !== null ? { mine } : {}),
      ...(detective && ['crime', 'plot', 'ask'].includes(r.status) ? {
        hints: r.hints,
        // Which questions are this detective's to prepare
        mineToAsk: Array.from({ length: E.QUESTIONS }, (_, q) => q).filter((q) => q >= r.q && E.askerOf(this.detectives().map((p) => p.id), r.round, q) === id),
      } : {}),
      ...(open ? { answers: r.answers, comment: r.comment } : {}),
      ...(r.status === 'verdict' ? { roast: r.roast } : {}),
      players: r.players.map((p) => ({
        id: p.id, name: p.name, isHost: p.isHost, connected: p.connected, away: p.away, inGame: p.inGame, color: p.color,
        score: p.score, ready: p.ready, voted: p.vote !== null, answered: p.answered, matched: p.matched, caught: p.caught,
      })),
    };
  }
}

export const badAlibi: GameModule = {
  id: GAME, maxMsgBytes: 1024, rate: { perSec: 4, burst: 14 },
  create(ctx, opts) {
    return new AlibiRoom(ctx, {
      code: ctx.code, public: opts.public, status: 'lobby', game: 0, players: [], crew: null, crewStatus: '',
      settings: { ...E.DEFAULTS } as Settings, open: false, round: 0, endsAt: 0, request: 0, pairs: [], cases: [], questions: [], used: [], recent: [],
      suspects: [], names: ['', ''], case: null, plot: [], hints: [], q: 0, asker: null, question: '', answers: [null, null], comment: '',
      statements: [], roast: '', off: '', noAi: false, fainted: false, booking: null,
    });
  },
  restore(ctx, snap) {
    const room = snap as Room;
    room.settings = E.cleanSettings(room.settings) as Settings;   // rooms from before the time limits
    restoreSeats(ctx, room);
    return new AlibiRoom(ctx, room);
  },
};
