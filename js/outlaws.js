// Auld World - outlaw camps in words (T84). UI only: the rules live in game.js (placeOutlaws, updateOutlaws, outlawRaid, clearOutlaws), the
// rivals' clearing in ai.js (clearOutlaws).
import { OUTLAW, PLAYER } from './config.js';

// how a band lives, raids and is cleared, in one line (the tooltip)
export function outlawRule() {
  return `A band of ${OUTLAW.min}-${OUTLAW.max} outlaws fights any soldier within ${OUTLAW.r} tiles of its fire and every ${OUTLAW.raid} s robs the nearest camel, serf, mine or village within ${OUTLAW.leash} tiles with no soldier of its own house near (coin from camels and mines, grain from villages). March soldiers to the fire to fight them: the house that strikes hardest takes ${OUTLAW.purse} coin and the band's hoard, and the villages near the camp warm to it. A broken camp stays empty for at least ${Math.round(OUTLAW.back / 60)} minutes, for good once a house builds within ${OUTLAW.clear} tiles. Nothing may be built beside a live camp.`;
}
// what the player can say of a camp: the band as seen now, or as last seen under fog
export function outlawWords(g, o, team = PLAYER) {
  const live = !g.fogOn || g.vis[team][Math.floor(o.y) * g.W + Math.floor(o.x)] === 1;
  const men = live ? o.men : o.pm ?? o.max;
  const band = men > 0 ? `${men} outlaw${men === 1 ? '' : 's'}${live ? '' : ' when last seen'}` : `broken${live ? '' : ' when last seen'}: cold ash`;
  return { name: g.outlawName(o), band, live, men };
}
// the tooltip over a camp on the field
export function outlawTip(g, o, team = PLAYER) {
  const w = outlawWords(g, o, team);
  return `<b>Outlaw camp: ${w.name}</b><br>${w.band}${w.live && o.men > 0 && o.loot >= 1 ? ` · ${Math.round(o.loot)} coin of plunder in their hoard` : ''}<br>${outlawRule()}`;
}
