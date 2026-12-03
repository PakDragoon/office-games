import * as cloud from './cloud.js';
import { createRoomLink, quickPlay } from '../../shared/net.js';
import { markInvite } from '../../shared/invite.js';
import { ITEMS, moveItem, SORT_MS, swapItems } from './engine.js';

const GAME = 'pecking-order';
const COLORS = ['#e2559a', '#3f7ef0', '#3e9b5e', '#ee6a2f', '#8b5cf6', '#0e9f9a', '#d39b22', '#d63c58', '#5d6285', '#a0522d', '#2f7d8c', '#b0458f'];
const DECK_NAMES = { mix: 'Everything', pk: 'Pakistan', world: 'World' };
const STEP_MS = 650;
const $ = (id) => document.getElementById(id);
const show = (id, visible) => { $(id).hidden = !visible; };
const write = (id, value) => { if ($(id).textContent !== value) $(id).textContent = value; };
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const reflow = (el) => void el.offsetHeight;

let playerName = '';
let selfId = '';
let state = null;
let busy = false;
let toastTimer;

// The round on screen
let roundKey = '';
let order = [];             // my order, item ids top to bottom (mine to change while sorting)
let picked = null;          // tap-to-swap: the first card tapped
let drag = null;
let lockPending = false;
let endsAt = 0;
let nextAt = 0;
const cardEls = new Map();  // item id -> card element
let revealKey = '';         // the round whose reveal has started
let revealDone = false;
let revealTimers = [];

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
    if (msg.t === 'state') onState(msg);
    if (msg.t === 'toast') toast(msg.text);
    if (msg.t === 'reject') goHome(msg.reason);
  },
  reconnecting: () => toast('Connection lost. Reconnecting…'),
  failed: goHome,
  gone: (reason) => goHome(reason || 'The room has closed.'),
});
const send = (t, fields = {}) => link.send({ t, round: state?.round, ...fields });

function onState(msg) {
  const key = msg.game + ':' + msg.round;
  const fresh = key !== roundKey;
  // A new screen (lobby, a new round, the final) starts at the top; the reveal keeps the board where it is
  if (msg.status !== state?.status && msg.status !== 'reveal') window.scrollTo({ top: 0 });
  state = msg;
  lockPending = false;
  if (fresh) {
    roundKey = key;
    order = msg.order.length ? [...msg.order] : [...Array(msg.items.length).keys()];
    picked = null;
    cancelDrag();
    buildCards();
  }
  endsAt = performance.now() + msg.endsIn;
  nextAt = performance.now() + msg.nextIn;
  setBusy(false);
  render();
}

function setBusy(pending) {
  busy = pending;
  for (const id of ['host-btn', 'join-btn', 'quick-btn']) $(id).disabled = pending;
}

function goHome(error = '') {
  link.close();
  state = null;
  selfId = '';
  roundKey = '';
  revealKey = '';
  clearReveal();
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
  try { localStorage.setItem(GAME + '.name', playerName); } catch { /* storage may be off */ }
  write('home-error', '');
  return true;
}

/* ---------- Home and lobby controls ---------- */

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
for (const button of document.querySelectorAll('[data-rounds]')) {
  button.onclick = () => send('settings', { rounds: Number(button.dataset.rounds) });
}
for (const button of document.querySelectorAll('[data-deck]')) {
  button.onclick = () => send('settings', { deck: button.dataset.deck });
}
$('public-toggle').onchange = (event) => send('public', { on: event.target.checked });
$('crew-form').onsubmit = (event) => {
  event.preventDefault();
  send('crew', { name: $('crew-name').value });
};
$('start').onclick = $('again').onclick = () => send('begin');
$('back').onclick = () => send('lobby');
$('next').onclick = () => send('next');
$('lock').onclick = () => {
  if (!canSort()) return;
  link.send({ t: 'lock', round: state.round, order });
  lockPending = true;
  picked = null;
  renderPlay();
};
$('unlock').onclick = () => send('unlock');

/* ---------- The cards ---------- */

const cardsEl = $('cards');
const me = () => state?.players.find((p) => p.id === selfId);
const sorting = () => state?.status === 'sort';
const isLocked = () => lockPending || Boolean(state?.locked);
const canSort = () => sorting() && me()?.inGame && !isLocked() && endsAt > performance.now();

function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function buildCards() {
  clearReveal();
  revealDone = false;
  cardEls.clear();
  cardsEl.replaceChildren();
  if (!state) return;
  for (const item of state.items) {
    const card = make('li', 'po-card');
    card.dataset.id = String(item.id);
    card.tabIndex = 0;
    card.setAttribute('role', 'button');
    const grip = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    grip.setAttribute('class', 'grip');
    grip.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', '#grip');
    grip.append(use);
    card.append(make('span', 'slot'), make('span', 'name', item.name), make('span', 'value'), grip);
    cardEls.set(item.id, card);
  }
  layout();
}

const nameOf = (id) => state.items.find((item) => item.id === id)?.name || '';

/** Put the cards in `order` and number them. */
function layout(numbers = order) {
  order.forEach((id, i) => {
    const card = cardEls.get(id);
    if (!card) return;
    if (cardsEl.children[i] !== card) cardsEl.insertBefore(card, cardsEl.children[i] || null);
  });
  numberCards(numbers);
}

function numberCards(numbers) {
  numbers.forEach((id, i) => {
    const card = cardEls.get(id);
    if (!card) return;
    card.querySelector('.slot').textContent = String(i + 1);
    card.setAttribute('aria-label', `${nameOf(id)}, position ${i + 1} of ${numbers.length}`);
  });
}

/** Animate cards from where they were to where `mutate` puts them. */
function flip(mutate) {
  const before = new Map([...cardEls].map(([id, el]) => [id, el.getBoundingClientRect().top]));
  mutate();
  if (reduced()) return;
  const moved = [];
  for (const [id, el] of cardEls) {
    const dy = before.get(id) - el.getBoundingClientRect().top;
    if (Math.abs(dy) < 1) continue;
    el.style.transition = 'none';
    el.style.transform = `translateY(${dy}px)`;
    moved.push(el);
  }
  if (!moved.length) return;
  reflow(cardsEl);
  for (const el of moved) {
    el.style.transition = '';
    el.style.transform = '';
  }
}

function changed(text) {
  if (text) write('announce', text);
  link.sendLatest('order', { t: 'order', round: state.round, order: [...order] }, 300);
}

function paintPicked() {
  for (const [id, el] of cardEls) {
    el.classList.toggle('picked', id === picked);
    el.setAttribute('aria-pressed', String(id === picked));
  }
  write('sort-hint', picked === null
    ? 'Drag the cards, or tap two to swap them.'
    : `Now tap the card to swap with ${nameOf(picked)}.`);
}

function tap(id) {
  if (!canSort()) return;
  if (picked === null) {
    picked = id;
    write('announce', `${nameOf(id)} picked. Choose another card to swap with.`);
  } else if (picked === id) {
    picked = null;
  } else {
    const a = order.indexOf(picked);
    const b = order.indexOf(id);
    flip(() => {
      order = swapItems(order, a, b);
      layout();
    });
    for (const el of [cardEls.get(picked), cardEls.get(id)]) pop(el);
    changed(`Swapped ${nameOf(picked)} and ${nameOf(id)}.`);
    picked = null;
  }
  paintPicked();
}

function pop(el) {
  if (!el || reduced()) return;
  el.classList.remove('pop');
  reflow(el);
  el.classList.add('pop');
}

/* Dragging: the card follows the pointer, the others slide to make room. */

function slotSize() {
  const cards = [...cardsEl.children];
  if (cards.length < 2) return 64;
  return cards[1].getBoundingClientRect().top - cards[0].getBoundingClientRect().top;
}

cardsEl.addEventListener('pointerdown', (event) => {
  const card = event.target.closest('.po-card');
  if (!card || drag || (event.pointerType === 'mouse' && event.button !== 0)) return;
  if (!canSort()) return;
  event.preventDefault();   // no text selection, no scrolling, no long-press menu
  const id = Number(card.dataset.id);
  drag = { id, el: card, pointerId: event.pointerId, startY: event.clientY, from: order.indexOf(id), to: order.indexOf(id), active: false, slot: slotSize() };
  try { card.setPointerCapture(event.pointerId); } catch { /* the pointer already went away */ }
});

cardsEl.addEventListener('pointermove', (event) => {
  if (!drag || event.pointerId !== drag.pointerId) return;
  const dy = event.clientY - drag.startY;
  if (!drag.active) {
    if (Math.abs(dy) < 6) return;
    if (!canSort()) return cancelDrag();
    drag.active = true;
    picked = null;
    paintPicked();
    drag.el.classList.add('lifted');
    cardsEl.classList.add('is-dragging');
    navigator.vibrate?.(8);
  }
  event.preventDefault();
  const { from, slot, el } = drag;
  const last = order.length - 1;
  const y = Math.max(-from * slot - slot * 0.45, Math.min((last - from) * slot + slot * 0.45, dy));
  el.style.transform = `translateY(${y}px) scale(1.03)`;
  const to = Math.max(0, Math.min(last, Math.round(from + y / slot)));
  if (to === drag.to) return;
  drag.to = to;
  order.forEach((id, j) => {
    if (id === drag.id) return;
    let shift = 0;
    if (from < to && j > from && j <= to) shift = -slot;
    if (to < from && j >= to && j < from) shift = slot;
    cardEls.get(id).style.transform = shift ? `translateY(${shift}px)` : '';
  });
  numberCards(moveItem(order, from, to));
});

function endDrag(event, keep) {
  if (!drag || (event && event.pointerId !== drag.pointerId)) return;
  const d = drag;
  drag = null;
  if (!d.active) {
    if (keep) tap(d.id);
    return;
  }
  const to = keep ? d.to : d.from;
  const top = d.el.getBoundingClientRect().top;
  cardsEl.classList.remove('is-dragging');
  for (const el of cardEls.values()) {
    el.style.transition = 'none';
    el.style.transform = '';
  }
  if (to !== d.from) order = moveItem(order, d.from, to);
  layout();
  // The dropped card glides the last bit into its slot
  const offset = top - d.el.getBoundingClientRect().top;
  d.el.style.transform = `translateY(${offset}px) scale(1.03)`;
  reflow(cardsEl);
  for (const el of cardEls.values()) el.style.transition = '';
  d.el.classList.remove('lifted');
  d.el.style.transform = '';
  if (to !== d.from) changed(`${nameOf(d.id)} moved to position ${to + 1}.`);
}

function cancelDrag() {
  if (!drag) return;
  endDrag(null, false);
}

cardsEl.addEventListener('pointerup', (event) => endDrag(event, true));
cardsEl.addEventListener('pointercancel', (event) => endDrag(event, false));
cardsEl.addEventListener('lostpointercapture', (event) => endDrag(event, true));
cardsEl.addEventListener('contextmenu', (event) => event.preventDefault());

cardsEl.addEventListener('keydown', (event) => {
  const card = event.target.closest('.po-card');
  if (!card) return;
  const id = Number(card.dataset.id);
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    tap(id);
  } else if (event.key === 'Escape') {
    picked = null;
    paintPicked();
  } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
    event.preventDefault();
    if (!canSort()) return;
    const from = order.indexOf(id);
    const to = from + (event.key === 'ArrowUp' ? -1 : 1);
    if (to < 0 || to >= order.length) return;
    flip(() => {
      order = moveItem(order, from, to);
      layout();
    });
    card.focus();
    changed(`${nameOf(id)} moved to position ${to + 1}.`);
  }
});

/* ---------- The reveal ---------- */

function clearReveal() {
  for (const t of revealTimers) clearTimeout(t);
  revealTimers = [];
}

const later = (ms, fn) => revealTimers.push(setTimeout(fn, ms));

/** Count the number in a label up to its value ("1,945", "8,611 m"). */
function tickValue(el, label) {
  el.textContent = label;
  el.classList.add('in');
  const match = label.match(/\d[\d,]*(\.\d+)?/);
  if (!match || reduced()) return;
  const target = Number(match[0].replace(/,/g, ''));
  const decimals = match[1] ? match[1].length - 1 : 0;
  const from = /^\d{4}$/.test(match[0]) ? target - 60 : target * 0.4;
  const start = performance.now();
  const step = (now) => {
    const t = Math.min(1, (now - start) / 420);
    const v = from + (target - from) * (1 - (1 - t) ** 3);
    const text = decimals ? v.toFixed(decimals) : Math.round(v).toLocaleString('en-US', { useGrouping: match[0].includes(',') });
    el.textContent = label.replace(match[0], t < 1 ? text : match[0]);
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function countUp(el, to, prefix = '') {
  if (reduced() || to <= 0) {
    el.textContent = prefix + to;
    return;
  }
  const start = performance.now();
  const step = (now) => {
    const t = Math.min(1, (now - start) / 700);
    el.textContent = prefix + Math.round(to * (1 - (1 - t) ** 3));
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function startReveal() {
  revealKey = roundKey;
  revealDone = false;
  clearReveal();
  const mine = me()?.result;
  // Start from the order this player locked in (watchers: as dealt), then slide each card into place
  order = mine ? [...mine.order] : order;
  for (const el of cardEls.values()) el.classList.remove('picked', 'lifted', 'pop');
  layout();
  const markOf = new Map();
  const placedAt = new Map();
  if (mine) mine.order.forEach((id, i) => { markOf.set(id, mine.marks[i]); placedAt.set(id, i); });
  const settle = (k) => {
    const id = state.answer[k];
    const el = cardEls.get(id);
    flip(() => {
      order = moveItem(order, order.indexOf(id), k);
      layout();
    });
    const item = state.items.find((it) => it.id === id);
    tickValue(el.querySelector('.value'), item.value);
    el.classList.add('settled');
    const mark = markOf.get(id);
    if (mark) {
      el.classList.add(mark);
      const tag = make('span', 'you', mark === 'exact' ? '✓ spot on' : `you had #${placedAt.get(id) + 1}`);
      el.append(tag);
    }
    pop(el);
  };
  if (reduced()) {
    state.answer.forEach((_id, k) => settle(k));
    finishReveal();
    return;
  }
  state.answer.forEach((_id, k) => later(350 + k * STEP_MS, () => settle(k)));
  later(350 + state.answer.length * STEP_MS, finishReveal);
}

function finishReveal() {
  revealDone = true;
  render();
  const pts = $('round-score').querySelector('.pts');
  const mine = me()?.result;
  if (pts && mine) countUp(pts, mine.points, '+');
}

function renderRoundScore() {
  const box = $('round-score');
  const mine = me()?.result;
  const key = roundKey + (mine ? ':' + mine.points : ':watch') + (revealDone ? ':done' : '');
  if (box.dataset.key === key) return;
  box.dataset.key = key;
  if (!revealDone) {
    box.replaceChildren(make('p', 'what', 'And the right order is…'));
    return;
  }
  if (!mine) {
    box.replaceChildren(make('p', 'what', 'That’s the right order. You’ll play from the next round.'));
    return;
  }
  const exact = mine.marks.filter((m) => m === 'exact').length;
  const near = mine.marks.filter((m) => m === 'near').length;
  const pts = make('p', 'pts' + (mine.perfect ? ' perfect' : ''), '+0');
  const what = make('p', 'what', mine.perfect
    ? 'Perfect order! That includes the 3-point bonus.'
    : `${exact} in the right spot${near ? ` · ${near} one place off` : ''}`);
  const legend = make('p', 'legend');
  for (const [cls, text] of [['l-exact', 'Right spot +2'], ['l-near', 'One off +1'], ['l-miss', 'Further off 0']]) {
    const span = make('span');
    span.append(make('i', cls), text);
    legend.append(span);
  }
  box.replaceChildren(pts, what, legend);
}

/* ---------- Rendering ---------- */

function render() {
  if (!state) return;
  const mine = me();
  const host = mine?.isHost ?? false;
  show('home', false);
  show('room', true);
  $('room').dataset.phase = state.status;
  const inLobby = state.status === 'lobby';
  show('lobby-head', inLobby);
  show('leave-lobby', inLobby);
  show('players-title', !inLobby);
  write('room-code', state.code);
  write('bar-code', state.code);
  write('bar-phase', state.status === 'final' ? 'Final results' : `Round ${state.round} of ${state.rounds}`);
  show('lobby', inLobby);
  show('play', state.status === 'sort' || state.status === 'reveal');
  show('final', state.status === 'final');
  if (inLobby) renderLobby(host);
  if (state.status === 'sort' || state.status === 'reveal') renderPlay();
  if (state.status === 'final') renderFinal(host);
  renderPlayers();
  paintClock();
}

function renderLobby(host) {
  show('host-settings', host);
  show('wait-host', !host);
  for (const b of document.querySelectorAll('[data-rounds]')) b.setAttribute('aria-pressed', String(Number(b.dataset.rounds) === state.rounds));
  for (const b of document.querySelectorAll('[data-deck]')) b.setAttribute('aria-pressed', String(b.dataset.deck === state.deck));
  $('public-toggle').checked = state.public;
  if (document.activeElement !== $('crew-name')) $('crew-name').value = state.crew?.name || '';
  write('crew-status', state.crewStatus);
  write('settings-summary', host ? '' : `${state.rounds} rounds · ${DECK_NAMES[state.deck]} questions${state.public ? ' · Open to Quick Play' : ''}`);
}

function renderPlay() {
  const mine = me();
  const playing = Boolean(mine?.inGame);
  const reveal = state.status === 'reveal';
  write('prompt', state.prompt);
  write('prompt-sub', `${state.ends[0]} at the top, ${state.ends[1].toLowerCase()} at the bottom`);
  write('end-top', '↑ ' + state.ends[0]);
  write('end-bottom', '↓ ' + state.ends[1]);
  if (reveal && revealKey !== roundKey) startReveal();
  const locked = isLocked();
  cardsEl.classList.toggle('locked', !reveal && (locked || !playing));
  for (const el of cardEls.values()) el.classList.toggle('locked', reveal || locked || !playing);
  if (!reveal) {
    if (!drag) layout();
    paintPicked();
  }

  show('sort-controls', !reveal);
  show('reveal-controls', reveal);
  if (!reveal) {
    show('sort-hint', playing && !locked);
    show('lock', playing && !locked);
    show('locked-row', playing && locked);
    if (!playing) {
      show('sort-hint', true);
      write('sort-hint', 'You’re watching this round. You’ll play from the next one.');
    }
    const waiting = state.players.filter((p) => p.inGame && p.connected && !p.away && !p.locked && p.id !== selfId).length;
    write('locked-note', '');
    const note = $('locked-note');
    note.replaceChildren(make('span', 'tick', '✓'), ` Locked in${waiting ? ` · waiting for ${waiting} more` : ''}`);
    return;
  }
  renderRoundScore();
  write('note', revealDone ? state.note : '');
  const host = mine?.isHost;
  const lastRound = state.round >= state.rounds;
  show('next', Boolean(host && revealDone));
  write('next', lastRound ? 'See final results' : 'Next round');
}

function renderPlayers() {
  const list = $('players');
  const showResults = state.status === 'reveal' && revealDone;
  const ranked = state.status === 'final' || showResults
    ? [...state.players].filter((p) => p.inGame).sort((a, b) => b.score - a.score)
    : state.players;
  list.replaceChildren(...ranked.map((p) => {
    const li = make('li');
    li.style.setProperty('--c', COLORS[p.color % COLORS.length]);
    const who = make('span', 'who', p.name);
    if (p.id === selfId) who.append(make('small', '', ' (you)'));
    if (p.isHost) who.append(make('small', '', ' · host'));
    // Before the reveal finishes, keep this round's points out of the totals
    const hidden = state.status === 'reveal' && !revealDone && p.result ? p.result.points : 0;
    const score = make('span', 'score');
    if (showResults && p.result) score.append(make('span', 'gain', '+' + p.result.points));
    score.append(String(p.score - hidden));
    li.append(make('span', 'dot'), who, state.status === 'lobby' ? make('span') : score);
    let status = '';
    if (!p.connected) status = 'Offline';
    else if (p.away) status = 'Away';
    else if (state.status === 'sort') status = !p.inGame ? 'Watching' : p.locked ? '🔒 Locked in' : 'Sorting…';
    if (status) li.append(make('span', 'status' + (p.locked && state.status === 'sort' ? ' is-locked' : ''), status));
    if (showResults && p.result) {
      const marks = make('span', 'marks');
      marks.setAttribute('aria-label', `${p.result.marks.filter((m) => m === 'exact').length} of ${ITEMS} in the right spot`);
      for (const m of p.result.marks) marks.append(make('i', m));
      li.append(marks);
    }
    return li;
  }));
}

function renderFinal(host) {
  show('final-actions', host);
  show('final-wait', !host);
  const key = roundKey + ':final';
  if ($('final').dataset.key === key) return;
  $('final').dataset.key = key;
  const ranked = [...state.players].filter((p) => p.inGame).sort((a, b) => b.score - a.score);
  const place = (p) => 1 + ranked.filter((q) => q.score > p.score).length;
  $('podium').replaceChildren(...ranked.slice(0, 3).map((p, i) => {
    const li = make('li', 'p' + (i + 1));
    if (i === 0) {
      const hen = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      hen.setAttribute('class', 'mascot happy');
      hen.setAttribute('aria-hidden', 'true');
      const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
      use.setAttribute('href', '#hen');
      hen.append(use);
      li.append(hen);
    }
    const step = make('div', 'step');
    step.append(make('b', '', String(place(p))), make('span', '', `${p.score} pts`));
    li.append(make('span', 'who', p.name + (p.id === selfId ? ' (you)' : '')), step);
    return li;
  }));
  $('rest').replaceChildren(...ranked.slice(3).map((p) => {
    const li = make('li');
    li.append(make('span', '', `${place(p)}. ${p.name}`), make('span', '', `${p.score} pts`));
    return li;
  }));
  $('fun').replaceChildren(...state.stats.map((line) => {
    const li = make('li');
    const cut = line.indexOf(': ');
    if (cut > 0) li.append(make('b', '', line.slice(0, cut + 1)), line.slice(cut + 1));
    else li.textContent = line;
    return li;
  }));
}

function paintClock() {
  const clock = $('clock');
  const bar = $('timebar');
  if (!state || state.status !== 'sort') {
    write('clock', '');
    bar.style.setProperty('--left', '0');
    if (state?.status === 'reveal') {
      const secs = Math.max(0, Math.ceil((nextAt - performance.now()) / 1000));
      const last = state.round >= state.rounds;
      write('next-note', revealDone ? `${last ? 'Final results' : 'Next round'} in ${secs}s` : '');
    }
    return;
  }
  const left = Math.max(0, endsAt - performance.now());
  const secs = Math.ceil(left / 1000);
  write('clock', secs + 's');
  const hurry = secs <= 5;
  clock.classList.toggle('hurry', hurry);
  bar.parentElement.classList.toggle('hurry', hurry);
  bar.style.setProperty('--left', String(Math.min(1, left / SORT_MS)));
  if (left <= 0 && drag) cancelDrag();
}
setInterval(paintClock, 100);

/* ---------- Account and start-up ---------- */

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
} catch { /* storage may be off */ }
cloud.onUser(renderAccount);
cloud.restore();
const invite = new URLSearchParams(location.search).get('room')?.toUpperCase();
if (invite && /^[A-Z]{4}$/.test(invite)) {
  $('code-input').value = invite;
  markInvite(invite, { enterJoins: false });
}
if (new URLSearchParams(location.search).has('debug')) {
  window.__peckingorder = { get S() { return { state, order, picked, revealDone }; }, link };
}
