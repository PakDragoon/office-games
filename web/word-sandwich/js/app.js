import * as cloud from './cloud.js';
import * as E from './engine.js';
import { createRoomLink, quickPlay } from '../../shared/net.js';
import { markInvite } from '../../shared/invite.js';
import { paintPublic, publicLine, wirePublic } from '../../shared/public.js';

const GAME = 'word-sandwich';
const $ = (id) => document.getElementById(id);
const show = (id, visible) => { $(id).hidden = !visible; };
const write = (id, value) => { if ($(id).textContent !== value) $(id).textContent = value; };

let playerName = '';
let selfId = '';
let state = null;
let deadline = null;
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
      const newTurn = msg.status !== state?.status || msg.game !== state?.game || msg.round !== state?.round;
      state = msg;
      deadline = msg.endsIn === null ? null : performance.now() + msg.endsIn;
      if (newTurn) {
        $('guess-input').value = '';
        feedback('');
      }
      setBusy(false);
      render();
      if (newTurn && msg.status === 'race' && me()?.inGame && matchMedia('(pointer: fine)').matches) {
        $('guess-input').focus();
      }
    }
    if (msg.t === 'invalidWord' && state?.status === 'race' && msg.game === state.game && msg.round === state.round) {
      feedback(msg.text);
      $('guess-input').select();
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
$('leave').onclick = () => goHome();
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

const me = () => state.players.find((player) => player.id === selfId);
const nameOf = (id) => state.players.find((player) => player.id === id)?.name ?? 'Player';
const settings = { 'letter-mode': 'letters', 'round-timer': 'timer', 'min-length': 'minLength', target: 'target' };
const turn = (t, extra) => send({ t, game: state.game, round: state.round, ...extra });

for (const id of Object.keys(settings)) {
  $(id).onchange = () => send({
    t: 'settings',
    letters: $('letter-mode').value,
    timer: Number($('round-timer').value),
    minLength: Number($('min-length').value),
    target: Number($('target').value),
  });
}

const letters = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map((letter) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn';
  button.textContent = letter;
  button.onclick = () => turn('letter', { letter, attempt: state.attempt });
  return button;
});
$('alphabet').append(...letters);

function feedback(message) {
  write('guess-error', message);
  show('guess-error', Boolean(message));
  $('guess-input').setAttribute('aria-invalid', String(Boolean(message)));
}

$('guess-input').oninput = () => feedback('');
$('guess-form').onsubmit = (event) => {
  event.preventDefault();
  const word = $('guess-input').value.trim();
  if (word && !$('submit-word').disabled) turn('guess', { word });
};
$('pass').onclick = () => turn('pass', { on: !me().passed });

function playerRow(player, detail = '', score = false) {
  const li = document.createElement('li');
  const dot = document.createElement('span');
  dot.className = 'dot';
  dot.style.setProperty('--seat-color', `var(--p${player.color})`);
  const name = document.createElement('b');
  name.textContent = player.name + (player.id === selfId ? ' (you)' : '');
  const status = document.createElement('small');
  status.className = 'muted';
  status.textContent = detail;
  li.append(dot, name, status);
  if (score) {
    const points = document.createElement('strong');
    points.textContent = player.score;
    li.append(points);
  }
  return li;
}

function renderLobby(host) {
  const count = state.players.filter((player) => player.connected).length;
  show('host-settings', host);
  show('wait-host', !host);
  show('start-note', count < E.MIN_PLAYERS);
  show('mode-note', state.settings.letters === 'duel' && count > 2);
  $('start').disabled = count < E.MIN_PLAYERS;
  for (const [id, key] of Object.entries(settings)) {
    $(id).disabled = !host;
    $(id).value = state.settings[key];
  }
  paintPublic(state);
  $('public-line').innerHTML = host ? '' : publicLine(state);
  if (document.activeElement !== $('crew-name')) $('crew-name').value = state.crew?.name ?? '';
  write('crew-status', state.crewStatus);
  write('room-code', state.code);
  $('lobby-players').replaceChildren(...state.players.map((player) => playerRow(player, player.isHost ? 'Host' : '')));
}

function renderPlay() {
  const current = me();
  const choosing = state.status === 'choose';
  const racing = state.status === 'race';
  const waiting = state.players.filter((player) => player.connected && player.inGame).length < E.MIN_PLAYERS;
  show('pair', !choosing);
  show('pick-area', choosing && Boolean(state.mySide));
  show('watch-note', !current?.inGame);
  show('guess-form', racing && Boolean(current?.inGame));
  show('round-summary', state.status === 'reveal');
  write('prompt-note', waiting ? 'Waiting for a player to reconnect…' : choosing ? '' : `${state.settings.minLength}+ letters`);
  write('match-target', `First to ${state.settings.target}`);

  if (choosing && state.mySide) {
    write('pick-note', state.myLetter
      ? `Locked in ${state.myLetter.toUpperCase()}. Waiting for the other pick…`
      : `Choose the ${state.mySide} letter`);
    for (const button of letters) {
      button.disabled = Boolean(state.myLetter);
      button.setAttribute('aria-pressed', String(button.textContent.toLowerCase() === state.myLetter));
    }
  } else if (state.pair) {
    write('first-letter', state.pair[0].toUpperCase());
    write('last-letter', state.pair[1].toUpperCase());
  }
  if (racing && current?.inGame) {
    const canGuess = !current.passed && !waiting;
    $('guess-input').disabled = $('submit-word').disabled = !canGuess;
    $('pass').disabled = waiting;
    write('pass', current.passed ? 'Undo pass' : 'Pass');
  }
  if (state.status === 'reveal' && state.last) {
    const { winner, word, reason } = state.last;
    write('round-word', word);
    write('round-outcome', winner
      ? (winner === selfId ? 'You got it! +1 point' : `${nameOf(winner)} scores a point`)
      : reason === 'time' ? 'Time’s up' : 'Everyone passed');
    write('round-examples', state.examples.length ? `Examples: ${state.examples.join(', ')}` : '');
  }
  $('players').replaceChildren(...state.players.map((player) => {
    let detail = '';
    if (!player.inGame) detail = 'Watching';
    else if (!player.connected) detail = 'Disconnected';
    else if (player.away) detail = 'Away';
    else if (player.locked) detail = 'Locked in';
    else if (racing && player.passed) detail = 'Passed';
    return playerRow(player, detail, player.inGame);
  }));
}

function renderResult(host) {
  show('result-actions', host);
  show('result-wait', !host);
  write('result-title', state.winner === selfId ? 'You win!' : state.winner ? `${nameOf(state.winner)} wins!` : 'Match ended');
  write('result-word', state.winner ? `Winning word: ${state.last.word}` : 'Too few players stayed connected.');
  const players = state.players.filter((player) => player.inGame).sort((a, b) => b.score - a.score);
  $('standings').replaceChildren(...players.map((player) => playerRow(player, '', true)));
  $('again').disabled = state.players.filter((player) => player.connected).length < E.MIN_PLAYERS;
}

function render() {
  const { status, code, round } = state;
  const host = Boolean(me()?.isHost);
  const playing = status !== 'lobby' && status !== 'result';
  show('home', false);
  show('room', true);
  show('lobby', status === 'lobby');
  show('play', playing);
  show('result', status === 'result');
  write('bar-code', code);
  write('bar-phase', playing ? `Round ${round}` : status === 'lobby' ? 'Lobby' : 'Final score');
  if (status === 'lobby') renderLobby(host);
  else if (playing) renderPlay();
  else renderResult(host);
  paintClock();
}

function paintClock() {
  const timed = deadline !== null && Boolean(state);
  show('clock', timed);
  if (timed) write('clock', `${Math.max(0, Math.ceil((deadline - performance.now()) / 1000))}s`);
}
setInterval(paintClock, 100);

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
