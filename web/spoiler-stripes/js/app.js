import * as cloud from './cloud.js';
import * as E from './engine.js';
import { createRoomLink, quickPlay } from '../../shared/net.js';
import { markInvite } from '../../shared/invite.js';
import { paintPublic, publicLine, wirePublic } from '../../shared/public.js';

const GAME = 'spoiler-stripes';
const $ = (id) => document.getElementById(id);
const show = (id, visible) => { $(id).hidden = !visible; };
const write = (id, value) => { const el = $(id); if (el.textContent !== value) el.textContent = value; };

let playerName = '';
let selfId = '';
let state = null;
let pickUntil = 0;

let toastTimer;
let busy = false;
/** "Practise on your own": start as soon as the room is open. */
let soloStart = false;
/** Just opened a room of my own: give it the time I chose last. */
let opening = false;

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
      if (opening && msg.status === 'lobby' && me()?.isHost) {
        opening = false;
        const seconds = savedSeconds();
        if (seconds !== msg.seconds) send({ t: 'time', seconds });
      }
      if (soloStart && msg.status === 'lobby') {
        soloStart = false;
        send({ t: 'begin' });
      }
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
  for (const id of ['host-btn', 'join-btn', 'quick-btn', 'solo-btn']) $(id).disabled = pending;
}

function goHome(error = '') {
  soloStart = false;
  opening = false;
  stopRoll();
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
  opening = true;
  link.host(false);
};
$('solo-btn').onclick = () => {
  if (busy || !setName()) return;
  setBusy(true);
  soloStart = true;
  opening = true;
  link.host(false);
};
$('quick-btn').onclick = async () => {
  if (busy || !setName()) return;
  setBusy(true);
  try {
    const code = await quickPlay(GAME);
    if (code) link.join(code);
    else {
      opening = true;
      link.host(true);
    }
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
$('credits-btn').onclick = () => $('credits').showModal();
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
$('seconds').replaceChildren(...E.PICK_SECONDS.map((n) => new Option(n + ' seconds', n)));
$('seconds').onchange = () => {
  const seconds = Number($('seconds').value);
  try { localStorage.setItem(GAME + '.seconds', seconds); } catch { /* storage may be disabled */ }
  send({ t: 'time', seconds });
};
function savedSeconds() {
  let seconds = 0;
  try { seconds = Number(localStorage.getItem(GAME + '.seconds')); } catch { /* storage may be disabled */ }
  return E.PICK_SECONDS.includes(seconds) ? seconds : E.PICK_SECONDS[0];
}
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
  $('hard').checked = state.hard;
  $('seconds').value = state.seconds;
  write('pick-time', state.seconds + ' seconds');
  write('mode-note', (state.hard ? 'Hard Mode · All 550 films, with lookalike options.' : 'Easy · The famous, colourful ones.')
    + (host ? '' : ` ${state.seconds} seconds to pick.`));
  show('host-settings', host);
  show('wait-host', !host);
  paintPublic(state);
  $('public-line').innerHTML = host ? '' : publicLine(state);
  if (document.activeElement !== $('crew-name')) $('crew-name').value = state.crew?.name || '';
  write('crew-status', state.crewStatus || '');
  const alone = state.players.filter((p) => p.connected).length < 2;
  write('start', alone ? 'Start practice' : 'Roll the film');
  write('start-note', alone ? 'On your own, this is a practice round. Friends can join with the code first.' : '');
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

/* ---------- The strip ---------- */

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const colours = (strip) => Uint8Array.from(atob(strip), (c) => c.charCodeAt(0));
let rolling = 0;

/** Draw a film's stripes, up to `part` (0–1) of its length. One canvas pixel per colour; CSS stretches it. */
function paint(canvas, rgb, part = 1) {
  const n = rgb.length / 3;
  const g = canvas.getContext('2d');
  if (canvas.width !== n) canvas.width = n;
  canvas.height = 1;
  for (let i = 0; i < Math.round(n * part); i++) {
    g.fillStyle = `rgb(${rgb[i * 3]} ${rgb[i * 3 + 1]} ${rgb[i * 3 + 2]})`;
    g.fillRect(i, 0, 1, 1);
  }
}
function stripOf(strip, label) {
  const canvas = make('canvas', 'mini-strip');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', label);
  paint(canvas, colours(strip));
  return canvas;
}
function stopRoll() {
  cancelAnimationFrame(rolling);
}
/** Roll the film from its first scene to its last, in step with the server's clock. */
function roll() {
  stopRoll();
  const canvas = $('strip');
  const rgb = colours(state.strip);
  const step = () => {
    const gone = state.seconds * 1000 - (pickUntil - performance.now());
    const part = calm.matches || state?.status !== 'pick' ? 1 : Math.min(1, Math.max(0, gone / E.ROLL_MS));
    paint(canvas, rgb, part);
    $('head').style.left = part * 100 + '%';
    $('head').hidden = part >= 1;
    if (part < 1) rolling = requestAnimationFrame(step);
  };
  step();
}

/* ---------- Playing ---------- */

function choose(index) {
  if (state?.status !== 'pick' || !me()?.inGame || me().pick !== -1) return;
  send({ t: 'pick', game: state.game, round: state.round, index });
}
document.addEventListener('keydown', (event) => {
  if (!event.repeat && !document.querySelector('dialog[open]') && /^[123]$/.test(event.key)) choose(Number(event.key) - 1);
});

function renderChoices() {
  const reveal = state.status === 'reveal';
  const mine = me();
  if (!state.choices) {
    $('choices').replaceChildren(...[1, 2, 3].map(() => make('div', 'answer waiting', '?')));
    return;
  }
  const focused = [...$('choices').children].indexOf(document.activeElement);
  $('choices').replaceChildren(...state.choices.map(({ title, year }, i) => {
    const button = make('button', 'answer');
    button.type = 'button';
    const correct = reveal && i === state.correct;
    const picked = i === mine?.pick;
    button.disabled = reveal || !mine?.inGame || mine.pick !== -1;
    button.classList.toggle('picked', picked);
    button.classList.toggle('right', correct);
    button.classList.toggle('wrong', reveal && picked && !correct);
    const name = make('span', 'film');
    name.append(make('strong', '', title), make('small', '', String(year)));
    button.append(make('b', '', correct ? '✓' : picked ? (reveal ? '✕' : '✓') : String(i + 1)), name);
    if (reveal) button.append(stripOf(state.strips[i], 'Colours of ' + title));
    button.onclick = () => choose(i);
    return button;
  }));
  if (focused >= 0) $('choices').children[focused]?.focus();
}

function clock() {
  if (state) write('clock', Math.max(0, Math.ceil((pickUntil - performance.now()) / 1000)) + 's');
}
setInterval(clock, 150);

const SOURCES = { robson: 'Robson’s Film Barcodes', tumblr: 'moviebarcode on Tumblr', fade: 'Fade to Color' };

function renderResult(crew, host) {
  const solo = crew.length === 1;
  const winners = crew.filter((p) => p.score === crew[0].score);
  write('result-title', solo ? E.title(crew[0].hits) : winners.map((p) => p.name).join(' & ') + (winners.length > 1 ? ' tie!' : ' wins!'));
  write('result-sub', solo ? `${crew[0].hits} of ${state.round} films` : state.round + ' films');
  $('standings').replaceChildren(...crew.map((p) => {
    const li = make('li');
    const name = make('span', '', p.name + ' · ' + p.hits + '/' + state.round);
    if (!solo) name.append(make('small', 'muted', E.title(p.hits)));
    li.append(name, make('b', '', p.score.toLocaleString() + ' pts'));
    return li;
  }));
  $('recap').replaceChildren(...state.recap.map(({ title, year, strip }) => {
    const li = make('li');
    li.append(make('span', '', `${title} (${year})`), stripOf(strip, 'Colours of ' + title));
    return li;
  }));
  show('result-actions', host);
  show('result-wait', !host);
  write('result-crew', state.crewStatus || '');
}

function render(changed) {
  const mine = me();
  const host = Boolean(mine?.isHost);
  const { status, round, rounds } = state;
  const playing = ['ready', 'pick', 'reveal'].includes(status);
  show('home', false);
  show('room', true);
  $('room').dataset.screen = status;
  show('lobby', status === 'lobby');
  show('loading', status === 'loading');
  show('result', status === 'result');
  show('play', playing);
  show('clock', playing);
  clock();
  write('bar-code', state.code);
  write('bar-phase', playing ? 'Film ' + round + '/' + rounds :
    ({ lobby: 'Lobby', loading: 'Loading films…', result: 'Results' })[status]);
  if (status === 'lobby') return renderLobby(host);
  if (status === 'loading') return;
  const crew = state.players.filter((p) => p.inGame).sort((a, b) => b.score - a.score);
  if (status === 'result') return renderResult(crew, host);
  const ready = status === 'ready';
  const reveal = status === 'reveal';
  $('screen').dataset.phase = status;
  if (changed) {
    if (ready) {
      stopRoll();
      $('strip').getContext('2d').clearRect(0, 0, $('strip').width, 1);
      $('head').hidden = true;
    } else roll();
  }
  const answer = reveal ? state.choices[state.correct] : null;
  write('headline', ready ? 'Next film…' : reveal ? `${answer.title} (${answer.year})` : 'Which film is this?');
  write('notice', !mine?.inGame ? 'Watching · Join the next game.' : ready ? 'The film plays from its first scene to its last.'
    : reveal ? (mine.gain ? 'Correct! +' + mine.gain + ' points' : mine.pick < 0 ? 'Time’s up!' : 'Not that one!')
    : mine.locked ? (crew.length > 1 ? 'Locked in. Waiting for the others…' : 'Locked in.') : 'Tap a film or press 1, 2 or 3.');
  write('source', reveal ? 'Colours: ' + SOURCES[state.source] : '');
  renderChoices();
  $('players').replaceChildren(...crew.map((p) => {
    const li = make('li');
    li.style.setProperty('--c', 'var(--p' + p.color % 8 + ')');
    const note = !p.connected ? 'Offline' : reveal ? (p.gain ? '+' + p.gain : p.locked ? 'Miss' : 'Too late')
      : p.away ? 'Away' : p.locked ? 'Locked' : '';
    li.append(make('span', 'dot'), make('span', '', p.name + (selfId === p.id ? ' (you)' : '')),
      make('small', 'muted', note), make('b', '', p.score.toLocaleString()));
    return li;
  }));
}
