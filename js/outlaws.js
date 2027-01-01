// Auld World - outlaw camps in words (T84). UI only: the rules live in game.js (placeOutlaws, updateOutlaws, outlawRaid and the raiding
// party on the road: stepRaid, outlawRob, raidSlain; clearOutlaws), the rivals' clearing in ai.js (clearOutlaws).
import { OUTLAW, PLAYER } from './config.js';

// how a band lives, raids and is cleared, in one line (the tooltip)
export function outlawRule() {
  return `A band of ${OUTLAW.min}-${OUTLAW.max} outlaws fights any soldier within ${OUTLAW.r} tiles of its fire and every ${OUTLAW.raid} s sends ${OUTLAW.party} men to rob the nearest camel, serf, mine or village within ${OUTLAW.leash} tiles with no soldier of its own house near (coin from camels and mines, grain from villages). Soldiers who meet the raiders on the road cut them down and take back what they carry. March soldiers to the fire to fight them: the house that strikes hardest takes ${OUTLAW.purse} coin and the band's hoard, and the villages near the camp warm to it. A broken camp stays empty for at least ${Math.round(OUTLAW.back / 60)} minutes, for good once a house builds within ${OUTLAW.clear} tiles. Nothing may be built beside a live camp.`;
}
// what the player can say of a camp: the band as seen now, or as last seen under fog
export function outlawWords(g, o, team = PLAYER) {
  const live = !g.fogOn || g.vis[team][Math.floor(o.y) * g.W + Math.floor(o.x)] === 1;
  const men = live ? o.men : o.pm ?? o.max;
  const band = men > 0 ? `${men} outlaw${men === 1 ? '' : 's'}${live ? '' : ' when last seen'}` : `broken${live ? '' : ' when last seen'}: cold ash`;
  return { name: g.outlawName(o), band, live, men };
}
// raiders of the camp on the road that `team`'s eyes see now (null: none out, or not seen)
export function raidSeen(g, o, team = PLAYER) {
  const r = o.raid; if (!r) return null;
  return !g.fogOn || g.vis[team][Math.floor(r.y) * g.W + Math.floor(r.x)] === 1 ? r : null;
}
// what raiders carry, in words ('' empty-handed)
export function raidLoad(r) { return [r.loot >= 1 ? `${Math.round(r.loot)} coin` : '', r.grain >= 1 ? `${Math.round(r.grain)} grain` : ''].filter(Boolean).join(' and '); }
// the tooltip over raiders on the road (T84 slice 2)
export function raiderTip(g, o) {
  const r = o.raid, load = raidLoad(r);
  return `<b>Outlaws of ${g.outlawName(o)}</b><br>${r.n} raider${r.n === 1 ? '' : 's'} ${r.back ? `going home${load ? ` with ${load}` : ' empty-handed'}` : 'out to rob'}${r.hold ? ', fighting' : ''}<br>Soldiers within ${OUTLAW.meet} tiles fight them on the road; cut down, what they carry goes to the house that struck hardest. Right-click them with soldiers selected to go after them.`;
}
// the tooltip over a camp on the field
export function outlawTip(g, o, team = PLAYER) {
  const w = outlawWords(g, o, team);
  const r = raidSeen(g, o, team);
  return `<b>Outlaw camp: ${w.name}</b><br>${w.band}${w.live && o.men > 0 && o.loot >= 1 ? ` · ${Math.round(o.loot)} coin of plunder in their hoard` : ''}${r ? ` · ${r.n} more on the road` : ''}<br>${outlawRule()}`;
}
// the Council's Outlaws rows (T84 slice 2): each camp the player has seen, nearest his seat first: its band as seen (or last seen), raiders
// his eyes see on the road, and the distance from his seat
export function outlawRows(g, team = PLAYER) {
  const seat = g.seatOf(team);
  return (g.outlaws || []).filter((o) => !g.fogOn || g.wasSeen(team, o.x, o.y)).map((o) => {
    const w = outlawWords(g, o, team), r = raidSeen(g, o, team), d = seat ? Math.round(Math.hypot(o.x - seat.x, o.y - seat.y)) : 0;
    const road = r ? `, ${r.n} on the road${r.back ? ` going home${raidLoad(r) ? ` with ${raidLoad(r)}` : ''}` : ''}` : '';
    return { o, x: o.x, y: o.y, d, live: w.men > 0, text: `${w.name}: ${w.band}${road} · ${d} tiles from your seat` };
  }).sort((a, b) => a.d - b.d || a.o.id - b.o.id);
}
