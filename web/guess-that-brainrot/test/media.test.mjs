import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { prepareMedia } from '../../../scripts/brainrot-media.mjs';

const id = createHash('sha256').update('abc').digest('hex').slice(0, 16);
const rows = [{ id, kind: 'sounds', present: 0 }];
assert.equal(prepareMedia(rows, { [id]: 'YWJj' }).length, 1);
assert.deepEqual(prepareMedia([{ ...rows[0], present: 1 }], {}), []);
for (const bad of [undefined, '', 'eHl6', "YWJj'); DROP TABLE brainrot_media; --", 'A'.repeat(100000)]) {
  assert.throws(() => prepareMedia(rows, { [id]: bad }));
}
