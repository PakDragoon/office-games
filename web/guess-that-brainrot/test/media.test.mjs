import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { downloadR2, prepareMedia } from '../../../scripts/brainrot-media.mjs';

const id = createHash('sha256').update('abc').digest('hex').slice(0, 16);
const rows = [{ id, kind: 'sounds', present: 0 }];
assert.equal(prepareMedia(rows, { [id]: 'YWJj' }).length, 1);
assert.deepEqual(prepareMedia([{ ...rows[0], present: 1 }], {}), []);
for (const bad of [undefined, '', 'eHl6', "YWJj'); DROP TABLE brainrot_media; --", 'A'.repeat(100000)]) {
  assert.throws(() => prepareMedia(rows, { [id]: bad }));
}

const credentials = {
  CLOUDFLARE_ACCOUNT_ID: 'a'.repeat(32), R2_ACCESS_KEY_ID: 'testid', R2_SECRET_ACCESS_KEY: 'testsecret',
};
const pack = downloadR2(credentials, (bin, args, options) => {
  assert.equal(bin, 'curl');
  assert.equal(args.at(-1), 'https://' + 'a'.repeat(32) + '.r2.cloudflarestorage.com/office-games-media/Brainrot-Media-v4.json');
  assert.equal(args[args.indexOf('--aws-sigv4') + 1], 'aws:amz:auto:s3');
  assert.ok(!JSON.stringify([args, options.env]).includes('testsecret'));
  assert.equal(options.input, 'user = "testid:testsecret"\n');
  return JSON.stringify({ [id]: 'YWJj' });
});
assert.equal(prepareMedia(rows, pack).length, 1);
assert.throws(() => downloadR2({ ...credentials, R2_SECRET_ACCESS_KEY: '' }), /R2_SECRET_ACCESS_KEY/);
assert.throws(() => downloadR2(credentials, () => 'invalid JSON'), /Could not load/);
assert.throws(() => downloadR2(credentials, () => { throw Error('testsecret'); }), e => !e.message.includes('testsecret'));
