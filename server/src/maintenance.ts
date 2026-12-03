import type { Env } from './env';

/**
 * Maintenance switch. Set the Worker variable MAINTENANCE to "1" in the Cloudflare dashboard
 * (Workers & Pages → play → Settings → Variables and Secrets) and every visitor gets the "back soon" page;
 * set it to "0" (or delete it) to reopen. wrangler.jsonc has keep_vars, so deploys leave it alone.
 *
 * Optional:
 * - MAINTENANCE_MESSAGE: one line shown on the page ("Adding a new game, back by 3 pm").
 * - MAINTENANCE_KEY (secret): open https://play.orcavalley.com/?bypass=<key> once and that browser can use
 *   the site as normal while it is closed (a cookie, until the browser closes). ?bypass=off forgets it.
 *
 * Games already running are not stopped: their sockets are already open. New rooms, joins and API calls are refused.
 */

const BYPASS_COOKIE = 'og_maintenance_bypass';

export function maintenanceOn(env: Env): boolean {
  return /^(1|true|on|yes)$/i.test((env.MAINTENANCE || '').trim());
}

/** A Response that closes the site, or null to carry on as normal. */
export function maintenanceGate(request: Request, env: Env): Response | null {
  const url = new URL(request.url);
  const key = env.MAINTENANCE_KEY || '';
  const asked = url.searchParams.get('bypass');

  if (asked === 'off') {
    url.searchParams.delete('bypass');
    return redirect(url, `${BYPASS_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`);
  }
  if (!maintenanceOn(env)) return null;
  if (key && asked !== null && safeEqual(asked, key)) {
    url.searchParams.delete('bypass');
    return redirect(url, `${BYPASS_COOKIE}=${encodeURIComponent(key)}; Path=/; HttpOnly; Secure; SameSite=Lax`);
  }
  if (key && safeEqual(readCookie(request, BYPASS_COOKIE), key)) return null;

  const headers = { 'Cache-Control': 'no-store', 'Retry-After': '300' };
  const path = url.pathname;
  if (path.startsWith('/api/')) {
    return new Response(JSON.stringify({ error: 'maintenance', code: 'maintenance' }), {
      status: 503,
      headers: { ...headers, 'Content-Type': 'application/json' },
    });
  }
  if (request.headers.get('Upgrade') === 'websocket' || path.endsWith('/ws')) {
    return new Response('Down for maintenance', { status: 503, headers });
  }
  return new Response(request.method === 'HEAD' ? null : page(env.MAINTENANCE_MESSAGE), {
    status: 503,
    headers: { ...headers, 'Content-Type': 'text/html; charset=utf-8' },
  });
}

function redirect(url: URL, cookie: string): Response {
  return new Response(null, {
    status: 302,
    headers: { Location: url.pathname + url.search, 'Set-Cookie': cookie, 'Cache-Control': 'no-store' },
  });
}

function readCookie(request: Request, name: string): string {
  for (const part of (request.headers.get('Cookie') || '').split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) {
      try {
        return decodeURIComponent(v.join('='));
      } catch {
        return '';
      }
    }
  }
  return '';
}

function safeEqual(a: string, b: string): boolean {
  if (!a || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function page(message?: string): string {
  const note = (message || '').trim();
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="light dark">
<meta name="robots" content="noindex">
<title>Back soon · Office games</title>
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect width='32' height='32' rx='7' fill='%231b1e3a'/><rect x='6' y='6' width='9' height='9' rx='2' fill='%233e9b5e'/><rect x='17' y='6' width='9' height='9' rx='2' fill='%23ffffff'/><rect x='6' y='17' width='9' height='9' rx='2' fill='%235b9cf8'/><rect x='17' y='17' width='9' height='9' rx='2' fill='%23e0566e'/></svg>">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400;12..96,700;12..96,800&display=swap" rel="stylesheet">
<style>
  :root {
    --bg: #e9ecf7; --surface: #ffffff; --ink: #1b1e3a; --muted: #5d6285; --line: #c4c9e3;
    --green: #3e9b5e; --white: #ffffff; --blue: #5b9cf8; --red: #e0566e;
    --shadow: 0 1px 0 rgba(27, 30, 58, 0.04), 0 18px 40px -26px rgba(27, 30, 58, 0.4);
    --font: "Bricolage Grotesque", "Segoe UI", system-ui, -apple-system, sans-serif;
  }
  @media (prefers-color-scheme: dark) {
    :root {
      --bg: #0e0f12; --surface: #15171b; --ink: #e8e9ec; --muted: #8d919b; --line: #2a2d33;
      --green: #4fb477; --white: #e8e9ec; --shadow: 0 1px 0 rgba(0, 0, 0, 0.3), 0 18px 40px -26px rgba(0, 0, 0, 0.9);
    }
  }
  * { box-sizing: border-box; }
  html, body { height: 100%; }
  body {
    margin: 0; display: grid; place-items: center; padding: 24px 16px;
    background: var(--bg); color: var(--ink); font-family: var(--font); text-align: center;
  }
  main {
    width: 100%; max-width: 440px; padding: 40px 28px 32px; border-radius: 22px;
    background: var(--surface); border: 1px solid var(--line); box-shadow: var(--shadow);
  }
  .logo { display: grid; grid-template-columns: repeat(2, 30px); gap: 7px; justify-content: center; margin-bottom: 26px; }
  .logo i { width: 30px; height: 30px; border-radius: 8px; animation: hop 2.4s ease-in-out infinite; }
  .logo i:nth-child(1) { background: var(--green); }
  .logo i:nth-child(2) { background: var(--white); border: 1px solid var(--line); animation-delay: .15s; }
  .logo i:nth-child(3) { background: var(--blue); animation-delay: .45s; }
  .logo i:nth-child(4) { background: var(--red); animation-delay: .3s; }
  @keyframes hop { 0%, 60%, 100% { transform: none; } 30% { transform: translateY(-8px) rotate(-6deg); } }
  @media (prefers-reduced-motion: reduce) { .logo i { animation: none; } }
  h1 { margin: 0 0 10px; font-size: clamp(28px, 7vw, 36px); font-weight: 800; letter-spacing: -0.02em; line-height: 1.1; }
  p { margin: 0; color: var(--muted); font-size: 17px; line-height: 1.5; }
  .note { margin-top: 18px; padding: 12px 14px; border-radius: 12px; background: var(--bg); color: var(--ink); font-size: 16px; }
  button {
    margin-top: 26px; padding: 12px 22px; border: 0; border-radius: 999px; cursor: pointer;
    background: var(--ink); color: var(--surface); font: 700 16px var(--font);
  }
  button:focus-visible { outline: 3px solid var(--blue); outline-offset: 3px; }
  small { display: block; margin-top: 14px; color: var(--muted); font-size: 13px; }
</style>
</head>
<body>
<main>
  <div class="logo" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
  <h1>Back in a bit</h1>
  <p>We're giving Office games a quick tune-up. Grab a coffee, we'll be ready for your next break.</p>
  ${note ? `<p class="note">${escapeHtml(note)}</p>` : ''}
  <button type="button" onclick="location.reload()">Try again</button>
  <small>This page checks again by itself every minute.</small>
</main>
<script>
  setInterval(function () {
    fetch(location.href, { method: 'HEAD', cache: 'no-store' })
      .then(function (r) { if (r.status !== 503) location.reload(); })
      .catch(function () {});
  }, 60000);
</script>
</body>
</html>`;
}
