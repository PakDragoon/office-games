import * as E from '../../../web/pecking-order/js/engine.js';
import type { GameModule, Msg } from '../core/game';
import { type BaseRoom, reportPlayer, restoreSeats, type Seat, SeatRoom } from '../core/seats';
import type { PeckingCategory } from '../db/decks';

const GAME = 'pecking-order';
type Mark = 'exact' | 'near' | 'miss';
type Deck = 'mix' | 'pk' | 'world';

interface Item { name: string; value: number; label: string }
interface Result { order: number[]; locked: boolean; points: number; marks: Mark[]; perfect: boolean }
interface Player extends Seat {
  score: number;
  /** This round's order (item ids, top to bottom). Private until the reveal. */
  order: number[];
  locked: boolean;
  lockedAt: number;
  /** Sent an order or locked in this round (counts toward the fun stats). */
  touched: boolean;
  last: Result | null;
  perfects: number;
  exacts: number;
  lockMs: number[];
  best: { points: number; prompt: string };
}
interface LogRound {
  prompt: string;
  cmp: string;
  /** Item names in the right order. */
  names: string[];
  points: number[];
  /** For each player who took part: where they put each item of `names`. */
  picks: { id: string; pos: number[] }[];
}
interface Room extends BaseRoom<Player> {
  rounds: number;
  deck: Deck;
  round: number;
  prompt: string;
  ends: [string, string];
  note: string;
  cmp: string;
  items: Item[];
  answer: number[];
  startedAt: number;
  endsAt: number;
  nextAt: number;
  used: string[];
  /** This game's categories, one per round, copied from D1 when it starts so a data change can't shift it. */
  plan: PeckingCategory[];
  log: LogRound[];
  stats: string[];
}

const freshRound = (): Pick<Player, 'order' | 'locked' | 'lockedAt' | 'touched' | 'last'> => ({
  order: [...Array(E.ITEMS).keys()], locked: false, lockedAt: 0, touched: false, last: null,
});
const freshGame = (): Pick<Player, 'score' | 'perfects' | 'exacts' | 'lockMs' | 'best'> => ({
  score: 0, perfects: 0, exacts: 0, lockMs: [], best: { points: -1, prompt: '' },
});

class PeckingOrderRoom extends SeatRoom<Player, Room> {
  protected readonly gameId = GAME;
  protected readonly maxPlayers = E.MAX_PLAYERS;
  protected perPlayerView = true;
  private random = () => this.ctx.random();
  /** Categories are on their way from D1. Not saved: after a restart the host simply taps Start again. */
  private loading = false;

  protected newSeat(base: Seat): Player {
    return { ...base, ...freshGame(), ...freshRound() };
  }

  protected remap(oldId: string, newId: string): void {
    for (const round of this.room.log) {
      for (const pick of round.picks) if (pick.id === oldId) pick.id = newId;
    }
  }

  protected hostMessage(_player: Player, msg: Msg): boolean {
    const room = this.room;
    switch (msg.t) {
      case 'settings':
        if (room.status !== 'lobby' || this.loading) return true;
        if (typeof msg.rounds === 'number' && E.ROUND_CHOICES.includes(msg.rounds)) room.rounds = msg.rounds;
        if (typeof msg.deck === 'string' && E.DECKS.includes(msg.deck)) room.deck = msg.deck as Deck;
        this.broadcast();
        return true;
      case 'begin':
        if (room.status === 'lobby' || room.status === 'final') this.begin();
        return true;
      case 'next':
        if (room.status === 'reveal' && msg.round === room.round) this.next();
        return true;
      case 'lobby':
        if (room.status === 'final' && !this.loading) {
          room.status = 'lobby';
          room.players = room.players.filter((p) => p.connected);
          this.broadcast();
        }
        return true;
      default:
        return false;
    }
  }

  protected playerMessage(player: Player, msg: Msg): void {
    const room = this.room;
    if (room.status !== 'sort' || !player.inGame || msg.round !== room.round) return;
    if (this.ctx.now() >= room.endsAt) return;
    if (msg.t === 'order' || msg.t === 'lock') {
      if (player.locked) return;
      const order = E.cleanOrder(msg.order);
      if (order) player.order = order;
      else if (msg.t === 'order') return;
      player.touched = true;
      if (msg.t === 'order') {
        this.ctx.dirty();   // nobody else may see it, so there's nothing to send
        return;
      }
      player.locked = true;
      player.lockedAt = this.ctx.now();
      if (this.everyoneLocked()) return this.endRound();
      this.broadcast();
    } else if (msg.t === 'unlock' && player.locked) {
      player.locked = false;
      this.broadcast();
    }
  }

  protected afterPresence(_p: Player): void {
    if (this.room.status === 'sort' && this.everyoneLocked()) this.endRound();
  }

  protected gameTimer(name: string): void {
    const room = this.room;
    if (name === 'round' && room.status === 'sort') this.endRound();
    else if (name === 'next' && room.status === 'reveal') this.next();
  }

  /** Everyone still here has locked in (players who left or went quiet aren't waited for). */
  private everyoneLocked(): boolean {
    const here = this.inGame().filter((p) => this.active(p));
    return here.length > 0 && here.every((p) => p.locked);
  }

  private begin(): void {
    if (this.loading || !this.room.players.some((p) => p.connected)) return;
    this.load(this.room.rounds, (plan) => this.start(plan));
  }

  /** Draw categories for this many rounds from D1, then carry on with them. */
  private load(count: number, then: (plan: PeckingCategory[]) => void): void {
    const room = this.room;
    this.loading = true;
    this.ctx.later(async () => {
      try {
        const pool = await this.ctx.peckingPool(room.deck);
        const drawn = E.pickRounds(pool, count, room.used, room.prompt, this.random);
        const plan = await this.ctx.peckingCategories(drawn.ids);
        room.used = drawn.used;
        then(plan);
      } catch (err) {
        console.error('pecking-order: loading categories failed', err);
        this.toHost({ t: 'toast', text: 'Couldn’t load the rounds. Try again in a moment.' });
      } finally {
        this.loading = false;
      }
    });
  }

  private start(plan: PeckingCategory[]): void {
    const room = this.room;
    const players = room.players.filter((p) => p.connected);
    if (players.length < E.MIN_PLAYERS) return;
    room.plan = plan;
    for (const p of players) Object.assign(p, freshGame(), freshRound(), { inGame: false });
    Object.assign(room, { players, game: room.game + 1, round: 0, log: [], stats: [] });
    this.ctx.track('game_started', { players: players.length, rounds: room.rounds, deck: room.deck });
    this.startRound();
  }

  private startRound(): void {
    const room = this.room;
    const category = room.plan[room.round];
    const picked = E.shuffled(category.items, this.random).slice(0, E.ITEMS);
    const sign = category.dir === 'asc' ? 1 : -1;
    const right = [...picked].sort((a, b) => sign * (a[1] - b[1]));
    // Shown in a shuffled order that is never already right (or exactly upside down)
    let shown = picked;
    for (let tries = 0; tries < 20; tries++) {
      shown = E.shuffled(picked, this.random);
      const ids = right.map((item) => shown.indexOf(item));
      if (ids.some((id, i) => id !== i) && ids.some((id, i) => id !== E.ITEMS - 1 - i)) break;
    }
    Object.assign(room, {
      status: 'sort',
      round: room.round + 1,
      prompt: category.prompt,
      ends: category.ends,
      note: category.note,
      cmp: category.cmp,
      items: shown.map((item) => ({ name: item[0], value: item[1], label: item[2] })),
      answer: right.map((item) => shown.indexOf(item)),
      startedAt: this.ctx.now(),
      endsAt: this.ctx.now() + E.SORT_MS,
      nextAt: 0,
    });
    // Everyone here plays, including people who arrived during the last round
    for (const p of room.players) {
      if (p.connected) p.inGame = true;
      Object.assign(p, freshRound());
    }
    this.ctx.clearTimer('next');
    this.ctx.setTimer('round', room.endsAt);
    this.broadcast();
  }

  private endRound(): void {
    const room = this.room;
    this.ctx.clearTimer('round');
    const log: LogRound = {
      prompt: room.prompt, cmp: room.cmp, names: room.answer.map((id) => room.items[id].name), points: [], picks: [],
    };
    for (const p of this.inGame()) {
      const score = E.scoreOrder(p.order, room.answer);
      p.last = { order: p.order, locked: p.locked, points: score.points, marks: score.marks as Mark[], perfect: score.perfect };
      p.score += score.points;
      p.exacts += score.exact;
      if (score.perfect) p.perfects++;
      if (p.locked) p.lockMs.push(p.lockedAt - room.startedAt);
      if (score.points > p.best.points) p.best = { points: score.points, prompt: room.prompt };
      if (p.touched) {
        log.points.push(score.points);
        log.picks.push({ id: p.id, pos: room.answer.map((id) => p.order.indexOf(id)) });
      }
    }
    room.log.push(log);
    room.status = 'reveal';
    room.nextAt = this.ctx.now() + E.REVEAL_MS;
    this.ctx.setTimer('next', room.nextAt);
    this.broadcast();
  }

  private next(): void {
    const room = this.room;
    if (room.round >= room.rounds) return this.finish();
    if (room.plan[room.round]) return this.startRound();
    // A game that was already running when the deck moved to D1 has no plan yet: draw the rounds it still needs
    if (this.loading) return;
    this.load(room.rounds - room.round, (plan) => {
      room.plan = [...Array(room.round), ...plan];
      this.startRound();
    });
  }

  private finish(): void {
    const room = this.room;
    this.ctx.clearTimer('next');
    room.status = 'final';
    const players = this.inGame();
    room.stats = funStats(players, room.log);
    const ranks: number[] = E.places(players.map((p) => p.score));
    const best = Math.max(...players.map((p) => p.score));
    const winner = players.length > 1 && ranks.filter((r) => r === 1).length === 1 ? players[ranks.indexOf(1)] : null;
    this.saveGame(players.map((p, i) => reportPlayer(p, ranks[i], players.length > 1 && p.score === best, {
      points: p.score, perfect: p.perfects, exact: p.exacts,
    })), winner?.name ?? null);
    this.broadcast();
  }

  protected view(forId: string | null): Msg {
    const room = this.room;
    const me = this.byId(forId);
    const sorting = room.status === 'sort';
    const shown = room.status === 'reveal' || room.status === 'final';
    const now = this.ctx.now();
    return {
      t: 'state',
      code: room.code, public: room.public, status: room.status, game: room.game,
      crew: room.crew, crewStatus: room.crewStatus,
      rounds: room.rounds, deck: room.deck, round: room.round,
      prompt: room.status === 'lobby' ? '' : room.prompt,
      ends: room.ends,
      note: shown ? room.note : '',
      // Names only while sorting: the values and the right order arrive with the reveal
      items: room.status === 'lobby' ? [] : room.items.map((item, id) => (shown ? { id, name: item.name, value: item.label } : { id, name: item.name })),
      answer: shown ? room.answer : [],
      order: me?.inGame && room.status !== 'lobby' ? me.order : [],
      locked: Boolean(sorting && me?.locked),
      endsIn: sorting ? Math.max(0, room.endsAt - now) : 0,
      nextIn: room.status === 'reveal' ? Math.max(0, room.nextAt - now) : 0,
      stats: room.status === 'final' ? room.stats : [],
      players: room.players.map((p) => ({
        id: p.id, name: p.name, isHost: p.isHost, connected: p.connected, away: p.away, inGame: p.inGame,
        score: p.score, color: p.color,
        // While sorting, others only learn whether you've locked in, never your order
        locked: sorting ? p.locked : false,
        result: shown && p.last ? p.last : null,
        perfects: room.status === 'final' ? p.perfects : 0,
      })),
    };
  }
}

/** A few lines for the final screen: perfect orders, the most surprising pair, quickest locker, best round. */
export function funStats(players: Player[], log: LogRound[]): string[] {
  const lines: string[] = [];
  const perfect = players.filter((p) => p.perfects > 0).sort((a, b) => b.perfects - a.perfects);
  lines.push(perfect.length
    ? 'Perfect orders: ' + perfect.map((p) => `${p.name} ×${p.perfects}`).join(', ')
    : 'Perfect orders: none this time. Tough crowd.');

  let surprise: { knew: number; of: number; text: string } | null = null;
  for (const round of log) {
    const of = round.picks.length;
    if (of < 2) continue;
    for (let k = 0; k + 1 < round.names.length; k++) {
      const knew = round.picks.filter((pick) => pick.pos[k + 1] > pick.pos[k]).length;
      if (!surprise || knew / of < surprise.knew / surprise.of) {
        surprise = { knew, of, text: `${round.names[k + 1]} ${round.cmp} ${round.names[k]}` };
      }
    }
  }
  if (surprise && surprise.knew < surprise.of) {
    const who = surprise.knew === 0 ? `none of the ${surprise.of}` : `only ${surprise.knew} of ${surprise.of}`;
    lines.push(`Most surprising: ${who} knew ${surprise.text}`);
  }

  const lockers = players
    .filter((p) => p.lockMs.length && p.lockMs.length * 2 >= log.length)
    .map((p) => ({ p, avg: p.lockMs.reduce((a, b) => a + b, 0) / p.lockMs.length }))
    .sort((a, b) => a.avg - b.avg);
  if (lockers.length > 1) lines.push(`Quickest to lock in: ${lockers[0].p.name} (${(lockers[0].avg / 1000).toFixed(1)} s on average)`);

  const top = [...players].sort((a, b) => b.best.points - a.best.points)[0];
  if (top && top.best.points > 0) lines.push(`Best round: ${top.name}, ${top.best.points} points on ${top.best.prompt}`);

  const hardest = log
    .filter((round) => round.points.length)
    .map((round) => ({ round, avg: round.points.reduce((a, b) => a + b, 0) / round.points.length }))
    .sort((a, b) => a.avg - b.avg)[0];
  if (hardest && log.length > 1) lines.push(`Hardest round: ${hardest.round.prompt} (${hardest.avg.toFixed(1)} points on average)`);
  return lines;
}

export const peckingOrder: GameModule = {
  id: GAME,
  maxMsgBytes: 512,
  rate: { perSec: 5, burst: 15 },
  create(ctx, opts) {
    return new PeckingOrderRoom(ctx, {
      code: ctx.code, public: opts.public, status: 'lobby', game: 0, players: [], crew: null, crewStatus: '',
      rounds: 8, deck: 'mix', round: 0, prompt: '', ends: ['', ''], note: '', cmp: '', items: [], answer: [],
      startedAt: 0, endsAt: 0, nextAt: 0, used: [], plan: [], log: [], stats: [], replayId: null,
    });
  },
  restore(ctx, snap) {
    const room = snap as Room;
    room.plan ??= [];
    restoreSeats(ctx, room);
    return new PeckingOrderRoom(ctx, room);
  },
};
