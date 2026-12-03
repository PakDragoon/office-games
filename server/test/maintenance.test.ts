import { describe, expect, it } from 'vitest';
import { env } from 'cloudflare:test';
import type { Env } from '../src/env';
import { maintenanceGate, maintenanceOn } from '../src/maintenance';

const base = env as unknown as Env;
const on = (extra: Partial<Env> = {}): Env => ({ ...base, MAINTENANCE: '1', ...extra });
const req = (path: string, headers: Record<string, string> = {}) => new Request(`https://play.test${path}`, { headers });

describe('maintenance switch', () => {
  it('is off unless MAINTENANCE says so', () => {
    expect(maintenanceOn({ ...base, MAINTENANCE: undefined })).toBe(false);
    expect(maintenanceOn({ ...base, MAINTENANCE: '0' })).toBe(false);
    for (const v of ['1', 'true', 'ON', ' yes ']) expect(maintenanceOn({ ...base, MAINTENANCE: v })).toBe(true);
    expect(maintenanceGate(req('/'), { ...base, MAINTENANCE: '0' })).toBeNull();
  });

  it('closes pages, the API and room sockets', async () => {
    const page = maintenanceGate(req('/lowball/'), on({ MAINTENANCE_MESSAGE: 'Back by <3 pm>' }))!;
    expect(page.status).toBe(503);
    expect(page.headers.get('Retry-After')).toBe('300');
    expect(page.headers.get('Cache-Control')).toBe('no-store');
    const html = await page.text();
    expect(html).toContain('Back in a bit');
    expect(html).toContain('Back by &lt;3 pm&gt;');

    const api = maintenanceGate(req('/api/lowball/rooms'), on())!;
    expect(api.status).toBe(503);
    expect(await api.json()).toMatchObject({ code: 'maintenance' });

    const ws = maintenanceGate(req('/lowball/ws?create=1', { Upgrade: 'websocket' }), on())!;
    expect(ws.status).toBe(503);
  });

  it('lets a browser with the key in, and only with the right key', () => {
    const key = 'open-sesame';
    expect(maintenanceGate(req('/'), on())!.status).toBe(503);
    // No key configured: ?bypass does nothing
    expect(maintenanceGate(req('/?bypass=anything'), on())!.status).toBe(503);

    const login = maintenanceGate(req('/lowball/?bypass=open-sesame&x=1'), on({ MAINTENANCE_KEY: key }))!;
    expect(login.status).toBe(302);
    expect(login.headers.get('Location')).toBe('/lowball/?x=1');
    expect(login.headers.get('Set-Cookie')).toContain('og_maintenance_bypass=open-sesame');
    expect(login.headers.get('Set-Cookie')).toContain('HttpOnly');

    expect(maintenanceGate(req('/', { Cookie: 'a=b; og_maintenance_bypass=open-sesame' }), on({ MAINTENANCE_KEY: key }))).toBeNull();
    expect(maintenanceGate(req('/', { Cookie: 'og_maintenance_bypass=wrong-sesame' }), on({ MAINTENANCE_KEY: key }))!.status).toBe(503);
    expect(maintenanceGate(req('/?bypass=wrong'), on({ MAINTENANCE_KEY: key }))!.status).toBe(503);

    const out = maintenanceGate(req('/?bypass=off'), on({ MAINTENANCE_KEY: key }))!;
    expect(out.status).toBe(302);
    expect(out.headers.get('Set-Cookie')).toContain('Max-Age=0');
  });
});
