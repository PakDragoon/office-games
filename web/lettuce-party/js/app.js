import * as cloud from './cloud.js';
import { marksEl, marksHTML, installCurtain } from '../../shared/integrity.js';
import { createRoomLink, quickPlay } from '../../shared/net.js';
import { markInvite } from '../../shared/invite.js';
import { wirePublic, paintPublic, publicLine } from '../../shared/public.js';
import * as E from './engine.js';

/* =========================================================
   Lettuce Party
   The game runs on the server (server/src/games/lettuce.ts): it picks the
   word, checks every guess and sends everyone the colour patterns (Classic),
   the three counts (Counts) or step counts (Word ladder); in Hot & Cold
   each player gets the rank of their own words and sees only others' best rank.
   Nobody receives the word or anyone else's letters until the round ends.
   ========================================================= */

const MAX_PLAYERS = 5;
const COLS = 5;
const LADDER_STEPS_SHOWN = 5;   // the ladder board shows the start, your latest steps, and the target
const LADDER_ROWS = LADDER_STEPS_SHOWN + 2;

const MODE_NAMES = { classic: 'Classic', counts: 'Counts', ladder: 'Word ladder', hotcold: 'Hot & Cold' };
const MODE_BLURBS = {
  classic: 'Everyone gets the same secret word. Tiles turn green, yellow or grey after each guess.',
  counts: 'Same secret word, but no tile colors: after each guess you only get three numbers, how many letters are in the right place, in the wrong place, and not in the word.',
  ladder: 'Everyone gets the same start word and target word. Change one letter at a time, every step a real word, until you reach the target.',
  hotcold: 'Everyone hunts the same secret word, any length. Type any word and get a number for how close its meaning is: 1 is the word itself, 10 is very close, 10,000 is far away. The closest guess when time runs out wins.',
};

/* ---------- Preferences (this device only) ---------- */
const PREFS = { sound: true, contrast: false, analytics: true };
try { Object.assign(PREFS, JSON.parse(localStorage.getItem('wordleparty-prefs') || '{}')); } catch {}
function savePrefs() {
  try { localStorage.setItem('wordleparty-prefs', JSON.stringify(PREFS)); } catch {}
  document.body.classList.toggle('contrast', PREFS.contrast);
}

let audio = null;
function sfx(kind) {
  if (!PREFS.sound) return;
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    const notes = { rival: [660], win: [523, 659, 784], tick: [880], over: [440, 330] }[kind] || [];
    notes.forEach((f, i) => {
      const o = audio.createOscillator();
      const g = audio.createGain();
      const t = audio.currentTime + i * 0.12;
      o.frequency.value = f;
      o.type = 'sine';
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.15, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      o.connect(g).connect(audio.destination);
      o.start(t);
      o.stop(t + 0.2);
    });
  } catch {}
}

const WIN_RULES = {
  first: 'First to solve it wins.',
  fewest: 'Fewest guesses wins, and the faster time breaks ties.',
};
const LADDER_WIN_RULES = {
  first: 'First to reach the target wins.',
  fewest: 'Fewest steps wins, and the faster time breaks ties.',
};
const HOT_WIN_RULES = {
  first: 'The closest guess when time runs out wins; finding the word wins outright.',
  fewest: 'The closest guess when time runs out wins; finding the word wins outright.',
};
const winRules = (v) => (v.mode === 'ladder' ? LADDER_WIN_RULES : v.mode === 'hotcold' ? HOT_WIN_RULES : WIN_RULES);
const rowsOf = (mode, attempts) => (mode === 'ladder' ? LADDER_ROWS : mode === 'hotcold' ? 6 : attempts || E.ATTEMPTS.default);
const CLASS = { h: 'hit', n: 'near', m: 'miss' };
const RANK = { miss: 1, near: 2, hit: 3 };
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

const $ = (id) => document.getElementById(id);

/* ---------- state every player keeps ---------- */
const S = {
  myId: null,
  myName: '',
  isHost: false,
  code: null,
  creating: false,
  view: null,          // latest room state from the server
  roundShown: 0,       // which round my board was built for
  mode: 'classic',     // the mode my board was built for
  attempts: 6,
  guesses: [],         // my guesses: [{ word, pattern }] (Classic), [{ word, counts }] (Counts), [{ word }] (Ladder), [{ word, rank, hint }] (Hot & Cold)
  current: '',
  pending: false,      // waiting for the server to score my guess
  keyState: {},
  seenRows: {},        // rival id -> rows already drawn (for the pop animation)
  localStart: 0,
  localStartRound: 0,
  resultsClosedRound: 0,
};

/* =========================================================
   The room on the server
   ========================================================= */
const link = createRoomLink('lettuce-party', {
  focus: true,   // others see when this tab is on another tab or app (shared/integrity.js)
  hello: () => {
    const u = cloud.currentUser();
    return { name: S.myName, photo: u?.photo || '' };
  },
  message: onMessage,
  reconnecting: () => toast('Connection lost. Reconnecting…'),
  gone: (reason) => {
    resetLocal();
    showScreen('home');
    showNotice('The room closed', reason || 'Everyone left, so the room was closed. Host a new one.');
  },
  failed: (text) => {
    resetLocal();
    setBusy(false);
    showScreen('home');
    homeError(text);
  },
});

const send = (msg) => link.send(msg);

// The host's controls: the server only acts on them from whoever is host right now
const hostSettings = (patch) => send({ t: 'settings', patch });
function hostSetCrew(rawName) {
  const name = String(rawName || '').replace(/\s+/g, ' ').trim().slice(0, 40);
  if (name && name.toLowerCase().replace(/[^a-z0-9]/g, '').length < 3) return toast('Crew names need at least 3 letters or numbers');
  try { localStorage.setItem('wordleparty-crew', name); } catch {}
  send({ t: 'crew', name });
}
function hostStartGame() {
  send({ t: 'start', crew: $('crew-input').value.replace(/\s+/g, ' ').trim() });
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
      cloud.track('room_joined');
      setBusy(false);
      break;
    case 'toast':
      toast(String(msg.text || ''));
      break;
    case 'reject':
      setBusy(false);
      link.close();
      resetLocal();
      showScreen('home');
      homeError(msg.reason);
      break;
    case 'board':
      // Coming back after a disconnect: redraw my earlier guesses.
      S.roundShown = msg.round;
      S.mode = MODE_NAMES[msg.mode] ? msg.mode : 'classic';
      S.attempts = msg.attempts || E.ATTEMPTS.default;
      S.guesses = msg.guesses;
      S.current = '';
      S.pending = false;
      buildBoard();
      buildKeyboard();
      S.guesses.forEach((g, r) => paintGuess(r, g, false));
      renderMarks();
      updateKeyboard();
      drawLadder();
      drawHot();
      break;
    case 'state':
      applyState(msg);
      break;
    case 'result':
      onResult(msg);
      break;
    case 'invalid':
      S.pending = false;
      shakeRow(S.guesses.length);
      toast(msg.reason);
      drawLadder();
      drawHot();
      break;
  }
}

function applyState(v) {
  const prev = S.view;
  S.view = v;
  const mine = v.players.find((p) => p.id === S.myId);
  S.isHost = Boolean(mine && mine.isHost);
  S.code = v.code;
  if (S.creating && S.isHost) {
    // A room we just opened: bring this browser's saved crew
    S.creating = false;
    let savedCrew = '';
    try { savedCrew = localStorage.getItem('wordleparty-crew') || ''; } catch {}
    if (savedCrew) hostSetCrew(savedCrew);
  }

  if (v.status === 'lobby') {
    showScreen('lobby');
    renderLobby(v);
    return;
  }

  if (v.round !== S.roundShown) startLocalRound(v);
  if (S.localStartRound !== v.round) {
    S.localStart = Date.now() - v.elapsed;
    S.localStartRound = v.round;
  }

  showScreen('game');
  drawLadder();
  drawHot();
  renderMarks();
  $('game-code').textContent = v.code;
  $('game-round').textContent = S.daily ? MODE_NAMES[v.mode] : v.maxRounds ? `Round ${v.matchRound} of ${v.maxRounds}` : `Round ${v.matchRound}`;
  document.querySelector('.bar-word').hidden = Boolean(S.daily);
  $('scores-btn').hidden = Boolean(S.daily);
  document.querySelector('.arena').classList.toggle('daily', Boolean(S.daily));
  renderRivals(v);
  renderScores(v);
  announceRivals(prev, v);
  tickClock();

  const roundOver = v.status === 'ended' || v.status === 'over';
  $('results-btn').hidden = !roundOver;
  $('endround-btn').hidden = !(S.isHost && v.status === 'playing');
  // Dailies without a guess limit can be given up (two taps)
  $('giveup-btn').hidden = !(S.daily && (v.mode === 'ladder' || v.mode === 'hotcold') && v.status === 'playing');
  if (prev && prev.status === 'playing' && roundOver && prev.round === v.round) {
    const m = me();
    if (m && m.timedOut) toast('Time’s up!');
    else if (m && m.stopped) toast('The host ended the round.');
  }
  if (roundOver && prev && prev.status === 'playing') sfx('over');
  if (roundOver) trackMyRound(v);
  if (roundOver) {
    if (S.resultsClosedRound !== v.round || (v.status === 'over' && prev && prev.status !== 'over')) showResults(v);
  } else {
    $('results').hidden = true;
  }
}

// Every player (signed in or not) logs their own round once, for analytics.
function trackMyRound(v) {
  const m = me();
  if (!m || S.trackedRound === v.round || !v.word) return;
  if (!m.done && m.used === 0) return;
  S.trackedRound = v.round;
  cloud.track('round_played', { solved: m.solved ? 1 : 0, guesses: m.used, mode: v.mode });
}


function startLocalRound(v) {
  S.roundShown = v.round;
  S.mode = v.mode;
  S.attempts = v.attempts;
  forgetMarks(S.marksKey);
  S.guesses = [];
  S.hotLast = null;
  S.current = '';
  S.pending = false;
  S.seenRows = {};
  S.resultsClosedRound = 0;
  buildBoard();
  buildKeyboard();
}

function me() {
  return S.view?.players.find((p) => p.id === S.myId);
}

/* =========================================================
   My board
   ========================================================= */
function buildBoard() {
  const board = $('my-board');
  const rows = rowsOf(S.mode, S.attempts);
  board.innerHTML = '';
  board.className = `board ${S.mode}`;
  const arena = $('screen-game').querySelector('.arena');
  arena.style.setProperty('--rows', String(rows));
  // Past six rows the tiles are allowed to get smaller so the board and keyboard still fit without scrolling
  arena.style.setProperty('--tile-min', rows > 6 ? '20px' : '');
  arena.style.setProperty('--note', S.mode === 'classic' ? '0px' : '30px');
  arena.classList.toggle('many', rows > 6);
  arena.classList.remove('classic', 'counts', 'ladder', 'hotcold');
  arena.classList.add(S.mode);
  paintBoardNote();
  if (S.mode === 'ladder') return drawLadder();
  if (S.mode === 'hotcold') return drawHot();
  loadMarks();
  for (let r = 0; r < rows; r++) {
    const row = document.createElement('div');
    row.className = `row ${S.mode}`;
    for (let c = 0; c < COLS; c++) {
      // Counts: each tile is a button once its row is submitted (my own letter notes); until then it is disabled
      const t = document.createElement(S.mode === 'counts' ? 'button' : 'div');
      if (S.mode === 'counts') Object.assign(t, { type: 'button', disabled: true });
      t.className = 'tile';
      row.appendChild(t);
    }
    if (S.mode === 'counts') {
      const boxes = document.createElement('div');
      boxes.className = 'cboxes';
      for (const kind of COUNT_KINDS) boxes.appendChild(countBox(kind, null));
      row.appendChild(boxes);
    }
    board.appendChild(row);
  }
}

/* ---------- Counts: three boxes beside each row ---------- */
const COUNT_KINDS = [
  { cls: 'hit', one: 'right place', title: (n) => `${n} right place` },
  { cls: 'near', one: 'wrong place', title: (n) => `${n} wrong place` },
  { cls: 'red', one: 'not in the word', title: (n) => `${n} not in the word` },
];

/** One count box. The number is inside, and the title / aria label say what it means (never colour alone). */
function countBox(kind, n) {
  const b = document.createElement('span');
  b.className = `cbox ${kind.cls}` + (n == null ? ' empty' : '');
  if (n == null) {
    b.setAttribute('aria-hidden', 'true');
  } else {
    b.textContent = String(n);
    b.title = kind.title(n);
    b.setAttribute('aria-label', kind.title(n));
  }
  return b;
}

function paintBoardNote() {
  const note = $('board-note');
  note.innerHTML = '';
  note.hidden = S.mode === 'classic' || S.mode === 'hotcold';
  if (S.mode === 'counts') {
    note.className = 'board-note legend';
    for (const k of COUNT_KINDS) {
      const item = document.createElement('span');
      const sw = document.createElement('i');
      sw.className = k.cls;
      sw.setAttribute('aria-hidden', 'true');
      item.append(sw, k.one);
      note.appendChild(item);
    }
  }
}

function rowEl(r) {
  return $('my-board').children[r];
}

function drawCurrent() {
  if (S.mode === 'ladder') return drawLadder();
  const row = rowEl(S.guesses.length);
  if (!row) return;
  [...row.querySelectorAll('.tile')].forEach((t, i) => {
    const ch = S.current[i] || '';
    t.textContent = ch;
    t.className = 'tile' + (ch ? ' filled' : '');
  });
}

/** Draw one of my guesses on its row. Classic: coloured tiles. Counts: plain tiles plus the three boxes. */
function paintGuess(r, g, animate) {
  if (S.mode === 'ladder' || S.mode === 'hotcold') return;
  if (S.mode === 'counts') return paintCounts(r, g.word, g.counts, animate);
  paintRow(r, g.word, g.pattern, animate);
}

function paintRow(r, word, pattern, animate) {
  const row = rowEl(r);
  if (!row) return;
  [...row.children].forEach((t, i) => {
    t.textContent = word[i];
    const cls = CLASS[pattern[i]];
    if (!animate || reduceMotion) {
      t.className = `tile ${cls}`;
      return;
    }
    setTimeout(() => t.classList.add('flip'), i * 250);
    setTimeout(() => (t.className = `tile flip ${cls}`), i * 250 + 250);
  });
}

function paintCounts(r, word, counts, animate) {
  const row = rowEl(r);
  if (!row) return;
  const tiles = [...row.querySelectorAll('.tile')];
  tiles.forEach((t, i) => {
    t.textContent = word[i];
    t.className = 'tile locked';
  });
  const boxes = row.querySelector('.cboxes');
  boxes.innerHTML = '';
  COUNT_KINDS.forEach((k, i) => {
    const b = countBox(k, counts[i]);
    if (animate && !reduceMotion) b.style.animation = `pop 0.35s ease ${i * 0.08}s both`;
    boxes.appendChild(b);
  });
  row.setAttribute('aria-label', `${word.toUpperCase()}: ${counts[0]} right place, ${counts[1]} wrong place, ${counts[2]} not in the word`);
}

/* ---------- Word ladder board: start word, my steps, target ---------- */
function ladderRow(word, kind, target, label, current) {
  const row = document.createElement('div');
  row.className = `row ladder-row ${kind}`;
  for (let c = 0; c < COLS; c++) {
    const t = document.createElement('div');
    const ch = word[c] || '';
    t.textContent = ch;
    // Letters already in the right place for the target are green: the target is public, so this reveals nothing
    const inPlace = ch && target && ch === target[c];
    t.className = 'tile' + (ch ? (kind === 'draft' ? ' filled' : ' locked') : '') + (inPlace && kind !== 'draft' ? ' hit' : '');
    row.appendChild(t);
  }
  const tag = document.createElement('span');
  tag.className = 'row-tag';
  tag.textContent = label;
  row.appendChild(tag);
  if (word && kind !== 'draft') row.setAttribute('aria-label', `${label ? `${label}: ` : ''}${word.toUpperCase()}`);
  return row;
}

function drawLadder() {
  if (S.mode !== 'ladder') return;
  const board = $('my-board');
  const lad = S.view?.ladder;
  board.innerHTML = '';
  const note = $('board-note');
  note.hidden = false;
  note.className = 'board-note';
  if (!lad) {
    note.textContent = 'Waiting for the words…';
    return;
  }
  const steps = S.guesses.map((g) => g.word);
  const reached = steps[steps.length - 1] === lad.target;
  note.textContent = `Par ${lad.par}: ${lad.par} step${lad.par === 1 ? '' : 's'} is the fewest. You: ${steps.length} step${steps.length === 1 ? '' : 's'}. ${S.view.ladderReuse !== false ? 'You can go back to an earlier word.' : 'Words can’t be reused.'}`;
  board.appendChild(ladderRow(lad.start, 'start', lad.target, 'Start'));
  const m = me();
  const drafting = !reached && S.view?.status === 'playing' && Boolean(m) && !m.done;
  const first = Math.max(0, steps.length - (drafting ? LADDER_STEPS_SHOWN - 1 : LADDER_STEPS_SHOWN));
  for (let i = first; i < steps.length; i++) board.appendChild(ladderRow(steps[i], 'step', lad.target, `Step ${i + 1}`));
  if (drafting) board.appendChild(ladderRow(S.current, 'draft', lad.target, `Step ${steps.length + 1}`));
  // Keep the board the same height whether you are on step 1 or step 12
  while (board.children.length < LADDER_ROWS - 1) {
    const blank = ladderRow('', 'blank', lad.target, '');
    blank.setAttribute('aria-hidden', 'true');
    board.appendChild(blank);
  }
  board.appendChild(ladderRow(lad.target, 'goal', lad.target, 'Target'));
}

function shakeRow(r) {
  if (S.mode === 'hotcold') {
    const f = $('my-board').querySelector('.hot-form');
    if (f) { f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake'); }
    return;
  }
  if (S.mode === 'ladder') {
    const draft = $('my-board').querySelector('.draft');
    if (draft) { draft.classList.remove('shake'); void draft.offsetWidth; draft.classList.add('shake'); }
    return;
  }
  const row = rowEl(r);
  if (!row) return;
  row.classList.remove('shake');
  void row.offsetWidth;
  row.classList.add('shake');
}

function onResult(msg) {
  if (msg.round !== S.roundShown) return;
  const r = S.guesses.length;
  const g = { word: msg.word };
  if (msg.pattern) g.pattern = msg.pattern;
  if (msg.counts) g.counts = msg.counts;
  if (typeof msg.rank === 'number') Object.assign(g, { rank: msg.rank, hint: msg.hint === true });
  S.guesses.push(g);
  S.current = '';
  S.pending = false;
  if (S.mode === 'hotcold') {
    S.hotLast = g.word;
    if (g.rank === 1) { toast('You found it!'); sfx('win'); }
    else if (g.hint) toast(`Hint: “${g.word}” is #${fmtRank(g.rank)}`);
    drawHot();
    return;
  }
  if (S.mode === 'ladder') {
    drawLadder();
    if (msg.word === S.view?.ladder?.target) {
      toast(`You reached the target in ${S.guesses.length} step${S.guesses.length === 1 ? '' : 's'}!`);
      sfx('win');
    }
    return;
  }
  paintGuess(r, g, true);
  renderMarks();
  const wait = reduceMotion ? 0 : S.mode === 'counts' ? 600 : COLS * 250 + 250;
  const solved = S.mode === 'counts' ? g.counts[0] === COLS : g.pattern === 'hhhhh';
  setTimeout(() => {
    updateKeyboard();
    if (solved) {
      toast(winLine(S.guesses.length));
      sfx('win');
    }
    else if (S.guesses.length >= S.attempts) toast('Out of guesses. Waiting for the others.');
  }, wait);
}

function winLine(n) {
  return ['Unreal!', 'Brilliant!', 'Great!', 'Nice!', 'Solid!', 'Phew!'][n - 1] || 'Solved!';
}

/* ---------- Hot & Cold board: a word box, my words closest first, and hints ---------- */
const HOT_LABELS = { found: 'Found it!', burning: 'Burning', hot: 'Hot', warm: 'Warm', cool: 'Cool', cold: 'Cold' };
const fmtRank = (r) => Number(r).toLocaleString('en-US');
// How full a rank's bar is: 1 fills it, the far end of the 22,000 words leaves it empty (log scale)
const heat = (r) => Math.max(0.03, 1 - Math.log(r) / Math.log(22000));

function hotRow(g, extra = '') {
  const row = document.createElement('li');
  const t = E.temperature(g.rank);
  row.className = `hot-row t-${t}${g.hint ? ' hint' : ''}${extra}`;
  const w = document.createElement('span');
  w.className = 'hw';
  w.textContent = g.word;
  if (g.hint) {
    const tag = document.createElement('small');
    tag.textContent = 'hint';
    w.append(' ', tag);
  }
  const bar = document.createElement('span');
  bar.className = 'hbar';
  const fill = document.createElement('i');
  fill.style.width = `${Math.round(heat(g.rank) * 100)}%`;
  bar.appendChild(fill);
  const r = document.createElement('span');
  r.className = 'hr';
  r.textContent = `#${fmtRank(g.rank)}`;
  const lab = document.createElement('span');
  lab.className = 'ht';
  lab.textContent = HOT_LABELS[t];
  row.append(w, bar, r, lab);
  row.setAttribute('aria-label', `${g.word}${g.hint ? ' (hint)' : ''}: rank ${fmtRank(g.rank)}, ${HOT_LABELS[t]}`);
  return row;
}

function drawHot() {
  if (S.mode !== 'hotcold') return;
  const board = $('my-board');
  const v = S.view;
  const m = me();
  const playing = v?.status === 'playing' && m && !m.done;
  let form = board.querySelector('.hot-form');
  if (!form) {
    board.innerHTML = `<form class="hot-form" autocomplete="off">
        <label class="sr-only" for="hot-input">Your word</label>
        <input id="hot-input" class="hot-input" type="text" maxlength="14" placeholder="Type any word" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="send">
        <button class="btn primary" type="submit">Guess</button>
      </form>
      <div class="hot-tools"><span class="hot-count"></span><button type="button" class="btn ghost small hot-hint">Hint</button></div>
      <div class="hot-last" aria-live="polite"></div>
      <h2 class="hot-history-title" hidden>Guess history</h2>
      <ol class="hot-list hot-history" aria-label="Your words, closest first" tabindex="0" hidden></ol>`;
    if (!$('hot-sidebar')) {
      board.closest('.arena').insertAdjacentHTML('beforeend', `<aside id="hot-sidebar" class="hot-sidebar" aria-label="Hot &amp; Cold progress and help">
          <section class="hot-panel" aria-labelledby="hot-best-title">
            <h2 id="hot-best-title">Closest guess</h2>
            <p class="hot-best-empty">Your best guess will appear here.</p>
            <ol class="hot-list small hot-best" hidden></ol>
          </section>
          <section class="hot-panel" aria-labelledby="hot-guide-title">
            <h2 id="hot-guide-title">Rank guide</h2>
            <p>Words with similar meanings rank closer to #1.</p>
            <dl class="hot-guide">
              <div class="t-found"><dt>Secret word</dt><dd>#1</dd></div>
              <div class="t-burning"><dt>Burning</dt><dd>2–10</dd></div>
              <div class="t-hot"><dt>Hot</dt><dd>11–100</dd></div>
              <div class="t-warm"><dt>Warm</dt><dd>101–500</dd></div>
              <div class="t-cool"><dt>Cool</dt><dd>501–2,000</dd></div>
              <div class="t-cold"><dt>Cold</dt><dd>2,001+</dd></div>
            </dl>
          </section>
        </aside>`);
    }
    form = board.querySelector('.hot-form');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = $('hot-input');
      const word = E.cleanHotWord(input.value);
      if (!word) { shakeRow(0); return toast('Type one word, letters only'); }
      if (!canType()) return;
      if (S.guesses.some((g) => g.word === word)) { shakeRow(0); return toast('Already guessed'); }
      S.pending = true;
      input.value = '';
      if (S.daily) dailyGuess(word);
      else send({ t: 'guess', word });
    });
    // A hint doesn't hold up typing: the server answers with the hint word or a reason
    board.querySelector('.hot-hint').addEventListener('click', (e) => {
      if (!canType()) return;
      e.currentTarget.disabled = true;
      if (S.daily) dailyGuess(null);
      else send({ t: 'hint' });
    });
  }
  const input = $('hot-input');
  input.disabled = !playing;
  form.querySelector('button').disabled = !playing;
  const hints = S.guesses.filter((g) => g.hint).length;
  const hintBtn = board.querySelector('.hot-hint');
  hintBtn.hidden = !v?.hotHints;
  hintBtn.disabled = !playing || hints >= E.HOT.maxHints;
  hintBtn.textContent = `Hint (${E.HOT.maxHints - hints} left)`;
  const typed = S.guesses.length - hints;
  const sorted = [...S.guesses].sort((a, b) => a.rank - b.rank);
  const best = sorted.find((g) => !g.hint);
  const count = board.querySelector('.hot-count');
  count.textContent = typed ? `${typed} word${typed === 1 ? '' : 's'}` : 'Your first guess can be anything';
  if (best) {
    const bestRank = document.createElement('span');
    bestRank.className = 'hot-count-best';
    bestRank.textContent = `, your best #${fmtRank(best.rank)}`;
    count.appendChild(bestRank);
  }
  // The word you just tried, big, then all your words closest first
  const last = board.querySelector('.hot-last');
  last.innerHTML = '';
  const latest = S.guesses.find((g) => g.word === S.hotLast) || S.guesses[S.guesses.length - 1];
  if (latest) {
    const box = document.createElement('ol');
    box.className = 'hot-list single';
    box.appendChild(hotRow(latest, ' latest'));
    last.appendChild(box);
  }
  const list = board.querySelector('.hot-history');
  list.replaceChildren(...sorted.map((g) => hotRow(g, g === latest ? ' now' : '')));
  list.hidden = board.querySelector('.hot-history-title').hidden = sorted.length === 0;
  const sidebar = $('hot-sidebar');
  const bestList = sidebar.querySelector('.hot-best');
  bestList.hidden = !best;
  sidebar.querySelector('.hot-best-empty').hidden = Boolean(best);
  bestList.replaceChildren(...(best ? [hotRow(best)] : []));
  const focused = document.activeElement;
  if (playing && focused !== input && focused !== list && !matchMedia('(pointer: coarse)').matches) {
    input.focus({ preventScroll: true });
  }
}

/* ---------- typing ---------- */
function canType() {
  const v = S.view;
  const m = me();
  return v && v.status === 'playing' && m && !m.done && !S.pending && (S.mode === 'ladder' || S.mode === 'hotcold' || S.guesses.length < S.attempts);
}

function pressKey(k) {
  if (!canType()) return;
  if (k === 'enter') return submit();
  if (k === 'back') {
    S.current = S.current.slice(0, -1);
    return drawCurrent();
  }
  if (/^[a-z]$/.test(k) && S.current.length < COLS) {
    S.current += k;
    drawCurrent();
  }
}

function submit() {
  if (S.current.length < COLS) {
    shakeRow(S.guesses.length);
    return toast('Not enough letters');
  }
  S.pending = true;
  if (S.daily) dailyGuess(S.current);
  else send({ t: 'guess', word: S.current });
}

/* ---------- on-screen keyboard ---------- */
function buildKeyboard() {
  S.keyState = {};
  const kb = $('keyboard');
  kb.innerHTML = '';
  const rows = ['qwertyuiop', 'asdfghjkl', ['enter', ...'zxcvbnm', 'back']];
  for (const keys of rows) {
    const row = document.createElement('div');
    row.className = 'krow';
    for (const k of keys) {
      const b = document.createElement('button');
      b.className = 'key' + (k.length > 1 ? ' wide' : '');
      b.dataset.key = k;
      b.textContent = k === 'back' ? '⌫' : k === 'enter' ? 'Enter' : k;
      if (k === 'back') b.setAttribute('aria-label', 'Delete letter');
      row.appendChild(b);
    }
    kb.appendChild(row);
  }
}

/* =========================================================
   Counts: my own letter notes. Tap a letter of a row I already sent: green, yellow, red, plain.
   Purely a visual aid in this page: never sent anywhere, kept in sessionStorage for this room and round.
   ========================================================= */
const MARK_NAMES = ['', 'right place', 'wrong place', 'not in the word'];
S.marks = {};      // "row,col" -> { m: 1..3, t: when it was tapped (a counter, so the latest tap wins) }
S.markTick = 0;
S.marksKey = '';

const marksActive = () => S.mode === 'counts' && S.view?.status === 'playing';

function forgetMarks(key) {
  if (!key) return;
  try { sessionStorage.removeItem(key); } catch {}
}
function loadMarks() {
  S.marksKey = `lettuce-marks:${S.code}:${S.roundShown}`;
  S.marks = {};
  S.markTick = 0;
  if (S.mode !== 'counts') return;
  try {
    const saved = JSON.parse(sessionStorage.getItem(S.marksKey) || 'null');
    if (saved && typeof saved === 'object') {
      for (const [k, v] of Object.entries(saved.marks || {})) {
        if (/^\d+,\d$/.test(k) && v && v.m >= 1 && v.m <= 3 && Number.isFinite(v.t)) S.marks[k] = { m: v.m, t: v.t };
      }
      S.markTick = Number(saved.tick) || 0;
    }
  } catch {}
}
function saveMarks() {
  try { sessionStorage.setItem(S.marksKey, JSON.stringify({ marks: S.marks, tick: S.markTick })); } catch {}
}

/** Paint my notes on the submitted tiles (and switch the tiles on or off), then the keyboard. */
function renderMarks() {
  if (S.mode !== 'counts') return;
  const on = marksActive();
  [...$('my-board').children].forEach((row, r) => {
    [...row.querySelectorAll('button.tile')].forEach((t, c) => {
      const submitted = r < S.guesses.length;
      const m = submitted && on ? S.marks[`${r},${c}`]?.m || 0 : 0;
      t.disabled = !(submitted && on);
      t.tabIndex = submitted && on ? 0 : -1;
      t.classList.remove('mk1', 'mk2', 'mk3');
      if (m) t.classList.add(`mk${m}`);
      if (submitted && on) {
        const letter = S.guesses[r].word[c].toUpperCase();
        t.setAttribute('aria-pressed', m ? 'true' : 'false');
        t.setAttribute('aria-label', m ? `${letter} marked ${MARK_NAMES[m]}` : `${letter} unmarked`);
        t.title = m ? `Your note: ${MARK_NAMES[m]}. Tap to change.` : 'Tap to note this letter';
      } else {
        t.removeAttribute('aria-pressed');
        t.removeAttribute('aria-label');
        t.removeAttribute('title');
      }
    });
  });
  updateKeyboard();
}

function cycleMark(r, c) {
  const k = `${r},${c}`;
  const next = ((S.marks[k]?.m || 0) + 1) % 4;
  if (next === 0) delete S.marks[k];
  else S.marks[k] = { m: next, t: ++S.markTick };
  saveMarks();
  renderMarks();
}

// Per letter: the mark from the most recently tapped tile that still has one (none left = plain key)
function letterMarks() {
  const best = {};
  for (const [k, v] of Object.entries(S.marks)) {
    const [r, c] = k.split(',').map(Number);
    const ch = S.guesses[r]?.word[c];
    if (ch && (!best[ch] || v.t > best[ch].t)) best[ch] = v;
  }
  return best;
}

$('my-board').addEventListener('mousedown', (e) => {
  if (e.target.closest('button.tile')) e.preventDefault();   // a tap on a note must not take focus from typing
});
$('my-board').addEventListener('click', (e) => {
  const t = e.target.closest('button.tile');
  if (!t || t.disabled) return;
  const row = t.parentElement;
  cycleMark([...$('my-board').children].indexOf(row), [...row.querySelectorAll('button.tile')].indexOf(t));
  // A mouse or touch tap leaves no focus behind, so Enter still sends the word; a keyboard press (detail 0) keeps it
  if (e.detail !== 0) t.blur();
});

function updateKeyboard() {
  if (S.mode === 'counts') {
    const marks = letterMarks();
    const on = marksActive();
    for (const b of $('keyboard').querySelectorAll('.key')) {
      const m = on ? marks[b.dataset.key]?.m || 0 : 0;
      b.className = 'key' + (b.dataset.key.length > 1 ? ' wide' : '') + (m ? ` mk${m}` : '');
      if (b.dataset.key.length === 1) {
        if (m) b.setAttribute('aria-label', `${b.dataset.key.toUpperCase()}, your note: ${MARK_NAMES[m]}`);
        else b.removeAttribute('aria-label');
      }
    }
    return;
  }
  // Only Classic colours the keys: Ladder never tells you which letters are right
  for (const g of S.mode === 'classic' ? S.guesses : []) {
    [...g.word].forEach((ch, i) => {
      const cls = CLASS[g.pattern[i]];
      if (!S.keyState[ch] || RANK[cls] > RANK[S.keyState[ch]]) S.keyState[ch] = cls;
    });
  }
  for (const b of $('keyboard').querySelectorAll('.key')) {
    const st = S.keyState[b.dataset.key];
    b.className = 'key' + (b.dataset.key.length > 1 ? ' wide' : '') + (st ? ` ${st}` : '');
  }
}

/* =========================================================
   Rivals (the live colour boards)
   ========================================================= */
function renderRivals(v) {
  const box = $('rivals');
  box.innerHTML = '';
  for (const p of v.players) {
    if (p.id !== S.myId) box.appendChild(rivalCard(p));
  }
}

function rivalCard(p) {
  const v = S.view;
  const card = document.createElement('div');
  card.className = `rival c${p.color}` + (p.solved ? ' solved' : '') + (p.connected ? '' : ' offline');

  const mini = document.createElement('div');
  mini.className = `mini ${v.mode}`;
  mini.setAttribute('aria-hidden', 'true');
  const rows = rowsOf(v.mode, v.attempts);
  mini.style.setProperty('--rows', String(rows));
  const seen = S.seenRows[p.id] || 0;
  if (v.mode === 'hotcold') {
    // Only their best rank goes out, never their words
    mini.classList.add('hot');
    const t = p.best ? E.temperature(p.best) : 'none';
    mini.innerHTML = `<b class="t-${t}">${p.best ? `#${fmtRank(p.best)}` : '–'}</b><span class="hbar t-${t}"><i style="width:${p.best ? Math.round(heat(p.best) * 100) : 0}%"></i></span>`;
  } else if (v.mode === 'ladder') {
    // Ladder words stay secret: five pips show how many letters of their current word match the target in place
    const row = document.createElement('div');
    row.className = 'mrow';
    for (let c = 0; c < COLS; c++) {
      const cell = document.createElement('i');
      if (p.match != null && c < p.match) cell.className = 'hit';
      row.appendChild(cell);
    }
    mini.appendChild(row);
  } else {
    for (let r = 0; r < rows; r++) {
      const row = document.createElement('div');
      const isNew = r >= seen && !reduceMotion;
      if (v.mode === 'counts') {
        const c3 = p.counts[r];
        row.className = 'mrow cnt' + (c3 && isNew ? ' new' : '');
        COUNT_KINDS.forEach((k, i) => {
          const cell = document.createElement('i');
          if (c3) {
            cell.className = k.cls;
            cell.textContent = String(c3[i]);
          }
          row.appendChild(cell);
        });
      } else {
        const pat = p.patterns[r];
        row.className = 'mrow' + (pat && isNew ? ' new' : '');
        for (let c = 0; c < COLS; c++) {
          const cell = document.createElement('i');
          if (pat) cell.className = CLASS[pat[c]];
          row.appendChild(cell);
        }
      }
      mini.appendChild(row);
    }
  }
  S.seenRows[p.id] = p.used;

  const name = document.createElement('div');
  name.className = 'rival-name';
  name.textContent = label(p.name);
  const marks = marksEl(p, { compact: true });
  if (marks) name.append(marks);

  const status = document.createElement('div');
  status.className = 'rival-status';
  status.textContent = rivalStatus(p);

  let detail = status.textContent;
  if (v.mode === 'counts' && p.counts.length) {
    const last = p.counts[p.counts.length - 1];
    detail += `. Last guess: ${last[0]} right place, ${last[1]} wrong place, ${last[2]} not in the word`;
  }
  card.setAttribute('aria-label', `${label(p.name)}: ${detail}`);
  card.append(mini, name, status);
  return card;
}

function rivalStatus(p) {
  const v = S.view;
  const n = p.used;
  if (!p.connected) return 'Disconnected';
  if (p.elsewhere) return 'On another tab or app';
  if (v.mode === 'hotcold') {
    const words = `${n} word${n === 1 ? '' : 's'}`;
    if (p.solved) return `Found it (${fmtTime(p.finishMs)})`;
    if (n === 0) return v.status === 'playing' ? 'Thinking…' : 'No guesses';
    return `Best #${fmtRank(p.best)}, ${words}${p.hints ? `, ${p.hints} hint${p.hints === 1 ? '' : 's'}` : ''}`;
  }
  if (v.mode === 'ladder') {
    if (p.solved) return `Reached it in ${n} (${fmtTime(p.finishMs)})`;
    if (p.timedOut) return `Out of time, ${n} step${n === 1 ? '' : 's'}`;
    if (p.stopped) return 'Round ended';
    if (v.status !== 'playing') return `${n} step${n === 1 ? '' : 's'}`;
    return n === 0 ? 'Thinking…' : `${n} step${n === 1 ? '' : 's'}, ${p.match} of 5 match`;
  }
  if (p.solved) return `Solved in ${n} (${fmtTime(p.finishMs)})`;
  if (p.timedOut) return 'Out of time';
  if (p.stopped) return 'Round ended';
  if (p.done) return 'Out of guesses';
  if (v.status !== 'playing') return `${n} of ${v.attempts} used`;
  return n === 0 ? 'Thinking…' : `${n} of ${v.attempts} guesses`;
}

function announceRivals(prev, v) {
  if (!prev || prev.round !== v.round) return;
  for (const p of v.players) {
    if (p.id === S.myId) continue;
    const before = prev.players.find((x) => x.id === p.id || x.name === p.name);
    if (before && !before.solved && p.solved) {
      toast(v.mode === 'ladder' ? `${label(p.name)} reached the target in ${p.used}!`
        : v.mode === 'hotcold' ? `${label(p.name)} found the word!` : `${label(p.name)} solved it in ${p.used}!`);
      sfx('rival');
    }
  }
}

/* =========================================================
   Lobby
   ========================================================= */
function renderLobby(v) {
  $('lobby-code').textContent = v.code;
  const list = $('lobby-players');
  list.innerHTML = '';
  for (const p of v.players) {
    const li = document.createElement('li');
    const dot = document.createElement('span');
    dot.className = 'dot';
    dot.style.background = `var(--p${p.color})`;
    const name = document.createElement('span');
    name.textContent = label(p.name);
    const marks = marksEl(p);
    if (marks) name.append(marks);
    let avatar = null;
    if (p.photo) {
      avatar = document.createElement('img');
      avatar.className = 'avatar';
      avatar.alt = '';
      avatar.referrerPolicy = 'no-referrer';
      avatar.onerror = () => avatar.remove();
      avatar.src = p.photo;
    }
    const tag = document.createElement('span');
    tag.className = 'tag';
    tag.textContent = [p.isHost ? 'host' : '', p.id === S.myId ? 'you' : ''].filter(Boolean).join(', ');
    li.append(dot, ...(avatar ? [avatar] : []), name, tag);
    list.appendChild(li);
  }
  if (v.players.length < MAX_PLAYERS) {
    const li = document.createElement('li');
    li.className = 'empty';
    const free = MAX_PLAYERS - v.players.length;
    li.textContent = `Waiting for friends to join (${free} more can join)`;
    list.appendChild(li);
  }

  $('host-controls').hidden = !S.isHost;
  document.querySelector('.lobby-inner').classList.toggle('host', S.isHost);
  $('lobby-wait').hidden = S.isHost;
  $('lobby-rules').textContent = settingsSummary(v);
  $('lobby-rules').hidden = S.isHost;
  $('public-state').hidden = S.isHost;
  $('public-state').innerHTML = publicLine(v);
  $('word-status').hidden = true;
  const crewLine = $('crew-status');
  crewLine.textContent = v.crew
    ? `Crew “${v.crew}”: ${v.crewStatus}`
    : S.isHost ? 'All-time scores aren’t being saved. Add a crew name to save them.' : '';
  crewLine.hidden = !crewLine.textContent;
  if (S.isHost && document.activeElement !== $('crew-input')) $('crew-input').value = v.crew || '';
  if (S.isHost) {
    $('strict-toggle').checked = v.strict;
    paintPublic(v);
    $('winrule-select').value = v.winRule;
    for (const r of document.querySelectorAll('input[name="mode"]')) r.checked = r.value === v.mode;
    $('mode-blurb').textContent = MODE_BLURBS[v.mode] || '';
    const ladder = v.mode === 'ladder';
    const hot = v.mode === 'hotcold';
    $('rule-first-text').textContent = ladder ? 'First to reach the target' : 'First to solve it';
    $('rule-fewest-text').textContent = ladder ? 'Fewest steps' : 'Fewest guesses';
    // Hot & Cold has one way to win: the closest guess when time runs out
    $('winrule-field').hidden = hot;
    $('rounds-select').value = String(v.maxRounds);
    $('attempts-field').hidden = ladder || hot;
    $('reuse-field').hidden = !ladder;
    $('reuse-select').value = String(v.ladderReuse !== false);
    $('hints-field').hidden = !hot;
    $('hints-select').value = String(v.hotHints !== false);
    $('attempts-select').value = String(v.attempts);
    $('strict-label').hidden = ladder || hot;
    // Hard mode needs revealed hints, which only Classic has
    $('hard-toggle').checked = v.hard;
    $('hard-toggle').disabled = v.mode !== 'classic';
    $('hard-label').classList.toggle('disabled', v.mode !== 'classic');
    $('hard-note').hidden = v.mode === 'classic';
    paintTimerOptions(v.mode);
    $('timer-select').value = String(E.effectiveTimer(v));
    const n = v.players.length;
    $('start-btn').textContent = n === 1 ? 'Start solo (for testing)' : `Start game with ${n} players`;
  } else {
    const host = v.players.find((p) => p.isHost);
    $('lobby-wait').textContent = `Waiting for ${host ? label(host.name) : 'the host'} to start the game.`;
  }
}

// The time limit list: Word ladder (1, 2, 3 or 5 minutes) and Hot & Cold (2, 3 or 5) always have one;
// Classic and Counts can have none. dataset.kind says which list is showing.
const timerKind = (mode) => (mode === 'ladder' || mode === 'hotcold' ? mode : 'plain');
function paintTimerOptions(mode) {
  const sel = $('timer-select');
  const kind = timerKind(mode);
  if (sel.dataset.kind === kind) return;
  sel.dataset.kind = kind;
  sel.innerHTML = '';
  for (const secs of kind === 'ladder' ? E.LADDER_TIMES : kind === 'hotcold' ? E.HOT_TIMES : E.TIMERS) {
    const o = document.createElement('option');
    o.value = String(secs);
    o.textContent = secs === 0 ? 'No timer' : `${secs / 60} minute${secs === 60 ? '' : 's'}`;
    sel.appendChild(o);
  }
}

function settingsSummary(v) {
  const rounds = v.maxRounds ? `${v.maxRounds} rounds` : 'Unlimited rounds';
  const limit = E.effectiveTimer(v);
  const timer = limit ? `${limit / 60} minute${limit === 60 ? '' : 's'} per round` : 'no timer';
  const attempts = v.mode === 'ladder' || v.mode === 'hotcold' ? '' : `, ${v.attempts} guesses`;
  const reuse = v.mode === 'ladder' ? (v.ladderReuse !== false ? ' Going back to earlier words is allowed.' : ' Words can’t be reused.')
    : v.mode === 'hotcold' ? (v.hotHints !== false ? ` Up to ${E.HOT.maxHints} hints each.` : ' No hints.') : '';
  return `${MODE_NAMES[v.mode] || 'Classic'}. ${winRules(v)[v.winRule] || ''} ${rounds}${attempts}, ${timer}.${v.hard ? ' Hard mode.' : ''}${reuse}`;
}

/* =========================================================
   Room scores (across rounds)
   ========================================================= */
function renderScores(v) {
  const html = scoresHTML(v);
  $('scoreboard-body').innerHTML = html;
  $('scores-sheet-body').innerHTML = html;
}

function esc(t) {
  return String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function scoresHTML(v) {
  return `<h3 class="scores-sub">This game</h3>${roomScoresHTML(v)}${crewScoresHTML(v)}`;
}

function crewScoresHTML(v) {
  if (!v.crew) return '';
  const head = `<h3 class="scores-sub">All time: ${esc(v.crew)}</h3>`;
  const all = v.allTime;
  if (!all || !all.players.length) return `${head}<p class="scores-empty">${esc(v.crewStatus || 'No saved rounds yet.')}</p>`;
  const here = new Map(v.players.map((p) => [p.name.toLowerCase(), p]));
  const rows = all.players
    .map((p) => ({ ...p, avg: p.solved ? p.guessSum / p.solved : null, me: here.get(p.name.toLowerCase())?.id === S.myId }))
    .sort((a, b) => b.wins - a.wins || (b.wins / b.played || 0) - (a.wins / a.played || 0) || (a.avg ?? 99) - (b.avg ?? 99));
  const body = rows.map((r) => {
    const color = here.get(r.name.toLowerCase())?.color;
    const dot = color == null ? 'var(--line)' : `var(--p${color})`;
    return `
    <tr>
      <td><span class="pname"><span class="dot" style="background: ${dot}"></span><span>${esc(label(r.name))}${r.me ? ' (you)' : ''}</span></span></td>
      <td class="wins">${r.wins}</td>
      <td>${r.played}</td>
      <td>${r.avg == null ? '–' : r.avg.toFixed(1)}</td>
      <td title="Best streak: ${r.bestStreak}">${r.streak}</td>
    </tr>`;
  }).join('');
  return `${head}
    <table class="scores">
      <thead><tr><th scope="col">Player</th><th scope="col">Wins</th><th scope="col" title="Rounds played">Played</th><th scope="col" title="Average guesses when solved">Avg</th><th scope="col" title="Current win streak (hover a number for the best)">Streak</th></tr></thead>
      <tbody>${body}</tbody>
    </table>
    <p class="scores-note">${esc(v.crewStatus || '')}</p>`;
}

function roomScoresHTML(v, withHistory = true) {
  const stats = v.stats || [];
  if (stats.length === 0) {
    return '<p class="scores-empty">Wins and times show up here once the first round ends. They add up over every round of this game.</p>';
  }
  const here = new Map(v.players.map((p) => [p.name.toLowerCase(), p]));
  const rows = stats.map((st) => ({
    ...st,
    avg: st.solved ? st.guessSum / st.solved : null,
    present: here.has(st.name.toLowerCase()) && here.get(st.name.toLowerCase()).connected,
    me: here.get(st.name.toLowerCase())?.id === S.myId,
  }));
  // Players who joined after the last round ended have no scores yet.
  for (const p of v.players) {
    if (!rows.some((r) => r.name.toLowerCase() === p.name.toLowerCase())) {
      rows.push({ name: p.name, color: p.color, played: 0, wins: 0, solved: 0, avg: null, bestMs: null, present: p.connected, me: p.id === S.myId });
    }
  }
  rows.sort((a, b) =>
    b.wins - a.wins ||
    b.solved - a.solved ||
    (a.avg ?? 99) - (b.avg ?? 99) ||
    (a.bestMs ?? 1e12) - (b.bestMs ?? 1e12));

  const body = rows.map((r) => `
    <tr class="${r.present ? '' : 'gone'}">
      <td><span class="pname"><span class="dot" style="background: var(--p${r.color})"></span><span>${esc(label(r.name))}${r.me ? ' (you)' : ''}</span>${marksHTML(here.get(r.name.toLowerCase()), { compact: true })}</span></td>
      <td class="wins">${r.wins}</td>
      <td>${r.solved}/${r.played}</td>
      <td>${r.avg == null ? '–' : r.avg.toFixed(1)}</td>
      <td>${r.bestMs == null ? '–' : fmtTime(r.bestMs)}</td>
    </tr>`).join('');

  const history = (v.history || []).slice().reverse().map((h) =>
    `<li>Round ${h.round}: <b>${esc(h.word)}</b>, ${h.winner ? `won by ${esc(label(h.winner))}` : 'nobody got it'}</li>`).join('');

  return `
    <table class="scores">
      <thead><tr><th scope="col">Player</th><th scope="col">Wins</th><th scope="col">Solved</th><th scope="col" title="Average guesses (or ladder steps) when solved">Avg</th><th scope="col" title="Fastest solve">Best</th></tr></thead>
      <tbody>${body}</tbody>
    </table>
    ${history && withHistory ? `<p class="history-title">Past words</p><ul class="history">${history}</ul>` : ''}`;
}

/* =========================================================
   Results
   ========================================================= */
function ranked(players, rule = 'first') {
  if (S.view?.mode === 'hotcold') {
    const order = E.hotOrder(players.map((p) => ({ ...p, best: p.best ?? null })));
    return [...order, ...players.filter((p) => !order.some((o) => o.id === p.id))];
  }
  // How close an unsolved player got: green tiles (Classic), the green count (Counts), letters matching the target (Ladder)
  const greens = (p) => {
    if (p.match != null) return p.match;
    if (p.counts.length) return p.counts[p.counts.length - 1][0];
    const last = p.patterns[p.patterns.length - 1] || '';
    return [...last].filter((c) => c === 'h').length;
  };
  return [...players].sort((a, b) => {
    if (a.solved !== b.solved) return a.solved ? -1 : 1;
    if (a.solved && rule === 'fewest') return a.used - b.used || a.finishMs - b.finishMs;
    if (a.solved) return a.finishMs - b.finishMs || a.used - b.used;
    return greens(b) - greens(a);
  });
}

function showResults(v) {
  const ladder = v.mode === 'ladder';
  const hot = v.mode === 'hotcold';
  $('results-sheet').classList.toggle('wide', v.mode !== 'classic');
  const word = $('results-word');
  word.innerHTML = '';
  word.classList.toggle('long', ((ladder ? v.ladder?.target : v.word) || '').length > 7);
  for (const ch of (ladder ? v.ladder?.target : v.word) || '') {
    const i = document.createElement('i');
    i.textContent = ch;
    word.appendChild(i);
  }

  const list = $('results-list');
  list.innerHTML = '';
  const order = ranked(v.players, v.winRule);
  $('results-rule').textContent = `${MODE_NAMES[v.mode]}. ${winRules(v)[v.winRule] || ''}${ladder && v.ladder ? ` Par was ${v.ladder.par}.` : ''}`;
  order.forEach((p, idx) => {
    const li = document.createElement('li');
    if (idx === 0 && (p.solved || (hot && p.best))) li.className = 'first';
    const dot = document.createElement('span');
    dot.className = 'dot';
    dot.style.background = `var(--p${p.color})`;
    const who = document.createElement('span');
    who.className = 'who';
    who.textContent = label(p.name) + (p.id === S.myId ? ' (you)' : '');
    const how = document.createElement('span');
    how.className = 'how';
    if (hot) how.textContent = p.solved ? `Found it in ${fmtTime(p.finishMs)} (${p.used} words)`
      : p.best ? `Closest #${fmtRank(p.best)} (${p.used} words)` : !p.connected ? 'Left' : 'No guesses';
    else if (p.solved) how.textContent = ladder ? `${p.used} steps in ${fmtTime(p.finishMs)}` : `${p.used}/${v.attempts} in ${fmtTime(p.finishMs)}`;
    else if (!p.connected) how.textContent = 'Left';
    else if (p.timedOut) how.textContent = ladder ? `Out of time (${p.used} steps)` : 'Out of time';
    else if (p.stopped) how.textContent = 'Round ended';
    else if (p.used === 0 && !p.done) how.textContent = 'Joined late';
    else how.textContent = ladder ? `${p.used} steps` : `X/${v.attempts}`;
    li.append(dot, who, how);
    list.appendChild(li);
  });

  const winner = order[0];
  const over = v.status === 'over';
  // Hot & Cold has a winner whenever somebody guessed at all: the closest one
  const won = hot ? Boolean(winner?.best) : Boolean(winner?.solved);
  const roundTitle = !won
    ? (ladder ? 'Nobody reached the target' : 'Nobody got it')
    : winner.id === S.myId
      ? 'You win the round!'
      : `${label(winner.name)} wins the round`;

  // Final standings when the game is over.
  $('final-block').hidden = !over;
  if (over) {
    $('final-standings').innerHTML = roomScoresHTML(v, false);
    const champ = gameWinner(v);
    $('results-title').textContent = !champ
      ? 'Game over: it’s a tie!'
      : champ.me ? 'You win the game!' : `${label(champ.name)} wins the game!`;
    const lastRound = !won ? (ladder ? 'nobody reached it' : 'nobody got it') : winner.id === S.myId ? 'you won it' : `${label(winner.name)} won it`;
    $('results-round-label').textContent = `Last round: ${lastRound}. ${ladder ? 'The target was' : 'The word was'}`;
  } else {
    $('results-title').textContent = roundTitle;
    $('results-round-label').textContent = (v.maxRounds ? `Round ${v.matchRound} of ${v.maxRounds}` : `Round ${v.matchRound}`) + (ladder ? '. The target was' : '. The word was');
  }
  renderResultBoards(v, order);
  const daily = Boolean(S.daily);
  if (daily) {
    const m = me();
    const n = m.used;
    if (hot) {
      const h = m.hints;
      $('results-title').textContent = m.solved ? `Found it in ${n} word${n === 1 ? '' : 's'}${h ? ` and ${h} hint${h === 1 ? '' : 's'}` : ''}!` : 'Not found this time';
      $('results-round-label').textContent = `Hot & Cold daily #${E.dayNumber(DAILY.day)}. The word was`;
      $('results-rule').textContent = `Ranked by fewest words (a hint counts as ${E.DAILY_HINT_COST}), then time. Gave up: by your closest word. A new word at midnight UTC.`;
    } else if (ladder) {
      $('results-title').textContent = m.solved ? `Reached it in ${n} step${n === 1 ? '' : 's'}!` : 'You didn’t reach it this time';
      $('results-round-label').textContent = `Word ladder daily #${E.dayNumber(DAILY.day)}. The target was`;
      $('results-rule').textContent = `Par ${v.ladder?.par}. Ranked by fewest steps, then time. A new ladder at midnight UTC.`;
    } else {
      $('results-title').textContent = m.solved ? `${winLine(n)} ${n}/${v.attempts}` : 'Not this time';
      $('results-round-label').textContent = `${MODE_NAMES[v.mode]} daily #${E.dayNumber(DAILY.day)}. The word was`;
      $('results-rule').textContent = `${MODE_NAMES[v.mode]}, ${v.attempts} guesses. Ranked by fewest guesses, then time. A new word at midnight UTC.`;
    }
  }
  let lb = $('daily-board');
  if (daily && !lb) {
    lb = document.createElement('div');
    lb.id = 'daily-board';
    lb.className = 'daily-board';
    lb.setAttribute('aria-live', 'polite');
    $('results-boards').before(lb);
  }
  if (lb) lb.hidden = !daily;
  $('results-list').hidden = daily;
  $('results-scores-btn').hidden = daily;
  $('results-leave-btn').textContent = daily ? 'Back to home' : 'Leave room';
  if (daily) renderDailyBoard();

  $('again-btn').hidden = !S.isHost || over;
  $('end-btn').hidden = !S.isHost || over;
  $('rematch-btn').hidden = !S.isHost || !over;
  $('newgame-btn').hidden = !S.isHost || !over;
  $('share-btn').hidden = !me() || me().used === 0;
  showMeaning(ladder ? v.ladder?.target : v.word);
  $('again-wait').hidden = S.isHost || daily;
  $('again-wait').textContent = over
    ? 'Waiting for the host to set up a new game.'
    : 'Waiting for the host to start the next round.';
  $('results').hidden = false;
}

/* ---------- Counts and Word ladder: everyone's board, revealed once the round is over ---------- */
function renderResultBoards(v, order) {
  const box = $('results-boards');
  box.innerHTML = '';
  box.hidden = v.mode === 'classic';
  if (v.mode === 'classic') return;
  const title = (text) => {
    const h = document.createElement('h3');
    h.className = 'scores-sub';
    h.textContent = text;
    return h;
  };
  if (v.mode === 'hotcold' && v.nearest?.length) {
    const near = document.createElement('div');
    near.className = 'ladder-path';
    const p = document.createElement('p');
    p.className = 'chain';
    p.textContent = v.nearest.join(', ');
    near.append(title(`Closest words to “${v.word}”`), p);
    box.appendChild(near);
  }
  if (v.mode === 'ladder' && v.ladder?.path) {
    const path = document.createElement('div');
    path.className = 'ladder-path';
    path.append(title(`One shortest way (${v.ladder.par} steps)`), chain(v.ladder.path, v.ladder.target));
    box.appendChild(path);
  }
  const whose = S.daily ? 'Your' : 'Everyone’s';
  box.appendChild(title(`${whose} ${v.mode === 'ladder' ? 'ladder' : v.mode === 'hotcold' ? 'closest words' : 'guesses'}`));
  for (const p of order) {
    if (!p.rows || !p.rows.length) continue;
    const item = document.createElement('div');
    item.className = 'result-board';
    const name = document.createElement('div');
    name.className = 'rb-name';
    name.innerHTML = `<span class="dot" style="background: var(--p${p.color})"></span>`;
    const who = document.createElement('span');
    who.textContent = label(p.name) + (p.id === S.myId ? ' (you)' : '');
    name.appendChild(who);
    item.appendChild(name);
    if (v.mode === 'hotcold') {
      const ol = document.createElement('ol');
      ol.className = 'hot-list small';
      p.rows.slice(0, 8).forEach((r) => ol.appendChild(hotRow(r)));
      item.appendChild(ol);
    } else if (v.mode === 'ladder') {
      item.appendChild(chain([v.ladder.start, ...p.rows.map((r) => r.word)], v.ladder.target));
    } else {
      for (const r of p.rows) item.appendChild(resultRow(r));
    }
    box.appendChild(item);
  }
}

/** A ladder as words joined by arrows; the target is picked out if it was reached. */
function chain(words, target) {
  const el = document.createElement('p');
  el.className = 'chain';
  words.forEach((w, i) => {
    if (i) el.append(document.createTextNode(' › '));
    const b = document.createElement('b');
    b.textContent = w;
    if (w === target && i > 0) b.className = 'reached';
    el.appendChild(b);
  });
  el.setAttribute('aria-label', words.join(', then '));
  return el;
}

/** One Counts guess with its tile colors, shown at the end of the round. */
function resultRow(r) {
  const row = document.createElement('div');
  row.className = 'rrow';
  const tiles = document.createElement('span');
  tiles.className = 'rtiles';
  [...r.word].forEach((ch, i) => {
    const t = document.createElement('i');
    t.textContent = ch;
    t.className = CLASS[r.pattern[i]];
    tiles.appendChild(t);
  });
  const [g, y, red] = E.counts(r.pattern);
  const nums = document.createElement('span');
  nums.className = 'rnums';
  nums.setAttribute('aria-label', `${g} right place, ${y} wrong place, ${red} not in the word`);
  COUNT_KINDS.forEach((k, i) => nums.appendChild(countBox(k, [g, y, red][i])));
  row.append(tiles, nums);
  return row;
}

/* ---------- word meaning (free dictionary API, no key) ---------- */
const meanings = new Map();
async function showMeaning(word) {
  const el = $('results-meaning');
  if (!word) { el.hidden = true; return; }
  const look = `https://www.google.com/search?q=define+${encodeURIComponent(word)}`;
  const render = (m) => {
    if ($('results-word').textContent.toLowerCase() !== word) return;
    el.innerHTML = m
      ? `<i>${esc(m.part)}</i> ${esc(m.text)}`
      : `<a href="${look}" target="_blank" rel="noopener">Look up “${esc(word.toUpperCase())}”</a>`;
    el.hidden = false;
  };
  if (meanings.has(word)) return render(meanings.get(word));
  el.hidden = true;
  try {
    const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`);
    const data = res.ok ? await res.json() : null;
    const first = data?.[0]?.meanings?.[0];
    const def = first?.definitions?.[0]?.definition;
    const m = def ? { part: first.partOfSpeech || '', text: def.length > 160 ? `${def.slice(0, 157)}…` : def } : null;
    meanings.set(word, m);
    render(m);
  } catch {
    render(null);
  }
}

/* ---------- share my result ---------- */
async function shareResult() {
  cloud.track('share_result');
  const v = S.view;
  const m = me();
  if (!v || !m) return;
  const roundLabel = S.daily ? `daily #${E.dayNumber(DAILY.day)}` : v.maxRounds ? `round ${v.matchRound} of ${v.maxRounds}` : `round ${v.matchRound}`;
  const time = m.solved ? ` in ${fmtTime(m.finishMs)}` : '';
  let text;
  if (v.mode === 'hotcold') {
    const typed = (m.rows || []).filter((r) => !r.hint);
    const hinted = m.hints ? ` and ${m.hints} hint${m.hints === 1 ? '' : 's'}` : '';
    const head = m.solved ? `found it in ${m.used} word${m.used === 1 ? '' : 's'}${hinted}${time}` : m.best ? `closest #${fmtRank(m.best)} in ${m.used} word${m.used === 1 ? '' : 's'}${hinted}` : 'no guesses';
    // My closest words as squares, hottest first (the words stay secret)
    const sq = { found: '🟩', burning: '🟥', hot: '🟧', warm: '🟨', cool: '🟦', cold: '⬜' };
    const line = typed.slice(0, 10).map((r) => sq[E.temperature(r.rank)]).join('');
    text = `Lettuce Party, hot & cold, ${roundLabel}: ${head}\n\n${line}`;
  } else if (v.mode === 'ladder') {
    const par = v.ladder?.par;
    const head = m.solved
      ? `reached the target in ${m.used} step${m.used === 1 ? '' : 's'} (par ${par})${time}`
      : `didn’t reach the target (${m.used} step${m.used === 1 ? '' : 's'}, par ${par})`;
    // One row per step, a green square for every letter already in the target's place (the words stay secret)
    const target = v.ladder?.target || '';
    const squares = PREFS.contrast ? '🟧' : '🟩';
    const grid = (m.rows || []).map((r) => [...r.word].map((ch, i) => (ch === target[i] ? squares : '⬛')).join('')).join('\n');
    text = `Lettuce Party, word ladder, ${roundLabel}: ${head}\n\n${grid}`;
  } else if (v.mode === 'counts') {
    const score = m.solved ? `${m.used}/${v.attempts}` : `X/${v.attempts}`;
    const boxes = PREFS.contrast ? ['🟧', '🟦', '🟥'] : ['🟩', '🟨', '🟥'];
    const grid = (m.rows || []).map((r) => E.counts(r.pattern).map((n, i) => `${boxes[i]}${n}`).join(' ')).join('\n');
    text = `Lettuce Party, counts, ${roundLabel}: ${score}${time}\n\n${grid}`;
  } else {
    const squares = PREFS.contrast ? { h: '🟧', n: '🟦', m: '⬛' } : { h: '🟩', n: '🟨', m: '⬛' };
    const score = m.solved ? `${m.patterns.length}/${v.attempts}` : `X/${v.attempts}`;
    const grid = m.patterns.map((p) => [...p].map((c) => squares[c]).join('')).join('\n');
    text = `Lettuce Party, ${S.daily ? 'classic, ' : ''}${roundLabel}${v.hard ? ' (hard)' : ''}: ${score}${time}\n\n${grid}`;
  }
  if (S.daily) text += `\n${location.origin}/lettuce-party/`;
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      await navigator.share({ text });
    } else {
      await navigator.clipboard.writeText(text);
      toast('Result copied. Paste it anywhere.');
    }
  } catch (err) {
    if (err?.name !== 'AbortError') prompt('Copy your result:', text);
  }
}

// The game winner: most round wins, then rounds solved, then fewest average guesses.
function gameWinner(v) {
  const rows = (v.stats || []).map((st) => ({ ...st, avg: st.solved ? st.guessSum / st.solved : 99 }));
  if (!rows.length) return null;
  rows.sort((a, b) => b.wins - a.wins || b.solved - a.solved || a.avg - b.avg);
  const [a, b] = rows;
  if (b && a.wins === b.wins && a.solved === b.solved && a.avg === b.avg) return null;
  if (a.wins === 0 && a.solved === 0) return null;
  const p = v.players.find((x) => x.name.toLowerCase() === a.name.toLowerCase());
  return { name: a.name, me: p?.id === S.myId };
}

/* =========================================================
   Dailies: one word per mode for everyone today (global, run by the server)
   ========================================================= */
// The server keeps the word, checks every guess and times the run (server/src/daily/lettuce.ts).
// This page plays it on the normal game screen, fed by a one-player view built from the server's answers.
const DAILY = { day: E.utcDay(), board: '', token: 0, data: null };
const dailyApi = (mode, action, body = {}) => cloud.api(`/api/lettuce-party/daily/${action}?mode=${mode}`, {
  method: 'POST', body: { name: cleanName($('name-input').value) || S.myName || 'Player', ...body },
});

function readDailySaves() {
  try { return JSON.parse(localStorage.getItem('lettuce-daily')) || {}; } catch { return {}; }
}
function saveDaily(d) {
  const all = readDailySaves();
  const today = Object.fromEntries(Object.entries(all).filter(([, v]) => v.day === d.day));
  today[d.mode] = { day: d.day, started: Boolean(d.started), done: Boolean(d.done), solved: Boolean(d.solved), used: dailyUsed(d), attempts: d.attempts, ms: d.ms, best: d.best ?? null };
  try { localStorage.setItem('lettuce-daily', JSON.stringify(today)); } catch {}
}

// Words typed (Hot & Cold: hints don't count), guesses or steps
const dailyUsed = (d) => (d.mode === 'hotcold' ? (d.hot || []).filter((g) => !g.hint).length : d.guesses.length);
const dailyRows = (d) => (d.mode === 'hotcold' ? d.hot || [] : d.guesses);

function renderDailyCard() {
  const day = E.utcDay();
  $('daily-tag').textContent = `#${E.dayNumber(day)}`;
  const saves = readDailySaves();
  $('daily-modes').innerHTML = E.DAILY_MODES.map((mode) => {
    const s = saves[mode] && saves[mode].day === day ? saves[mode] : null;
    const ladder = mode === 'ladder', hot = mode === 'hotcold';
    const result = !s || !s.done ? ''
      : ladder ? (s.solved ? `${s.used} steps` : 'didn’t reach it')
        : hot ? (s.solved ? `${s.used} words` : s.best ? `closest #${fmtRank(s.best)}` : 'gave up')
          : s.solved ? `${s.used}/${s.attempts}` : `X/${s.attempts}`;
    const note = s && s.done ? `${result} · ${fmtTime(s.ms)} ✓` : s && s.started ? 'Keep going' : ladder ? 'Fewest steps' : hot ? 'Fewest words' : `${E.DAILY_ATTEMPTS[mode]} guesses`;
    return `<button class="btn${s && s.done ? ' done' : ''}" type="button" data-daily="${mode}"><span>${MODE_NAMES[mode]}</span><small>${note}</small></button>`;
  }).join('');
}

$('daily-modes').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-daily]');
  if (b) startDaily(b.dataset.daily);
});

async function startDaily(mode) {
  const name = cleanName($('name-input').value);
  if (name) { try { localStorage.setItem('wordleparty-name', name); } catch {} }
  homeError('');
  for (const b of $('daily-modes').querySelectorAll('button')) b.disabled = true;
  try {
    let d = await dailyApi(mode, 'state');
    if (!d.started && !d.done) { d = await dailyApi(mode, 'next'); cloud.track('daily_started', { mode }); }
    if (d.error && !d.started) throw new Error(d.error);
    link.close();
    resetLocal();
    Object.assign(S, { daily: mode, myId: 'me', myName: name || 'You' });
    DAILY.token++;
    DAILY.day = d.day;
    DAILY.board = '';
    dailyShow(d, true);
    if (mode === 'hotcold') window.scrollTo(0, 0);
  } catch (err) {
    homeError(`Couldn’t open today’s ${MODE_NAMES[mode]}: ${cloud.errorText(err)}`);
  } finally {
    for (const b of $('daily-modes').querySelectorAll('button')) b.disabled = false;
  }
}

// The server's answer as the one-player room view the game screen draws
function dailyView(d) {
  const done = Boolean(d.done);
  return {
    t: 'state', code: `Daily #${E.dayNumber(d.day)}`, status: done ? 'ended' : 'playing', round: 1, matchRound: 1, maxRounds: 0,
    mode: d.mode, attempts: d.attempts, timer: 0, ladderTime: 0, hotTime: 0, winRule: 'fewest', hard: false, strict: true,
    ladderReuse: true, hotHints: true, elapsed: d.ms, word: d.word, ladder: d.ladder || null, nearest: d.nearest || null, stats: [], history: [], crew: null, crewStatus: '', public: false,
    players: [{
      id: 'me', name: S.myName, color: 0, isHost: false, connected: true, photo: '',
      used: dailyUsed(d),
      patterns: d.mode === 'classic' ? d.guesses.map((g) => g.pattern) : [],
      counts: d.mode === 'counts' ? d.guesses.map((g) => g.counts) : [],
      rows: done && d.mode === 'counts' ? d.guesses.map((g, i) => ({ word: g.word, pattern: d.patterns[i] }))
        : done && d.mode === 'ladder' ? d.guesses.map((g) => ({ word: g.word }))
          : done && d.mode === 'hotcold' ? [...(d.hot || [])].sort((a, b) => a.rank - b.rank) : null,
      match: d.mode === 'ladder' && d.ladder && d.guesses.length ? E.matchCount(d.guesses[d.guesses.length - 1].word, d.ladder.target) : null,
      best: d.mode === 'hotcold' ? d.best ?? null : null,
      hints: d.mode === 'hotcold' ? (d.hot || []).filter((g) => g.hint).length : 0,
      solved: Boolean(d.solved), done, finishMs: done ? d.ms : null, timedOut: false, stopped: Boolean(d.gaveUp),
    }],
  };
}

function dailyShow(d, redraw) {
  DAILY.data = d;
  saveDaily(d);
  applyState(dailyView(d));
  if (redraw) onMessage({ t: 'board', round: 1, mode: d.mode, attempts: d.attempts, guesses: dailyRows(d) });
}

// A word, or (word null) a Hot & Cold hint
async function dailyGuess(word) {
  const token = DAILY.token;
  const mode = S.daily;
  try {
    const d = word === null ? await dailyApi(mode, 'hint') : await dailyApi(mode, 'guess', { word });
    if (token !== DAILY.token) return;
    if (d.error) {
      onMessage({ t: 'invalid', reason: d.error === 'busy' ? 'One at a time' : d.error });
      return;
    }
    if (d.last) onMessage({ t: 'result', round: 1, ...d.last });
    else S.pending = false;
    if (d.done) cloud.track('daily_finished', { mode, solved: d.solved, guesses: dailyUsed(d) });
    // Let the last row's tiles flip before the results open
    setTimeout(() => { if (token === DAILY.token) dailyShow(d, false); }, d.done && !reduceMotion ? (mode === 'counts' ? 700 : COLS * 250 + 450) : 0);
  } catch (err) {
    if (token !== DAILY.token) return;
    onMessage({ t: 'invalid', reason: cloud.errorText(err) });
  }
}

async function renderDailyBoard() {
  const token = DAILY.token;
  const el = $('daily-board');
  if (!el) return;
  if (DAILY.board) { el.innerHTML = DAILY.board; return; }
  el.innerHTML = '<p class="muted small-note">Loading today’s leaderboard…</p>';
  let html;
  try {
    const b = await cloud.api(`/api/lettuce-party/daily/board?mode=${S.daily}`);
    const mine = b.me ? `You’re <b>#${b.me.rank}</b> of ${b.players} today.` : '';
    html = (mine ? `<p class="board-me">${mine}</p>` : '')
      + `<ol class="lb">${b.top.slice(0, 10).map((r) => `<li class="${r.me ? 'me' : ''}"><span class="rk">${r.rank}</span>`
      + `<span class="nm">${esc(r.name)}</span><span class="res">${esc(r.detail)}</span></li>`).join('')}</ol>`;
    DAILY.board = html;
  } catch {
    html = '<p class="muted small-note">Couldn’t load today’s leaderboard.</p>';
  }
  if (token === DAILY.token && $('daily-board')) $('daily-board').innerHTML = html;
}

/* =========================================================
   Screens, clock, toasts, notices
   ========================================================= */
function showScreen(name) {
  for (const s of ['home', 'lobby', 'game']) $(`screen-${s}`).hidden = s !== name;
  if (name !== 'game') {
    $('results').hidden = true;
    $('scores-sheet').hidden = true;
  }
}

function fmtTime(ms) {
  if (ms == null) return '–';
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function tickClock() {
  const v = S.view;
  if (!v || v.status === 'lobby') return;
  const m = me();
  const clock = $('game-clock');
  const limit = E.effectiveTimer(v);
  if (limit && v.status === 'playing') {
    const left = Math.max(0, limit * 1000 - (Date.now() - S.localStart));
    clock.textContent = fmtTime(left + 999);
    clock.classList.toggle('urgent', left < 10000);
    if (left < 10000 && left > 0 && S.tickedRound !== v.round) {
      S.tickedRound = v.round;
      sfx('tick');
    }
    clock.setAttribute('aria-label', 'Time left in this round');
    return;
  }
  clock.classList.remove('urgent');
  clock.setAttribute('aria-label', 'Round time');
  let ms;
  if (m && m.done) ms = m.finishMs;
  else if (v.status !== 'playing') ms = null;
  else ms = Date.now() - S.localStart;
  clock.textContent = ms == null ? '–' : fmtTime(ms);
}
setInterval(tickClock, 500);

let toastTimer;
function toast(text) {
  const el = $('toast');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 1800);
}

function showNotice(title, text) {
  $('notice-title').textContent = title;
  $('notice-text').textContent = text;
  $('notice').hidden = false;
}

function homeError(text) {
  $('home-error').textContent = text || '';
}

function setBusy(busy) {
  $('host-btn').disabled = busy;
  $('quick-btn').disabled = busy;
  $('join-btn').disabled = busy;
  $('host-btn').textContent = busy && S.isHostingAttempt ? 'Creating room…' : 'Host a private room';
  $('join-btn').textContent = busy && !S.isHostingAttempt ? 'Joining…' : 'Join room';
}

// Inside joke: JD and Junaid get a banana wherever their name is shown.
function label(name) {
  return /^(jd|junaid)( \d+)?$/i.test(String(name).trim()) ? `${name} 🍌` : name;
}

function cleanName(n) {
  return String(n || '').replace(/\s+/g, ' ').trim().slice(0, 14);
}

function resetLocal() {
  S.view = null;
  S.isHost = false;
  S.creating = false;
  S.code = null;
  S.roundShown = 0;
  S.localStartRound = 0;
  if (S.daily) { S.daily = null; DAILY.token++; renderDailyCard(); }
}

function leaveRoom() {
  link.close();
  resetLocal();
  $('notice').hidden = true;
  homeError('');
  showScreen('home');
}

/* =========================================================
   Settings: account, my stats, preferences
   ========================================================= */
function renderAccount(u) {
  for (const chip of document.querySelectorAll('.account-chip')) {
    const img = chip.querySelector('img');
    chip.querySelector('.account-label').textContent = u ? u.name.split(' ')[0] : 'Sign in';
    img.hidden = !(u && u.photo);
    if (u && u.photo) {
      img.referrerPolicy = 'no-referrer';
      img.onerror = () => { img.hidden = true; };
      img.src = u.photo;
    }
  }
  $('account-out').hidden = Boolean(u);
  $('account-in').hidden = !u;
  if (u) {
    $('account-name').textContent = u.name;
    $('account-email').textContent = u.email;
    $('account-photo').hidden = !u.photo;
    if (u.photo) {
      $('account-photo').referrerPolicy = 'no-referrer';
      $('account-photo').onerror = () => { $('account-photo').hidden = true; };
      $('account-photo').src = u.photo;
    }
    if (!$('name-input').value.trim()) $('name-input').value = u.name.split(' ')[0].slice(0, 14);
  }
}

async function openSettings() {
  $('settings-sheet').hidden = false;
  $('account-error').textContent = '';
  $('pref-sound').checked = PREFS.sound;
  $('pref-contrast').checked = PREFS.contrast;
  $('pref-analytics').checked = PREFS.analytics !== false;
  $('pref-analytics').closest('label').hidden = !cloud.analyticsConfigured();
  renderAccount(cloud.currentUser());
  loadMyStats();
}

async function loadMyStats() {
  const box = $('my-stats');
  box.innerHTML = '<p class="stats-note">Loading your stats…</p>';
  try {
    const st = await cloud.loadProfile();
    box.innerHTML = myStatsHTML(st);
  } catch (err) {
    box.innerHTML = `<p class="stats-note">${esc(cloud.errorText(err))}</p>`;
  }
}

const stat = (n, t) => `<div class="stat"><b>${n}</b><span>${t}</span></div>`;
const pct = (n, of) => (of ? `${Math.round((n / of) * 100)}%` : '–');

function myStatsHTML(st) {
  const others = st.counts.plays + st.ladder.plays;
  if (!st.games && !others) return '<p class="stats-note">Play a round and your stats will show up here.</p>';
  return [
    st.games ? classicStatsHTML(st, Boolean(others)) : '',
    st.counts.plays ? countsStatsHTML(st.counts) : '',
    st.ladder.plays ? ladderStatsHTML(st.ladder) : '',
  ].join('');
}

function classicStatsHTML(st, withTitle) {
  const avg = st.solved ? (st.guessSum / st.solved).toFixed(1) : '–';
  // The distribution shows 1 to 6 as it always did, and grows to the longest game the player has solved (up to 10)
  const last = st.dist.reduce((m, n, i) => (n > 0 ? i + 1 : m), 0);
  const dist = st.dist.slice(0, Math.max(6, last));
  const max = Math.max(1, ...dist);
  const opener = Object.entries(st.openers).sort((a, b) => b[1] - a[1])[0];
  const bars = dist.map((n, i) =>
    `<div class="dist-row"><span>${i + 1}</span><span class="dist-bar ${n === max && n > 0 ? 'top' : ''}" style="width: ${Math.max(8, (n / max) * 100)}%">${n}</span></div>`).join('');
  return `
    ${withTitle ? '<h4 class="stats-mode">Classic</h4>' : ''}
    <div class="stat-grid">
      ${stat(st.games, 'Played')}${stat(pct(st.wins, st.games), 'Rounds won')}${stat(avg, 'Avg guesses')}
      ${stat(st.streak, 'Win streak')}${stat(st.bestStreak, 'Best streak')}${stat(st.bestMs == null ? '–' : fmtTime(st.bestMs), 'Fastest')}
    </div>
    <p class="stats-note">Guesses needed when solved</p>
    <div class="dist">${bars}</div>
    ${opener ? `<p class="stats-note">Favorite opener: <b>${esc(opener[0].toUpperCase())}</b>, used ${opener[1]} time${opener[1] === 1 ? '' : 's'}</p>` : ''}`;
}

function countsStatsHTML(c) {
  return `
    <h4 class="stats-mode">Counts</h4>
    <div class="stat-grid">
      ${stat(c.plays, 'Played')}${stat(pct(c.wins, c.plays), 'Rounds won')}${stat(c.solved ? (c.guessSum / c.solved).toFixed(1) : '–', 'Avg guesses')}
      ${stat(c.wins, 'Wins')}${stat(c.solved, 'Solved')}${stat(c.fastest == null ? '–' : fmtTime(c.fastest), 'Fastest')}
    </div>`;
}

function ladderStatsHTML(l) {
  return `
    <h4 class="stats-mode">Word ladder</h4>
    <div class="stat-grid">
      ${stat(l.plays, 'Played')}${stat(pct(l.wins, l.plays), 'Rounds won')}${stat(pct(l.solved, l.plays), 'Reached target')}
      ${stat(l.solved ? (l.steps / l.solved).toFixed(1) : '–', 'Avg steps')}${stat(l.bestOver == null ? '–' : l.bestOver === 0 ? 'Par' : `+${l.bestOver}`, 'Best vs par')}${stat(l.fastest == null ? '–' : fmtTime(l.fastest), 'Fastest')}
    </div>`;
}

/* =========================================================
   Wiring
   ========================================================= */
function readName() {
  const name = cleanName($('name-input').value);
  if (!name) {
    homeError('Type your name first so your friends know who’s who.');
    $('name-input').focus();
    return null;
  }
  try { localStorage.setItem('wordleparty-name', name); } catch {}
  return name;
}

$('host-btn').addEventListener('click', () => {
  const name = readName();
  if (!name) return;
  homeError('');
  S.myName = name;
  S.isHostingAttempt = true;
  setBusy(true);
  S.creating = true;
  link.host(false);
});

// Quick Play: a public room that's waiting for players, or a new public one
$('quick-btn').addEventListener('click', async () => {
  const name = readName();
  if (!name) return;
  homeError('');
  S.myName = name;
  S.isHostingAttempt = false;
  setBusy(true);
  try {
    const code = await quickPlay('lettuce-party');
    if (code) link.join(code);
    else { S.creating = true; link.host(true); }
  } catch (err) {
    setBusy(false);
    homeError(err.message);
  }
});

$('join-btn').addEventListener('click', () => {
  const name = readName();
  if (!name) return;
  const code = $('code-input').value.trim().toUpperCase();
  if (!/^[A-Z]{4}$/.test(code)) {
    homeError('Room codes are 4 letters. Ask the host for theirs.');
    $('code-input').focus();
    return;
  }
  homeError('');
  S.myName = name;
  S.isHostingAttempt = false;
  setBusy(true);
  link.join(code);
});

$('code-input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') $('join-btn').click();
});
$('code-input').addEventListener('input', (e) => {
  e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, '');
});

$('copy-link-btn').addEventListener('click', async () => {
  const url = `${location.origin}${location.pathname}?room=${S.code}`;
  try {
    await navigator.clipboard.writeText(url);
    toast('Invite link copied');
  } catch {
    prompt('Copy this invite link:', url);
  }
});

$('strict-toggle').addEventListener('change', (e) => {
  if (S.isHost) hostSettings({ strict: e.target.checked });
});

$('winrule-select').addEventListener('change', (e) => {
  if (S.isHost) hostSettings({ winRule: e.target.value });
});

wirePublic(send);
$('crew-btn').addEventListener('click', () => S.isHost && hostSetCrew($('crew-input').value));
$('crew-input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') $('crew-btn').click();
});
// Apply the crew as soon as the host leaves the field, so a typed name is never forgotten.
$('crew-input').addEventListener('change', () => {
  if (!S.isHost) return;
  const typed = $('crew-input').value.replace(/\s+/g, ' ').trim();
  if (typed !== (S.view?.crew || '')) hostSetCrew(typed);
});

$('start-btn').addEventListener('click', () => S.isHost && hostStartGame());
$('rematch-btn').addEventListener('click', () => S.isHost && hostStartGame());
$('share-btn').addEventListener('click', shareResult);
$('hard-toggle').addEventListener('change', (e) => {
  if (S.isHost) hostSettings({ hard: e.target.checked });
});
for (const b of document.querySelectorAll('[data-open-settings]')) b.addEventListener('click', openSettings);
$('settings-close-btn').addEventListener('click', () => ($('settings-sheet').hidden = true));
$('signin-btn').addEventListener('click', async () => {
  $('account-error').textContent = '';
  $('signin-btn').disabled = true;
  try {
    await cloud.signIn();
    loadMyStats();
  } catch (err) {
    console.warn('Sign-in failed', err);
    $('account-error').textContent = cloud.errorText(err);
  } finally {
    $('signin-btn').disabled = false;
  }
});
$('signout-btn').addEventListener('click', async () => {
  try { await cloud.signOut(); } catch (err) { $('account-error').textContent = cloud.errorText(err); }
});
$('pref-sound').addEventListener('change', (e) => { PREFS.sound = e.target.checked; savePrefs(); if (PREFS.sound) sfx('rival'); });
$('pref-contrast').addEventListener('change', (e) => { PREFS.contrast = e.target.checked; savePrefs(); });
$('pref-analytics').addEventListener('change', (e) => { PREFS.analytics = e.target.checked; savePrefs(); cloud.setAnalyticsEnabled(PREFS.analytics); });
$('again-btn').addEventListener('click', () => S.isHost && send({ t: 'next' }));
$('end-btn').addEventListener('click', () => S.isHost && send({ t: 'endGame' }));
$('newgame-btn').addEventListener('click', () => S.isHost && send({ t: 'lobby' }));
$('endround-btn').addEventListener('click', () => {
  if (S.isHost && confirm('End this round now for everyone? Anyone still guessing won’t get the word.')) send({ t: 'endRound' });
});
$('results-leave-btn').addEventListener('click', () => leaveRoom());
let giveUpArmed = 0;
$('giveup-btn').addEventListener('click', async () => {
  const btn = $('giveup-btn');
  if (!S.daily) return;
  if (!giveUpArmed) {
    btn.textContent = 'Tap again to give up';
    giveUpArmed = setTimeout(() => { giveUpArmed = 0; btn.textContent = 'Give up'; }, 4000);
    return;
  }
  clearTimeout(giveUpArmed);
  giveUpArmed = 0;
  btn.textContent = 'Give up';
  const token = DAILY.token;
  try {
    const d = await dailyApi(S.daily, 'giveup');
    if (token === DAILY.token && !d.error) dailyShow(d, false);
  } catch (err) {
    toast(cloud.errorText(err));
  }
});
for (const id of ['rounds-select', 'timer-select', 'attempts-select']) {
  $(id).addEventListener('change', () => {
    if (!S.isHost || !S.view) return;
    const patch = { maxRounds: Number($('rounds-select').value) };
    const kind = $('timer-select').dataset.kind;
    if (kind === 'ladder') patch.ladderTime = Number($('timer-select').value);
    else if (kind === 'hotcold') patch.hotTime = Number($('timer-select').value);
    else Object.assign(patch, { timer: Number($('timer-select').value), attempts: Number($('attempts-select').value) });
    hostSettings(patch);
  });
}
for (const r of document.querySelectorAll('input[name="mode"]')) {
  r.addEventListener('change', (e) => {
    if (S.isHost && e.target.checked) hostSettings({ mode: e.target.value });
  });
}

$('leave-btn').addEventListener('click', () => leaveRoom());
// The ✕ in the game bar, like the other games: no confirm, same leave path as the lobby and results links
$('quit-btn').addEventListener('click', () => leaveRoom());
$('reuse-select').addEventListener('change', (e) => {
  if (S.isHost) hostSettings({ ladderReuse: e.target.value === 'true' });
});
$('hints-select').addEventListener('change', (e) => {
  if (S.isHost) hostSettings({ hotHints: e.target.value === 'true' });
});

$('see-boards-btn').addEventListener('click', () => {
  S.resultsClosedRound = S.view?.round || 0;
  $('results').hidden = true;
});
$('results-btn').addEventListener('click', () => S.view && showResults(S.view));
$('notice-btn').addEventListener('click', leaveRoom);

$('scores-btn').addEventListener('click', () => ($('scores-sheet').hidden = false));
$('scores-close-btn').addEventListener('click', () => ($('scores-sheet').hidden = true));
$('results-scores-btn').addEventListener('click', () => {
  S.resultsClosedRound = S.view?.round || 0;
  $('results').hidden = true;
  $('scores-sheet').hidden = false;
});

$('keyboard').addEventListener('click', (e) => {
  const b = e.target.closest('.key');
  if (b) pressKey(b.dataset.key);
});

document.addEventListener('keydown', (e) => {
  if ($('screen-game').hidden || !$('results').hidden || !$('notice').hidden || !$('scores-sheet').hidden || !$('settings-sheet').hidden) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target instanceof HTMLInputElement) return;
  if (S.mode === 'hotcold') {
    if (/^[a-zA-Z]$/.test(e.key) && $('hot-input') && !$('hot-input').disabled) $('hot-input').focus();
    return;
  }
  const onNote = e.target instanceof HTMLElement && e.target.matches('button.tile');
  // Enter or Space on a focused note cycles that note; typing a letter or Backspace hands the keys back to the word
  if (onNote && (e.key === 'Enter' || e.key === ' ')) return;
  if (onNote && (e.key === 'Backspace' || /^[a-zA-Z]$/.test(e.key))) e.target.blur();
  if (e.key === 'Enter') { e.preventDefault(); pressKey('enter'); }
  else if (e.key === 'Backspace') pressKey('back');
  else if (/^[a-zA-Z]$/.test(e.key)) pressKey(e.key.toLowerCase());
});


/* ---------- start-up ---------- */
(function init() {
  try {
    const saved = localStorage.getItem('wordleparty-name');
    if (saved) $('name-input').value = saved;
  } catch {}

  const room = new URLSearchParams(location.search).get('room');
  if (room && /^[A-Za-z]{4}$/.test(room)) {
    $('code-input').value = room.toUpperCase();
    markInvite(room.toUpperCase());
    ($('name-input').value ? $('join-btn') : $('name-input')).focus();
  }
  buildKeyboard();
  renderDailyCard();
  showScreen('home');
  savePrefs();
  cloud.onUser((u) => {
    renderAccount(u);
    if (u && !$('settings-sheet').hidden) loadMyStats();   // e.g. the guest's stats just merged into the account
  });
  cloud.mountDeleteData($('delete-data'), { btnClass: 'btn ghost small', onDone: () => renderAccount(cloud.currentUser()) });
  cloud.initAnalytics(PREFS.analytics !== false);
  cloud.restore();
})();

// Blur the game while the player is on another tab or app during a round (shared/integrity.js)
installCurtain(() => !$('screen-game').hidden && S.view?.status === 'playing');
