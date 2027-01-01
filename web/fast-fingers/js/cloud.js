// Sign-in and saved stats for Fast Fingers. Sign-in is shared by every game on this site
// (../../shared/cloud.js); room race stats are written by the server at the end of each race.
// A finished practice paragraph is reported to the server too (my own stats only, never a leaderboard).
import { api } from '../../shared/cloud.js';

export { api };

export {
  getUser, restore, onUser, signIn, signOutUser, errorText, analyticsConfigured, initAnalytics, setAnalyticsEnabled, track, mountDeleteData,
} from '../../shared/cloud.js';

/** My Fast Fingers stats from the server (practice runs included); bests saved in this browser before still count. */
export async function getMyStats() {
  const { stats } = await api('/api/me/stats?game=fast-fingers');
  const n = (k) => stats[k] || 0;
  let practiceBest = 0;
  try { practiceBest = Math.max(0, ...Object.values(JSON.parse(localStorage.getItem('fastfingers.best')) || {})); } catch { /* nothing saved */ }
  return {
    bestWpm: Math.max(n('bestWpm'), practiceBest), games: n('games'), wins: n('wins'), solos: n('solos'), chars: n('chars'),
    dailies: n('dailies'), bestDaily: n('bestDaily'), streak: n('streak'), bestStreak: n('bestStreak'),
  };
}

let passages = null;
/** Every paragraph, for practice (asked for once per visit). */
export async function getPassages() {
  passages ||= fetch('/api/fast-fingers/passages').then(async (r) => {
    const list = r.ok ? (await r.json()).passages : null;
    if (!list?.length) throw new Error(`no paragraphs (${r.status})`);
    return list;
  });
  try {
    return await passages;
  } catch (err) {
    passages = null;   // try again next time
    throw err;
  }
}

/** Report one finished practice paragraph (characters typed and the time it took). */
export const savePractice = (chars, ms) => api('/api/fast-fingers/practice', { method: 'POST', body: { chars, ms } });
