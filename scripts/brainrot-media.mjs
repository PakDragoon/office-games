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

// curl signs a single GET against R2's S3 endpoint. Pass credentials over stdin,
// never in the URL, command line, inherited environment or error output.
export function downloadR2({ CLOUDFLARE_ACCOUNT_ID: account, R2_ACCESS_KEY_ID: key, R2_SECRET_ACCESS_KEY: secret }, run = execFileSync) {
  if (!/^[a-f0-9]{32}$/i.test(account ?? '')) throw Error('Invalid CLOUDFLARE_ACCOUNT_ID.');
  if (!/^[a-zA-Z0-9]+$/.test(key ?? '') || !/^[a-zA-Z0-9+/_=-]+$/.test(secret ?? '')) {
    throw Error('Configure R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY for the private media bucket.');
  }
  const object = 'office-games-media/Brainrot-Media-v4.json';
  const url = `https://${account}.r2.cloudflarestorage.com/${object}`;
  try {
    const body = run('curl', [
      '--disable', '--silent', '--fail', '--max-time', '90', '--max-filesize', String(limit),
      '--aws-sigv4', 'aws:amz:auto:s3', '--config', '-', url,
    ], {
      env: { PATH: process.env.PATH }, maxBuffer: limit, encoding: 'utf8',
      input: `user = "${key}:${secret}"\n`,
    });
    return JSON.parse(body);
  } catch {
    throw Error(`Could not load ${object} from R2. Check the object path, JSON and read-only credentials.`);
  }
}

function sync() {
  const [target, file] = process.argv.slice(2);
  if (!(target === '--local' && file || target === '--remote' && !file)) {
    throw Error('Expected --local <media.json> or --remote');
  }
  const { R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, ...env } = process.env;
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
  const pack = file ? JSON.parse(readFileSync(file, 'utf8')) : downloadR2({
    CLOUDFLARE_ACCOUNT_ID: env.CLOUDFLARE_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY,
  });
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
  sync();
}
