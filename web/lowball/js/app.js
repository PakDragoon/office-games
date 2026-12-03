import * as cloud from './cloud.js';
import * as E from './engine.js';
import { createRoomLink, quickPlay } from '../../shared/net.js';
import { markInvite } from '../../shared/invite.js';
import { paintPublic, publicLine, wirePublic } from '../../shared/public.js';

const GAME = 'lowball';
const $ = (id) => document.getElementById(id);
const show = (id, visible) => { $(id).hidden = !visible; };
const write = (id, value) => { const el = $(id); if (el.textContent !== value) el.textContent = value; };
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

let playerName = '';
let selfId = '';
let state = null;
let pickUntil = 0;
let selected = 0;
let toastTimer;
let busy = false;
/** The reveal being shown: which round, which cards have flipped, and scores held back until the prize lands. */
let reveal = null;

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
      const newRound = msg.status === 'pick' && (msg.round !== state?.round || msg.game !== state?.game || state?.status !== 'pick');
      if (newRound) selected = 0;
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

if (new URLSearchParams(location.search).has('debug')) {
  window.__lowball = { get S() { return { state, selfId, selected, reveal }; }, link };
}

function setBusy(pending) {
  busy = pending;
  for (const id of ['host-btn', 'join-btn', 'quick-btn']) $(id).disabled = pending;
}

function goHome(error = '') {
  link.close();
  state = null;
  selfId = '';
  stopReveal();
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
const nameOf = (id) => (id === selfId ? 'You' : state.players.find((p) => p.id === id)?.name || 'Someone');
const listNames = (names) => (names.length <= 2 ? names.join(' and ') : names.slice(0, -1).join(', ') + ' and ' + names.at(-1));

/** A number card. */
function card(value, extra = '') {
  const el = make('span', 'nc ' + extra);
  el.dataset.v = value;
  el.append(make('b', '', String(value)));
  return el;
}

/* ---------- Hand ---------- */

const handButtons = new Map();
for (const v of E.HAND) {
  const b = make('button', 'nc hand-card');
  b.type = 'button';
  b.dataset.v = v;
  b.style.setProperty('--i', String(v - 8));
  b.append(make('b', '', String(v)));
  b.onclick = () => choose(v);
  handButtons.set(v, b);
}
$('hand').append(...handButtons.values());

function canPick() {
  const m = me();
  return state?.status === 'pick' && m?.inGame && !state.myPick && m.hand.length > 0;
}

function choose(v) {
  if (!canPick() || !me().hand.includes(v)) return;
  if (selected === v) return lockIn();   // tap the raised card again to play it
  selected = v;
  renderHand();
}

function lockIn() {
  if (!canPick() || !selected) return;
  send({ t: 'play', round: state.round, card: selected });
}
$('lock').onclick = lockIn;
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && selected && canPick()) { selected = 0; renderHand(); }
});

function renderHand() {
  const m = me();
  const playing = Boolean(m?.inGame) && (state.status === 'pick' || state.status === 'reveal');
  show('hand-area', playing);
  if (!playing) return;
  const hand = new Set(m.hand);
  const locked = state.status === 'pick' ? state.myPick : 0;
  // During the reveal my played card is still shown as "on the table", not spent yet
  const played = state.status === 'reveal' ? state.last?.plays.find((p) => p.id === selfId)?.card : 0;
  const open = canPick();
  for (const [v, b] of handButtons) {
    const has = hand.has(v) && v !== locked;
    b.disabled = !open || !has;
    b.classList.toggle('spent', !hand.has(v) && v !== played);
    b.classList.toggle('picked', v === selected && open);
    b.classList.toggle('locked', v === locked || v === played);
    b.setAttribute('aria-pressed', String(v === selected && open));
    b.setAttribute('aria-label', `${v}${!hand.has(v) && v !== played ? ', played' : ''}`);
  }
  $('hand').classList.toggle('waiting', !open);
  show('lock', open);
  $('lock').disabled = !selected;
  write('lock', selected ? `Lock in ${selected}` : 'Lock in');
  let note = '';
  if (state.status === 'pick') {
    if (locked) {
      const waiting = state.players.filter((p) => p.inGame && p.connected && !p.locked).map((p) => p.name);
      note = `You played ${locked}` + (waiting.length ? ` · waiting for ${listNames(waiting)}` : '');
    } else {
      note = selected ? `Tap ${selected} again or lock it in` : 'Pick a card';
    }
  } else if (played) {
    note = `You played ${played}`;
  } else {
    note = 'You sat this one out';
  }
  write('hand-note', note);
}

/* ---------- Prize and table ---------- */

function renderPrize(prize, carry, pot) {
  const kind = E.potKind(pot);
  const el = $('prize');
  el.className = 'prize ' + (prize > 0 ? 'pos' : 'neg');
  write('prize-label', prize > 0 ? 'Prize' : 'Penalty');
  write('prize-value', E.signed(prize));
  show('carry', carry !== 0);
  show('pot', carry !== 0);
  write('carry-value', E.signed(carry));
  write('pot-value', E.signed(pot));
  write('pot-label', 'Pot');
  $('pot').className = 'pot ' + kind;
  write('hint', E.hint(pot));
}

function renderTablePick() {
  const table = $('table');
  const key = 'pick:' + state.game + ':' + state.round;
  if (table.dataset.key !== key) {
    table.dataset.key = key;
    table.replaceChildren();
  }
  const seats = state.players.filter((p) => p.inGame);
  const slots = seats.map((p) => {
    let slot = table.querySelector(`[data-id="${CSS.escape(p.id)}"]`);
    if (!slot) {
      slot = make('div', 'slot');
      slot.dataset.id = p.id;
      slot.append(make('span', 'face'), make('small', 'who'));
    }
    const mine = p.id === selfId;
    const face = slot.querySelector('.face');
    const wanted = p.locked ? (mine ? 'mine' : 'back') : 'empty';
    if (face.dataset.kind !== wanted || (mine && face.dataset.v !== String(state.myPick))) {
      face.dataset.kind = wanted;
      face.dataset.v = mine ? String(state.myPick) : '';
      face.className = 'face ' + (wanted === 'empty' ? 'empty' : wanted === 'back' ? 'nc back drop' : 'nc mine drop');
      face.replaceChildren(wanted === 'mine' ? make('b', '', String(state.myPick)) : '');
    }
    slot.classList.toggle('gone', !p.connected);
    slot.querySelector('.who').textContent = mine ? 'You' : p.name;
    return slot;
  });
  table.replaceChildren(...slots);
  table.style.setProperty('--n', String(slots.length));
}

function stopReveal() {
  if (!reveal) return;
  for (const t of reveal.timers) clearTimeout(t);
  for (const el of reveal.flyers) el.remove();
  reveal = null;
}

/** Start (once per round) the reveal: cards flip lowest first, matches clash, the winner lights up, the prize flies. */
function startReveal() {
  const last = state.last;
  const key = state.game + ':' + last.round;
  if (reveal?.key === key) return;
  stopReveal();
  const n = last.plays.length;
  const instant = reduced.matches;
  reveal = { key, flipped: new Set(), timers: [], flyers: [], hold: last.taker ? { id: last.taker, by: last.pot } : null, done: false };
  const table = $('table');
  table.dataset.key = 'reveal:' + key;
  table.style.setProperty('--n', String(n));
  table.replaceChildren(...last.plays.map((p) => {
    const slot = make('div', 'slot');
    slot.dataset.id = p.id;
    const face = make('span', 'flip');
    face.append(make('span', 'nc back'), card(p.card, 'front'));
    slot.append(face, make('small', 'who', p.id === selfId ? 'You' : nameOf(p.id) + (p.auto ? ' ⏱' : '')));
    if (p.auto) slot.title = 'Time ran out: a random card was played';
    return slot;
  }));
  write('banner', '');
  $('banner').className = 'banner';
  const slots = [...table.children];
  const at = (ms, fn) => reveal.timers.push(setTimeout(fn, instant ? 0 : ms));
  const step = Math.min(220, 1200 / Math.max(1, n));
  slots.forEach((slot, i) => at(150 + i * step, () => {
    slot.classList.add('up');
    reveal.flipped.add(last.plays[i].id);
    renderPlayers();
  }));
  const tClash = 150 + n * step + 200;
  at(tClash, () => {
    slots.forEach((slot, i) => {
      if (!last.cancelled.includes(last.plays[i].card)) return;
      slot.classList.add('clash');
      // Matching cards sit side by side: nudge each toward its twin
      const prev = last.plays[i - 1]?.card === last.plays[i].card;
      const next = last.plays[i + 1]?.card === last.plays[i].card;
      slot.style.setProperty('--bump', next && !prev ? '6px' : prev && !next ? '-6px' : '0px');
    });
  });
  const tWin = tClash + (last.cancelled.length ? 420 : 120);
  at(tWin, () => {
    const i = last.plays.findIndex((p) => p.id === last.taker);
    if (i >= 0) slots[i].classList.add(last.outcome === 'won' ? 'win' : 'stuck');
    paintBanner(last);
    if (last.outcome === 'rollover') {
      // The whole pot stays on the table for the next prize
      const pot = $('pot');
      pot.hidden = false;
      write('pot-label', 'Rolls over');
      write('pot-value', E.signed(last.pot));
      pot.classList.remove('grow');
      void pot.offsetWidth;
      pot.classList.add('rolling', 'grow');
    }
  });
  at(tWin + 220, () => {
    if (i0() < 0 || instant) return land();
    fly(slots[i0()], land);
  });
  function i0() { return last.plays.findIndex((p) => p.id === last.taker); }
  function land() {
    if (!reveal || reveal.key !== key) return;
    reveal.hold = null;
    reveal.done = true;
    renderPlayers(last.taker);
    renderHand();
  }
}

function paintBanner(last) {
  const b = $('banner');
  const who = last.taker === selfId ? 'You' : nameOf(last.taker);
  const pts = E.signed(last.pot);
  let text = '';
  if (last.outcome === 'won') text = `${who} ${last.taker === selfId ? 'take' : 'takes'} ${pts} with ${E.aCard(last.card)}`;
  else if (last.outcome === 'stuck') text = `${who} ${last.taker === selfId ? 'are' : 'is'} stuck with ${pts}`;
  else if (last.outcome === 'rollover') text = state.round >= state.rounds ? 'No unique cards. The last pot goes unclaimed.' : `No unique cards! ${pts} rolls over`;
  else text = last.plays.length ? 'Free round: nothing changes hands' : 'Nobody played';
  b.textContent = text;
  b.className = 'banner show ' + last.outcome + (last.taker === selfId ? ' me' : '');
}

/** The prize card's value flies from the prize to the player's score. */
function fly(fromSlot, done) {
  const target = $('players').querySelector(`[data-id="${CSS.escape(state.last.taker)}"] .sc`);
  const src = $('prize').getBoundingClientRect();
  const chip = make('span', 'flyer ' + (state.last.pot > 0 ? 'pos' : 'neg'), E.signed(state.last.pot));
  document.body.append(chip);
  reveal.flyers.push(chip);
  const from = fromSlot.getBoundingClientRect();
  const start = { x: src.left + src.width / 2, y: src.top + src.height / 2 };
  const end = target ? target.getBoundingClientRect() : from;
  const ex = end.left + end.width / 2;
  const ey = end.top + end.height / 2;
  const anim = chip.animate([
    { transform: `translate(${start.x}px, ${start.y}px) translate(-50%, -50%) scale(1.1)`, opacity: 0.2 },
    { transform: `translate(${from.left + from.width / 2}px, ${from.top}px) translate(-50%, -50%) scale(1.25)`, opacity: 1, offset: 0.35 },
    { transform: `translate(${ex}px, ${ey}px) translate(-50%, -50%) scale(0.8)`, opacity: 1 },
  ], { duration: 650, easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'forwards' });
  anim.onfinish = () => { chip.remove(); done(); };
}

function renderStage() {
  if (state.status === 'reveal' && state.last) {
    renderPrize(state.last.prize, state.last.carry, state.last.pot);
    startReveal();
  } else {
    stopReveal();
    renderPrize(state.prize, state.carry, state.pot);
    renderTablePick();
    write('banner', '');
    $('banner').className = 'banner';
  }
  $('play').dataset.phase = state.status;
}

/* ---------- Players ---------- */

function renderPlayers(bumpId) {
  const list = $('players');
  const inReveal = state.status === 'reveal' && state.last;
  const rows = state.players.filter((p) => p.inGame || p.connected).map((p) => {
    let li = list.querySelector(`[data-id="${CSS.escape(p.id)}"]`);
    if (!li) {
      li = make('li', 'pl');
      li.dataset.id = p.id;
      const strip = make('div', 'strip');
      for (const v of E.HAND) strip.append(make('i', '', String(v)));
      li.append(make('span', 'dot'), make('span', 'nm'), make('span', 'st'), make('b', 'sc'), strip);
    }
    li.style.setProperty('--c', `var(--p${p.color % 8})`);
    li.querySelector('.nm').textContent = p.id === selfId ? p.name + ' (you)' : p.name;
    let st = '';
    if (!p.inGame) st = 'watching';
    else if (!p.connected) st = 'left';
    else if (p.away) st = 'away';
    else if (state.status === 'pick') st = p.locked ? '✓ locked in' : 'thinking…';
    const stEl = li.querySelector('.st');
    stEl.textContent = st;
    stEl.className = 'st' + (p.locked && state.status === 'pick' ? ' ok' : '');
    let score = p.score;
    if (inReveal && reveal?.hold?.id === p.id) score -= reveal.hold.by;
    const sc = li.querySelector('.sc');
    sc.textContent = p.inGame ? E.signed(score) : '';
    sc.classList.toggle('neg', score < 0);
    if (bumpId === p.id && !reduced.matches) {
      sc.classList.remove('bump');
      void sc.offsetWidth;
      sc.classList.add('bump');
    }
    // Remaining cards are public. Mid-reveal, a card not yet flipped still shows as held (no spoilers).
    const held = new Set(p.hand);
    if (inReveal && !reveal?.done && !reveal?.flipped.has(p.id)) {
      const play = state.last.plays.find((x) => x.id === p.id);
      if (play) held.add(play.card);
    }
    const strip = li.querySelector('.strip');
    strip.hidden = !p.inGame;
    strip.setAttribute('aria-label', `${p.name} has ${held.size} cards left`);
    [...strip.children].forEach((cell, i) => cell.classList.toggle('used', !held.has(i + 1)));
    li.classList.toggle('off', !p.connected);
    return li;
  });
  list.replaceChildren(...rows);
}

/* ---------- Lobby and result ---------- */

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

function renderResult(host) {
  const players = state.players.filter((p) => p.inGame);
  const places = E.places(players);
  const order = [...players].sort((a, b) => places.get(a.id) - places.get(b.id));
  const winners = order.filter((p) => state.winners.includes(p.id));
  const youWon = state.winners.includes(selfId);
  write('result-title', winners.length > 1
    ? `${listNames(winners.map((p) => (p.id === selfId ? 'You' : p.name)))} share the win!`
    : youWon ? 'You win!' : `${winners[0]?.name || 'Nobody'} wins!`);
  let sub = '';
  const [a, b] = order;
  if (a && b && a.score === b.score && places.get(a.id) !== places.get(b.id)) sub = `Level on points: ${a.name} won more prizes.`;
  else if (winners.length > 1) sub = 'Level on points and prizes.';
  write('result-sub', sub);
  const top = order.slice(0, 3);
  const podiumOrder = top.length >= 2 ? [top[1], top[0], top[2]].filter(Boolean) : top;
  $('podium').replaceChildren(...podiumOrder.map((p) => {
    const place = places.get(p.id);
    const col = make('div', 'step p' + Math.min(place, 3));
    col.style.setProperty('--c', `var(--p${p.color % 8})`);
    col.append(
      make('span', 'pod-name', p.id === selfId ? 'You' : p.name),
      make('b', 'pod-score', E.signed(p.score)),
      make('div', 'block', String(place)),
      make('small', 'muted', `${p.prizes} prize${p.prizes === 1 ? '' : 's'}`),
    );
    return col;
  }));
  $('fun').replaceChildren(...state.stats.map((line) => make('li', '', line)));
  $('standings').replaceChildren(...order.slice(3).map((p) => {
    const li = make('li');
    li.append(make('span', '', `${places.get(p.id)}. ${p.id === selfId ? 'You' : p.name}`), make('b', '', E.signed(p.score)));
    return li;
  }));
  show('result-actions', host);
  show('result-wait', !host);
  write('result-crew', state.crewStatus || '');
}

function render() {
  const m = me();
  const host = m?.isHost ?? false;
  show('home', false);
  show('room', true);
  const s = state.status;
  // A new screen (lobby, table, final scores) starts at the top
  const screen = s === 'reveal' ? 'pick' : s;
  if ($('room').dataset.screen !== screen) {
    $('room').dataset.screen = screen;
    window.scrollTo(0, 0);
  }
  $('room').dataset.phase = s;
  document.querySelector('.room-bar').hidden = s === 'lobby';
  write('bar-code', state.code);
  write('bar-phase', s === 'pick' || s === 'reveal' ? `Prize ${state.round} of ${state.rounds}` : s === 'result' ? 'Final scores' : '');
  show('lobby', s === 'lobby');
  show('play', s === 'pick' || s === 'reveal');
  show('result', s === 'result');
  show('clock', s === 'pick');
  if (s === 'lobby') renderLobby(host);
  if (s === 'pick' || s === 'reveal') {
    renderStage();
    renderPlayers();
    renderHand();
    show('watch-note', !m?.inGame);
  }
  if (s === 'result') {
    stopReveal();
    renderResult(host);
  }
  paintClock();
}

function paintClock() {
  if (!state || state.status !== 'pick') return;
  const left = Math.max(0, pickUntil - performance.now());
  write('clock', Math.ceil(left / 1000) + 's');
  const bar = $('timer-bar');
  bar.style.transform = `scaleX(${left / E.PICK_MS})`;
  bar.classList.toggle('low', left < 5000);
}
setInterval(paintClock, 100);

/* ---------- Account and invites ---------- */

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
