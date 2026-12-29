import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { DECKS, newestSeed } from '../../../scripts/build-decks.mjs';
import * as E from '../js/engine.js';
import { WORLD } from '../../../server/src/data/pin-drop-world.js';
import { PAKISTAN } from '../../../server/src/data/pin-drop-pakistan.js';

const at = (lat, lng) => ({ lat, lng });
const LONDON = at(51.5074, -0.1278);
const PARIS = at(48.8566, 2.3522);
const NEW_YORK = at(40.7128, -74.0060);
const SYDNEY = at(-33.8688, 151.2093);
const KARACHI = at(24.8607, 67.0011);
const LAHORE = at(31.5204, 74.3587);
const ISLAMABAD = at(33.6844, 73.0479);

test('haversine matches known city distances', () => {
  for (const [a, b, km] of [
    [LONDON, PARIS, 344], [LONDON, NEW_YORK, 5570], [KARACHI, LAHORE, 1033], [LAHORE, ISLAMABAD, 270], [LONDON, SYDNEY, 16994],
  ]) {
    assert.ok(Math.abs(E.distanceKm(a, b) - km) < 3, `${km}: got ${E.distanceKm(a, b)}`);
    assert.equal(E.distanceKm(a, b), E.distanceKm(b, a));
  }
  assert.equal(E.distanceKm(LONDON, LONDON), 0);
  // Across the date line and to the poles
  assert.ok(Math.abs(E.distanceKm(at(0, 179.5), at(0, -179.5)) - 111.2) < 0.5);
  assert.ok(Math.abs(E.distanceKm(at(90, 0), at(-90, 0)) - Math.PI * E.EARTH_KM) < 0.01);
});

test('points fall off smoothly with distance, with a bullseye bonus', () => {
  assert.deepEqual(E.scorePin(0, 'world'), { points: 1200, bullseye: true });
  assert.deepEqual(E.scorePin(50, 'world'), { points: 1200, bullseye: true });
  assert.deepEqual(E.scorePin(8, 'pakistan'), { points: 1200, bullseye: true });
  assert.equal(E.scorePin(9, 'pakistan').bullseye, false);
  assert.deepEqual(E.scorePin(null, 'world'), { points: 0, bullseye: false });
  let last = Infinity;
  for (let km = 51; km < 20000; km += 37) {
    const { points } = E.scorePin(km, 'world');
    assert.ok(points <= last && points >= 0 && points <= 1000);
    last = points;
  }
  // London → Paris is a fine guess for the world, a bad one inside Pakistan; Karachi → Lahore is nothing in Pakistan
  assert.ok(E.scorePin(E.distanceKm(LONDON, PARIS), 'world').points > 750);
  assert.ok(E.scorePin(E.distanceKm(LAHORE, ISLAMABAD), 'pakistan').points < 300);
  assert.ok(E.scorePin(E.distanceKm(KARACHI, LAHORE), 'pakistan').points < 10);
  // 100 km off: fine in World, poor in Pakistan
  assert.ok(E.scorePin(100, 'world').points > 900);
  assert.ok(E.scorePin(100, 'pakistan').points < 650);
});

test('pins are cleaned: ranges, wrapping, junk', () => {
  assert.deepEqual(E.cleanPin(10, 190), { lat: 10, lng: -170 });
  assert.deepEqual(E.cleanPin(-10, -540), { lat: -10, lng: 180 - 360 });
  assert.deepEqual(E.cleanPin(33.123456789, 73.987654321), { lat: 33.12346, lng: 73.98765 });
  for (const [lat, lng] of [[91, 0], [-90.1, 0], [NaN, 1], [1, Infinity], ['1', 2], [null, 2], [1, 1e9]]) {
    assert.equal(E.cleanPin(lat, lng), null);
  }
});

test('distances read naturally', () => {
  assert.equal(E.formatKm(312.4), '312 km');
  assert.equal(E.formatKm(9812.2), '9,812 km');
  assert.equal(E.formatKm(4.24), '4.2 km');
  assert.equal(E.formatKm(0.652), '650 m');
  assert.equal(E.formatKm(null), 'No pin');
});

test('games get mostly easy and medium places, spread out, no repeats', () => {
  assert.deepEqual(E.difficultyMix(10), { e: 5, m: 4, h: 1 });
  for (const [label, rows, spread] of [['world', WORLD, 300], ['pakistan', PAKISTAN, 25]]) {
    const places = rows.map(([name, lat, lng, diff, kind]) => ({ name, lat, lng, diff, kind }));
    let seed = 7;
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const seen = [];
    for (const n of [5, 10, 15, 15, 15]) {
      const picks = E.pickPlaces(places, n, random, { seen, spreadKm: spread });
      assert.equal(picks.length, n, label);
      assert.equal(new Set(picks).size, n, label);
      assert.equal(places[picks[0]].diff, 'e', label + ' opens easy');
      const mix = E.difficultyMix(n);
      for (const d of ['e', 'm', 'h']) assert.equal(picks.filter((i) => places[i].diff === d).length, mix[d]);
      for (const i of picks) for (const j of picks) if (i !== j) assert.ok(E.distanceKm(places[i], places[j]) >= spread, label + ' spread');
      for (let k = 1; k < picks.length; k++) {
        if (places[picks[k]].kind === places[picks[k - 1]].kind) {
          // Only allowed when nothing else was left
          assert.ok(picks.slice(k).every((i) => places[i].kind === places[picks[k]].kind));
        }
      }
      assert.ok(picks.every((i) => !seen.includes(i)) || seen.length > 40, label + ' fresh places first');
      seen.push(...picks);
    }
  }
});

test('ties share a finishing place', () => {
  assert.deepEqual(E.ranks([900, 900, 500, 1200]), [2, 2, 4, 1]);
});

test('place data: large, valid, no duplicates, Pakistan inside Pakistan', () => {
  assert.ok(WORLD.length >= 550, 'world has ' + WORLD.length);
  assert.ok(PAKISTAN.length >= 300, 'pakistan has ' + PAKISTAN.length);
  for (const [label, rows] of [['world', WORLD], ['pakistan', PAKISTAN]]) {
    const names = rows.map((r) => r[0].toLowerCase());
    assert.equal(new Set(names).size, names.length, label + ' has duplicate names: '
      + names.filter((n, i) => names.indexOf(n) !== i).join(', '));
    const counts = { e: 0, m: 0, h: 0 };
    for (const [name, lat, lng, diff, kind, , fact] of rows) {
      assert.ok(typeof name === 'string' && name.trim() === name && name.length > 1 && name.length <= 40, label + ': ' + name);
      assert.ok(Number.isFinite(lat) && lat >= -90 && lat <= 90, name + ' lat');
      assert.ok(Number.isFinite(lng) && lng >= -180 && lng <= 180, name + ' lng');
      assert.ok(diff in counts, name + ' difficulty');
      assert.ok(kind in E.KINDS, name + ' kind ' + kind);
      assert.ok(fact === undefined || (typeof fact === 'string' && fact.length <= 120 && /[.!]$/.test(fact)), name + ' fact');
      counts[diff]++;
    }
    // Mostly easy and medium, and enough of each for back-to-back 15-round games
    assert.ok(counts.e + counts.m > rows.length * 0.6, label + ' mix');
    assert.ok(counts.e >= 30 && counts.h >= 10, label + JSON.stringify(counts));
  }
  for (const [name, lat, lng] of PAKISTAN) {
    assert.ok(lat >= 23.5 && lat <= 37.2 && lng >= 60.8 && lng <= 77.9, name + ' is outside Pakistan');
  }
  // Spot checks against well-known positions
  const find = (rows, n) => rows.find((r) => r[0] === n);
  assert.ok(E.distanceKm(at(...find(PAKISTAN, 'K2').slice(1, 3)), at(35.88, 76.51)) < 2);
  assert.ok(E.distanceKm(at(...find(WORLD, 'Eiffel Tower').slice(1, 3)), at(48.858, 2.294)) < 1);
  assert.ok(E.distanceKm(at(...find(PAKISTAN, 'Badshahi Mosque').slice(1, 3)), at(...find(PAKISTAN, 'Lahore').slice(1, 3))) < 10);
});

test('the D1 seed matches the source (run node scripts/build-decks.mjs after an edit)', () => {
  assert.equal(readFileSync(newestSeed('pin_drop'), 'utf8'), DECKS.pin_drop());
});
