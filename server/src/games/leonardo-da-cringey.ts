// Leonardo Da Cringey: everyone draws the same word in secret, then a judge marks the drawings.
// The judge is the AI (core/judge.ts), one of the players, or everybody's votes.
// Rules: web/leonardo-da-cringey/js/engine.js
import * as E from '../../../web/leonardo-da-cringey/js/engine.js';
import type { GameModule, Msg } from '../core/game';
import { JUDGE_VERSION, SAVAGE_STYLES, STRICT_STYLES, STYLES, type Verdict } from '../core/judge';
import type { Stroke } from '../core/png';
import { type BaseRoom, reportPlayer, restoreSeats, type Seat, SeatRoom } from '../core/seats';
import { isRudeName } from '../core/util';
import { CHALLENGE_UNITS, DRAWING_UNITS } from '../db/judge';
import { crewKey } from '../db/stats';

const GAME = 'leonardo-da-cringey';
type JudgeKind = 'ai' | 'human' | 'vote';
interface Player extends Seat {
  /** Total marks in tenths. */
  score: number;
  strokes: Stroke[];
  done: boolean;
  /** Which drawing this player voted for (-1: none yet). */
  vote: number;
  /** The drawing this player says deserved to win, after Leonardo's marks (none: undefined). */
  fair?: number;
  challenged: boolean;
  judged: boolean;
  drawn: number;
  bests: number;
  losers: number;
  bribes: number;
  /** Gave the secret code: hosts AI games without limits. Never sent to anyone. */
  pass?: boolean;
}
/** One drawing of the round. `k` is its place in the shuffled pile: all anyone knows until its reveal. */
interface Entry {
  k: number;
  pid: string;
  name: string;
  color: number;
  strokes: Stroke[];
  mark: number | null;
  comment: string;
  bribe: boolean;
  /** Strict only: the faults he counted. */
  faults?: number;
  votes: number;
  best: boolean;
  loser: boolean;
  /** Leonardo's own numbers and whose drawing it is, for the saved round. Never sent to anyone. */
  scores?: Omit<Verdict, 'comment'>;
  owner?: string;
  /** Mona Lisa's answer to a challenge. */
  second?: { asking: boolean; mark: number; comment: string; raised: boolean };
}
interface Framed { round: number; word: string; name: string; color: number; mark: number; loser: boolean; strokes: Stroke[] }
interface Room extends BaseRoom<Player> {
  settings: { judge: JudgeKind; mood: 'savage' | 'strict'; seconds: number };
  round: number;
  rounds: number;
  endsAt: number;
  request: number;
  words: string[];
  choices: string[];
  word: string;
  /** Words this room has had, oldest first. */
  recent: string[];
  used: string[];
  judgeId: string | null;
  entries: Entry[];
  /** Drawings revealed so far (entries are in reveal order by then). */
  shown: number;
  /** This round is put to a vote because the AI judge didn't answer. */
  fainted: boolean;
  gallery: Framed[];
  /** What was booked with the AI for this game and what it used. */
  booking: { host: string; units: number; spent: number; rounds: number; at: number } | null;
}

const personKey = (p: { uid: string | null; guest: string | null }) => (p.uid ? `u:${p.uid}` : p.guest ? `g:${p.guest}` : '');
const crewSeenKey = (crew: { name: string } | null) => {
  const k = crew ? crewKey(crew.name) : '';
  return k ? `c:${k}` : '';
};
const PILE = new Set(['mark', 'vote', 'show', 'board']);

class CringeyRoom extends SeatRoom<Player, Room> {
  protected readonly gameId = GAME;
  protected readonly maxPlayers = E.MAX_PLAYERS;
  protected perPlayerView = true;
  protected challenges: boolean = E.CHALLENGES;

  protected newSeat(base: Seat): Player {
    return { ...base, score: 0, strokes: [], done: false, vote: -1, challenged: false, judged: false, drawn: 0, bests: 0, losers: 0, bribes: 0 };
  }

  protected remap(oldId: string, newId: string): void {
    const r = this.room;
    if (r.judgeId === oldId) r.judgeId = newId;
    for (const e of r.entries) if (e.pid === oldId) e.pid = newId;
  }

  protected seated(p: Player): void {
    const r = this.room;
    if (r.status === 'draw' && this.draws(p)) this.tell(p.id, { t: 'sheet', game: r.game, round: r.round, strokes: p.strokes });
    if (PILE.has(r.status)) this.tell(p.id, this.pile());
    if (r.status === 'result') this.tell(p.id, { t: 'gallery', game: r.game, items: r.gallery });
  }

  protected afterPresence(): void {
    this.checkDone();
  }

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
        if (msg.game !== r.game || msg.round !== r.round) return true;
        if (r.status === 'show' && msg.shown === r.shown) this.showNext();
        else if (r.status === 'board' && !this.asking()) this.next();
        return true;
      case 'stop':
        // With no time limit the host decides when it's enough
        if (r.status === 'draw' && !r.settings.seconds && msg.round === r.round) this.penDown();
        return true;
      default:
        return false;
    }
  }

  private begin(): void {
    const r = this.room;
    const host = r.players.find((p) => p.isHost);
    const count = r.players.filter((p) => p.connected).length;
    const ai = r.settings.judge === 'ai';
    const need = ai ? E.MIN_PLAYERS : E.MIN_WITH_PEOPLE;
    if (count < need) return this.toHost({ t: 'toast', text: `This needs at least ${need} players.` });
    const request = ++r.request;
    this.phase('loading', 15000);
    this.ctx.later(async () => {
      const stale = () => r.status !== 'loading' || request !== r.request;
      let booking: Room['booking'] = null;
      try {
        const seats = r.players.filter((p) => p.connected);
        const keys = [...seats.map(personKey), crewSeenKey(r.crew)].filter(Boolean);
        const seen = keys.length ? await this.ctx.seenItems(GAME, keys) : {};
        const all = await this.ctx.cringeyWords();
        const lists = [[...r.recent].reverse(), ...Object.values(seen)];
        const words = E.dealWords(all, E.mergeSeen(lists), () => this.ctx.random(), E.MAX_PLAYERS * 3) as string[];
        if (words.length < E.MAX_PLAYERS * 3) throw new Error('not enough words');
        if (ai) {
          const units = seats.length * (E.ROUNDS * DRAWING_UNITS + (this.challenges ? CHALLENGE_UNITS : 0));
          const key = (host && personKey(host)) || 'local';
          const at = this.ctx.now();
          const answer = this.ctx.judgeLimits ? await this.ctx.bookJudge(key, units, Boolean(host?.pass)) : 'ok';
          if (answer !== 'ok') {
            if (!stale()) {
              if (answer === 'host' && !host?.uid) this.toHost({ t: 'offer-signin' });
              this.cancel(answer === 'host'
                ? host?.uid ? 'Leonardo judges one game a day per host. He’s back at midnight UTC. Pick a player as judge, or vote.'
                  : 'That was today’s free game with Leonardo. Sign in with Google for one more, pick a player as judge, or vote.'
                : 'Leonardo has judged too much today and needs a rest. Try him again in a few hours. Pick a player as judge, or vote.');
            }
            return;
          }
          booking = { host: key, units, spent: 0, rounds: 0, at };
        }
        const players = r.players.filter((p) => p.connected);
        if (stale() || players.length < need || players.length > seats.length) {
          if (booking) await this.ctx.returnJudge(booking.units, booking.host, booking.at);
          if (!stale()) this.cancel('Somebody came or went. Start again.');
          return;
        }
        Object.assign(r, {
          words, booking, used: [], gallery: [], round: 0, game: r.game + 1, replayId: null,
          rounds: E.roundsFor(r.settings.judge, players.length),
          players: players.map((p) => this.newSeat({ ...p, inGame: true })),
        });
        this.ctx.track('game_started', { players: players.length, judge: r.settings.judge });
        this.next();
      } catch (err) {
        console.error('leonardo-da-cringey: starting failed', err);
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

  private phase(status: string, ms: number): void {
    const r = this.room;
    r.status = status;
    r.endsAt = this.ctx.now() + ms;
    this.ctx.setTimer('phase', r.endsAt + (status === 'draw' ? E.GRACE_MS : 0));
    this.broadcast();
  }

  /* ---------- A round ---------- */

  private draws = (p: Player) => p.inGame && p.id !== this.room.judgeId;

  private next(): void {
    const r = this.room;
    this.hang();
    const here = this.inGame().filter((p) => p.connected);
    const need = r.settings.judge === 'ai' ? E.MIN_PLAYERS : E.MIN_WITH_PEOPLE;
    if (r.round >= r.rounds || here.length < need) return this.finish();
    r.round++;
    Object.assign(r, { entries: [], shown: 0, fainted: false, judgeId: null, word: '' });
    for (const p of r.players) Object.assign(p, { strokes: [], done: false, vote: -1, fair: undefined });
    r.choices = r.words.splice(0, 3);
    if (r.settings.judge !== 'human') return this.setWord(r.choices[0]);
    const judge = here.find((p) => !p.judged) ?? here[0];
    judge.judged = true;
    r.judgeId = judge.id;
    this.phase('word', E.WORD_MS);
  }

  private setWord(word: string): void {
    const r = this.room;
    r.word = word;
    r.used.push(word);
    r.recent = [...r.recent.filter((w) => w !== word), word].slice(-120);
    this.phase('draw', r.settings.seconds ? r.settings.seconds * 1000 : E.OPEN_CAP_MS);
  }

  protected playerMessage(p: Player, msg: Msg): void {
    const r = this.room;
    if (msg.t === 'pass') {
      const ok = this.ctx.judgePass(msg.code);
      p.pass = ok || undefined;
      this.tell(p.id, { t: 'pass', ok });
      this.broadcast();
      return;
    }
    if (!p.inGame || msg.game !== r.game || msg.round !== r.round) return;
    if (r.status === 'word') return this.chooseWord(p, msg);
    if (r.status === 'draw') return this.pen(p, msg);
    if (r.status === 'mark') return this.marks(p, msg);
    if (r.status === 'vote') return this.castVote(p, msg);
    if (r.status === 'board' && msg.t === 'challenge') this.challenge(p);
    if (r.status === 'board' && msg.t === 'fair') this.sayFair(p, msg);
  }

  private chooseWord(p: Player, msg: Msg): void {
    if (msg.t !== 'word' || p.id !== this.room.judgeId) return;
    if (typeof msg.pick === 'number') {
      const word = this.room.choices[msg.pick];
      if (word) this.setWord(word);
      return;
    }
    const word = E.cleanWord(msg.text);
    if (!word) return this.tell(p.id, { t: 'toast', text: 'Type a word people can draw.' });
    if (word.split(/[ -]/).some(isRudeName) || isRudeName(word)) return this.tell(p.id, { t: 'toast', text: 'Even Leonardo won’t say that. Pick another word.' });
    this.setWord(word);
  }

  private pen(p: Player, msg: Msg): void {
    if (!this.draws(p)) return;
    switch (msg.t) {
      case 'stroke': {
        // Not broadcast: nobody sees a drawing before the pens are down. The presence check saves the room every 3 s.
        if (p.strokes.length >= E.MAX_STROKES) return;
        const stroke = E.cleanStroke(msg.s, E.MAX_POINTS - E.points(p.strokes)) as Stroke | null;
        if (stroke) p.strokes.push(stroke);
        this.ctx.dirty();
        return;
      }
      case 'undo':
        E.undo(p.strokes);
        this.ctx.dirty();
        return;
      case 'clear':
        p.strokes = [];
        this.ctx.dirty();
        return;
      case 'done':
        if (typeof msg.on !== 'boolean' || msg.on === p.done) return;
        p.done = msg.on;
        this.broadcast();
        this.checkDone();
        return;
      default:
    }
  }

  private checkDone(): void {
    const r = this.room;
    if (r.status === 'draw') {
      const busy = this.inGame().filter((p) => this.draws(p) && this.active(p));
      if (busy.length && busy.every((p) => p.done)) this.penDown();
    } else if (r.status === 'vote') this.checkVotes();
  }

  /** Time is up: gather the drawings into a shuffled pile and give it to the judge. */
  private penDown(): void {
    const r = this.room;
    const drawers = this.inGame().filter((p) => this.draws(p) && (p.connected || p.strokes.length));
    const pile = drawers.map((p) => ({ at: this.ctx.random(), p })).sort((a, b) => a.at - b.at);
    r.entries = pile.map(({ p }, k) => ({
      k, pid: p.id, name: p.name, color: p.color, strokes: p.strokes, owner: personKey(p),
      mark: null, comment: '', bribe: false, votes: 0, best: false, loser: false,
    }));
    for (const e of r.entries) {
      if (!E.isBlank(e.strokes)) this.byId(e.pid)!.drawn++;
    }
    for (const p of r.players) p.strokes = [];
    if (!r.entries.some((e) => !E.isBlank(e.strokes))) {
      for (const e of r.entries) Object.assign(e, { mark: 0, comment: 'A blank page. Finally, somebody who knows their limits.' });
      return this.reveal();
    }
    if (r.settings.judge === 'ai') return this.askLeonardo();
    this.tellAll(this.pile());
    if (r.settings.judge === 'human') return this.phase('mark', E.MARK_MS);
    this.phase('vote', E.VOTE_MS);
  }

  private askLeonardo(): void {
    const r = this.room;
    const request = ++r.request;
    const { word } = r;
    const jobs = r.entries.filter((e) => !E.isBlank(e.strokes));
    for (const e of r.entries) if (!jobs.includes(e)) Object.assign(e, { mark: 0, comment: 'A blank page. My favourite of your works so far.' });
    if (r.booking) r.booking.spent += jobs.length * DRAWING_UNITS;
    this.phase('judging', E.JUDGING_MS);
    const { mood } = r.settings;
    const styles = mood === 'strict' ? STRICT_STYLES : SAVAGE_STYLES;
    const from = Math.floor(this.ctx.random() * STYLES.length);
    this.ctx.later(async () => {
      let answers;
      try {
        answers = await Promise.all(jobs.map((e, i) => this.ctx.judgeArt(mood, word, e.strokes, styles[(from + i) % styles.length])));
      } catch (err) {
        console.error('leonardo-da-cringey: the judge failed', err);
      }
      if (r.status !== 'judging' || request !== r.request) return;
      if (!answers) return this.faint();
      jobs.forEach((e, i) => {
        const { comment, ...scores } = answers[i];
        Object.assign(e, { mark: E.aiMark(scores, scores.bribe), comment, scores, faults: scores.faults, bribe: scores.bribe });
      });
      if (r.booking) r.booking.rounds++;
      this.reveal();
    });
  }

  /** The AI didn't answer: the players vote, or with two players the round counts for nothing. */
  private faint(): void {
    const r = this.room;
    r.request++;
    r.fainted = true;
    for (const e of r.entries) Object.assign(e, { mark: null, comment: '', bribe: false });
    if (r.entries.length >= E.MIN_WITH_PEOPLE) {
      this.tellAll(this.pile());
      return this.phase('vote', E.VOTE_MS);
    }
    for (const e of r.entries) Object.assign(e, { mark: 0, comment: 'Leonardo fainted before he could say anything.' });
    this.reveal();
  }

  /** The human judge's marks, 0–10 for each drawing, all at once. */
  private marks(p: Player, msg: Msg): void {
    const r = this.room;
    if (msg.t !== 'marks' || p.id !== r.judgeId || !Array.isArray(msg.marks) || msg.marks.length !== r.entries.length) return;
    if (!msg.marks.every((m) => typeof m === 'number' && Number.isInteger(m) && m >= 0 && m <= 10)) return;
    for (const e of r.entries) e.mark = (msg.marks[e.k] as number) * 10;
    this.reveal();
  }

  private castVote(p: Player, msg: Msg): void {
    const r = this.room;
    const e = r.entries.find((x) => x.k === msg.k);
    if (msg.t !== 'vote' || !e || e.pid === p.id || p.vote === e.k) return;
    p.vote = e.k;
    this.broadcast();
    this.checkVotes();
  }

  private checkVotes(): void {
    const voters = this.inGame().filter((p) => this.active(p));
    if (voters.length && voters.every((p) => p.vote >= 0)) this.countVotes();
  }

  private countVotes(): void {
    const r = this.room;
    const votes = this.inGame().filter((p) => p.vote >= 0);
    for (const e of r.entries) {
      e.votes = votes.filter((p) => p.vote === e.k).length;
      e.mark = E.voteMark(e.votes, votes.filter((p) => p.id !== e.pid).length);
    }
    this.reveal();
  }

  /* ---------- The reveal ---------- */

  /** Marks are in: show the drawings one by one, worst first. */
  private reveal(): void {
    const r = this.room;
    r.request++;
    for (const e of r.entries) e.mark ??= 50;   // a judge who never answered
    r.entries.sort((a, b) => a.mark! - b.mark! || a.k - b.k);
    this.tellAll(this.pile());
    r.shown = 0;
    this.showNext();
  }

  private showNext(): void {
    const r = this.room;
    if (r.shown >= r.entries.length) return this.board();
    r.shown++;
    this.phase('show', E.SHOW_MS);
  }

  private board(): void {
    const r = this.room;
    this.crown();
    for (const e of r.entries) {
      const p = this.byId(e.pid);
      if (!p) continue;
      p.score += e.mark!;
      if (e.bribe) p.bribes++;
    }
    this.phase('board', E.BOARD_MS);
  }

  private crown(): void {
    const { entries } = this.room;
    const flags = E.extremes(entries.map((e) => e.mark!));
    entries.forEach((e, i) => Object.assign(e, flags[i]));
  }

  /** The drawings this player may choose between: not their own, not a blank page. Too few to mean anything: none. */
  private fairChoices(p: Player | undefined): number[] {
    const r = this.room;
    if (!p?.inGame || r.status !== 'board' || r.settings.judge !== 'ai' || r.fainted) return [];
    const others = r.entries.filter((e) => e.pid !== p.id && e.scores).map((e) => e.k);
    return others.length >= E.MIN_CHOICES ? others : [];
  }

  /** "This one deserved to win": changes no marks, only teaches the judge. */
  private sayFair(p: Player, msg: Msg): void {
    if (!this.fairChoices(p).includes(msg.k as number) || p.fair === msg.k) return;
    p.fair = msg.k as number;
    this.broadcast();
  }

  /** Keep a round Leonardo judged, with the players' picks (db/rounds.ts). */
  private keep(): void {
    const r = this.room;
    if (r.settings.judge !== 'ai' || r.fainted) return;
    const drawn = r.entries.filter((e) => e.scores);
    if (drawn.length < 2 || drawn.some((e) => !e.owner)) return;   // without an owner "Delete my data" couldn't find it
    const picks = this.inGame().filter((p) => p.fair !== undefined)
      .map((p): [number, number] => [drawn.find((e) => e.pid === p.id)?.k ?? -1, p.fair!]);
    const round = {
      word: r.word, mood: r.settings.mood, judge: JUDGE_VERSION, picks,
      drawings: drawn.map((e) => ({ k: e.k, player: e.owner!, strokes: e.strokes, scores: e.scores!, mark: e.mark!, comment: e.comment })),
    };
    this.ctx.later(() => this.ctx.saveRound(round).catch((err) => console.error('leonardo-da-cringey: saving a round failed', err)));
  }

  private asking = () => this.room.entries.some((e) => e.second?.asking);

  /** Once a game: ask the second judge about your own drawing. Her mark can only help. */
  private challenge(p: Player): void {
    const r = this.room;
    const e = r.entries.find((x) => x.pid === p.id);
    if (!this.challenges || r.settings.judge !== 'ai' || r.fainted || !e || e.second || p.challenged || E.isBlank(e.strokes)) return;
    p.challenged = true;
    e.second = { asking: true, mark: 0, comment: '', raised: false };
    if (r.booking) r.booking.spent += CHALLENGE_UNITS;
    const { game, round, word } = r;
    this.phase('board', Math.max(r.endsAt - this.ctx.now(), E.BOARD_MS));
    this.ctx.later(async () => {
      let answer;
      try {
        answer = await this.ctx.judgeArt('second', word, e.strokes, STYLES[Math.floor(this.ctx.random() * STYLES.length)]);
      } catch (err) {
        console.error('leonardo-da-cringey: the second judge failed', err);
      }
      const now = r.entries.find((x) => x.k === e.k);
      if (r.game !== game || r.round !== round || r.status !== 'board' || !now?.second?.asking) return;
      const seat = this.byId(now.pid);
      if (!answer) {
        // Not the player's fault: the challenge is theirs to use again
        now.second = undefined;
        if (seat) {
          seat.challenged = false;
          this.tell(seat.id, { t: 'toast', text: 'Mona Lisa isn’t answering. Your challenge is still yours.' });
        }
      } else {
        const mark = E.aiMark({ ...answer, faults: now.faults }, now.bribe);   // the same faults and the same bribe count for her
        const after = E.secondMark(now.mark!, mark);
        now.second = { asking: false, mark, comment: answer.comment, raised: after > now.mark! };
        if (seat) seat.score += after - now.mark!;
        now.mark = after;
        this.crown();
      }
      this.phase('board', Math.max(r.endsAt - this.ctx.now(), 10000));
    });
  }

  protected gameTimer(name: string): void {
    if (name !== 'phase') return;
    const r = this.room;
    switch (r.status) {
      case 'loading': return this.cancel('Couldn’t start the game. Try again in a moment.');
      case 'word': return this.setWord(r.choices[0]);
      case 'draw': return this.penDown();
      case 'judging': return this.faint();
      case 'mark': return this.reveal();
      case 'vote': return this.countVotes();
      case 'show': return this.showNext();
      case 'board':
        for (const e of r.entries) if (e.second?.asking) e.second = undefined;
        return this.next();
    }
  }

  /** Called as a round ends for good: hang its best and worst in the gallery. */
  private hang(): void {
    const r = this.room;
    if (r.status !== 'board') return;
    this.keep();
    const best = r.entries.filter((e) => e.best);
    const loser = r.entries.filter((e) => e.loser);
    for (const e of best) this.byId(e.pid) && this.byId(e.pid)!.bests++;
    for (const e of loser) this.byId(e.pid) && this.byId(e.pid)!.losers++;
    for (const e of [...best.slice(0, 1), ...loser.slice(0, 1)]) {
      if (E.isBlank(e.strokes)) continue;
      r.gallery.push({ round: r.round, word: r.word, name: e.name, color: e.color, mark: e.mark!, loser: e.loser, strokes: e.strokes });
    }
  }

  private finish(): void {
    const r = this.room;
    const players = this.inGame();
    r.status = 'result';
    r.judgeId = null;
    this.ctx.clearTimer('phase');
    const keys = [...players.map(personKey), crewSeenKey(r.crew)].filter(Boolean);
    const used = [...r.used];
    if (keys.length && used.length) this.ctx.later(() => this.ctx.markSeen(GAME, keys, used));
    this.settle();
    const first = players.filter((p) => players.every((q) => q.score <= p.score));
    const scored = first.length > 0 && first[0].score > 0;
    this.saveGame(players.map((p) => {
      const rank = 1 + players.filter((q) => q.score > p.score).length;
      return reportPlayer(p, rank, scored && rank === 1, {
        marks: p.score, drawings: p.drawn, masterpieces: p.bests, monaLosers: p.losers, bribes: p.bribes,
      });
    }), scored && first.length === 1 ? first[0].name : null);
    this.tellAll({ t: 'gallery', game: r.game, items: r.gallery });
    this.broadcast();
  }

  /** Give back the AI units this game didn't use. */
  private settle(): void {
    const b = this.room.booking;
    this.room.booking = null;
    if (b) this.ctx.later(() => this.ctx.returnJudge(b.units - b.spent, b.rounds ? null : b.host, b.at));
  }

  /** The drawings themselves: big, so sent once instead of with every update. No names until their reveal. */
  private pile(): Msg {
    const r = this.room;
    return { t: 'pile', game: r.game, round: r.round, items: [...r.entries].sort((a, b) => a.k - b.k).map((e) => e.strokes) };
  }

  protected view(id: string | null): Msg {
    const r = this.room;
    const board = r.status === 'board';
    const open = r.status === 'show' ? r.entries.slice(0, r.shown) : board ? r.entries : [];
    const mine = r.entries.find((e) => e.pid === id);
    const self = this.byId(id);
    const choices = this.fairChoices(self);
    return {
      t: 'state', code: r.code, public: r.public, status: r.status, game: r.game, crew: r.crew, crewStatus: r.crewStatus,
      settings: r.settings,
      round: r.round, rounds: r.rounds, endsIn: Math.max(0, r.endsAt - this.ctx.now()), judge: r.judgeId, fainted: r.fainted,
      ...(r.status === 'word' && id === r.judgeId ? { choices: r.choices } : {}),
      ...(!['lobby', 'loading', 'word', 'result'].includes(r.status) ? { word: r.word } : {}),
      ...(r.status === 'mark' || r.status === 'vote' ? { count: r.entries.length, mine: mine?.k ?? -1, vote: self?.vote ?? -1 } : {}),
      ...(open.length ? { shown: r.shown, count: r.entries.length, entries: open.map(({ strokes: _s, scores: _n, owner: _o, ...e }) => e) } : {}),
      ...(board ? { fairChoices: choices, fair: self?.fair ?? -1, canChallenge: Boolean(this.challenges && r.settings.judge === 'ai' && !r.fainted && self && !self.challenged && mine && !mine.second && !E.isBlank(mine.strokes)) } : {}),
      players: r.players.map((p) => ({
        id: p.id, name: p.name, isHost: p.isHost, connected: p.connected, away: p.away, inGame: p.inGame, color: p.color,
        score: p.score, done: r.status === 'vote' ? p.vote >= 0 : p.done, bests: p.bests, losers: p.losers, drawn: p.drawn,
      })),
    };
  }
}

export const daCringey: GameModule = {
  id: GAME, maxMsgBytes: 9000, rate: { perSec: 12, burst: 60 },
  create(ctx, opts) {
    return new CringeyRoom(ctx, {
      code: ctx.code, public: opts.public, status: 'lobby', game: 0, players: [], crew: null, crewStatus: '',
      settings: { ...E.DEFAULTS } as Room['settings'], round: 0, rounds: E.ROUNDS, endsAt: 0, request: 0, words: [], choices: [], word: '',
      recent: [], used: [], judgeId: null, entries: [], shown: 0, fainted: false, gallery: [], booking: null,
    });
  },
  restore(ctx, snap) {
    const room = snap as Room;
    room.settings = E.cleanSettings(room.settings) as Room['settings'];   // rooms from before moods
    restoreSeats(ctx, room);
    return new CringeyRoom(ctx, room);
  },
};
