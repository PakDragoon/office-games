import * as E from '../../../web/wordwich/js/engine.js';
import { BLOCKED_SET } from '../../../web/rotten/js/engine.js';
import EN_TEXT from '../../../web/rotten/words/en.txt';
import type { GameModule, Msg } from '../core/game';
import { type BaseRoom, reportPlayer, restoreSeats, type Seat, SeatRoom } from '../core/seats';
import { SortedWords } from '../core/words';

const GAME = 'wordwich';
const PICK_MS = 15_000;
const REVEAL_MS = 4_000;
const REJOIN_MS = 15_000;
const dictionary = new SortedWords(EN_TEXT);

type Settings = ReturnType<typeof E.cleanSettings>;
interface Player extends Seat { score: number; letter: string; passed: boolean }
interface RoundResult {
  winner: string | null;
  word: string;
  reason: 'solved' | 'passed' | 'time';
}
interface Room extends BaseRoom<Player> {
  settings: Settings;
  round: number;
  attempt: number;
  pair: string;
  /** The letter pairs of this game, each with its example words. */
  pairs: Record<string, string[]>;
  used: string[];
  endsAt: number;
  rejoinAt: number;
  last: RoundResult | null;
  winner: string | null;
}

class WordSandwichRoom extends SeatRoom<Player, Room> {
  protected readonly gameId = GAME;
  protected readonly maxPlayers = E.MAX_PLAYERS;
  protected perPlayerView = true;

  protected newSeat(base: Seat): Player {
    return { ...base, score: 0, letter: '', passed: false };
  }

  protected remap(oldId: string, newId: string): void {
    if (this.room.winner === oldId) this.room.winner = newId;
    if (this.room.last?.winner === oldId) this.room.last.winner = newId;
  }

  protected hostMessage(_p: Player, msg: Msg): boolean {
    const room = this.room;
    switch (msg.t) {
      case 'settings':
        if (room.status === 'lobby') {
          room.settings = E.cleanSettings(msg);
          this.broadcast();
        }
        return true;
      case 'begin':
        if (room.status === 'lobby' || room.status === 'result') this.begin();
        return true;
      case 'lobby':
        if (room.status === 'result') {
          room.status = 'lobby';
          room.players = room.players.filter((p) => p.connected);
          this.broadcast();
        }
        return true;
      default:
        return false;
    }
  }

  protected playerMessage(p: Player, msg: Msg): void {
    const room = this.room;
    if (!p.inGame || !p.connected || msg.game !== room.game || msg.round !== room.round) return;
    if (room.status === 'choose' && msg.t === 'letter') {
      this.choose(p, msg);
      return;
    }
    if (room.status !== 'race' || this.connectedPlayers() < E.MIN_PLAYERS) return;
    if (room.endsAt && this.ctx.now() >= room.endsAt) return;
    if (msg.t === 'pass' && typeof msg.on === 'boolean') {
      if (p.passed === msg.on) return;
      p.passed = msg.on;
      if (!this.settlePasses()) this.broadcast();
    } else if (msg.t === 'guess' && !p.passed) {
      this.guess(p, msg.word);
    }
  }

  protected afterPresence(): void {
    const { status } = this.room;
    if (status === 'lobby' || status === 'result') return;
    if (this.connectedPlayers() < E.MIN_PLAYERS) {
      // afterPresence also runs for idle players. Start the reconnect grace just once per drop.
      if (!this.room.rejoinAt) {
        this.room.rejoinAt = this.ctx.now() + REJOIN_MS;
        this.ctx.setTimer('rejoin', this.room.rejoinAt);
      }
    } else {
      this.room.rejoinAt = 0;
      this.ctx.clearTimer('rejoin');
      if (status === 'race') this.settlePasses();
      if (status === 'reveal' && this.ctx.now() >= this.room.endsAt) this.nextRound();
    }
  }

  protected gameTimer(name: string): void {
    const room = this.room;
    if (name === 'rejoin' && this.connectedPlayers() < E.MIN_PLAYERS) this.finish(null);
    else if (name === 'choose' && room.status === 'choose') this.race(this.randomPair());
    else if (name === 'race' && room.status === 'race') this.reveal({ winner: null, word: '', reason: 'time' });
    else if (name === 'next' && room.status === 'reveal') this.nextRound();
  }

  private connectedPlayers(): number {
    return this.inGame().filter((p) => p.connected).length;
  }

  private begin(): void {
    if (!this.enoughPlayers()) return;
    this.fetchDeck(() => this.ctx.wordwichPairs(this.room.settings.minLength), (pairs) => this.start(pairs));
  }

  private enoughPlayers(): boolean {
    if (this.room.players.filter((p) => p.connected).length >= E.MIN_PLAYERS) return true;
    this.toHost({ t: 'toast', text: 'You need at least 2 players.' });
    return false;
  }

  private start(pairs: Room['pairs']): void {
    const room = this.room;
    if (!this.enoughPlayers()) return;
    const players = room.players.filter((p) => p.connected);
    for (const player of players) Object.assign(player, { inGame: true, score: 0 });
    Object.assign(room, { players, pairs, game: room.game + 1, round: 0, used: [], winner: null });
    this.ctx.track('game_started', { players: players.length });
    this.nextRound();
  }

  private nextRound(): void {
    const room = this.room;
    if (this.connectedPlayers() < E.MIN_PLAYERS) return;
    this.ctx.clearTimer('next');
    room.round++;
    room.attempt = 0;
    room.last = null;
    if (room.settings.letters === 'duel' && this.inGame().length === 2) this.startPicking();
    else this.race(this.randomPair());
  }

  private startPicking(): void {
    const room = this.room;
    Object.assign(room, { status: 'choose', pair: '', attempt: room.attempt + 1, endsAt: this.ctx.now() + PICK_MS });
    for (const player of room.players) player.letter = '';
    this.ctx.setTimer('choose', room.endsAt);
    this.broadcast();
  }

  private choose(player: Player, msg: Msg): void {
    const room = this.room;
    if (player.letter || msg.attempt !== room.attempt || this.ctx.now() >= room.endsAt) return;
    const letter = E.cleanLetter(msg.letter);
    if (!letter) return;
    player.letter = letter;
    const duelists = this.inGame();
    const firstIndex = (room.round - 1) % 2;
    const pair = (duelists[firstIndex]?.letter ?? '') + (duelists[1 - firstIndex]?.letter ?? '');
    if (pair.length < 2) {
      this.broadcast();
      return;
    }
    if (Object.hasOwn(room.pairs, pair) && !room.used.includes(pair)) {
      this.race(pair);
    } else if (room.attempt === 1) {
      this.tellAll({ t: 'toast', text: 'That pair has too few familiar answers or was already played. Pick again.' });
      this.startPicking();
    } else {
      this.tellAll({ t: 'toast', text: 'Computer picked this round’s letters.' });
      this.race(this.randomPair());
    }
  }

  private randomPair(): string {
    const room = this.room;
    const all = Object.keys(room.pairs);
    let available = all.filter((pair) => !room.used.includes(pair));
    if (!available.length) {
      room.used = [];
      available = all;
    }
    return available[Math.floor(this.ctx.random() * available.length)];
  }

  private race(pair: string): void {
    const room = this.room;
    room.status = 'race';
    room.pair = pair;
    room.used.push(pair);
    room.endsAt = room.settings.timer ? this.ctx.now() + room.settings.timer * 1000 : 0;
    for (const player of room.players) player.passed = false;
    this.ctx.clearTimer('choose');
    if (room.endsAt) this.ctx.setTimer('race', room.endsAt);
    this.broadcast();
  }

  private guess(player: Player, raw: unknown): void {
    if (typeof raw !== 'string') return;
    const room = this.room;
    const word = raw.trim().toLowerCase();
    const problem = E.guessProblem(word, room.pair, room.settings.minLength)
      || (BLOCKED_SET.has(word) || !dictionary.has(word) ? 'That word isn’t in the game dictionary.' : '');
    if (problem) {
      this.tell(player.id, { t: 'invalidWord', text: problem, game: room.game, round: room.round });
      return;
    }
    player.score++;
    this.reveal({ winner: player.id, word, reason: 'solved' });
  }

  private settlePasses(): boolean {
    const active = this.inGame().filter(this.active);
    if (this.connectedPlayers() < E.MIN_PLAYERS || !active.length || !active.every((p) => p.passed)) return false;
    this.reveal({ winner: null, word: '', reason: 'passed' });
    return true;
  }

  private reveal(last: RoundResult): void {
    const room = this.room;
    room.last = last;
    this.ctx.clearTimer('race');
    if (this.byId(last.winner)?.score === room.settings.target) {
      this.finish(last.winner);
      return;
    }
    room.status = 'reveal';
    room.endsAt = this.ctx.now() + REVEAL_MS;
    this.ctx.setTimer('next', room.endsAt);
    this.broadcast();
  }

  private finish(winner: string | null): void {
    const room = this.room;
    Object.assign(room, { status: 'result', winner, endsAt: 0, rejoinAt: 0 });
    for (const name of ['choose', 'race', 'next', 'rejoin']) this.ctx.clearTimer(name);
    if (winner) {
      const players = this.inGame();
      this.saveGame(players.map((p) => {
        const place = 1 + players.filter((other) => other.score > p.score).length;
        return reportPlayer(p, place, p.id === winner, { points: p.score });
      }), this.byId(winner)?.name ?? null);
    }
    this.broadcast();
  }

  protected view(forId: string | null): Msg {
    const { code, public: open, status, game, settings, crew, crewStatus, round, attempt, pair, endsAt, last, winner } = this.room;
    const choosing = status === 'choose';
    const me = this.byId(forId);
    const playerIndex = this.inGame().findIndex((p) => p.id === forId);
    return {
      t: 'state', code, public: open, status, game, settings, crew, crewStatus, round, attempt, pair,
      endsIn: (choosing || status === 'race') && endsAt ? Math.max(0, endsAt - this.ctx.now()) : null,
      mySide: choosing && playerIndex >= 0 ? (playerIndex === (round - 1) % 2 ? 'first' : 'last') : null,
      myLetter: choosing ? me?.letter ?? '' : '',
      last, winner,
      examples: status === 'reveal' && last && !last.winner ? this.room.pairs[pair] ?? [] : [],
      players: this.room.players.map(({ id, name, isHost, connected, away, inGame, color, score, letter, passed }) =>
        ({ id, name, isHost, connected, away, inGame, color, score, locked: choosing && Boolean(letter), passed })),
    };
  }
}

export const wordwich: GameModule = {
  id: GAME,
  maxMsgBytes: 512,
  rate: { perSec: 5, burst: 12 },
  create(ctx, opts) {
    return new WordSandwichRoom(ctx, {
      code: ctx.code, public: opts.public, status: 'lobby', game: 0, players: [], crew: null, crewStatus: '',
      settings: E.cleanSettings(), round: 0, attempt: 0, pair: '', pairs: {}, used: [], endsAt: 0, last: null, winner: null,
      rejoinAt: 0,
    });
  },
  // A game that began when the pairs were still in the code
  async upgrade(ctx, snap) {
    const room = snap as Room;
    room.pairs ??= room.status === 'lobby' ? {} : await ctx.wordwichPairs(room.settings.minLength);
  },
  restore(ctx, snap) {
    const room = snap as Room;
    restoreSeats(ctx, room);
    return new WordSandwichRoom(ctx, room);
  },
};
