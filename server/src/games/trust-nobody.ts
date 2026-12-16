import * as E from '../../../web/trust-nobody/js/engine.js';
import type { GameModule, Msg, TrustRound } from '../core/game';
import { type BaseRoom, reportPlayer, restoreSeats, type Seat, SeatRoom } from '../core/seats';
import { cleanName } from '../core/util';

const GAME = 'trust-nobody';
interface Player extends Seat {
  score: number;
  pick: number;
  report: number;
  locked: boolean;
  gain: number;
}
interface Room extends BaseRoom<Player> {
  deck: TrustRound[];
  round: number;
  endsAt: number;
  routes: Array<{ seats: number; cash: number }>;
  chat: Array<{ name: string; text: string }>;
  counts: number[];
}

class TrustRoom extends SeatRoom<Player, Room> {
  protected readonly gameId = GAME;
  protected readonly maxPlayers = E.MAX_PLAYERS;
  protected perPlayerView = true;

  protected newSeat(base: Seat): Player {
    return { ...base, score: 0, pick: 0, report: 0, locked: false, gain: 0 };
  }

  protected hostMessage(_p: Player, msg: Msg): boolean {
    const r = this.room;
    if (msg.t === 'lobby' && r.status === 'result') {
      r.status = 'lobby';
      this.broadcast();
      return true;
    }
    if (msg.t !== 'begin' || !['lobby', 'result'].includes(r.status)) return false;
    if (r.players.filter(p => p.connected).length < E.MIN_PLAYERS) {
      this.toHost({ t: 'toast', text: 'You need four players.' });
      return true;
    }
    this.phase('loading', 12);
    this.ctx.later(async () => {
      try {
        const rows = await this.ctx.trustRounds();
        if (r.status !== 'loading') return;
        const players = r.players.filter(p => p.connected);
        if (players.length < E.MIN_PLAYERS) return this.cancel();
        r.deck = E.deal(rows, () => this.ctx.random());
        r.players = players.map(p => this.newSeat({ ...p, inGame: true }));
        r.game++;
        r.round = 0;
        this.ctx.track('game_started', { players: players.length });
        this.next();
      } catch {
        if (r.status === 'loading') this.cancel();
      }
    });
    return true;
  }

  private cancel() {
    this.ctx.clearTimer('phase');
    this.room.status = 'lobby';
    this.toHost({ t: 'toast', text: 'Couldn’t start. Check the players and try again.' });
    this.broadcast();
  }

  private phase(status: string, seconds: number) {
    this.room.status = status;
    this.room.endsAt = this.ctx.now() + seconds * 1000;
    this.ctx.setTimer('phase', this.room.endsAt);
    this.broadcast();
  }

  private next() {
    const r = this.room;
    const active = this.inGame().filter(p => p.connected).length;
    if (r.round === E.ROUNDS || active < 2) return this.finish();
    const row = r.deck[r.round++];
    r.routes = E.rides(row, active, () => this.ctx.random());
    r.chat = [];
    r.counts = [];
    for (const p of r.players) Object.assign(p, { pick: 0, report: 0, locked: false, gain: 0 });
    if (row.rule === 'quiet') this.phase('pick', 10);
    else this.phase('talk', 30);
  }

  protected playerMessage(p: Player, msg: Msg): void {
    const r = this.room;
    if (!p.inGame || msg.game !== r.game || msg.round !== r.round || this.ctx.now() >= r.endsAt) return;
    if (msg.t === 'chat' && r.status === 'talk' && typeof msg.text === 'string') {
      const text = cleanName(msg.text, 100);
      if (text) {
        r.chat = [...r.chat.slice(-19), { name: p.name, text }];
        this.broadcast();
      }
      return;
    }
    if (msg.t !== 'ride' || msg.phase !== r.status || !['pick', 'switch'].includes(r.status) || p.locked) return;
    const valid = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && !!r.routes[n - 1]?.seats;
    if (!valid(msg.pick)) return;
    if (r.deck[r.round - 1].rule === 'snitch') {
      if (!valid(msg.report)) return;
      p.report = msg.report;
    }
    p.pick = msg.pick;
    p.locked = true;
    if (this.inGame().every(q => q.locked || !q.connected || q.away)) this.resolve();
    else this.broadcast();
  }

  protected gameTimer(name: string): void {
    if (name !== 'phase') return;
    switch (this.room.status) {
      case 'loading': return this.cancel();
      case 'talk': return this.phase('pick', 10);
      case 'pick': case 'switch': return this.resolve();
      case 'reveal': return this.next();
    }
  }

  private resolve() {
    const r = this.room;
    const players = this.inGame();
    const rule = r.deck[r.round - 1].rule;
    if (r.status === 'pick' && rule === 'switch') {
      r.counts = E.counts(players);
      for (const p of players) p.locked = false;
      return this.phase('switch', 8);
    }
    const gains = E.settle(rule, r.routes, players);
    players.forEach((p, i) => {
      p.gain = gains[i];
      p.score += p.gain;
    });
    this.phase('reveal', 7);
  }

  private finish() {
    const players = this.inGame();
    this.room.status = 'result';
    this.ctx.clearTimer('phase');
    const first = players.filter(p => players.every(q => q.score <= p.score));
    this.saveGame(players.map(p => {
      const rank = 1 + players.filter(q => q.score > p.score).length;
      return reportPlayer(p, rank, rank === 1, { points: p.score });
    }), first.length === 1 ? first[0].name : null);
    this.broadcast();
  }

  protected view(id: string | null): Msg {
    const r = this.room;
    const row = r.deck[r.round - 1];
    const reveal = r.status === 'reveal';
    return {
      t: 'state', code: r.code, public: r.public, status: r.status, game: r.game,
      crew: r.crew, crewStatus: r.crewStatus, round: r.round, rounds: E.ROUNDS,
      endsIn: Math.max(0, r.endsAt - this.ctx.now()), chat: r.chat, routes: r.routes,
      rule: row?.rule, title: row?.title, hint: row?.hint, counts: r.counts,
      players: r.players.map(p => ({
        id: p.id, name: p.name, isHost: p.isHost, connected: p.connected, away: p.away,
        inGame: p.inGame, color: p.color, score: p.score, locked: p.locked,
        ...(reveal || id === p.id ? { pick: p.pick, report: p.report, gain: p.gain } : {}),
      })),
    };
  }
}

export const trustNobody: GameModule = {
  id: GAME, maxMsgBytes: 768, rate: { perSec: 4, burst: 12 },
  create(ctx, opts) {
    return new TrustRoom(ctx, {
      code: ctx.code, public: opts.public, status: 'lobby', game: 0, players: [], crew: null, crewStatus: '',
      deck: [], round: 0, endsAt: 0, routes: [], chat: [], counts: [],
    });
  },
  restore(ctx, snap) {
    const room = snap as Room;
    restoreSeats(ctx, room);
    return new TrustRoom(ctx, room);
  },
};
