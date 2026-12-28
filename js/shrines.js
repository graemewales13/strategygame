// Auld World - sacred sites and relics in words (T82, T96). UI only: the rules live in game.js (placeShrines, updateShrines, placeRelics,
// updateRelics), the rivals' guard and fetch in ai.js.
import { HOUSES, SHRINE, RELIC, PLAYER, BUILDINGS, UNITS } from './config.js';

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

// ---- T96: relics
// how a relic is found, borne and housed, and what it gives, in one line (the tooltip and the Council's section title)
export function relicRule() {
  return `A soldier, recruit, scout or the king who comes within ${RELIC.pick} tiles of a relic lying free takes it up and bears it slowly home to the nearest finished keep or temple of his house (by himself when idle). Housed, it brings ${Math.round(RELIC.coin * 60)} coin a minute from pilgrims for as long as the building stands; a bearer slain drops it, a hall razed spills it, a hall taken keeps it for its new house. It wins nothing on its own.`;
}
// what a house can say of a relic: where it is and whose (null: it knows nothing of it). A relic borne is seen by all; one lying free only on
// ground the house has seen; one housed only in its own buildings or a building its eyes have found.
export function relicWords(g, r, team = PLAYER) {
  const who = (t) => (t === team ? 'yours' : HOUSES[t]?.short || g.players[t]?.name || 'a house');
  const name = g.relicName(r);
  if (r.carrier >= 0) {
    const u = g.byId.get(r.carrier); if (!u) return null;
    return { name, where: u.team === team ? `borne home by your ${UNITS[u.kind]?.label?.toLowerCase() || 'man'}` : `borne by a ${UNITS[u.kind]?.label?.toLowerCase() || 'man'} of ${who(u.team)}`, mine: u.team === team, x: u.x, y: u.y, state: 'borne' };
  }
  if (r.home >= 0) {
    const b = g.byId.get(r.home); if (!b) return null;
    if (b.team !== team && g.fogOn && !g.wasSeen(team, b.x, b.y)) return null;
    return { name, where: b.team === team ? `housed in your ${BUILDINGS[b.kind]?.label?.toLowerCase() || 'hall'}` : `housed by ${who(b.team)} (${BUILDINGS[b.kind]?.label?.toLowerCase() || 'a hall'})`, mine: b.team === team, x: b.x, y: b.y, state: 'housed' };
  }
  if (g.fogOn && !g.wasSeen(team, r.x, r.y)) return null;
  return { name, where: 'lying free', mine: false, x: r.x, y: r.y, state: 'free' };
}
// the relics a house knows of, its own first, then those borne, then those lying free, each nearest its seat first
export function relicRows(g, team = PLAYER) {
  const seat = g.seatOf(team), order = { housed: 1, borne: 2, free: 3 };
  return (g.relics || []).map((r) => { const w = relicWords(g, r, team); return w && { r, ...w, d: seat ? Math.round(Math.hypot(w.x - seat.x, w.y - seat.y)) : 0 }; }).filter(Boolean)
    .sort((a, b) => (b.mine ? 1 : 0) - (a.mine ? 1 : 0) || order[a.state] - order[b.state] || a.d - b.d || a.r.id - b.r.id);
}
// the tooltip over a relic on the field
export function relicTip(g, r, team = PLAYER) {
  const w = relicWords(g, r, team);
  return `<b>Relic: ${g.relicName(r).replace(/^the /, 'The ')}</b><br>${w ? w.where : ''}<br>${relicRule()}`;
}
// a bearer's card line: what he carries and where he takes it
export function relicLine(g, u) {
  const r = g.relicOf(u); if (!r) return '';
  const hall = g.relicHall(u.team, u.x, u.y);
  return `${g.relicName(r).replace(/^the /, 'The ')}: ${hall ? `to the ${BUILDINGS[hall.kind]?.label?.toLowerCase() || 'hall'}, ${Math.max(0, Math.round(Math.hypot(hall.x - u.x, hall.y - u.y)))} tiles` : 'no keep or temple to house it'} (walks at ${Math.round(RELIC.slow * 100)}% pace)`;
}
