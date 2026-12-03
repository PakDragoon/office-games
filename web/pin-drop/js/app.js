import * as cloud from './cloud.js';
import * as E from './engine.js';
import { createRoomLink, quickPlay } from '../../shared/net.js';
import { markInvite } from '../../shared/invite.js';

const GAME = 'pin-drop';
// globe.gl (three.js inside), loaded only once someone is in a room. Pinned exact version + integrity hash.
const GLOBE_SRC = 'https://cdn.jsdelivr.net/npm/globe.gl@2.46.2/dist/globe.gl.min.js';
const GLOBE_SRI = 'sha384-1uolMBZ25k3zJcNwCLEv49+L+m2dZudqAzsoSAJfQTzDCSBxJzrMuZ2dkp/5JKiT';
const COLORS = ['#e8453c', '#2f7de1', '#e39a0c', '#23955f', '#9b5de5', '#e2559a', '#1497ad', '#8d6e63'];
const KIND_ICON = { city: '🏙️', landmark: '🏛️', nature: '⛰️', holy: '🕌', history: '🏺', sport: '🏟️', pop: '🎬', event: '📰' };
const PIN_SVG = '<svg class="pin" viewBox="0 0 28 38" aria-hidden="true"><path d="M14 36.5S1.5 22.6 1.5 13.2a12.5 12.5 0 0 1 25 0C26.5 22.6 14 36.5 14 36.5z"/><circle cx="14" cy="13.2" r="4.6"/></svg>';
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const motion = () => !reducedMotion.matches;
const dark = matchMedia('(prefers-color-scheme: dark)');

const $ = (id) => document.getElementById(id);
const show = (id, visible) => { $(id).hidden = !visible; };
const write = (id, value) => { $(id).textContent = value; };
const colorOf = (p) => COLORS[(p?.color ?? 0) % COLORS.length];
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

let playerName = '';
let selfId = '';
let state = null;
let endsAt = 0;
let revealAt = 0;
let busy = false;
let toastTimer;
/** My pin for this round, shown at once (the server confirms it in myPin). */
let myPin = null;
let lockedLocally = false;
let pinTimer = 0;
/** What the stage last drew, so a state update only redraws what changed. */
let drawn = { key: '', reveal: '' };

function toast(text) {
  write('toast', text);
  show('toast', true);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => show('toast', false), 3200);
}

const link = createRoomLink(GAME, {
  hello: () => ({ name: playerName, photo: cloud.getUser()?.photo || '' }),
  message(msg) {
    if (msg.t === 'welcome') selfId = msg.id;
    if (msg.t === 'state') {
      state = msg;
      endsAt = performance.now() + msg.endsIn;
      revealAt = performance.now() + msg.revealIn;
      setBusy(false);
      render();
    }
    if (msg.t === 'toast') toast(msg.text);
    if (msg.t === 'reject') goHome(msg.reason);
  },
  reconnecting: () => toast('Connection lost. Reconnecting…'),
  failed: goHome,
  gone: (reason) => goHome(reason || 'The room has closed.'),
});
const send = (t, fields = {}) => link.send({ t, ...fields });

function setBusy(pending) {
  busy = pending;
  for (const id of ['host-btn', 'join-btn', 'quick-btn']) $(id).disabled = pending;
}

function goHome(error = '') {
  link.close();
  state = null;
  selfId = '';
  setBusy(false);
  write('home-error', error);
  show('home', true);
  show('room', false);
  pauseGlobe();
}

function setName() {
  playerName = $('name-input').value.trim();
  if (!playerName) {
    write('home-error', 'Enter a name to play.');
    $('name-input').focus();
    return false;
  }
  try { localStorage.setItem(GAME + '.name', playerName); } catch { /* storage may be disabled */ }
  write('home-error', '');
  return true;
}

$('host-btn').onclick = () => {
  if (busy || !setName()) return;
  setBusy(true);
  link.host(false);
};
$('quick-btn').onclick = async () => {
  if (busy || !setName()) return;
  setBusy(true);
  try {
    const code = await quickPlay(GAME);
    if (code) link.join(code);
    else link.host(true);
  } catch (error) {
    goHome(error.message);
  }
};
$('join-form').onsubmit = (event) => {
  event.preventDefault();
  if (busy || !setName()) return;
  const code = $('code-input').value.trim().toUpperCase();
  if (!/^[A-Z]{4}$/.test(code)) {
    write('home-error', 'Room codes are four letters.');
    $('code-input').focus();
    return;
  }
  setBusy(true);
  link.join(code);
};
$('name-input').onkeydown = (event) => {
  if (event.key === 'Enter' && $('code-input').value.trim()) $('join-form').requestSubmit();
};
for (const id of ['leave', 'leave-lobby', 'final-leave']) $(id).onclick = () => goHome();
for (const opener of document.querySelectorAll('[data-rules]')) opener.onclick = () => $('rules').showModal();
$('invite').onclick = async () => {
  if (!state) return;
  const url = new URL(location.pathname, location.origin);
  url.searchParams.set('room', state.code);
  try {
    await navigator.clipboard.writeText(url.href);
    toast('Invite link copied.');
  } catch {
    toast('Share room code ' + state.code + '.');
  }
};
for (const button of document.querySelectorAll('[data-map]')) button.onclick = () => send('settings', { map: button.dataset.map });
for (const button of document.querySelectorAll('[data-rounds]')) button.onclick = () => send('settings', { rounds: Number(button.dataset.rounds) });
$('public-toggle').onchange = (event) => send('public', { on: event.target.checked });
$('crew-form').onsubmit = (event) => {
  event.preventDefault();
  send('crew', { name: $('crew-name').value });
};
$('start').onclick = $('again').onclick = () => send('begin');
$('back').onclick = () => send('lobby');
$('next-btn').onclick = () => send('next', { round: state?.round });
$('lock-btn').onclick = lockIn;
document.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && state?.status === 'play' && !$('lock-btn').disabled && !document.querySelector('dialog[open]')
    && !(event.target instanceof HTMLInputElement)) lockIn();
});

/* ---------- Placing a pin ---------- */

function canPlace() {
  const me = state?.players.find((p) => p.id === selfId);
  return state?.status === 'play' && me?.inGame && !lockedLocally && !me.locked && performance.now() < endsAt;
}

function placePin(coords) {
  if (!coords || !Number.isFinite(coords.lat) || !canPlace()) return;
  const pin = E.cleanPin(coords.lat, coords.lng);
  if (!pin) return;
  myPin = pin;
  navigator.vibrate?.(8);
  // Taps arrive quickly when people adjust: send the latest pin, a few times a second at most
  clearTimeout(pinTimer);
  pinTimer = setTimeout(sendPin, 250);
  drawMarkers(true);
  paintPlaceBar();
}

function sendPin(lock = false) {
  clearTimeout(pinTimer);
  if (!myPin || !state) return;
  send('pin', { game: state.game, round: state.round, lat: myPin.lat, lng: myPin.lng, lock });
}

function lockIn() {
  if (!myPin || !canPlace()) return;
  lockedLocally = true;
  sendPin(true);
  navigator.vibrate?.([10, 40, 18]);
  paintPlaceBar();
}

/* ---------- The globe ---------- */

const G = { globe: null, map: '', markers: [], revealMarkers: [], arcT: 1, raf: 0, paused: true };
let globeLib = null;
const geo = {};

function loadGlobeLib() {
  globeLib ||= new Promise((resolve, reject) => {
    if (window.Globe) return resolve(window.Globe);
    const script = document.createElement('script');
    Object.assign(script, { src: GLOBE_SRC, integrity: GLOBE_SRI, crossOrigin: 'anonymous', async: true });
    script.onload = () => (window.Globe ? resolve(window.Globe) : reject(new Error('no globe')));
    script.onerror = () => {
      globeLib = null;
      script.remove();
      reject(new Error('Couldn’t load the globe. Check your connection.'));
    };
    document.head.append(script);
  });
  return globeLib;
}

function loadGeo(name) {
  geo[name] ||= fetch(`geo/${name}.json`).then((res) => {
    if (!res.ok) throw new Error('map ' + res.status);
    return res.json();
  }).catch((error) => {
    delete geo[name];
    throw error;
  });
  return geo[name];
}

/** Start downloading the globe while people wait in the lobby. */
function preloadGlobe(map) {
  loadGlobeLib().catch(() => {});
  if (!earth) {
    // Warm the cache for the texture, the biggest download
    earth = new Image();
    earth.src = EARTH_SRC;
  }
  if (map === 'pakistan') loadGeo('pakistan-lines').catch(() => {});
}

const EARTH_SRC = 'geo/earth.jpg';
let earth = null;
const phone = () => Math.min(innerWidth, innerHeight) < 640;
const LINE_COLORS = {
  pak: 'rgba(196, 64, 40, 0.95)',
  prov: 'rgba(150, 90, 60, 0.85)',
  border: 'rgba(95, 82, 60, 0.75)',
};

function homeView(map) {
  const portrait = innerHeight > innerWidth * 1.15;
  if (map === 'pakistan') return { lat: 30.2, lng: 69.4, altitude: portrait ? 0.62 : 0.44 };
  return { lat: 22, lng: 48, altitude: portrait ? 3.9 : 2.3 };
}

async function ensureGlobe(map) {
  if (G.globe && G.map === map) return;
  if (!G.globe) show('globe-loading', true);
  const [Globe, lines] = await Promise.all([loadGlobeLib(), map === 'pakistan' ? loadGeo('pakistan-lines') : null]);
  if (!G.globe) await createGlobe(Globe);
  if (G.map !== map) applyMap(map, lines);
  show('globe-loading', false);
}

/**
 * The globe: one sphere with a flat Natural Earth texture (land, sea, thin borders, no names), which is far
 * lighter for phones than country polygons. Pins are DOM markers; reveal lines are arcs.
 */
function createGlobe(Globe) {
  const el = $('globe');
  const small = phone();
  return new Promise((resolve) => {
    const globe = new Globe(el, {
      animateIn: false,
      rendererConfig: { antialias: !small || devicePixelRatio < 2, alpha: true, powerPreference: 'high-performance' },
    });
    G.globe = globe;
    G.paused = false;
    globe
      .onGlobeReady(() => resolve())
      .width(el.clientWidth).height(el.clientHeight)
      .backgroundColor('rgba(0,0,0,0)')
      .globeImageUrl(EARTH_SRC)
      .showAtmosphere(true).atmosphereColor(dark.matches ? '#4f8fe0' : '#a9d0ff').atmosphereAltitude(0.15)
      .showGraticules(false)
      .pathPoints('coords').pathPointLat((p) => p[1]).pathPointLng((p) => p[0]).pathPointAlt(0.0015)
      .pathColor((d) => LINE_COLORS[d.k]).pathStroke((d) => (d.k === 'pak' ? 2.2 : d.k === 'prov' ? 1.3 : 1))
      .pathTransitionDuration(0)
      .htmlLat('lat').htmlLng('lng').htmlAltitude(0.003).htmlElement((d) => d.el).htmlTransitionDuration(0)
      .arcStartLat((d) => d.from.lat).arcStartLng((d) => d.from.lng).arcEndLat((d) => d.to.lat).arcEndLng((d) => d.to.lng)
      .arcColor((d) => [d.color, d.color]).arcStroke(small ? 0.5 : 0.4)
      .arcAltitude((d) => clamp((E.distanceKm(d.from, d.to) / E.EARTH_KM) * 0.2, 0.004, 0.25))
      .arcDashLength(() => G.arcT).arcDashGap(4).arcDashInitialGap(0).arcDashAnimateTime(0).arcsTransitionDuration(0)
      .onGlobeClick((coords) => placePin(coords))
      .onPathClick((_d, _e, coords) => placePin(coords));
    globe.htmlElementVisibilityModifier?.((node, visible) => { node.style.opacity = visible ? '' : '0'; });
    const material = globe.globeMaterial();
    if ('shininess' in material) material.shininess = 4;
    globe.renderer().setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.5 : 2));
    new ResizeObserver(() => {
      if (el.clientWidth && el.clientHeight) globe.width(el.clientWidth).height(el.clientHeight);
    }).observe(el);
    // Never leave the player staring at "Loading" if the texture is slow: the sphere works without it
    setTimeout(resolve, 6000);
  });
}

function applyMap(map, lines) {
  const globe = G.globe;
  globe.pathsData(map === 'pakistan' ? lines.features.map((f) => ({ k: f.properties.k, coords: f.geometry.coordinates })) : []);
  // Pakistan mode lets you zoom right in, but not get lost far out in space
  globe.controls().minDistance = map === 'pakistan' ? 100.6 : 101.5;
  globe.controls().maxDistance = map === 'pakistan' ? 330 : 520;
  G.map = map;
}

function pauseGlobe() {
  if (G.globe && !G.paused) {
    G.globe.pauseAnimation();
    G.paused = true;
  }
}

function resumeGlobe() {
  if (G.globe && G.paused) {
    G.globe.resumeAnimation();
    G.paused = false;
  }
}

function fly(view, ms) {
  G.globe?.pointOfView(view, motion() ? ms : 0);
}

/**
 * Where the camera goes at the reveal: over the answer, nudged towards the pins when they are far away, and high
 * enough to take them in (a pin on the other side of the world can't be, so the answer stays the focus).
 */
function revealView(answer, pins, map) {
  const far = Math.max(0, ...pins.map((p) => E.distanceKm(answer, p)));
  const portrait = innerHeight > innerWidth * 1.15;
  const base = map === 'pakistan' ? 0.12 : 0.35;
  const altitude = clamp(base + (far / E.EARTH_KM) * (portrait ? 3.4 : 2.4), base, portrait ? 3.6 : 2.6);
  if (!pins.length) return { lat: answer.lat, lng: answer.lng, altitude };
  // Blend the answer with the pins' centre (as 3D vectors), keeping the answer near the middle
  const v = (p) => {
    const la = (p.lat * Math.PI) / 180;
    const lo = (p.lng * Math.PI) / 180;
    return [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)];
  };
  const a = v(answer);
  const c = pins.map(v).reduce((s, q) => s.map((x, i) => x + q[i] / pins.length), [0, 0, 0]);
  const w = far < 1500 ? 0.45 : 0.28;   // close by: frame the pins and the answer together
  const m = a.map((x, i) => x * (1 - w) + c[i] * w);
  const len = Math.hypot(...m) || 1;
  return {
    lat: (Math.asin(m[2] / len) * 180) / Math.PI,
    lng: (Math.atan2(m[1], m[0]) * 180) / Math.PI,
    altitude,
  };
}

function markerEl({ kind, color, label, drop, small }) {
  const el = document.createElement('div');
  el.className = `marker ${kind}${drop && motion() ? ' drop' : ''}${small ? ' small' : ''}${label ? ' rise' : ''}`;
  el.style.setProperty('--c', color);
  el.innerHTML = (kind === 'answer' ? '<span class="ring"></span>' : '') + '<span class="shadow"></span>' + PIN_SVG;
  if (label) {
    const tag = document.createElement('span');
    tag.className = 'label';
    tag.textContent = label;
    el.append(tag);
  }
  return el;
}

/** The pins on the globe: my own while placing; everyone's plus the answer at the reveal. */
function drawMarkers(dropMine = false) {
  if (!G.globe || !state) return;
  const me = state.players.find((p) => p.id === selfId);
  const markers = [];
  if (state.status === 'play' && myPin) {
    markers.push({ lat: myPin.lat, lng: myPin.lng, el: markerEl({ kind: 'mine', color: colorOf(me), drop: dropMine }) });
  }
  if (state.status === 'reveal' && state.answer) markers.push(...G.revealMarkers);
  G.markers = markers;
  G.globe.htmlElementsData(markers);
}

function animateArcs(delay) {
  cancelAnimationFrame(G.raf);
  if (!motion()) {
    G.arcT = 1;
    G.globe.arcDashLength(() => 1);
    return;
  }
  G.arcT = 0;
  G.globe.arcDashLength(() => 0);
  const start = performance.now() + delay;
  const step = (now) => {
    const t = clamp((now - start) / 1100, 0, 1);
    const eased = 1 - (1 - t) ** 3;
    if (eased !== G.arcT) {
      G.arcT = eased;
      G.globe.arcDashLength(() => eased);
    }
    if (t < 1) G.raf = requestAnimationFrame(step);
  };
  G.raf = requestAnimationFrame(step);
}

/** A new round: clear the board and swing back to the starting view. */
function stageRound() {
  myPin = state.myPin;
  lockedLocally = false;
  G.revealMarkers = [];
  G.globe.arcsData([]);
  drawMarkers();
  fly(homeView(state.map), state.round === 1 ? 0 : 1100);
}

/** The reveal: fly to the answer, drop its marker, draw a line from every pin, then show the scores. */
function stageReveal() {
  const answer = state.answer;
  const byId = new Map(state.players.map((p) => [p.id, p]));
  const pinned = state.results.filter((r) => r.lat != null);
  G.revealMarkers = [
    ...pinned.map((r) => {
      const p = byId.get(r.id);
      return {
        lat: r.lat, lng: r.lng,
        el: markerEl({ kind: 'player', color: colorOf(p), small: true, label: `${p?.name || 'Player'}: ${E.formatKm(r.km)}` }),
      };
    }),
    // Last, so it sits on top of any pin right next to it
    { lat: answer.lat, lng: answer.lng, el: markerEl({ kind: 'answer', color: '#14213d', label: answer.name, drop: true }) },
  ];
  G.globe.arcsData(pinned.filter((r) => r.km > 0.05).map((r) => ({ from: r, to: answer, color: colorOf(byId.get(r.id)) })));
  drawMarkers();
  fly(revealView(answer, pinned, state.map), 1500);
  animateArcs(motion() ? 900 : 0);
}

/* ---------- Rendering ---------- */

function make(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function render() {
  const me = state.players.find((p) => p.id === selfId);
  const host = me?.isHost ?? false;
  const lobby = state.status === 'lobby';
  show('home', false);
  show('room', true);
  $('room').dataset.phase = state.status;
  show('lobby', lobby);
  show('stage', !lobby);
  if (lobby) {
    renderLobby(host);
    pauseGlobe();
    preloadGlobe(state.map);
    drawn = { key: '', reveal: '' };
    return;
  }
  resumeGlobe();
  ensureGlobe(state.map).then(() => {
    if (state && state.status !== 'lobby') renderStage();
  }).catch((error) => {
    write('globe-loading', error.message || 'Couldn’t load the globe.');
    show('globe-loading', true);
  });
  renderHud(host);
}

function renderLobby(host) {
  write('room-code', state.code);
  show('host-settings', host);
  show('guest-settings', !host);
  for (const button of document.querySelectorAll('[data-map]')) button.setAttribute('aria-pressed', String(state.map === button.dataset.map));
  for (const button of document.querySelectorAll('[data-rounds]')) button.setAttribute('aria-pressed', String(state.rounds === Number(button.dataset.rounds)));
  $('public-toggle').checked = state.public;
  if (document.activeElement !== $('crew-name')) $('crew-name').value = state.crew?.name || '';
  write('crew-status', state.crewStatus);
  write('settings-summary', (state.map === 'pakistan' ? '🇵🇰 Pakistan' : '🌍 World') + ' · ' + state.rounds + ' rounds');
  write('public-line', state.public ? 'Open to Quick Play' : 'Private room');
  $('players').replaceChildren(...state.players.map((p) => {
    const li = make('li');
    const dot = make('span', '', 'dot');
    dot.style.setProperty('--c', colorOf(p));
    const tags = [];
    if (p.id === selfId) tags.push('you');
    if (p.isHost) tags.push('host');
    if (!p.connected) tags.push('offline');
    li.append(dot, make('span', p.name, 'who'), make('span', tags.join(' · '), 'tag'));
    return li;
  }));
}

/** Everything that doesn't need the globe: the prompt, the clock, the lock bar, the score sheet, the final screen. */
function renderHud(host) {
  const live = state.status === 'play' || state.status === 'reveal';
  const prompt = $('prompt');
  const key = state.game + ':' + state.round + ':' + state.status;
  if (live && prompt.dataset.key !== key) {
    prompt.dataset.key = key;
    prompt.classList.remove('fresh');
    void prompt.offsetWidth;
    if (state.status === 'play') prompt.classList.add('fresh');
  }
  show('prompt', live);
  show('clock', state.status === 'play');
  if (live) {
    write('round-label', `Round ${state.round} of ${state.total}`);
    write('kind-label', state.place ? `${KIND_ICON[state.place.kind] || ''} ${E.KINDS[state.place.kind] || ''}`.trim() : '');
    write('place-name', state.status === 'reveal' ? '📍 ' + state.place.name : state.place.name);
    write('fact', state.status === 'reveal' ? state.answer.fact : '');
    show('timer', state.status === 'play');
  }
  show('place-bar', state.status === 'play');
  if (state.status === 'play') paintPlaceBar();
  renderSheet(host);
  renderFinal(host);
  paintClock();
}

function paintPlaceBar() {
  if (state?.status !== 'play') return;
  const me = state.players.find((p) => p.id === selfId);
  const locked = lockedLocally || me?.locked;
  const timeUp = performance.now() >= endsAt;
  const playing = me?.inGame;
  $('locks').replaceChildren(...state.players.filter((p) => p.inGame).map((p) => {
    const li = make('li', '', [p.locked ? 'locked' : p.pinned ? 'pinned' : '', p.connected && !p.away ? '' : 'away'].join(' ').trim());
    const av = make('span', '', 'av');
    av.style.setProperty('--c', colorOf(p));
    av.append(make('span', (p.name[0] || '?').toUpperCase()));
    li.append(av, make('span', p.id === selfId ? 'You' : p.name, 'nm'));
    li.title = p.name + (p.locked ? ': locked in' : p.pinned ? ': pin dropped' : ': still looking');
    return li;
  }));
  const lockBtn = $('lock-btn');
  show('lock-btn', Boolean(playing));
  lockBtn.disabled = !myPin || locked || timeUp;
  lockBtn.classList.toggle('done', Boolean(locked));
  lockBtn.textContent = locked ? 'Locked in ✓' : 'Lock in';
  const waiting = state.players.filter((p) => p.inGame && !p.locked && p.connected && !p.away && p.id !== selfId).length;
  let hint = '';
  if (!playing) hint = 'You’re watching this game. You’ll play in the next one.';
  else if (timeUp && !locked) hint = myPin ? 'Time’s up! Your pin counts.' : 'Time’s up!';
  else if (locked) hint = waiting ? `Waiting for ${waiting} more…` : 'Revealing…';
  else if (!myPin) hint = phone() ? 'Drag to spin, pinch to zoom, tap to drop your pin' : 'Drag to spin, scroll to zoom, click to drop your pin';
  else hint = 'Tap again to move it, or lock in';
  write('hint', hint);
}

function renderStage() {
  if (!G.globe) return;
  if (state.status === 'play') {
    const key = state.game + ':' + state.round;
    if (drawn.key !== key) {
      drawn = { key, reveal: '' };
      stageRound();
    } else if (!myPin && state.myPin) {
      myPin = state.myPin;   // back after a refresh
      drawMarkers();
    }
  } else if (state.status === 'reveal') {
    const key = state.game + ':' + state.round;
    if (drawn.reveal !== key) {
      drawn = { key, reveal: key };
      stageReveal();
    }
  } else if (state.status === 'over') {
    if (drawn.reveal !== 'over:' + state.game) {
      drawn = { key: '', reveal: 'over:' + state.game };
      G.revealMarkers = [];
      G.globe.arcsData([]);
      drawMarkers();
      fly(homeView(state.map), 1200);
    }
  }
}

function renderSheet(host) {
  const reveal = state.status === 'reveal';
  const sheet = $('sheet');
  if (!reveal) {
    sheet.hidden = true;
    delete sheet.dataset.key;
    fitGlobeAboveSheet();
    return;
  }
  const key = state.game + ':' + state.round;
  const last = state.round >= state.total;
  show('next-btn', host);
  write('next-btn', last ? 'Final scores' : 'Next place');
  if (sheet.dataset.key === key) return;
  sheet.dataset.key = key;
  const byId = new Map(state.players.map((p) => [p.id, p]));
  const rows = [...state.results].sort((a, b) => b.points - a.points || (a.km ?? 1e9) - (b.km ?? 1e9));
  write('sheet-title', last ? 'Last round' : `Round ${state.round} scores`);
  const items = rows.map((r) => {
    const p = byId.get(r.id);
    const li = make('li', '', r.id === selfId ? 'me' : '');
    const dot = make('span', '', 'dot');
    dot.style.setProperty('--c', colorOf(p));
    const name = make('span', p?.name || 'Player', 'name');
    if (r.bullseye) name.append(make('span', 'Bullseye', 'bull'));
    name.append(make('span', r.km == null ? 'No pin' : E.formatKm(r.km) + ' away', 'km'));
    const gain = make('span', '+0', 'gain' + (r.points ? '' : ' zero'));
    const total = make('span', String((p?.score ?? 0) - r.points), 'total');
    li.append(dot, name, gain, total);
    return { gain, total, points: r.points, score: p?.score ?? 0 };
  });
  $('round-results').replaceChildren(...items.map((i) => i.gain.parentElement));
  sheet.hidden = false;
  sheet.classList.remove('show');
  fitGlobeAboveSheet();
  if (motion()) {
    // Let the fly-to and the lines play first, then the sheet slides up and the points count up
    sheet.style.visibility = 'hidden';
    setTimeout(() => {
      if (sheet.dataset.key !== key) return;
      sheet.style.visibility = '';
      sheet.classList.add('show');
      countUp(items, key);
    }, 1700);
  } else {
    sheet.style.visibility = '';
    for (const i of items) {
      i.gain.textContent = '+' + i.points.toLocaleString('en-US');
      i.total.textContent = i.score.toLocaleString('en-US');
    }
  }
}

/** On narrow screens the globe sits above the score sheet, so the answer is never hidden under it. */
function fitGlobeAboveSheet() {
  const sheet = $('sheet');
  const narrow = innerWidth < 900;
  $('globe').style.bottom = narrow && !sheet.hidden ? sheet.offsetHeight + 16 + 'px' : '';
}
addEventListener('resize', () => state?.status === 'reveal' && fitGlobeAboveSheet());

function countUp(items, key) {
  const start = performance.now() + 250;
  const step = (now) => {
    if ($('sheet').dataset.key !== key) return;
    const t = clamp((now - start) / 900, 0, 1);
    const eased = 1 - (1 - t) ** 3;
    for (const i of items) {
      const gained = Math.round(i.points * eased);
      i.gain.textContent = '+' + gained.toLocaleString('en-US');
      i.total.textContent = (i.score - i.points + gained).toLocaleString('en-US');
    }
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function renderFinal(host) {
  const over = state.status === 'over';
  const final = $('final');
  if (!over) {
    final.hidden = true;
    final.classList.remove('show');
    delete final.dataset.key;
    return;
  }
  show('final-actions', host);
  show('final-wait', !host);
  write('crew-line', state.crewStatus);
  const key = String(state.game) + JSON.stringify(state.players.map((p) => [p.id, p.score]));
  if (final.dataset.key === key) return;
  final.dataset.key = key;
  const players = state.players.filter((p) => p.inGame).sort((a, b) => b.score - a.score);
  const ranks = E.ranks(players.map((p) => p.score));
  const top = players.slice(0, 3);
  const order = [top[1], top[0], top[2]];
  $('podium').replaceChildren(...order.map((p, i) => {
    const place = [2, 1, 3][i];
    const step = make('div', '', `step p${place}`);
    if (!p) return step;
    step.style.setProperty('--c', colorOf(p));
    const block = make('div', String(ranks[players.indexOf(p)]), 'block');
    step.append(make('span', p.name, 'who'), make('span', p.score.toLocaleString('en-US') + ' pts', 'pts'), block);
    return step;
  }));
  write('final-title', players.length > 1 && ranks[1] === 1 ? 'It’s a tie!' : players[0] ? `${players[0].name} wins!` : 'Final scores');
  $('awards').replaceChildren(...(state.awards || []).map((a) => {
    const li = make('li');
    li.append(make('span', a.icon, 'icon'), make('b', a.title), make('span', a.text));
    return li;
  }));
  $('standings').replaceChildren(...players.map((p, i) => {
    const li = make('li');
    const dot = make('span', '', 'dot');
    dot.style.setProperty('--c', colorOf(p));
    li.append(make('span', String(ranks[i]), 'rank'), dot, make('span', p.name + (p.id === selfId ? ' (you)' : ''), 'who'),
      make('b', p.score.toLocaleString('en-US')));
    return li;
  }));
  show('standings', players.length > 3);
  final.hidden = false;
  final.classList.remove('show');
  void final.offsetWidth;
  final.classList.add('show');
}

function paintClock() {
  if (!state) return;
  const now = performance.now();
  if (state.status === 'play') {
    const left = Math.max(0, endsAt - now);
    const secs = String(Math.ceil(left / 1000));
    if ($('clock').textContent !== secs) {
      write('clock', secs);
      $('clock').classList.toggle('low', left <= 5000 && left > 0);
      $('timer').classList.toggle('low', left <= 5000);
      if (left === 0) paintPlaceBar();
    }
    $('timer-fill').style.transform = `scaleX(${left / E.ROUND_MS})`;
  } else if (state.status === 'reveal') {
    const secs = Math.max(0, Math.ceil((revealAt - now) / 1000));
    const last = state.round >= state.total;
    const line = last ? `Final scores in ${secs}…` : `Next place in ${secs}…`;
    if ($('next-line').textContent !== line) write('next-line', line);
  }
}
(function tick() {
  paintClock();
  requestAnimationFrame(tick);
})();

/* ---------- Account, saved name, invite links ---------- */

function renderAccount(user) {
  write('account', user ? 'Sign out' : 'Sign in');
  if (user?.name && !$('name-input').value) $('name-input').value = user.name.slice(0, 16);
}
$('account').onclick = async () => {
  try {
    if (cloud.getUser()) await cloud.signOutUser();
    else await cloud.signIn();
  } catch (error) {
    toast(cloud.errorText(error));
  }
};
try {
  if (!$('name-input').value) $('name-input').value = localStorage.getItem(GAME + '.name') || '';
} catch { /* storage may be disabled */ }
cloud.onUser(renderAccount);
cloud.restore();
const invite = new URLSearchParams(location.search).get('room')?.toUpperCase();
if (invite && /^[A-Z]{4}$/.test(invite)) {
  $('code-input').value = invite;
  markInvite(invite, { enterJoins: false });
}
const debug = new URLSearchParams(location.search).has('debug');
if (debug) {
  window.__pindrop = { get S() { return { state, selfId, myPin }; }, link, place: placePin, G };
}
