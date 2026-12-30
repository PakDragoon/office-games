import * as E from '../../../web/the-secret-sauce/js/engine.js';
import type { GameModule, Msg } from '../core/game';
import { type BaseRoom, reportPlayer, restoreSeats, type Seat, SeatRoom } from '../core/seats';
import { DECK, isTopic, judgeOptions, ORIGINAL_DECK_SIZE } from './the-secret-sauce-deck.js';

const GAME = 'the-secret-sauce';
type JudgeMode = 'human' | 'bot';
type Attempt = 'ready' | 'choosing' | 'wrong' | 'expired';
interface Player extends Seat {
  score: number;
  attempt: Attempt;
  solveBy: number;
  pendingWord: string;
  pendingGuess: string;
}
interface Example { word: string; inside: boolean; author?: string }
interface Room extends BaseRoom<Player> {
  mode: JudgeMode;
  shareTests: boolean;
  judge: string | null;
  lastJudge: string | null;
  secret: string;
  optionLabels: string[];
  examples: Example[];
  roundEnds: number;
  winner: string | null;
  result: string;
  remainingRules: number[];
  deckSize?: number;
  lastFamily: string;
}

const fresh = (): Pick<Player, 'attempt' | 'solveBy' | 'pendingWord' | 'pendingGuess'> => ({
  attempt: 'ready', solveBy: 0, pendingWord: '', pendingGuess: '',
});

class SecretSauceRoom extends SeatRoom<Player, Room> {
  protected readonly gameId = GAME;
  protected readonly maxPlayers = E.MAX_PLAYERS;
  protected perPlayerView = true;
  private random = () => this.ctx.random();

  protected newSeat(base: Seat): Player {
    return { ...base, score: 0, ...fresh() };
  }

  protected remap(oldId: string, newId: string): void {
    const room = this.room;
    if (room.judge === oldId) room.judge = newId;
    if (room.lastJudge === oldId) room.lastJudge = newId;
    if (room.winner === oldId) room.winner = newId;
    for (const example of room.examples) {
      if (example.author === oldId) example.author = newId;
    }
  }

  protected hostMessage(_player: Player, msg: Msg): boolean {
    const room = this.room;
    switch (msg.t) {
      case 'mode':
        if (room.status === 'lobby' && (msg.mode === 'human' || msg.mode === 'bot')) {
          room.mode = msg.mode;
          this.broadcast();
        }
        return true;
      case 'testVisibility':
        if (room.status === 'lobby' && typeof msg.shared === 'boolean') {
          room.shareTests = msg.shared;
          this.broadcast();
        }
        return true;
      case 'begin':
        if (room.status === 'lobby' || room.status === 'result') this.begin();
        return true;
      case 'lobby':
        if (room.status === 'result') {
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
    if (msg.game !== room.game || !player.inGame) return;

    if (room.status === 'setup' && player.id === room.judge && msg.t === 'rule') {
      if (this.ctx.now() < room.roundEnds) this.setRule(player, msg);
      return;
    }
    if (room.status !== 'play') return;

    if (msg.t === 'pick' && room.mode === 'bot') {
      this.pick(player, msg.index);
      return;
    }
    if (this.ctx.now() >= room.roundEnds) return;
    if (room.mode === 'human' && player.id === room.judge) {
      if (msg.t === 'verdict') this.verdict(msg);
      return;
    }
    if (msg.t === 'word' && player.attempt === 'ready') this.testWord(player, msg.word);
    if (msg.t === 'solve' && room.mode === 'bot') this.openSolve(player);
    if (msg.t === 'guess' && room.mode === 'human') this.submitGuess(player, msg.guess);
  }

  protected gameTimer(name: string): void {
    const room = this.room;
    if (name === 'round' && room.status === 'setup') {
      this.finish(null, 'The judge ran out of time to set a rule.');
    } else if ((name === 'round' || name === 'solve') && room.status === 'play') {
      this.updateAttempts();
    }
  }

  private begin(): void {
    const room = this.room;
    const players = room.players.filter((p) => p.connected);
    if (players.length < E.MIN_PLAYERS) {
      this.toHost({ t: 'toast', text: 'You need at least 2 players.' });
      return;
    }
    const previousIndex = room.players.findIndex((p) => p.id === room.lastJudge);
    const rotation = [...room.players.slice(previousIndex + 1), ...room.players.slice(0, previousIndex + 1)];
    const judge = room.mode === 'human' ? rotation.find((p) => p.connected) ?? null : null;
    for (const p of players) Object.assign(p, fresh(), { inGame: true });
    Object.assign(room, {
      players, game: room.game + 1, judge: judge?.id ?? null, secret: '', optionLabels: [],
      examples: [], winner: null, result: '',
    });
    if (judge) {
      room.lastJudge = judge.id;
      room.status = 'setup';
      room.roundEnds = this.ctx.now() + E.SETUP_MS;
      this.ctx.setTimer('round', room.roundEnds);
    } else {
      const rule = this.drawRule();
      room.secret = rule.label;
      room.optionLabels = judgeOptions(rule, this.random).map((option) => option.label);
      this.startPlay(rule.inside, rule.outside);
    }
    this.ctx.track('game_started', { players: players.length, mode: room.mode });
    this.broadcast();
  }

  private drawRule(): (typeof DECK)[number] {
    const room = this.room;
    if (room.remainingRules.length === 0) {
      room.remainingRules = shuffledIndices(this.random);
    } else {
      const previousSize = room.deckSize ?? ORIGINAL_DECK_SIZE;
      if (previousSize < DECK.length) {
        const added = Array.from({ length: DECK.length - previousSize }, (_, i) => previousSize + i);
        room.remainingRules.push(...E.shuffled(added, this.random));
      }
    }
    room.deckSize = DECK.length;
    // Alternate everyday categories and word patterns for as long as both are available.
    const preferTopic = !isTopic(room.lastFamily);
    const next = room.remainingRules.findIndex((index) => isTopic(DECK[index].family) === preferTopic);
    const differentFamily = next < 0
      ? room.remainingRules.findIndex((index) => DECK[index].family !== room.lastFamily)
      : next;
    const [index] = room.remainingRules.splice(Math.max(0, differentFamily), 1);
    const rule = DECK[index];
    room.lastFamily = rule.family;
    return rule;
  }

  private setRule(player: Player, msg: Msg): void {
    const rule = E.cleanText(msg.rule, 120);
    const inside = E.cleanWord(msg.inside);
    const outside = E.cleanWord(msg.outside);
    if (!rule || !inside || !outside || inside === outside) {
      this.tell(player.id, { t: 'toast', text: 'Write a rule and two different example words.' });
      return;
    }
    this.room.secret = rule;
    this.startPlay(inside, outside);
    this.broadcast();
  }

  private startPlay(inside: string, outside: string): void {
    const room = this.room;
    room.status = 'play';
    room.examples = [{ word: inside, inside: true }, { word: outside, inside: false }];
    room.roundEnds = this.ctx.now() + E.ROUND_MS;
    this.ctx.setTimer('round', room.roundEnds);
  }

  private testWord(player: Player, raw: unknown): void {
    const room = this.room;
    const word = E.cleanWord(raw);
    if (!word) return this.tell(player.id, { t: 'toast', text: 'Use one word with letters A–Z.' });
    if (player.pendingWord) return;
    const board = this.examplesFor(player.id);
    if (board.length >= E.MAX_EXAMPLES) {
      this.tell(player.id, { t: 'toast', text: 'The board is full. Time to solve.' });
      return;
    }
    if (board.some((example) => example.word === word) || (room.shareTests && room.players.some((p) => p.pendingWord === word))) {
      this.tell(player.id, { t: 'toast', text: 'That word has already been submitted.' });
      return;
    }
    if (room.mode === 'bot') {
      const rule = DECK.find((entry) => entry.label === room.secret)!;
      room.examples.push({ word, inside: rule.check(word), author: player.id });
    } else {
      player.pendingWord = word;
    }
    this.broadcast();
  }

  private openSolve(player: Player): void {
    if (player.attempt !== 'ready') return;
    player.attempt = 'choosing';
    player.solveBy = this.ctx.now() + E.SOLVE_MS;
    this.updateAttempts();
  }

  private pick(player: Player, raw: unknown): void {
    if (player.attempt !== 'choosing') return;
    if (this.ctx.now() >= player.solveBy) return this.updateAttempts();
    if (typeof raw !== 'number' || !Number.isInteger(raw) || raw < 0 || raw >= this.room.optionLabels.length) return;
    if (this.room.optionLabels[raw] === this.room.secret) return this.finish(player);
    player.attempt = 'wrong';
    player.solveBy = 0;
    this.updateAttempts();
  }

  private updateAttempts(): void {
    const room = this.room;
    const now = this.ctx.now();
    let next = Infinity;
    for (const player of this.inGame()) {
      if (player.attempt !== 'choosing') continue;
      if (player.solveBy <= now) {
        player.attempt = 'expired';
        player.solveBy = 0;
      } else {
        next = Math.min(next, player.solveBy);
      }
    }
    if (now >= room.roundEnds && next === Infinity) return this.finish(null);
    if (room.mode === 'bot' && this.inGame().every((p) => p.attempt === 'expired' || p.attempt === 'wrong')) {
      return this.finish(null);
    }
    if (next === Infinity) this.ctx.clearTimer('solve');
    else this.ctx.setTimer('solve', next);
    this.broadcast();
  }

  private submitGuess(player: Player, raw: unknown): void {
    const guess = E.cleanText(raw, 120);
    if (!guess || player.pendingGuess) return;
    player.pendingGuess = guess;
    this.broadcast();
  }

  private verdict(msg: Msg): void {
    if (typeof msg.id !== 'string' || typeof msg.accept !== 'boolean') return;
    const player = this.byId(msg.id);
    if (!player?.inGame || player.id === this.room.judge) return;
    if (msg.kind === 'word' && player.pendingWord && player.pendingWord === msg.text) {
      if (this.examplesFor(player.id).length < E.MAX_EXAMPLES) {
        this.room.examples.push({ word: player.pendingWord, inside: msg.accept, author: player.id });
      }
      player.pendingWord = '';
    } else if (msg.kind === 'guess' && player.pendingGuess && player.pendingGuess === msg.text) {
      if (msg.accept) return this.finish(player);
      player.pendingGuess = '';
      this.tell(player.id, { t: 'toast', text: 'That’s not it. You can guess again.' });
    } else {
      return;
    }
    this.broadcast();
  }

  private finish(winner: Player | null, result = winner ? 'Rule cracked!' : 'Nobody cracked the rule.'): void {
    const room = this.room;
    const played = room.status === 'play';
    room.status = 'result';
    room.winner = winner?.id ?? null;
    room.result = result;
    if (winner) winner.score++;
    this.ctx.clearTimer('round');
    this.ctx.clearTimer('solve');
    if (played) {
      const players = this.inGame().filter((p) => p.id !== room.judge);
      this.saveGame(players.map((p) => reportPlayer(p, winner && p !== winner ? 2 : 1, p === winner, {})), winner?.name ?? null);
    }
    this.broadcast();
  }

  private examplesFor(forId: string | null): Example[] {
    const room = this.room;
    if (room.shareTests || (forId !== null && forId === room.judge)) return room.examples;
    return room.examples.filter((example) => !example.author || example.author === forId);
  }

  protected view(forId: string | null): Msg {
    const room = this.room;
    const me = this.byId(forId);
    const judging = Boolean(me && me.id === room.judge);
    const revealed = room.status === 'result';
    const inRound = room.status === 'setup' || room.status === 'play';
    const now = this.ctx.now();
    return {
      t: 'state',
      code: room.code, public: room.public, status: room.status, game: room.game, mode: room.mode,
      crew: room.crew, crewStatus: room.crewStatus, shareTests: room.shareTests,
      judge: inRound || revealed ? room.judge : null,
      secret: revealed || (judging && room.status === 'play') ? room.secret : '',
      examples: room.status === 'play' ? this.examplesFor(forId).map(({ word, inside }) => ({ word, inside })) : [],
      endsIn: inRound ? Math.max(0, room.roundEnds - now) : 0,
      result: revealed ? room.result : '',
      winner: revealed ? room.winner : null,
      attempt: room.status === 'play' ? me?.attempt : undefined,
      solveIn: room.status === 'play' && me?.attempt === 'choosing' ? Math.max(0, me.solveBy - now) : 0,
      choices: room.status === 'play' && me?.attempt === 'choosing' ? room.optionLabels : [],
      pendingWord: room.status === 'play' ? me?.pendingWord || '' : '',
      pendingGuess: room.status === 'play' ? me?.pendingGuess || '' : '',
      submissions: room.status === 'play' && judging ? this.inGame().filter((p) => p.pendingWord || p.pendingGuess)
        .map((p) => ({ id: p.id, name: p.name, word: p.pendingWord, guess: p.pendingGuess })) : [],
      players: room.players.map(({ id, name, isHost, connected, inGame, score, color }) => ({
        id, name, isHost, connected, inGame, score, color,
      })),
    };
  }
}

function shuffledIndices(random: () => number): number[] {
  return E.shuffled(DECK.map((_rule, index) => index), random);
}

export const secretSauce: GameModule = {
  id: GAME,
  maxMsgBytes: 1024,
  rate: { perSec: 4, burst: 12 },
  create(ctx, opts) {
    return new SecretSauceRoom(ctx, {
      code: ctx.code, public: opts.public, status: 'lobby', game: 0, players: [], crew: null, crewStatus: '',
      mode: 'bot', shareTests: true, judge: null, lastJudge: null, secret: '', optionLabels: [], examples: [], roundEnds: 0,
      winner: null, result: '', remainingRules: [], lastFamily: '', replayId: null,
    });
  },
  restore(ctx, snap) {
    const room = snap as Room;
    room.shareTests ??= true;
    restoreSeats(ctx, room);
    return new SecretSauceRoom(ctx, room);
  },
};
