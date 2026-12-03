// Pin Drop rules, shared by the server (server/src/games/pin-drop.ts) and the browser. Pure: no DOM, no network.

export const MAX_PLAYERS = 8;
export const MIN_PLAYERS = 1;
export const ROUND_MS = 20_000;
/** Reveal: fly to the answer, draw the lines, count up the points, then the next place. */
export const REVEAL_MS = 9_000;
export const ROUND_CHOICES = [5, 10, 15];
export const DEFAULT_ROUNDS = 10;
export const EARTH_KM = 6371;

/**
 * How each map scores. points = 1000 · e^(−km / scale), a full 1000 inside the bullseye plus a bonus.
 * World: 500 km off still earns ~720. Pakistan is much stricter: 100 km off earns ~610, 300 km ~220.
 */
export const MAPS = {
  world: { label: 'World', scale: 1500, bullseye: 50 },
  pakistan: { label: 'Pakistan', scale: 200, bullseye: 8 },
};
export const BULLSEYE_BONUS = 200;
export const MAX_POINTS = 1000;

/** What kind of place a round shows (the only hint players get). */
export const KINDS = {
  city: 'City',
  landmark: 'Landmark',
  nature: 'Nature',
  holy: 'Holy site',
  history: 'History',
  sport: 'Sport',
  pop: 'Pop culture',
  event: 'Where it happened',
};

export const isMap = (v) => v === 'world' || v === 'pakistan';

const rad = (d) => (d * Math.PI) / 180;

/** Great-circle distance in km (haversine). */
export function distanceKm(a, b) {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Points for a pin this far off on this map. No pin: 0. */
export function scorePin(km, map) {
  const m = MAPS[map] || MAPS.world;
  if (km == null || !Number.isFinite(km)) return { points: 0, bullseye: false };
  if (km <= m.bullseye) return { points: MAX_POINTS + BULLSEYE_BONUS, bullseye: true };
  return { points: Math.round(MAX_POINTS * Math.exp(-km / m.scale)), bullseye: false };
}

/** A pin from a player: real numbers, latitude in range, longitude wrapped to −180..180. Null if not a pin. */
export function cleanPin(lat, lng) {
  if (typeof lat !== 'number' || typeof lng !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || Math.abs(lng) > 1e6) return null;
  const x = ((lng + 180) % 360 + 360) % 360 - 180;
  return { lat: Math.round(lat * 1e5) / 1e5, lng: Math.round(x * 1e5) / 1e5 };
}

/** "312 km", "4.2 km", "650 m", "9,812 km". */
export function formatKm(km) {
  if (km == null || !Number.isFinite(km)) return 'No pin';
  if (km < 1) return Math.max(1, Math.round(km * 1000 / 10) * 10) + ' m';
  if (km < 10) return km.toFixed(1) + ' km';
  return Math.round(km).toLocaleString('en-US') + ' km';
}

export function shuffled(values, random) {
  const copy = [...values];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** How many easy / medium / hard places a game of n rounds gets: mostly easy and medium. */
export function difficultyMix(n) {
  const hard = Math.floor(n / 7);
  const medium = Math.round(n * 0.4);
  return { e: n - medium - hard, m: medium, h: hard };
}

/**
 * Pick the places for a game. `places` are { lat, lng, diff, kind } (plus anything else); returns their indexes.
 * Skips indexes in `seen` while enough are left, keeps picks at least `spreadKm` apart, opens with an easy one
 * and avoids the same kind twice in a row where it can.
 * @param {Array<{ lat: number, lng: number, diff: string, kind: string }>} places
 * @param {number} n
 * @param {() => number} random
 * @param {{ seen?: number[], spreadKm?: number }} [opts]
 * @returns {number[]}
 */
export function pickPlaces(places, n, random, { seen = [], spreadKm = 0 } = {}) {
  const mix = difficultyMix(n);
  const skip = new Set(seen);
  const chosen = [];
  const far = (i) => chosen.every((j) => distanceKm(places[i], places[j]) >= spreadKm);
  for (const diff of ['e', 'm', 'h']) {
    const all = places.map((_, i) => i).filter((i) => places[i].diff === diff);
    const fresh = all.filter((i) => !skip.has(i));
    // Fresh places first; once a difficulty runs dry the seen ones come back
    const order = [...shuffled(fresh, random), ...shuffled(all.filter((i) => skip.has(i)), random)];
    let need = mix[diff];
    for (const pass of [true, false]) {
      for (const i of order) {
        if (need <= 0) break;
        if (chosen.includes(i) || (pass && !far(i))) continue;
        chosen.push(i);
        need--;
      }
    }
  }
  // Order: an easy one first, then mixed, never the same kind twice in a row when avoidable
  const rest = shuffled(chosen, random);
  const firstEasy = rest.findIndex((i) => places[i].diff === 'e');
  const out = firstEasy >= 0 ? rest.splice(firstEasy, 1) : [];
  while (rest.length) {
    const last = places[out[out.length - 1]];
    let k = rest.findIndex((i) => !last || places[i].kind !== last.kind);
    if (k < 0) k = 0;
    out.push(rest.splice(k, 1)[0]);
  }
  return out;
}

/** Finishing places from scores, ties share a place: [900, 900, 500] → [1, 1, 3]. */
export function ranks(scores) {
  return scores.map((s) => 1 + scores.filter((t) => t > s).length);
}
