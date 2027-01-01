import * as cloud from './cloud.js';
import * as E from './engine.js';
import { createRoomLink, quickPlay } from '../../shared/net.js';
import { markInvite } from '../../shared/invite.js';
import { paintPublic, publicLine, wirePublic } from '../../shared/public.js';

const GAME = 'bad-alibi';
const $ = (id) => document.getElementById(id);
const show = (id, visible) => { $(id).hidden = !visible; };
const write = (id, value) => { const el = $(id); if (el.textContent !== value) el.textContent = value; };

let playerName = '';
let selfId = '';
let state = null;
let endsAt = 0;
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
      const changed = ['status', 'round', 'game', 'q'].some((k) => msg[k] !== state?.[k]);
      const fresh = msg.round !== state?.round || msg.game !== state?.game;
      state = msg;
      endsAt = performance.now() + msg.endsIn;
      setBusy(false);
      if (fresh) newRound();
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
for (const b of document.querySelectorAll('[data-length]')) b.onclick = () => send({ t: 'settings', settings: { length: b.dataset.length } });
for (const box of document.querySelectorAll('[data-step]')) box.onchange = () => send({ t: 'settings', settings: { [box.dataset.step]: Number(box.value) } });
$('back').onclick = () => send({ t: 'lobby' });

/* ---------- Helpers ---------- */

function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
const me = () => state?.players.find((p) => p.id === selfId);
const TIME_NAMES = [['plot', 'Story'], ['ask', 'Questions'], ['answer', 'Answers'], ['result', 'Results']];
const clock = (seconds) => (!seconds ? 'no limit' : seconds < 60 ? `${seconds} sec` : `${seconds / 60} min`);
function renderLobby(host) {
  show('host-settings', host);
  show('wait-host', !host);
  paintPublic(state);
  $('public-line').innerHTML = host ? '' : publicLine(state);
  if (document.activeElement !== $('crew-name')) $('crew-name').value = state.crew?.name || '';
  write('crew-status', state.crewStatus || '');
  const seats = state.players.filter((p) => p.connected).length;
  const minutes = (length) => {
    const about = E.minutesFor(seats, { ...state.settings, length });
    return `${E.roundsFor(seats, length)} rounds, ${about ? `about ${about} min` : 'at your own pace'}`;
  };
  for (const box of document.querySelectorAll('[data-step]')) {
    box.value = String(state.settings[box.dataset.step]);
    box.querySelector('[value="0"]').disabled = state.public;
  }
  const open = Object.keys(E.TIMES).some((step) => !state.settings[step]);
  write('time-note', state.public ? '“No limit” is only for private rooms.' : open ? 'With no limit, a step ends when the players are done.' : '');
  write('time-line', host ? '' : TIME_NAMES.map(([step, name]) => `${name}: ${clock(state.settings[step])}`).join(' · '));
  for (const b of document.querySelectorAll('[data-length]')) {
    b.setAttribute('aria-pressed', String(b.dataset.length === state.settings.length));
    b.querySelector('small').textContent = minutes(b.dataset.length);
  }
  write('length-line', host ? '' : `${state.settings.length === 'full' ? 'Full' : 'Quick'} game: ${minutes(state.settings.length)}`);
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
cloud.mountDeleteData($('delete-data'), { btnClass: 'btn' });
cloud.onUser(renderAccount);
cloud.restore();
const invite = new URLSearchParams(location.search).get('room')?.toUpperCase();
if (invite && /^[A-Z]{4}$/.test(invite)) {
  $('code-input').value = invite;
  markInvite(invite, { enterJoins: false });
}


/* ---------- A round ---------- */

const act = (t, more = {}) => send({ t, game: state.game, round: state.round, q: state.q, ...more });
const touch = matchMedia('(pointer: coarse)').matches;
const byId = (id) => state.players.find((p) => p.id === id);
const isSuspect = () => state.suspects?.includes(selfId);
const colour = (p) => `var(--p${(p?.color ?? 0) % 8})`;

$('plot-line').maxLength = E.CHAT_MAX;
$('ask-line').maxLength = E.QUESTION_MAX;
$('answer-line').maxLength = E.ANSWER_MAX;

/** What a detective has written for each question, and which suggestion comes next. */
let drafts = [];
let hint = 0;
/** The question or answer already on its way, so the clock running out doesn't send it twice. */
let sent = '';

function newRound() {
  drafts = [];
  hint = 0;
  sent = '';
  $('plot-line').value = '';
  $('drafts').replaceChildren();
}
function suggestion() {
  const hints = (state.hints || []).filter((h) => !drafts.includes(h));
  return hints.length ? hints[hint++ % hints.length] : '';
}

$('plot-form').onsubmit = (event) => {
  event.preventDefault();
  const text = $('plot-line').value.trim();
  if (!text) return;
  act('plot', { text });
  $('plot-line').value = '';
};
$('ready').onclick = () => act('ready', { on: !me().ready });
$('ask-hint').onclick = () => { $('ask-line').value = drafts[state.q] = suggestion(); };

function submit(kind) {
  const key = [kind, state.game, state.round, state.q].join();
  const text = E.cleanLine($(kind + '-line').value, kind === 'ask' ? E.QUESTION_MAX : E.ANSWER_MAX);
  if (!text || sent === key) return;
  sent = key;
  act(kind, { text });
}
for (const kind of ['ask', 'answer']) $(kind).onsubmit = (event) => { event.preventDefault(); submit(kind); };
$('rule-yes').onclick = () => act('rule', { match: true });
$('rule-no').onclick = () => act('rule', { match: false });
$('skip').onclick = () => act('skip', { phase: state.status });
$('next').onclick = () => act('next', { phase: state.status });

function paintClock() {
  if (!state) return;
  if (state.open) return write('clock', 'No limit');
  const left = endsAt - performance.now();
  write('clock', Math.max(0, Math.ceil(left / 1000)) + 's');
  // Time is up: what has been typed so far counts
  if (left <= 0 && state.status === 'ask' && state.asker === selfId) submit('ask');
  if (left <= 0 && state.status === 'answer' && isSuspect() && state.mine === undefined) submit('answer');
}
setInterval(paintClock, 200);

function roleLine() {
  const suspects = state.names;
  const others = state.players.filter((p) => p.inGame && !state.suspects.includes(p.id)).map((p) => (p.id === selfId ? 'you' : p.name));
  const line = [];
  if (isSuspect()) line.push('You and ', make('b', '', suspects[1 - state.suspects.indexOf(selfId)]), ' are the suspects');
  else if (me()?.inGame) line.push(others.length > 1 ? 'You’re a detective. ' : 'You’re the detective. ', make('b', '', suspects.join(' and ')), ' did it');
  else line.push('You’re watching. You can play in the next game');
  $('role').replaceChildren(...line, '.');
}

function renderDrafts() {
  const box = $('drafts');
  const mine = state.mineToAsk || [];
  if (box.children.length === mine.length) return;
  box.replaceChildren(...mine.map((q) => {
    const row = make('div', 'draft');
    const label = make('label', '', `Question ${q + 1}`);
    const input = make('input');
    input.id = 'draft-' + q;
    label.htmlFor = input.id;
    input.maxLength = E.QUESTION_MAX;
    input.autocomplete = 'off';
    input.value = drafts[q] || '';
    input.oninput = () => { drafts[q] = input.value; };
    const idea = make('button', 'btn', 'Give me one');
    idea.type = 'button';
    idea.setAttribute('aria-label', `Suggest question ${q + 1}`);
    idea.onclick = () => { input.value = drafts[q] = suggestion(); };
    const line = make('div', 'field-row');
    line.append(input, idea);
    row.append(label, line);
    return row;
  }));
}

function renderPlot(changed) {
  const suspect = isSuspect();
  const detective = Boolean(state.hints);
  show('plot', suspect);
  show('prep', detective && state.mineToAsk.length > 0);
  show('ready-row', Boolean(me()?.inGame));
  write('idle', detective ? (state.mineToAsk.length ? '' : 'The other detectives ask the questions this round.') : suspect ? '' : 'The suspects are getting their story straight.');
  show('idle', Boolean($('idle').textContent));
  if (suspect) {
    write('plot-title', `Get your story straight with ${state.names[1 - state.suspects.indexOf(selfId)]}`);
    const log = $('plot-log');
    log.replaceChildren(...state.plot.map((line) => make('p', line.pid === selfId ? 'me' : '', line.text)));
    log.scrollTop = log.scrollHeight;
    if (changed && !touch) $('plot-line').focus();
  } else if (detective) renderDrafts();
  const waiting = state.players.filter((p) => p.inGame && p.connected && !p.away && !p.ready).map((p) => (p.id === selfId ? 'you' : p.name));
  write('ready', me()?.ready ? 'Wait, not ready' : 'I’m ready');
  write('ready-note', me()?.ready && waiting.length ? 'Waiting for ' + waiting.join(', ') : state.open ? 'Starts when everyone is ready.' : 'Starts early when everyone is ready.');
}

function renderHearing(changed) {
  const { status, names, suspects, statements, answers, answered } = state;
  const open = Boolean(answers);
  const suspect = isSuspect();
  const canAnswer = status === 'answer' && suspect && state.mine === undefined;
  write('q-count', `Question ${state.q + 1} of ${state.questions}`);
  write('question', state.question);
  show('answer', canAnswer);
  if (changed && status === 'answer') {
    $('answer-line').value = '';
    if (canAnswer && !touch) $('answer-line').focus();
  }
  // Redrawn only when something on them changes, so they don't flicker
  const boards = suspects.map((id, i) => {
    const text = open ? answers[i] ?? 'No answer' : id === selfId && state.mine !== undefined ? state.mine : answered[i] ? 'Answered' : 'Thinking…';
    return { name: names[i], c: colour(byId(id)), text, pending: open ? answers[i] === null : !(id === selfId && state.mine !== undefined) };
  });
  const key = JSON.stringify(boards);
  if ($('boards').dataset.key !== key) {
    $('boards').dataset.key = key;
    $('boards').replaceChildren(...boards.map((b) => {
      const board = make('div', 'board');
      board.style.setProperty('--c', b.c);
      board.append(make('small', '', b.name), make('p', b.pending ? 'pending' : '', b.text));
      return board;
    }));
  }
  const ruling = status === 'ruling' ? statements.at(-1) : null;
  show('stamp', Boolean(ruling));
  if (ruling) {
    $('stamp').className = 'stamp ' + (ruling.match ? 'match' : 'busted');
    write('stamp', ruling.match ? 'Same story' : 'Busted');
  }
  const canRule = status === 'rule' && me()?.inGame && !suspect;
  write('ruling', ruling ? ruling.comment || (ruling.match ? 'The detectives let it go.' : 'The detectives aren’t buying it.')
    : status === 'judging' ? 'The judge is comparing your stories…'
    : status === 'rule' ? (canRule ? (state.noAi ? '' : 'The judge isn’t answering, so it’s up to you.') : 'The detectives are deciding…') : '');
  show('rule', canRule);
  for (const id of ['rule-yes', 'rule-no']) $(id).disabled = Boolean(me()?.voted);
}

function renderVerdict() {
  const { statements, names, off } = state;
  const matches = statements.filter((s) => s.match).length;
  write('verdict-title', off ? `${off} left the room` : matches === state.questions ? 'They got away with it' : matches ? `${matches} of ${state.questions} matched` : 'Guilty on every count');
  write('roast', off ? 'This case is closed. Points so far still count.' : state.roast || 'The judge is writing something rude…');
  $('recap').replaceChildren(...statements.map((s) => {
    const row = make('article');
    row.append(make('b', '', s.question), make('b', s.match ? 'match' : 'busted', s.match ? 'Same story' : 'Busted'),
      make('p', '', `${names[0]}: ${s.answers[0] || 'no answer'} · ${names[1]}: ${s.answers[1] || 'no answer'}`));
    return row;
  }));
}

const PHASES = { lobby: 'Lobby', loading: 'Opening the files…', pause: 'Waiting', crime: 'The crime', plot: 'Preparing', ask: 'Question', answer: 'Answers', judging: 'The judge', rule: 'Ruling', ruling: 'Ruling', verdict: 'Verdict', result: 'Results' };

function render(changed) {
  const host = me()?.isHost;
  const { status, round, rounds } = state;
  const waiting = status === 'loading' || status === 'pause';
  const playing = !waiting && status !== 'lobby' && status !== 'result';
  show('home', false);
  show('room', true);
  show('lobby', status === 'lobby');
  show('wait', waiting);
  show('result', status === 'result');
  show('play', playing);
  show('clock', playing || status === 'pause');
  paintClock();
  write('bar-code', state.code);
  write('bar-phase', (playing ? `${round}/${rounds} · ` : '') + PHASES[status]);
  if (changed) scrollTo(0, 0);
  if (status === 'lobby') return renderLobby(host);
  if (waiting) {
    const missing = state.players.filter((p) => p.inGame && !p.connected).map((p) => p.name);
    write('wait-title', status === 'pause' ? `Waiting for ${missing.join(' and ') || 'a suspect'}` : 'Looking for a crime…');
    write('wait-note', status === 'pause' ? 'The game ends if they don’t come back in time.' : '');
    return;
  }
  const crew = state.players.filter((p) => p.inGame).sort((a, b) => b.score - a.score);
  if (status === 'result') {
    const winners = crew.filter((p) => p.score === crew[0].score);
    write('result-title', !crew[0]?.score ? 'Nobody wins' : winners.map((p) => p.name).join(' & ') + (winners.length > 1 ? ' tie!' : ' wins!'));
    write('result-sub', 'Case closed.');
    $('standings').replaceChildren(...crew.map((p) => {
      const li = make('li');
      const who = make('span', '', p.name + (p.id === selfId ? ' (you)' : ''));
      who.append(make('small', '', `${p.matched} of ${p.answered} answers matched · caught ${p.caught}`));
      li.append(who, make('b', '', String(p.score)));
      return li;
    }));
    show('result-actions', host);
    show('result-wait', !host);
    write('result-crew', state.crewStatus || '');
    return;
  }

  roleLine();
  write('crime', state.crime);
  if (changed) $('evidence').replaceChildren(...state.evidence.map((e) => make('li', '', e)));
  show('briefing', status === 'crime');
  if (status === 'crime') {
    write('briefing-text', isSuspect() ? `You did it. In a moment you get ${state.settings.plot ? clock(state.settings.plot).replace('sec', 'seconds').replace(/^1 min/, 'a minute').replace(/min$/, 'minutes') : 'a private chat'} to agree on a story that explains all of this.`
      : me()?.inGame ? 'They’re about to make up a story. Think of questions they won’t see coming.' : 'The suspects are about to make up a story.');
  }
  if (status === 'plot') renderPlot(changed);
  else for (const id of ['plot', 'prep', 'ready-row']) show(id, false);

  const asking = status === 'ask' && state.asker === selfId;
  show('ask', asking);
  if (asking && changed) {
    write('ask-label', `Your question (${state.q + 1} of ${state.questions})`);
    $('ask-line').value = drafts[state.q] || '';
    if (!touch) $('ask-line').focus();
  }
  if (status === 'ask' && !asking) write('idle', `${byId(state.asker)?.name || 'A detective'} is choosing question ${state.q + 1} of ${state.questions}…`);
  if (status !== 'plot') show('idle', status === 'ask' && !asking);

  const hearing = ['answer', 'judging', 'rule', 'ruling'].includes(status);
  show('hearing', hearing);
  if (hearing) renderHearing(changed);
  show('verdict', status === 'verdict');
  if (status === 'verdict') renderVerdict();
  show('stuck', Boolean(me()?.inGame && state.stuck?.length));
  write('stuck-text', state.stuck?.length ? `${state.stuck.join(' and ')} ${state.stuck.length > 1 ? 'are' : 'is'} away.` : '');
  show('next', Boolean(host) && (status === 'ruling' || status === 'verdict'));
  write('next', status === 'verdict' ? (round >= rounds ? 'See the results' : 'Next case') : state.q + 1 < state.questions ? 'Next question' : 'Hear the verdict');

  $('players').replaceChildren(...crew.map((p) => {
    const li = make('li', p.connected ? '' : 'gone');
    li.style.setProperty('--c', colour(p));
    const note = !p.connected ? 'offline' : p.away ? 'away' : state.suspects.includes(p.id) ? 'suspect' : 'detective';
    li.append(make('span', 'dot'), make('span', '', p.name + (p.id === selfId ? ' (you)' : '')), make('small', 'muted', note), make('b', '', String(p.score)));
    return li;
  }));
}

if (new URLSearchParams(location.search).has('debug')) window.__badalibi = { get state() { return state; }, link };
