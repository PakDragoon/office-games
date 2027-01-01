// The contract between a room (the Durable Object) and a game's rules.
// Nothing in here knows about Cloudflare: a game module only talks to RoomCtx.

import type { LiarQuestion, LiarWord, PeckingCategory, PinPlace, SauceRule } from '../db/decks';
import type { Opinion, Verdict } from './judge';
import type { Hearing, Ruling, Statement } from './story-judge';
import type { SavedRound } from '../db/rounds';
import type { Stroke } from './png';

/** Bump when the browser and server message formats stop matching; old tabs are asked to reload. */
export const PROTOCOL = 7;

export type Msg = Record<string, unknown> & { t?: unknown };

/** Who a connection is, as far as the server could verify. */
export interface Identity {
  /** Firebase uid when the player signed in with Google and the token checked out. */
  uid: string | null;
  /** Server-signed guest id when not signed in. */
  guest: string | null;
  photo: string;
}

/** Results a game hands back at the end of a game, written to D1 by the room. */
export interface GameReport {
  game: string;
  room: string;
  crew: string | null;
  winner: string | null;
  players: Array<{
    name: string;
    uid: string | null;
    guest: string | null;
    /** A computer player: never written anywhere (no stats, no crew rows). */
    bot?: boolean;
    /** A browser driven by automation software (core/integrity.ts): never written anywhere either. */
    automated?: boolean;
    place: number;
    won: boolean;
    /** Game-specific numbers to add to the player's stats (words, splats, points...). */
    stats: Record<string, number>;
    /** Numbers where the stat keeps the highest value seen (longest word...). */
    max?: Record<string, number>;
    /** Numbers where the stat keeps the lowest value seen (fewest questions...). List them in BEST_STATS as 'min'. */
    min?: Record<string, number>;
    /**
     * Running streaks: name -> did this game continue it. A hit adds 1, a miss resets it to 0, and
     * `best<Name>` (bestStreak for "streak") keeps the highest value the streak ever reached.
     */
    streaks?: Record<string, boolean>;
    /**
     * Counts per choice, e.g. { opener: 'crane' } adds 1 to "opener:crane". Keys are lower-case
     * letters/numbers; a player keeps at most 40 different choices per group (see TALLY_MAX).
     */
    tally?: Record<string, string>;
  }>;
}

/** A rating as shown to players (the exact numbers stay on the server). */
export interface RatingInfo {
  rating: number;
  rd: number;
  /** Rated games so far. */
  games: number;
  /** Still settling: the number is a rough guess, shown with a question mark. */
  provisional: boolean;
}

/** What one finished game did to one player's rating. */
export interface RatingChange extends RatingInfo {
  before: number;
  delta: number;
}

/** One seat of a finished game, for rating. Seats with `bot: true` make the whole game unrated. */
export interface RatedEntry {
  uid: string | null;
  guest: string | null;
  /** Finishing place, 1 = best; equal places are a tie. */
  place: number;
  bot?: boolean;
}

export interface RoomCtx {
  readonly code: string;
  now(): number;
  send(connId: string, msg: Msg): void;
  /** Close one connection (after any message already sent to it). */
  close(connId: string, reason?: string): void;
  /** Last moment this connection was heard from: any message or keep-alive ping. 0 if gone. */
  lastSeen(connId: string): number;
  identity(connId: string): Identity;
  setTimer(name: string, at: number): void;
  clearTimer(name: string): void;
  /** Persist the room's snapshot after this event. Call it for every change worth surviving a restart. */
  dirty(): void;
  random(): number;
  /** Save a finished game's results; returns a status line for the room (crew totals etc.). */
  report(r: GameReport): Promise<string>;
  /** Keep a replay of a finished game (compressed, shareable by id); null when it could not be kept. */
  saveReplay(game: string, payload: unknown, playerIds: string[]): Promise<string | null>;
  /** Look up how many games a crew has played (for the lobby's crew line). */
  crewInfo(game: string, name: string): Promise<{ games: number } | null>;
  track(event: string, data?: Record<string, string | number>): void;
  /** Run async work (saving results, looking up a crew) and save the room again when it finishes. */
  later(work: () => Promise<void>): void;
  /** Current ratings for these people, same order (null: no id, or the game isn't rated). */
  ratings(game: string, who: Array<{ uid: string | null; guest: string | null }>): Promise<Array<RatingInfo | null>>;
  /** Rate a finished game; same order as `entries`, null for anyone not rated (see db/ratings.ts for the rules). */
  rate(game: string, entries: RatedEntry[]): Promise<Array<RatingChange | null>>;
  /** Tell the game's lobby (Quick Play / public list) how this room looks now. */
  listing(l: Listing | null): void;
  /** Items these players had lately in `game` (e.g. 'the-liar:numbers'), newest first, keyed by player id ("u:…" / "g:…"). */
  seenItems(game: string, players: string[]): Promise<Record<string, string[]>>;
  /** Remember that these players have had these items. */
  markSeen(game: string, players: string[], items: string[]): Promise<void>;
  /** One player's vote on an item: 1 good, -1 bad, 0 takes it back. */
  voteItem(game: string, player: string, item: string, vote: number): Promise<void>;
  trustRounds(): Promise<TrustRound[]>;
  brainrotClips(): Promise<BrainrotClip[]>;
  /** Spoiler Stripes: every film in play, without its colours. */
  stripeFilms(): Promise<StripeFilm[]>;
  /** Spoiler Stripes: the colours of these films (base64 RGB bytes), by film id. */
  stripeColours(ids: number[]): Promise<Record<string, string>>;
  /** Leonardo Da Cringey: every word in play. */
  cringeyWords(): Promise<string[]>;
  /** Marks from the AI judge for one drawing. Throws when the judge can't answer. */
  judgeArt(opinion: Opinion, word: string, strokes: Stroke[], style: string): Promise<Verdict>;
  /** Whether the daily limits on the AI judge count (not in tests and local play). */
  readonly judgeLimits: boolean;
  /** Is this the secret code that lifts the daily limits (JUDGE_PASS)? */
  judgePass(code: unknown): boolean;
  /** Book an AI game for this host; says whose daily limit is reached if it can't. */
  bookJudge(host: string, units: number, unlimited: boolean): Promise<'ok' | 'host' | 'site'>;
  returnJudge(units: number, host: string | null, bookedAt: number): Promise<void>;
  /** Leonardo Da Cringey: keep a judged round for tuning the judge (30 days, no names). */
  saveRound(round: SavedRound): Promise<void>;
  /** Bad Alibi: every case in play, and the questions that fit any case. */
  alibiCases(): Promise<{ cases: AlibiCase[]; questions: string[] }>;
  /** Bad Alibi: do two answers tell the same story? Throws when the AI can't answer. */
  judgeStory(h: Hearing): Promise<Ruling>;
  /** Bad Alibi: the judge's closing line for a round. Throws when the AI can't answer. */
  roastStory(crime: string, suspects: [string, string], statements: Statement[]): Promise<string>;
  /** Book the AI for a game; false when the host or the site has had enough today. Return the rest with returnJudge. */
  bookStories(host: string, units: number): Promise<boolean>;
  /** Pecking Order: id and prompt of every category in a deck ('mix', 'pk' or 'world'). */
  peckingPool(deck: string): Promise<Array<{ id: string; prompt: string }>>;
  /** Pecking Order: these categories in full, in this order (values included: keep them on the server). */
  peckingCategories(ids: string[]): Promise<PeckingCategory[]>;
  /** Pin Drop: every place on a map (coordinates included: keep them on the server). */
  pinPlaces(map: string): Promise<PinPlace[]>;
  /** The Liar: the words of these categories (all when empty). */
  liarWords(categories: string[]): Promise<LiarWord[]>;
  /** The Liar: every Numbers question. */
  liarQuestions(): Promise<LiarQuestion[]>;
  /** Alzheimer's: this many random things that are easy to draw. */
  drawableWords(count: number): Promise<string[]>;
  /** The Secret Sauce: every rule of the Bot Judge's. */
  sauceRules(): Promise<SauceRule[]>;
  /** Forehead: a deck as text, a card per line (`Name|alias`). */
  foreheadCards(deck: string): Promise<string>;
  /** Wordwich: the letter pairs for a minimum word length, each with example words. */
  wordwichPairs(minLength: number): Promise<Record<string, string[]>>;
  /** Fast Fingers: how many paragraphs there are (numbered from 0), and one of them. */
  passageCount(): Promise<number>;
  passage(id: number): Promise<string>;
  /** Back to School: every active question id (with subject and grade) of these subjects. */
  schoolPool(subjects: string[]): Promise<Array<{ id: string; subject: string; grade: number }>>;
  /** Back to School: the full rows of these questions (answers included: keep them on the server). */
  schoolQuestions(ids: string[]): Promise<Array<{
    id: string; subject: string; grade: number; question: string; options: string[]; correct: number; explanation: string;
  }>>;
}

export interface Listing {
  public: boolean;
  status: string;
  players: number;
  max: number;
  host: string;
  /** Average rating of the people seated (for rated games), for Quick Play matching. */
  rating?: number | null;
}

export interface GameInstance {
  /** A connection said who it is. Must answer with welcome or reject. */
  join(connId: string, msg: Msg): void;
  message(connId: string, msg: Msg): void;
  /** The connection closed (tab closed, network gone, replaced by a rejoin). */
  close(connId: string): void;
  timer(name: string): void;
  /** True while the room holds players worth keeping (the room is deleted some time after this goes false). */
  occupied(): boolean;
  snapshot(): unknown;
}

export interface GameModule {
  id: string;
  /** Largest message a player may send, in bytes. */
  maxMsgBytes: number;
  /** Sustained messages per second per connection, and the burst allowed on top. */
  rate: { perSec: number; burst: number };
  create(ctx: RoomCtx, opts: { public: boolean }): GameInstance;
  /**
   * Fill in, from the database, what a room saved by an earlier version lacks (changes `snap`). Runs before restore,
   * and the room takes no messages until it is done. If it throws, the room is tried again on the next message.
   */
  upgrade?(ctx: RoomCtx, snap: unknown): Promise<void>;
  restore(ctx: RoomCtx, snap: unknown): GameInstance;
}

export interface TrustRound {
  rule: string; title: string; hint: string; heli: number; car: number; van: number;
}

/** evidence and questions are lists. */
export interface AlibiCase { id: string; crime: string; evidence: string[]; questions: string[] }

export interface StripeFilm { id: number; title: string; year: number; source: string; easy: number; rivals: string }

export interface BrainrotClip { rivals: string; focus: string; cat: number; region: string; photo: string; alt: string; label: string; clip: string }
