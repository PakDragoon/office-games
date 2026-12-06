import { env, SELF } from 'cloudflare:test';
import { expect, it } from 'vitest';
import { newGuest } from '../src/auth';
import { utcDay } from '../src/daily';

const url = 'https://play.test/api';
const played = (headers?: HeadersInit) => SELF.fetch(url + '/daily/played', { headers });

it('lists only today’s finished dailies for the current player, including all four Lettuce Party modes', async () => {
  const guest = await newGuest('test-secret');
  const other = await newGuest('test-secret');
  const headers = { 'X-Guest': guest.token, 'Content-Type': 'application/json' };
  const play = (action: string, body = {}) => SELF.fetch(url + '/melonburst/daily/' + action, {
    method: 'POST', headers, body: JSON.stringify(body),
  });
  const day = utcDay();
  const yesterday = utcDay(new Date(Date.now() - 86400000));
  const insert = env.DB.prepare(
    "INSERT INTO daily_results (game, day, player_id, name, score, at) VALUES (?, ?, ?, 'Guest', 1, 1)",
  );
  const modes = ['classic', 'counts', 'ladder', 'hotcold'].map(mode => 'lettuce-party:' + mode);
  await env.DB.batch([
    ...modes.map(game => insert.bind(game, day, 'g:' + guest.id)),
    insert.bind('rotten', yesterday, 'g:' + guest.id),
    insert.bind('guesstimate', day, 'g:' + other.id),
  ]);

  expect((await play('next')).ok).toBe(true);
  expect(await (await played(headers)).json()).toEqual({ day, played: expect.arrayContaining(modes) });
  let done = false;
  for (const ch of 'abcdefghijklmnopqrstuvwxyz') {
    const response = await play('guess', { ch, name: 'Guest' });
    expect(response.ok).toBe(true);
    ({ done } = await response.json<{ done: boolean }>());
    if (done) break;
  }
  expect(done).toBe(true);

  const response = await played(headers);
  expect(response.status).toBe(200);
  expect(response.headers.get('Cache-Control')).toBe('private, no-store');
  const result = await response.json<{ day: string; played: string[] }>();
  expect(result.day).toBe(day);
  expect(result.played.sort()).toEqual([...modes, 'melonburst'].sort());
  expect(await (await played({ 'X-Guest': other.token })).json()).toEqual({ day, played: ['guesstimate'] });
});

it('returns an empty list for missing or invalid credentials', async () => {
  for (const headers of [undefined, { 'X-Guest': 'g_invalid.signature', Authorization: 'Bearer invalid' }]) {
    const response = await played(headers);
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(await response.json()).toEqual({ day: utcDay(), played: [] });
  }
});
