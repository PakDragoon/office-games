import * as cloud from './cloud.js';
import * as E from './engine.js';
import { createRoomLink, quickPlay } from '../../shared/net.js';
import { markInvite } from '../../shared/invite.js';
import { paintPublic, publicLine, wirePublic } from '../../shared/public.js';

const GAME = 'guess-that-brainrot';
const $ = (id) => document.getElementById(id);
const show = (id, visible) => { $(id).hidden = !visible; };
const write = (id, value) => { const el = $(id); if (el.textContent !== value) el.textContent = value; };

let playerName = '';
let selfId = '';
let state = null;
let pickUntil = 0;

let toastTimer;
let busy = false;

function toast(text) {
  write('toast', text);
  show('toast', true);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => show('toast', false), 3000);
}

const link = createRoomLink(GAME, {
  hello: () => ({ name: playerName, photo: cloud.getUser()?.photo || '' }),
  message(msg) {
    if (msg.t === 'welcome') selfId = msg.id;
    if (msg.t === 'state') {
      const changed = msg.status !== state?.status || msg.round !== state?.round || msg.game !== state?.game;
      state = msg;
      pickUntil = performance.now() + msg.endsIn;
      setBusy(false);
      render(changed);
    }
    if (msg.t === 'toast') toast(msg.text);
    if (msg.t === 'reject') goHome(msg.reason);
  },
  reconnecting: () => toast('Connection lost. Reconnecting…'),
  failed: goHome,
  gone: (reason) => goHome(reason || 'The room has closed.'),
});
const send = (msg) => link.send(msg);

function setBusy(pending) {
  busy = pending;
  for (const id of ['host-btn', 'join-btn', 'quick-btn']) $(id).disabled = pending;
}

function goHome(error = '') {
  stopSound();
  link.close();
  state = null;
  selfId = '';
  delete $('room').dataset.screen;
  setBusy(false);
  write('home-error', error);
  show('home', true);
  show('room', false);
}

function setName() {
  if (!media) {
    write('home-error', 'Loading clips…');
    prepare().then(() => write('home-error', 'Clips ready. Try again.'))
      .catch(() => write('home-error', 'The clip library is unavailable. Try again later.'));
    return false;
  }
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
$('leave').onclick = $('leave-lobby').onclick = () => goHome();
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
wirePublic(send);
$('crew-form').onsubmit = (event) => {
  event.preventDefault();
  send({ t: 'crew', name: $('crew-name').value });
};
$('hard').onchange = () => send({ t: 'mode', hard: $('hard').checked });
$('cats-only').onchange = () => send({ t: 'mode', catsOnly: $('cats-only').checked });
$('start').onclick = $('again').onclick = () => send({ t: 'begin' });
$('back').onclick = () => send({ t: 'lobby' });

/* ---------- Helpers ---------- */

function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
const me = () => state?.players.find((p) => p.id === selfId);
function renderLobby(host) {
  $('cats-only').checked = state.catsOnly;
  $('hard').checked = state.hard;
  write('mode-note', (state.hard ? 'Hard Mode · ' : '') + (state.catsOnly ? 'Cats only · 10 rounds, three cats per question.' : 'Mixed · 8 viral clips and 2 cat rounds.'));
  show('host-settings', host);
  show('wait-host', !host);
  paintPublic(state);
  $('public-line').innerHTML = host ? '' : publicLine(state);
  if (document.activeElement !== $('crew-name')) $('crew-name').value = state.crew?.name || '';
  write('crew-status', state.crewStatus || '');
  const ready = state.players.filter((p) => p.connected).length >= E.MIN_PLAYERS;
  $('start').disabled = !ready;
  show('start-note', !ready);
  write('room-code', state.code);
  $('lobby-players').replaceChildren(...state.players.map((p) => {
    const li = make('li');
    li.style.setProperty('--c', `var(--p${p.color % 8})`);
    li.append(make('span', 'dot'), make('span', '', p.name + (p.id === selfId ? ' (you)' : '')), make('small', 'muted', p.isHost ? 'host' : ''));
    return li;
  }));
}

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


// Load media up front. The server keeps the pairings private.
let context, output, current, pending, media, playToken = 0;
const decoded = new Map();
async function pack(name) {
  const response = await fetch('/api/' + GAME + '/' + name + '?pack=3');
  if (!response.ok) throw Error('Media unavailable');
  return response.json();
}
function prepare() {
  return pending ??= Promise.all([pack('sounds'), pack('photos')]).then(([sounds, photos]) => {
    media = { sounds, photos };
    return media;
  }).catch(error => { pending = null; throw error; });
}
prepare().catch(() => toast('Media didn’t load. Tap Test sound to retry.'));

function enableSound() {
  if (!context) {
    context = new AudioContext();
    output = context.createGain();
    output.connect(context.destination);
    output.gain.value = Number($('volume').value) / 100;
  }
  if (context.state !== 'running') context.resume().catch(() => {});
}
document.addEventListener('click', enableSound, true);
document.addEventListener('keydown', enableSound, true);
$('volume').oninput = () => {
  enableSound();
  output.gain.value = Number($('volume').value) / 100;
};
$('test-audio').onclick = () => {
  const tone = context.createOscillator();
  const fade = context.createGain();
  tone.connect(fade).connect(output);
  fade.gain.value = .12;
  fade.gain.exponentialRampToValueAtTime(.001, context.currentTime + .4);
  tone.frequency.value = 660;
  tone.start();
  tone.stop(context.currentTime + .4);
  prepare().catch(() => toast('Couldn’t load the clips. Check your connection.'));
};
function stopSound() {
  playToken++;
  if (current) current.stop();
  current = null;
}
async function buffer(key) {
  const { sounds } = await prepare();
  if (!decoded.has(key)) {
    const bytes = Uint8Array.from(atob(sounds[key]), c => c.charCodeAt(0));
    decoded.set(key, context.decodeAudioData(bytes.buffer));
  }
  return decoded.get(key);
}
async function listen() {
  stopSound();
  const token = playToken;
  try {
    enableSound();
    const sound = await buffer(state.clip);
    if (token !== playToken) return;
    if (context.state !== 'running') {
      write('replay', '▶ Play sound');
      return;
    }
    current = context.createBufferSource();
    current.buffer = sound;
    current.connect(output);
    current.start();
    write('replay', '▶ Replay');
  } catch {
    if (token === playToken) toast('Sound unavailable. Tap Replay to retry.');
  }
}
$('replay').onclick = listen;

function choose(index) {
  if (state?.status !== 'pick' || !me()?.inGame || me().pick !== -1) return;
  send({ t: 'pick', game: state.game, round: state.round, index });
}
document.addEventListener('keydown', event => {
  if (!event.repeat && !$('rules').open && /^[123]$/.test(event.key)) choose(Number(event.key) - 1);
});

function framePicture(img, focus) {
  if (!focus) return;
  const [x, y, zoom] = focus.split(',').map(Number);
  img.style.objectFit = 'cover';
  img.style.objectPosition = img.style.transformOrigin = x + '% ' + y + '%';
  img.style.transform = 'scale(' + zoom + ')';
}

function renderChoices() {
  const reveal = state.status === 'reveal';
  const mine = me();
  const choices = state.choices;
  if (!choices) {
    $('choices').replaceChildren(...[1, 2, 3].map(() => make('div', 'answer waiting', '?')));
    return;
  }
  if (!media) {
    prepare().then(() => { if (state?.choices === choices) renderChoices(); })
      .catch(() => toast('Couldn’t load pictures. Refresh to reconnect.'));
    return;
  }
  const cards = choices.map(({ photo, alt, focus }, i) => {
    const button = make('button', 'answer');
    const img = make('img');
    img.src = 'data:image/webp;base64,' + media.photos[photo];
    img.alt = alt;
    if (!reveal) framePicture(img, focus);
    const correct = reveal && i === state.correct;
    const picked = i === mine?.pick;
    button.disabled = reveal || !mine?.inGame || mine.pick !== -1;
    button.classList.toggle('picked', picked);
    button.classList.toggle('right', correct);
    button.classList.toggle('wrong', reveal && picked && !correct);
    button.append(img, make('b', '', correct ? '✓' : picked ? (reveal ? '✕' : '✓') : String(i + 1)));
    button.onclick = () => choose(i);
    return button;
  });
  $('choices').replaceChildren(...cards);
}

function clock() {
  if (state) write('clock', Math.max(0, Math.ceil((pickUntil - performance.now()) / 1000)) + 's');
}
setInterval(clock, 150);

function render(changed) {
  const mine = me();
  const host = mine?.isHost;
  const { status, round, rounds } = state;
  const playing = ['ready', 'pick', 'reveal'].includes(status);
  if (changed && status !== 'reveal') stopSound();
  show('home', false);
  show('room', true);
  $('room').dataset.screen = status;
  show('lobby', status === 'lobby');
  show('result', status === 'result');
  show('play', playing);
  show('clock', playing);
  clock();
  write('bar-code', state.code);
  write('bar-phase', playing ? 'Round ' + round + '/' + rounds :
    ({ lobby: 'Lobby', loading: 'Loading clips…', result: 'Results' })[status]);
  if (status === 'lobby') return renderLobby(host);
  if (status === 'loading') return;
  const crew = state.players.filter(p => p.inGame).sort((a, b) => b.score - a.score);
  if (status === 'result') {
    const winners = crew.filter(p => p.score === crew[0].score);
    write('result-title', winners.map(p => p.name).join(' & ') + (winners.length > 1 ? ' tie!' : ' wins!'));
    write('result-sub', round + ' clips · ' + (crew[0]?.score ?? 0) + ' winning points');
    $('standings').replaceChildren(...crew.map(p => {
      const li = make('li');
      const name = make('span', '', p.name + ' · ' + p.hits + '/' + round);
      name.append(make('small', 'muted', E.title(p.hits)));
      li.append(name, make('b', '', p.score.toLocaleString() + ' pts'));
      return li;
    }));
    show('result-actions', host);
    show('result-wait', !host);
    write('result-crew', state.crewStatus || '');
    return;
  }
  const ready = status === 'ready';
  const reveal = status === 'reveal';
  $('replay').disabled = ready;
  if (changed && ready) {
    write('replay', 'Get ready');
    enableSound();
    buffer(state.clip).catch(() => {});
  }
  if (changed && status === 'pick') listen();
  if (changed && reveal) write('replay', '▶ Replay');
  write('headline', ready ? 'Sound on?' : reveal ? state.label : 'Which meme was that?');
  write('notice', !mine?.inGame ? 'Watching · Join the next game.' : ready ? 'Listen closely…'
    : reveal ? (mine.gain ? 'Correct! +' + mine.gain + ' points' : mine.pick < 0 ? 'Time’s up!' : 'Missed it!')
    : mine.locked ? 'Locked in. Waiting for the others…' : 'Tap a picture or press 1, 2 or 3.');
  if (changed || reveal || mine?.locked) renderChoices();
  $('players').replaceChildren(...crew.map(p => {
    const li = make('li');
    li.style.setProperty('--c', 'var(--p' + p.color % 8 + ')');
    const note = !p.connected ? 'Offline' : reveal ? (p.gain ? '+' + p.gain : p.locked ? 'Miss' : 'Too late')
      : p.away ? 'Away' : p.locked ? 'Locked' : '';
    li.append(make('span', 'dot'), make('span', '', p.name + (selfId === p.id ? ' (you)' : '')),
      make('small', 'muted', note), make('b', '', p.score.toLocaleString()));
    return li;
  }));
}
