// The Liar's Numbers questions with their 👍 / 👎 from players, worst first.
//   node scripts/numbers-ratings.mjs            (live database; needs `npx wrangler login`)
//   node scripts/numbers-ratings.mjs --local    (the local dev database)
// Votes are stored by question id (made from the wording). A question that was reworded or deleted shows
// as "(not in the deck any more)".
import { execFileSync } from 'node:child_process';
import { QUESTIONS } from '../server/src/data/liar-numbers.js';

const where = process.argv.includes('--local') ? '--local' : '--remote';
const sql = `SELECT item, SUM(vote = 1) AS up, SUM(vote = -1) AS down FROM item_votes
             WHERE game = 'the-liar:numbers' GROUP BY item`;
const raw = execFileSync('npx', ['wrangler', 'd1', 'execute', 'office-games', where, '--json', '--command', sql], { encoding: 'utf8' });
const rows = JSON.parse(raw)[0]?.results ?? [];
const byId = new Map(QUESTIONS.map((x) => [x.id, x]));

const list = rows.map((r) => ({ ...r, q: byId.get(r.item) })).sort((a, b) => (a.up - a.down) - (b.up - b.down) || b.down - a.down);
if (!list.length) console.log('No ratings yet.');
for (const r of list) {
  const text = r.q ? `${r.q.q}  [${r.q.band} · ${r.q.topic}]` : `(not in the deck any more) ${r.item}`;
  console.log(`👍 ${String(r.up).padStart(3)}  👎 ${String(r.down).padStart(3)}  ${text}`);
}
console.log(`\n${list.length} rated of ${QUESTIONS.length} questions.`);
