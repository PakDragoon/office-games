// Fair-play signs (server: server/src/core/integrity.ts), in Lettuce Party, Melon Burst, Rotten,
// A to Zap and Fast Fingers for now.
// - A browser that reports navigator.webdriver (driven by automation software) gets a Cheater badge
//   and its results are never saved. Normal browsers never report it.
// - While a round is on, everyone sees who is on another tab or app. No penalty: it's just shown.
//   Notifications (Slack, Teams) don't take focus, so they don't count; a click away under 2 s doesn't either.
// - While a round is on, the moment the page loses focus the game is blurred until the player clicks back
//   (installCurtain). It spoils some screenshots (the Windows Snipping Tool takes focus) and keeps the
//   board out of view while typing into another app. A deterrent, not a lock: browsers can't block screenshots.

const GRACE_MS = 2000;

/** Does this browser report being driven by automation software (Playwright, Selenium, Puppeteer)? */
export const webdriver = () => {
  try { return navigator.webdriver === true; } catch { return false; }
};

/* ---------- Claude in Chrome ----------
 * While the Claude in Chrome agent controls a tab it adds a Stop button to the page,
 * <div id="claude-agent-stop-container">, and removes it when it's done (reported by CHEQ and
 * Verisoul, Nov 2026). Any element whose id starts with "claude-agent-" counts, except the
 * style block "claude-agent-animation-styles": that one stays after the agent finishes, so it
 * may only mean Claude did something else in this tab earlier. Names can change with an update. */
const AGENT_PREFIX = 'claude-agent-';
const AGENT_IGNORE = new Set(['claude-agent-animation-styles']);
let agentSeen = false;
const agentListeners = [];

const isAgentEl = (n) => n instanceof Element && n.id.startsWith(AGENT_PREFIX) && !AGENT_IGNORE.has(n.id);

function sawAgent() {
  if (agentSeen) return;
  agentSeen = true;
  for (const f of agentListeners) { try { f(); } catch { /* keep telling the others */ } }
}

function lookForAgent() {
  for (const root of [document.documentElement, document.body]) {
    if (root && [...root.children].some(isAgentEl)) { sawAgent(); return; }
  }
}

// Watch the top of the page only (the agent adds its button straight to <body>): cheap, even while
// Fast Fingers repaints every frame.
(function watchForAgent() {
  try {
    lookForAgent();
    const obs = new MutationObserver((records) => {
      if (agentSeen) return;
      for (const r of records) for (const n of r.addedNodes) if (isAgentEl(n)) { sawAgent(); return; }
    });
    obs.observe(document.documentElement, { childList: true });
    if (document.body) obs.observe(document.body, { childList: true });
    else addEventListener('DOMContentLoaded', () => { lookForAgent(); obs.observe(document.body, { childList: true }); });
  } catch { /* no DOM (tests) */ }
})();

/** Has the Claude in Chrome agent controlled this tab since it was opened? */
export const agentDriven = () => agentSeen;
/** Call f once when the agent is first seen (straight away if it already has been). */
export function onAgent(f) {
  if (agentSeen) f(); else agentListeners.push(f);
}

/** Either sign: results from this tab are never saved. */
export const automated = () => webdriver() || agentSeen;

/**
 * Report leaving the game (another tab, another app, the address bar...) and coming back.
 * send(away) is called on changes only. Returns { resync() } for after a (re)join: the server
 * starts every seat as "here".
 */
export function trackFocus(send) {
  let sent = false;
  let timer = 0;
  const away = () => document.hidden || !document.hasFocus();
  function check() {
    if (away()) {
      if (sent || timer) return;
      timer = setTimeout(() => {
        timer = 0;
        if (away() && !sent) { sent = true; send(true); }
      }, GRACE_MS);
    } else {
      clearTimeout(timer);
      timer = 0;
      if (sent) { sent = false; send(false); }
    }
  }
  document.addEventListener('visibilitychange', check);
  window.addEventListener('blur', check);
  window.addEventListener('focus', check);
  return {
    resync() {
      clearTimeout(timer);
      timer = 0;
      sent = false;
      check();
    },
  };
}

/**
 * Blur the game whenever the page loses focus or is hidden while isLive() says a round is on.
 * Instant (no grace), so it's up before a snipping tool's capture where the OS lets us. Clicking it comes back.
 */
export function installCurtain(isLive) {
  injectStyle();
  const el = document.createElement('div');
  el.className = 'fair-curtain';
  el.hidden = true;
  el.setAttribute('role', 'status');
  el.innerHTML = '<div class="fair-curtain-box"><b>The game is hidden while you’re away</b><span>Click here to come back</span></div>';
  document.body.appendChild(el);
  const live = () => { try { return Boolean(isLive()); } catch { return false; } };
  const check = () => {
    const show = (document.hidden || !document.hasFocus()) && live();
    if (el.hidden === show) el.hidden = !show;
  };
  window.addEventListener('blur', check);
  window.addEventListener('focus', check);
  document.addEventListener('visibilitychange', check);
  el.addEventListener('pointerdown', () => { try { window.focus(); } catch {} el.hidden = true; });
  setInterval(check, 400);   // a round that starts or ends while the player is away
}

const AGENT_TIP = 'Claude in Chrome (an AI agent) was controlling this player’s page during the game. '
  + 'They can play, but their results don’t count towards stats, daily boards or crew scores.';
const CHEAT_TIP = 'This browser is being controlled by automation software (it reports navigator.webdriver), '
  + 'the kind used by bots, testing tools and AI agents. They can play, but their results don’t count '
  + 'towards stats, daily boards or crew scores.';
const AWAY_TIP = 'Switched to another tab or app during this round.';

const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/**
 * The badges for one player from the view (`automated`, `elsewhere`), as HTML. Empty when there are none.
 * compact: for tight spots: 👀 without words, and on phones 🤖 without "Cheater".
 */
export function marksHTML(p, { compact = false } = {}) {
  if (!p) return '';
  injectStyle();
  let html = '';
  const tip = p.agent ? AGENT_TIP : CHEAT_TIP;
  if (p.automated) html += `<span class="fair-cheat${compact ? ' fair-compact' : ''}" tabindex="0" role="note" aria-label="Cheater. ${esc(tip)}" data-fair-tip="Cheater: ${esc(tip)}">🤖<span class="fair-word"> Cheater</span></span>`;
  if (p.elsewhere) html += `<span class="fair-away" tabindex="0" role="note" aria-label="${esc(AWAY_TIP)}" data-fair-tip="${esc(AWAY_TIP)}">👀${compact ? '' : ' Other tab/app'}</span>`;
  return html;
}

/** The same badges as elements, for code that builds names with textContent. */
export function marksEl(p, opts) {
  const html = marksHTML(p, opts);
  if (!html) return null;
  const span = document.createElement('span');
  span.className = 'fair-marks';
  span.innerHTML = html;
  return span;
}

/* ---------- Look and the tooltip (one floating box, so lists that clip overflow can't cut it) ---------- */

let styled = false;
function injectStyle() {
  if (styled) return;
  styled = true;
  const css = document.createElement('style');
  css.textContent = `
.fair-marks { display: inline-flex; gap: 4px; vertical-align: middle; margin-left: 4px; }
.fair-cheat, .fair-away {
  display: inline-flex; align-items: center; gap: 3px; vertical-align: middle; margin-left: 4px;
  font-family: inherit; font-weight: 700; font-size: 0.68rem; line-height: 1; letter-spacing: 0.02em; padding: 3px 6px; border-radius: 999px;
  white-space: nowrap; cursor: help; text-transform: none;
}
.fair-marks > .fair-cheat, .fair-marks > .fair-away { margin-left: 0; }
.fair-cheat { background: #c62828; color: #fff; }
.fair-away { background: #ffe9a8; color: #5b4300; }
@media (prefers-color-scheme: dark) { .fair-away { background: #5b4a12; color: #ffe9a8; } }
.fair-cheat .fair-word { white-space: pre; }
/* Tight spots on phones (lanes, side lists): just the robot; the tooltip still says Cheater */
@media (max-width: 560px) { .fair-compact .fair-word { display: none; } }
.fair-cheat, .fair-away, .fair-marks { flex-shrink: 0; }
.fair-cheat:focus-visible, .fair-away:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
.fair-curtain {
  position: fixed; inset: 0; z-index: 9998; display: grid; place-items: center; padding: 16px; cursor: pointer;
  background: rgba(128, 128, 140, 0.55); backdrop-filter: blur(22px) saturate(0.6); -webkit-backdrop-filter: blur(22px) saturate(0.6);
}
.fair-curtain[hidden] { display: none; }
.fair-curtain-box {
  display: grid; gap: 4px; text-align: center; padding: 16px 20px; border-radius: 14px; max-width: 320px;
  background: #1d1d1f; color: #fff; font: 500 0.95rem/1.35 system-ui, sans-serif; box-shadow: 0 10px 30px rgba(0,0,0,.3);
}
.fair-curtain-box span { color: #c9c9d1; font-size: 0.85rem; }
.fair-tip {
  position: fixed; z-index: 9999; max-width: min(300px, calc(100vw - 24px)); padding: 8px 10px;
  border-radius: 8px; background: #1d1d1f; color: #fff; font: 500 0.8rem/1.35 system-ui, sans-serif;
  box-shadow: 0 6px 20px rgba(0,0,0,.25); pointer-events: none;
}`;
  document.head.appendChild(css);
  wireTips();
}

function wireTips() {
  let tip = null;
  let shown = null;
  // Lists are redrawn when the room changes: a badge that vanished takes its tooltip with it
  const follow = () => {
    if (!shown) return;
    if (!shown.isConnected) { hide(); return; }
    requestAnimationFrame(follow);
  };
  const show = (el) => {
    const first = !shown;
    shown = el;
    if (first) requestAnimationFrame(follow);
    if (!tip) {
      tip = document.createElement('div');
      tip.className = 'fair-tip';
      tip.setAttribute('aria-hidden', 'true');
      document.body.appendChild(tip);
    }
    tip.textContent = el.dataset.fairTip;
    tip.hidden = false;
    const r = el.getBoundingClientRect();
    const t = tip.getBoundingClientRect();
    const left = Math.max(12, Math.min(innerWidth - t.width - 12, r.left + r.width / 2 - t.width / 2));
    const top = r.top - t.height - 8 >= 8 ? r.top - t.height - 8 : r.bottom + 8;
    tip.style.left = `${left}px`;
    tip.style.top = `${top}px`;
  };
  function hide() { shown = null; if (tip) tip.hidden = true; }
  const target = (e) => (e.target instanceof Element ? e.target.closest('[data-fair-tip]') : null);
  document.addEventListener('mouseover', (e) => { const el = target(e); if (el) show(el); });
  document.addEventListener('mouseout', (e) => { if (target(e)) hide(); });
  document.addEventListener('focusin', (e) => { const el = target(e); if (el) show(el); else hide(); });
  document.addEventListener('focusout', (e) => { if (target(e)) hide(); });
  // Phones: a tap focuses the badge (tabindex), a tap anywhere else closes it
  document.addEventListener('click', (e) => { const el = target(e); if (el) { el.focus(); show(el); } else hide(); });
  addEventListener('scroll', hide, true);
}
