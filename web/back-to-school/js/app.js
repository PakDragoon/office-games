import * as cloud from './cloud.js';
import * as E from './engine.js';
import { createRoomLink, quickPlay } from '../../shared/net.js';
import { markInvite } from '../../shared/invite.js';
import { paintPublic, publicLine, wirePublic } from '../../shared/public.js';

const GAME = E.GAME;
const LETTERS = ['A', 'B', 'C', 'D'];
const $ = (id) => document.getElementById(id);
const show = (id, visible) => { $(id).hidden = !visible; };
const write = (id, value) => { if ($(id).textContent !== value) $(id).textContent = value; };
const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
};
const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');
const subjectName = (s) => E.SUBJECT_NAMES[s] || s;
const num = (n) => String(n).replace('-', '−');

let playerName = '';
let selfId = '';
let state = null;
let deadline = null;
let toastTimer;
let busy = false;
let soloStart = false;
let cheatOpen = false;
let lastQ = '';

function toast(text) {
  write('toast', text);
  show('toast', true);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => show('toast', false), 3200);
}

const link = createRoomLink(GAME, {
  hello: () => ({ name: playerName, photo: cloud.getUser()?.photo || '' }),
  message(msg) {
    if (msg.t === 'welcome') selfId = msg.id;
    if (msg.t === 'state') {
      state = msg;
      deadline = msg.endsIn === null ? null : performance.now() + msg.endsIn;
      const key = `${msg.game}:${msg.qKey}:${msg.status}`;
      if (key !== lastQ) {
        lastQ = key;
        cheatOpen = false;
        window.scrollTo({ top: 0 });
      }
      setBusy(false);
      // Practise on your own: ring the bell as soon as the room is ours
      if (soloStart && msg.status === 'lobby' && me()?.isHost) {
        soloStart = false;
        send({ t: 'begin' });
      }
      render();
    }
    if (msg.t === 'rated' && state?.me) {
      state.me.vote = msg.vote;
      if (state.status === 'reveal') paintRate();
    }
    if (msg.t === 'toast') toast(msg.text);
    if (msg.t === 'reject') goHome(msg.reason);
  },
  reconnecting: () => toast('Connection lost. Reconnecting…'),
  failed: goHome,
  gone: (reason) => goHome(reason || 'The room has closed.'),
});
const send = (msg) => link.send(msg);
const turn = (t, extra) => send({ t, game: state.game, q: state.qKey, ...extra });

function setBusy(pending) {
  busy = pending;
  for (const id of ['host-btn', 'join-btn', 'quick-btn', 'solo-btn']) $(id).disabled = pending;
}

function goHome(error = '') {
  link.close();
  state = null;
  selfId = '';
  soloStart = false;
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
$('solo-btn').onclick = () => {
  if (busy || !setName()) return;
  setBusy(true);
  soloStart = true;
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
$('next').onclick = () => send({ t: 'next' });

const me = () => state?.players.find((p) => p.id === selfId);
const nameOf = (id) => state.players.find((p) => p.id === id)?.name ?? 'A classmate';

/* ---------- Lobby settings ---------- */

const subjectBoxes = E.SUBJECTS.map((s) => {
  const label = el('label');
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.value = s;
  label.append(box, ` ${E.SUBJECT_ICONS[s]} ${subjectName(s)}`);
  $('subject-picks').append(label);
  box.onchange = sendSettings;
  return box;
});
function sendSettings() {
  send({
    t: 'settings',
    periods: Number($('periods').value),
    perPeriod: Number($('per-period').value),
    seconds: Number($('seconds').value),
    subjects: subjectBoxes.filter((b) => b.checked).map((b) => b.value),
  });
}
for (const id of ['periods', 'per-period', 'seconds']) $(id).onchange = sendSettings;

/* ---------- Play controls ---------- */

const gradeButtons = E.GRADES.map((g) => {
  const b = el('button', 'btn');
  b.type = 'button';
  b.append(el('small', '', 'Grade'), el('b', '', String(g)), el('small', '', `±${E.stakeOf(g)}`));
  b.onclick = () => turn('grade', { grade: g });
  $('grades').append(b);
  return b;
});

function optionButton(text, i) {
  const b = el('button', 'btn opt');
  b.type = 'button';
  b.append(el('span', 'letter', LETTERS[i]), el('span', '', text));
  return b;
}

$('cheat-btn').onclick = () => {
  cheatOpen = !cheatOpen;
  renderPlay();
};
$('up').onclick = () => turn('rate', { vote: state.me.vote === 1 ? 0 : 1 });
$('down').onclick = () => turn('rate', { vote: state.me.vote === -1 ? 0 : -1 });

function playerRow(p, detail, opts = {}) {
  const li = el('li');
  const dot = el('span', 'dot');
  dot.style.setProperty('--seat-color', `var(--p${p.color % 8})`);
  li.append(dot, el('b', '', p.name + (p.id === selfId ? ' (you)' : '')));
  const right = el('small', 'muted');
  if (detail) {
    if (typeof detail === 'string') right.textContent = detail;
    else right.append(detail);
  }
  li.append(right);
  if (opts.score) li.append(el('strong', '', num(p.score)));
  return li;
}

/* ---------- Rendering ---------- */

function renderLobby(host) {
  const count = state.players.filter((p) => p.connected).length;
  show('host-settings', host);
  show('wait-host', !host);
  write('start-note', count === 1 ? 'On your own, this is a practice round. Others can join with the code first.' : '');
  write('start', count === 1 ? 'Start practice' : 'Ring the bell');
  $('start').disabled = count < E.MIN_PLAYERS;
  const s = state.settings;
  $('periods').value = s.periods;
  $('per-period').value = s.perPeriod;
  $('seconds').value = s.seconds;
  for (const id of ['periods', 'per-period', 'seconds']) $(id).disabled = !host;
  for (const b of subjectBoxes) {
    b.checked = s.subjects.includes(b.value);
    b.disabled = !host;
  }
  paintPublic(state);
  $('public-line').innerHTML = host ? '' : publicLine(state);
  if (document.activeElement !== $('crew-name')) $('crew-name').value = state.crew?.name ?? '';
  write('crew-status', state.crewStatus);
  write('room-code', state.code);
  $('lobby-players').replaceChildren(...state.players.map((p) => playerRow(p, p.isHost ? 'Host' : '')));
}

function phaseLine() {
  const { status, subjects, period, q, perPeriod } = state;
  if (status === 'loading') return 'Getting ready';
  const subject = subjectName(subjects[period]);
  if (status === 'bell') return `Subject ${period + 1} of ${subjects.length}`;
  return matchMedia('(max-width: 520px)').matches ? `${subject} · ${q + 1}/${perPeriod}` : `${subject} · Question ${q + 1} of ${perPeriod}`;
}

function renderPlay() {
  const { status } = state;
  const mine = state.me;
  const student = Boolean(mine?.student);
  const inGame = Boolean(me()?.inGame);
  const subject = state.subjects[state.period];
  for (const id of ['loading', 'bell', 'pick', 'answer', 'watching', 'reveal']) show(id, false);

  if (status === 'loading') show('loading', true);
  else if (status === 'bell') {
    show('bell', true);
    write('bell-icon', E.SUBJECT_ICONS[subject] || '🔔');
    write('bell-period', `Subject ${state.period + 1} of ${state.subjects.length}`);
    write('bell-subject', subjectName(subject));
    const d = state.nextDetention;
    show('bell-detention', Boolean(d));
    if (d) write('bell-detention', d === selfId
      ? 'Lowest score so far: you’re in detention for the first question.'
      : `${nameOf(d)} has the lowest score and sits out the first question (detention).`);
  } else if (!student && (status === 'pick' || status === 'answer')) {
    show('watching', true);
    const inDetention = state.detention && state.detention === selfId;
    write('watching-title', inDetention ? 'You’re in detention' : 'You’re watching');
    write('watching-note', inDetention
      ? 'Sit this question out. You’ll be back for the next one.'
      : inGame ? '' : 'You joined mid-game. You’ll play from the next game.');
  } else if (status === 'pick') {
    show('pick', true);
    write('pick-subject', `${E.SUBJECT_ICONS[subject] || ''} ${subjectName(subject)} · Question ${state.q + 1}`);
    for (const [i, b] of gradeButtons.entries()) {
      const g = i + 1;
      b.disabled = mine.grade !== null;
      b.setAttribute('aria-pressed', String(mine.grade === g));
    }
    const waiting = state.players.filter((p) => p.picked === false && p.connected).length;
    write('pick-status', mine.grade !== null ? `Grade ${mine.grade} it is. Waiting for ${waiting} classmate${waiting === 1 ? '' : 's'}…` : '');
  } else if (status === 'answer') {
    show('answer', true);
    const q = mine.question;
    write('q-grade', `Grade ${q.grade}`);
    write('q-subject', subjectName(q.subject));
    write('q-text', q.text);
    const locked = mine.choice !== null || Boolean(mine.copy);
    $('options').replaceChildren(...q.options.map((text, i) => {
      const b = optionButton(text, i);
      b.disabled = locked;
      b.setAttribute('aria-pressed', String(mine.choice === i));
      b.onclick = () => turn('answer', { choice: i });
      return b;
    }));
    write('answer-status', mine.copy ? `You handed in ${nameOf(mine.copy)}’s answer.` : mine.choice !== null ? 'Answer handed in.' : '');
    // Cheat sheet: classmates still answering this question, not copying anyone themselves
    const canCheat = !mine.cheatUsed && !locked;
    show('cheat', canCheat);
    if (canCheat) {
      write('cheat-btn', cheatOpen ? 'Never mind' : 'Use your cheat sheet');
      show('cheat-list', cheatOpen);
      const mates = state.players.filter((p) => p.id !== selfId && p.inGame && p.grade && p.id !== state.detention);
      $('cheat-list').replaceChildren(...(mates.length ? mates.map((p) => {
        const b = el('button', 'btn');
        b.type = 'button';
        b.append(el('span', 'grade-chip', `G${p.grade}`), `Copy ${p.name}`);
        b.onclick = () => turn('copy', { id: p.id });
        return b;
      }) : [el('p', 'muted', 'Nobody to copy this time.')]));
    }
  } else if (status === 'reveal') renderReveal();

  show('next', status === 'reveal' && Boolean(me()?.isHost));
  write('progress', state.subjects.length ? `${state.subjects.map((s, i) => (i === state.period ? `[${subjectName(s)}]` : subjectName(s))).join(' · ')}` : '');
  $('players').replaceChildren(...[...state.players].sort((a, b) => Number(b.inGame) - Number(a.inGame) || b.score - a.score).map((p) => {
    const tags = el('span');
    const tag = (text, cls = '') => tags.append(el('span', `tag ${cls}`, text), ' ');
    const outcome = state.reveal?.outcome?.[p.id];
    if (!p.inGame) tag('Watching');
    else if (!p.connected) tag('Offline');
    else if (p.away) tag('Away');
    if (p.inGame && p.id === state.detention && (status === 'pick' || status === 'answer' || status === 'reveal')) tag('Detention', 'bad');
    else if (status === 'pick' && p.inGame) { if (p.picked) tag('Picked'); }
    else if (status === 'answer' && p.grade) { tag(`G${p.grade}`, 'grade'); if (p.done) tag('Done'); }
    else if (status === 'reveal' && outcome) {
      tag(`G${outcome.grade}`, 'grade');
      if (outcome.copied) tag(`copied ${nameOf(outcome.copied)}`);
      tag(outcome.correct === null ? '–' : `${outcome.correct ? '✓' : '✗'} ${signed(outcome.delta)}`, outcome.correct ? 'ok' : outcome.correct === false ? 'bad' : '');
    }
    if (p.inGame && p.cheatUsed && status !== 'reveal') tag('📝', '');
    return playerRow(p, tags, { score: p.inGame });
  }));
}

function renderReveal() {
  show('reveal', true);
  const r = state.reveal;
  const q = r.question;
  const mine = state.me;
  const outcome = r.outcome?.[selfId];
  if (!q) {
    write('r-grade', '');
    write('r-from', '');
    write('r-text', state.detention === selfId ? 'Back from detention next question.' : 'Results are in.');
    $('r-options').replaceChildren();
    write('r-explain', '');
    write('r-delta', '');
    show('rate', false);
    return;
  }
  write('r-grade', `Grade ${q.grade}`);
  write('r-from', q.from ? `${nameOf(q.from)}’s question (you copied)` : subjectName(state.subjects[state.period]));
  write('r-text', q.text);
  const picked = q.from ? q.theirChoice : mine.choice;
  $('r-options').replaceChildren(...q.options.map((text, i) => {
    const b = optionButton(text, i);
    b.disabled = true;
    if (i === q.correct) b.classList.add('right');
    else if (i === picked) b.classList.add('wrong');
    if (i === picked) b.append(el('span', 'mark', q.from ? nameOf(q.from) : 'You'));
    return b;
  }));
  write('r-explain', q.explanation || '');
  const delta = outcome ? outcome.delta : 0;
  write('r-delta', !outcome ? '' : outcome.correct === null ? 'No points' : `${outcome.correct ? 'Right' : 'Wrong'} ${signed(delta)}`);
  $('r-delta').className = `delta ${delta > 0 ? 'up' : delta < 0 ? 'down' : ''}`;
  paintRate();
}

function paintRate() {
  const showRate = Boolean(state.me?.student && state.reveal?.question && !state.reveal.question.from);
  show('rate', showRate);
  $('up').setAttribute('aria-pressed', String(state.me?.vote === 1));
  $('down').setAttribute('aria-pressed', String(state.me?.vote === -1));
}

function letterClass(letter) {
  const l = letter[0].toLowerCase();
  return `letter-grade lg-${l === '–' ? 'x' : l}`;
}

function reportCard(entry) {
  const p = state.players.find((x) => x.id === entry.id);
  const card = el('article', `rc${entry.id === selfId ? ' mine' : ''}`);
  const head = el('div', 'rc-head');
  head.append(el('h2', '', p?.name ?? 'Student'));
  const count = state.report.length;
  if (count > 1) head.append(el('span', 'place', `${E.ordinal(entry.place)} of ${count}`));
  const table = el('table');
  const thead = el('tr');
  for (const h of ['Subject', 'Right', 'Avg grade', 'Mark']) thead.append(el('th', '', h));
  table.append(thead);
  for (const row of entry.card.rows) {
    const tr = el('tr');
    tr.append(
      el('td', '', `${E.SUBJECT_ICONS[row.subject] || ''} ${subjectName(row.subject)}`),
      el('td', '', row.total ? `${row.right}/${row.total}` : '–'),
      el('td', '', row.level === null ? '–' : String(row.level)),
      el('td', letterClass(row.letter), row.letter),
    );
    table.append(tr);
  }
  const foot = el('div', 'rc-foot');
  foot.append(el('span', 'overall', entry.card.letter), el('span', 'points', `${num(entry.score)} points`));
  const extras = [];
  if (entry.detentions) extras.push(`Detention ×${entry.detentions}`);
  if (entry.cheatUsed) extras.push('Used the cheat sheet');
  if (extras.length) foot.append(el('span', 'muted small', extras.join(' · ')));
  card.append(head, table, foot, el('p', 'comment', `“${entry.comment}”`));
  return card;
}

function renderReport(host) {
  const cards = state.report || [];
  const mine = cards.find((c) => c.id === selfId);
  const top = cards.filter((c) => c.place === 1);
  write('report-title', cards.length < 2 ? 'Your report card'
    : top.length === 1 ? (top[0].id === selfId ? 'Top of the class: you!' : `Top of the class: ${nameOf(top[0].id)}`) : 'Joint top of the class');
  show('again', host);
  show('back', host);
  show('share', Boolean(mine));
  show('report-wait', !host);
  write('report-crew', state.crewStatus || '');
  const ordered = mine ? [mine, ...cards.filter((c) => c !== mine)] : cards;
  $('cards').replaceChildren(...ordered.map(reportCard));
}

$('share').onclick = async () => {
  const mine = state?.report?.find((c) => c.id === selfId);
  if (!mine) return;
  const url = new URL(location.pathname, location.origin).href;
  const text = E.shareText(me()?.name || playerName, mine.card, mine.score, mine.place, state.report.length, url);
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ text });
    else {
      await navigator.clipboard.writeText(text);
      toast('Report card copied. Paste it anywhere.');
    }
  } catch { /* cancelled */ }
};

function render() {
  const { status, code } = state;
  const host = Boolean(me()?.isHost);
  const playing = !['lobby', 'report'].includes(status);
  show('home', false);
  show('room', true);
  show('lobby', status === 'lobby');
  show('play', playing);
  show('report', status === 'report');
  write('bar-code', code);
  write('bar-phase', playing ? phaseLine() : status === 'lobby' ? 'Lobby' : 'End of term');
  if (status === 'lobby') renderLobby(host);
  else if (playing) renderPlay();
  else renderReport(host);
  paintClock();
}

function paintClock() {
  const timed = deadline !== null && Boolean(state) && ['pick', 'answer', 'reveal', 'bell'].includes(state.status);
  show('clock', timed);
  if (timed) {
    const left = Math.max(0, Math.ceil((deadline - performance.now()) / 1000));
    write('clock', `${left}s`);
    $('clock').classList.toggle('low', state.status === 'answer' && left <= 5);
  }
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
// The title's bell rings again on hover or tap (two animation names in turn, so each one restarts)
{
  const bell = $('bts-bell-btn');
  let turnB = false;
  const ring = () => {
    bell.classList.remove('bts-ring-a', 'bts-ring-b');
    turnB = !turnB;
    bell.classList.add(turnB ? 'bts-ring-b' : 'bts-ring-a');
  };
  bell.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') ring(); });
  bell.addEventListener('click', ring);
}
if (new URLSearchParams(location.search).has('debug')) {
  window.__backtoschool = { get S() { return { state, selfId }; }, link };
}
