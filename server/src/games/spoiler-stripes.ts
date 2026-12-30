// Spoiler Stripes: a film as 160 stripes of colour, first scene to last; pick which of three films it is.
// The strips come from D1 (stripe_films). Titles go out with the options, the answer only at the reveal.
// Rules: web/spoiler-stripes/js/engine.js
import * as E from '../../../web/spoiler-stripes/js/engine.js';
import type { GameModule, Msg } from '../core/game';
import { type BaseRoom, reportPlayer, restoreSeats, type Seat, SeatRoom } from '../core/seats';
import { crewKey } from '../db/stats';

const GAME = 'spoiler-stripes';
/** Wrong options remembered: the last three games' worth. */
const SHOWN_MAX = 60;
interface Player extends Seat {
  score: number;
  hits: number;
  pick: number;
  gain: number;
}
interface Choice { id: number; title: string; year: number; source: string }
interface Round { choices: Choice[]; correct: number }
interface Room extends BaseRoom<Player> {
  deck: Round[];
  /** Film id → its colours (base64), for the films in this deck. */
  strips: Record<string, string>;
  round: number;
  endsAt: number;
  request: number;
  hard: boolean;
  /** Seconds to pick a film. Rooms from before this setting have none: 15. */
  seconds?: number;
  /** Films this room has had as answers, oldest first. */
  recent: number[];
  /** Films lately revealed as wrong options, so they aren't the next game's answers. */
  shown?: number[];
}

const personKey = (p: { uid: string | null; guest: string | null }) => (p.uid ? `u:${p.uid}` : p.guest ? `g:${p.guest}` : '');
const crewSeenKey = (crew: { name: string } | null) => {
  const k = crew ? crewKey(crew.name) : '';
  return k ? `c:${k}` : '';
};

class StripesRoom extends SeatRoom<Player, Room> {
  protected readonly gameId = GAME;
  protected readonly maxPlayers = E.MAX_PLAYERS;
  protected perPlayerView = true;

  protected newSeat(base: Seat): Player {
    return { ...base, score: 0, hits: 0, pick: -1, gain: 0 };
  }

  protected hostMessage(_p: Player, msg: Msg): boolean {
    const r = this.room;
    if (msg.t === 'mode') {
      if (r.status === 'lobby' && typeof msg.hard === 'boolean') {
        r.hard = msg.hard;
        this.broadcast();
      }
      return true;
    }
    if (msg.t === 'time') {
      if (r.status === 'lobby' && E.PICK_SECONDS.includes(msg.seconds as number)) {
        r.seconds = msg.seconds as number;
        this.broadcast();
      }
      return true;
    }
    if (msg.t === 'lobby') {
      if (r.status === 'result') {
        r.status = 'lobby';
        this.broadcast();
      }
      return true;
    }
    if (msg.t !== 'begin') return false;
    if (r.status === 'lobby' || r.status === 'result') this.begin();
    return true;
  }

  private get seconds(): number {
    return this.room.seconds ?? E.PICK_SECONDS[0];
  }

  private begin(): void {
    const r = this.room;
    const request = ++r.request;
    this.phase('loading', 12000);
    this.ctx.later(async () => {
      try {
        const keys = [...r.players.filter((p) => p.connected).map(personKey), crewSeenKey(r.crew)].filter(Boolean);
        const seen = keys.length ? await this.ctx.seenItems(GAME, keys) : {};
        const films = await this.ctx.stripeFilms();
        const lists = [[...r.recent].reverse(), ...Object.values(seen).map((ids) => ids.map(Number))];
        const deck = E.deal(films, E.mergeSeen(lists), () => this.ctx.random(), r.hard, r.shown) as Round[];
        const ids = [...new Set(deck.flatMap((q) => q.choices.map((c) => c.id)))];
        const strips = await this.ctx.stripeColours(ids);
        if (ids.some((id) => !strips[id])) throw new Error('missing strips');
        if (r.status !== 'loading' || request !== r.request) return;
        const players = r.players.filter((p) => p.connected);
        if (players.length < E.MIN_PLAYERS) return this.cancel();
        r.deck = deck;
        r.strips = strips;
        const answers = deck.map((q) => q.choices[q.correct].id);
        r.recent = [...r.recent.filter((id) => !answers.includes(id)), ...answers];
        const wrong = deck.flatMap((q) => q.choices.filter((_, i) => i !== q.correct).map((c) => c.id));
        r.shown = [...(r.shown ?? []), ...wrong].slice(-SHOWN_MAX);
        r.players = players.map((p) => this.newSeat({ ...p, inGame: true }));
        r.game++;
        r.round = 0;
        this.ctx.track('game_started', { players: players.length });
        this.next();
      } catch (err) {
        console.error('spoiler-stripes: loading films failed', err);
        if (r.status === 'loading' && request === r.request) this.cancel();
      }
    });
  }

  private cancel(): void {
    this.ctx.clearTimer('phase');
    this.room.status = 'lobby';
    this.toHost({ t: 'toast', text: 'Couldn’t load the films. Try again in a moment.' });
    this.broadcast();
  }

  private phase(status: string, ms: number): void {
    this.room.status = status;
    this.room.endsAt = this.ctx.now() + ms;
    this.ctx.setTimer('phase', this.room.endsAt);
    this.broadcast();
  }

  private next(): void {
    const r = this.room;
    if (r.round >= r.deck.length || !this.inGame().some((p) => p.connected)) return this.finish();
    r.round++;
    for (const p of r.players) Object.assign(p, { pick: -1, gain: 0 });
    this.phase('ready', E.READY_MS);
  }

  protected playerMessage(p: Player, msg: Msg): void {
    const r = this.room;
    if (msg.t !== 'pick' || r.status !== 'pick' || !p.inGame || p.pick !== -1 ||
        msg.game !== r.game || msg.round !== r.round) return;
    const remaining = r.endsAt - this.ctx.now();
    const index = msg.index;
    if (remaining <= 0 || typeof index !== 'number' || !Number.isInteger(index) || index < 0 || index > 2) return;
    p.pick = index;
    if (index === r.deck[r.round - 1].correct) p.gain = E.points(remaining, this.seconds);
    if (this.inGame().every((q) => q.pick >= 0 || !q.connected || q.away)) this.reveal();
    else this.broadcast();
  }

  protected gameTimer(name: string): void {
    if (name !== 'phase') return;
    switch (this.room.status) {
      case 'loading': return this.cancel();
      case 'ready': return this.phase('pick', this.seconds * 1000);
      case 'pick': return this.reveal();
      case 'reveal': return this.next();
    }
  }

  private reveal(): void {
    for (const p of this.inGame()) {
      p.score += p.gain;
      if (p.gain) p.hits++;
    }
    this.phase('reveal', E.REVEAL_MS);
  }

  private finish(): void {
    const r = this.room;
    const players = this.inGame();
    r.status = 'result';
    this.ctx.clearTimer('phase');
    const shown = r.deck.slice(0, r.round).map((q) => String(q.choices[q.correct].id));
    const keys = [...players.map(personKey), crewSeenKey(r.crew)].filter(Boolean);
    if (keys.length && shown.length) this.ctx.later(() => this.ctx.markSeen(GAME, keys, shown));
    // On your own it's practice: counted for you, never as a win
    const together = players.length >= 2;
    const first = players.filter((p) => players.every((q) => q.score <= p.score));
    this.saveGame(players.map((p) => {
      const rank = 1 + players.filter((q) => q.score > p.score).length;
      return reportPlayer(p, rank, together && rank === 1, { points: p.score, correct: p.hits, ...(together ? {} : { solo: 1 }) });
    }), together && first.length === 1 ? first[0].name : null);
    this.broadcast();
  }

  protected view(id: string | null): Msg {
    const r = this.room;
    const row = r.deck[r.round - 1];
    const reveal = r.status === 'reveal';
    const picking = r.status === 'pick';
    const answer = row?.choices[row.correct];
    return {
      t: 'state', hard: r.hard, seconds: this.seconds, code: r.code, public: r.public, status: r.status, game: r.game,
      crew: r.crew, crewStatus: r.crewStatus, round: r.round, rounds: E.ROUNDS,
      endsIn: Math.max(0, r.endsAt - this.ctx.now()),
      // Film ids stay here: they would let someone look the answer up
      ...(picking || reveal ? { strip: r.strips[answer.id], choices: row.choices.map(({ title, year }) => ({ title, year })) } : {}),
      ...(reveal ? { correct: row.correct, source: answer.source, strips: row.choices.map((c) => r.strips[c.id]) } : {}),
      ...(r.status === 'result' ? {
        recap: r.deck.slice(0, r.round).map((q) => {
          const { id: film, title, year } = q.choices[q.correct];
          return { title, year, strip: r.strips[film] };
        }),
      } : {}),
      players: r.players.map((p) => ({
        id: p.id, name: p.name, isHost: p.isHost, connected: p.connected, away: p.away,
        inGame: p.inGame, color: p.color, score: p.score, hits: p.hits, locked: p.pick >= 0,
        ...(reveal || id === p.id ? { pick: p.pick } : {}),
        ...(reveal ? { gain: p.gain } : {}),
      })),
    };
  }
}

export const spoilerStripes: GameModule = {
  id: GAME, maxMsgBytes: 512, rate: { perSec: 4, burst: 12 },
  create(ctx, opts) {
    return new StripesRoom(ctx, {
      code: ctx.code, public: opts.public, status: 'lobby', game: 0, players: [], crew: null, crewStatus: '',
      deck: [], strips: {}, recent: [], hard: false, seconds: E.PICK_SECONDS[0], round: 0, endsAt: 0, request: 0,
    });
  },
  restore(ctx, snap) {
    const room = snap as Room;
    restoreSeats(ctx, room);
    return new StripesRoom(ctx, room);
  },
};
