// Auld World - the daily valley (T08). One valley a day, the same for every player: the date (UTC) gives the seed, and the seed gives the
// houses, the peoples at the table and the ground. Small board, Mid, fog on, a fair start, every rival at the match level: nothing of the
// player's own Skirmish setup reaches it. The best time to conquest is kept per day in the browser (no server: online boards are T17).
// Pure helpers with an injectable store (no DOM), so the rules tests can check them. The rules never read the store; the match only carries
// its day (game.daily) so the end card can book the result once.
import { MAP_SIZES, seatPeoples } from './config.js';

export const DAILY_KEY = 'auld-world.daily';
export const DAILY_KEEP = 30;   // days of results kept; older ones are dropped
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

export const isDay = (s) => typeof s === 'string' && DAY_RE.test(s);
// the day a date falls on, in UTC, so a player in Edinburgh and one in Cairo share the same valley
export function dayKey(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}
// 27 Dec 2026
export function dayLabel(day) {
  if (!isDay(day)) return String(day);
  const [y, m, d] = day.split('-').map(Number);
  return `${d} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1]} ${y}`;
}
// FNV-1a over the day: a seed from 1 to 1e9, the same in every browser
export function daySeed(day) {
  let h = 0x811c9dc5;
  for (const c of 'auld-daily:' + day) { h ^= c.charCodeAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return (h % 1e9) + 1;
}
// what the day deals: 3 to 5 houses on the small board, Mid, fog on; the peoples seated from the seed (the player's people too)
export function dailySetup(day) {
  const seed = daySeed(day);
  return { seed, houses: 3 + (seed % 3), size: MAP_SIZES.small, diff: 'mid', fog: true, ai: true, order: seatPeoples('random', seed), levels: [], handicap: 'fair', tutorial: false, daily: day };
}

// the kept results, cleaned day by day: { [day]: { wins, falls, best (seconds or null) } }; anything damaged gives nothing for that day
export function cleanDaily(raw) {
  const out = {}, o = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const n = (v) => (Number.isFinite(+v) && +v >= 0 ? Math.floor(+v) : 0);
  for (const day of Object.keys(o).filter(isDay).sort().slice(-DAILY_KEEP)) {
    const r = o[day] && typeof o[day] === 'object' ? o[day] : {};
    const best = r.best != null && Number.isFinite(+r.best) && +r.best > 0 ? Math.round(+r.best) : null;
    out[day] = { wins: n(r.wins), falls: n(r.falls), best };
  }
  return out;
}
export function loadDaily(store) {
  try { const s = store && store.getItem(DAILY_KEY); return s ? cleanDaily(JSON.parse(s)) : {}; } catch { return {}; }
}
// book one ended daily match: a win with a time, or a fall. Returns { rec, newBest, kept } (kept: false when the browser refused)
export function recordDaily(store, day, result, time) {
  const all = loadDaily(store);
  const rec = all[day] || { wins: 0, falls: 0, best: null };
  let newBest = false;
  if (result === 'victory') { rec.wins++; const t = Math.max(1, Math.round(time)); if (rec.best == null || t < rec.best) { newBest = true; rec.best = t; } }
  else rec.falls++;
  all[day] = rec;
  let kept = false;
  try { if (store) { store.setItem(DAILY_KEY, JSON.stringify(cleanDaily(all))); kept = true; } } catch { kept = false; }
  return { rec, newBest, kept };
}

export const clock = (s) => `${Math.floor(s / 60)} min ${String(Math.floor(s % 60)).padStart(2, '0')} s`;
// the menu's line under the Daily valley button
export function dailyNote(all, day) {
  const s = dailySetup(day), r = all[day];
  const head = `${dayLabel(day)}: ${s.houses} houses on the small board, Mid.`;
  if (!r || (!r.wins && !r.falls)) return `${head} Not yet tried.`;
  const tries = r.wins + r.falls;
  return `${head} ${r.best != null ? `Your best: conquered in ${clock(r.best)}` : 'Not yet conquered'} (${tries} ${tries === 1 ? 'try' : 'tries'}).`;
}
// days in a row up to and including `day` with a win, read from the kept results
export function dailyStreak(all, day) {
  let n = 0; const d = new Date(day + 'T00:00:00Z');
  for (;;) { const k = dayKey(d); if (all[k]?.wins > 0) { n++; d.setUTCDate(d.getUTCDate() - 1); } else break; }
  return n;
}
