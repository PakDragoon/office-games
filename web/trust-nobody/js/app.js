import * as cloud from './cloud.js';
import * as E from './engine.js';
import { createRoomLink, quickPlay } from '../../shared/net.js';
import { markInvite } from '../../shared/invite.js';
import { paintPublic, publicLine, wirePublic } from '../../shared/public.js';

const GAME = 'trust-nobody';
const $ = (id) => document.getElementById(id);
const show = (id, visible) => { $(id).hidden = !visible; };
const write = (id, value) => { const el = $(id); if (el.textContent !== value) el.textContent = value; };

let playerName = '';
let selfId = '';
let state = null;
let pickUntil = 0;
let selected = 0;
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
      if (msg.status !== state?.status || msg.round !== state?.round) {
        selected = 0;
        $('report').value = '0';
        $('line').value = '';
      }
      state = msg;
      pickUntil = performance.now() + msg.endsIn;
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
const send = (msg) => link.send(msg);

function setBusy(pending) {
  busy = pending;
  for (const id of ['host-btn', 'join-btn', 'quick-btn']) $(id).disabled = pending;
}

function goHome(error = '') {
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

const names = ['Helicopter', 'Sports car', 'Van'];
const icons = ['🚁', '🏎️', '🚐'];
const money = n => (n < 0 ? '−' : '') + '$' + Math.abs(n) + 'k';
const players = () => state.players.filter(p => p.inGame).sort((a, b) => b.score - a.score);
const action = data => send({ ...data, game: state.game, round: state.round });
$('chat').onsubmit = e => {
  e.preventDefault();
  action({ t: 'chat', text: $('line').value });
  $('line').value = '';
};
$('report').onchange = renderRides;
$('lock').onclick = () => action({ t: 'ride', phase: state.status, pick: selected, report: Number($('report').value) });

function renderRides() {
  const { status, routes, counts, rule } = state;
  const reveal = status === 'reveal';
  const choosing = ['pick', 'switch'].includes(status);
  const canPick = choosing && me()?.inGame && !me().locked;
  const crew = players();
  $('rides').replaceChildren(...routes.map((route, i) => {
    const n = i + 1;
    const button = make('button', 'ride');
    button.disabled = !canPick || !route.seats;
    button.setAttribute('aria-pressed', String((me()?.locked ? me().pick : selected) === n));
    button.append(make('i', '', icons[i]), make('b', '', names[i]));
    if (!route.seats) {
      button.classList.add('closed');
      button.append(make('b', '', 'Blocked'));
      return button;
    }
    button.append(make('strong', '', money(route.cash)), make('span', '', route.seats === 1 ? '1 seat' : route.seats + ' seats'));
    if (status === 'switch') button.append(make('b', '', counts[i] + ' picked'));
    if (reveal) {
      const aboard = crew.filter(p => p.pick === n);
      const busted = aboard.length > route.seats;
      const paid = aboard.length && !busted && (rule !== 'pairs' || aboard.length === 2);
      if (aboard.length) button.classList.add(paid ? 'safe' : 'busted');
      button.append(make('b', '', busted ? 'Busted!' : paid ? 'Escaped!' : aboard.length ? 'No partner' : 'Empty'));
      aboard.forEach((p, j) => {
        const tag = make('small', '', p.name + ' ' + money(p.gain));
        tag.style.setProperty('--delay', j * 0.24 + 's');
        button.append(tag);
      });
    }
    button.onclick = () => { selected = n; renderRides(); };
    return button;
  }));
  show('controls', canPick);
  show('snitch', rule === 'snitch');
  $('lock').disabled = !selected || (rule === 'snitch' && !$('report').selectedIndex);
  write('lock', selected ? 'Lock in ' + names[selected - 1] : 'Lock in');
  const missed = crew.filter(p => !p.pick).map(p => p.name);
  write('notice', reveal ? (missed.length ? 'Left behind · ' + missed.join(', ') : 'Everyone picked a ride.')
    : !me()?.inGame ? 'Watching · Join the next getaway.'
    : !choosing ? 'Talk now. Pick when the clock runs out.'
    : me().locked ? 'Locked in · ' + names[me().pick - 1]
    : status === 'switch' && me().pick ? 'Staying with ' + names[me().pick - 1] + ' unless you switch.'
    : 'Choose a ride and lock it in.');
}

function paintClock() {
  if (state) write('clock', Math.max(0, Math.ceil((pickUntil - performance.now()) / 1000)) + 's');
}
setInterval(paintClock, 200);

function render() {
  const host = me()?.isHost;
  const { status, round, rounds, chat } = state;
  const playing = !['lobby', 'loading', 'result'].includes(status);
  show('home', false);
  show('room', true);
  $('room').dataset.screen = status;
  show('lobby', status === 'lobby');
  show('result', status === 'result');
  show('play', playing);
  show('clock', playing);
  paintClock();
  write('bar-code', state.code);
  const phases = { lobby: 'Lobby', loading: 'Getting the rides ready…', result: 'Results', talk: 'Talk', pick: 'Pick', switch: 'Switch', reveal: 'Reveal' };
  write('bar-phase', (playing ? round + '/' + rounds + ' · ' : '') + phases[status]);
  if (status === 'lobby') return renderLobby(host);
  if (status === 'loading') return;
  const crew = players();
  if (status === 'result') {
    const winners = crew.filter(p => p.score === crew[0].score);
    write('result-title', winners.map(p => p.name).join(' & ') + (winners.length > 1 ? ' tie!' : ' wins!'));
    write('result-sub', 'Biggest haul · ' + money(crew[0]?.score ?? 0));
    $('standings').replaceChildren(...crew.map(p => {
      const li = make('li', '', p.name);
      li.append(make('b', '', money(p.score)));
      return li;
    }));
    show('result-actions', host);
    show('result-wait', !host);
    write('result-crew', state.crewStatus || '');
    return;
  }
  write('headline', state.title);
  write('hint', state.hint);
  renderRides();
  show('talk', status === 'talk');
  show('chat', !!me()?.inGame);
  $('messages').replaceChildren(...chat.map(m => {
    const line = make('p');
    line.append(make('b', '', m.name + ' '), m.text);
    return line;
  }));
  $('messages').scrollTop = $('messages').scrollHeight;
  $('players').replaceChildren(...crew.map(p => {
    const li = make('li');
    li.style.setProperty('--c', 'var(--p' + p.color % 8 + ')');
    const note = !p.connected ? 'offline' : p.away ? 'away'
      : status === 'reveal' && p.report ? 'reported ' + names[p.report - 1]
      : p.locked && status !== 'reveal' ? 'locked' : '';
    li.append(make('span', 'dot'), make('span', '', p.name + (selfId === p.id ? ' (you)' : '')), make('span', 'muted', note), make('b', '', money(p.score)));
    return li;
  }));
}
