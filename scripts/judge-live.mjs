// Shared by judge-bench.mjs and judge-players.mjs: the game's own judge code, the live models and the live database.
import { registerHooks } from 'node:module';

export const arg = (name, fallback) => { const i = process.argv.indexOf('--' + name); return i > 0 ? process.argv[i + 1] : fallback; };

// The Worker's own files, run as they are: Node reads TypeScript, it only needs the missing ".ts"
registerHooks({ resolve: (name, context, next) => next(/^\.\.?\//.test(name) && !/\.\w+$/.test(name) ? name + '.ts' : name, context) });
export const J = { ...(await import('../server/src/core/judge.ts')), ...(await import('../server/src/core/png.ts')) };

const api = 'https://api.cloudflare.com/client/v4/accounts';
const headers = { 'content-type': 'application/json', ...(process.env.CLOUDFLARE_API_TOKEN ? { authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}` } : {}) };
let account = process.env.CLOUDFLARE_ACCOUNT_ID;
async function post(path, body) {
  account ??= (await (await fetch(api, { headers })).json()).result?.[0]?.id;
  if (!account) throw new Error('No Cloudflare account: set CLOUDFLARE_API_TOKEN');
  const res = await fetch(`${api}/${account}${path}`, { method: 'POST', headers, body: JSON.stringify(body) });
  const answer = await res.json();
  if (!res.ok || !answer.success) throw new Error(`${res.status} ${JSON.stringify(answer.errors).slice(0, 200)}`);
  return answer.result;
}
export const workersAI = async () => ({ run: (model, input) => post(`/ai/run/${model}`, input) });
const DATABASE = '7b743791-f8bd-439c-b4c9-f7f6ccd1ac28';   // office-games, as in wrangler.jsonc
export const query = async (sql, params = []) => (await post(`/d1/database/${DATABASE}/query`, { sql, params }))[0].results;
