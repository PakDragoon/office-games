import * as E from './engine.js';
import { CATEGORY_NAMES } from './words.js';
import { createSheet } from './sketch.js';
import * as cloud from './cloud.js';
import { createRoomLink, quickPlay } from '../../shared/net.js';
import { markInvite } from '../../shared/invite.js';
import { wirePublic, paintPublic, publicLine } from '../../shared/public.js';

/* =========================================================
   The Liar
   Everyone gets the same secret word except the liar, who only knows the category.
   Players take turns adding to one shared drawing, or (the Words game) saying one word
   about it (3 rounds, same order), then vote. In the Time game everyone stops a hidden
   clock at a secret time (the liar only knows a range), then the times are shown and
   everyone talks it over before the vote. In Numbers, everyone answers a private question.
   The game runs on the server (server/src/games). It picks the prompt and the liar,
   sends each player only their own card, relays the ink live and counts the votes.
   This page draws the view it sends and passes on what you do.
   ========================================================= */

const MAX_STROKES_PER_TURN = 200;

const $ = (id) => document.getElementById(id);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/* ---------- This browser only ---------- */
const store = {
  get(key, fallback) {
    try { return JSON.parse(localStorage.getItem(`theliar.${key}`)) ?? fallback; } catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(`theliar.${key}`, JSON.stringify(value)); } catch { /* not saved */ }
  },
};
const PREFS = { sound: true, analytics: true, ...store.get('prefs', {}) };
const ROOM_PREFS = { play: 'draw', mode: 'stroke', seconds: 8, wordSeconds: 30, discussSeconds: 60, answerSeconds: E.DEFAULT_ANSWER_SECONDS, voteSeconds: E.DEFAULT_VOTE_SECONDS, timeTurns: 'all', liarKnows: true, noRepeats: false, categories: [], ...store.get('room', {}) };
if (!E.FREE_SECONDS.includes(ROOM_PREFS.seconds)) ROOM_PREFS.seconds = 8;
if (!E.WORD_SECONDS.includes(ROOM_PREFS.wordSeconds)) ROOM_PREFS.wordSeconds = 30;
if (!E.DISCUSS_SECONDS.includes(ROOM_PREFS.discussSeconds)) ROOM_PREFS.discussSeconds = 60;
if (!E.ANSWER_SECONDS.includes(ROOM_PREFS.answerSeconds)) ROOM_PREFS.answerSeconds = E.DEFAULT_ANSWER_SECONDS;
if (!E.VOTE_SECONDS.includes(ROOM_PREFS.voteSeconds)) ROOM_PREFS.voteSeconds = E.DEFAULT_VOTE_SECONDS;
if (!['draw', 'words', 'time', 'numbers'].includes(ROOM_PREFS.play)) ROOM_PREFS.play = 'draw';
if (!E.TIME_TURNS.includes(ROOM_PREFS.timeTurns)) ROOM_PREFS.timeTurns = 'all';
ROOM_PREFS.liarKnows = ROOM_PREFS.liarKnows !== false;
ROOM_PREFS.noRepeats = ROOM_PREFS.noRepeats === true;
const wordsGame = (st) => st && st.play === 'words';
const timeGame = (st) => st && st.play === 'time';
const numbersGame = (st) => st && st.play === 'numbers';
const timeTurns = (st) => timeGame(st) && st.timeTurns === 'turns';
// "The liar doesn't know": rooms without the setting are "knows"
const liarKnows = (st) => !st || st.liarKnows !== false;
const savePrefs = () => store.set('prefs', PREFS);
const saveRoomPrefs = () => store.set('room', ROOM_PREFS);


/* ---------- Screens, sheets, messages ---------- */
const SCREENS = ['home', 'lobby', 'game', 'replay', 'replay-missing'];
function showScreen(name) {
  SCREENS.forEach((s) => { $(s).hidden = s !== name; });
  window.scrollTo(0, 0);
}

let openSheet = null;
function open(id) {
  close();
  openSheet = $(id);
  if (id === 'settings') renderSettings();
  openSheet.hidden = false;
  $('scrim').hidden = false;
  openSheet.querySelector('[data-close]').focus();
}
function close() {
  if (!openSheet) return;
  openSheet.hidden = true;
  $('scrim').hidden = true;
  openSheet = null;
}
document.addEventListener('click', (e) => {
  const opener = e.target.closest('[data-open]');
  if (opener) open(opener.dataset.open);
  if (e.target.closest('[data-close]') || e.target === $('scrim')) close();
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });

let toastTimer = 0;
function toast(text) {
  $('toast').textContent = text;
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, 2600);
}
function showNotice(title, text) {
  $('notice-title').textContent = title;
  $('notice-text').textContent = text;
  $('notice').hidden = false;
  $('notice-ok').focus();
}
$('notice-ok').addEventListener('click', () => { $('notice').hidden = true; });
const homeError = (text) => { $('home-error').textContent = text; };

// A short two-note chime and a buzz when it's your turn
let audio = null;
function chime() {
  if (navigator.vibrate) navigator.vibrate(90);
  if (!PREFS.sound) return;
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    const t = audio.currentTime;
    [[660, 0], [880, 0.12]].forEach(([f, d]) => {
      const o = audio.createOscillator(), g = audio.createGain();
      o.frequency.value = f;
      o.type = 'sine';
      g.gain.setValueAtTime(0.0001, t + d);
      g.gain.exponentialRampToValueAtTime(0.18, t + d + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.28);
      o.connect(g).connect(audio.destination);
      o.start(t + d);
      o.stop(t + d + 0.3);
    });
  } catch { /* no sound */ }
}

/* =========================================================
   Hosting
   ========================================================= */
const S = {
  myName: '', myId: null, isHost: false, code: '', view: null,
  reconnecting: false, secret: null, gameShown: -1, turnKey: '', phaseKey: '',
  penTimers: [], strokeDone: false, penOn: false, timeStart: null, myStop: null, creating: false,
};

/* =========================================================
   The room on the server
   ========================================================= */
const link = createRoomLink('the-liar', {
  hello: () => {
    const u = cloud.getUser();
    return { name: S.myName, photo: u?.photo || '' };
  },
  message: onMessage,
  reconnecting: () => {
    S.reconnecting = true;
    toast('Connection lost. Reconnecting…');
  },
  gone: (reason) => {
    closeRoom();
    goHome();
    showNotice('The room closed', reason || 'Everyone left, so the room was closed. Host a new one.');
  },
  failed: (text) => {
    closeRoom();
    setBusy(false);
    showScreen('home');
    homeError(text);
  },
});

const active = (p) => p.connected && !p.away;

function toHost(msg) {
  link.send(msg);
}

function closeRoom() {
  link.close();
  stopPen();
  stopClock();
  Object.assign(S, { view: null, isHost: false, code: '', secret: null, reconnecting: false, gameShown: -1, turnKey: '', phaseKey: '', creating: false });
  resetChat();
}

// The host's buttons. The server only acts on these from whoever is host right now.
function hostStartGame() {
  toHost({ t: 'begin', settings: { ...ROOM_PREFS, categories: [...ROOM_PREFS.categories] }, crew: $('crew-input') ? $('crew-input').value.replace(/\s+/g, ' ').trim() : undefined });
}

function hostBackToLobby() {
  toHost({ t: 'lobby' });
}

function hostSetCrew(rawName) {
  const name = String(rawName || '').replace(/\s+/g, ' ').trim().slice(0, 40);
  if (name && name.toLowerCase().replace(/[^a-z0-9]/g, '').length < 3) return toast('Crew names need at least 3 letters or numbers');
  store.set('crew', name);
  toHost({ t: 'crew', name });
}

function sendSettings() {
  if (S.isHost && S.view && S.view.status === 'lobby') toHost({ t: 'settings', settings: { ...ROOM_PREFS, categories: [...ROOM_PREFS.categories] } });
}

/* =========================================================
   Messages arriving at this player (host included)
   ========================================================= */
function onMessage(msg) {
  if (!msg || typeof msg !== 'object') return;
  switch (msg.t) {
    case 'welcome':
      S.myId = msg.id;
      S.code = msg.code;
      if (S.reconnecting) toast('Reconnected');
      else cloud.track('room_joined');
      S.reconnecting = false;
      setBusy(false);
      break;
    case 'reject':
      closeRoom();
      setBusy(false);
      showScreen('home');
      homeError(msg.reason);
      break;
    case 'secret':
      S.secret = msg;
      renderCard();
      break;
    case 'drawing':
      if (S.view && msg.game !== S.view.game) break;
      sheet.load(msg.strokes || []);
      S.drawingGame = msg.game;
      break;
    case 'ink':
      if (msg.pid !== S.myId) sheet.add(msg.sid, msg.pid, msg.color, msg.pts || []);
      break;
    case 'nope':
      S.clueSent = false;
      S.clueError = String(msg.reason || '').slice(0, 80);
      updateClueHint();
      $('clue-send').disabled = false;
      $('clue-input').focus();
      break;
    case 'toast':
      toast(String(msg.text || ''));
      break;
    case 'rated':
      S.rated = { game: S.view?.game, vote: [1, -1].includes(msg.vote) ? msg.vote : 0 };
      paintRating();
      break;
    case 'chat-history':
      CHAT.entries = Array.isArray(msg.entries) ? msg.entries.slice(-E.CHAT_HISTORY) : [];
      paintChat(true);
      break;
    case 'chat':
      if (msg.entry) addChat(msg.entry);
      break;
    case 'chat-error':
      chatError(String(msg.reason || ''));
      break;
    case 'state':
      applyState(msg);
      break;
    default:
  }
}

const me = (v) => v.players.find((p) => p.id === S.myId);
const nameOf = (v, id) => (v.players.find((p) => p.id === id) || { name: 'Someone' }).name;
const colorOf = (v, id) => (v.players.find((p) => p.id === id) || { color: 0 }).color;

function applyState(v) {
  S.view = v;
  const mine = me(v);
  if (!mine) return;
  if (mine.isHost && !S.isHost && !S.creating) {
    Object.assign(ROOM_PREFS, v.settings);
    saveRoomPrefs();
  }
  S.isHost = Boolean(mine.isHost);
  S.code = v.code;
  placeChat(v);
  if (S.creating && S.isHost) {
    // A room we just opened: bring this browser's saved settings and crew
    S.creating = false;
    sendSettings();
    const savedCrew = store.get('crew', '');
    if (savedCrew) hostSetCrew(savedCrew);
  }
  if (v.status === 'lobby') {
    stopPen();
    stopClock();
    S.gameShown = -1;
    renderLobby(v);
    if ($('lobby').hidden) showScreen('lobby');
    return;
  }
  if ($('game').hidden) showScreen('game');
  if (v.game !== S.gameShown) {
    // A new game: clean paper
    S.gameShown = v.game;
    S.turnKey = '';
    S.phaseKey = '';
    S.myVote = null;
    S.voteNowOn = false;
    S.timeStart = null;
    S.myStop = null;
    $('number-form').reset();
    // Keep a drawing that just arrived for this game (joining mid-game); otherwise clean paper
    if (S.drawingGame !== v.game) sheet.clear();
    S.drawingGame = v.game;
    highlight(null);
    $('replay-btn').disabled = false;
  }
  // Missing strokes (joined late or a hiccup): ask the host for the full drawing
  if (sheet.count < v.strokeCount && !sheet.drawing && S.syncAsked !== `${v.game}:${v.strokeCount}`) {
    S.syncAsked = `${v.game}:${v.strokeCount}`;
    toHost({ t: 'sync' });
  }
  renderGame(v);
}

/* =========================================================
   The game screen
   ========================================================= */
const sheet = createSheet($('sheet-host'));
// Pointing at a player lights up only their lines (or their words)
let litId = null;
function highlight(id) {
  litId = id;
  sheet.highlight(id);
  [$('clue-board'), $('time-results')].forEach((board) => board.querySelectorAll('[data-pid]')
    .forEach((el) => el.classList.toggle('dim', Boolean(id) && el.dataset.pid !== id)));
}
let clockTimer = 0;

function stopPen() {
  S.penTimers.forEach(clearTimeout);
  S.penTimers = [];
  S.penOn = false;
  sheet.disable();
}

function stopClock() {
  clearInterval(clockTimer);
  $('clock').hidden = true;
}

function runClock(endsAt, totalMs) {
  clearInterval(clockTimer);
  $('clock').hidden = false;
  const tick = () => {
    const left = Math.max(0, endsAt - performance.now());
    $('clock-fill').style.strokeDashoffset = String(1 - Math.min(1, left / totalMs));
    $('clock-text').textContent = String(Math.ceil(left / 1000));
    $('clock').classList.toggle('urgent', left <= 5000);
    if (left <= 0) clearInterval(clockTimer);
  };
  tick();
  clockTimer = setInterval(tick, 200);
}

const PHASE_LABEL = { role: 'Your card', draw: '', time: 'Stop the clock', answer: 'Answer', discuss: 'Talk it over', vote: 'Vote', guess: 'Last chance', result: 'Result' };

function renderGame(v) {
  const mine = me(v);
  const spectator = !mine.inGame;
  $('bar-code').textContent = v.code;
  $('bar-phase').textContent = v.status === 'draw' ? `Round ${v.round + 1} of ${E.ROUNDS}` : PHASE_LABEL[v.status];
  $('category').textContent = v.category;
  $('spectator-note').hidden = !spectator;
  const words = wordsGame(v.settings);
  const timed = timeGame(v.settings);
  const numbers = numbersGame(v.settings);
  const simultaneous = timed || numbers;
  $('category-label').textContent = numbers ? 'Game' : 'Category';
  // Progress: three rounds and the vote, or one answer, discussion and vote
  const steps = simultaneous ? 3 : 4;
  const stage = v.status === 'role' ? -1 : v.status === 'draw' ? v.round
    : ['time', 'answer'].includes(v.status) ? 0 : v.status === 'discuss' ? 1 : steps - 1;
  $('progress').innerHTML = Array.from({ length: steps }, (_, i) => `<i class="${i < stage ? 'done' : i === stage ? 'now' : ''}${i === steps - 1 ? ' vote' : ''}"></i>`).join('');

  // The clock follows whatever deadline the phase has
  const phaseKey = `${v.game}:${v.status}:${v.round}:${v.turn}:${v.strokeLive}`;
  if (S.phaseKey !== phaseKey) {
    S.phaseKey = phaseKey;
    // No clock while people count in their heads: it would give the rhythm away
    if (v.endsIn > 0 && v.status !== 'time') {
      const total = v.status === 'draw'
        ? wordsGame(v.settings) ? v.settings.wordSeconds * 1000 : (v.settings.mode === 'stroke' ? (v.strokeLive ? E.STROKE.maxMs : E.STROKE.startMs) : v.settings.seconds * 1000)
        : { role: E.TIMES.roleMs, answer: (v.settings.answerSeconds || E.DEFAULT_ANSWER_SECONDS) * 1000, vote: (v.settings.voteSeconds || E.DEFAULT_VOTE_SECONDS) * 1000, guess: E.TIMES.guessMs, discuss: v.settings.discussSeconds * 1000 }[v.status];
      runClock(performance.now() + v.endsIn, total);
    } else {
      stopClock();
    }
  }

  $('role-overlay').hidden = v.status !== 'role';
  $('draw-panel').hidden = !['draw', 'time', 'answer', 'discuss'].includes(v.status);
  $('vote-panel').hidden = v.status !== 'vote';
  $('guess-panel').hidden = v.status !== 'guess';
  $('result-panel').hidden = v.status !== 'result';
  $('my-card').hidden = spectator || ['result', 'role', 'answer'].includes(v.status);
  $('sheet-host').classList.toggle('voting', v.status === 'vote');
  $('sheet-host').hidden = words || simultaneous;
  $('clue-board').hidden = !words;
  $('time-board').hidden = !simultaneous;
  $('result-tools').hidden = words || simultaneous;
  $('vote-tip').textContent = numbers ? 'Point at a name to see only their answer.'
    : timed ? 'Point at a name to see only their time.' : words ? 'Point at a name to see only their words.' : 'Point at a name to see only their lines.';
  if (words) renderClues(v);
  if (timed) renderTime(v);
  if (numbers) renderNumbers(v);
  if (!(words && v.status === 'draw' && v.drawer === S.myId)) $('clue-form').hidden = true;

  if (v.status === 'role') renderRole(v);
  if (v.status === 'draw') renderDraw(v);
  else if (['time', 'answer', 'discuss'].includes(v.status)) {
    stopPen();
    // Turn by turn keeps its own hand-off banner up for the turn's first moment
    if (v.status !== 'time' || !timeTurns(v.settings)) $('handoff').hidden = true;
    renderDiscussionPanel(v);
  }
  else { stopPen(); $('handoff').hidden = true; $('sheet-host').classList.remove('my-turn'); $('clue-board').classList.remove('my-turn'); }
  if (v.status === 'vote') renderVote(v);
  if (v.status === 'guess') renderGuess(v);
  if (v.status === 'result') renderResult(v);
  if (v.status !== 'vote' && v.status !== 'result') highlight(null);
  renderScores(v);
  renderCard();
}

/* ---------- Room chat ---------- */
// One panel: under the players in the lobby, at the bottom of the side column in a game. The server
// keeps the last 30 messages and refuses your own word mid-game.
const chatPanel = $('room-chat');
const CHAT = { entries: [], unread: 0, draft: null, timer: 0, placed: '' };
const CHAT_CLOSED = {
  role: 'Chat is closed while everyone reads their card.',
  time: 'Chat is closed while the clock runs.',
  answer: 'Chat opens after the answers are revealed.',
  guess: 'Chat is closed during the liar’s last guess.',
};

function chatError(text) {
  $('chat-error').textContent = text;
  clearTimeout(CHAT.timer);
  CHAT.draft = null;
}

function paintUnread() {
  $('chat-unread').hidden = CHAT.unread === 0;
  $('chat-unread').textContent = `${CHAT.unread} new`;
}

function paintChat(toBottom = false) {
  const list = $('chat-messages');
  const nearBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 48;
  list.innerHTML = CHAT.entries.map((e) => `<li class="pc${Number(e.color) || 0}${e.pid === S.myId ? ' mine' : ''}"><b>${esc(e.name)}</b>${esc(e.text)}</li>`).join('');
  $('chat-empty').hidden = CHAT.entries.length > 0;
  if (toBottom || nearBottom) list.scrollTop = list.scrollHeight;
  paintUnread();
}

function resetChat() {
  Object.assign(CHAT, { entries: [], unread: 0, placed: '' });
  chatPanel.hidden = true;
  $('chat-input').value = '';
  chatError('');
  paintChat();
}

function addChat(entry) {
  if (CHAT.entries.some((e) => e.id === entry.id)) return;
  CHAT.entries.push(entry);
  if (CHAT.entries.length > E.CHAT_HISTORY) CHAT.entries.shift();
  if (entry.pid === S.myId && entry.text === CHAT.draft) {
    if (E.cleanChat($('chat-input').value) === CHAT.draft) $('chat-input').value = '';
    chatError('');
  }
  if (!chatPanel.open && entry.pid !== S.myId) CHAT.unread++;
  paintChat(entry.pid === S.myId);
}

function placeChat(v) {
  // Numbers: under the board, so the side column keeps just the card, the vote and the scores
  const where = v.status === 'lobby' ? 'lobby' : numbersGame(v.settings) ? 'below' : 'game';
  document.querySelector('#game .arena').classList.toggle('chat-below', where === 'below');
  if (CHAT.placed !== where) {
    if (where === 'lobby') $('lobby-players').after(chatPanel);
    else if (where === 'below') document.querySelector('#game .arena').append(chatPanel);
    else document.querySelector('#game .side').append(chatPanel);
    // Open on a laptop and in the lobby; folded on a phone during a game (tap to open)
    if (chatPanel.hidden) chatPanel.open = where === 'lobby' || matchMedia('(min-width: 901px)').matches;
    CHAT.placed = where;
    chatPanel.hidden = false;
    paintChat(true);
  }
  const open = E.CHAT_PHASES.includes(v.status);
  $('chat-input').disabled = !open;
  $('chat-send').disabled = !open;
  $('chat-form').classList.toggle('off', !open);
  $('chat-closed').hidden = open;
  $('chat-closed').textContent = open ? '' : CHAT_CLOSED[v.status] || 'Chat opens again in a moment.';
}

chatPanel.addEventListener('toggle', () => {
  if (!chatPanel.open) return;
  CHAT.unread = 0;
  paintChat(true);
});

$('chat-form').addEventListener('submit', (e) => {
  e.preventDefault();
  if (!S.view || CHAT.draft !== null) return;
  const text = E.cleanChat($('chat-input').value);
  if (!text) return chatError('Type a message first.');
  if (S.reconnecting) return chatError('Reconnecting. Try again in a moment.');
  chatError('');
  CHAT.draft = text;
  CHAT.timer = setTimeout(() => chatError('Message not sent. Try again.'), 3000);
  toHost({ t: 'chat', text });
});

/* ---------- Your secret card (hold to peek) ---------- */
function cardHTML(secret) {
  if (!secret) return '';
  if (secret.spectator) return '<span class="card-k">Watching</span><b>You’ll play next game</b>';
  if (secret.question) {
    const heading = secret.liar ? '<b class="liar-word">You are the liar</b>' : '<span class="card-k">Your question</span>';
    return `${heading}<b class="card-question">${esc(secret.question)}</b>${secret.unit ? `<span class="card-cat">Answer in ${esc(secret.unit)}</span>` : ''}`;
  }
  if (secret.range) return `<span class="card-k">You are</span><b class="liar-word">the liar</b><span class="card-cat">The time is between ${secret.range[0]} and ${secret.range[1]} s</span>`;
  if (typeof secret.time === 'number') return `<span class="card-k">Your time</span><b>${esc(E.fmtSecs(secret.time))}</b><span class="card-cat">Stop the clock exactly then</span>`;
  if (secret.liar) return `<span class="card-k">You are</span><b class="liar-word">the liar</b><span class="card-cat">Category: ${esc(secret.category)}</span>`;
  return `<span class="card-k">Your word</span><b>${esc(secret.word)}</b><span class="card-cat">Category: ${esc(secret.category)}</span>`;
}

function renderCard() {
  const html = cardHTML(S.secret);
  $('card-secret').innerHTML = html;
  $('role-secret').innerHTML = html;
  $('time-secret').innerHTML = html;
  $('number-secret').innerHTML = html;
  const liarTip = S.secret && S.secret.liar;
  const words = S.view && wordsGame(S.view.settings);
  if (S.view && numbersGame(S.view.settings)) {
    $('role-tip').textContent = liarTip
      ? 'You have a different question. Give a believable answer and blend in when the numbers go up.'
      : 'One player has a different question. Answer yours and see who can explain their number.';
    return;
  }
  if (S.view && !liarKnows(S.view.settings)) {
    // Everyone sees the same tip: nobody, the liar included, knows who it is
    $('role-tip').textContent = timeGame(S.view.settings)
      ? 'One player has a different time and doesn’t know it. It could be you. Count carefully and watch who doesn’t fit.'
      : `One player has a slightly different word and doesn’t know it. It could be you. ${words ? 'Give a word that fits yours' : 'Draw what fits your word'}, and watch who doesn’t fit.`;
    return;
  }
  if (S.view && timeGame(S.view.settings)) {
    $('role-tip').textContent = liarTip
      ? 'Nobody knows but you. You only know the range: stop somewhere believable and blend in when the times go up.'
      : 'One player only knows a rough range. Count carefully: a stop far from the others looks like the liar.';
    return;
  }
  $('role-tip').textContent = liarTip
    ? (words ? 'Nobody knows but you. Listen to the others’ words and blend in. Don’t get caught.' : 'Nobody knows but you. Watch what the others draw and blend in. Don’t get caught.')
    : (words ? 'One player doesn’t know this word. Give a word that shows you know it, but not so obvious the liar can work it out.' : 'One player doesn’t know this word. Draw enough to show you know it, but not so much the liar can copy you.');
}

function holdToPeek(btn) {
  const on = () => btn.classList.add('peeking');
  const off = () => btn.classList.remove('peeking');
  btn.addEventListener('pointerdown', (e) => { e.preventDefault(); on(); });
  ['pointerup', 'pointerleave', 'pointercancel', 'blur'].forEach((ev) => btn.addEventListener(ev, off));
  btn.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); on(); } });
  btn.addEventListener('keyup', off);
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
}
holdToPeek($('card-peek'));
holdToPeek($('role-peek'));
holdToPeek($('time-peek'));
holdToPeek($('number-peek'));

/* ---------- Role card ---------- */
function renderRole(v) {
  const mine = me(v);
  const players = v.players.filter((p) => p.inGame);
  const ready = players.filter((p) => p.ready).length;
  $('role-ready').disabled = mine.ready || !mine.inGame;
  $('role-ready').textContent = mine.ready ? 'Ready' : 'I’m ready';
  $('role-count').textContent = `${ready} of ${players.length} ready`;
  $('role-peek').hidden = !mine.inGame;
}
$('role-ready').addEventListener('click', () => toHost({ t: 'ready' }));

/* ---------- Drawing turns ---------- */
function renderDraw(v) {
  const mine = me(v);
  const myTurn = v.drawer === S.myId && mine.inGame;
  const drawer = v.players.find((p) => p.id === v.drawer);
  const single = v.settings.mode === 'stroke';
  const words = wordsGame(v.settings);
  const turnKey = `${v.game}:${v.round}:${v.turn}`;

  if (S.turnKey !== turnKey) {
    S.turnKey = turnKey;
    S.strokeDone = false;
    stopPen();
    Object.assign(S, { clueSent: false, clueError: '', clueOpen: false });
    $('clue-form').hidden = true;
    // Hand-off banner: whose turn it is
    const startsIn = Math.max(0, v.turnStartsIn);
    $('handoff').hidden = false;
    $('handoff').className = `handoff pc${drawer ? drawer.color : 0}`;
    $('handoff-name').textContent = myTurn ? 'Your turn' : `${drawer ? drawer.name : 'Someone'}’s turn`;
    $('handoff-sub').textContent = words ? 'Say one word' : single ? 'One line' : `${v.settings.seconds} seconds`;
    S.penTimers.push(setTimeout(() => { $('handoff').hidden = true; }, Math.max(600, startsIn)));
    if (myTurn && words) {
      chime();
      S.penTimers.push(setTimeout(() => {
        S.clueOpen = true;
        $('clue-input').value = '';
        $('clue-send').disabled = false;
        $('clue-form').hidden = false;
        updateClueHint();
        $('clue-input').focus();
        renderTurnStatus(S.view);
      }, startsIn));
      S.penTimers.push(setTimeout(() => { S.clueOpen = false; $('clue-form').hidden = true; renderTurnStatus(S.view); }, Math.max(0, v.endsIn)));
    } else if (myTurn) {
      chime();
      S.penTimers.push(setTimeout(() => {
        sheet.enable({
          pid: S.myId, color: mine.color, single,
          onInk: (sid, pts, end) => toHost({ t: 'ink', sid, pts, end }),
          onStroke: () => { if (single) { S.strokeDone = true; renderTurnStatus(S.view); } },
        });
        S.penOn = true;
        renderTurnStatus(S.view);
      }, startsIn));
      if (!single) {
        // Free draw: the pen lifts when time is up (the host also stops accepting ink)
        S.penTimers.push(setTimeout(() => { sheet.disable(); S.penOn = false; renderTurnStatus(S.view); }, Math.max(0, v.endsIn)));
      }
    }
  }
  renderTurnStatus(v);
  renderOrder(v);
  const vn = $('vote-now');
  vn.hidden = !mine.inGame;
  vn.setAttribute('aria-pressed', String(Boolean(mine.voteNow)));
  vn.querySelector('b').textContent = mine.voteNow ? 'Waiting for the others' : 'Ready to vote';
  $('vote-now-count').textContent = `${v.voteNowHave} of ${v.voteNowNeed} needed`;
}

function renderTurnStatus(v) {
  if (!v || v.status !== 'draw') return;
  const myTurn = v.drawer === S.myId;
  const drawer = v.players.find((p) => p.id === v.drawer);
  const single = v.settings.mode === 'stroke';
  const box = $('turn-status');
  box.className = `turn-status pc${drawer ? drawer.color : 0}${myTurn ? ' mine' : ''}`;
  const words = wordsGame(v.settings);
  let title, sub;
  if (words) {
    title = myTurn ? 'Your turn' : `${drawer ? drawer.name : 'Someone'} is thinking`;
    sub = myTurn ? (S.clueSent ? 'Sent. Over to the next player' : S.clueOpen ? 'Type a word about the secret word' : 'Get ready…') : 'Their word appears on the board';
  } else if (myTurn) {
    title = 'Your turn';
    if (single) sub = S.strokeDone ? 'Done. Nice line.' : v.strokeLive ? 'Keep going, lift to finish' : 'Draw one line on the paper';
    else sub = S.penOn ? 'Draw, then press Done (or let the clock run out)' : 'Done. Over to the next player';
  } else {
    title = `${drawer ? drawer.name : 'Someone'} is drawing`;
    sub = single ? (v.strokeLive ? 'Drawing their line…' : 'Thinking about their line…') : 'Watch closely';
  }
  $('turn-title').textContent = title;
  $('turn-sub').textContent = sub;
  // Free draw: finish early instead of waiting for the clock
  $('turn-done').hidden = !(myTurn && !single && S.penOn);
  $('sheet-host').classList.toggle('my-turn', myTurn && !words);
  $('clue-board').classList.toggle('my-turn', myTurn && words);
}

function renderOrder(v) {
  $('order-list').innerHTML = v.order.map((id, i) => {
    const p = v.players.find((x) => x.id === id);
    if (!p) return '';
    const dots = [0, 1, 2].map((r) => {
      const done = r < v.round || (r === v.round && i < v.turn);
      return `<i class="${done ? 'done' : r === v.round && i === v.turn ? 'now' : ''}"></i>`;
    }).join('');
    const now = id === v.drawer;
    const next = v.order[(v.turn + 1) % v.order.length] === id && !now;
    const tag = !p.connected ? 'Offline' : p.away ? 'Away' : now ? (wordsGame(v.settings) ? 'Thinking' : 'Drawing') : next ? 'Next' : '';
    return `<li class="pc${p.color}${now ? ' now' : ''}${active(p) ? '' : ' off'}">
      <span class="pen-dot"></span><span class="nm">${esc(p.name)}${id === S.myId ? ' (you)' : ''}</span>
      <span class="tag">${tag}</span><span class="rounds">${dots}</span><b class="pts" title="Score">${p.score}</b></li>`;
  }).join('');
}

/* ---------- Words game: the board and your word ---------- */
// Built once per game (and when the order changes); after that only the cells that change are
// touched, so a new word animates in without replaying the others.
function renderClues(v) {
  const board = $('clue-board');
  const order = v.order.length ? v.order : v.players.filter((p) => p.inGame).map((p) => p.id);
  const players = order.map((id) => v.players.find((x) => x.id === id)).filter(Boolean);
  const key = `${v.game}|${players.map((p) => `${p.id}:${p.color}:${p.name}`).join(',')}|${S.myId}`;
  if (board.dataset.key !== key) {
    board.dataset.key = key;
    const cells = ['<span></span>', ...[1, 2, 3].map((r) => `<span class="rh">Round ${r}</span>`)];
    players.forEach((p, i) => {
      cells.push(`<span class="who pc${p.color}" data-pid="${esc(p.id)}"><i class="pen-dot"></i><span>${esc(p.name)}${p.id === S.myId ? ' (you)' : ''}</span></span>`);
      for (let r = 0; r < E.ROUNDS; r++) cells.push(`<span class="cell pc${p.color}" data-pid="${esc(p.id)}" data-cell="${r}-${i}"></span>`);
    });
    board.innerHTML = `<div class="clue-grid">${cells.join('')}</div>`;
  }
  players.forEach((p, i) => {
    for (let r = 0; r < E.ROUNDS; r++) {
      const el = board.querySelector(`[data-cell="${r}-${i}"]`);
      if (!el) continue;
      const c = (v.clues || []).find((x) => x.round === r && x.turn === i);
      const now = v.status === 'draw' && v.round === r && v.turn === i;
      const kind = c ? (c.passed ? 'passed' : 'said') : now ? 'now' : '';
      const text = c ? (c.passed ? 'passed' : c.text) : now ? (p.id === S.myId ? 'your turn' : 'thinking…') : '';
      if (el.dataset.kind === kind && el.textContent === text) continue;
      el.dataset.kind = kind;
      el.className = `cell pc${p.color}${kind ? ` ${kind}` : ''}`;
      el.textContent = text;
    }
  });
  highlight(litId);
}

function myClueCheck(text) {
  const v = S.view;
  const secret = S.secret || {};
  return E.clueProblem(text, { word: secret.liar ? '' : secret.word || '', said: (v ? v.clues || [] : []).filter((c) => !c.passed).map((c) => c.text) });
}

function updateClueHint() {
  const el = $('clue-hint');
  const raw = $('clue-input').value;
  let text = '', cls = '';
  if (S.clueError) { text = S.clueError; cls = 'bad'; }
  else if (raw.trim()) {
    const p = myClueCheck(raw);
    if (p) { text = p; cls = 'bad'; } else { text = 'Press Enter to say it'; cls = 'good'; }
  } else text = 'One or two words. Not the word itself.';
  el.textContent = text;
  el.className = `clue-hint ${cls}`;
}

$('clue-input').addEventListener('input', () => { S.clueError = ''; updateClueHint(); });
$('clue-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const v = S.view;
  if (!v || v.status !== 'draw' || v.drawer !== S.myId || S.clueSent || !S.clueOpen) return;
  const raw = $('clue-input').value;
  const problem = myClueCheck(raw);
  if (problem) { S.clueError = problem; updateClueHint(); return; }
  S.clueSent = true;
  $('clue-send').disabled = true;
  toHost({ t: 'clue', text: E.cleanClue(raw) });
  renderTurnStatus(v);
});

$('turn-done').addEventListener('click', () => {
  const v = S.view;
  if (!v || v.status !== 'draw' || v.drawer !== S.myId || !S.penOn) return;
  S.penTimers.forEach(clearTimeout);
  S.penTimers = [];
  sheet.disable();   // sends the last points of a stroke still in progress first
  S.penOn = false;
  toHost({ t: 'done' });
  renderTurnStatus(v);
});

$('vote-now').addEventListener('click', () => {
  const v = S.view;
  if (!v || (v.status !== 'draw' && v.status !== 'discuss')) return;
  toHost({ t: 'votenow', on: !me(v).voteNow });
});

/* ---------- Time game: the hidden clock and the times ---------- */
function renderTime(v) {
  const mine = me(v);
  const playing = v.status === 'time';
  $('time-play').hidden = !playing;
  $('number-play').hidden = true;
  $('time-results').hidden = playing;
  $('time-board').classList.toggle('results', !playing);
  if (playing && timeTurns(v.settings)) return renderTimeTurn(v);
  if (playing) {
    const stopped = mine.stopped || S.myStop !== null;
    const players = v.players.filter((p) => p.inGame);
    const done = players.filter((p) => p.stopped).length;
    const btn = $('time-btn');
    btn.className = `time-btn pc${mine.color}${S.timeStart !== null && !stopped ? ' running' : ''}`;
    btn.hidden = !mine.inGame;
    $('time-peek').hidden = !mine.inGame;
    btn.disabled = stopped;
    btn.textContent = stopped ? 'Stopped' : S.timeStart !== null ? 'Stop' : 'Start';
    $('time-k').textContent = mine.inGame ? 'Stop the clock at the time on your card' : 'The others are stopping their clocks';
    $('time-status').textContent = !mine.inGame ? `${done} of ${players.length} done`
      : stopped ? `${S.myStop !== null ? `You stopped at ${E.fmtSecs(S.myStop)}. ` : 'Stopped. '}Waiting for ${plural(players.length - done, 'player')}…`
        : S.timeStart !== null ? 'Counting… press Stop when you think it’s time' : 'Press Start, then count in your head. No clock is shown.';
    renderTimeRoster(v, !mine.inGame || stopped);
    return;
  }
  renderTimeResults(v);
}

// Turn by turn: one player times while everyone watches; each stop goes on the timeline as it's made
let timeTurnTimer = 0;
function renderTimeTurn(v) {
  const mine = me(v);
  const timer = v.players.find((p) => p.id === v.timer);
  const myTurn = Boolean(timer) && timer.id === S.myId && mine.inGame;
  const key = `${v.game}:${v.turn}`;
  if (S.timeTurnKey !== key) {
    S.timeTurnKey = key;
    const startsIn = Math.max(0, v.turnStartsIn);
    S.timeReadyAt = performance.now() + startsIn;
    $('handoff').hidden = false;
    $('handoff').className = `handoff pc${timer ? timer.color : 0}`;
    $('handoff-name').textContent = myTurn ? 'Your turn' : `${timer ? timer.name : 'Someone'}’s turn`;
    $('handoff-sub').textContent = 'Stop the clock';
    clearTimeout(timeTurnTimer);
    timeTurnTimer = setTimeout(() => {
      $('handoff').hidden = true;
      if (S.view && S.view.status === 'time') renderTime(S.view);
    }, Math.max(600, startsIn));
    if (myTurn) chime();
  }
  const ready = performance.now() >= S.timeReadyAt;
  const stopped = mine.stopped || S.myStop !== null;
  const counting = S.timeStart !== null && !stopped;
  const btn = $('time-btn');
  btn.className = `time-btn pc${mine.color}${counting ? ' running' : ''}`;
  btn.hidden = !myTurn || stopped;
  btn.disabled = !ready;
  btn.textContent = counting ? 'Stop' : 'Start';
  $('time-peek').hidden = !mine.inGame;
  const name = timer ? esc(timer.name) : 'Someone';
  $('time-k').innerHTML = myTurn ? 'Your turn: stop the clock at the time on your card' : `<b class="pc${timer ? timer.color : 0}">${name}</b> is stopping the clock`;
  $('time-status').textContent = myTurn
    ? (counting ? 'Counting… press Stop when you think it’s time' : 'Press Start, then count in your head. No clock is shown.')
    : timer && timer.started ? 'Counting…' : 'About to start';
  const order = v.order.map((id) => v.players.find((p) => p.id === id)).filter((p) => p && p.inGame);
  $('time-roster').innerHTML = order.map((p) => {
    const st = p.stopped ? ['done', E.fmtSecs(v.stops[p.id])] : !active(p) ? ['off', 'Away'] : p.id === v.timer ? ['going', p.started ? 'Counting…' : 'Up now'] : ['wait', 'Waiting'];
    return `<li class="pc${p.color} ${st[0]}"><i class="pen-dot"></i><span class="nm">${esc(p.name)}${p.id === S.myId ? ' (you)' : ''}</span><span class="st">${esc(st[1])}</span></li>`;
  }).join('');
  $('time-roster-note').textContent = '';
  // The timeline of the stops so far, under the clock
  const any = Object.keys(v.stops || {}).length > 0;
  $('time-results').hidden = !any;
  if (any) renderTimeResults(v, { soFar: true });
}

// Who's counting and who's done. Until you've stopped yourself you only see who has started,
// never who has stopped, so nobody (the liar especially) can stop when the others do.
function renderTimeRoster(v, seeDone) {
  const players = v.players.filter((p) => p.inGame);
  const rows = players.map((p) => {
    const state = !active(p) ? ['off', 'Away'] : p.stopped && (seeDone || p.id === S.myId) ? ['done', 'Done ✓']
      : p.started || (p.id === S.myId && S.timeStart !== null) ? ['going', 'Counting…'] : ['wait', 'Not started'];
    return `<li class="pc${p.color} ${state[0]}"><i class="pen-dot"></i><span class="nm">${esc(p.name)}${p.id === S.myId ? ' (you)' : ''}</span><span class="st">${state[1]}</span></li>`;
  }).join('');
  $('time-roster').innerHTML = rows;
  $('time-roster-note').textContent = seeDone ? '' : 'You’ll see who’s done once you stop.';
}

const VERDICTS = [[0.2, 'Spot on'], [0.5, 'Close'], [1.5, 'A bit off'], [Infinity, 'Way off']];
const verdict = (miss) => VERDICTS.find(([d]) => miss <= d)[1];

function timelinePins(pinned, values, x, format, liarId, gapPx) {
  // Stack pins into lanes so labels never overlap: a lane is free once its last pin is far enough left
  const width = $('time-results').clientWidth || 600;
  const gap = (100 * gapPx) / Math.max(1, width - 14);
  const lanes = [];
  const lane = new Map();
  for (const p of pinned) {
    const px = x(values[p.id]);
    let i = lanes.findIndex((last) => px - last >= gap);
    if (i < 0) { i = lanes.length; lanes.push(px); } else lanes[i] = px;
    lane.set(p.id, i);
  }
  const LANE = 46;
  const n = Math.max(1, lanes.length);
  const pins = pinned.map((p) => {
    const px = x(values[p.id]);
    const top = (n - 1 - lane.get(p.id)) * LANE;
    const liar = p.id === liarId;
    return `<div class="tl-pin pc${p.color}${liar ? ' liar' : ''}" data-pid="${esc(p.id)}">
        <i class="tl-stem" style="left:${px}%;top:${top + 38}px"></i>
        <span class="tl-chip" style="left:${px}%;top:${top}px;transform:translateX(-${px}%)"><b>${esc(p.name)}${p.id === S.myId ? ' (you)' : ''}${liar ? ' <em>liar</em>' : ''}</b><span>${esc(format(values[p.id]))}</span></span>
        <i class="tl-dot" style="left:${px}%"></i></div>`;
  }).join('');
  return { pins, height: n * LANE };
}

// Everyone's stop as a pin on one timeline (a ruler of seconds). At the result the target and
// the liar's range go on the same ruler, and a list ranks everyone by how close they got.
function renderTimeResults(v, { soFar = false } = {}) {
  const players = v.players.filter((p) => p.inGame);
  const stops = v.stops || {};
  const t = v.time;
  const has = (p) => typeof stops[p.id] === 'number';
  const pinned = players.filter(has).sort((a, b) => stops[a.id] - stops[b.id]);
  const missing = players.filter((p) => !has(p));
  const top = Math.max(2, ...pinned.map((p) => stops[p.id]), ...(t ? [t.target, t.hi, t.decoy || 0] : []));
  const step = top > 14 ? 2 : 1;
  const max = Math.ceil((top * 1.05) / step) * step;
  const x = (n) => Math.max(0, Math.min(100, (n / max) * 100));
  const { pins, height } = timelinePins(pinned, stops, x, E.fmtSecs, t ? v.liar : null, 96);
  const ticks = [];
  const every = max / step > 12 ? 2 : 1;
  for (let i = 0; i * step <= max; i++) ticks.push(`<i class="tl-tick${i % every ? ' minor' : ''}" style="left:${x(i * step)}%">${i % every ? '' : `<span>${i * step}</span>`}</i>`);
  const decoyT = t && typeof t.decoy === 'number' ? t.decoy : null;
  const marks = t ? `${decoyT !== null
      ? `<i class="tl-target tl-decoy" style="left:${x(decoyT)}%"><span style="transform:translateX(-${x(decoyT)}%)">Liar’s time ${esc(E.fmtSecs(decoyT))}</span></i>`
      : `<i class="tl-range" style="left:${x(t.lo)}%;width:${x(t.hi) - x(t.lo)}%"><span>Liar’s range ${t.lo}–${t.hi} s</span></i>`}
      <i class="tl-target" style="left:${x(t.target)}%"><span style="transform:translateX(-${x(t.target)}%)">Target ${esc(E.fmtSecs(t.target))}</span></i>` : '';
  const timeline = `<div class="tl${t ? ' with-target' : ''}">
      <div class="tl-lanes" style="height:${height}px">${marks}${pins}</div>
      <div class="tl-axis">${ticks.join('')}<span class="tl-unit">seconds</span></div></div>`;
  const noStop = missing.length && !soFar ? `<p class="tl-missing">No stop: ${missing.map((p) => `<span class="pc${p.color}">${esc(p.name)}</span>`).join(', ')}</p>` : '';
  let list = '';
  if (t) {
    // Closest first; nobody who missed the stop is ranked
    const ranked = pinned.map((p) => ({ p, d: stops[p.id] - t.target })).sort((a, b) => Math.abs(a.d) - Math.abs(b.d));
    list = `<ol class="tl-rank">${ranked.map(({ p, d }, i) => {
      const liar = p.id === v.liar;
      const miss = Math.abs(d);
      return `<li class="pc${p.color}${liar ? ' liar' : ''}" data-pid="${esc(p.id)}">
        <span class="rk">${i + 1}</span><i class="pen-dot"></i>
        <span class="nm">${esc(p.name)}${p.id === S.myId ? ' (you)' : ''}${liar ? ` <em>liar · ${typeof t.decoy === 'number' ? `had ${esc(E.fmtSecs(t.decoy))}` : `knew ${t.lo}–${t.hi} s`}</em>` : ''}</span>
        <span class="tm">${esc(E.fmtSecs(stops[p.id]))}</span>
        <span class="off">${miss < 0.005 ? 'exact!' : `${miss.toFixed(2)} s ${d > 0 ? 'late' : 'early'}`}</span>
        <span class="vd v${VERDICTS.findIndex(([m]) => miss <= m)}">${verdict(miss)}</span></li>`;
    }).join('')}</ol>`;
  }
  $('time-results').innerHTML = `<p class="time-k">${t ? `The time was ${esc(E.fmtSecs(t.target))}` : soFar ? 'Stops so far' : 'Everyone’s stop. Who doesn’t fit?'}</p>
    ${timeline}${noStop}${list}`;
  highlight(litId);
}

function renderNumbers(v) {
  const answering = v.status === 'answer';
  $('time-play').hidden = true;
  $('number-play').hidden = !answering;
  $('time-results').hidden = !v.numbers;
  $('time-board').classList.toggle('results', Boolean(v.numbers));
  if (v.numbers) return renderNumberResults(v);
  if (!answering) return;

  const mine = me(v);
  const secret = S.secret;
  const canAnswer = mine.inGame && !mine.answered && secret?.game === v.game && Boolean(secret.question);
  $('number-peek').hidden = !mine.inGame;
  $('number-form').hidden = !canAnswer;
  $('number-send').disabled = !canAnswer;
  if (canAnswer) {
    $('number-input').min = secret.min;
    $('number-input').max = secret.max;
    $('number-range').textContent = `Enter ${secret.min}–${secret.max}${secret.unit ? ` ${secret.unit}` : ''}.`;
  }
  $('number-status').textContent = !mine.inGame ? 'The players are answering their questions.'
    : mine.answered ? 'Answer locked in. Waiting for the others…' : '';
  $('number-roster').innerHTML = v.players.filter((p) => p.inGame).map((p) => {
    const [state, label] = !active(p) ? ['off', 'Away'] : p.answered ? ['done', 'Done ✓'] : ['wait', 'Answering…'];
    return `<li class="pc${p.color} ${state}"><i class="pen-dot"></i><span class="nm">${esc(p.name)}${p.id === S.myId ? ' (you)' : ''}</span><span class="st">${label}</span></li>`;
  }).join('');
}

$('number-form').addEventListener('submit', (e) => {
  e.preventDefault();
  if (S.view?.status !== 'answer' || $('number-form').hidden) return;
  const value = E.cleanNumberAnswer($('number-input').valueAsNumber, S.secret);
  if (value !== null) {
    toHost({ t: 'answer', value });
    $('number-send').disabled = true;
  }
});

function renderNumberResults(v) {
  const { answers, question, unit } = v.numbers;
  const players = v.players.filter((p) => p.inGame);
  const pinned = players.filter((p) => Object.hasOwn(answers, p.id)).sort((a, b) => answers[a.id] - answers[b.id]);
  const missing = players.filter((p) => !Object.hasOwn(answers, p.id));
  let timeline = '';
  const first = pinned.length ? answers[pinned[0].id] : 0;
  const last = pinned.length ? answers[pinned.at(-1).id] : 0;
  // Answers far apart (2 and 500): a log line, so the small answers don't all pile up at the left
  if (pinned.length && first >= 0 && last >= 20 && last / Math.max(first, 1) >= 20) {
    const top = 10 ** Math.ceil(Math.log10(last + 1));
    const bottom = first < 1 ? 0 : 10 ** Math.floor(Math.log10(first));
    const span = Math.log10(top + 1) - Math.log10(bottom + 1);
    const x = (n) => Math.max(0, Math.min(100, (Math.log10(n + 1) - Math.log10(bottom + 1)) / span * 100));
    const marks = [bottom];
    for (let m = Math.max(1, bottom * 10); m <= top; m *= 10) marks.push(m);
    const { pins, height } = timelinePins(pinned, answers, x, String, v.liar, 132);
    const ticks = marks.map((m) => `<i class="tl-tick" style="left:${x(m)}%"><span>${m.toLocaleString('en')}</span></i>`).join('');
    timeline = `<div class="tl number-line">
        <div class="tl-lanes" style="height:${height}px">${pins}</div>
        <div class="tl-axis">${ticks}${unit ? `<span class="tl-unit">${esc(unit)}</span>` : ''}</div>
      </div>`;
  } else if (pinned.length) {
    const rough = Math.max(1e-9, (last - first) / 4 || 1);
    const base = 10 ** Math.floor(Math.log10(rough));
    const step = [1, 2, 5, 10].find((n) => n * base >= rough) * base;
    // Everyone said the same number: put it in the middle of the line, not on its left end
    const same = first === last;
    const lo = same ? Math.max(first >= 0 ? 0 : -Infinity, first - step) : Math.floor(first / step) * step;
    const intervals = same ? Math.round((first + step - lo) / step) : Math.max(1, Math.ceil((last - lo) / step));
    const x = (n) => Math.max(0, Math.min(100, (n - lo) / (intervals * step) * 100));
    const { pins, height } = timelinePins(pinned, answers, x, String, v.liar, 132);
    const ticks = Array.from({ length: intervals + 1 }, (_, i) =>
      `<i class="tl-tick" style="left:${i / intervals * 100}%"><span>${Number((lo + i * step).toPrecision(13))}</span></i>`).join('');
    timeline = `<div class="tl number-line">
        <div class="tl-lanes" style="height:${height}px">${pins}</div>
        <div class="tl-axis">${ticks}${unit ? `<span class="tl-unit">${esc(unit)}</span>` : ''}</div>
      </div>`;
  }
  const noAnswer = missing.length ? `<p class="tl-missing">No answer: ${missing.map((p) =>
    `<span class="pc${p.color}" data-pid="${esc(p.id)}">${esc(p.name)}</span>`).join(', ')}</p>` : '';
  $('time-results').innerHTML = `<p class="time-k">${esc(question)}</p>${timeline}${noAnswer}`;
  highlight(litId);
}

function renderDiscussionPanel(v) {
  const mine = me(v);
  const talking = v.status === 'discuss';
  const box = $('turn-status');
  box.className = `turn-status pc${mine.color}`;
  const turns = timeTurns(v.settings);
  const timer = v.players.find((p) => p.id === v.timer);
  $('turn-title').textContent = talking ? 'Talk it over'
    : turns ? (timer && timer.id === S.myId ? 'Your turn' : `${timer ? timer.name : 'Someone'} is timing`)
      : mine.inGame ? 'Stop your clock' : 'Everyone is timing';
  $('turn-sub').textContent = talking ? 'Who stopped like they didn’t know the time? Then vote.'
    : turns ? 'One at a time. Each stop goes up as soon as it’s made' : 'The times go up when everyone has stopped';
  if (numbersGame(v.settings)) {
    $('turn-title').textContent = talking ? 'Talk it over' : 'Answer in secret';
    $('turn-sub').textContent = talking ? 'Ask each other how you chose your numbers.' : 'Answers go up together.';
  }
  $('turn-done').hidden = true;
  $('order-list').innerHTML = '';
  const vn = $('vote-now');
  vn.hidden = !talking || !mine.inGame;
  vn.setAttribute('aria-pressed', String(Boolean(mine.voteNow)));
  vn.querySelector('b').textContent = mine.voteNow ? 'Waiting for the others' : 'Ready to vote';
  $('vote-now-count').textContent = `${v.voteNowHave} of ${v.voteNowNeed} needed`;
}

// Times come from the moment the browser registered the press (event.timeStamp),
// so a busy page can't add delay to anyone's stop.
function timePress(ts) {
  const v = S.view;
  if (!v || v.status !== 'time' || !me(v).inGame || me(v).stopped || S.myStop !== null) return;
  if (timeTurns(v.settings) && (v.timer !== S.myId || performance.now() < S.timeReadyAt)) return;
  if (S.timeStart === null) {
    S.timeStart = ts;
  } else {
    if (ts - S.timeStart < 120) return;   // ignore an accidental double tap
    S.myStop = Math.round((ts - S.timeStart) / 10) / 100;
    toHost({ t: 'stop', secs: S.myStop });
  }
  if (S.timeStart === ts) toHost({ t: 'start' });
  // The host handles its own message straight away and may already have moved on to the
  // discussion, so redraw from the latest view, never the one this press started with
  renderTime(S.view);
}
$('time-btn').addEventListener('pointerdown', (e) => { e.preventDefault(); timePress(e.timeStamp); });
$('time-btn').addEventListener('keydown', (e) => {
  if ((e.key !== 'Enter' && e.key !== ' ') || e.repeat) return;
  e.preventDefault();
  timePress(e.timeStamp);
});
['pointerover', 'focusin'].forEach((ev) => $('time-results').addEventListener(ev, (e) => {
  const li = e.target.closest('[data-pid]');
  if (li && S.view && ['vote', 'result'].includes(S.view.status)) highlight(li.dataset.pid);
}));
$('time-results').addEventListener('pointerleave', () => highlight(null));
// Label lanes depend on the board's width: redraw when it changes (phone turned, window resized)
let timeResize = 0;
window.addEventListener('resize', () => {
  clearTimeout(timeResize);
  timeResize = setTimeout(() => {
    if (!S.view || $('time-results').hidden) return;
    if (timeGame(S.view.settings)) renderTimeResults(S.view, { soFar: S.view.status === 'time' });
    if (S.view.numbers) renderNumberResults(S.view);
  }, 150);
});

/* ---------- Voting ---------- */
function renderVote(v) {
  const mine = me(v);
  const players = v.players.filter((p) => p.inGame);
  const voted = players.filter((p) => p.voted).length;
  $('vote-count').textContent = `${voted} of ${players.length} voted`;
  $('vote-title').textContent = mine.inGame ? 'Who is the liar?' : 'The others are voting';
  $('vote-list').innerHTML = players.map((p) => {
    const self = p.id === S.myId;
    const picked = S.myVote === p.id;
    return `<li><button type="button" class="suspect pc${p.color}${picked ? ' picked' : ''}" data-id="${esc(p.id)}" ${self || !mine.inGame ? 'aria-disabled="true"' : ''}>
      <span class="pen-dot"></span><span class="nm">${esc(p.name)}${self ? ' (you)' : ''}</span>
      <span class="tag">${p.voted ? 'Voted' : ''}</span></button></li>`;
  }).join('');
}

$('vote-list').addEventListener('click', (e) => {
  const b = e.target.closest('.suspect');
  const v = S.view;
  if (!b || !v || v.status !== 'vote' || b.getAttribute('aria-disabled') === 'true') return;
  S.myVote = b.dataset.id;
  toHost({ t: 'vote', target: b.dataset.id });
  renderVote(v);
});
// Pointing at a name lights up only their lines
['pointerover', 'focusin'].forEach((ev) => $('vote-list').addEventListener(ev, (e) => {
  const b = e.target.closest('.suspect');
  if (b) highlight(b.dataset.id);
}));
['pointerleave', 'focusout'].forEach((ev) => $('vote-list').addEventListener(ev, () => highlight(null)));

/* ---------- The liar's last guess ---------- */
function renderGuess(v) {
  const isLiar = v.liar === S.myId;
  const unknowing = !liarKnows(v.settings);
  const verb = wordsGame(v.settings) ? 'describing' : 'drawing';
  $('guess-title').textContent = isLiar
    ? (unknowing ? 'Surprise: you were the liar! Name the real word to steal the win' : 'Caught! Name the word to steal the win')
    : `${nameOf(v, v.liar)} was the liar!`;
  $('guess-sub').textContent = isLiar
    ? (unknowing && S.secret && S.secret.word ? `Your word was ${cap(S.secret.word)}. Pick the word everyone else was ${verb}.` : `Pick the word everyone was ${verb}.`) : `${nameOf(v, v.liar)} gets one chance to name the word and steal the win.`;
  $('guess-list').innerHTML = v.options.map((w) => `<button type="button" class="option" data-word="${esc(w)}" ${isLiar ? '' : 'disabled'}>${esc(cap(w))}</button>`).join('');
}

$('guess-list').addEventListener('click', (e) => {
  const b = e.target.closest('.option');
  if (!b || b.disabled) return;
  $('guess-list').querySelectorAll('.option').forEach((o) => { o.disabled = true; });
  b.classList.add('picked');
  toHost({ t: 'guess', word: b.dataset.word });
});

/* ---------- Result ---------- */
// Numbers: 👍 / 👎 on the real question (the server keeps one vote per person; tap again to take it back)
function myRating() {
  return S.rated && S.view && S.rated.game === S.view.game ? S.rated.vote : 0;
}
function paintRating() {
  const vote = myRating();
  document.querySelectorAll('#rate-q .rate-btn').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.vote) === vote)));
  $('rate-thanks').textContent = vote ? 'Thanks! It helps us pick better questions.' : '';
}
$('rate-q').addEventListener('click', (e) => {
  const b = e.target.closest('.rate-btn');
  if (!b || S.view?.status !== 'result') return;
  const value = Number(b.dataset.vote);
  toHost({ t: 'rate', vote: myRating() === value ? 0 : value });
});

function renderResult(v) {
  const liarName = nameOf(v, v.liar);
  const isLiar = v.liar === S.myId;
  const mine = me(v);
  const timed = timeGame(v.settings);
  const numbers = v.numbers;
  const head = {
    caught: ['Caught!', timed || numbers ? `${liarName} was the liar.` : `${liarName} was the liar and couldn’t name the word.`],
    stolen: ['Stolen!', `${liarName} was caught but named the word.`],
    escaped: ['The liar got away', v.accused ? `You voted out ${nameOf(v, v.accused)}. ${liarName} was the liar.` : `The vote was split. ${liarName} was the liar.`],
  }[v.result];
  const won = isLiar ? v.result !== 'caught' : v.result === 'caught';
  $('result-head').className = `result-head ${mine.inGame ? (won ? 'won' : 'lost') : ''}`;
  $('result-title').textContent = head[0];
  $('result-sub').textContent = head[1];
  $('result-word-label').textContent = numbers ? 'The real question' : timed ? 'The time' : 'The word';
  $('result-word').textContent = numbers ? numbers.question : timed ? (v.time ? E.fmtSecs(v.time.target) : '') : cap(v.word);
  $('result-reveal').classList.toggle('questions', Boolean(numbers));
  $('result-liar').innerHTML = `<span class="pen-dot pc${colorOf(v, v.liar)}"></span>${esc(liarName)}${isLiar ? ' (you)' : ''}`;
  const decoy = numbers ? numbers.decoy
    : timed ? (v.time && typeof v.time.decoy === 'number' ? E.fmtSecs(v.time.decoy) : '') : v.decoy ? cap(v.decoy) : '';
  $('result-decoy-box').hidden = !decoy;
  $('result-decoy-label').textContent = numbers ? 'The liar’s question' : timed ? 'The liar’s time' : 'The liar’s word';
  $('result-decoy').textContent = decoy;
  $('rate-q').hidden = !numbers || !mine.inGame;
  paintRating();
  const rows = v.players.filter((p) => p.inGame).map((p) => {
    const target = v.votes[p.id];
    const right = target && target === v.liar;
    const d = v.delta[p.id] || 0;
    return `<li class="pc${p.color}${p.id === v.liar ? ' is-liar' : ''}">
      <span class="pen-dot"></span><span class="nm">${esc(p.name)}${p.id === S.myId ? ' (you)' : ''}</span>
      <span class="voted">${target ? `voted ${esc(nameOf(v, target))}${right ? ' ✓' : ''}` : 'no vote'}</span>
      <span class="gain ${d ? 'plus' : ''}">${d ? `+${d}` : '0'}</span></li>`;
  }).join('');
  $('result-votes').innerHTML = rows;
  $('next-game').hidden = !S.isHost;
  $('to-lobby').hidden = !S.isHost;
  $('result-wait').hidden = S.isHost;
  $('crew-line').textContent = v.crewName ? v.crewStatus : '';
  // The server keeps a replay of Draw and Words games a moment after they end
  $('share-btn').hidden = !v.replayId;
  S.replayId = v.replayId || null;
}

$('share-btn').addEventListener('click', async () => {
  if (!S.replayId) return;
  const url = `${location.origin}${location.pathname}?replay=${S.replayId}`;
  try { await navigator.clipboard.writeText(url); toast('Replay link copied'); } catch { toast(url); }
});

$('replay-btn').addEventListener('click', async () => {
  $('replay-btn').disabled = true;
  highlight(null);
  await sheet.replay();
  $('replay-btn').disabled = false;
});
$('save-btn').addEventListener('click', async () => {
  try {
    const blob = await sheet.toPNG();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `the-liar-${(S.view && S.view.word ? S.view.word : 'drawing').replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  } catch {
    toast('Couldn’t save the picture in this browser.');
  }
});
$('result-votes').addEventListener('pointerover', (e) => {
  const li = e.target.closest('li');
  const v = S.view;
  if (!li || !v) return;
  const p = v.players.filter((x) => x.inGame)[[...li.parentNode.children].indexOf(li)];
  if (p) highlight(p.id);
});
$('result-votes').addEventListener('pointerleave', () => highlight(null));
$('next-game').addEventListener('click', () => { if (S.isHost) toHost({ t: 'begin' }); });
$('to-lobby').addEventListener('click', () => { if (S.isHost) hostBackToLobby(); });

function renderScores(v) {
  // During the turns each player's score is a column in the turn list, so the Scores box steps aside for the chat
  document.querySelector('#game .scores').hidden = v.status === 'draw' && v.order.length > 0;
  const list = [...v.players].sort((a, b) => b.score - a.score);
  $('score-list').innerHTML = list.map((p) => `<li class="pc${p.color}${active(p) ? '' : ' off'}">
    <span class="pen-dot"></span><span class="nm">${esc(p.name)}${p.id === S.myId ? ' (you)' : ''}</span><b>${p.score}</b></li>`).join('');
}

$('quit-btn').addEventListener('click', () => { closeRoom(); goHome(); });

/* =========================================================
   Lobby
   ========================================================= */
function segment(container, get, set) {
  const paint = () => container.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.value === get())));
  container.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    set(b.dataset.value);
    paint();
  });
  paint();
  return paint;
}

const paintPlay = segment($('set-play'), () => ROOM_PREFS.play, (v) => { ROOM_PREFS.play = v; roomSettingsChanged(); });
const paintMode = segment($('set-mode'), () => ROOM_PREFS.mode, (v) => { ROOM_PREFS.mode = v; roomSettingsChanged(); });
const paintTurns = segment($('set-turns'), () => ROOM_PREFS.timeTurns, (v) => { ROOM_PREFS.timeTurns = v; roomSettingsChanged(); });
const paintKnows = segment($('set-knows'), () => (ROOM_PREFS.liarKnows ? 'yes' : 'no'), (v) => { ROOM_PREFS.liarKnows = v !== 'no'; roomSettingsChanged(); });
$('set-word-seconds').addEventListener('change', (e) => { ROOM_PREFS.wordSeconds = Number(e.target.value); roomSettingsChanged(); });
$('set-seconds').addEventListener('change', (e) => { ROOM_PREFS.seconds = Number(e.target.value); roomSettingsChanged(); });
$('set-discuss').addEventListener('change', (e) => { ROOM_PREFS.discussSeconds = Number(e.target.value); roomSettingsChanged(); });
$('set-answer').addEventListener('change', (e) => { ROOM_PREFS.answerSeconds = Number(e.target.value); roomSettingsChanged(); });
$('set-no-repeats').addEventListener('change', (e) => { ROOM_PREFS.noRepeats = e.target.checked; roomSettingsChanged(); });
$('set-vote').addEventListener('change', (e) => { ROOM_PREFS.voteSeconds = Number(e.target.value); roomSettingsChanged(); });
const paintAllCats = segment($('set-cats-all'), () => (ROOM_PREFS.categories.length ? 'pick' : 'all'), (v) => {
  ROOM_PREFS.categories = v === 'all' ? [] : (ROOM_PREFS.categories.length ? ROOM_PREFS.categories : [...CATEGORY_NAMES]);
  roomSettingsChanged();
});
$('cat-picks').innerHTML = CATEGORY_NAMES.map((c) => `<button type="button" class="cat" data-cat="${esc(c)}">${esc(c)}</button>`).join('');
$('cat-picks').addEventListener('click', (e) => {
  const b = e.target.closest('.cat');
  if (!b) return;
  const set = new Set(ROOM_PREFS.categories.length ? ROOM_PREFS.categories : CATEGORY_NAMES);
  if (set.has(b.dataset.cat)) {
    if (set.size === 1) return toast('Keep at least one category');
    set.delete(b.dataset.cat);
  } else set.add(b.dataset.cat);
  ROOM_PREFS.categories = set.size === CATEGORY_NAMES.length ? [] : CATEGORY_NAMES.filter((c) => set.has(c));
  roomSettingsChanged();
});

function roomSettingsChanged() {
  saveRoomPrefs();
  paintRoomSettings();
  sendSettings();
}

function paintRoomSettings() {
  paintPlay();
  paintMode();
  paintTurns();
  paintKnows();
  paintAllCats();
  const words = ROOM_PREFS.play === 'words';
  const timed = ROOM_PREFS.play === 'time';
  const simultaneous = timed || numbersGame(ROOM_PREFS);
  $('mode-setting').hidden = words || simultaneous;
  $('word-seconds-field').hidden = !words;
  $('set-word-seconds').value = String(ROOM_PREFS.wordSeconds);
  $('discuss-field').hidden = !simultaneous;
  $('turns-setting').hidden = !timed;
  $('set-discuss').value = String(ROOM_PREFS.discussSeconds);
  $('answer-field').hidden = !numbersGame(ROOM_PREFS);
  $('set-answer').value = String(ROOM_PREFS.answerSeconds);
  $('no-repeats-field').hidden = !numbersGame(ROOM_PREFS);
  $('set-no-repeats').checked = ROOM_PREFS.noRepeats;
  $('set-vote').value = String(ROOM_PREFS.voteSeconds);
  $('cats-setting').hidden = simultaneous;
  $('seconds-field').hidden = words || simultaneous || ROOM_PREFS.mode !== 'free';
  $('set-seconds').value = String(ROOM_PREFS.seconds);
  const picking = ROOM_PREFS.categories.length > 0;
  $('cat-picks').hidden = !picking;
  const on = new Set(ROOM_PREFS.categories);
  $('cat-picks').querySelectorAll('.cat').forEach((b) => b.setAttribute('aria-pressed', String(on.has(b.dataset.cat))));
}

const voteSecs = (st) => st.voteSeconds || E.DEFAULT_VOTE_SECONDS;

function settingsLines(st) {
  if (numbersGame(st)) {
    return [
      '<li><b>Numbers: answer a private question</b></li>',
      `<li>${st.answerSeconds || E.DEFAULT_ANSWER_SECONDS} seconds to answer, ${st.discussSeconds} seconds to talk, ${voteSecs(st)} seconds to vote</li>`,
      `<li>The liar gets a different question${liarKnows(st) ? '' : ' and doesn’t know'}</li>`,
      st.noRepeats ? '<li>No repeat questions</li>' : '',
    ].join('');
  }
  if (timeGame(st)) {
    return [
      '<li><b>Time: stop a hidden clock at your secret time</b></li>',
      `<li>${timeTurns(st) ? 'Turn by turn, in a random order' : 'Everyone at once'}</li>`,
      `<li>${st.discussSeconds} seconds to talk, then ${voteSecs(st)} seconds to vote</li>`,
      liarKnows(st) ? '' : '<li>The liar doesn’t know: they get a different time</li>',
    ].join('');
  }
  const cats = st.categories.length ? `${plural(st.categories.length, 'category')}: ${st.categories.join(', ')}` : 'All categories';
  return [
    `<li><b>${wordsGame(st) ? `Words: say a word each turn, ${st.wordSeconds} seconds` : st.mode === 'stroke' ? 'Draw: one line per turn' : `Draw: free draw, ${st.seconds} seconds a turn`}</b></li>`,
    `<li>${esc(cats)}</li>`,
    `<li>${E.ROUNDS} rounds, then ${voteSecs(st)} seconds to vote</li>`,
    liarKnows(st) ? '' : '<li>The liar doesn’t know: they get a close word</li>',
  ].join('');
}

function renderLobby(v) {
  $('lobby-code').textContent = v.code;
  const rows = v.players.map((p) => `
    <li class="pc${p.color}${active(p) ? '' : ' off'}"><span class="pen-dot"></span>${esc(p.name)}${p.id === S.myId ? ' (you)' : ''}
      <span class="tag">${p.isHost ? 'Host' : !active(p) ? 'Reconnecting' : ''}</span></li>`);
  const missing = Math.max(0, E.MIN_PLAYERS - v.players.length);
  for (let i = 0; i < Math.max(missing, v.players.length < E.MAX_PLAYERS ? 1 : 0); i++) rows.push('<li class="empty">Waiting for a friend to join…</li>');
  $('lobby-players').innerHTML = rows.join('');
  $('host-settings').hidden = !S.isHost;
  $('guest-settings').hidden = S.isHost;
  if (S.isHost) {
    paintRoomSettings();
    if (document.activeElement !== $('crew-input')) $('crew-input').value = v.crewName;
    $('crew-status').textContent = v.crewStatus;
    paintPublic(v);
    const ready = v.players.filter((p) => p.connected).length;
    $('start-btn').disabled = ready < E.MIN_PLAYERS;
    $('start-note').textContent = ready < E.MIN_PLAYERS ? `Needs ${E.MIN_PLAYERS} players to start (${E.MIN_PLAYERS - ready} more).` : '';
  } else {
    $('settings-summary').innerHTML = settingsLines(v.settings) + (v.crewName ? `<li>Crew: <b>${esc(v.crewName)}</b></li>` : '') + `<li>${publicLine(v)}</li>`;
  }
}

$('copy-link').addEventListener('click', async () => {
  const url = `${location.origin}${location.pathname}?room=${S.code}`;
  try { await navigator.clipboard.writeText(url); toast('Invite link copied'); } catch { toast(url); }
});
$('crew-save').addEventListener('click', () => hostSetCrew($('crew-input').value));
wirePublic(toHost);
$('crew-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') hostSetCrew($('crew-input').value); });
$('start-btn').addEventListener('click', () => { if (S.isHost) hostStartGame(); });
$('leave-lobby').addEventListener('click', () => { closeRoom(); goHome(); });

/* =========================================================
   Home
   ========================================================= */
function cleanName(n) {
  return String(n || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
}

function readName() {
  const name = cleanName($('name-input').value);
  if (!name) {
    homeError('Type your name first so your friends know who’s who.');
    $('name-input').focus();
    return null;
  }
  store.set('name', name);
  return name;
}

function setBusy(busy) {
  $('host-btn').disabled = busy;
  $('quick-btn').disabled = busy;
  $('join-btn').disabled = busy;
  $('join-btn').textContent = busy ? 'Connecting…' : 'Join room';
}

function goHome() {
  stopPen();
  stopClock();
  showScreen('home');
}

$('host-btn').addEventListener('click', () => {
  const name = readName();
  if (!name) return;
  homeError('');
  S.myName = name;
  setBusy(true);
  S.creating = true;
  link.host(false);
});

function join() {
  const name = readName();
  if (!name) return;
  const code = $('code-input').value.trim().toUpperCase();
  if (!/^[A-Z]{4}$/.test(code)) {
    homeError('Room codes are 4 letters.');
    $('code-input').focus();
    return;
  }
  homeError('');
  S.myName = name;
  setBusy(true);
  link.join(code);
}
$('join-btn').addEventListener('click', join);

// Quick Play: a public room that's waiting for players, or a new public one
$('quick-btn').addEventListener('click', async () => {
  const name = readName();
  if (!name) return;
  homeError('');
  S.myName = name;
  setBusy(true);
  try {
    const code = await quickPlay('the-liar');
    if (code) link.join(code);
    else { S.creating = true; link.host(true); }
  } catch (err) {
    setBusy(false);
    homeError(err.message);
  }
});
$('code-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') join(); });

/* =========================================================
   Account and settings
   ========================================================= */
function renderAccount(u) {
  $('home-account-label').textContent = u ? u.name.split(' ')[0] : 'Sign in';
  $('home-avatar').hidden = !(u && u.photo);
  if (u && u.photo) $('home-avatar').src = u.photo;
  if (openSheet === $('settings')) renderSettings();
}

async function signIn() {
  try { await cloud.signIn(); } catch (err) { toast(cloud.errorText(err)); }
}
$('home-account').addEventListener('click', () => (cloud.getUser() ? open('settings') : signIn()));
cloud.mountDeleteData($('delete-data'), { onDone: renderSettings });

async function renderSettings() {
  const u = cloud.getUser();
  $('account-box').innerHTML = u
    ? `${u.photo ? `<img class="avatar" src="${esc(u.photo)}" alt="">` : ''}<span class="who"><b>${esc(u.name)}</b><span>${esc(u.email)}</span></span><button class="btn ghost" id="sign-out" type="button">Sign out</button>`
    : '<span class="who"><b>Playing as a guest</b><span>Your stats are kept in this browser. Sign in to keep them on any device.</span></span><button class="btn primary" id="sign-in" type="button">Sign in with Google</button>';
  $('sign-in')?.addEventListener('click', signIn);
  $('sign-out')?.addEventListener('click', () => cloud.signOutUser());
  $('sound-toggle').checked = PREFS.sound !== false;
  $('analytics-row').hidden = !cloud.analyticsConfigured();
  $('analytics-toggle').checked = PREFS.analytics !== false;
  $('my-stats').innerHTML = '<p class="muted">Loading your stats…</p>';
  try {
    const st = await cloud.getMyStats();
    if ((cloud.getUser()?.uid || null) !== (u?.uid || null)) return;
    $('my-stats').innerHTML = `
      <div class="stat-grid">
        <div><b>${st.games}</b><span>Games</span></div>
        <div><b>${st.points}</b><span>Points</span></div>
        <div><b>${st.catches}</b><span>Liars caught</span></div>
        <div><b>${st.liarGames}</b><span>Times the liar</span></div>
        <div><b>${st.liarWins}</b><span>Got away</span></div>
        <div><b>${st.correctVotes}</b><span>Right votes</span></div>
      </div>`;
  } catch (err) {
    $('my-stats').innerHTML = `<p class="muted">${esc(cloud.errorText(err))}</p>`;
  }
}
$('sound-toggle').addEventListener('change', (e) => { PREFS.sound = e.target.checked; savePrefs(); if (PREFS.sound) chime(); });
$('analytics-toggle').addEventListener('change', (e) => {
  PREFS.analytics = e.target.checked;
  savePrefs();
  cloud.setAnalyticsEnabled(e.target.checked);
});

// Test hook: with ?debug in the address, automated tests can inspect the state.
if (new URLSearchParams(location.search).has('debug')) window.__theliar = { S, sheet, link };

/* =========================================================
   A shared replay (?replay=<id>): read-only, no room, works for guests.
   The server saved it at the end of the game: the drawing line by line (Draw) or the
   words board (Words), who was who, the votes and the outcome.
   ========================================================= */
const R = { sheet: null, data: null, run: 0 };
if (new URLSearchParams(location.search).has('debug')) window.__theliar.R = R;
const REDUCED_MOTION = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

function missingReplay(text) {
  if (text) $('rm-text').textContent = text;
  showScreen('replay-missing');
}

async function loadReplay(id) {
  showScreen('replay');
  $('rp-title').textContent = 'Loading replay…';
  let res;
  try {
    res = await fetch(`/api/the-liar/replay/${encodeURIComponent(id)}`);
  } catch {
    return missingReplay('Couldn’t load this replay. Check your connection and try the link again.');
  }
  if (res.status === 404) return missingReplay();
  if (!res.ok) return missingReplay('Couldn’t load this replay right now. Try again in a minute.');
  const { replay, createdAt } = await res.json();
  if (!replay || !Array.isArray(replay.players)) return missingReplay();
  R.data = replay;
  renderReplay(replay, createdAt);
}

function renderReplay(r, createdAt) {
  const players = r.players;
  const words = r.mode === 'words';
  const liar = players[r.liar];
  const liarName = liar ? liar.name : 'Someone';
  const accused = r.accused === null || r.accused === undefined ? null : players[r.accused];
  $('rp-when').textContent = new Date(createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  $('rp-category').textContent = r.category;
  const head = {
    caught: ['Caught!', `${liarName} was the liar and couldn’t name the word.`],
    stolen: ['Stolen!', `${liarName} was caught but named the word.`],
    escaped: ['The liar got away', accused ? `The group voted out ${accused.name}. ${liarName} was the liar.` : `The vote was split. ${liarName} was the liar.`],
  }[r.result] || ['Replay', ''];
  $('rp-head').className = 'result-head';
  $('rp-title').textContent = head[0];
  $('rp-sub').textContent = head[1];
  $('rp-word').textContent = cap(String(r.word));
  $('rp-decoy-box').hidden = !r.decoy;
  $('rp-decoy').textContent = r.decoy ? cap(String(r.decoy)) : '';
  $('rp-liar').innerHTML = `<span class="pen-dot pc${liar ? liar.color : 0}"></span>${esc(liarName)}`;
  $('rp-votes').innerHTML = players.map((p, i) => {
    const target = p.vote === null || p.vote === undefined ? null : players[p.vote];
    const right = target && p.vote === r.liar;
    return `<li class="pc${p.color}${i === r.liar ? ' is-liar' : ''}" data-i="${i}">
      <span class="pen-dot"></span><span class="nm">${esc(p.name)}</span>
      <span class="voted">${target ? `voted ${esc(target.name)}${right ? ' ✓' : ''}` : 'no vote'}</span>
      <span class="gain ${p.points ? 'plus' : ''}">${p.points ? `+${p.points}` : '0'}</span></li>`;
  }).join('');
  $('rp-tip').textContent = words ? 'Point at a name to see only their words.' : 'Point at a name to see only their lines.';
  $('rp-sheet').hidden = words;
  $('rp-clues').hidden = !words;
  if (words) {
    const cells = ['<span></span>', ...Array.from({ length: r.rounds }, (_, i) => `<span class="rh">Round ${i + 1}</span>`)];
    players.forEach((p, i) => {
      cells.push(`<span class="who pc${p.color}" data-pid="${i}"><i class="pen-dot"></i><span>${esc(p.name)}</span></span>`);
      for (let round = 0; round < r.rounds; round++) {
        const c = r.clues.find((x) => x.p === i && x.round === round);
        const kind = c ? (c.passed ? 'passed' : 'said') : '';
        cells.push(`<span class="cell pc${p.color} ${kind}" data-pid="${i}" data-order="${round * players.length + i}">${c ? (c.passed ? 'passed' : esc(c.text)) : ''}</span>`);
      }
    });
    $('rp-clues').innerHTML = `<div class="clue-grid">${cells.join('')}</div>`;
  } else {
    R.sheet ||= createSheet($('rp-sheet'));
    R.sheet.load(r.strokes.map((s, n) => ({ sid: `r${n}`, pid: String(s.p), color: players[s.p] ? players[s.p].color : 0, pts: s.pts })));
  }
  watchAgain(!REDUCED_MOTION);
}

// Draw: the lines are drawn again in order. Words: the words appear in turn order.
async function watchAgain(animate) {
  const run = ++R.run;
  $('rp-again').disabled = true;
  highlightReplay(null);
  if (R.data.mode === 'words') {
    const cells = [...$('rp-clues').querySelectorAll('.cell[data-order]')].sort((a, b) => a.dataset.order - b.dataset.order);
    if (animate) cells.forEach((c) => { c.style.visibility = 'hidden'; });
    for (const c of cells) {
      if (run !== R.run) return;
      if (animate && c.textContent) await new Promise((ok) => setTimeout(ok, 650));
      c.style.visibility = '';
    }
  } else if (animate) {
    await R.sheet.replay();
  }
  if (run === R.run) $('rp-again').disabled = false;
}
$('rp-again').addEventListener('click', () => watchAgain(true));

function highlightReplay(i) {
  if (R.sheet) R.sheet.highlight(i === null ? null : String(i));
  $('rp-clues').querySelectorAll('[data-pid]').forEach((el) => el.classList.toggle('dim', i !== null && el.dataset.pid !== String(i)));
  $('rp-votes').querySelectorAll('li').forEach((li) => li.classList.toggle('dim', i !== null && li.dataset.i !== String(i)));
}
$('rp-votes').addEventListener('pointerover', (e) => {
  const li = e.target.closest('li');
  if (li) highlightReplay(Number(li.dataset.i));
});
$('rp-votes').addEventListener('pointerleave', () => highlightReplay(null));

/* =========================================================
   Start
   ========================================================= */
(function init() {
  $('logo-row').innerHTML = [...'THE'].map((c) => `<span class="tile small">${c}</span>`).join('')
    + '<span class="gap"></span>'
    + [...'LIAR'].map((c) => `<span class="tile${c === 'I' ? ' odd' : ''}">${c}</span>`).join('');
  const saved = store.get('name', '');
  if (saved) $('name-input').value = saved;
  const replay = new URLSearchParams(location.search).get('replay');
  if (replay !== null) {
    if (/^[A-Za-z0-9]{12}$/.test(replay)) loadReplay(replay);
    else missingReplay();
    return;
  }
  const room = new URLSearchParams(location.search).get('room');
  if (room && /^[A-Za-z]{4}$/.test(room)) {
    $('code-input').value = room.toUpperCase();
    markInvite(room.toUpperCase());
    ($('name-input').value ? $('join-btn') : $('name-input')).focus();
  }
  showScreen('home');
  cloud.onUser((u) => {
    renderAccount(u);
  });
  cloud.initAnalytics(PREFS.analytics !== false);
  cloud.restore();
})();
