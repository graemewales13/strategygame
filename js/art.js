// Auld World - painted art. The sprites are cut from the concept boards (assets/world/*) and recoloured per house at load.
// Drawn in code only as fallbacks: the ram and the siege engines (ramSprite, siegeSprite) when their painted files are missing.
import { HOUSES, GOOD_COLOR, FACTIONS, FACTION_BUILDINGS, GEAR_KEYS, TECH_KEYS, DEEDS, FARLANDS, STANCES, FORMATIONS } from './config.js';

const LIST = {
  b: ['hall', 'keep', 'keep_blue', 'cottage', 'cottage_thatch', 'farm', 'mill', 'warehouse', 'market', 'forge', 'workshop', 'tavern', 'academy', 'temple', 'barracks', 'archery', 'stable', 'tower', 'village_cluster'],
  r: ['oak', 'pine', 'palm', 'berry', 'bush_s', 'bush_m', 'rock', 'gold'],
  u: ['serf', 'serf_dig1', 'serf_dig2', 'scout', 'footman', 'bowman', 'knight', 'spy', 'scholar'],
};
export const IMG = {};
// per-people painted sprites (assets/factions/<f>/buildings/<kind>.png) and shared ones (assets/shared/units/*.png ...)
export const FIMG = {};
export const SIMG = {};
export const VIMG = { '1tile': {}, '4tile': {} };   // independent village art in two footprints, by type
export const VILLAGE_ART_KEYS = ['hamlet', 'farm', 'fishing', 'mining', 'fortified', 'market'];
// the ram as a body and one wheel the game turns (ARTREQUIREMENTS priority 13)
const RAM_PARTS = true;
// the onager and trebuchet (ARTREQUIREMENTS priority 13b)
const SIEGE_ART = true;
const SHARED = ['units/dromedary', 'units/bactrian', 'units/donkey', 'units/ram', 'units/worker', 'units/recruit', 'units/spy', 'units/scholar', 'villages/hamlet', ...(RAM_PARTS ? ['units/ram_body', 'units/ram_wheel'] : []), ...(SIEGE_ART ? ['units/onager', 'units/trebuchet'] : [])];
export const factionSprite = (faction, kind) => FIMG[faction]?.[kind] || null;
// buildings painted in their raising and ruined states too (FIMG[f]['<kind>_build'], FIMG[f]['<kind>_ruin']); others fall back to the clipped sprite
const STATED = ['armoury', 'barracks', 'keep', 'market', 'mine', 'cottage', 'farm', 'forge', 'foundry', 'tower', 'academy', 'tavern', 'temple', 'archery', 'stable', 'mill', 'warehouse', 'workshop'];
// soldiers painted carrying Armoury kit, per people (FUNIT[f]['footman_spear'] ...). They look right, stand full length, feet on the ground.
export const FUNIT = {};
export const ARMED_KEYS = ['footman_spear', 'footman_sword', 'footman_heavy', 'bowman_longbow', 'bowman_crossbow', 'knight_lance'];
// the plain soldiers repainted per people in the same full-length style (ARTREQUIREMENTS priority 5); used when present, else the old shared art
export const PLAIN_KEYS = ['footman', 'bowman', 'knight', 'scout', 'recruit', 'spy', 'scholar', 'serf', 'serf_work1', 'serf_work2', 'serf_f', 'serf_f_work1', 'serf_f_work2', 'king'];
// the plain soldiers repainted per people (priority 9): helmet, armour, a shield or a drawn bow, the people's colour on the cloth.
// Every wired key is painted. Drop a key back in here only if a repaint must be hidden again.
const REPAINT = new Set();
// the variant a soldier's kit calls for, or null for the plain unit: heavy armour shows first on a footman, then the weapon
export function armedKey(u) {
  const w = u.gear?.weapon, a = u.gear?.armour;
  if (u.kind === 'footman') return a === 'plate' ? 'footman_heavy' : w === 'sword' ? 'footman_sword' : w === 'spear' ? 'footman_spear' : a === 'mail' ? 'footman_heavy' : null;
  if (u.kind === 'bowman') return w === 'crossbow' ? 'bowman_crossbow' : w === 'longbow' ? 'bowman_longbow' : null;
  if (u.kind === 'knight') return w === 'lance' ? 'knight_lance' : null;
  return null;
}
// shared UI art: kit and research icons, portraits (far-landers and rulers), marks (deeds, captain, fugitive, the under-attack alarm, the watchman and the disguise mask). UIART[group][key] = Image.
export const UIART = { gear: {}, tech: {}, portraits: {}, marks: {}, orders: {} };
export const RULER_ART = { egyptians: 'pharaoh', romans: 'imperator', british: 'king', mongols: 'khan', scottish: 'highking', vikings: 'jarl', byzantines: 'basileus', persians: 'shahanshah' };
// research icons not painted yet: empty once siegecraft, torsion and counterweight are in (priority 13b)
const TECH_UNPAINTED = new Set();
const UI_KEYS = { gear: GEAR_KEYS, tech: TECH_KEYS.filter((k) => !TECH_UNPAINTED.has(k)), portraits: [...Object.keys(FARLANDS), ...Object.values(RULER_ART)], marks: [...Object.keys(DEEDS), 'captain', 'fugitive', 'alarm', 'watch', 'disguise'],
  orders: [...STANCES, ...FORMATIONS, 'amove', 'charge', 'retreat', 'stop', 'repair'] };
export const uiArt = (group, key) => UIART[group]?.[key]?.src || null;
// painted ore deposits (ARTREQUIREMENTS priority 18): ORE_ART[mineral] and ORE_ART[mineral + '_half'] = Image. All five are painted (ORE_PAINTED); a
// mineral left out of ORE_PAINTED falls back to the recoloured pile (oreSprite)
export const ORE_ART = {};
const ORE_PAINTED = ['stone', 'copper', 'iron', 'coal', 'silver'];
// battle aftermath (T67, ARTREQUIREMENTS priority 39): what the fallen leave on the field, AFTER_ART[key] = Image for spear, shield and banner.
// Not probed until a key is listed in AFTER_PAINTED; until then render.js draws each in code.
export const AFTER_ART = {};
const AFTER_PAINTED = [];
// sacred sites (T82, ARTREQUIREMENTS priority 48): SHRINE_ART[state] = Image for free, held and contested (shared by every people and climate).
// Not probed until a state is listed in SHRINE_PAINTED; until then render.js draws the stone ring in code.
export const SHRINE_ART = {};
const SHRINE_PAINTED = [];
// the relic chest (T96, ARTREQUIREMENTS priority 48): RELIC_ART.relic once 'relic' is listed in RELIC_PAINTED; until then render.js draws it in code
export const RELIC_ART = {};
const RELIC_PAINTED = [];
// outlaw camps (T84, ARTREQUIREMENTS priority 51): OUTLAW_ART.camp (a band at home) and .burnt (broken), OUTLAW_ART.outlaw (one figure,
// facing right) and .outlaw_walk1-4 (his stride, drawn for raiders on the road, T84 slice 2) once listed in OUTLAW_PAINTED; until then
// render.js draws the camp and its men in code
export const OUTLAW_ART = {};
const OUTLAW_PAINTED = [];
// painted ground tiles cut from the terrain sheet: TILES[kind][variant], kind = grass dry sand rock dirt snow
export const TILE_KINDS = ['grass', 'dry', 'sand', 'rock', 'dirt', 'snow'];
export const TILES = {};
export function loadArt() {
  const jobs = [];
  for (const k of TILE_KINDS) {
    TILES[k] = [];
    for (let v = 0; v < 6; v++) jobs.push(new Promise((res) => { const i = new Image(); i.onload = () => { TILES[k][v] = i; res(); }; i.onerror = () => res(); i.src = `assets/terrain/${k}_${v}.png`; }));
  }
  for (const [dir, names] of Object.entries(LIST)) for (const n of names) {
    jobs.push(new Promise((res) => { const i = new Image(); i.onload = () => { IMG[n] = i; res(); }; i.onerror = () => res(); i.src = `assets/world/${dir}/${n}.png`; }));
  }
  const one = (into, key, src) => jobs.push(new Promise((res) => { const i = new Image(); i.onload = () => { into[key] = i; res(); }; i.onerror = () => res(); i.src = src; }));
  for (const f of Object.keys(FACTIONS).filter((k) => FACTIONS[k].kit !== false)) {   // (a people without a kit yet uses the shared art)
    FIMG[f] = {}; FUNIT[f] = {};
    for (const k of FACTION_BUILDINGS) one(FIMG[f], k, `assets/factions/${f}/buildings/${k}.png`);
    for (const k of STATED) for (const st of ['build', 'ruin']) one(FIMG[f], `${k}_${st}`, `assets/factions/${f}/buildings/${k}_${st}.png`);
    for (const k of [...ARMED_KEYS, ...PLAIN_KEYS].filter((x) => !REPAINT.has(x))) one(FUNIT[f], k, `assets/factions/${f}/units/${k}.png`);
    // walk cycles (priority 15). Egyptian knights and kings are chariots, so they have no stride.
    for (const role of ['footman', 'bowman', 'knight', 'scout', 'recruit', 'spy', 'scholar', 'serf', 'king']) {
      if (f === 'egyptians' && (role === 'knight' || role === 'king')) continue;
      for (let n = 1; n <= 4; n++) one(FUNIT[f], `${role}_walk${n}`, `assets/factions/${f}/units/${role}_walk${n}.png`);
    }
  }
  for (const [grp, keys] of Object.entries(UI_KEYS)) for (const k of keys) one(UIART[grp], k, `assets/shared/ui/${grp}/${k}.png`);
  for (const k of ORE_PAINTED) for (const v of ['', '_half']) one(ORE_ART, k + v, `assets/shared/resources/${k}${v}.png`);
  for (const k of AFTER_PAINTED) one(AFTER_ART, k, `assets/shared/aftermath/${k}.png`);
  for (const k of SHRINE_PAINTED) one(SHRINE_ART, k, `assets/shared/sites/shrine_${k}.png`);
  for (const k of RELIC_PAINTED) one(RELIC_ART, k, `assets/shared/sites/${k}.png`);
  for (const k of OUTLAW_PAINTED) one(OUTLAW_ART, k, k.startsWith('outlaw') ? `assets/shared/units/${k}.png` : `assets/shared/sites/outlaw_${k}.png`);   // (outlaw, outlaw_walk1-4: the figure; camp, burnt: the camp)
  for (const sz of ['1tile']) for (const k of VILLAGE_ART_KEYS) jobs.push(new Promise((res) => { const i = new Image(); i.onload = () => { VIMG[sz][k] = i; res(); }; i.onerror = () => res(); i.src = `assets/shared/villages/${sz}/${k}.png`; }));
  for (const n of SHARED) jobs.push(new Promise((res) => { const i = new Image(); i.onload = () => { SIMG[n.split('/')[1]] = i; res(); }; i.onerror = () => res(); i.src = `assets/shared/${n}.png`; }));
  return Promise.all(jobs);
}

// target hue (degrees) for a seat: its people's own (HOUSES[team].hue). The boards' banners are painted blue, the unit trim yellow.
const NATIVE_TRIM = 46;
const hueOf = (team) => (team >= 0 ? HOUSES[team]?.hue ?? null : null);
function rgb2hsv(r, g, b) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0; if (d) { if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4; h *= 60; if (h < 0) h += 360; } return [h, mx ? d / mx : 0, mx]; }
function hsv2rgb(h, s, v) { const c = v * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - c; let r = 0, g = 0, b = 0; const k = Math.floor(h / 60) % 6; if (k === 0) [r, g, b] = [c, x, 0]; else if (k === 1) [r, g, b] = [x, c, 0]; else if (k === 2) [r, g, b] = [0, c, x]; else if (k === 3) [r, g, b] = [0, x, c]; else if (k === 4) [r, g, b] = [x, 0, c]; else [r, g, b] = [c, 0, x]; return [(r + m) * 255, (g + m) * 255, (b + m) * 255]; }

const cache = new Map();
// mode: 'banner' recolours blue cloth (buildings); 'trim' recolours yellow cloth (units); team -1 = neutral grey-brown cloth
export function tinted(name, team, mode, flip = false, light = 1) {
  const key = `${name}|${hueOf(team)}|${mode}|${flip ? 1 : 0}|${light}`;   // (keyed by hue, not seat: peoples change seats between games)
  let c = cache.get(key); if (c) return c;
  const img = IMG[name];
  if (!img) return null;
  c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const x = c.getContext('2d');
  if (flip) { x.translate(c.width, 0); x.scale(-1, 1); }
  x.drawImage(img, 0, 0);
  if ((mode && (hueOf(team) !== NATIVE_TRIM || mode === 'banner')) || light !== 1) {
    const d = x.getImageData(0, 0, c.width, c.height), p = d.data, target = hueOf(team);
    for (let i = 0; i < p.length; i += 4) {
      if (p[i + 3] < 8) continue;
      if (mode) {
        const [h, s, v] = rgb2hsv(p[i], p[i + 1], p[i + 2]);
        const hit = mode === 'banner' ? (h > 190 && h < 262 && s > 0.28 && v > 0.16) : (h > 34 && h < 64 && s > 0.45 && v > 0.22);
        if (hit) {
          if (target == null) { const g = hsv2rgb(38, 0.28, v * 0.95); p[i] = g[0]; p[i + 1] = g[1]; p[i + 2] = g[2]; }
          else if (!(mode === 'trim' && target === NATIVE_TRIM)) { const g = hsv2rgb(target, Math.min(1, s * (target === 2 ? 1.05 : 1)), v); p[i] = g[0]; p[i + 1] = g[1]; p[i + 2] = g[2]; }
        }
      }
      if (light !== 1) { p[i] = Math.min(255, p[i] * light); p[i + 1] = Math.min(255, p[i + 1] * light); p[i + 2] = Math.min(255, p[i + 2] * light); }
    }
    x.putImageData(d, 0, 0);
  }
  cache.set(key, c); return c;
}

// the ram: nothing in the boards, so a dark, muted painted one
let ramC = null;
export function ramSprite(team) {
  const k = 'ram' + team; if (cache.has(k)) return cache.get(k);
  const f = HOUSES[team] || HOUSES[0], c = document.createElement('canvas'); c.width = 150; c.height = 100; const x = c.getContext('2d');
  const wood = (a, b, w, h, col) => { const g = x.createLinearGradient(0, a, 0, a + h); g.addColorStop(0, col); g.addColorStop(1, '#1e1409'); x.fillStyle = g; x.fillRect(b, a, w, h); };
  x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(75, 88, 62, 9, 0, 0, 7); x.fill();
  wood(48, 22, 100, 14, '#6a4a2a'); x.fillStyle = '#3d4046'; x.beginPath(); x.moveTo(120, 50); x.lineTo(146, 60); x.lineTo(120, 70); x.fill();
  x.fillStyle = '#4d3820'; x.beginPath(); x.moveTo(20, 50); x.lineTo(40, 14); x.lineTo(112, 14); x.lineTo(132, 50); x.closePath(); x.fill();
  for (let i = 0; i < 6; i++) { x.fillStyle = i % 2 ? '#5a4326' : '#6a4f2e'; x.fillRect(24 + i * 17, 16, 9, 34); }
  x.fillStyle = f.primary; x.fillRect(66, 18, 20, 22); x.strokeStyle = '#1e1409'; x.lineWidth = 2; x.strokeRect(66, 18, 20, 22);
  for (const wx of [38, 106]) { x.fillStyle = '#2a1c0e'; x.beginPath(); x.arc(wx, 76, 13, 0, 7); x.fill(); x.strokeStyle = '#7a5a30'; x.lineWidth = 2; x.stroke(); x.beginPath(); x.moveTo(wx - 12, 76); x.lineTo(wx + 12, 76); x.moveTo(wx, 64); x.lineTo(wx, 88); x.stroke(); }
  cache.set(k, c); return c;
}

// stand-ins for the onager and trebuchet until they are painted: timber frames in the same hand as the ram, a house-coloured pennant
export function siegeSprite(kind, team) {
  const k = kind + team; if (cache.has(k)) return cache.get(k);
  const f = HOUSES[team] || HOUSES[0], tre = kind === 'trebuchet', c = document.createElement('canvas'); c.width = 150; c.height = tre ? 170 : 110; const x = c.getContext('2d'), H = c.height;
  const beam = (x0, y0, x1, y1, w, col) => { x.strokeStyle = col; x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke(); };
  x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(75, H - 12, 62, 9, 0, 0, 7); x.fill();
  beam(18, H - 30, 132, H - 30, 10, '#5a4022'); beam(18, H - 44, 132, H - 44, 7, '#6a4a2a');   // the bed
  for (const wx of [34, 116]) { x.fillStyle = '#2a1c0e'; x.beginPath(); x.arc(wx, H - 22, 12, 0, 7); x.fill(); x.strokeStyle = '#7a5a30'; x.lineWidth = 2; x.stroke(); }
  if (tre) {   // an A-frame, a long throwing beam, the counterweight box and the sling
    beam(50, H - 44, 75, 30, 8, '#4d3820'); beam(100, H - 44, 75, 30, 8, '#4d3820'); beam(75, 30, 75, H - 44, 5, '#3a2a16');
    beam(22, 70, 132, 18, 7, '#6a4a2a'); x.fillStyle = '#3d4046'; x.fillRect(112, 18, 26, 30); x.strokeStyle = '#1e1409'; x.lineWidth = 2; x.strokeRect(112, 18, 26, 30);
    beam(22, 70, 14, 104, 2, '#c9b27a'); x.fillStyle = '#8a8a80'; x.beginPath(); x.arc(14, 108, 6, 0, 7); x.fill();
  } else {   // the onager: an upright frame, the throwing arm with its sling cup, the torsion skein
    beam(98, H - 44, 98, 34, 8, '#4d3820'); beam(58, H - 44, 98, 34, 6, '#4d3820'); beam(40, H - 46, 92, 22, 7, '#6a4a2a');
    x.fillStyle = '#8a8a80'; x.beginPath(); x.arc(92, 20, 7, 0, 7); x.fill(); x.fillStyle = '#7a5a30'; x.fillRect(32, H - 52, 18, 14);
  }
  x.fillStyle = f.primary; x.beginPath(); x.moveTo(132, H - 44); x.lineTo(132, H - 76); x.lineTo(148, H - 68); x.lineTo(132, H - 60); x.fill();   // house pennant
  cache.set(k, c); return c;
}
// the camel: nothing in the boards, so a painted pack animal in house colours, facing right
export function camelSprite(team) {
  const k = 'camel' + team; if (cache.has(k)) return cache.get(k);
  const f = HOUSES[team] || HOUSES[0], c = document.createElement('canvas'); c.width = 120; c.height = 100; const x = c.getContext('2d');
  const fur = (y0, y1) => { const g = x.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, '#c9a266'); g.addColorStop(1, '#8a6a3a'); return g; };
  x.fillStyle = 'rgba(0,0,0,.33)'; x.beginPath(); x.ellipse(58, 92, 40, 6, 0, 0, 7); x.fill();
  x.strokeStyle = '#6e5230'; x.lineWidth = 5; x.lineCap = 'round';
  for (const [lx, ph] of [[34, 0], [42, 4], [70, 4], [78, 0]]) { x.beginPath(); x.moveTo(lx, 62); x.lineTo(lx + ph - 2, 90); x.stroke(); }
  x.fillStyle = fur(30, 72);
  x.beginPath(); x.ellipse(58, 56, 30, 16, 0, 0, 7); x.fill();
  x.beginPath(); x.ellipse(46, 40, 10, 13, 0, 0, 7); x.fill(); x.beginPath(); x.ellipse(68, 41, 10, 12, 0, 0, 7); x.fill();
  x.strokeStyle = '#b08f58'; x.lineWidth = 8; x.beginPath(); x.moveTo(84, 52); x.quadraticCurveTo(100, 40, 98, 22); x.stroke();
  x.fillStyle = '#b08f58'; x.beginPath(); x.ellipse(103, 20, 9, 6, -0.2, 0, 7); x.fill();
  x.fillStyle = '#2a1c0e'; x.beginPath(); x.arc(105, 18, 1.6, 0, 7); x.fill();
  x.fillStyle = f.primary; x.fillRect(44, 44, 30, 9); x.fillStyle = f.accent; x.fillRect(44, 51, 30, 3);
  x.fillStyle = '#7a5a2e'; x.fillRect(48, 34, 12, 11); x.fillStyle = '#9a7a44'; x.fillRect(62, 36, 9, 9);
  x.strokeStyle = '#2a1c0e'; x.lineWidth = 1.5; x.strokeRect(48, 34, 12, 11); x.strokeRect(62, 36, 9, 9);
  cache.set(k, c); return c;
}

// ---- ore deposits and the mine: recoloured from the board's gold pile and rock, assembled on a small canvas ----------
// iron is dark rust red, so it never passes for grey stone (owner, 2026-10-16); copper bright orange; silver pale
const ORE_LOOK = { copper: [24, 0.82, 0.95], iron: [10, 0.62, 0.6], silver: [210, 0.07, 1.18] };
export function oreSprite(kind, flip = false) {
  const key = `ore|${kind}|${flip ? 1 : 0}`; let c = cache.get(key); if (c) return c;
  if (kind === 'stone') return (cache.set(key, tinted('rock', 0, null, flip, 1.12)), cache.get(key));
  if (kind === 'coal') return (cache.set(key, tinted('rock', 0, null, flip, 0.34)), cache.get(key));
  const img = IMG.gold; if (!img) return null;
  c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const x = c.getContext('2d');
  if (flip) { x.translate(c.width, 0); x.scale(-1, 1); }
  x.drawImage(img, 0, 0);
  if (kind === 'gold') { cache.set(key, c); return c; }
  const d = x.getImageData(0, 0, c.width, c.height), p = d.data, [th, ts, tv] = ORE_LOOK[kind];
  for (let i = 0; i < p.length; i += 4) {
    if (p[i + 3] < 8) continue;
    const [h, sat, v] = rgb2hsv(p[i], p[i + 1], p[i + 2]);
    if (h > 28 && h < 70 && sat > 0.4 && v > 0.3) { const g = hsv2rgb(th, Math.min(1, ts * (0.6 + sat * 0.5)), Math.min(1, v * tv)); p[i] = g[0]; p[i + 1] = g[1]; p[i + 2] = g[2]; }
  }
  x.putImageData(d, 0, 0);
  cache.set(key, c); return c;
}

// the people's own painted mine headframe, with a heap of this ore tipped in front so the deposit still reads
export function paintedMine(faction, ore) {
  const key = `pmine|${faction}|${ore}`; if (cache.has(key)) return cache.get(key);
  const base = factionSprite(faction, 'mine'); if (!base) return null;   // not loaded yet or no kit: do not cache the miss
  const c = document.createElement('canvas'); c.width = base.width; c.height = base.height; const x = c.getContext('2d');
  x.drawImage(base, 0, 0);
  const o = oreSprite(ore, false);
  if (o && ore !== 'coal') { const w = base.width * 0.2; x.drawImage(o, base.width * 0.12, base.height * 0.8 - w * 0.4, w, w * o.height / o.width); }
  cache.set(key, c); return c;
}

export function mineSprite(ore, team) {
  const key = `mine|${ore}|${team}`; let c = cache.get(key); if (c) return c;
  if (!IMG.rock) return null;
  const f = HOUSES[team] || HOUSES[0];
  c = document.createElement('canvas'); c.width = 170; c.height = 140; const x = c.getContext('2d');
  const R = (sc, dx, dy, w, flip, light) => { const im = tinted('rock', 0, null, flip, light); x.drawImage(im, dx, dy, w, w * im.height / im.width); };
  x.fillStyle = 'rgba(8,10,4,.35)'; x.beginPath(); x.ellipse(85, 122, 70, 12, 0, 0, 7); x.fill();
  R(1, 8, 62, 154, false, 0.82); R(1, 30, 34, 112, true, 0.9); R(1, 52, 12, 70, false, 1.0); R(1, 0, 82, 70, true, 0.78); R(1, 100, 80, 66, false, 0.8);
  // the adit: dark mouth under a timber frame
  const g = x.createRadialGradient(85, 98, 3, 85, 98, 28); g.addColorStop(0, '#030201'); g.addColorStop(1, '#17110a');
  x.fillStyle = g; x.beginPath(); x.moveTo(60, 120); x.lineTo(60, 92); x.quadraticCurveTo(85, 66, 110, 92); x.lineTo(110, 120); x.closePath(); x.fill();
  const wood = (x0, y0, w, h) => { const gr = x.createLinearGradient(x0, y0, x0 + w, y0); gr.addColorStop(0, '#8a6636'); gr.addColorStop(1, '#4a331a'); x.fillStyle = gr; x.fillRect(x0, y0, w, h); x.strokeStyle = '#1e1409'; x.lineWidth = 1.2; x.strokeRect(x0, y0, w, h); };
  wood(55, 86, 9, 36); wood(106, 86, 9, 36); wood(52, 80, 66, 9);
  x.strokeStyle = '#3a2814'; x.lineWidth = 3; x.beginPath(); x.moveTo(64, 90); x.lineTo(74, 82); x.moveTo(106, 90); x.lineTo(96, 82); x.stroke();
  // rails and an ore cart
  x.strokeStyle = '#2a1e10'; x.lineWidth = 2; x.beginPath(); x.moveTo(70, 122); x.lineTo(56, 134); x.moveTo(98, 122); x.lineTo(112, 134); x.stroke();
  // pennant in house colours
  x.fillStyle = '#3a2a16'; x.fillRect(118, 52, 2, 36); x.fillStyle = f.primary; x.beginPath(); x.moveTo(120, 53); x.lineTo(138, 58); x.lineTo(120, 65); x.closePath(); x.fill(); x.strokeStyle = f.accent; x.lineWidth = 1; x.stroke();
  // heap of this ore in front
  const o = oreSprite(ore, false); if (o) x.drawImage(o, 8, 100, 64, 64 * o.height / o.width);
  if (o) x.drawImage(oreSprite(ore, true), 112, 106, 52, 52 * o.height / o.width);
  cache.set(key, c); return c;
}
