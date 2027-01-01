import { env, runInDurableObject, SELF } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { RULES } from '../src/data/secret-sauce-rules.js';
import { PASSAGES } from '../src/data/fast-fingers-passages.js';
import { CATEGORIES } from '../src/data/liar-words.js';
import { QUESTIONS } from '../src/data/liar-numbers.js';
import ANIMALS_TEXT from '../src/data/forehead/animals.txt';
import * as decks from '../src/db/decks';
import { GAMES } from '../src/games';
import { room, type Msg } from './helpers';

const db = () => env.DB;

describe('decks in D1', () => {
  it('are whole, and in the order running rooms and the daily puzzles number them by', async () => {
    expect(await decks.liarWords(db(), [])).toHaveLength(Object.values(CATEGORIES).flat().length);
    expect((await decks.liarWords(db(), ['Tea', 'Drinks'])).map((w) => w.word).sort()).toEqual([...CATEGORIES.Drinks].sort());
    expect(await decks.liarQuestions(db())).toHaveLength(QUESTIONS.length);
    expect(await decks.sauceRules(db())).toEqual(RULES.map((rule) => ({ ...rule })));
    expect(await decks.foreheadCards(db(), 'animals')).toBe(ANIMALS_TEXT.trim());
    expect(await decks.passageCount(db())).toBe(PASSAGES.length);
    expect(await decks.passage(db(), 7)).toBe(PASSAGES[7]);
    await expect(decks.passage(db(), PASSAGES.length)).rejects.toThrow('missing passage');
  });

  it('gives the page every Fast Fingers paragraph for practice', async () => {
    const res = await SELF.fetch('https://play.test/api/fast-fingers/passages');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ passages: PASSAGES });
  });
});

/** A started game as it was saved before its deck moved to D1 (`strip` takes the new fields out), then upgraded. */
async function upgraded(game: string, settings: Msg, strip: (snap: any) => void): Promise<{ before: any; after: any }> {
  const { clients, code } = await room(game, ['Ann', 'Bob', 'Cat']);
  clients[0].send({ t: 'begin', settings });
  await clients[0].state((s) => s.status !== 'lobby');
  const result = await runInDurableObject(env.ROOMS.get(env.ROOMS.idFromName(`${game}:${code}`)), async (i) => {
    const object = i as any;
    const before = structuredClone(object.game.room);
    const after = structuredClone(before);
    strip(after);
    await GAMES[game].upgrade!(object.roomCtx(), after);
    return { before, after };
  });
  clients.forEach((c) => c.close());
  return result;
}

describe('rooms mid-game when the decks moved', () => {
  it('The Liar: gets the words a caught liar chooses from', async () => {
    const { before, after } = await upgraded('the-liar', { play: 'words', liarKnows: false }, (r) => { delete r.choices; });
    expect(after.choices).toHaveLength(before.choices.length);
    expect(after.choices).toContain(before.word);
    expect(after.choices).not.toContain(before.decoy);
  });

  it('Alzheimer\'s: gets spare words for everyone', async () => {
    const { before, after } = await upgraded('alzheimers', {}, (r) => r.players.forEach((p: Msg) => { delete p.ideas; }));
    expect(after.players.map((p: any) => p.ideas.length)).toEqual(before.players.map((p: any) => p.ideas.length));
  });

  it('The Secret Sauce: gets its rule back from its label', async () => {
    const { before, after } = await upgraded('the-secret-sauce', { mode: 'bot' }, (r) => { delete r.rule; });
    expect(before.rule).toBeTruthy();
    expect(after).toEqual(before);
  });

  it('Forehead: gets the same cards under the same numbers', async () => {
    const { before, after } = await upgraded('forehead', { deck: 'animals' }, (r) => { delete r.deckText; });
    expect(before.deckText).toBeTruthy();
    expect(after).toEqual(before);
  });

  it('Wordwich: gets its letter pairs', async () => {
    const { before, after } = await upgraded('wordwich', {}, (r) => { delete r.pairs; });
    expect(Object.keys(before.pairs).length).toBeGreaterThan(0);
    expect(after).toEqual(before);
  });
});
