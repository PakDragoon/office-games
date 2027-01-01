import type { GameRoom } from './do/GameRoom';
import type { Lobby } from './do/Lobby';
import type { Hub } from './do/Hub';

export interface Env {
  ASSETS: Fetcher;
  ROOMS: DurableObjectNamespace<GameRoom>;
  LOBBY: DurableObjectNamespace<Lobby>;
  /** One per signed-in player: their open tabs, online status and invites (server/src/do/Hub.ts). */
  HUB: DurableObjectNamespace<Hub>;
  DB: D1Database;
  /** Workers AI: the judges in Leonardo Da Cringey (core/judge.ts) and Bad Alibi (core/story-judge.ts). */
  AI?: Ai;
  /** "1" (tests, local .dev.vars only): marks without the AI, and no sign-in needed to use the judge. */
  JUDGE_FAKE?: string;
  /** Secret code: /leonardo-da-cringey/#pass=<code> hosts any number of AI games a day, signed in or not (dashboard secret). */
  JUDGE_PASS?: string;
  EVENTS?: AnalyticsEngineDataset;
  /** Firebase project whose ID tokens we accept. */
  FIREBASE_PROJECT: string;
  /** HMAC key for guest ids and daily seeds (wrangler secret). */
  SERVER_SECRET?: string;
  /** "1" closes the site with a maintenance page (dashboard variable; see server/src/maintenance.ts). */
  MAINTENANCE?: string;
  /** Optional one line shown on the maintenance page. */
  MAINTENANCE_MESSAGE?: string;
  /** Optional secret: ?bypass=<key> lets that browser in while the site is closed. */
  MAINTENANCE_KEY?: string;
}
