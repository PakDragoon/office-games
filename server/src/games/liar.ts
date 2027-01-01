// The Liar on the server: the host code from web/the-liar/js/app.js, moved here. The word, the liar,
// each private prompt and every simultaneous answer stay on the server until their reveal.
import * as E from '../../../web/the-liar/js/engine.js';
import type { GameModule, Msg, RoomCtx } from '../core/game';
import { type BaseRoom, reportPlayer, restoreSeats, type Seat, SeatRoom } from '../core/seats';
import type { LiarQuestion, LiarWord } from '../db/decks';
import { crewKey } from '../db/stats';
import { SEEN_LIMIT } from '../db/items';

const GAME = 'the-liar';
const MAX_STROKES_PER_TURN = 200;

interface Settings {
  play: 'draw' | 'words' | 'time' | 'numbers';
  mode: 'stroke' | 'free';
  seconds: number;
  wordSeconds: number;
  discussSeconds: number;
  answerSeconds: number;
  voteSeconds: number;
  timeTurns: 'all' | 'turns';
  // false: the liar gets a normal-looking card with their decoy
  liarKnows: boolean;
  // Numbers: nobody is dealt a question they've had before (false: mostly new ones, see E.REPEAT_CHANCE)
  noRepeats: boolean;
  categories: string[];
}

interface Player extends Seat {
  ready: boolean;
  voteNow: boolean;
  score: number;
}

interface Stroke { sid: string; pid: string; color: number; pts: number[] }
interface ChatEntry { id: string; pid: string; name: string; color: number; text: string; at: number }
interface Clue { pid: string; color: number; round: number; turn: number; text: string; passed?: boolean }

interface Room extends BaseRoom<Player> {
  settings: Settings;
  used: string[];
  // Numbers: question ids this room has had (older rooms kept indexes: ignored by the picker)
  usedQuestions: Array<string | number>;
  // Numbers: question ids each seated person had lately in other rooms, by player id ("u:…" / "g:…")
  seen: Record<string, string[]>;
  liar: string | null;
  lastLiar: string | null;
  word: string;
  category: string;
  order: string[];
  round: number;
  turn: number;
  turnStart: number;
  deadline: number;
  strokeSid: string | null;
  turnStrokes: number;
  strokes: Stroke[];
  clues: Clue[];
  time: { target: number; lo: number; hi: number; decoy?: number } | null;
  numbers: { pair: NumberPair; answers: Record<string, number>; votes?: Record<string, number> } | null;
  // "The liar doesn't know": the word the liar was given instead ('' otherwise, and in Time)
  decoy: string;
  stops: Record<string, number>;
  started: Record<string, boolean>;
  votes: Record<string, string>;
  options: string[];
  /** The words a caught liar will choose from, picked with the word. Never sent before then. */
  choices?: string[];
  accused: string | null;
  guess: string | null;
  result: string | null;
  delta: Record<string, number>;
  chat: ChatEntry[];
}

function cleanSettings(raw: unknown): Settings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const pick = <T>(v: unknown, list: readonly T[], d: T): T => (list.includes(v as T) ? (v as T) : d);
  return {
    play: pick(r.play, ['draw', 'words', 'time', 'numbers'] as const, 'draw'),
    mode: pick(r.mode, ['stroke', 'free'] as const, 'stroke'),
    seconds: pick(r.seconds, E.FREE_SECONDS, 8),
    wordSeconds: pick(r.wordSeconds, E.WORD_SECONDS, 30),
    discussSeconds: pick(r.discussSeconds, E.DISCUSS_SECONDS, 60),
    answerSeconds: pick(r.answerSeconds, E.ANSWER_SECONDS, E.DEFAULT_ANSWER_SECONDS),
    voteSeconds: pick(r.voteSeconds, E.VOTE_SECONDS, E.DEFAULT_VOTE_SECONDS),
    timeTurns: pick(r.timeTurns, E.TIME_TURNS as readonly ('all' | 'turns')[], 'all'),
    // Rooms saved before the setting existed: the liar knows
    liarKnows: r.liarKnows !== false,
    noRepeats: r.noRepeats === true,
    categories: Array.isArray(r.categories) ? r.categories.filter((c): c is string => E.CATEGORY_NAMES.includes(c)).slice(0, 40) : [],
  };
}

const wordsGame = (st: Settings) => st.play === 'words';
const timeGame = (st: Settings) => st.play === 'time';
type NumberPair = { q: string; decoy: string; unit: string; min: number; max: number; tag: string; ids?: string[] };
// Where players' Numbers history and 👍/👎 live (db/items.ts)
const NUMBERS_ITEMS = 'the-liar:numbers';
const personKey = (p: { uid: string | null; guest: string | null }) => (p.uid ? `u:${p.uid}` : p.guest ? `g:${p.guest}` : '');
/** Several histories (each most recent first) as one: interleaved by recency, each id once. */
function latestFirst(lists: string[][]): string[] {
  const out = new Set<string>();
  const longest = Math.max(0, ...lists.map((l) => l.length));
  for (let i = 0; i < longest; i++) for (const l of lists) if (i < l.length) out.add(l[i]);
  return [...out];
}
/** A crew's Numbers history is kept like a person's, under "c:<crew key>" (same key as its scoreboard). */
const crewSeenKey = (crew: { name: string } | null) => {
  const k = crew ? crewKey(crew.name) : '';
  return k.length >= 3 ? `c:${k}` : '';
};
const numbersGame = (st: Settings) => st.play === 'numbers';
// Rooms saved before the setting existed have no timeTurns: they are 'all'
const timeTurns = (st: Settings) => st.play === 'time' && st.timeTurns === 'turns';
const liarKnows = (st: Settings) => st.liarKnows !== false;

/** A drawing that is too big to keep is thinned (every other point, ends kept) until it fits. */
function thinStrokes(strokes: Array<{ p: number | null; pts: number[] }>) {
  let out = strokes;
  for (let pass = 0; pass < 4 && JSON.stringify(out).length > 100 * 1024; pass++) {
    out = out.map((s) => {
      const keep: number[] = [];
      const n = s.pts.length / 2;
      for (let i = 0; i < n; i++) if (i % 2 === 0 || i === n - 1) keep.push(s.pts[i * 2], s.pts[i * 2 + 1]);
      return { p: s.p, pts: keep };
    });
  }
  return out;
}

class LiarRoom extends SeatRoom<Player, Room> {
  protected readonly gameId = GAME;
  protected readonly maxPlayers = E.MAX_PLAYERS;
  private rnd = () => this.ctx.random();

  protected newSeat(base: Seat): Player {
    return { ...base, ready: false, voteNow: false, score: 0 };
  }

  protected remap(oldId: string, newId: string): void {
    const room = this.room;
    room.order = room.order.map((x) => (x === oldId ? newId : x));
    if (room.liar === oldId) room.liar = newId;
    if (room.lastLiar === oldId) room.lastLiar = newId;
    for (const s of room.strokes) if (s.pid === oldId) s.pid = newId;
    for (const c of room.clues) if (c.pid === oldId) c.pid = newId;
    if (oldId in room.stops) { room.stops[newId] = room.stops[oldId]; delete room.stops[oldId]; }
    if (oldId in room.started) { room.started[newId] = true; delete room.started[oldId]; }
    if (room.numbers && Object.hasOwn(room.numbers.answers, oldId)) {
      room.numbers.answers[newId] = room.numbers.answers[oldId];
      delete room.numbers.answers[oldId];
    }
    const votes = room.numbers?.votes;
    if (votes && Object.hasOwn(votes, oldId)) { votes[newId] = votes[oldId]; delete votes[oldId]; }
    if (room.votes[oldId]) { room.votes[newId] = room.votes[oldId]; delete room.votes[oldId]; }
    for (const [v, t] of Object.entries(room.votes)) if (t === oldId) room.votes[v] = newId;
    if (room.accused === oldId) room.accused = newId;
    if (oldId in room.delta) { room.delta[newId] = room.delta[oldId]; delete room.delta[oldId]; }
    for (const e of room.chat ?? []) if (e.pid === oldId) e.pid = newId;
  }

  protected seated(p: Player): void {
    // The room's recent chat (live messages come one by one as 'chat')
    this.tell(p.id, { t: 'chat-history', entries: this.room.chat ?? [] });
    this.loadSeen(p);
    const myVote = this.room.status === 'result' ? this.room.numbers?.votes?.[p.id] : undefined;
    if (myVote) this.tell(p.id, { t: 'rated', vote: myVote });
    if (this.room.status === 'lobby') return;
    this.tell(p.id, this.secretFor(p));
    this.sendDrawing(p.id);
  }

  // Someone left or went quiet: don't let them hold the game up
  protected afterPresence(p: Player): void {
    const room = this.room;
    if (room.status === 'role') this.checkReady();
    if (room.status === 'draw') {
      if (room.order[room.turn] === p.id && !this.active(p)) this.endTurn();
      else this.checkVoteNow();
    }
    if (room.status === 'time') {
      if (timeTurns(room.settings)) { if (room.order[room.turn] === p.id && !this.active(p)) this.nextTimeTurn(); }
      else this.checkStops();
    }
    if (room.status === 'answer') this.checkAnswers();
    if (room.status === 'discuss') this.checkVoteNow();
    if (room.status === 'vote') this.checkVotes();
  }

  protected playerMessage(p: Player, msg: Msg): void {
    switch (msg.t) {
      case 'ink': return this.ink(p.id, msg.sid, msg.pts, msg.end === true);
      case 'ready': return this.ready(p);
      case 'votenow': return this.voteNow(p, msg.on === true);
      case 'done': return this.done(p.id);
      case 'clue': return this.clue(p.id, msg.text);
      case 'start': return this.timeStart(p);
      case 'stop': return this.stop(p, msg.secs);
      case 'answer': return this.answer(p, msg.value);
      case 'vote': return this.vote(p, msg.target);
      case 'guess': return this.guess(p.id, msg.word);
      case 'sync': return this.sendDrawing(p.id);
      case 'chat': return this.chat(p, msg.text);
      case 'rate': return this.rateQuestion(p, msg.vote);
      default:
    }
  }

  protected hostMessage(_p: Player, msg: Msg): boolean {
    const room = this.room;
    switch (msg.t) {
      case 'settings':
        if (room.status !== 'lobby') return true;
        room.settings = cleanSettings(msg.settings);
        this.broadcast();
        return true;
      case 'begin':
        this.startGame(msg);
        return true;
      case 'lobby':
        this.backToLobby();
        return true;
      default:
        return false;
    }
  }

  protected gameTimer(name: string): void {
    const room = this.room;
    if (name === 'turn') return room.status === 'time' ? this.nextTimeTurn() : this.endTurn();
    if (name !== 'phase') return;
    switch (room.status) {
      case 'role': return this.startPlay();
      case 'time': return this.startDiscuss();
      case 'answer': return this.startDiscuss();
      case 'discuss': return this.startVote();
      case 'vote': return this.closeVote();
      case 'guess': return this.finish(null);
      default:
    }
  }

  /* ---------- A game ---------- */

  private secretFor(p: Player): Msg {
    const room = this.room;
    if (!p.inGame) return { t: 'secret', game: room.game, spectator: true, category: room.category };
    if (room.numbers) {
      const { q, decoy, unit, min, max } = room.numbers.pair;
      const isLiar = p.id === room.liar;
      return {
        t: 'secret', game: room.game, liar: isLiar && liarKnows(room.settings),
        question: isLiar ? decoy : q, unit, min, max,
      };
    }
    // The liar doesn't know: their card is shaped exactly like everyone else's, with the decoy in it
    const hidden = !liarKnows(room.settings) && p.id === room.liar;
    if (room.time) {
      if (hidden) return { t: 'secret', game: room.game, liar: false, time: room.time.decoy ?? room.time.target, category: room.category };
      if (p.id === room.liar) return { t: 'secret', game: room.game, liar: true, category: room.category, range: [room.time.lo, room.time.hi] };
      return { t: 'secret', game: room.game, liar: false, time: room.time.target, category: room.category };
    }
    if (hidden) return { t: 'secret', game: room.game, liar: false, word: room.decoy, category: room.category };
    if (p.id === room.liar) return { t: 'secret', game: room.game, liar: true, category: room.category };
    return { t: 'secret', game: room.game, liar: false, word: room.word, category: room.category };
  }

  private sendDrawing(id: string): void {
    const room = this.room;
    this.tell(id, { t: 'drawing', game: room.game, strokes: room.strokes.map(({ sid, pid, color, pts }) => ({ sid, pid, color, pts })) });
  }

  private clearTimers(): void {
    this.ctx.clearTimer('phase');
    this.ctx.clearTimer('turn');
  }

  private phaseIn(ms: number): void {
    this.ctx.setTimer('phase', this.ctx.now() + ms + 300);
  }

  private enoughPlayers(): boolean {
    if (this.room.players.filter((p) => p.connected).length >= E.MIN_PLAYERS) return true;
    this.toHost({ t: 'toast', text: `You need at least ${E.MIN_PLAYERS} players` });
    return false;
  }

  private startGame(msg: Msg): void {
    const room = this.room;
    if (!this.enoughPlayers()) return;
    if (typeof msg.crew === 'string') {
      const typed = msg.crew.replace(/\s+/g, ' ').trim();
      if (typed !== (room.crew ? room.crew.name : '')) this.setCrew(typed);
    }
    if (msg.settings) room.settings = cleanSettings(msg.settings);
    if (timeGame(room.settings)) return this.deal({});
    if (!numbersGame(room.settings)) return this.fetchDeck(() => this.ctx.liarWords(room.settings.categories), (words) => this.deal({ words }));
    this.fetchDeck(async () => {
      // "No repeat questions" is a promise, so read everyone's history before dealing
      const history = room.settings.noRepeats
        ? this.loadEveryone().catch((err) => console.error('the-liar: loading question history failed', err)) : null;   // deal from what the room remembers
      const [questions] = await Promise.all([this.ctx.liarQuestions(), history]);
      return questions;
    }, (questions) => this.deal({ questions }));
  }

  private deal({ words = [], questions = [] }: { words?: LiarWord[]; questions?: LiarQuestion[] }): void {
    const room = this.room;
    if (!this.enoughPlayers()) return;
    this.clearTimers();
    room.players = room.players.filter((p) => p.connected);
    for (const p of room.players) Object.assign(p, { inGame: true, ready: false, voteNow: false });
    const ids = room.players.map((p) => p.id);
    room.liar = E.pickLiar(ids, room.lastLiar, this.rnd);
    room.lastLiar = room.liar;
    room.numbers = null;
    if (numbersGame(room.settings)) {
      // By default mostly questions nobody here (or in the crew) had in other rooms. With "No repeat questions",
      // only what each person had counts. Either way, both of this game's questions are remembered for everyone:
      // the real one is shown with the answers and the liar's with the result.
      const keys = [...room.players.map(personKey), crewSeenKey(room.crew)].filter(Boolean);
      for (const k of Object.keys(room.seen)) if (!keys.includes(k)) delete room.seen[k];
      const had = (p: Player) => room.seen[personKey(p)] ?? [];
      const { used, pair, repeat } = room.settings.noRepeats
        ? E.pickUnseenPair(questions, E.BANDS, room.usedQuestions, this.rnd,
          room.players.filter((p) => p.id !== room.liar).map(had), room.players.filter((p) => p.id === room.liar).flatMap(had))
        : { ...E.pickNumberPair(questions, E.BANDS, room.usedQuestions, this.rnd, latestFirst(keys.map((k) => room.seen[k] ?? []))), repeat: false };
      // Said to everyone alike, so it gives nobody away
      if (repeat) this.tellAll({ t: 'toast', text: 'This group has run out of new questions, so the oldest ones are coming back.' });
      room.usedQuestions = used;
      room.numbers = { pair, answers: {}, votes: {} };
      const dealt = pair.ids ?? [];
      for (const k of keys) room.seen[k] = [...dealt, ...(room.seen[k] ?? []).filter((id) => !dealt.includes(id))].slice(0, SEEN_LIMIT);
      if (keys.length && dealt.length) this.ctx.later(() => this.ctx.markSeen(NUMBERS_ITEMS, keys, dealt));
      Object.assign(room, { word: '', decoy: '', category: 'Numbers', time: null });
    } else if (timeGame(room.settings)) {
      const time: NonNullable<Room['time']> = E.pickTime(this.rnd);
      if (!liarKnows(room.settings)) time.decoy = E.pickDecoyTime(time.target, this.rnd);
      Object.assign(room, { word: '', decoy: '', category: 'Time', time });
    } else {
      const used = new Set(room.used);
      const pick = E.pickWord(words, used, this.rnd);
      const decoy = liarKnows(room.settings) ? '' : E.pickDecoy(words, pick.category, pick.word, this.rnd);
      Object.assign(room, {
        word: pick.word, decoy, category: pick.category, time: null,
        choices: E.liarOptions(words, pick.category, pick.word, this.rnd, E.OPTION_COUNT, decoy),
      });
      used.add(E.wordKey(pick.category, pick.word));
      room.used = [...used].slice(-700);
    }
    room.order = E.turnOrder(ids, room.liar, this.rnd, !room.numbers && liarKnows(room.settings));
    Object.assign(room, {
      game: room.game + 1, status: 'role', round: 0, turn: 0, strokes: [], clues: [], stops: {}, started: {}, strokeSid: null, turnStrokes: 0,
      votes: {}, options: [], accused: null, guess: null, result: null, delta: {}, replayId: null,
      deadline: this.ctx.now() + E.TIMES.roleMs,
    });
    this.phaseIn(E.TIMES.roleMs - 300);
    this.ctx.track('game_started', { mode: room.settings.play === 'draw' ? room.settings.mode : room.settings.play, players: ids.length });
    for (const p of room.players) this.tell(p.id, this.secretFor(p));
    this.broadcast();
  }

  private ready(p: Player): void {
    if (this.room.status !== 'role' || !p.inGame) return;
    p.ready = true;
    this.checkReady();
    this.broadcast();
  }

  private checkReady(): void {
    if (this.room.status !== 'role') return;
    if (this.inGame().filter(this.active).every((p) => p.ready)) this.startPlay();
  }

  private startPlay(): void {
    const room = this.room;
    if (room.status !== 'role') return;
    this.clearTimers();
    if (room.numbers) {
      Object.assign(room, { status: 'answer', deadline: this.ctx.now() + room.settings.answerSeconds * 1000 });
      this.ctx.setTimer('phase', room.deadline);
      this.broadcast();
      return;
    }
    if (room.time) return this.startTiming();
    room.status = 'draw';
    room.round = 0;
    room.turn = 0;
    this.beginTurn();
  }

  private beginTurn(): void {
    const room = this.room;
    const drawer = this.byId(room.order[room.turn]);
    if (!drawer || !this.active(drawer)) return this.advance();   // skip anyone who's gone
    const now = this.ctx.now();
    room.turnStart = now + E.TIMES.handoffMs;
    room.deadline = room.turnStart + (wordsGame(room.settings) ? room.settings.wordSeconds * 1000
      : room.settings.mode === 'stroke' ? E.STROKE.startMs : room.settings.seconds * 1000);
    room.strokeSid = null;
    room.turnStrokes = 0;
    this.ctx.setTimer('turn', room.deadline + 350);
    this.broadcast();
  }

  private ink(pid: string, rawSid: unknown, pts: unknown, end: boolean): void {
    const room = this.room;
    if (room.status !== 'draw' || wordsGame(room.settings) || room.order[room.turn] !== pid || typeof rawSid !== 'string') return;
    const now = this.ctx.now();
    if (now < room.turnStart - 300) return;
    const sid = rawSid.slice(0, 60);
    let stroke = room.strokes.find((s) => s.sid === sid);
    let changed = false;
    if (!stroke) {
      if (room.settings.mode === 'stroke' && room.strokeSid) return;   // one line per turn
      if (room.turnStrokes >= MAX_STROKES_PER_TURN) return;
      const p = this.byId(pid);
      stroke = { sid, pid, color: p ? p.color : 0, pts: [] };
      room.strokes.push(stroke);
      room.turnStrokes++;
      if (room.settings.mode === 'stroke') {
        // The line has started: it may last up to STROKE.maxMs
        room.strokeSid = sid;
        room.deadline = now + E.STROKE.maxMs + 400;
        this.ctx.setTimer('turn', room.deadline + 350);
        changed = true;
      }
    }
    const clean = E.cleanInk(pts, E.MAX_INK - stroke.pts.length);
    stroke.pts.push(...clean);
    this.tellAll({ t: 'ink', pid, sid, color: stroke.color, pts: clean, end }, pid);
    if (end && room.settings.mode === 'stroke') return this.endTurn();
    // Ink is saved with the next broadcast; a restart loses at most the line being drawn
    if (changed) this.broadcast();
  }

  // Free draw: the drawer finished early and pressed Done
  private done(pid: string): void {
    const room = this.room;
    if (room.status !== 'draw' || room.order[room.turn] !== pid || room.settings.mode !== 'free') return;
    if (this.ctx.now() < room.turnStart - 300) return;
    this.endTurn();
  }

  private turnClue = () => this.room.clues.find((c) => c.round === this.room.round && c.turn === this.room.turn);

  private clue(pid: string, raw: unknown): void {
    const room = this.room;
    if (room.status !== 'draw' || !wordsGame(room.settings) || room.order[room.turn] !== pid) return;
    if (this.ctx.now() < room.turnStart - 300 || this.turnClue()) return;
    // Only players who know the word are checked against it, so a refusal tells the liar nothing.
    // A liar who doesn't know is checked against their own (decoy) word, like everyone else.
    const own = pid !== room.liar ? room.word : liarKnows(room.settings) ? '' : room.decoy;
    const problem = E.clueProblem(raw, { word: own, said: room.clues.filter((c) => !c.passed).map((c) => c.text) });
    if (problem) {
      this.tell(pid, { t: 'nope', reason: problem });
      return;
    }
    const p = this.byId(pid);
    room.clues.push({ pid, color: p ? p.color : 0, round: room.round, turn: room.turn, text: E.cleanClue(raw) });
    this.endTurn();
  }

  private endTurn(): void {
    const room = this.room;
    if (room.status !== 'draw') return;
    this.ctx.clearTimer('turn');
    room.strokeSid = null;
    // Words game: no word in time (or they left) and the turn is passed, for everyone to see
    if (wordsGame(room.settings) && !this.turnClue() && room.order[room.turn]) {
      const p = this.byId(room.order[room.turn]);
      room.clues.push({ pid: room.order[room.turn], color: p ? p.color : 0, round: room.round, turn: room.turn, text: '', passed: true });
    }
    this.advance();
  }

  private advance(): void {
    const room = this.room;
    room.turn++;
    if (room.turn >= room.order.length) {
      room.turn = 0;
      room.round++;
    }
    if (room.round >= E.ROUNDS) return this.startVote();
    this.beginTurn();
  }

  /* ---------- Time game ---------- */

  private startTiming(): void {
    const room = this.room;
    if (timeTurns(room.settings)) {
      // One at a time in the game's random order (the liar is never first), each stop shown as it's made
      Object.assign(room, { status: 'time', stops: {}, started: {}, turn: 0 });
      return this.beginTimeTurn();
    }
    const limit = E.timeLimitMs(room.time ? room.time.hi : 12);
    Object.assign(room, { status: 'time', stops: {}, started: {}, deadline: this.ctx.now() + limit });
    this.phaseIn(limit);
    this.broadcast();
  }

  private beginTimeTurn(): void {
    const room = this.room;
    while (room.turn < room.order.length) {
      const p = this.byId(room.order[room.turn]);
      if (p && this.active(p) && !(p.id in room.stops)) break;
      room.turn++;   // skip anyone who's gone
    }
    if (room.turn >= room.order.length) return this.startDiscuss();
    const now = this.ctx.now();
    room.turnStart = now + E.TIMES.handoffMs;
    room.deadline = room.turnStart + E.timeTurnMs(room.time ? room.time.hi : 12);
    this.ctx.setTimer('turn', room.deadline + 350);
    this.broadcast();
  }

  private nextTimeTurn(): void {
    const room = this.room;
    if (room.status !== 'time' || !timeTurns(room.settings)) return;
    this.ctx.clearTimer('turn');
    room.turn++;
    this.beginTimeTurn();
  }

  // Turn by turn: only the player whose turn it is may time, and only once the hand-off is over
  private mayTime(p: Player): boolean {
    const room = this.room;
    if (!timeTurns(room.settings)) return true;
    return room.order[room.turn] === p.id && this.ctx.now() >= room.turnStart - 300;
  }

  private timeStart(p: Player): void {
    const room = this.room;
    if (room.status !== 'time' || !p.inGame || room.started[p.id] || p.id in room.stops || !this.mayTime(p)) return;
    room.started[p.id] = true;
    this.broadcast();
  }

  private stop(p: Player, secs: unknown): void {
    const room = this.room;
    const clean = E.cleanStop(secs);
    if (room.status !== 'time' || !p.inGame || p.id in room.stops || clean === null || !this.mayTime(p)) return;
    room.stops[p.id] = clean;
    if (timeTurns(room.settings)) return this.nextTimeTurn();
    if (!this.checkStops()) this.broadcast();
  }

  private checkStops(): boolean {
    const room = this.room;
    if (room.status !== 'time' || timeTurns(room.settings)) return false;
    const timers = this.inGame().filter(this.active);
    if (timers.length && timers.every((p) => p.id in room.stops)) {
      this.startDiscuss();
      return true;
    }
    return false;
  }

  /* ---------- Numbers game ---------- */

  // A person's Numbers history from other rooms, loaded once when they sit down (signed in or guest)
  private loadSeen(p: Player): void {
    this.loadHistory(personKey(p));
  }

  // The crew's, when the host sets one
  protected setCrew(rawName: unknown): void {
    super.setCrew(rawName);
    this.loadHistory(crewSeenKey(this.room.crew));
  }

  // Everyone seated, including anyone who sits down or signs in while this is loading
  private async loadEveryone(): Promise<void> {
    const loaded = new Set<string>();
    for (;;) {
      const keys = this.room.players.map(personKey).filter((k) => k && !loaded.has(k));
      if (!keys.length) return;
      const found = await this.ctx.seenItems(NUMBERS_ITEMS, keys);
      for (const k of keys) {
        loaded.add(k);
        this.room.seen[k] = [...new Set([...(this.room.seen[k] ?? []), ...(found[k] ?? [])])].slice(0, SEEN_LIMIT);
      }
    }
  }

  private loadHistory(key: string): void {
    if (!key || Object.hasOwn(this.room.seen, key)) return;
    this.room.seen[key] = [];
    this.ctx.later(async () => {
      const found = (await this.ctx.seenItems(NUMBERS_ITEMS, [key]))[key] ?? [];
      const here = this.room.seen[key] ?? [];
      if (Object.hasOwn(this.room.seen, key)) this.room.seen[key] = [...new Set([...here, ...found])].slice(0, SEEN_LIMIT);
      this.ctx.dirty();
    });
  }

  // 👍 / 👎 on the real question, on the result screen; one vote per person, can be changed or taken back
  private rateQuestion(p: Player, raw: unknown): void {
    const room = this.room;
    const numbers = room.numbers;
    const vote = raw === 1 || raw === -1 || raw === 0 ? raw : null;
    const key = personKey(p);
    const item = numbers?.pair.ids?.[0];
    if (room.status !== 'result' || !numbers || !p.inGame || vote === null || !key || !item) return;
    numbers.votes ??= {};
    if ((numbers.votes[p.id] ?? 0) === vote) return;
    if (vote) numbers.votes[p.id] = vote;
    else delete numbers.votes[p.id];
    this.ctx.dirty();
    this.tell(p.id, { t: 'rated', vote });
    this.ctx.later(() => this.ctx.voteItem(NUMBERS_ITEMS, key, item, vote));
  }

  private answer(p: Player, raw: unknown): void {
    const room = this.room;
    const numbers = room.numbers;
    if (room.status !== 'answer' || !numbers || !p.inGame || !this.active(p)
      || this.ctx.now() >= room.deadline || Object.hasOwn(numbers.answers, p.id)) return;
    const value = E.cleanNumberAnswer(raw, numbers.pair);
    if (value === null) return;
    numbers.answers[p.id] = value;
    if (!this.checkAnswers()) this.broadcast();
  }

  private checkAnswers(): boolean {
    const room = this.room;
    if (room.status !== 'answer' || !room.numbers) return false;
    const answers = room.numbers.answers;
    if (!this.inGame().filter(this.active).every((p) => Object.hasOwn(answers, p.id))) return false;
    this.startDiscuss();
    return true;
  }

  private startDiscuss(): void {
    const room = this.room;
    if (room.status !== 'time' && room.status !== 'answer') return;
    this.clearTimers();
    const ms = room.settings.discussSeconds * 1000;
    for (const p of room.players) p.voteNow = false;
    Object.assign(room, { status: 'discuss', deadline: this.ctx.now() + ms });
    this.phaseIn(ms);
    this.broadcast();
  }

  /* ---------- Room chat ---------- */

  // The word a player is holding: theirs, the decoy for a liar who doesn't know, nothing for a liar who knows
  private ownWord(pid: string): string {
    const room = this.room;
    if (pid !== room.liar) return room.word;
    return liarKnows(room.settings) ? '' : room.decoy;
  }

  private chat(p: Player, raw: unknown): void {
    const room = this.room;
    room.chat ??= [];
    const reject = (reason: string) => this.tell(p.id, { t: 'chat-error', reason });
    if (!(E.CHAT_PHASES as string[]).includes(room.status)) return reject('Chat opens again in a moment.');
    const now = this.ctx.now();
    const last = room.chat.findLast((e) => e.pid === p.id);
    if (last && now - last.at < 1000) return reject('Wait a moment before sending again.');
    const text = E.cleanChat(raw);
    if (!text) return reject('Type a message first.');
    // Mid-game, nobody may say their own word (a refusal is based on your own word only, so it tells nobody anything)
    if (p.inGame && room.status !== 'lobby' && room.status !== 'result' && E.chatGivesAway(text, this.ownWord(p.id))) {
      return reject('That gives your word away.');
    }
    const entry: ChatEntry = { id: crypto.randomUUID(), pid: p.id, name: p.name, color: p.color, text, at: now };
    room.chat.push(entry);
    if (room.chat.length > E.CHAT_HISTORY) room.chat.shift();
    this.ctx.dirty();
    for (const viewer of room.players) if (viewer.connected) this.tell(viewer.id, { t: 'chat', entry });
  }

  /* ---------- Voting ---------- */

  private voteNow(p: Player, on: boolean): void {
    const room = this.room;
    if ((room.status !== 'draw' && room.status !== 'discuss') || !p.inGame) return;
    p.voteNow = on;
    if (!this.checkVoteNow()) this.broadcast();
  }

  private voteNowCounts() {
    const voters = this.inGame().filter(this.active);
    return { have: voters.filter((p) => p.voteNow).length, need: E.voteNeeded(voters.length) };
  }

  private checkVoteNow(): boolean {
    const room = this.room;
    if (room.status !== 'draw' && room.status !== 'discuss') return false;
    const { have, need } = this.voteNowCounts();
    if (have >= need && have > 0) {
      this.startVote();
      return true;
    }
    return false;
  }

  private startVote(): void {
    const room = this.room;
    this.clearTimers();
    const voteMs = room.settings.voteSeconds * 1000;
    Object.assign(room, { status: 'vote', votes: {}, strokeSid: null, deadline: this.ctx.now() + voteMs });
    this.phaseIn(voteMs);
    this.broadcast();
  }

  private vote(p: Player, target: unknown): void {
    const room = this.room;
    const t = this.byId(typeof target === 'string' ? target : null);
    if (room.status !== 'vote' || !p.inGame || !t || !t.inGame || p.id === t.id) return;
    room.votes[p.id] = t.id;
    if (!this.checkVotes()) this.broadcast();
  }

  private checkVotes(): boolean {
    const room = this.room;
    if (room.status !== 'vote') return false;
    const voters = this.inGame().filter(this.active);
    if (voters.length && voters.every((p) => room.votes[p.id])) {
      this.closeVote();
      return true;
    }
    return false;
  }

  private closeVote(): void {
    const room = this.room;
    if (room.status !== 'vote') return;
    this.clearTimers();
    room.accused = E.tally(room.votes).accused;
    if (room.accused && room.accused === room.liar && !room.time && !room.numbers) {
      room.status = 'guess';
      room.options = room.choices ?? [room.word];
      room.deadline = this.ctx.now() + E.TIMES.guessMs;
      this.phaseIn(E.TIMES.guessMs);
      this.broadcast();
    } else {
      this.finish(null);
    }
  }

  private guess(pid: string, word: unknown): void {
    const room = this.room;
    if (room.status !== 'guess' || pid !== room.liar || typeof word !== 'string' || !room.options.includes(word)) return;
    this.finish(word);
  }

  private finish(guess: string | null): void {
    const room = this.room;
    if (room.status !== 'vote' && room.status !== 'guess') return;
    this.clearTimers();
    room.guess = guess;
    room.result = E.outcome({ liar: room.liar, accused: room.accused, guess, word: room.word, canSteal: !room.time && !room.numbers });
    const ids = this.inGame().map((p) => p.id);
    room.delta = E.points({ result: room.result, liar: room.liar, votes: room.votes, players: ids });
    for (const p of this.inGame()) p.score += room.delta[p.id] || 0;
    room.status = 'result';
    room.deadline = 0;
    this.ctx.track('game_finished', { result: String(room.result), players: ids.length });
    const liarWon = room.result !== 'caught';
    this.saveGame(this.inGame().map((p) => {
      const isLiar = p.id === room.liar;
      const won = isLiar ? liarWon : !liarWon;
      return reportPlayer(p, 0, won, {
        points: room.delta[p.id] || 0,
        liarGames: isLiar ? 1 : 0,
        liarWins: isLiar && liarWon ? 1 : 0,
        correctVotes: !isLiar && room.votes[p.id] === room.liar ? 1 : 0,
        catches: !isLiar && room.result === 'caught' && room.votes[p.id] === room.liar ? 1 : 0,
        unknowingLiarGames: isLiar && !liarKnows(room.settings) ? 1 : 0,
      });
    }), this.byId(room.liar)?.name ?? null);
    if (!room.time && !room.numbers) this.saveReplay(this.replayPayload(), this.inGame());
    this.broadcast();
  }

  // What a shared replay shows: the drawing (Draw) or the words board (Words), who was who and how it ended.
  // Names and colours only; no player ids. Time and Numbers save no replay.
  private replayPayload() {
    const room = this.room;
    const players = this.inGame();
    const idx = (id: string | null) => { const i = players.findIndex((p) => p.id === id); return i < 0 ? null : i; };
    const words = wordsGame(room.settings);
    return {
      v: 1,
      mode: words ? 'words' : 'draw',
      word: room.word, decoy: room.decoy || undefined, category: room.category,
      liar: idx(room.liar), accused: idx(room.accused), guess: room.guess, result: room.result,
      rounds: E.ROUNDS,
      players: players.map((p) => ({ name: p.name, color: p.color, vote: idx(room.votes[p.id] ?? null), points: room.delta[p.id] || 0 })),
      strokes: words ? [] : thinStrokes(room.strokes.map((s) => ({ p: idx(s.pid), pts: s.pts }))),
      clues: words ? room.clues.map((c) => ({ p: idx(c.pid), round: c.round, text: c.text, passed: c.passed === true })) : [],
    };
  }

  private backToLobby(): void {
    const room = this.room;
    this.clearTimers();
    room.status = 'lobby';
    room.players = room.players.filter((p) => p.connected);
    for (const p of room.players) Object.assign(p, { inGame: false, ready: false, voteNow: false });
    this.broadcast();
  }

  // What everyone may see. The word, the liar and the votes stay hidden until the result.
  protected view(): Msg {
    const room = this.room;
    const now = this.ctx.now();
    const reveal = room.status === 'result';
    const { have, need } = room.status === 'draw' || room.status === 'discuss' ? this.voteNowCounts() : { have: 0, need: 0 };
    const boardRevealed = ['discuss', 'vote', 'result'].includes(room.status);
    // Turn by turn, each stop goes up as soon as it's made
    const timesOut = boardRevealed || (room.status === 'time' && timeTurns(room.settings));
    const numbersOut = boardRevealed ? room.numbers : null;
    const timer = room.status === 'time' && timeTurns(room.settings) ? room.order[room.turn] ?? null : null;
    return {
      t: 'state',
      code: room.code, status: room.status, settings: room.settings, game: room.game, public: room.public,
      category: room.status === 'lobby' ? '' : room.category,
      order: room.order, round: room.round, turn: room.turn,
      drawer: room.status === 'draw' ? room.order[room.turn] : null,
      timer,
      turnStartsIn: room.status === 'draw' || timer ? room.turnStart - now : 0,
      endsIn: room.deadline ? room.deadline - now : 0,
      strokeLive: Boolean(room.strokeSid),
      strokeCount: room.strokes.length,
      clues: room.status === 'lobby' ? [] : room.clues,
      stops: timesOut ? room.stops : {},
      time: reveal && room.time ? room.time : null,
      numbers: numbersOut ? {
        question: numbersOut.pair.q, unit: numbersOut.pair.unit, answers: numbersOut.answers,
        ...(reveal ? { decoy: numbersOut.pair.decoy } : {}),
      } : null,
      voteNowHave: have, voteNowNeed: need,
      players: room.players.map((p) => ({
        id: p.id, name: p.name, color: p.color, isHost: p.isHost, photo: p.photo,
        connected: p.connected, away: p.away, inGame: p.inGame, ready: p.ready, voteNow: p.voteNow,
        voted: Boolean(room.votes[p.id]), started: Boolean(room.started[p.id]) || p.id in room.stops, stopped: p.id in room.stops, score: p.score,
        ...(room.status === 'answer' && room.numbers ? { answered: Object.hasOwn(room.numbers.answers, p.id) } : {}),
      })),
      accused: room.status === 'guess' || reveal ? room.accused : null,
      options: room.status === 'guess' || reveal ? room.options : [],
      liar: reveal ? room.liar : room.status === 'guess' ? room.accused : null,
      replayId: reveal ? room.replayId ?? null : null,
      word: reveal ? room.word : '',
      decoy: reveal ? room.decoy || '' : '',
      votes: reveal ? room.votes : {},
      guess: reveal ? room.guess : null,
      result: reveal ? room.result : null,
      delta: reveal ? room.delta : {},
      crewName: room.crew ? room.crew.name : '',
      crewStatus: room.crewStatus,
    };
  }
}

export const liar: GameModule = {
  id: GAME,
  // Ink arrives in batches (up to ~300 numbers each)
  maxMsgBytes: 16384,
  rate: { perSec: 20, burst: 60 },
  create(ctx: RoomCtx, opts) {
    return new LiarRoom(ctx, {
      code: ctx.code, public: opts.public, status: 'lobby', game: 0, players: [], crew: null, crewStatus: '',
      settings: cleanSettings({}), used: [], usedQuestions: [], seen: {}, liar: null, lastLiar: null, word: '', decoy: '', category: '', order: [], round: 0, turn: 0,
      turnStart: 0, deadline: 0, strokeSid: null, turnStrokes: 0, strokes: [], clues: [], time: null, stops: {}, started: {}, numbers: null,
      votes: {}, options: [], accused: null, guess: null, result: null, delta: {}, replayId: null, chat: [],
    });
  },
  // A game dealt before the liar's choices were picked along with the word
  async upgrade(ctx, snap) {
    const room = snap as Room;
    if (!room.word || room.choices) return;
    room.choices = E.liarOptions(await ctx.liarWords([room.category]), room.category, room.word, () => ctx.random(), E.OPTION_COUNT, room.decoy);
  },
  restore(ctx, snap) {
    const room = snap as Room;
    restoreSeats(ctx, room);
    room.chat ??= [];
    room.usedQuestions ??= [];
    room.seen ??= {};
    room.numbers ??= null;
    return new LiarRoom(ctx, room);
  },
};
