// Auld World - the seasons' words (T07). The rules turn the year in game.js (updateSeason, seasonMul, winterRate, winterNeed); this
// module only words it for the HUD's season strip and its tooltip. Pure: reads the game, touches nothing.
import { PLAYER, SEASON, CAMP } from './config.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// winter's cold in the field (T81): who feels it, and how far it goes
function cold(g) {
  const chill = g.climate().chill ?? 1; if (chill <= 0) return '';
  const F = SEASON.field, n = g.units.filter((u) => u.team === PLAYER && u.cold && u.hp > 0).length;
  return `<br>In winter soldiers more than ${F.r} tiles from your buildings and villages wear down in the cold, to ${Math.round(F.floor * 100)}% of their health${n ? `: <span class='bad'>${n} of yours feel it now</span>` : ''}. Three or more together can make camp (${CAMP.cost.wood} timber) to keep it out.`;
}
// the season strip's words, shared by the HUD and the tests: label, a class for its colour and the tooltip
export function seasonText(g, p) {
  if (!g.seasonOn()) return { label: '', cls: 'held', tip: '' };
  const key = g.seasonKey(), S = SEASON[key], left = Math.ceil(g.seasonLeft()), mm = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  const next = SEASON[SEASON.order[(SEASON.order.indexOf(key) + 1) % SEASON.order.length]].label;
  const rate = g.winterRate(PLAYER), need = Math.round(g.winterNeed(PLAYER)), farm = g.seasonMul('farm');
  let tip = `<b>${S.label}, year ${g.seasonYear()}</b> · ${next} in ${mm}<br>${S.info}<br>Farms yield ${Math.round(farm * 100)}%`;
  if (key === 'winter') tip += `, walking ${Math.round(g.seasonWalk * 100)}%.<br>Your ${g.mouthsOf(PLAYER)} people eat ${rate.toFixed(1)} grain a second: about ${need} more before spring; you hold ${Math.floor(p.food)}.${cold(g)}`;
  else if (key === 'autumn') tip += `.<br>Winter will eat about ${need} grain (${rate.toFixed(1)} a second); you hold ${Math.floor(p.food)}.${cold(g)} Few houses open a war this late in the year.`;
  else tip += '.';
  if (g.fordShut) tip += `<br><span class='warn'>Spring floods: the fords are flooded for ${Math.ceil(g.floodLeft())} s more; nobody crosses the river.</span>`;
  else if (g.hasFords() && g.floodIn() <= SEASON.len) tip += `<br>The spring floods close the fords for ${Math.round(g.floodLen())} s in ${Math.ceil(g.floodIn())} s.`;
  tip += `<br><span class='info'>${esc(g.biomeLabel || '')}: ${esc(g.climate().note)}. A bare stockpile in winter slows your serfs and costs your villages loyalty.</span>`;
  if (p.hungry) tip += `<br><span class='bad'>Your people go hungry.</span>`;
  return { label: `${S.label} ${mm}${g.fordShut ? ' · floods' : ''}${p.hungry ? ' · hungry' : ''}`, cls: p.hungry ? 'hungry' : key, tip };
}
