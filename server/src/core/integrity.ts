// Fair-play signs (Nov 30), only in the games listed here for now.
// - automated: the player's browser reports navigator.webdriver (driven by automation software:
//   test tools, bots, AI agents), or the page saw Claude in Chrome's own Stop button appear on it
//   (`agent`, see web/shared/integrity.js). They still play, wear a badge, and their results are never saved.
// - elsewhere: the player is on another tab or app while a round is on. Shown to everyone, no penalty.
// Both come from the browser, so they're signs for the room, never proof; nobody is punished for them.

export const INTEGRITY_GAMES = new Set(['lettuce-party', 'melonburst', 'rotten', 'a-to-zap', 'fast-fingers']);

/** A dailies / practice request from an automated browser (shared/cloud.js adds the header). */
export const automatedRequest = (request: Request, game: string): boolean =>
  INTEGRITY_GAMES.has(game) && request.headers.get('X-Automated') === '1';

interface Marked {
  automated?: boolean;
  agent?: boolean;
  elsewhere?: boolean;
  connected: boolean;
}

/** The fields a game adds to each player in its view. `live`: a round is being played right now. */
export const seatMarks = (p: Marked, live: boolean) => ({
  ...(p.automated ? { automated: true } : {}),
  ...(p.automated && p.agent ? { agent: true } : {}),
  ...(live && p.connected && p.elsewhere ? { elsewhere: true } : {}),
});
