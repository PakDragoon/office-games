import { env, SELF } from 'cloudflare:test';
import { expect, it } from 'vitest';
import { recordGame } from '../src/db/stats';

it('counts a finished room once and groups daily modes under their game card', async () => {
  await recordGame(env.DB, {
    game: 'lettuce-party',
    room: 'ABCD',
    crew: null,
    winner: null,
    players: ['Sam', 'Alex'].map((name, i) => ({
      name, uid: null, guest: name, place: i + 1, won: false, stats: { plays: 1 },
    })),
  });
  const daily = env.DB.prepare(
    "INSERT INTO daily_results (game, day, player_id, name, score, at) VALUES (?1, '2026-12-01', 'g:Sam', 'Sam', 1, 1)",
  );
  await env.DB.batch([daily.bind('lettuce-party:classic'), daily.bind('lettuce-party:counts'), daily.bind('rotten')]);

  const response = await SELF.fetch('https://test.local/api/play-counts');
  expect(response.status).toBe(200);
  expect(response.headers.get('Cache-Control')).toContain('max-age=300');
  const counts = await response.json<Record<string, number>>();
  expect(counts).toMatchObject({ 'lettuce-party': 3, rotten: 1, forehead: 0 });
  expect(counts).not.toHaveProperty('lettuce-party:classic');
});
