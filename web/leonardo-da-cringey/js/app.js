import * as cloud from './cloud.js';
import * as E from './engine.js';
import { createPad, paint } from './sheet.js';
import { createRoomLink, quickPlay } from '../../shared/net.js';
import { markInvite } from '../../shared/invite.js';
import { paintPublic, publicLine, wirePublic } from '../../shared/public.js';

const GAME = 'leonardo-da-cringey';
const $ = (id) => document.getElementById(id);
const show = (id, visible) => { $(id).hidden = !visible; };
const write = (id, value) => { const el = $(id); if (el.textContent !== value) el.textContent = value; };
function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

let playerName = '';
let selfId = '';
let state = null;
let endsAt = 0;
let busy = false;
/** The drawings of this round by their place in the pile. */
let pile = { game: 0, round: 0, items: [] };
let gallery = [];
/** The human judge's marks so far, by pile place. */
let marks = [];

let toastTimer;
function toast(text) {
  write('toast', text);
  show('toast', true);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => show('toast', false), 4500);
}

/* ---------- The secret code ---------- */

// /leonardo-da-cringey/#pass=<code> lifts the daily AI limit for games this browser hosts. After the # so it never
// reaches a server log; kept in this browser and taken out of the address bar, so it isn't shared by accident.
const PASS_KEY = GAME + '.pass';
let pass = '';
let passNew = false;
try { pass = localStorage.getItem(PASS_KEY) || ''; } catch { /* storage may be disabled */ }
function readPass() {
  const code = new URLSearchParams(location.hash.slice(1)).get('pass');
  if (code === null) return;
  history.replaceState(null, '', location.pathname + location.search);
  pass = code.trim();
  passNew = Boolean(pass);
  try { if (pass) localStorage.setItem(PASS_KEY, pass); else localStorage.removeItem(PASS_KEY); } catch { /* storage may be disabled */ }
  if (state && pass) send({ t: 'pass', code: pass });
  else toast(pass ? 'Code saved. Host a room to use it.' : 'Code removed.');
}
function forgetPass() {
  pass = '';
  try { localStorage.removeItem(PASS_KEY); } catch { /* storage may be disabled */ }
}

/* ---------- The room ---------- */

const link = createRoomLink(GAME, {
  hello: () => ({ name: playerName, photo: cloud.getUser()?.photo || '' }),
  message(msg) {
    if (msg.t === 'welcome') {
      selfId = msg.id;
      roomUid = cloud.getUser()?.uid || '';
      if (pass) send({ t: 'pass', code: pass });
    }
    if (msg.t === 'offer-signin') offerSignin = true;
    if (msg.t === 'signin' && !msg.ok) toast('Google didn’t confirm your sign-in. Try again.');
    if (msg.t === 'pass') {
      if (!msg.ok) forgetPass();
      if (passNew || !msg.ok) toast(msg.ok ? 'Code accepted: no daily limit when you host.' : 'That code doesn’t work.');
      passNew = false;
    }
    if (msg.t === 'pile') {
      pile = msg;
      if (state) render(false);
    }
    if (msg.t === 'gallery') {
      gallery = msg.items;
      renderGallery();
    }
    if (msg.t === 'sheet') resync(msg);
    if (msg.t === 'state') {
      const changed = ['status', 'round', 'game', 'shown'].some((k) => msg[k] !== state?.[k]);
      state = msg;
      endsAt = performance.now() + msg.endsIn;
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
/** A move in the round on screen; the server ignores it once the round has moved on. */
const act = (t, more = {}) => send({ t, game: state.game, round: state.round, ...more });

function setBusy(pending) {
  busy = pending;
  for (const id of ['host-btn', 'join-btn', 'quick-btn']) $(id).disabled = pending;
}

function goHome(error = '') {
  link.close();
  cancelAnimationFrame(rolling);
  state = null;
  selfId = '';
  sheetKey = '';
  pad.enable(false);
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
// The title plays again when it's hovered with a mouse or tapped
const logo = document.querySelector('.intro .ldc-logo');
logo.onpointerenter = (event) => { if (event.pointerType === 'mouse') logo.classList.toggle('again'); };
logo.onclick = (event) => { if (event.pointerType !== 'mouse') logo.classList.toggle('again'); };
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
addEventListener('hashchange', readPass);
readPass();
wirePublic(send);
$('crew-form').onsubmit = (event) => {
  event.preventDefault();
  send({ t: 'crew', name: $('crew-name').value });
};
for (const b of document.querySelectorAll('[data-judge]')) b.onclick = () => send({ t: 'settings', settings: { judge: b.dataset.judge } });
for (const b of document.querySelectorAll('[data-mood]')) b.onclick = () => send({ t: 'settings', settings: { mood: b.dataset.mood } });
for (const b of document.querySelectorAll('[data-time]')) b.onclick = () => send({ t: 'settings', settings: { seconds: Number(b.dataset.time) } });
$('start').onclick = $('again').onclick = () => send({ t: 'begin' });
$('back').onclick = () => send({ t: 'lobby' });

/* ---------- Accounts ---------- */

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
$('lobby-signin').onclick = async () => {
  try {
    if (cloud.getUser()) await tellRoom();
    else await cloud.signIn();   // onUser tells the room
  } catch (error) {
    toast(cloud.errorText(error));
  }
};
/** Signed in while in a room: tell it who this is, without leaving the seat (leaving would hand the host role on). */
async function tellRoom() {
  const token = await cloud.getIdToken();
  if (token && state) send({ t: 'signin', token });
}
/** Today's guest game is used up: signing in gives one more. */
let offerSignin = false;
let roomUid = '';   // the account this room already knows about
cloud.mountDeleteData($('delete-data'), { btnClass: 'btn' });
cloud.onUser((user) => {
  if (!user) { roomUid = ''; return; }
  if (!state || user.uid === roomUid) return;
  roomUid = user.uid;
  tellRoom();
});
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

/* ---------- The drawing pad ---------- */

const COLOR_NAMES = ['Ink', 'Red', 'Orange', 'Yellow', 'Green', 'Blue', 'Purple', 'Pink', 'Brown', 'Rubber'];
let color = 0;
let nib = 0;
let sheetKey = '';
const pad = createPad($('pad'), {
  tool: () => ({ c: color, w: nib }),
  room: () => (pad.strokes.length >= E.MAX_STROKES ? 0 : E.MAX_POINTS - E.points(pad.strokes)),
  onPiece: (s) => { if (state?.status === 'draw') act('stroke', { s }); },
  onChange: paintTools,
});

/** After a reconnect the server says what it has: send what it missed, or take its copy after a refresh. */
function resync(msg) {
  const key = `${msg.game}.${msg.round}`;
  if (key === sheetKey && pad.strokes.length > msg.strokes.length) {
    for (const s of pad.strokes.slice(msg.strokes.length)) send({ t: 'stroke', game: msg.game, round: msg.round, s });
  } else if (key !== sheetKey || !pad.live) {
    sheetKey = key;
    pad.load(msg.strokes);
  }
}

E.COLORS.forEach((c, i) => {
  const b = make('button', i === E.RUBBER ? 'ink rubber' : 'ink');
  b.type = 'button';
  b.title = COLOR_NAMES[i];
  b.setAttribute('aria-label', COLOR_NAMES[i]);
  b.style.setProperty('--ink-c', c);
  b.onclick = () => { color = i; paintTools(); };
  $('inks').append(b);
});
E.WIDTHS.forEach((w, i) => {
  const b = make('button', 'nib');
  b.type = 'button';
  b.setAttribute('aria-label', ['Thin pen', 'Medium pen', 'Thick pen'][i]);
  b.style.setProperty('--nib', `${6 + i * 7}px`);
  b.append(make('i'));
  b.onclick = () => { nib = i; paintTools(); };
  $('nibs').append(b);
});
function paintTools() {
  [...$('inks').children].forEach((b, i) => b.setAttribute('aria-pressed', i === color));
  [...$('nibs').children].forEach((b, i) => b.setAttribute('aria-pressed', i === nib));
  const done = Boolean(me()?.done);
  $('undo').disabled = $('clear').disabled = done || !pad.strokes.length;
}
function undo() {
  if (state?.status !== 'draw' || me()?.done || pad.live || !pad.strokes.length) return;
  pad.load(E.undo(pad.strokes));
  act('undo');
}
$('undo').onclick = undo;
$('clear').onclick = () => {
  if (state?.status !== 'draw' || me()?.done) return;
  pad.load([]);
  act('clear');
};
$('done').onclick = () => act('done', { on: !me().done });
$('stop').onclick = () => act('stop');
document.addEventListener('keydown', (event) => {
  if ((event.ctrlKey || event.metaKey) && !event.shiftKey && event.key.toLowerCase() === 'z' && state?.status === 'draw') {
    event.preventDefault();
    undo();
  }
});

function renderDraw(changed) {
  const mine = me();
  const drawing = Boolean(mine?.inGame) && state.judge !== selfId;
  const key = `${state.game}.${state.round}`;
  if (drawing && key !== sheetKey) {
    sheetKey = key;
    pad.load([]);
  }
  pad.enable(drawing && !mine.done);
  write('draw-word', state.word);
  write('done', mine?.done ? 'Keep drawing' : 'Done');
  show('stop', Boolean(mine?.isHost) && !state.settings.seconds);
  const artists = state.players.filter((p) => p.inGame && p.id !== state.judge);
  const left = artists.filter((p) => p.connected && !p.done).length;
  write('draw-note', mine?.done ? `Waiting for ${left} more.` : state.settings.seconds ? '' : 'No time limit. Press Done when you’re proud of it.');
  $('draw-players').replaceChildren(...artists.map((p) => chip(p, p.done ? '✓' : p.connected ? '✎' : 'offline')));
  paintTools();
  if (changed) $('draw').scrollIntoView?.({ block: 'start' });
}

/* ---------- Lobby ---------- */

const me = () => state?.players.find((p) => p.id === selfId);
const TIME_TEXT = { 60: '1 minute', 120: '2 minutes', 180: '3 minutes', 300: '5 minutes', 0: 'No time limit' };
function chip(p, note) {
  const li = make('li', p.connected ? '' : 'off');
  li.style.setProperty('--c', `var(--p${p.color % 8})`);
  li.append(make('span', 'dot'), make('span', '', p.name + (p.id === selfId ? ' (you)' : '')), make('small', 'muted', note));
  return li;
}

function renderLobby(host) {
  const { judge, mood, seconds } = state.settings;
  show('host-settings', host);
  show('guest-settings', !host);
  for (const b of document.querySelectorAll('[data-judge]')) b.setAttribute('aria-pressed', b.dataset.judge === judge);
  for (const b of document.querySelectorAll('[data-mood]')) b.setAttribute('aria-pressed', b.dataset.mood === mood);
  show('mood-pick', judge === 'ai');
  // Everyone sees what they're in for, not only the host
  const warning = judge !== 'ai' ? '' : mood === 'strict' ? 'He is rude and takes marks off for sloppy lines. Drawing more of the scene still pays. A 7 is rare.'
    : 'He will insult your drawing, your talent and your eyesight. It’s an AI joking, so don’t take it to heart.';
  for (const id of ['save-note', 'save-note-guest']) show(id, judge === 'ai');
  write('mood-note', warning);
  write('mood-note-guest', warning);
  for (const b of document.querySelectorAll('[data-time]')) b.setAttribute('aria-pressed', Number(b.dataset.time) === seconds);
  const here = state.players.filter((p) => p.connected).length;
  const need = judge === 'ai' ? E.MIN_PLAYERS : E.MIN_WITH_PEOPLE;
  $('start').disabled = here < need;
  show('lobby-signin', judge === 'ai' && offerSignin && !cloud.getUser());
  write('start-note', here < need ? `Waiting for ${need - here} more ${need - here === 1 ? 'player' : 'players'}.`
    : judge === 'human' ? `${here} rounds: everyone judges once.` : `${E.ROUNDS} rounds.`);
  write('mode-line', `${{ ai: mood === 'strict' ? 'Leonardo judges, strictly' : 'Leonardo judges, savagely', human: 'You take turns judging', vote: 'Everyone votes' }[judge]} · ${TIME_TEXT[seconds]}`);
  paintPublic(state);
  $('public-line').innerHTML = host ? '' : publicLine(state);
  if (document.activeElement !== $('crew-name')) $('crew-name').value = state.crew?.name || '';
  write('crew-status', state.crewStatus || '');
  write('room-code', state.code);
  $('lobby-players').replaceChildren(...state.players.map((p) => chip(p, p.isHost ? 'host' : '')));
}

/* ---------- Word, marks and votes ---------- */

$('word-form').onsubmit = (event) => {
  event.preventDefault();
  if ($('word-input').value.trim()) act('word', { text: $('word-input').value });
};
function renderWord() {
  $('word-choices').replaceChildren(...state.choices.map((w, i) => {
    const b = make('button', 'btn big', w);
    b.type = 'button';
    b.onclick = () => act('word', { pick: i });
    return b;
  }));
}

const drawing = (k) => (pile.game === state.game && pile.round === state.round ? pile.items[k] : null) || [];
function picture(strokes, label) {
  const canvas = make('canvas', 'sheet');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', label);
  paint(canvas, strokes);
  return canvas;
}

let pileKey = '';
function renderPile(changed) {
  const voting = state.status === 'vote';
  const mine = me();
  const judging = state.status === 'mark' && state.judge === selfId;
  if (changed && !voting) marks = Array(state.count).fill(null);
  write('pile-title', voting ? (state.fainted ? 'Leonardo fainted. You decide!' : 'Which one is best?')
    : judging ? 'Mark them, your honour' : `${nameOf(state.judge)} is judging`);
  write('pile-note', voting ? (mine?.inGame ? (state.vote >= 0 ? 'Voted. You can still change your mind.' : `Tap your favourite ${state.word}. Yours doesn’t count.`) : 'Watching')
    : judging ? `The word was “${state.word}”. Nobody’s name is on these.` : 'Keep a straight face.');
  const key = `${state.game}.${state.round}.${state.status}.${pile.round}.${pile.items.length}`;
  const list = $('pile-list');
  if (changed || key !== pileKey) {
    pileKey = key;
    list.replaceChildren(...Array.from({ length: state.count }, (_, k) => {
      const li = make('li');
      const art = picture(drawing(k), `Drawing ${k + 1}`);
      if (voting) {
        const b = make('button', 'ballot');
        b.type = 'button';
        b.append(art, make('span', '', ''));
        b.onclick = () => act('vote', { k });
        li.append(b);
      } else {
        li.append(art);
        if (judging) {
          const row = make('div', 'mark-row');
          row.setAttribute('role', 'group');
          row.setAttribute('aria-label', `Mark for drawing ${k + 1}`);
          for (let m = 0; m <= 10; m++) {
            const b = make('button', '', String(m));
            b.type = 'button';
            b.onclick = () => { marks[k] = m; renderPile(false); };
            row.append(b);
          }
          li.append(row);
        }
      }
      return li;
    }));
  }
  [...list.children].forEach((li, k) => {
    if (voting) {
      const b = li.firstChild;
      b.disabled = !mine?.inGame || k === state.mine;
      b.setAttribute('aria-pressed', k === state.vote);
      b.lastChild.textContent = k === state.mine ? 'Yours' : k === state.vote ? 'Your vote' : 'Vote';
    } else if (judging) [...li.lastChild.children].forEach((b, m) => b.setAttribute('aria-pressed', marks[k] === m));
  });
  show('marks-send', judging);
  $('marks-send').disabled = marks.some((m) => m === null);
}
$('marks-send').onclick = () => act('marks', { marks });

/* ---------- The reveal ---------- */

const nameOf = (id) => state.players.find((p) => p.id === id)?.name || 'The judge';
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let rolling = 0;
const DRAW_MS = 2800;

const faultText = (e) => (e.faults ? `Sloppiness ${e.faults}/10` : '');
function verdictText(e) {
  if (e.comment) return e.comment;
  if (state.settings.judge === 'human' && !state.fainted) return { Bellissimo: 'A masterpiece!', 'Not bad': 'I would hang it. In the hall.', Meh: 'It is certainly a drawing.', Cringe: 'I have seen enough.' }[E.stamp(e.mark)];
  return `${e.votes} ${e.votes === 1 ? 'vote' : 'votes'}`;
}
/** The drawing draws itself, then the stamp comes down with the verdict. */
function renderShow(changed) {
  const e = state.entries[state.shown - 1];
  write('show-count', `${state.word} · ${state.shown} of ${state.count}`);
  show('show-next', Boolean(me()?.isHost));
  write('show-next', state.shown < state.count ? 'Next drawing' : 'See the marks');
  const reveal = () => {
    $('show').dataset.done = '1';
    write('show-comment', verdictText(e));
    write('show-name', e.name);
    write('show-mark', `${E.showMark(e.mark)} / 10${e.faults ? ' · ' + faultText(e) : ''}`);
    write('stamp', E.stamp(e.mark));
    $('stamp').dataset.tone = E.stamp(e.mark);
    show('show-bribe', e.bribe);
  };
  show('show-face', state.settings.judge === 'ai' && !state.fainted);
  const strokes = drawing(e.k);
  $('show-art').setAttribute('aria-label', `A drawing of ${state.word}`);
  if (!changed) {
    if ($('show').dataset.done) { paint($('show-art'), strokes); reveal(); }
    return;
  }
  cancelAnimationFrame(rolling);
  delete $('show').dataset.done;
  write('show-comment', '…');
  write('show-name', '');
  write('show-mark', '');
  write('stamp', '');
  show('show-bribe', false);
  const start = performance.now();
  const step = () => {
    const part = calm.matches ? 1 : Math.min(1, (performance.now() - start) / DRAW_MS);
    // The pile can arrive a moment later than the state: look it up on every frame
    paint($('show-art'), state?.entries ? drawing(e.k) : strokes, part);
    if (part < 1) rolling = requestAnimationFrame(step);
    else reveal();
  };
  step();
}
$('show-next').onclick = () => act('next', { shown: state.shown });
$('board-next').onclick = () => act('next');
$('challenge').onclick = () => act('challenge');

function renderBoard() {
  const asking = state.entries.some((e) => e.second?.asking);
  const last = state.round >= state.rounds;
  const focused = document.activeElement?.closest?.('.fair')?.dataset.k;
  write('board-title', `Round ${state.round}: ${state.word}`);
  $('board-list').replaceChildren(...[...state.entries].sort((a, b) => b.mark - a.mark).map((e) => {
    const li = make('li', e.best ? 'best' : e.loser ? 'loser' : '');
    const text = make('div', 'board-text');
    const head = make('p', 'board-head');
    head.append(make('strong', '', e.name), make('b', 'mark', E.showMark(e.mark)));
    text.append(head);
    if (e.best || e.loser) text.append(make('span', 'award', e.best ? 'Masterpiece' : 'Mona Loser'));
    text.append(make('p', 'said', verdictText(e)));
    if (e.faults) text.append(make('p', 'muted small', faultText(e)));
    if (e.bribe) text.append(make('p', 'bribe', 'Tried to bribe the judge: −1'));
    if (e.second) {
      text.append(make('p', 'lisa', e.second.asking ? 'Mona Lisa is taking a look…'
        : `Mona Lisa (${E.showMark(e.second.mark)}${e.second.raised ? ', mark raised' : ', mark stays'}): ${e.second.comment}`));
    }
    if (state.fairChoices.includes(e.k)) {
      const pick = make('button', 'btn fair', state.fair === e.k ? '✓ Deserved to win' : 'Deserved to win');
      pick.type = 'button';
      pick.dataset.k = e.k;
      pick.setAttribute('aria-pressed', state.fair === e.k);
      pick.setAttribute('aria-label', `${e.name}’s drawing deserved to win`);
      pick.onclick = () => act('fair', { k: e.k });
      text.append(pick);
    }
    li.append(picture(drawing(e.k), `${e.name}’s drawing`), text);
    return li;
  }));
  if (focused) $('board-list').querySelector(`[data-k="${focused}"]`)?.focus();
  show('fair-ask', state.fairChoices.length > 0);
  write('fair-title', state.fair < 0 ? 'Which one deserved to win?' : 'Thanks! You can still change your pick.');
  show('challenge', Boolean(state.canChallenge));
  show('board-next', Boolean(me()?.isHost));
  $('board-next').disabled = asking;
  write('board-next', last ? 'Final result' : 'Next round');
  write('board-note', state.canChallenge ? 'One challenge per game. Mona Lisa’s mark can only help you.' : '');
  renderTotals('totals');
}

function renderTotals(id) {
  const crew = state.players.filter((p) => p.inGame).sort((a, b) => b.score - a.score);
  $(id).replaceChildren(...crew.map((p) => {
    const li = make('li');
    const name = make('span', '', p.name + (p.id === selfId ? ' (you)' : ''));
    if (id === 'standings') {
      const bits = [E.title(p.drawn ? p.score / p.drawn : 0)];
      if (p.bests) bits.push(`${p.bests} ${p.bests === 1 ? 'masterpiece' : 'masterpieces'}`);
      if (p.losers) bits.push(`Mona Loser ×${p.losers}`);
      name.append(make('small', 'muted', bits.join(' · ')));
    }
    li.append(name, make('b', '', E.showMark(p.score)));
    return li;
  }));
  return crew;
}

function renderResult(host) {
  const crew = renderTotals('standings');
  const winners = crew.filter((p) => p.score === crew[0]?.score);
  write('result-title', !crew.length || !crew[0].score ? 'Nobody wins. Art loses.'
    : winners.map((p) => p.name).join(' & ') + (winners.length > 1 ? ' tie!' : ' wins!'));
  show('result-actions', host);
  show('result-wait', !host);
  write('result-crew', state.crewStatus || '');
  renderGallery();
}
function renderGallery() {
  if (state?.status !== 'result') return;
  show('gallery-title', gallery.length > 0);
  $('gallery').replaceChildren(...gallery.map((g) => {
    const li = make('li', g.loser ? 'loser' : '');
    const label = make('p', 'plaque');
    label.append(make('strong', '', g.word), make('span', '', `${g.name} · ${E.showMark(g.mark)}/10${g.loser ? ' · Mona Loser' : ''}`));
    li.append(picture(g.strokes, `${g.word} by ${g.name}`), label);
    return li;
  }));
}

/* ---------- Drawing the page ---------- */

function clock() {
  if (!state) return;
  const left = Math.max(0, Math.ceil((endsAt - performance.now()) / 1000));
  write('clock', left >= 60 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : `${left}s`);
  $('clock').classList.toggle('low', state.status === 'draw' && left <= 10);
  // Time's up: lift the pen so the unfinished line still gets there
  if (state.status === 'draw' && endsAt <= performance.now()) pad.enable(false);
}
setInterval(clock, 150);

function render(changed) {
  const mine = me();
  const host = Boolean(mine?.isHost);
  const { status } = state;
  const drawingNow = status === 'draw' && mine?.inGame && state.judge !== selfId;
  const choosing = status === 'word' && state.judge === selfId;
  show('home', false);
  show('room', true);
  $('room').dataset.screen = status;
  const waiting = ['loading', 'judging'].includes(status) || (status === 'word' && !choosing) || (status === 'draw' && !drawingNow);
  for (const [id, on] of Object.entries({
    lobby: status === 'lobby', wait: waiting, word: choosing, draw: drawingNow, pile: status === 'mark' || status === 'vote',
    show: status === 'show', board: status === 'board', result: status === 'result',
  })) show(id, on);
  if (!drawingNow) pad.enable(false);
  if (status !== 'show') cancelAnimationFrame(rolling);
  show('clock', ['word', 'mark', 'vote', 'board'].includes(status) || (status === 'draw' && state.settings.seconds > 0));
  clock();
  write('bar-code', state.code);
  write('bar-phase', { lobby: 'Lobby', loading: 'Starting…', result: 'Results' }[status] || `Round ${state.round} of ${state.rounds}`);
  if (changed && status !== 'lobby') scrollTo({ top: 0 });
  if (waiting) {
    write('wait-title', { loading: 'Sharpening the pencils…', judging: 'Leonardo is looking…', word: `${nameOf(state.judge)} is picking a word` }[status]
      || (state.judge === selfId ? `They’re drawing “${state.word}”` : `They’re drawing “${state.word}”`));
    write('wait-note', { judging: 'He has put on his glasses. He has taken them off again.', draw: state.judge === selfId ? 'You mark them when the time is up.' : 'Watching. You can join the next game.' }[status] || '');
    return;
  }
  if (status === 'lobby') return renderLobby(host);
  if (choosing) return changed && ($('word-input').value = ''), renderWord();
  if (drawingNow) return renderDraw(changed);
  if (status === 'mark' || status === 'vote') return renderPile(changed);
  if (status === 'show') return renderShow(changed);
  if (status === 'board') return renderBoard();
  renderResult(host);
}
