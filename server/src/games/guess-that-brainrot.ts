import * as E from '../../../web/guess-that-brainrot/js/engine.js';
import type { GameModule, Msg } from '../core/game';
import { type BaseRoom, reportPlayer, restoreSeats, type Seat, SeatRoom } from '../core/seats';

const GAME = 'guess-that-brainrot';
interface Player extends Seat {
  score: number;
  hits: number;
  pick: number;
  gain: number;
}
interface Round {
  clip: string;
  choices: Array<{ photo: string; alt: string; focus?: string }>;
  correct: number;
  label: string;
}
interface Room extends BaseRoom<Player> {
  deck: Round[];
  round: number;
  endsAt: number;
  request: number;
  catsOnly: boolean;
  hard: boolean;
  recent: string[];
}

class BrainrotRoom extends SeatRoom<Player, Room> {
  protected readonly gameId = GAME;
  protected readonly maxPlayers = E.MAX_PLAYERS;
  protected perPlayerView = true;

  protected newSeat(base: Seat): Player {
    return { ...base, score: 0, hits: 0, pick: -1, gain: 0 };
  }

  protected hostMessage(_p: Player, msg: Msg): boolean {
    const r = this.room;
    if (msg.t === 'mode' && r.status === 'lobby') {
      if (typeof msg.catsOnly === 'boolean') r.catsOnly = msg.catsOnly;
      if (typeof msg.hard === 'boolean') r.hard = msg.hard;
      this.broadcast();
      return true;
    }
    if (msg.t === 'lobby' && r.status === 'result') {
      r.status = 'lobby';
      this.broadcast();
      return true;
    }
    if (msg.t !== 'begin' || !['lobby', 'result'].includes(r.status)) return false;
    if (r.players.filter(p => p.connected).length < E.MIN_PLAYERS) {
      this.toHost({ t: 'toast', text: 'You need two players.' });
      return true;
    }
    const request = ++r.request;
    this.phase('loading', 12000);
    this.ctx.later(async () => {
      try {
        const rows = await this.ctx.brainrotClips();
        if (r.status !== 'loading' || request !== r.request) return;
        const players = r.players.filter(p => p.connected);
        if (players.length < E.MIN_PLAYERS) return this.cancel();
        const previous = r.recent ?? r.deck.map(q => q.clip);
        r.deck = E.deal(rows, previous, () => this.ctx.random(), r.catsOnly, r.hard);
        r.recent = E.remember(previous, r.deck);
        r.players = players.map(p => this.newSeat({ ...p, inGame: true }));
        r.game++;
        r.round = 0;
        this.ctx.track('game_started', { players: players.length });
        this.next();
      } catch {
        if (r.status === 'loading' && request === r.request) this.cancel();
      }
    });
    return true;
  }

  private cancel() {
    this.ctx.clearTimer('phase');
    this.room.status = 'lobby';
    this.toHost({ t: 'toast', text: 'Couldn’t start. Check that two players and enough clips are available.' });
    this.broadcast();
  }

  private phase(status: string, ms: number) {
    this.room.status = status;
    this.room.endsAt = this.ctx.now() + ms;
    this.ctx.setTimer('phase', this.room.endsAt);
    this.broadcast();
  }

  private next() {
    const r = this.room;
    if (r.round >= E.ROUNDS || this.inGame().filter(p => p.connected).length < 2) return this.finish();
    r.round++;
    for (const p of r.players) Object.assign(p, { pick: -1, gain: 0 });
    this.phase('ready', 2000);
  }

  protected playerMessage(p: Player, msg: Msg): void {
    const r = this.room;
    if (msg.t !== 'pick' || r.status !== 'pick' || !p.inGame || p.pick !== -1 ||
        msg.game !== r.game || msg.round !== r.round) return;
    const remaining = r.endsAt - this.ctx.now();
    const index = msg.index;
    if (remaining <= 0 || typeof index !== 'number' || !Number.isInteger(index) || index < 0 || index > 2) return;
    p.pick = index;
    if (index === r.deck[r.round - 1].correct) p.gain = E.points(remaining);
    if (this.inGame().every(q => q.pick >= 0 || !q.connected || q.away)) this.reveal();
    else this.broadcast();
  }

  protected gameTimer(name: string): void {
    if (name !== 'phase') return;
    switch (this.room.status) {
      case 'loading': return this.cancel();
      case 'ready': return this.phase('pick', E.PICK_MS);
      case 'pick': return this.reveal();
      case 'reveal': return this.next();
    }
  }

  private reveal() {
    for (const p of this.inGame()) {
      p.score += p.gain;
      if (p.gain) p.hits++;
    }
    this.phase('reveal', 3500);
  }

  private finish() {
    const players = this.inGame();
    this.room.status = 'result';
    this.ctx.clearTimer('phase');
    const first = players.filter(p => players.every(q => q.score <= p.score));
    this.saveGame(players.map(p => {
      const rank = 1 + players.filter(q => q.score > p.score).length;
      return reportPlayer(p, rank, rank === 1, { points: p.score, correct: p.hits });
    }), first.length === 1 ? first[0].name : null);
    this.broadcast();
  }

  protected view(id: string | null): Msg {
    const r = this.room;
    const row = r.deck[r.round - 1];
    const reveal = r.status === 'reveal';
    const picking = r.status === 'pick';
    return {
      t: 'state', catsOnly: !!r.catsOnly, hard: !!r.hard, code: r.code, public: r.public, status: r.status, game: r.game,
      crew: r.crew, crewStatus: r.crewStatus, round: r.round, rounds: E.ROUNDS,
      endsIn: Math.max(0, r.endsAt - this.ctx.now()),
      ...(r.status === 'ready' || picking || reveal ? { clip: row.clip } : {}),
      ...(r.status === 'ready' ? { preload: row.choices.map(c => c.photo) } : {}),
      ...(picking || reveal ? { choices: row.choices } : {}),
      ...(reveal ? { correct: row.correct, label: row.label } : {}),
      players: r.players.map(p => ({
        id: p.id, name: p.name, isHost: p.isHost, connected: p.connected, away: p.away,
        inGame: p.inGame, color: p.color, score: p.score, hits: p.hits, locked: p.pick >= 0,
        ...(reveal || id === p.id ? { pick: p.pick } : {}),
        ...(reveal ? { gain: p.gain } : {}),
      })),
    };
  }
}

export const brainrot: GameModule = {
  id: GAME, maxMsgBytes: 512, rate: { perSec: 4, burst: 12 },
  create(ctx, opts) {
    return new BrainrotRoom(ctx, {
      code: ctx.code, public: opts.public, status: 'lobby', game: 0, players: [], crew: null, crewStatus: '',
      deck: [], recent: [], catsOnly: false, hard: false, round: 0, endsAt: 0, request: 0,
    });
  },
  restore(ctx, snap) {
    const room = snap as Room;
    restoreSeats(ctx, room);
    return new BrainrotRoom(ctx, room);
  },
};
