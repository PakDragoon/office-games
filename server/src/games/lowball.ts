import * as E from '../../../web/lowball/js/engine.js';
import type { GameModule, Msg } from '../core/game';
import { type BaseRoom, reportPlayer, restoreSeats, type Seat, SeatRoom } from '../core/seats';

const GAME = 'lowball';
/** A player who dropped this recently still gets a card played for them (a refresh mid-round). */
const GRACE_MS = 10_000;

interface Player extends Seat {
  score: number;
  /** Rounds won (positive pots taken): the tiebreak. */
  prizes: number;
  hand: number[];
  /** The card locked in this round (secret until the reveal), 0 = none yet. */
  pick: number;
}
interface Play { id: string; card: number; auto?: boolean }
interface Round {
  round: number;
  prize: number;
  carry: number;
  pot: number;
  plays: Play[];
  taker: string | null;
  card: number | null;
  outcome: 'won' | 'stuck' | 'rollover' | 'free';
  cancelled: number[];
}
interface Room extends BaseRoom<Player> {
  deck: number[];
  round: number;
  carry: number;
  endsAt: number;
  last: Round | null;
  history: Round[];
  stats: string[];
  winners: string[];
}

class LowballRoom extends SeatRoom<Player, Room> {
  protected readonly gameId = GAME;
  protected readonly maxPlayers = E.MAX_PLAYERS;
  protected perPlayerView = true;

  protected newSeat(base: Seat): Player {
    return { ...base, score: 0, prizes: 0, hand: [], pick: 0 };
  }

  protected remap(oldId: string, newId: string): void {
    const room = this.room;
    for (const r of [...room.history, ...(room.last ? [room.last] : [])]) {
      if (r.taker === oldId) r.taker = newId;
      for (const p of r.plays) if (p.id === oldId) p.id = newId;
    }
    room.winners = room.winners.map((id) => (id === oldId ? newId : id));
  }

  protected hostMessage(_p: Player, msg: Msg): boolean {
    const room = this.room;
    if (msg.t === 'begin') {
      if (room.status === 'lobby' || room.status === 'result') this.begin();
      return true;
    }
    if (msg.t === 'lobby') {
      if (room.status === 'result') {
        room.status = 'lobby';
        this.broadcast();
      }
      return true;
    }
    return false;
  }

  protected playerMessage(p: Player, msg: Msg): void {
    const room = this.room;
    if (msg.t !== 'play' || room.status !== 'pick' || !p.inGame || p.pick) return;
    if (msg.round !== room.round || !E.canPlay(p.hand, msg.card)) return;
    if (this.ctx.now() >= room.endsAt) return;
    p.pick = msg.card as number;
    if (!this.settleIfReady()) this.broadcast();
  }

  protected afterPresence(_p: Player): void {
    // Someone left or went quiet: don't keep the others waiting for them
    if (this.room.status === 'pick' && this.settleIfReady()) return;
  }

  protected gameTimer(name: string): void {
    const room = this.room;
    if (name === 'pick' && room.status === 'pick') this.settle();
    else if (name === 'next' && room.status === 'reveal') this.nextRound();
  }

  private present(p: Player): boolean {
    return p.inGame && (p.connected || this.ctx.now() - p.offlineAt < GRACE_MS);
  }

  private begin(): void {
    const room = this.room;
    const players = room.players.filter((p) => p.connected);
    if (players.length < E.MIN_PLAYERS) {
      this.toHost({ t: 'toast', text: `You need at least ${E.MIN_PLAYERS} players.` });
      return;
    }
    for (const p of players) Object.assign(p, { inGame: true, score: 0, prizes: 0, hand: [...E.HAND], pick: 0 });
    Object.assign(room, {
      players, game: room.game + 1, deck: E.shuffled(E.PRIZES, () => this.ctx.random()), round: 0, carry: 0,
      last: null, history: [], stats: [], winners: [],
    });
    this.ctx.track('game_started', { players: players.length });
    this.nextRound();
  }

  private nextRound(): void {
    const room = this.room;
    if (room.round >= E.ROUNDS) return this.finish();
    if (room.players.filter((p) => p.inGame && p.connected).length < E.MIN_PLAYERS) return this.finish();
    room.round++;
    room.status = 'pick';
    room.last = null;
    for (const p of room.players) p.pick = 0;
    room.endsAt = this.ctx.now() + E.PICK_MS;
    this.ctx.clearTimer('next');
    this.ctx.setTimer('pick', room.endsAt);
    this.broadcast();
  }

  /** Everyone who is here has locked in: reveal now. True when it settled. */
  private settleIfReady(): boolean {
    const waiting = this.room.players.filter((p) => p.inGame && p.connected && !p.away && !p.pick);
    const anyone = this.room.players.some((p) => p.inGame && p.pick);
    if (waiting.length || !anyone) return false;
    this.settle();
    return true;
  }

  private settle(): void {
    const room = this.room;
    const prize = room.deck[room.round - 1];
    const pot = room.carry + prize;
    const plays: Play[] = [];
    for (const p of room.players) {
      if (!this.present(p) && !p.pick) continue;   // left the room: sits this one out
      if (!p.pick) {
        const card = p.hand[Math.floor(this.ctx.random() * p.hand.length)];
        plays.push({ id: p.id, card, auto: true });
      } else {
        plays.push({ id: p.id, card: p.pick });
      }
    }
    for (const play of plays) {
      const p = this.byId(play.id)!;
      p.hand = p.hand.filter((c) => c !== play.card);
      p.pick = 0;
    }
    const res = E.settle(plays, pot);
    const taker = this.byId(res.taker);
    if (taker) {
      taker.score += pot;
      if (res.outcome === 'won') taker.prizes++;
    }
    const round: Round = {
      round: room.round, prize, carry: room.carry, pot, plays: plays.sort((a, b) => a.card - b.card),
      taker: res.taker, card: res.card, outcome: res.outcome as Round['outcome'], cancelled: res.cancelled,
    };
    room.carry = res.outcome === 'rollover' ? pot : 0;
    room.last = round;
    room.history.push(round);
    room.status = 'reveal';
    this.ctx.clearTimer('pick');
    this.ctx.setTimer('next', this.ctx.now() + E.REVEAL_MS);
    this.broadcast();
  }

  private finish(): void {
    const room = this.room;
    const players = this.inGame();
    const places = E.places(players);
    room.winners = players.filter((p) => places.get(p.id) === 1).map((p) => p.id);
    const names = Object.fromEntries(players.map((p) => [p.id, p.name]));
    room.stats = E.funStats(room.history, names);
    room.status = 'result';
    this.ctx.clearTimer('pick');
    this.ctx.clearTimer('next');
    if (room.history.length) {
      const solo = room.winners.length === 1 ? room.winners[0] : null;
      this.saveGame(players.map((p) => {
        const place = places.get(p.id) ?? players.length;
        return reportPlayer(p, place, place === 1, { points: p.score, prizes: p.prizes });
      }), solo ? (this.byId(solo)?.name ?? null) : null);
    }
    this.broadcast();
  }

  protected view(forId: string | null): Msg {
    const room = this.room;
    const me = this.byId(forId);
    const pick = room.status === 'pick';
    const prize = pick ? room.deck[room.round - 1] : room.last?.prize ?? 0;
    return {
      t: 'state',
      code: room.code, public: room.public, status: room.status, game: room.game,
      crew: room.crew, crewStatus: room.crewStatus,
      round: room.round, rounds: E.ROUNDS,
      prize: room.status === 'lobby' ? 0 : prize,
      carry: pick ? room.carry : room.last?.carry ?? 0,
      pot: pick ? room.carry + prize : room.last?.pot ?? 0,
      /** What rolls onto the next prize (shown once the reveal is done). */
      rolling: room.status === 'reveal' ? room.carry : 0,
      endsIn: pick ? Math.max(0, room.endsAt - this.ctx.now()) : 0,
      myPick: pick ? me?.pick || 0 : 0,
      last: room.status === 'reveal' || room.status === 'result' ? room.last : null,
      winners: room.status === 'result' ? room.winners : [],
      stats: room.status === 'result' ? room.stats : [],
      players: room.players.map((p) => ({
        id: p.id, name: p.name, isHost: p.isHost, connected: p.connected, away: p.away, inGame: p.inGame,
        color: p.color, score: p.score, prizes: p.prizes, hand: p.hand, locked: pick && Boolean(p.pick),
      })),
    };
  }
}

export const lowball: GameModule = {
  id: GAME,
  maxMsgBytes: 512,
  rate: { perSec: 4, burst: 12 },
  create(ctx, opts) {
    return new LowballRoom(ctx, {
      code: ctx.code, public: opts.public, status: 'lobby', game: 0, players: [], crew: null, crewStatus: '',
      deck: [], round: 0, carry: 0, endsAt: 0, last: null, history: [], stats: [], winners: [], replayId: null,
    });
  },
  restore(ctx, snap) {
    const room = snap as Room;
    restoreSeats(ctx, room);
    return new LowballRoom(ctx, room);
  },
};
