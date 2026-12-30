import * as E from '../../../web/pin-drop/js/engine.js';
import type { GameModule, Msg } from '../core/game';
import { type BaseRoom, reportPlayer, restoreSeats, type Seat, SeatRoom } from '../core/seats';
import type { PinPlace } from '../db/decks';

const GAME = 'pin-drop';
type MapId = 'world' | 'pakistan';

interface Pin { lat: number; lng: number }
interface Guess { km: number | null; points: number; bullseye: boolean; lockMs: number | null }
interface Player extends Seat {
  score: number;
  pin: Pin | null;
  locked: boolean;
  lockMs: number | null;
  /** One entry per round played this game (index = round − 1). */
  history: Guess[];
}
interface Award { icon: string; title: string; text: string }
interface Room extends BaseRoom<Player> {
  map: MapId;
  rounds: number;
  round: number;
  /** This game's places, copied from D1 when it starts so a data change can't shift a game in progress. */
  places: PinPlace[];
  roundStart: number;
  roundEnds: number;
  revealEnds: number;
  /** Names already played in this room, per map, so the next game shows new places first. */
  seen: Record<MapId, string[]>;
  awards: Award[];
}

/** Places in one game stay this far apart, so a game doesn't ask for Badshahi Mosque and Lahore Fort. */
const SPREAD_KM: Record<MapId, number> = { world: 300, pakistan: 25 };
const SEEN_MAX = 200;

class PinDropRoom extends SeatRoom<Player, Room> {
  protected readonly gameId = GAME;
  protected readonly maxPlayers = E.MAX_PLAYERS;
  protected perPlayerView = true;
  /** Places are on their way from D1. Not saved: after a restart the host simply taps Start again. */
  private loading = false;

  protected newSeat(base: Seat): Player {
    return { ...base, score: 0, pin: null, locked: false, lockMs: null, history: [] };
  }

  protected hostMessage(_player: Player, msg: Msg): boolean {
    const room = this.room;
    switch (msg.t) {
      case 'settings':
        if (room.status !== 'lobby' || this.loading) return true;
        if (E.isMap(msg.map)) room.map = msg.map as MapId;
        if (typeof msg.rounds === 'number' && E.ROUND_CHOICES.includes(msg.rounds)) room.rounds = msg.rounds;
        this.broadcast();
        return true;
      case 'begin':
        if (room.status === 'lobby' || room.status === 'over') this.begin();
        return true;
      case 'next':
        // The host can skip the rest of a reveal
        if (room.status === 'reveal' && msg.round === room.round) this.next();
        return true;
      case 'lobby':
        if (room.status === 'over' && !this.loading) {
          room.status = 'lobby';
          this.broadcast();
        }
        return true;
      default:
        return false;
    }
  }

  protected playerMessage(player: Player, msg: Msg): void {
    const room = this.room;
    if (room.status !== 'play' || !player.inGame || player.locked) return;
    if (msg.game !== room.game || msg.round !== room.round || this.ctx.now() >= room.roundEnds) return;
    if (msg.t === 'pin') {
      const pin = E.cleanPin(msg.lat, msg.lng);
      if (!pin) return;
      player.pin = pin;
      if (msg.lock === true) this.lock(player);
      else this.broadcast();
    } else if (msg.t === 'lock' && player.pin) {
      this.lock(player);
    }
  }

  protected gameTimer(name: string): void {
    const room = this.room;
    if (name === 'round' && room.status === 'play') this.reveal();
    else if (name === 'next' && room.status === 'reveal') this.next();
  }

  protected afterPresence(): void {
    // Someone left or went quiet: don't keep the round waiting for them
    if (this.room.status === 'play') this.maybeRevealEarly();
  }

  private begin(): void {
    if (this.loading || !this.room.players.some((p) => p.connected && !p.bot)) return;
    this.loading = true;
    this.ctx.later(async () => {
      try {
        const pool = await this.ctx.pinPlaces(this.room.map);
        if (pool.length < this.room.rounds) throw new Error('only ' + pool.length + ' places');
        this.start(pool);
      } catch (err) {
        console.error('pin-drop: loading places failed', err);
        this.toHost({ t: 'toast', text: 'Couldn’t load the places. Try again in a moment.' });
      } finally {
        this.loading = false;
      }
    });
  }

  private start(pool: PinPlace[]): void {
    const room = this.room;
    const players = room.players.filter((p) => p.connected && !p.bot);
    if (players.length < E.MIN_PLAYERS) return;
    for (const p of room.players) {
      Object.assign(p, { score: 0, pin: null, locked: false, lockMs: null, history: [], inGame: players.includes(p) });
    }
    const seenNames = new Set(room.seen[room.map]);
    const seen = pool.flatMap((place, i) => (seenNames.has(place.name) ? [i] : []));
    const picks = E.pickPlaces(pool, room.rounds, () => this.ctx.random(), { seen, spreadKm: SPREAD_KM[room.map] });
    room.places = picks.map((i) => pool[i]);
    room.seen[room.map] = [...room.seen[room.map], ...room.places.map((p) => p.name)].slice(-SEEN_MAX);
    Object.assign(room, { game: room.game + 1, round: 0, awards: [] });
    this.ctx.track('game_started', { players: players.length, map: room.map, rounds: room.rounds });
    this.startRound();
  }

  private startRound(): void {
    const room = this.room;
    const now = this.ctx.now();
    room.status = 'play';
    room.round++;
    room.roundStart = now;
    room.roundEnds = now + E.ROUND_MS;
    for (const p of this.inGame()) Object.assign(p, { pin: null, locked: false, lockMs: null });
    this.ctx.clearTimer('next');
    this.ctx.setTimer('round', room.roundEnds);
    this.broadcast();
  }

  private lock(player: Player): void {
    player.locked = true;
    player.lockMs = this.ctx.now() - this.room.roundStart;
    if (!this.maybeRevealEarly()) this.broadcast();
  }

  /** Everyone still here has locked in: reveal now. True when it did. */
  private maybeRevealEarly(): boolean {
    const here = this.inGame().filter((p) => this.active(p));
    if (here.length === 0 || here.some((p) => !p.locked)) return false;
    this.reveal();
    return true;
  }

  private reveal(): void {
    const room = this.room;
    const place = room.places[room.round - 1];
    for (const p of this.inGame()) {
      // A pin that wasn't locked in still counts when time runs out
      const km = p.pin ? E.distanceKm(p.pin, place) : null;
      const { points, bullseye } = E.scorePin(km, room.map);
      p.score += points;
      p.history[room.round - 1] = { km, points, bullseye, lockMs: p.locked ? p.lockMs : null };
    }
    room.status = 'reveal';
    room.revealEnds = this.ctx.now() + E.REVEAL_MS;
    this.ctx.clearTimer('round');
    this.ctx.setTimer('next', room.revealEnds);
    this.broadcast();
  }

  private next(): void {
    if (this.room.round < this.room.places.length) this.startRound();
    else this.finish();
  }

  private finish(): void {
    const room = this.room;
    room.status = 'over';
    this.ctx.clearTimer('next');
    this.ctx.clearTimer('round');
    const players = this.inGame();
    room.awards = awards(players, room.places);
    const scores = players.map((p) => p.score);
    const ranks = E.ranks(scores);
    const best = Math.max(...scores);
    const winners = players.filter((p) => p.score === best);
    const winner = winners.length === 1 ? winners[0].name : null;
    this.saveGame(players.map((p, i) => reportPlayer(p, ranks[i], p.score === best && best > 0, {
      points: p.score,
      bullseyes: p.history.filter((h) => h?.bullseye).length,
      rounds: room.places.length,
    })), winner);
    this.broadcast();
  }

  protected view(forId: string | null): Msg {
    const room = this.room;
    const me = this.byId(forId);
    const now = this.ctx.now();
    const live = room.status === 'play' || room.status === 'reveal';
    const place = live ? room.places[room.round - 1] : null;
    const revealed = room.status === 'reveal';
    return {
      t: 'state',
      code: room.code, public: room.public, status: room.status, game: room.game,
      crew: room.crew, crewStatus: room.crewStatus,
      map: room.map, rounds: room.rounds, round: live || room.status === 'over' ? room.round : 0,
      total: room.places.length,
      endsIn: room.status === 'play' ? Math.max(0, room.roundEnds - now) : 0,
      revealIn: revealed ? Math.max(0, room.revealEnds - now) : 0,
      // During a round only the name and kind go out; the spot itself only at the reveal
      place: place ? { name: place.name, kind: place.kind } : null,
      answer: revealed && place ? { name: place.name, kind: place.kind, lat: place.lat, lng: place.lng, fact: place.fact } : null,
      myPin: room.status === 'play' ? me?.pin ?? null : null,
      results: revealed ? this.inGame().map((p) => {
        const h = p.history[room.round - 1];
        return { id: p.id, lat: p.pin?.lat ?? null, lng: p.pin?.lng ?? null, km: h?.km ?? null, points: h?.points ?? 0, bullseye: Boolean(h?.bullseye) };
      }) : [],
      awards: room.status === 'over' ? room.awards : [],
      players: room.players.filter((p) => !p.bot).map(({ id, name, isHost, connected, away, inGame, score, color, locked, pin }) => ({
        id, name, isHost, connected, away, inGame, score, color,
        // Who has locked in (or at least dropped a pin), never where
        locked: room.status === 'play' && inGame ? locked : false,
        pinned: room.status === 'play' && inGame ? Boolean(pin) : false,
      })),
    };
  }
}

/** Fun stats for the final screen. */
function awards(players: Player[], places: PinPlace[]): Award[] {
  const rows = players.flatMap((p) => p.history.map((h, r) => ({ p, h, place: places[r] })).filter((x) => x.h));
  const pinned = rows.filter((x) => x.h.km != null);
  const out: Award[] = [];
  if (pinned.length) {
    const closest = pinned.reduce((a, b) => (b.h.km! < a.h.km! ? b : a));
    out.push({ icon: '🎯', title: 'Closest pin', text: `${closest.p.name}, ${E.formatKm(closest.h.km)} from ${closest.place.name}` });
    const worst = pinned.reduce((a, b) => (b.h.km! > a.h.km! ? b : a));
    if (worst !== closest) out.push({ icon: '💥', title: 'Worst miss', text: `${worst.p.name}, ${E.formatKm(worst.h.km)} off on ${worst.place.name}` });
  }
  const bulls = players.map((p) => ({ p, n: p.history.filter((h) => h?.bullseye).length })).filter((x) => x.n > 0);
  if (bulls.length) {
    const top = bulls.reduce((a, b) => (b.n > a.n ? b : a));
    out.push({ icon: '🏹', title: top.n === 1 ? 'Bullseye' : 'Most bullseyes', text: `${top.p.name}, ${top.n} bullseye${top.n === 1 ? '' : 's'}` });
  }
  const quick = rows.filter((x) => x.h.lockMs != null);
  if (quick.length) {
    const fastest = quick.reduce((a, b) => (b.h.lockMs! < a.h.lockMs! ? b : a));
    out.push({ icon: '⚡', title: 'Quickest lock-in', text: `${fastest.p.name}, ${(fastest.h.lockMs! / 1000).toFixed(1)} s on ${fastest.place.name}` });
  }
  return out;
}

export const pinDrop: GameModule = {
  id: GAME,
  maxMsgBytes: 512,
  rate: { perSec: 4, burst: 12 },
  create(ctx, opts) {
    return new PinDropRoom(ctx, {
      code: ctx.code, public: opts.public, status: 'lobby', game: 0, players: [], crew: null, crewStatus: '',
      map: 'world', rounds: E.DEFAULT_ROUNDS, round: 0, places: [], roundStart: 0, roundEnds: 0, revealEnds: 0,
      seen: { world: [], pakistan: [] }, awards: [], replayId: null,
    });
  },
  restore(ctx, snap) {
    const room = snap as Room;
    restoreSeats(ctx, room);
    return new PinDropRoom(ctx, room);
  },
};
