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

/** Is this browser driven by automation software? */
export const automated = () => {
  try { return navigator.webdriver === true; } catch { return false; }
};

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

/**
 * Keep the visible fair-play notices on the page: if one is removed (Inspect Element), its words
 * changed, or it's hidden (an attribute, an inline style, a stylesheet rule), put it back as it was.
 * Only ever restores the text; nobody is flagged for it (ad blockers can hide notices by themselves).
 * Checks at once when its parent or the notice itself changes, and every second for anything else.
 * shown(el): whether the page itself wants that notice visible right now (default: always); when
 * it doesn't, its text is still kept but hiding it is left alone.
 */
export function keepNotices(selector, shown = () => true) {
  const kept = [...document.querySelectorAll(selector)].map((el) => ({
    el, parent: el.parentElement, next: el.nextSibling, html: el.outerHTML, text: el.textContent, ours: '',
  }));
  if (!kept.length) return;
  const fresh = (k) => {
    const t = document.createElement('template');
    t.innerHTML = k.html;
    return t.content.firstElementChild;
  };
  const check = () => {
    for (const k of kept) {
      // Gone: a new copy back where it was (or at the end of its section, if its neighbour went too)
      if (!k.el.isConnected) {
        const el = fresh(k);
        const parent = k.parent && k.parent.isConnected ? k.parent : null;
        if (!parent) continue;
        if (k.next && k.next.parentNode === parent) parent.insertBefore(el, k.next); else parent.appendChild(el);
        k.el = el;
        k.ours = '';
        watch(k);
        continue;
      }
      const el = k.el;
      if (el.textContent !== k.text) el.textContent = k.text;
      const original = fresh(k);
      if (el.className !== original.className) el.className = original.className;
      if (el.hasAttribute('hidden')) el.removeAttribute('hidden');
      // Any inline style that isn't our own override goes (font-size 0, off-screen, ...)
      const style = el.getAttribute('style') || '';
      if (style && style !== k.ours) { el.removeAttribute('style'); k.ours = ''; }
      // A stylesheet rule hiding it: override it on the element itself (only when needed, so this settles)
      if (!shown(el)) { if (k.ours) { el.removeAttribute('style'); k.ours = ''; } continue; }
      const cs = getComputedStyle(el);
      if (cs.display === 'none') el.style.setProperty('display', 'block', 'important');
      if (cs.visibility !== 'visible') el.style.setProperty('visibility', 'visible', 'important');
      if (Number(cs.opacity) < 0.5) el.style.setProperty('opacity', '1', 'important');
      k.ours = el.getAttribute('style') || '';
    }
  };
  const obs = new MutationObserver(() => check());
  const watch = (k) => {
    if (k.parent) obs.observe(k.parent, { childList: true });
    obs.observe(k.el, { attributes: true, childList: true, characterData: true, subtree: true });
  };
  kept.forEach(watch);
  setInterval(check, 1000);
}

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
  if (p.automated) html += `<span class="fair-cheat${compact ? ' fair-compact' : ''}" tabindex="0" role="note" aria-label="Cheater. ${esc(CHEAT_TIP)}" data-fair-tip="Cheater: ${esc(CHEAT_TIP)}">🤖<span class="fair-word"> Cheater</span></span>`;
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
