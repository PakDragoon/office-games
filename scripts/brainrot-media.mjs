// Deployment takes data only. Never execute SQL supplied by a media host.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const limit = 32 * 1024 * 1024;

export function prepareMedia(rows, pack) {
  const statements = [];
  for (const { id, kind, present } of rows) {
    if (present) continue;
    const data = pack[id];
    if (!/^[a-f0-9]{16}$/.test(id) || !['sounds', 'photos'].includes(kind) ||
        typeof data !== 'string' || !data.length || data.length > 95000) {
      throw Error('Missing or invalid ' + kind + ' asset ' + id);
    }
    const bytes = Buffer.from(data, 'base64');
    if (bytes.toString('base64') !== data || createHash('sha256').update(bytes).digest('hex').slice(0, 16) !== id) {
      throw Error('Media checksum failed for ' + id);
    }
    statements.push(`INSERT OR REPLACE INTO brainrot_media(id,kind,data) VALUES ('${id}','${kind}','${data}');`);
  }
  return statements;
}

async function download(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:') throw Error();
    const response = await fetch(url, { signal: AbortSignal.timeout(90000) });
    if (!response.ok || !response.body) throw Error();
    let length = 0;
    const chunks = [];
    for await (const chunk of response.body) {
      length += chunk.length;
      if (length > limit) throw Error();
      chunks.push(chunk);
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    // Fetch errors may contain signed query parameters.
    throw Error('Could not read the private media JSON. Check BRAINROT_MEDIA_URL.');
  }
}

async function sync() {
  const [target, file] = process.argv.slice(2);
  if (!(target === '--local' && file || target === '--remote' && !file)) {
    throw Error('Expected --local <media.json> or --remote');
  }
  const { BRAINROT_MEDIA_URL, ...env } = process.env;
  const execute = (...args) => execFileSync(process.execPath, [
    'node_modules/wrangler/bin/wrangler.js', 'd1', 'execute', 'office-games', target, '--json', ...args,
  ], { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024, env });
  const inventory = () => JSON.parse(execute('--command', `
    WITH expected(id, kind) AS (
      SELECT clip, 'sounds' FROM brainrot_clips WHERE active = 1
      UNION ALL SELECT photo, 'photos' FROM brainrot_clips WHERE active = 1
    )
    SELECT e.id, e.kind, m.id IS NOT NULL AS present FROM expected e
    LEFT JOIN brainrot_media m ON m.id = e.id AND m.kind = e.kind
  `))[0].results;
  const rows = inventory();
  if (!rows.length) throw Error('Apply the quiz migrations before syncing.');
  if (rows.every(row => row.present)) {
    console.log('All ' + rows.length + ' assets already present.');
    return;
  }
  if (target === '--remote' && !BRAINROT_MEDIA_URL) {
    throw Error('Set BRAINROT_MEDIA_URL to the approved private media JSON before deploying.');
  }
  const pack = file ? JSON.parse(readFileSync(file, 'utf8')) : await download(BRAINROT_MEDIA_URL);
  const statements = prepareMedia(rows, pack);
  const dir = mkdtempSync(join(tmpdir(), 'brainrot-'));
  try {
    const path = join(dir, 'import.sql');
    writeFileSync(path, statements.join('\n'), { mode: 0o600 });
    execute('--file', path);
    if (inventory().some(row => !row.present)) throw Error('Media import incomplete.');
    console.log('Imported ' + statements.length + ' assets. All ' + rows.length + ' present.');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await sync();
}
