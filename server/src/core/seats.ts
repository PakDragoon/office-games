// What every room game shares: seats, taking a seat back after a refresh, the host role
// passing on when the host leaves, Away detection, crews, and sending everyone the view.
// A game extends SeatRoom and supplies its own rules, view and messages.
import { botId, botName, type BotLevel, humanName, isBotLevel } from './bots';
import type { GameInstance, GameReport, Msg, RoomCtx } from './game';
import { INTEGRITY_GAMES } from './integrity';
import { cleanName, cleanPhoto } from './util';

export const AWAY_MS = 9000;
export const PRESENCE_MS = 3000;

export interface Seat {
  id: string;
  name: string;
  isHost: boolean;
  color: number;
  uid: string | null;
  guest: string | null;
  photo: string;
  clientId: string;
  connected: boolean;
  away: boolean;
  offlineAt: number;
  inGame: boolean;
  /** A computer player: no connection, never host, never saved (see core/bots.ts). */
  bot?: boolean;
  botLevel?: BotLevel;
  /** The browser reported navigator.webdriver (core/integrity.ts): badge, never saved. Stays for the seat. */
  automated?: boolean;
  /** On another tab or app right now (core/integrity.ts). */
  elsewhere?: boolean;
}

export interface BaseRoom<P extends Seat> {
  code: string;
  public: boolean;
  status: string;
  game: number;
  players: P[];
  crew: { name: string } | null;
  crewStatus: string;
  /** The saved replay of the game just finished (set a moment after the game ends); cleared at the next start. */
  replayId?: string | null;
}

export const baseSeat = (ctx: RoomCtx, id: string, name: string, color: number): Seat => {
  const ident = ctx.identity(id);
  return {
    id, name, isHost: false, color, uid: ident.uid, guest: ident.guest, photo: '', clientId: '',
    connected: true, away: false, offlineAt: 0, inGame: false,
  };
};

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

export abstract class SeatRoom<P extends Seat, R extends BaseRoom<P>> implements GameInstance {
  constructor(protected ctx: RoomCtx, protected room: R) {}

  protected abstract readonly gameId: string;
  protected abstract readonly maxPlayers: number;
  /** A new seat with the game's own fields added. */
  protected abstract newSeat(base: Seat): P;
  /** The public view everyone gets (or the view for one player when the game hides things per player). */
  protected abstract view(forId: string | null): Msg;
  /** A message from a seated player (host or not). Host-only messages arrive in hostMessage instead. */
  protected abstract playerMessage(p: P, msg: Msg): void;
  /** A message only the host may send. Return false if it isn't one. */
  protected abstract hostMessage(p: P, msg: Msg): boolean;
  /** Point the game's own references from a seat's old id to its new id (rejoin). */
  protected remap(_oldId: string, _newId: string): void {}
  /** Someone sat down or came back: send them anything private (their card, the drawing...). */
  protected seated(_p: P, _rejoin: boolean): void {}
  /** Someone left, went quiet or came back: don't let the game wait for them. */
  protected afterPresence(_p: P): void {}
  /** A player gone this long during a game is out for good (0: never). */
  protected offlineOutMs(): number {
    return 0;
  }
  protected goneForGood(_p: P): void {}
  /** Average rating of the people seated, for Quick Play matching (rated games override this). */
  /** How full the room looks to Quick Play: everyone connected out of the room's size by default. */
  protected listingSeats(): { players: number; max: number } {
    return { players: this.room.players.filter((p) => p.connected).length, max: this.maxPlayers };
  }

  protected listingRating(): number | null {
    return null;
  }
  /** Games that can seat computer players turn this on (the host gets "addBot" / "removeBot" / "botLevel"). */
  protected botSupport = false;
  /** A bot was created: give it its place in the game (a seat, ...). False refuses it (nowhere to sit). */
  protected seatBot(_p: P): boolean {
    return true;
  }
  /** Whether each player gets their own view (secrets in the view itself). */
  protected perPlayerView = false;
  /** Statuses in which presence is checked every few seconds. */
  protected watching(): boolean {
    return this.room.status !== 'lobby';
  }

  protected byId = (id: string | null | undefined): P | undefined => this.room.players.find((p) => p.id === id);
  protected active = (p: P) => p.connected && !p.away;
  protected inGame = () => this.room.players.filter((p) => p.inGame);

  protected freeColor(): number {
    const used = new Set(this.room.players.map((p) => p.color));
    for (let c = 0; c < this.maxPlayers; c++) if (!used.has(c)) return c;
    return 0;
  }

  protected ensureHost(): void {
    const host = this.room.players.find((p) => p.isHost);
    if (host && host.connected) return;
    const next = this.room.players.find((p) => p.connected && !p.bot);
    if (!next) return;
    if (host) host.isHost = false;
    next.isHost = true;
  }

  /* ---------- GameInstance ---------- */

  join(connId: string, msg: Msg): void {
    const room = this.room;
    const name = humanName(cleanName(msg.name)) || 'Player';
    const ident = this.ctx.identity(connId);
    const clientId = typeof msg.client === 'string' ? msg.client.slice(0, 40) : '';
    const photo = ident.uid ? cleanPhoto(msg.photo) || cleanPhoto(ident.photo) : '';
    const automated = INTEGRITY_GAMES.has(this.gameId) && msg.wd === true;
    // Same tab (refresh), same account, or an offline seat with this name: take the seat back.
    const old = room.players.find((p) => !p.bot && p.name.toLowerCase() === name.toLowerCase()
      && ((clientId && p.clientId === clientId) || (ident.uid && p.uid === ident.uid) || !p.connected));
    if (old) {
      const oldId = old.id;
      if (oldId !== connId) {
        this.ctx.close(oldId, 'replaced');
        this.remap(oldId, connId);
      }
      Object.assign(old, {
        id: connId, connected: true, away: false, offlineAt: 0, clientId: clientId || old.clientId,
        uid: ident.uid || old.uid, guest: ident.guest || old.guest, photo: photo || old.photo,
        automated: old.automated || automated || undefined, elsewhere: false,
      });
      this.ensureHost();
      this.ctx.send(connId, { t: 'welcome', id: connId, code: room.code });
      this.seated(old, true);
      this.afterPresence(old);
      this.broadcast();
      return;
    }
    if (room.players.length >= this.maxPlayers) room.players = room.players.filter((p) => p.connected);
    // People come before computer players: in the lobby a newcomer takes the place of the latest bot
    if (room.players.length >= this.maxPlayers && room.status === 'lobby') {
      const bot = [...room.players].reverse().find((p) => p.bot);
      if (bot) this.dropBot(bot);
    }
    if (room.players.length >= this.maxPlayers) return this.reject(connId, `This room is full (${this.maxPlayers} players).`);
    let finalName = name;
    for (let n = 2; room.players.some((p) => p.name.toLowerCase() === finalName.toLowerCase()); n++) finalName = `${name} ${n}`;
    const seat = this.newSeat({ ...baseSeat(this.ctx, connId, finalName, this.freeColor()), clientId, photo, ...(automated ? { automated } : {}) });
    room.players.push(seat);   // joined mid-game: watches until the next game
    this.ensureHost();
    this.ctx.send(connId, { t: 'welcome', id: connId, code: room.code });
    this.ctx.track('room_joined');
    this.seated(seat, false);
    this.broadcast();
  }

  protected reject(connId: string, reason: string): void {
    this.ctx.send(connId, { t: 'reject', reason });
    this.ctx.close(connId, 'rejected');
  }

  message(connId: string, msg: Msg): void {
    const p = this.byId(connId);
    if (!p) return;
    if (p.away) {
      p.away = false;
      this.afterPresence(p);
      this.broadcast();
    }
    if (msg.t === 'signin') {
      // The room has checked the token by now (do/GameRoom.ts); take over who they are
      const ident = this.ctx.identity(connId);
      if (ident.uid) Object.assign(p, { uid: ident.uid, guest: ident.guest, photo: cleanPhoto(ident.photo) || p.photo });
      this.tell(connId, { t: 'signin', ok: Boolean(ident.uid) });
      this.broadcast();
      return;
    }
    if (msg.t === 'focus') {
      // On another tab or app, or back (sent on change only, after a 2 s grace)
      if (INTEGRITY_GAMES.has(this.gameId) && typeof msg.away === 'boolean' && msg.away !== Boolean(p.elsewhere)) {
        p.elsewhere = msg.away;
        this.broadcast();
      }
      return;
    }
    if (p.isHost) {
      if (msg.t === 'crew') return this.setCrew(msg.name);
      if (msg.t === 'public') {
        // Open to Quick Play or private: the host can flip it in the lobby only
        if (this.room.status === 'lobby' && typeof msg.on === 'boolean' && msg.on !== this.room.public) {
          this.room.public = msg.on;
          this.broadcast();
        }
        return;
      }
      if (this.botSupport && this.botMessage(p, msg)) return;
      if (!this.fetching && this.hostMessage(p, msg)) return;
    }
    this.playerMessage(p, msg);
  }

  close(connId: string): void {
    const room = this.room;
    const p = this.byId(connId);
    if (!p) return;
    if (room.status === 'lobby') room.players = room.players.filter((x) => x !== p);
    else Object.assign(p, { connected: false, offlineAt: this.ctx.now(), elsewhere: false });
    this.ensureHost();
    this.afterPresence(p);
    this.broadcast();
  }

  /** A room with only computer players left has nobody in it: it is cleaned up like an empty one. */
  occupied(): boolean {
    return this.room.players.some((p) => p.connected && !p.bot);
  }

  /* ---------- Decks ---------- */

  /** A deck is on its way from D1. Not saved: after a restart the host simply taps Start again. */
  private fetching = false;

  /**
   * Read what a game needs from D1, then start it. Until then the host's messages are ignored (a second Start, new
   * settings), but people may still come and go: `start` must look at who is here again.
   */
  protected fetchDeck<T>(read: () => Promise<T>, start: (deck: T) => void): void {
    if (this.fetching) return;
    this.fetching = true;
    this.ctx.later(async () => {
      let deck: T;
      try {
        deck = await read();
      } catch (err) {
        console.error(`${this.gameId}: loading the deck failed`, err);
        this.toHost({ t: 'toast', text: 'Couldn’t start the game. Try again in a moment.' });
        return;
      } finally {
        this.fetching = false;
      }
      start(deck);
    });
  }

  /* ---------- Computer players ---------- */

  /** Host-only: add / remove a bot, change its level. Lobby only. True when the message was one of these. */
  private botMessage(host: P, msg: Msg): boolean {
    const room = this.room;
    if (msg.t !== 'addBot' && msg.t !== 'removeBot' && msg.t !== 'botLevel') return false;
    if (room.status !== 'lobby') return true;
    if (msg.t === 'addBot') {
      const level: BotLevel = isBotLevel(msg.level) ? msg.level : 'normal';
      if (room.players.length >= this.maxPlayers) {
        this.tell(host.id, { t: 'toast', text: 'The room is full' });
        return true;
      }
      const base = { ...baseSeat(this.ctx, '', botName(room.players.map((q) => q.name), () => this.ctx.random()), this.freeColor()) };
      const id = botId(() => this.ctx.random());
      const seat = this.newSeat({ ...base, id, uid: null, guest: null, bot: true, botLevel: level });
      if (!this.seatBot(seat)) {
        this.tell(host.id, { t: 'toast', text: 'There is no free seat for a bot' });
        return true;
      }
      room.players.push(seat);
      this.ctx.track('bot_added');
      this.afterPresence(seat);
      this.broadcast();
      return true;
    }
    const bot = this.byId(typeof msg.id === 'string' ? msg.id : null);
    if (!bot || !bot.bot) return true;
    if (msg.t === 'botLevel') {
      if (isBotLevel(msg.level)) {
        bot.botLevel = msg.level;
        this.broadcast();
      }
      return true;
    }
    this.dropBot(bot);
    this.broadcast();
    return true;
  }

  protected dropBot(bot: P): void {
    this.room.players = this.room.players.filter((q) => q !== bot);
    this.afterPresence(bot);
  }

  timer(name: string): void {
    if (name === 'presence') return this.presence();
    this.gameTimer(name);
  }

  protected abstract gameTimer(name: string): void;

  /** Start (or keep) the few-second presence check while a game is on. */
  protected watchPresence(): void {
    if (this.watching()) this.ctx.setTimer('presence', this.ctx.now() + PRESENCE_MS);
    else this.ctx.clearTimer('presence');
  }

  private presence(): void {
    if (!this.watching()) return;
    const now = this.ctx.now();
    let changed = false;
    const outMs = this.offlineOutMs();
    for (const p of this.room.players) {
      if (p.bot) continue;
      if (p.connected) {
        const seen = this.ctx.lastSeen(p.id);
        if (!seen) {
          // The socket is gone without a close event (the room restarted): treat as left
          Object.assign(p, { connected: false, offlineAt: now });
          changed = true;
          this.ensureHost();
          this.afterPresence(p);
          continue;
        }
        const away = now - seen > AWAY_MS;
        if (away !== p.away) {
          p.away = away;
          changed = true;
          this.afterPresence(p);
        }
      } else if (outMs && p.inGame && p.offlineAt && now - p.offlineAt > outMs) {
        this.goneForGood(p);
        changed = true;
      }
    }
    this.watchPresence();
    if (changed) this.broadcast();
  }

  /* ---------- Sending ---------- */

  protected tell(id: string, msg: Msg): void {
    this.ctx.send(id, msg);
  }

  protected tellAll(msg: Msg, except?: string): void {
    for (const p of this.room.players) if (p.connected && p.id !== except) this.ctx.send(p.id, msg);
  }

  protected toHost(msg: Msg): void {
    const host = this.room.players.find((p) => p.isHost);
    if (host) this.ctx.send(host.id, msg);
  }

  protected broadcast(): void {
    const room = this.room;
    if (this.perPlayerView) {
      for (const p of room.players) if (p.connected) this.ctx.send(p.id, this.view(p.id));
    } else {
      const v = this.view(null);
      for (const p of room.players) if (p.connected) this.ctx.send(p.id, v);
    }
    const host = room.players.find((p) => p.isHost);
    // Bots take seats but are not people: with nobody real here the room is not offered at all
    this.ctx.listing(room.players.some((p) => p.connected && !p.bot) ? {
      public: room.public,
      status: room.status,
      ...this.listingSeats(),
      host: host ? host.name : '',
      rating: this.listingRating(),
    } : null);
    this.afterBroadcast();
    this.watchPresence();
    this.ctx.dirty();
  }

  /** After every update has gone out: a game with computer players plans their next move here. */
  protected afterBroadcast(): void {}

  /* ---------- Crews and saving ---------- */

  protected setCrew(rawName: unknown): void {
    const room = this.room;
    const name = String(rawName ?? '').replace(/\s+/g, ' ').trim().slice(0, 40);
    if (!name) {
      Object.assign(room, { crew: null, crewStatus: '' });
      this.broadcast();
      return;
    }
    if (name.toLowerCase().replace(/[^a-z0-9]/g, '').length < 3) {
      this.toHost({ t: 'toast', text: 'Crew names need at least 3 letters or numbers' });
      return;
    }
    room.crew = { name };
    room.crewStatus = 'Connecting to saved scores…';
    this.broadcast();
    this.ctx.later(async () => {
      let status: string;
      try {
        const data = await this.ctx.crewInfo(this.gameId, name);
        status = data && data.games ? `${plural(data.games, 'game')} played as this crew so far.` : 'New crew. Scores save after the first game.';
      } catch {
        status = 'Couldn’t reach saved scores right now.';
      }
      if (room.crew?.name !== name) return;
      room.crewStatus = status;
      this.ctx.dirty();
      this.broadcast();
    });
  }

  /** Save a finished game (every player's stats; the crew's totals when there is a crew). */
  protected saveGame(players: GameReport['players'], winner: string | null): void {
    const room = this.room;
    const game = room.game;
    if (room.crew) room.crewStatus = 'Saving this game…';
    const report: GameReport = { game: this.gameId, room: room.code, crew: room.crew ? room.crew.name : null, winner, players };
    this.ctx.later(async () => {
      try {
        const status = await this.ctx.report(report);
        if (room.game !== game || !room.crew) return;
        room.crewStatus = status;
      } catch (err) {
        console.error(`saving ${this.gameId} game failed`, err);
        if (room.game !== game || !room.crew) return;
        room.crewStatus = 'This game wasn’t saved. Try again next game.';
      }
      this.ctx.dirty();
      this.broadcast();
    });
  }

  /** Keep a replay of the game that just finished. Runs in the background; the id shows up in the next view. */
  protected saveReplay(payload: unknown, seats: Seat[]): void {
    const room = this.room;
    const game = room.game;
    const ids = seats.map((s) => (s.uid ? `u:${s.uid}` : s.guest ? `g:${s.guest}` : '')).filter(Boolean);
    this.ctx.later(async () => {
      try {
        const id = await this.ctx.saveReplay(this.gameId, payload, ids);
        if (!id || room.game !== game || room.status === 'lobby') return;
        room.replayId = id;
      } catch (err) {
        console.error(`saving ${this.gameId} replay failed`, err);
        return;
      }
      this.ctx.dirty();
      this.broadcast();
    });
  }

  snapshot(): unknown {
    return this.room;
  }
}

/** Seats whose socket didn't survive a restart are offline now; in the lobby they're gone. */
export function restoreSeats<P extends Seat>(ctx: RoomCtx, room: BaseRoom<P>): void {
  const now = ctx.now();
  for (const p of room.players) if (!p.bot && p.connected && !ctx.lastSeen(p.id)) Object.assign(p, { connected: false, offlineAt: now });
  if (room.status === 'lobby') room.players = room.players.filter((p) => p.connected);
}

export const reportPlayer = (
  p: Seat, place: number, won: boolean, stats: Record<string, number>, max?: Record<string, number>,
  extra?: { streaks?: Record<string, boolean>; tally?: Record<string, string> },
) => ({
  name: p.name, uid: p.uid, guest: p.guest, ...(p.bot ? { bot: true } : {}), ...(p.automated ? { automated: true } : {}), place, won, stats: { games: 1, plays: 1, wins: won ? 1 : 0, ...stats }, ...(max ? { max } : {}), ...(extra || {}),
});
