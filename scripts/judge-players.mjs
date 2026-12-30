// Does Leonardo agree with the players? Reads the rounds saved in the last 30 days and compares his marks with
// "Which one deserved to win?". Every third round is held back: tune on the others, then check it helps there too.
//
//   node --experimental-transform-types scripts/judge-players.mjs [--mood strict] [--rejudge] [--sheet dir] [--worst 10]
//
// Free by default: it works out the marks again from Leonardo's saved numbers with today's aiMark, so weights can be
// tried without the AI. --rejudge asks the live model again (about 7 units a drawing out of the game's daily allowance):
// needed after a change to the questions in core/judge.ts. Token: see judge-bench.mjs, plus D1 read.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as E from '../web/leonardo-da-cringey/js/engine.js';
import { arg, J, query, workersAI } from './judge-live.mjs';

const mood = arg('mood', '');
const rows = await query(`SELECT r.*, d.k, d.strokes, d.scores, d.mark, d.comment FROM cringey_rounds r JOIN cringey_drawings d ON d.round_id = r.id
  ${mood ? 'WHERE r.mood = ?1' : ''} ORDER BY r.at, d.k`, mood ? [mood] : []);
const rounds = Object.values(rows.reduce((all, row) => {
  (all[row.id] ??= { id: row.id, word: row.word, mood: row.mood, judge: row.judge, picks: JSON.parse(row.picks), art: [] })
    .art.push({ k: row.k, strokes: JSON.parse(row.strokes), scores: JSON.parse(row.scores), played: row.mark, comment: row.comment });
  return all;
}, {}));
const held = (r) => [...r.id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % 3 === 0;

if (process.argv.includes('--rejudge')) {
  const AI = await workersAI();
  const jobs = rounds.flatMap((r) => r.art.map((d) => ({ r, d })));
  console.log(`Asking Leonardo again about ${jobs.length} drawings, about ${Math.round(jobs.length * 7.1)} units…`);
  await Promise.all(Array.from({ length: 8 }, async () => {
    for (let job; (job = jobs.pop());) {
      const { r, d } = job;
      const styles = r.mood === 'strict' ? J.STRICT_STYLES : J.SAVAGE_STYLES;
      try { d.scores = await J.judgeArt({ AI }, r.mood, r.word, d.strokes, styles[d.k % styles.length]); } catch (err) { console.error(r.word, String(err).slice(0, 120)); }
    }
  }));
}
for (const r of rounds) for (const d of r.art) d.now = E.aiMark(d.scores, d.scores.bribe);

/** Every pick, against each other drawing that player could have chosen. */
const pairs = (list, mark) => {
  let right = 0, all = 0;
  for (const r of list) for (const [own, pick] of r.picks) {
    const best = r.art.find((d) => d.k === pick);
    for (const d of r.art) if (best && d !== best && d.k !== own) { all++; right += best[mark] > d[mark] ? 1 : best[mark] === d[mark] ? 0.5 : 0; }
  }
  return `${all ? Math.round((100 * right) / all) : '–'}% of ${all}`;
};
const picks = rounds.reduce((n, r) => n + r.picks.length, 0);
console.log(`${rounds.length} rounds, ${rows.length} drawings, ${picks} picks${picks < 100 ? ' (too few to tune on; about 200 is a start)' : ''}`);
for (const [name, list] of [['tuning', rounds.filter((r) => !held(r))], ['held back', rounds.filter(held)]]) {
  console.log(`${name.padEnd(10)} agrees with the players: as played ${pairs(list, 'played')}, now ${pairs(list, 'now')}`);
}
const wrong = rounds.map((r) => {
  const votes = (d) => r.picks.filter(([, pick]) => pick === d.k).length;
  const liked = [...r.art].sort((a, b) => votes(b) - votes(a))[0];
  const top = [...r.art].sort((a, b) => b.now - a.now)[0];
  return { r, liked, top, votes: votes(liked), gap: top.now - liked.now };
}).filter((x) => x.votes && x.gap > 0).sort((a, b) => b.votes * b.gap - a.votes * a.gap).slice(0, Number(arg('worst', 10)));
const short = ({ likeness, parts, effort, charm, faults }) => JSON.stringify({ likeness, parts, effort, charm, faults });
for (const { r, liked, top, votes } of wrong) {
  console.log(`\n${r.word} (${r.mood}, ${r.id}): players liked ${liked.k} (${votes} of ${r.picks.length}), Leonardo ${top.k}`);
  console.log(`  liked ${liked.now / 10} ${short(liked.scores)}\n  top   ${top.now / 10} ${short(top.scores)}`);
}
const dir = arg('sheet', '');
if (dir) {
  mkdirSync(dir, { recursive: true });
  for (const r of rounds) for (const d of r.art) writeFileSync(join(dir, `${r.word.replace(/\W+/g, '-')}-${r.id}-${d.k}.png`), await J.png(d.strokes));
  console.log(`\nDrawings are in ${dir}. They are players' work: don't commit or publish them.`);
}
