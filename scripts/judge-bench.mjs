// How fair is Leonardo? Marks a fixed set of doodles with the game's own judge code on the live models and counts
// how often the drawing that should win does. Run it before and after any change to core/judge.ts or aiMark.
//
//   node --experimental-transform-types scripts/judge-bench.mjs [--mood savage|strict] [--runs 2] [--words lightning,cat] [--kinds simple,detailed] [--sheet dir] [--json file]
//
// Needs a Cloudflare token with Workers AI (CLOUDFLARE_API_TOKEN, or added by the session's proxy) and spends the
// same daily allowance as the live game: about 7 units a drawing, 72 drawings a run and mood (HANDOFF §31).
import { mkdirSync, writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { join } from 'node:path';
import { DOODLES, PAIRS } from './judge-doodles.mjs';
import * as E from '../web/leonardo-da-cringey/js/engine.js';

const arg = (name, fallback) => { const i = process.argv.indexOf('--' + name); return i > 0 ? process.argv[i + 1] : fallback; };
const moods = arg('mood', 'savage,strict').split(',');
const runs = Number(arg('runs', 1));
const only = arg('words', '');
const words = only ? only.split(',') : Object.keys(DOODLES);

// The Worker's own files, run as they are: Node reads TypeScript, it only needs the missing ".ts"
registerHooks({ resolve: (name, context, next) => next(/^\.\.?\/.*\/?[\w-]+$/.test(name) && !/\.\w+$/.test(name) ? name + '.ts' : name, context) });
const J = { ...(await import('../server/src/core/judge.ts')), ...(await import('../server/src/core/png.ts')) };

const sheet = arg('sheet', '');
if (sheet) {
  mkdirSync(sheet, { recursive: true });
  for (const w of words) for (const [kind, strokes] of Object.entries(DOODLES[w])) writeFileSync(join(sheet, `${w}-${kind}.png`), await J.png(strokes));
  if (process.argv.includes('--draw-only')) process.exit(0);
}

const headers = { 'content-type': 'application/json', ...(process.env.CLOUDFLARE_API_TOKEN ? { authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}` } : {}) };
const api = 'https://api.cloudflare.com/client/v4/accounts';
const account = process.env.CLOUDFLARE_ACCOUNT_ID ?? (await (await fetch(api, { headers })).json()).result?.[0]?.id;
if (!account) throw new Error('No Cloudflare account: set CLOUDFLARE_API_TOKEN');
const AI = { async run(model, input) {
  const res = await fetch(`${api}/${account}/ai/run/${model}`, { method: 'POST', headers, body: JSON.stringify(input) });
  const body = await res.json();
  if (!res.ok || !body.success) throw new Error(`${res.status} ${JSON.stringify(body.errors).slice(0, 200)}`);
  return body.result;
} };

const kinds = arg('kinds', 'simple,detailed,sloppy,dotty,wrong,scribble').split(',');
const jobs = [];
for (const mood of moods) for (let run = 0; run < runs; run++) for (const word of words) kinds.forEach((kind, i) => jobs.push({ mood, run, word, kind, i }));
let failed = 0;
await Promise.all(Array.from({ length: 8 }, async () => {
  for (let job; (job = jobs.find((j) => !j.taken));) {
    job.taken = true;
    const styles = job.mood === 'strict' ? J.STRICT_STYLES : J.SAVAGE_STYLES;
    try {
      job.v = await J.judgeArt({ AI }, job.mood, job.word, DOODLES[job.word][job.kind], styles[(job.i + job.run * 3) % styles.length]);
      job.mark = E.aiMark(job.v, job.v.bribe);
    } catch (err) {
      failed++;
      console.error(job.word, job.kind, String(err).slice(0, 160));
    }
  }
}));

const mean = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
for (const mood of moods) {
  console.log(`\n== ${mood} ==`);
  const of = (word, kind) => jobs.filter((j) => j.mood === mood && j.word === word && j.kind === kind && j.v);
  for (const word of words) {
    console.log(word.padEnd(10), kinds.map((k) => `${k} ${(mean(of(word, k).map((j) => j.mark)) / 10).toFixed(1)}`).join('  '));
  }
  let right = 0, all = 0;
  for (const [better, worse, why] of PAIRS) {
    let ok = 0, n = 0;
    const gaps = [];
    for (const word of words) for (const a of of(word, better)) for (const b of of(word, worse)) if (a.run === b.run) {
      n++; gaps.push(a.mark - b.mark);
      if (a.mark > b.mark) ok++;
    }
    if (!n) continue;
    right += ok; all += n;
    console.log(`${why.padEnd(38)} ${ok}/${n}  average gap ${(mean(gaps) / 10).toFixed(1)}`);
  }
  console.log(`FAIRNESS ${Math.round((100 * right) / all)}% (${right}/${all})`);
}
if (failed) console.log(`${failed} drawings got no answer`);
const file = arg('json', '');
if (file) writeFileSync(file, JSON.stringify(jobs, null, 1));
