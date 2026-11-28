// Auld World - the seasons' words (T07). The rules turn the year in game.js (updateSeason, seasonMul, winterRate, winterNeed); this
// module only words it for the HUD's season strip and its tooltip. Pure: reads the game, touches nothing.
import { PLAYER, SEASON } from './config.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// the season strip's words, shared by the HUD and the tests: label, a class for its colour and the tooltip
export function seasonText(g, p) {
  if (!g.seasonOn()) return { label: '', cls: 'held', tip: '' };
  const key = g.seasonKey(), S = SEASON[key], left = Math.ceil(g.seasonLeft()), mm = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  const next = SEASON[SEASON.order[(SEASON.order.indexOf(key) + 1) % SEASON.order.length]].label;
  const rate = g.winterRate(PLAYER), need = Math.round(g.winterNeed(PLAYER)), farm = g.seasonMul('farm');
  let tip = `<b>${S.label}, year ${g.seasonYear()}</b> · ${next} in ${mm}<br>${S.info}<br>Farms yield ${Math.round(farm * 100)}%`;
  if (key === 'winter') tip += `, walking ${Math.round(g.seasonWalk * 100)}%.<br>Your ${g.mouthsOf(PLAYER)} people eat ${rate.toFixed(1)} grain a second: about ${need} more before spring; you hold ${Math.floor(p.food)}.`;
  else if (key === 'autumn') tip += `.<br>Winter will eat about ${need} grain (${rate.toFixed(1)} a second); you hold ${Math.floor(p.food)}.`;
  else tip += '.';
  tip += `<br><span class='info'>${esc(g.biomeLabel || '')}: ${esc(g.climate().note)}. A bare stockpile in winter slows your serfs and costs your villages loyalty.</span>`;
  if (p.hungry) tip += `<br><span class='bad'>Your people go hungry.</span>`;
  return { label: `${S.label} ${mm}${p.hungry ? ' · hungry' : ''}`, cls: p.hungry ? 'hungry' : key, tip };
}
