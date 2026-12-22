// Auld World - sacred sites in words (T82). UI only: the rules live in game.js (placeShrines, updateShrines), the rivals' guard in ai.js.
import { HOUSES, SHRINE, PLAYER } from './config.js';

// what a house can say of a site: who holds it (word every house hears), whether it is contested or being taken (only where its eyes are now)
export function shrineWords(g, s, team = PLAYER) {
  const live = !g.fogOn || g.vis[team][Math.floor(s.y) * g.W + Math.floor(s.x)] === 1;
  const who = (t) => (t === team ? 'you' : HOUSES[t]?.short || g.players[t]?.name || 'a house');
  const holder = s.holder >= 0 ? `held by ${who(s.holder)}` : 'free';
  const state = !live ? '' : s.contest ? 'contested' : s.who >= 0 && s.who !== s.holder && s.prog > 0 ? `${who(s.who) === 'you' ? 'you are' : `${who(s.who)} is`} taking it (${Math.round(s.prog * 100)}%)` : s.holder >= 0 && s.prog < 1 ? `${who(s.holder) === 'you' ? 'you are' : `${who(s.holder)} is`} being driven off (${Math.round(s.prog * 100)}%)` : '';
  return { name: g.shrineName(s), holder, state, mine: s.holder === team, live };
}
// the sites a house has found, nearest its seat first
export function shrineRows(g, team = PLAYER) {
  const seat = g.seatOf(team);
  return (g.shrines || []).filter((s) => !g.fogOn || g.wasSeen(team, s.x, s.y))
    .map((s) => ({ s, d: seat ? Math.round(Math.hypot(s.x - seat.x, s.y - seat.y)) : 0, ...shrineWords(g, s, team) }))
    .sort((a, b) => a.d - b.d || a.s.id - b.s.id);
}
// the tooltip over a site on the field
export function shrineTip(g, s, team = PLAYER) {
  const w = shrineWords(g, s, team);
  return `<b>Sacred site: ${w.name.replace(/^the /, 'The ')}</b><br>${w.holder}${w.state ? ` · ${w.state}` : ''}<br>${shrineRule()}`;
}
// how a site is held and what it gives, in one line (the tooltip and the Council's section title)
export function shrineRule() {
  return `Soldiers, recruits, scouts or the king of one house alone within ${SHRINE.r} tiles take it in ${SHRINE.take} s (a held one is freed first); two houses there hold it in contest. The holder draws ${Math.round(SHRINE.coin * 60)} coin a minute from pilgrims and its villages within ${SHRINE.near} tiles grow loyal. It wins nothing on its own.`;
}
