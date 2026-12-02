import * as cloud from './cloud.js';
import { createRoomLink, quickPlay } from '../../shared/net.js';
import { markInvite } from '../../shared/invite.js';

const GAME = 'the-secret-sauce';
const $ = (id) => document.getElementById(id);
const show = (id, visible) => { $(id).hidden = !visible; };
const write = (id, value) => { $(id).textContent = value; };
let playerName = '';
let selfId = '';
let state = null;
let roundUntil = 0;
let solveUntil = 0;
let toastTimer;
let busy = false;
let confirmingSolve = false;

const gavel = document.querySelector('.gavel');
const GAVEL_REPEAT_PAUSE = 1000;
let gavelRepeat;

function tapGavel() {
  clearTimeout(gavelRepeat);
  gavel.classList.add('is-tapping');
}

gavel.querySelector('.gavel-hammer').addEventListener('animationend', () => {
  gavel.classList.remove('is-tapping');
  gavelRepeat = setTimeout(tapGavel, GAVEL_REPEAT_PAUSE);
});
gavel.addEventListener('pointerenter', (event) => {
  if (event.pointerType !== 'touch') tapGavel();
});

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
      if (msg.game !== state?.game || msg.status !== 'play' || msg.attempt !== 'ready' || msg.endsIn <= 0) confirmingSolve = false;
      const firstChoice = msg.attempt === 'choosing' && state?.attempt !== 'choosing';
      if (msg.game !== state?.game) {
        for (const id of ['rule-form', 'word-form', 'guess-form']) $(id).reset();
      }
      state = msg;
      roundUntil = performance.now() + msg.endsIn;
      solveUntil = performance.now() + msg.solveIn;
      setBusy(false);
      render();
      if (firstChoice) $('options-heading').focus();
    }
    if (msg.t === 'toast') toast(msg.text);
    if (msg.t === 'reject') goHome(msg.reason);
  },
  reconnecting: () => toast('Connection lost. Reconnecting…'),
  failed: goHome,
  gone: (reason) => goHome(reason || 'The room has closed.'),
});
const send = (t, fields = {}) => link.send({ t, game: state?.game, ...fields });

function setBusy(pending) {
  busy = pending;
  for (const id of ['host-btn', 'join-btn', 'quick-btn']) $(id).disabled = pending;
}

function goHome(error = '') {
  link.close();
  state = null;
  confirmingSolve = false;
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

$('leave').onclick = $('leave-lobby').onclick = () => goHome();
for (const opener of document.querySelectorAll('[data-rules]')) {
  opener.onclick = () => $('rules').showModal();
}
$('invite').onclick = async () => {
  if (!state) return;
  const code = state.code;
  const url = new URL(location.pathname, location.origin);
  url.searchParams.set('room', code);
  try {
    await navigator.clipboard.writeText(url.href);
    toast('Invite link copied.');
  } catch {
    toast('Share room code ' + code + '.');
  }
};
for (const button of document.querySelectorAll('[data-mode]')) {
  button.onclick = () => send('mode', { mode: button.dataset.mode });
}
for (const button of document.querySelectorAll('[data-visibility]')) {
  button.onclick = () => send('testVisibility', { shared: button.dataset.visibility === 'shared' });
}
$('public-toggle').onchange = (event) => send('public', { on: event.target.checked });
$('crew-form').onsubmit = (event) => {
  event.preventDefault();
  send('crew', { name: $('crew-name').value });
};
$('start').onclick = $('next').onclick = () => send('begin');
$('back').onclick = () => send('lobby');
function paintSolve() {
  write('solve', confirmingSolve ? 'Are you sure?' : 'Solve');
  write('solve-note', confirmingSolve
    ? 'Click again to lock in. Testing another word cancels.'
    : 'One attempt. After confirming, you have 10 seconds to choose.');
}

function cancelSolve() {
  confirmingSolve = false;
  paintSolve();
}

$('solve').onclick = () => {
  if (!confirmingSolve) {
    confirmingSolve = true;
    paintSolve();
    return;
  }
  cancelSolve();
  send('solve');
};
$('word').addEventListener('input', cancelSolve);
$('word-form').addEventListener('keydown', (event) => {
  if (event.key === 'Escape') cancelSolve();
});
$('rule-form').onsubmit = (event) => {
  event.preventDefault();
  send('rule', { rule: $('rule').value, inside: $('inside').value, outside: $('outside').value });
};
for (const field of ['word', 'guess']) {
  $(field + '-form').onsubmit = (event) => {
    event.preventDefault();
    const value = $(field).value.trim();
    if (field === 'word') cancelSolve();
    if (value) send(field, { [field]: value });
    $(field).value = '';
  };
}

function make(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function renderPlayers() {
  $('players').replaceChildren(...state.players.map((p) => {
    const li = make('li');
    const labels = [];
    if (p.id === selfId) labels.push('you');
    if (p.isHost) labels.push('host');
    if (state.judge === p.id) labels.push('judge');
    if (!p.connected) labels.push('offline');
    li.append(make('span', p.name + (labels.length ? ' · ' + labels.join(', ') : '')), make('b', String(p.score)));
    return li;
  }));
}

function renderLobby(host) {
  show('host-settings', host);
  show('wait-host', !host);
  $('bot').setAttribute('aria-pressed', String(state.mode === 'bot'));
  $('human').setAttribute('aria-pressed', String(state.mode === 'human'));
  const shared = state.shareTests !== false;
  $('shared-tests').setAttribute('aria-pressed', String(shared));
  $('private-tests').setAttribute('aria-pressed', String(!shared));
  $('public-toggle').checked = state.public;
  if (document.activeElement !== $('crew-name')) $('crew-name').value = state.crew?.name || '';
  write('crew-status', state.crewStatus);
  $('start').disabled = state.players.filter((p) => p.connected).length < 2;
  show('start-note', $('start').disabled);
  const mode = state.mode === 'bot' ? 'Bot Judge' : 'Human Judge';
  write('mode-summary', mode + ' · ' + (shared ? 'Shared tests' : 'Private tests'));
}

function renderBoard() {
  for (const [id, inside] of [['in-list', true], ['out-list', false]]) {
    const words = state.examples.filter((entry) => entry.inside === inside);
    $(id).replaceChildren(...words.map(({ word }) => make('li', word)));
  }
}

function renderVerdicts() {
  const queue = $('queue');
  const key = JSON.stringify(state.submissions);
  if (queue.dataset.key === key) return;
  queue.dataset.key = key;
  const rows = [];
  for (const p of state.submissions) {
    for (const [kind, text, labels] of [
      ['word', p.word, ['In', 'Out']],
      ['guess', p.guess, ['Correct', 'Try again']],
    ]) {
      if (!text) continue;
      const row = make('div', '', 'submission');
      row.append(make('span', p.name + (kind === 'word' ? ' tested ' : ' guessed ') + text));
      const buttons = make('div', '', 'actions');
      labels.forEach((label, index) => {
        const button = make('button', label, 'btn');
        button.type = 'button';
        button.onclick = () => send('verdict', { kind, text, id: p.id, accept: index === 0 });
        buttons.append(button);
      });
      row.append(buttons);
      rows.push(row);
    }
  }
  if (!rows.length) rows.push(make('p', 'Waiting for words or rule guesses.', 'muted'));
  queue.replaceChildren(...rows);
}

function renderPlay(me, judging) {
  const canPlay = me?.inGame && !judging;
  const bot = state.mode === 'bot';
  const probing = canPlay && state.attempt === 'ready' && state.endsIn > 0;
  const choosing = canPlay && state.attempt === 'choosing';
  write('play-title', judging ? 'You’re the judge' : 'Crack the rule');
  write('private-rule', judging ? state.secret : '');
  show('private-rule', judging);
  show('verdicts', judging);
  if (judging) renderVerdicts();
  show('word-form', probing);
  $('word').disabled = $('test-word').disabled = Boolean(state.pendingWord);
  show('solve', probing && bot);
  show('solve-note', probing && bot);
  paintSolve();
  show('guess-form', probing && !bot);
  $('guess').disabled = $('guess-form').querySelector('button').disabled = Boolean(state.pendingGuess);
  show('choices', choosing);
  if (choosing) renderChoices();
  else {
    $('options').replaceChildren();
    delete $('options').dataset.key;
  }
  let note = '';
  if (!me?.inGame) note = 'You’re watching this round. You can play next round.';
  else if (state.attempt === 'expired') note = 'Time’s up. Your solve attempt is used.';
  else if (state.attempt === 'wrong') note = 'That wasn’t it. The other players can still solve.';
  else if (state.pendingGuess) note = 'Your rule guess is with the judge.';
  else if (state.pendingWord) note = 'Your word is with the judge.';
  write('play-note', note);
  renderBoard();
}

function renderChoices() {
  const options = $('options');
  const key = JSON.stringify([state.game, state.choices]);
  if (options.dataset.key === key) return;
  options.dataset.key = key;
  options.replaceChildren(...state.choices.map((choice, index) => {
    const button = make('button', choice, 'btn');
    button.type = 'button';
    button.onclick = () => send('pick', { index });
    return button;
  }));
}

function render() {
  const me = state.players.find((p) => p.id === selfId);
  const host = me?.isHost ?? false;
  const judge = state.players.find((p) => p.id === state.judge);
  const judging = judge?.id === selfId;
  show('home', false);
  show('room', true);
  const inLobby = state.status === 'lobby';
  $('room').dataset.phase = state.status;
  show('lobby-controls', inLobby);
  show('leave-lobby', inLobby);
  show('players-title', !inLobby);
  document.querySelector('.room-bar').hidden = inLobby;
  show('round-clock', state.status !== 'result');
  write('room-code', state.code);
  write('bar-code', state.code);
  write('bar-phase', { setup: 'Setting the rule', play: 'Round ' + state.game, result: 'Round result' }[state.status] || '');
  for (const phase of ['lobby', 'setup', 'play', 'result']) show(phase, state.status === phase);
  renderPlayers();
  if (state.status === 'lobby') renderLobby(host);
  if (state.status === 'setup') {
    show('rule-form', judging);
    write('setup-title', judging ? 'Make a secret rule' : (judge?.name || 'The judge') + ' is making a rule');
  }
  if (state.status === 'play') renderPlay(me, judging);
  if (state.status === 'result') {
    const winner = state.players.find((p) => p.id === state.winner);
    write('result-title', state.result);
    write('winner', winner ? winner.name + ' wins the round.' : '');
    write('revealed-rule', state.secret);
    show('result-actions', host);
    show('result-wait', !host);
  }
  paintClocks();
}

function paintClocks() {
  if (!state || (state.status !== 'setup' && state.status !== 'play')) return;
  const now = performance.now();
  const round = Math.max(0, Math.ceil((roundUntil - now) / 1000)) + 's';
  for (const clock of document.querySelectorAll('.round-clock')) {
    if (clock.textContent !== round) clock.textContent = round;
  }
  if (state.attempt === 'choosing') {
    const solve = Math.max(0, Math.ceil((solveUntil - now) / 1000)) + 's';
    if ($('solve-clock').textContent !== solve) write('solve-clock', solve);
  }
}
setInterval(paintClocks, 150);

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
