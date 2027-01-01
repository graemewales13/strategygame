// Auld World - isometric canvas drawing. Reads game state, never changes it.
// World tile (x, y) projects to the screen as ((x - y) * HW, (x + y) * HH): a 2:1 diamond tile like the concept boards.
import {
  PLAYER, DISTRICT, HOUSES, T_WATER, T_FORD, T_DIRT, UNITS, BUILDINGS, INFLUENCE, STORES, HAUL, T_GRASS, T_DRY, MATS, GOOD_COLOR, GOOD_LABEL, MINE_JOBS, packOf, SIEGE, SIGNAL, WARCRY, AFTERMATH } from './config.js';
import { TerrainCache, FogLayer } from './terrain.js';
import { gfx } from './gfx.js';
import { tinted, ramSprite, camelSprite, oreSprite, mineSprite, paintedMine, IMG, SIMG, VIMG, FUNIT, UIART, ORE_ART, AFTER_ART, armedKey, factionSprite, siegeSprite, SHRINE_ART, RELIC_ART, OUTLAW_ART } from './art.js';
import { battleLitter, battleMarks } from './battle.js';
import { WOMEN } from './names.js';

export const HW = 24, HH = 12; // half tile width / height in px at zoom 1
const hash = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const GOLD = '#e2c15e';
const FLAGGED = new Set(['keep', 'barracks', 'tower', 'academy', 'stable', 'archery']);
const SIL = new WeakMap();   // sprite -> black silhouette, for cast shadows
const GROUND_RGB = [[74, 118, 58], [128, 98, 54], [38, 92, 118], [140, 100, 56], [146, 132, 68], [194, 172, 112], [98, 94, 90], [224, 230, 236]];

// image per building kind and how wide it draws, in footprints (1 = same width as its diamond)
const BSPR = { village: ['cottage_thatch', 1.5], keep: ['keep_blue', 1.02], cottage: ['cottage', 1.2], farm: ['farm', 1.0], mill: ['mill', 1.2], warehouse: ['warehouse', 1.0], market: ['market', 1.0], forge: ['forge', 1.0], armoury: ['forge', 1.06], workshop: ['workshop', 1.0], tavern: ['tavern', 1.2], academy: ['academy', 1.0], temple: ['temple', 1.25], barracks: ['barracks', 1.0], archery: ['archery', 1.0], stable: ['stable', 1.0], tower: ['tower', 1.15], foundry: ['forge', 1.14], mine: ['rock', 1.35] };
const FMUL = { mine: 1.15, keep: 1.0, cottage: 1.0, farm: 1.05, mill: 1.0, warehouse: 1.0, market: 1.05, forge: 1.0, foundry: 1.0, workshop: 1.0, tavern: 1.0, academy: 1.0, temple: 1.0, barracks: 1.05, archery: 1.05, stable: 1.0, tower: 0.9 }; // width of a people's own sprite, in footprints
// which painted village stands for each kind, and how wide it draws (tiles) at 1x1 and 2x2 board size
const VART = { hamlet: 'hamlet', mine: 'mining', market: 'market', hillfort: 'fortified', abbey: 'farm', inn: 'fishing', farm: 'farm' };
const VWIDE = { '1tile': 3.4 };
const SMOKE = { cottage: [[0.6, 0.03]], forge: [[0.23, 0.04]], foundry: [[0.23, 0.04], [0.62, 0.12]] };
const RUIN_LIFE = 30;   // seconds a fallen building's painted ruin lies where it stood, fading over the last third
// drawn height at zoom 1. The order says who matters in a fight: serfs smallest, levies and folk of the house next, soldiers a head taller,
// riders and the king tallest (see the character guide in ARTREQUIREMENTS.md)
// the ram's wheel hubs on its painted body: [x, y, radius] as fractions of the body's width/height/width, 'far' wheels behind the body.
// Fitted to the axle bolts on ram_body.png (left rear bolt, the beam over the log, the near rail, the bottom stub).
const RAM_WHEELS = [[0.075, 0.625, 0.078, 'far'], [0.73, 0.71, 0.07, 'far'], [0.19, 0.675, 0.08], [0.535, 0.905, 0.088]];
// pack animals by height, not width (owner, 2026-10-20: the donkey, a tall picture drawn 62 wide, stood taller than a mounted knight):
// a laden donkey comes to a man's shoulder, the camels stand over him
const PACK_H = { donkey: 40, dromedary: 56, bactrian: 54 };
const USCALE = { serf: 34, recruit: 40, scholar: 42, spy: 43, scout: 46, bowman: 49, footman: 50, knight: 66, king: 68 };
// villages are small compositions of the same art: [sprite, world dx, world dy, width in tiles]
const VCOMP = {
  hamlet: [['village_cluster', 0, 0.35, 3.9]],
  market: [['market', -0.1, 0.0, 3.0], ['cottage_thatch', 1.0, 1.0, 1.7]],
  mine: [['gold', 0.2, 0.0, 2.6], ['cottage_thatch', -0.7, 1.0, 1.7], ['warehouse', 1.0, -0.4, 1.7]],
  hillfort: [['keep', 0, 0.55, 3.4]],
  abbey: [['temple', 0.3, 0.1, 2.5], ['cottage_thatch', -0.9, 1.0, 1.6]],
  inn: [['tavern', 0.2, 0.1, 2.5], ['cottage_thatch', -0.9, 1.0, 1.6]],
};

export class Renderer {
  constructor(canvas, game) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.game = game;
    this.terrain = new TerrainCache(game);
    gfx.onChange = () => { this.terrain.chunks.clear(); };
    this.fog = new FogLayer(game);
    this.cam = { x: 0, y: 0, zoom: 1 }; // x, y = the world tile at the middle of the screen
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = 0; this.h = 0;
    this.props = null; this.propsFor = null;
    this.worldW = game.W; this.worldH = game.H;
    this.resize();
  }
  // a match on another board size (the tutorial's small board, a save of another size: T57) needs ground chunks and fog sized to it
  resetWorld() { const g = this.game; this.terrain = new TerrainCache(g); this.fog = new FogLayer(g); this.props = null; this.propsFor = null; this.worldW = g.W; this.worldH = g.H; this.clampCam(); }
  resize() {
    const r = this.canvas.parentElement.getBoundingClientRect();
    this.w = Math.max(200, Math.floor(r.width));
    this.h = Math.max(200, Math.floor(r.height));
    this.canvas.width = Math.floor(this.w * this.dpr);
    this.canvas.height = Math.floor(this.h * this.dpr);
    this.canvas.style.width = this.w + 'px';
    this.canvas.style.height = this.h + 'px';
  }
  get z() { return this.cam.zoom; }
  toScreen(x, y, lift = 0) { const z = this.cam.zoom, a = x - this.cam.x, b = y - this.cam.y; return [this.w / 2 + (a - b) * HW * z, this.h / 2 + (a + b) * HH * z - lift * 20 * z]; }
  toWorld(sx, sy) { const z = this.cam.zoom, a = (sx - this.w / 2) / (HW * z), b = (sy - this.h / 2) / (HH * z); return [this.cam.x + (a + b) / 2, this.cam.y + (b - a) / 2]; }
  isoMatrix(tx0, ty0, ppt) { const z = this.cam.zoom, [ex, ey] = this.toScreen(tx0, ty0); return [HW * z / ppt, HH * z / ppt, -HW * z / ppt, HH * z / ppt, ex, ey]; }
  viewPoly() { return [this.toWorld(0, 0), this.toWorld(this.w, 0), this.toWorld(this.w, this.h), this.toWorld(0, this.h)]; }
  viewBounds(margin = 0) {
    const p = this.viewPoly(), g = this.game;
    return [Math.max(0, Math.floor(Math.min(...p.map((q) => q[0])) - margin)), Math.max(0, Math.floor(Math.min(...p.map((q) => q[1])) - margin)),
      Math.min(g.W, Math.ceil(Math.max(...p.map((q) => q[0])) + margin)), Math.min(g.H, Math.ceil(Math.max(...p.map((q) => q[1])) + margin))];
  }
  onScreen(x, y, pad = 0) { const [sx, sy] = this.toScreen(x, y); return sx > -pad && sy > -pad && sx < this.w + pad && sy < this.h + pad; }
  clampCam() { const g = this.game; this.cam.x = Math.max(0, Math.min(g.W, this.cam.x)); this.cam.y = Math.max(0, Math.min(g.H, this.cam.y)); }
  centerOn(x, y) { this.cam.x = x; this.cam.y = y; this.clampCam(); }
  panScreen(dx, dy) { const z = this.cam.zoom, a = dx / (HW * z), b = dy / (HH * z); this.cam.x += (a + b) / 2; this.cam.y += (b - a) / 2; this.clampCam(); }
  zoomAt(f, sx, sy) {
    const [wx, wy] = this.toWorld(sx, sy);
    this.cam.zoom = Math.max(0.28, Math.min(3.4, this.cam.zoom * f));
    const [wx2, wy2] = this.toWorld(sx, sy);
    this.cam.x += wx - wx2; this.cam.y += wy - wy2; this.clampCam();
  }

  // decorative bushes and rocks scattered on open meadow, fixed per map
  makeProps() {
    const g = this.game, out = [];
    for (let y = 1; y < g.H - 1; y++) for (let x = 1; x < g.W - 1; x++) {
      const tt = g.terrain[y * g.W + x]; if ((tt !== T_GRASS && tt !== T_DRY) || g.block[y * g.W + x]) continue;
      const h = hash(x * 7 + 3, y * 13 + 5);
      if (h < 0.011) out.push({ x: x + hash(x, y + 9), y: y + hash(x + 9, y), k: h < 0.0055 ? 'bush_s' : h < 0.0085 ? 'bush_m' : 'rock', f: hash(y, x) > 0.5 });
    }
    this.props = out; this.propsFor = g.terrain;
  }

  draw(ui) {
    const { ctx, game: g } = this;
    const z = this.cam.zoom, dpr = this.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#06080b';
    ctx.fillRect(0, 0, this.w, this.h);
    const t = performance.now() / 1000;
    this.hits = [];
    if (this.worldW !== g.W || this.worldH !== g.H) this.resetWorld();
    if (this.propsFor !== g.terrain) this.makeProps();
    const [x0, y0, x1, y1] = this.viewBounds(5);
    const seen = g.seen[PLAYER], vis = g.vis[PLAYER];
    const isSeen = (x, y) => !g.fogOn || seen[Math.floor(y) * g.W + Math.floor(x)] === 1;
    const isVis = (x, y) => !g.fogOn || vis[Math.floor(y) * g.W + Math.floor(x)] === 1;

    this.terrain.draw(ctx, this);
    if (g.fordShut) this.floodWash(ctx, g, x0, y0, x1, y1, t, isSeen, z);   // spring floods over the fords (T81)
    this.shimmer(ctx, g, x0, y0, x1, y1, t, isSeen, z);
    this.clouds(ctx, t, z);
    if (ui?.placing) this.territory(ctx, g);
    this.aftermath(ctx, g, x0, y0, x1, y1, isSeen, isVis, z);   // what the fallen left on the field (T67), under everyone's feet
    this.camps(ctx, g, x0, y0, x1, y1, isSeen, isVis, z, t);   // field camps (T83): tents and a fire ring, drawn in code until the painted camp arrives (ARTREQUIREMENTS priority 45)

    // everything that stands on the ground, back to front
    const items = [];
    for (const p of this.props) if (p.x > x0 && p.x < x1 && p.y > y0 && p.y < y1 && isSeen(p.x, p.y)) items.push({ o: p, k: 4, z: p.x + p.y });
    for (const n of g.resources) {
      if (n.amount <= 0 || n.covered || n.x < x0 || n.x > x1 || n.y < y0 || n.y > y1 || !isSeen(n.x, n.y)) continue;
      items.push({ o: n, k: 0, z: n.x + n.y + 1 });
    }
    for (const v of g.villages) if (isSeen(v.x, v.y) && v.tx + v.size >= x0 && v.tx <= x1 && v.ty + v.size >= y0 && v.ty <= y1) items.push({ o: v, k: 1, z: v.tx + v.ty + v.size * 2 - 1 });
    const inView = (b) => b.tx + b.size >= x0 && b.tx <= x1 && b.ty + b.size >= y0 && b.ty <= y1;
    const liveB = new Set();   // others' buildings in sight now are drawn as they are; the rest as last seen (T44)
    for (const b of g.buildings) if ((b.team === PLAYER || g.seesFoot(PLAYER, b)) && inView(b)) { items.push({ o: b, k: 2, z: b.tx + b.ty + b.size * 2 - 1 }); liveB.add(b.id); }
    if (g.fogOn) for (const k in g.mem[PLAYER]) { const m = g.mem[PLAYER][k]; if (!liveB.has(m.id) && inView(m)) items.push({ o: m, k: 7, z: m.tx + m.ty + m.size * 2 - 1 }); }
    for (const u of g.units) {
      if (u.hp <= 0 || u.hidden || u.inside || !(u.team === PLAYER || isVis(u.x, u.y))) continue;
      if (u.x < x0 || u.x > x1 || u.y < y0 || u.y > y1) continue;
      items.push({ o: u, k: 3, z: u.x + u.y + 0.2 });
    }
    for (const w of g.wanderers || []) if (isVis(w.x, w.y) && w.x > x0 && w.x < x1 && w.y > y0 && w.y < y1) items.push({ o: w, k: 5, z: w.x + w.y + 0.2 });
    for (const sh of g.shrines || []) if (isSeen(sh.x, sh.y) && inView(sh)) items.push({ o: sh, k: 8, z: sh.tx + sh.ty + sh.size * 2 - 1 });   // sacred sites (T82)
    for (const o of g.outlaws || []) if (isSeen(o.x, o.y) && o.x > x0 - 3 && o.x < x1 + 3 && o.y > y0 - 3 && o.y < y1 + 3) items.push({ o, k: 10, z: o.x + o.y });   // outlaw camps (T84)
    for (const o of g.outlaws || []) if (o.raid && isVis(o.raid.x, o.raid.y) && o.raid.x > x0 && o.raid.x < x1 && o.raid.y > y0 && o.raid.y < y1) items.push({ o, k: 11, z: o.raid.x + o.raid.y + 0.2 });   // raiders on the road (T84 slice 2)
    for (const r of g.relics || []) if (r.carrier < 0 && r.home < 0 && isVis(r.x, r.y) && r.x > x0 && r.x < x1 && r.y > y0 && r.y < y1) items.push({ o: r, k: 9, z: r.x + r.y });   // relics lying free, where your eyes are (T96)
    for (const f of g.fx || []) if (f.kind === 'ruin' && g.time - f.born < RUIN_LIFE && (isVis(f.x, f.y) || (f.pv && isSeen(f.x, f.y))) && f.x > x0 && f.x < x1 && f.y > y0 && f.y < y1) items.push({ o: f, k: 6, z: f.tx + f.ty + f.size * 2 - 1.5 });
    this.orderAround(items);
    // where each village's name and folk count are printed (T-145): a unit's name label there is left out, so the two never print over each other
    this._vlab = [];
    if (z > 0.7) { ctx.font = `${Math.round(11 * z + 2)}px Georgia, serif`; for (const it of items) if (it.k === 1) { const v = it.o, [lx, ly] = this.toScreen(v.tx + v.size, v.ty + v.size), w = ctx.measureText(v.name || '').width / 2 + 4; this._vlab.push([lx - w, ly + 2, lx + w, ly + 18 + 12 * z]); } }
    items.sort((a, b) => a.z - b.z);
    for (const it of items) {
      const e = it.o;
      if (it.k === 0) this.node(ctx, e, isVis(e.x, e.y), z);
      else if (it.k === 1) this.village(ctx, e, !(e.owner === PLAYER) && !isVis(e.x, e.y), ui, t, z);
      else if (it.k === 2) this.building(ctx, e, e.team !== PLAYER && !isVis(e.x, e.y), ui, t, z);
      else if (it.k === 3) this.unit(ctx, e, ui, t, z);
      else if (it.k === 5) this.wanderer(ctx, e, t, z);
      else if (it.k === 6) this.ruin(ctx, e, g, z);
      else if (it.k === 7) this.remembered(ctx, e, ui, t, z);
      else if (it.k === 8) this.shrine(ctx, e, g, isVis(e.x, e.y), t, z);
      else if (it.k === 10) this.outlawCamp(ctx, e, isVis(e.x, e.y), t, z);
      else if (it.k === 11) this.raiders(ctx, e, t, z);
      else if (it.k === 9) { const [rx, ry] = this.toScreen(e.x, e.y); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(rx, ry, 11 * z, 5 * z, 0, 0, 7); ctx.fill(); this.relicChest(ctx, rx, ry - 2 * z, 22 * z, t, e.id); this.hit(e, 'relic', rx - 13 * z, ry - 24 * z, rx + 13 * z, ry + 4 * z); }
      else this.prop(ctx, e, z);
    }
    for (const u of g.units) u.hidden = false; // re-set each tick by infiltrators
    this.effects(ctx, g, t, z, isVis);

    // projectiles
    ctx.strokeStyle = '#f3e2a0'; ctx.lineWidth = 2;
    for (const p of g.projectiles) {
      if (!isVis(p.x, p.y)) continue;
      const [sx, sy] = this.toScreen(p.x, p.y), a = p.ang || 0;
      if (p.stone) { ctx.fillStyle = '#6a665e'; ctx.strokeStyle = '#2a2622'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(sx, sy - 22 * z, 4.5 * z, 0, 7); ctx.fill(); ctx.stroke(); ctx.strokeStyle = '#f3e2a0'; ctx.lineWidth = 2; continue; }   // a siege stone, high in its arc
      const dx = (Math.cos(a) - Math.sin(a)) * HW, dy = (Math.cos(a) + Math.sin(a)) * HH, l = Math.hypot(dx, dy) || 1;
      ctx.beginPath(); ctx.moveTo(sx - (dx / l) * 9 * z, sy - 14 * z - (dy / l) * 9 * z); ctx.lineTo(sx, sy - 14 * z); ctx.stroke();
    }
    // floaters
    ctx.font = `bold ${Math.round(13 * Math.max(0.8, z))}px Georgia, serif`;
    ctx.textAlign = 'center';
    const fcol = { food: '#e58aa3', wood: '#d1a066', gold: GOLD, hurt: '#ff6a5a', hit: '#f4ecd8' };   // hurt/hit: damage numbers (Options)
    for (const f of g.floaters) {
      const [sx, sy0] = this.toScreen(f.x, f.y), sy = sy0 - 20 * z - f.age * 24 * z;
      ctx.globalAlpha = Math.max(0, 1 - f.age / 1.3);
      ctx.fillStyle = '#000'; ctx.fillText(f.text, sx + 1, sy + 1);
      ctx.fillStyle = fcol[f.res] || '#fff'; ctx.fillText(f.text, sx, sy);
    }
    ctx.globalAlpha = 1;

    this.fog.update();
    this.fog.draw(ctx, this);

    this.atmosphere(ctx, g);
    this.econOverlay(ctx, ui, t, z);
    this.routeOverlay(ctx, ui, t, z);
    this.orderLines(ctx, ui, t, z);
    this.flares(ctx, t, z);
    if (ui?.placing) this.ghost(ctx, g, ui);
    if (ui?.dragBox) {
      const b = ui.dragBox;
      ctx.fillStyle = 'rgba(240,226,160,0.12)'; ctx.strokeStyle = '#f0e2a0'; ctx.lineWidth = 1;
      ctx.fillRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0); ctx.strokeRect(b.x0 + 0.5, b.y0 + 0.5, b.x1 - b.x0, b.y1 - b.y0);
    }
    if (ui?.pings) for (const p of ui.pings) {
      const [sx, sy] = this.toScreen(p.x, p.y);
      ctx.strokeStyle = p.color; ctx.globalAlpha = Math.max(0, 1 - p.age / 0.8); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(sx, sy, HW * z * (0.4 + p.age * 1.2), HH * z * (0.4 + p.age * 1.2), 0, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  // what is under the cursor: topmost drawn thing whose sprite box holds the point
  hit(o, type, x0, y0, x1, y1) { this.hits.push({ o, type, x0, y0, x1, y1 }); }
  pick(sx, sy, types = null) {
    for (let i = this.hits.length - 1; i >= 0; i--) { const h = this.hits[i]; if ((!types || types.includes(h.type)) && sx >= h.x0 && sx <= h.x1 && sy >= h.y0 && sy <= h.y1) return h; }
    return null;
  }

  // ---------------------------------------------------------------- terrain extras
  // animated water over the baked river: drifting ripple arcs, foam lapping the banks, and sparkles on the sun side
  shimmer(ctx, g, x0, y0, x1, y1, t, isSeen, z) {
    const q = gfx.q; if (q < 1 && z < 0.5) return;
    ctx.lineWidth = Math.max(1, z); ctx.lineCap = 'round';
    const W = g.W, T = g.terrain, wet = (x, y) => x >= 0 && y >= 0 && x < W && y < g.H && (T[y * W + x] === T_WATER || T[y * W + x] === T_FORD);
    for (let y = Math.max(0, y0 | 0); y < Math.min(g.H, y1); y++) for (let x = Math.max(0, x0 | 0); x < Math.min(W, x1); x++) {
      if (T[y * W + x] !== T_WATER || !isSeen(x, y)) continue;
      const h = hash(x, y), ph = t * (0.9 + h * 0.5) + h * 40, s = Math.sin(ph), a = 0.08 + 0.2 * Math.max(0, s);
      const edge = q >= 1 && (!wet(x + 1, y) || !wet(x - 1, y) || !wet(x, y + 1) || !wet(x, y - 1));
      if (edge) {   // foam: a pulsing white line hugging the bank
        const [sx, sy] = this.toScreen(x + 0.5, y + 0.5), f = 0.25 + 0.25 * Math.sin(t * 1.6 + h * 30);
        ctx.strokeStyle = `rgba(240,248,250,${f})`; ctx.lineWidth = Math.max(1, 1.6 * z);
        ctx.beginPath(); ctx.ellipse(sx + Math.sin(t * 0.8 + h * 9) * 2 * z, sy, 9 * z, 3.6 * z, 0, 0.2, 2.6 + h); ctx.stroke(); ctx.lineWidth = Math.max(1, z);
      }
      if (a >= 0.14) {
        const [sx, sy] = this.toScreen(x + 0.3 + h * 0.4, y + 0.3 + hash(y, x) * 0.4), ox = Math.sin(ph * 0.7) * 3 * z;
        ctx.strokeStyle = `rgba(215,236,244,${a})`;
        ctx.beginPath(); ctx.moveTo(sx - 7 * z + ox, sy); ctx.quadraticCurveTo(sx + ox, sy - 2 * z * s, sx + 7 * z + ox, sy); ctx.stroke();
      }
      if (q >= 2 && h > 0.86 && s > 0.92) {   // a glint of sun
        const [sx, sy] = this.toScreen(x + 0.5, y + 0.5); ctx.fillStyle = 'rgba(255,252,230,.85)'; ctx.fillRect(sx - 1.5 * z, sy - 1.5 * z, 3 * z, 3 * z);
      }
    }
    ctx.lineCap = 'butt';
  }
  // spring floods (T81): brown meltwater over each ford's planks, with a pale current across it, while the fords are closed.
  // Drawn in code until the painted flooded-ford tile (ARTREQUIREMENTS priority 46) arrives.
  floodWash(ctx, g, x0, y0, x1, y1, t, isSeen, z) {
    const W = g.W, T = g.terrain;
    ctx.lineCap = 'round';
    for (let y = Math.max(0, y0 | 0); y < Math.min(g.H, y1); y++) for (let x = Math.max(0, x0 | 0); x < Math.min(W, x1); x++) {
      if (T[y * W + x] !== T_FORD || !isSeen(x, y)) continue;
      const h = hash(x, y);
      ctx.fillStyle = 'rgba(52,92,112,.93)'; this.diamond(ctx, x, y, 1, 1); ctx.fill();
      ctx.fillStyle = 'rgba(128,104,70,.32)'; this.diamond(ctx, x + 0.15, y + 0.15, 0.7, 0.7); ctx.fill();
      const [sx, sy] = this.toScreen(x + 0.5, y + 0.5), ph = t * 1.8 + h * 20, ox = ((ph % 6) - 3) * 2.2 * z;
      ctx.strokeStyle = `rgba(226,236,232,${0.25 + 0.2 * Math.sin(ph)})`; ctx.lineWidth = Math.max(1, 1.3 * z);
      ctx.beginPath(); ctx.moveTo(sx - 8 * z + ox, sy - 1.5 * z); ctx.quadraticCurveTo(sx + ox, sy - 3.5 * z, sx + 8 * z + ox, sy - 1.5 * z); ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }
  diamond(ctx, tx, ty, w, h) {
    const a = this.toScreen(tx, ty), b = this.toScreen(tx + w, ty), c = this.toScreen(tx + w, ty + h), d = this.toScreen(tx, ty + h);
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.closePath();
  }
  // drifting cloud shadows on the ground (high quality): big soft dark blobs that slide across the world
  clouds(ctx, t, z) {
    if (gfx.q < 2) return;
    const g = this.game, span = 90;
    for (let i = 0; i < 9; i++) {
      const sp = 0.35 + (i % 3) * 0.12, wx = ((i * 37.3 + t * sp) % (g.W + span)) - span / 2, wy = (i * 61.7 + Math.sin(t * 0.03 + i) * 8) % g.H;
      const [sx, sy] = this.toScreen(wx, wy), rx = (13 + (i % 4) * 4) * HW * z, ry = rx * 0.5;
      if (sx < -rx || sx > this.w + rx || sy < -ry || sy > this.h + ry) continue;
      const gr = ctx.createRadialGradient(sx, sy, 0, sx, sy, rx);
      gr.addColorStop(0, 'rgba(14,18,30,.16)'); gr.addColorStop(0.6, 'rgba(14,18,30,.08)'); gr.addColorStop(1, 'rgba(14,18,30,0)');
      ctx.save(); ctx.translate(sx, sy); ctx.scale(1, 0.5); ctx.translate(-sx, -sy); ctx.fillStyle = gr; ctx.fillRect(sx - rx, sy - rx, rx * 2, rx * 2); ctx.restore();
    }
  }
  // light haze toward the horizon, a gentle vignette and a very slow warm/cool colour-grade over the whole scene
  atmosphere(ctx, g) {
    if (gfx.q < 1) return;
    const w = this.w, h = this.h;
    let gr = ctx.createLinearGradient(0, 0, 0, h * 0.35); gr.addColorStop(0, 'rgba(196,208,224,.07)'); gr.addColorStop(1, 'rgba(196,208,224,0)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h * 0.35);
    if (!this._vig || this._vig.w !== w || this._vig.h !== h) {
      const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
      const r = x.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.45, w / 2, h / 2, Math.hypot(w, h) * 0.58);
      r.addColorStop(0, 'rgba(8,6,2,0)'); r.addColorStop(1, 'rgba(8,6,2,.3)'); x.fillStyle = r; x.fillRect(0, 0, w, h);
      this._vig = c; c.w = w; c.h = h;
    }
    ctx.drawImage(this._vig, 0, 0, w, h);
    if (gfx.q >= 2) {   // a 16-minute day: warm dawn, clear noon, amber dusk, cool dusk. Kept very light so colours stay true.
      const ph = ((g.time || 0) / 960 + 0.28) % 1, k = Math.sin(ph * Math.PI * 2);
      const warm = Math.max(0, -k) * 0.5 + Math.max(0, Math.sin(ph * Math.PI * 4)) * 0.0;
      ctx.fillStyle = k < -0.2 ? `rgba(40,56,110,${Math.min(0.2, (-k - 0.2) * 0.25)})` : `rgba(255,170,70,${Math.max(0, 0.1 - Math.abs(k) * 0.1 + (Math.abs(k) < 0.35 ? 0.06 : 0))})`;
      ctx.fillRect(0, 0, w, h);
    }
  }
  // while placing: where your castles, temples and taverns sway villages (no limit on where you may build), and your stores (haul)
  territory(ctx, g) {
    ctx.save();
    const z = this.cam.zoom;
    ctx.lineWidth = 2; ctx.setLineDash([8, 8]);
    for (const b of g.buildings) {
      if (b.team !== PLAYER || b.built < 1 || b.hp <= 0 || !INFLUENCE[b.kind]) continue;
      const inf = INFLUENCE[b.kind], [sx, sy] = this.toScreen(b.x, b.y), R = inf.r * Math.SQRT2;
      const weak = inf.guard && g.guardOf(b) < 1;
      ctx.strokeStyle = weak ? 'rgba(220,170,120,0.35)' : 'rgba(244,220,122,0.55)'; ctx.fillStyle = weak ? 'rgba(220,170,120,0.03)' : 'rgba(244,220,122,0.05)';
      ctx.beginPath(); ctx.ellipse(sx, sy, R * HW * z, R * HH * z, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------- scenery
  sprite(ctx, c, sx, sy, w, flip = false, alpha = 1) {
    if (!c) return null;
    const h = (c.height / c.width) * w;
    if (alpha !== 1) ctx.globalAlpha = alpha;
    ctx.drawImage(c, sx - w / 2, sy - h, w, h);
    if (alpha !== 1) ctx.globalAlpha = 1;
    return h;
  }
  // a family on the road between villages: one or two figures, a bundle on the back
  wanderer(ctx, w, t, z) {
    for (let i = 0; i < w.n; i++) {
      const off = i * 0.45, [sx, sy] = this.toScreen(w.x - off * (w.face > 0 ? 1 : -1) * 0.5, w.y + off * 0.3), bob = Math.abs(Math.sin(t * 6 + i * 2 + w.id)) * 2 * z;
      const c = tinted('serf', w.team, 'trim', w.face < 0, 1.3);
      this.shadowAt(ctx, sx, sy + 1 * z, 5 * z, 2 * z, 0.3);
      if (c) this.sprite(ctx, c, sx, sy - bob, (c.width / c.height) * (i ? 32 : 38) * z, false, 1);
    }
  }
  // a real cast shadow: the sprite's own silhouette, flattened and sheared away from the sun (upper left), drawn under the sprite
  castShadow(ctx, img, sx, sy, w, h, flip = false, a = 0.3, len = 1) {
    if (gfx.q < 1 || !img || !(w > 4)) return;
    let sil = SIL.get(img);
    if (!sil) {
      const iw = img.width, ih = img.height; if (!iw || !ih) return;
      sil = document.createElement('canvas'); sil.width = iw; sil.height = ih;
      const c2 = sil.getContext('2d'); c2.drawImage(img, 0, 0); c2.globalCompositeOperation = 'source-in'; c2.fillStyle = '#0b0d05'; c2.fillRect(0, 0, iw, ih);
      SIL.set(img, sil);
    }
    ctx.save(); ctx.globalAlpha = a;
    ctx.transform(1, 0, -0.62 * len, -0.26 * len, sx, sy);
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(sil, -w / 2, -h, w, h);
    ctx.restore();
  }
  shadowAt(ctx, sx, sy, rx, ry, a = 0.3) { ctx.fillStyle = `rgba(10,12,4,${a})`; ctx.beginPath(); ctx.ellipse(sx, sy, rx, ry, 0, 0, 7); ctx.fill(); }
  prop(ctx, p, z) {
    const [sx, sy] = this.toScreen(p.x, p.y);
    const w = (p.k === 'rock' ? 36 : p.k === 'bush_s' ? 34 : 28) * z;
    this.sprite(ctx, tinted(p.k, 0, null, p.f), sx, sy + 3 * z, w);
  }
  node(ctx, n, vis, z) {
    const h = hash(n.x, n.y), [sx, sy] = this.toScreen(n.x + 0.5, n.y + 0.55), a = vis ? 1 : 0.65;
    if (n.kind === 'tree') {
      const v = (h * 6) | 0, sp = n.v === 'pine' ? 'pine' : n.v === 'palm' ? 'palm' : 'oak';
      const c = tinted(sp, 0, null, v & 1, sp === 'oak' ? [0.98, 1.1, 1.22][v % 3] : [0.95, 1, 1.08][v % 3]);
      const w = (sp === 'oak' ? 50 + h * 22 : sp === 'pine' ? 40 + h * 16 : 44 + h * 14) * z;
      this.shadowAt(ctx, sx + 4 * z, sy - 1 * z, w * 0.2, 4 * z, 0.22 * a);
      if (c) this.castShadow(ctx, c, sx, sy + 2 * z, w, (c.height / c.width) * w, false, 0.34 * a, 1.1);
      this.sprite(ctx, c, sx, sy + 2 * z, w, false, a);
      this.hit(n, 'node', sx - w * 0.22, sy - w * 0.9, sx + w * 0.22, sy + 2 * z);
    } else if (n.kind === 'gold') {
      this.shadowAt(ctx, sx, sy, 22 * z, 6 * z, 0.3 * a);
      this.sprite(ctx, tinted('gold', 0, null, h > 0.5), sx, sy + 4 * z, 50 * z, false, a);
      this.hit(n, 'node', sx - 22 * z, sy - 24 * z, sx + 22 * z, sy + 4 * z);
    } else if (MATS.includes(n.kind)) {
      const art = (n.amount < (n.max || 1) / 2 && ORE_ART[n.kind + '_half']) || ORE_ART[n.kind];   // (painted deposits, full and half-dug, once delivered: priority 18)
      const c = art || oreSprite(n.kind, h > 0.5), w = (n.kind === 'stone' ? 46 : 54) * z;
      this.shadowAt(ctx, sx, sy, 22 * z, 6 * z, 0.3 * a);
      this.sprite(ctx, c, sx, sy + 4 * z, w, art ? h > 0.5 : false, a);
      this.hit(n, 'node', sx - 22 * z, sy - 22 * z, sx + 22 * z, sy + 4 * z);
    } else {
      this.shadowAt(ctx, sx, sy, 20 * z, 5 * z, 0.3 * a);
      this.sprite(ctx, tinted('berry', 0, null, h > 0.5), sx, sy + 4 * z, 46 * z, false, a);
      this.hit(n, 'node', sx - 20 * z, sy - 30 * z, sx + 20 * z, sy + 4 * z);
    }
  }
  badge(ctx, x, y, n, f, z) {
    const r = 9 * z + 2;
    ctx.fillStyle = f.dark; ctx.strokeStyle = f.accent; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = `bold ${Math.round(10 * z + 3)}px Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(n, x, y + 1); ctx.textBaseline = 'alphabetic';
  }
  pennant(ctx, px, py, z, t, prim, acc, phase = 0) {
    const w = 15 * z, h = 9 * z, n = 5;
    ctx.fillStyle = prim; ctx.beginPath(); ctx.moveTo(px, py);
    for (let i = 1; i <= n; i++) ctx.lineTo(px + (w * i) / n, py + Math.sin(t * 4 + phase + i) * h * 0.12 * (i / n));
    for (let i = n; i >= 0; i--) ctx.lineTo(px + (w * i) / n, py + h + Math.sin(t * 4 + phase + i) * h * 0.12 * (i / n));
    ctx.closePath(); ctx.fill(); ctx.strokeStyle = acc; ctx.lineWidth = 1; ctx.stroke();
  }
  // The economy made visible: each own market wears four pips (supply, works, homes, service: lit when linked). Select a market, or press E,
  // to see its district ring and the lines along which goods and folk flow to it.
  // signals to allies (T54): the mark rings out in the signalling house's colour for SIGNAL.show seconds (the painted flare mark of
  // ARTREQUIREMENTS priority 29 stands on it once delivered; until then a pennant drawn here), and each answering band's road to it is dashed
  flares(ctx, t, z) {
    const g = this.game, list = g.shownFlares?.(PLAYER); if (!list?.length) return;
    ctx.save();
    for (const f of list) {
      const [x, y] = this.toScreen(f.x, f.y), col = HOUSES[f.team].accent;
      for (const b of f.bands) {
        const [bx, by] = this.toScreen(b.x, b.y);
        ctx.setLineDash([6 * z, 6 * z]); ctx.lineDashOffset = -t * 18; ctx.lineWidth = Math.max(1.5, 2 * z);
        ctx.strokeStyle = 'rgba(20,14,8,0.45)'; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(x, y); ctx.stroke();
        ctx.strokeStyle = HOUSES[b.team].accent; ctx.lineWidth = Math.max(1, 1.2 * z); ctx.stroke();
      }
      ctx.setLineDash([]);
      if (f.age > SIGNAL.show) continue;
      const fade = Math.max(0, 1 - f.age / SIGNAL.show);
      for (let i = 0; i < 2; i++) {
        const ph = ((f.age * 0.9) + i * 0.5) % 1;
        ctx.globalAlpha = fade * (1 - ph); ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.5, 2.5 * z);
        ctx.beginPath(); ctx.ellipse(x, y, (6 + ph * 34) * z, (3 + ph * 17) * z, 0, 0, 7); ctx.stroke();
      }
      ctx.globalAlpha = fade;
      if (!this.mark(ctx, 'flare', x, y, 34 * z, col)) {   // until painted: a pole and a pennant in the house's colour
        ctx.strokeStyle = '#2a1c10'; ctx.lineWidth = Math.max(1.2, 2 * z); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 34 * z); ctx.stroke();
        const wv = Math.sin(t * 6) * 2.5 * z;
        ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x, y - 34 * z); ctx.lineTo(x + 20 * z, y - 27 * z + wv); ctx.lineTo(x, y - 20 * z); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(20,14,8,0.6)'; ctx.lineWidth = 1; ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }
  // T67: where men fell in a filed battle the field keeps a broken spear, a dropped shield or (a king) his fallen banner, fading over
  // AFTERMATH.fade s at the end of AFTERMATH.field s. Fog: a battle of the player's shows wherever he has explored (his men saw it fall);
  // anyone else's only where he can see now. Painted pieces (ARTREQUIREMENTS priority 39) replace the drawn ones once delivered.
  camps(ctx, g, x0, y0, x1, y1, isSeen, isVis, z, t) {
    if (!g.camps?.length) return;
    ctx.save();
    for (const c of g.camps) {
      if (c.x < x0 - 3 || c.x > x1 + 3 || c.y < y0 - 3 || c.y > y1 + 3 || !(c.team === PLAYER ? isSeen(c.x, c.y) : isVis(c.x, c.y))) continue;   // (a rival's camp only where your eyes are)
      const [sx, sy] = this.toScreen(c.x, c.y), col = HOUSES[c.team]?.primary || '#8a7a5a', k = Math.max(0.25, c.built);
      ctx.fillStyle = 'rgba(46,32,20,0.25)'; ctx.beginPath(); ctx.ellipse(sx, sy, 50 * z, 22 * z, 0, 0, 7); ctx.fill();   // trodden ground
      ctx.fillStyle = '#3a3026'; for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283; ctx.beginPath(); ctx.ellipse(sx + Math.cos(a) * 5 * z, sy + Math.sin(a) * 2.5 * z, 1.6 * z, 1 * z, 0, 0, 7); ctx.fill(); }   // the fire ring's stones
      if (c.built >= 1) { const a = 0.55 + Math.sin(t * 9 + c.id) * 0.15, gr = 9 * z, g2 = ctx.createRadialGradient(sx, sy - 2 * z, 0, sx, sy - 2 * z, gr); g2.addColorStop(0, `rgba(255,170,60,${a})`); g2.addColorStop(1, 'rgba(255,110,30,0)'); ctx.fillStyle = g2; ctx.fillRect(sx - gr, sy - 2 * z - gr, gr * 2, gr * 2); }
      for (const [dx, dy] of [[-32, -12], [30, -14], [-4, 16]]) {   // three ridge tents of undyed canvas round the fire, a pennant of the house on the first
        const tx = sx + dx * z, ty = sy + dy * z, w = 18 * z, h = 24 * z * k;
        ctx.fillStyle = '#cbbd9c'; ctx.strokeStyle = '#4a3b28'; ctx.lineWidth = Math.max(1, 1.1 * z);
        ctx.beginPath(); ctx.moveTo(tx - w, ty); ctx.lineTo(tx, ty - h); ctx.lineTo(tx + w, ty); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#9d8f70'; ctx.beginPath(); ctx.moveTo(tx, ty - h); ctx.lineTo(tx + w, ty); ctx.lineTo(tx + w * 0.35, ty); ctx.closePath(); ctx.fill();   // the shaded flank
        ctx.fillStyle = '#2b2118'; ctx.beginPath(); ctx.moveTo(tx - 4 * z, ty); ctx.lineTo(tx, ty - h * 0.45); ctx.lineTo(tx + 4 * z, ty); ctx.closePath(); ctx.fill();   // the door flap
        if (dx < 0 && dy < 0 && c.built >= 1) { ctx.strokeStyle = '#4a3420'; ctx.beginPath(); ctx.moveTo(tx, ty - h); ctx.lineTo(tx, ty - h - 12 * z); ctx.stroke(); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(tx, ty - h - 12 * z); ctx.lineTo(tx + 10 * z, ty - h - 9 * z); ctx.lineTo(tx, ty - h - 6 * z); ctx.closePath(); ctx.fill(); }
      }
    }
    ctx.restore();
  }
  // a sacred site (T82): the painted shrine (ARTREQUIREMENTS priority 48) once delivered, else a ring of standing stones round an altar drawn
  // in code; the holder's pennant (who holds a site is word every house hears) and, where your eyes are, the bar of a house taking it
  shrine(ctx, s, g, live, t, z) {
    const [sx, sy] = this.toScreen(s.x, s.y), state = live && s.contest ? 'contested' : s.holder >= 0 ? 'held' : 'free', img = SHRINE_ART[state] || SHRINE_ART.free;
    ctx.save();
    if (img) { const w = 112 * z, h = (img.height / img.width) * w; ctx.drawImage(img, sx - w / 2, sy + 26 * z - h, w, h); }
    else {
      ctx.fillStyle = 'rgba(70,58,40,0.35)'; ctx.beginPath(); ctx.ellipse(sx, sy, 46 * z, 23 * z, 0, 0, 7); ctx.fill();   // ground worn by pilgrims
      const stone = (a, tall) => { const x = sx + Math.cos(a) * 34 * z, y = sy + Math.sin(a) * 16 * z, w = 5.5 * z, h = tall * z;
        const body = () => { ctx.beginPath(); ctx.moveTo(x - w, y); ctx.lineTo(x - w * 0.9, y - h + w); ctx.quadraticCurveTo(x - w * 0.6, y - h - w * 0.4, x + w * 0.2, y - h); ctx.quadraticCurveTo(x + w, y - h + w * 0.3, x + w, y - h + w * 1.2); ctx.lineTo(x + w * 0.9, y); ctx.closePath(); };   // (a weathered, rounded top)
        body(); ctx.fillStyle = '#807c73'; ctx.fill();
        ctx.save(); body(); ctx.clip(); ctx.fillStyle = '#5a5750'; ctx.fillRect(x + w * 0.25, y - h - w, w, h + w); ctx.fillStyle = 'rgba(255,240,210,0.18)'; ctx.fillRect(x - w, y - h - w, w * 0.5, h + w); ctx.restore();   // (shaded flank, sunlit edge)
        body(); ctx.strokeStyle = '#2c2a26'; ctx.lineWidth = Math.max(1, z); ctx.stroke();
        ctx.fillStyle = 'rgba(96,120,70,0.7)'; ctx.fillRect(x - w, y - 3 * z, w * 2, 3 * z); };   // (moss at the foot)
      const ring = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => (i / 8) * 6.283 + 0.2);
      for (const a of ring) if (Math.sin(a) < 0) stone(a, 20 + ((a * 7) % 6));   // the stones behind the altar
      ctx.fillStyle = '#8b867a'; ctx.strokeStyle = '#2c2a26'; ctx.lineWidth = Math.max(1, z);   // the altar: a flat slab on a plinth
      ctx.fillRect(sx - 12 * z, sy - 8 * z, 24 * z, 8 * z); ctx.strokeRect(sx - 12 * z, sy - 8 * z, 24 * z, 8 * z);
      ctx.fillStyle = '#a39e90'; ctx.beginPath(); ctx.ellipse(sx, sy - 8 * z, 14 * z, 4 * z, 0, 0, 7); ctx.fill(); ctx.stroke();
      if (s.holder >= 0) { const a = 0.5 + Math.sin(t * 3 + s.id) * 0.2, gr = ctx.createRadialGradient(sx, sy - 10 * z, 0, sx, sy - 10 * z, 10 * z); gr.addColorStop(0, `rgba(255,214,120,${a})`); gr.addColorStop(1, 'rgba(255,190,80,0)'); ctx.fillStyle = gr; ctx.fillRect(sx - 10 * z, sy - 20 * z, 20 * z, 20 * z); }   // (votive lamps burn for a holder)
      for (const a of ring) if (Math.sin(a) >= 0) stone(a, 20 + ((a * 7) % 6));   // and those before it
    }
    if (s.holder >= 0) {   // the holder's pennant on a pole beside the altar
      const px = sx + 16 * z, py = sy - 4 * z, col = HOUSES[s.holder]?.primary || '#8a7a5a';
      ctx.strokeStyle = '#3a2a18'; ctx.lineWidth = Math.max(1, 1.4 * z); ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py - 34 * z); ctx.stroke();
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(px, py - 34 * z); ctx.lineTo(px + 14 * z + Math.sin(t * 4 + s.id) * 2 * z, py - 29 * z); ctx.lineTo(px, py - 24 * z); ctx.closePath(); ctx.fill();
    }
    if (live && (s.contest || (s.who >= 0 && s.who !== s.holder && s.prog > 0) || (s.holder >= 0 && s.prog < 1))) {   // a house taking it, or two houses holding it in contest
      const w = 40 * z, y = sy - 46 * z;
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(sx - w / 2 - 1, y - 1, w + 2, 6);
      ctx.fillStyle = s.contest ? '#d8c060' : HOUSES[s.who]?.primary || '#ccc'; ctx.fillRect(sx - w / 2, y, w * (s.contest ? 1 : s.prog), 4);
    }
    ctx.restore();
    this.hit(s, 'shrine', sx - 40 * z, sy - 40 * z, sx + 40 * z, sy + 18 * z);
  }
  // an outlaw camp (T84): the painted camp (ARTREQUIREMENTS priority 51) once delivered, else drawn in code: a ragged hide lean-to and a brush
  // shelter round a fire, a gibbet of stolen pots; its band (hooded men with spear and club) round the fire only where your eyes are now
  // (out of sight the camp is drawn as last explored, empty). A broken camp is cold ash and a fallen shelter.
  outlawCamp(ctx, o, live, t, z) {
    const [sx, sy] = this.toScreen(o.x, o.y), lit = (live ? o.men : o.pm ?? o.max) > 0, img = OUTLAW_ART[lit ? 'camp' : 'burnt'];
    ctx.save();
    if (img) { const w = 96 * z, h = (img.height / img.width) * w; ctx.drawImage(img, sx - w / 2, sy + 20 * z - h, w, h); }
    else {
      ctx.fillStyle = 'rgba(40,30,18,0.32)'; ctx.beginPath(); ctx.ellipse(sx, sy, 42 * z, 20 * z, 0, 0, 7); ctx.fill();   // trodden ground
      ctx.fillStyle = '#2f2a22'; for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; ctx.beginPath(); ctx.ellipse(sx + Math.cos(a) * 5 * z, sy + Math.sin(a) * 2.5 * z, 1.5 * z, 1 * z, 0, 0, 7); ctx.fill(); }   // fire stones
      ctx.fillStyle = lit ? '#3b2b1c' : '#2a2a2a'; ctx.beginPath(); ctx.ellipse(sx, sy, 3.5 * z, 1.6 * z, 0, 0, 7); ctx.fill();   // ash
      if (lit) { const a = 0.55 + Math.sin(t * 8 + o.id) * 0.15, gr = 8 * z, g2 = ctx.createRadialGradient(sx, sy - 2 * z, 0, sx, sy - 2 * z, gr); g2.addColorStop(0, `rgba(255,150,50,${a})`); g2.addColorStop(1, 'rgba(255,100,30,0)'); ctx.fillStyle = g2; ctx.fillRect(sx - gr, sy - 2 * z - gr, gr * 2, gr * 2); }
      const lean = (x, y, w, h, down) => {   // a lean-to of poles and patched hides (fallen flat when the camp is broken)
        ctx.lineWidth = Math.max(1, 1.2 * z); ctx.strokeStyle = '#3a2a18';
        if (down) { ctx.fillStyle = '#5a4630'; ctx.beginPath(); ctx.moveTo(x - w, y); ctx.lineTo(x + w, y - 3 * z); ctx.lineTo(x + w * 0.8, y + 3 * z); ctx.lineTo(x - w * 0.9, y + 4 * z); ctx.closePath(); ctx.fill(); ctx.stroke(); return; }
        ctx.fillStyle = '#6b5236'; ctx.beginPath(); ctx.moveTo(x - w, y); ctx.lineTo(x - w * 0.6, y - h); ctx.lineTo(x + w * 0.7, y - h * 0.8); ctx.lineTo(x + w, y); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#4e3b26'; ctx.fillRect(x - w * 0.3, y - h * 0.75, w * 0.5, h * 0.35); ctx.fillStyle = '#7d6444'; ctx.fillRect(x + w * 0.15, y - h * 0.55, w * 0.4, h * 0.3);   // (patches)
        ctx.beginPath(); ctx.moveTo(x - w * 0.6, y - h); ctx.lineTo(x - w * 0.75, y - h - 5 * z); ctx.moveTo(x + w * 0.7, y - h * 0.8); ctx.lineTo(x + w * 0.85, y - h * 0.8 - 5 * z); ctx.stroke();   // (pole ends)
      };
      lean(sx - 24 * z, sy - 8 * z, 15 * z, 18 * z, !lit); lean(sx + 22 * z, sy - 10 * z, 12 * z, 14 * z, !lit);
      ctx.strokeStyle = '#3a2a18'; ctx.lineWidth = Math.max(1, 1.3 * z);   // a pole rack hung with stolen pots and a sack
      ctx.beginPath(); ctx.moveTo(sx + 26 * z, sy + 10 * z); ctx.lineTo(sx + 26 * z, sy - 6 * z); ctx.moveTo(sx + 38 * z, sy + 8 * z); ctx.lineTo(sx + 38 * z, sy - 8 * z); ctx.moveTo(sx + 25 * z, sy - 5 * z); ctx.lineTo(sx + 39 * z, sy - 7 * z); ctx.stroke();
      ctx.fillStyle = '#5b5b58'; ctx.beginPath(); ctx.arc(sx + 30 * z, sy - 2 * z, 2.4 * z, 0, 7); ctx.fill(); ctx.fillStyle = '#a08860'; ctx.fillRect(sx + 33 * z, sy - 5 * z, 4 * z, 6 * z);
    }
    if (lit && live) {   // the band round the fire
      for (let i = 0; i < o.men; i++) {
        const a = (i / Math.max(1, o.men)) * 6.283 + 0.6, x = sx + Math.cos(a) * 19 * z, y = sy + Math.sin(a) * 9 * z + 3 * z, bob = Math.abs(Math.sin(t * 2 + i * 1.7 + o.id)) * 1 * z;
        this.outlawMan(ctx, x, y, z, Math.cos(a) > 0 ? -1 : 1, i, bob, null);
      }
    }
    ctx.restore();
    this.hit(o, 'outlaw', sx - 40 * z, sy - 34 * z, sx + 40 * z, sy + 16 * z);
  }
  // a raiding party on the road (T84 slice 2): its men walking in a file, drawn only where your eyes are now; the painted walk frames
  // (priority 51, outlaw_walk1-4) once delivered, else the same hooded men as at the fire, with a sack on the back of one carrying plunder
  raiders(ctx, o, t, z) {
    const r = o.raid, [sx, sy] = this.toScreen(r.x, r.y), moving = !r.hold && r.path.length > 0, f = r.f || 1;
    ctx.save();
    for (let i = 0; i < r.n; i++) {
      const x = sx + (i ? -8 * z * f : 0), y = sy + (i ? -3 * z : 0), frame = moving ? 1 + (Math.floor(t * 8 + i * 2) % 4) : 0, bob = moving ? Math.abs(Math.sin(t * 8 + i)) * 1.2 * z : 0;
      this.outlawMan(ctx, x, y, z, f, i, bob, frame || null);
      if (i === 0 && (r.loot > 0 || r.grain > 0)) { ctx.fillStyle = '#a08860'; ctx.strokeStyle = '#4a3a22'; ctx.lineWidth = Math.max(1, 0.7 * z); ctx.beginPath(); ctx.ellipse(x - f * 4.5 * z, y - 13 * z - bob, 3.2 * z, 4 * z, 0, 0, 7); ctx.fill(); ctx.stroke(); }   // (a sack of plunder on his back)
    }
    ctx.restore();
    this.hit(r, 'raiders', sx - 16 * z, sy - 30 * z, sx + 16 * z, sy + 6 * z);
  }
  // one outlaw (f: -1 faces right, 1 left; frame 1-4 a walk frame, null standing): painted once delivered, else drawn in code
  outlawMan(ctx, x, y, z, f, i, bob, frame) {
    {
      const fig = (frame && OUTLAW_ART[`outlaw_walk${frame}`]) || OUTLAW_ART.outlaw;
      this.shadowAt(ctx, x, y + 1 * z, 4.5 * z, 1.8 * z, 0.3);
      if (fig) { const h = 30 * z, w = (fig.width / fig.height) * h; ctx.save(); if (f < 0) { ctx.translate(x, 0); ctx.scale(-1, 1); ctx.translate(-x, 0); } ctx.drawImage(fig, x - w / 2, y - h - bob, w, h); ctx.restore(); return; }
      {
        const h = 22 * z;   // a hooded man in a dun cloak, a spear or club in hand
        ctx.fillStyle = '#3c3a26'; ctx.strokeStyle = '#17150d'; ctx.lineWidth = Math.max(1, 0.8 * z);
        ctx.beginPath(); ctx.moveTo(x - 4.5 * z, y - bob); ctx.lineTo(x - 3 * z, y - h * 0.72 - bob); ctx.lineTo(x + 3 * z, y - h * 0.72 - bob); ctx.lineTo(x + 4.5 * z, y - bob); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#2c2a1c'; ctx.beginPath(); ctx.arc(x, y - h * 0.8 - bob, 3.2 * z, 0, 7); ctx.fill(); ctx.stroke();   // the hood
        ctx.fillStyle = '#b48a64'; ctx.beginPath(); ctx.arc(x + f * 1 * z, y - h * 0.79 - bob, 1.5 * z, 0, 7); ctx.fill();   // a face in its shadow
        ctx.strokeStyle = '#5a4127'; ctx.lineWidth = Math.max(1, 1.1 * z); ctx.beginPath();
        if (i % 2) { ctx.moveTo(x + f * 5 * z, y - bob); ctx.lineTo(x + f * 6 * z, y - h * 1.15 - bob); ctx.stroke(); ctx.fillStyle = '#8a8a86'; ctx.beginPath(); ctx.moveTo(x + f * 6 * z, y - h * 1.15 - bob); ctx.lineTo(x + f * 5 * z, y - h * 1.0 - bob); ctx.lineTo(x + f * 7 * z, y - h * 1.0 - bob); ctx.closePath(); ctx.fill(); }   // a spear
        else { ctx.moveTo(x + f * 4 * z, y - h * 0.35 - bob); ctx.lineTo(x + f * 8 * z, y - h * 0.75 - bob); ctx.stroke(); ctx.fillStyle = '#4a3420'; ctx.beginPath(); ctx.arc(x + f * 8 * z, y - h * 0.75 - bob, 1.8 * z, 0, 7); ctx.fill(); }   // a club
      }
    }
  }
  // a relic chest (T96): the painted chest (ARTREQUIREMENTS priority 48) once delivered, else an oak box with iron straps, a pitched lid with a
  // gilt ridge and a warm glow at the seam, drawn in code; (x, y) is the foot of the chest, w its width
  relicChest(ctx, x, y, w, t, id = 0) {
    const img = RELIC_ART.relic;
    ctx.save();
    const glow = 0.35 + Math.sin(t * 2.5 + id) * 0.15, gr = ctx.createRadialGradient(x, y - w * 0.45, 0, x, y - w * 0.45, w * 0.9);
    gr.addColorStop(0, `rgba(255,214,120,${glow})`); gr.addColorStop(1, 'rgba(255,190,80,0)'); ctx.fillStyle = gr; ctx.fillRect(x - w, y - w * 1.4, w * 2, w * 1.6);
    if (img) { const h = (img.height / img.width) * w; ctx.drawImage(img, x - w / 2, y - h, w, h); ctx.restore(); return; }
    const bw = w * 0.8, bh = w * 0.42, lh = w * 0.26, lw = Math.max(1, w / 18);
    ctx.lineWidth = lw; ctx.strokeStyle = '#1e140a';
    ctx.fillStyle = '#6b4424'; ctx.fillRect(x - bw / 2, y - bh, bw, bh); ctx.strokeRect(x - bw / 2, y - bh, bw, bh);   // the oak body
    ctx.fillStyle = '#7d5530'; ctx.beginPath(); ctx.moveTo(x - bw / 2, y - bh); ctx.lineTo(x - bw * 0.38, y - bh - lh); ctx.lineTo(x + bw * 0.38, y - bh - lh); ctx.lineTo(x + bw / 2, y - bh); ctx.closePath(); ctx.fill(); ctx.stroke();   // the pitched lid
    ctx.fillStyle = '#d8b04a'; ctx.fillRect(x - bw * 0.38, y - bh - lh - lw, bw * 0.76, lw * 1.6);   // the gilt ridge
    ctx.fillStyle = '#2c2a28'; for (const f of [-0.28, 0.28]) ctx.fillRect(x + bw * f - lw, y - bh - lh * 0.8, lw * 2, bh + lh * 0.8);   // iron straps
    ctx.fillStyle = `rgba(255,220,140,${0.5 + glow * 0.5})`; ctx.fillRect(x - bw / 2 + lw, y - bh - lw * 0.5, bw - lw * 2, lw);   // light at the seam of the lid
    ctx.restore();
  }
  aftermath(ctx, g, x0, y0, x1, y1, isSeen, isVis, z) {
    const list = battleLitter(g, PLAYER); if (!list.length) return;
    ctx.save();
    for (const f of list) {
      if (f.x < x0 || f.x > x1 || f.y < y0 || f.y > y1 || !(f.mine ? isSeen(f.x, f.y) : isVis(f.x, f.y))) continue;
      const [sx, sy] = this.toScreen(f.x, f.y), col = HOUSES[f.team]?.primary || '#8a7a5a', flip = f.turn < 0.5 ? 1 : -1;
      ctx.globalAlpha = 0.9 * f.fade;
      ctx.fillStyle = 'rgba(46,32,20,0.28)'; ctx.beginPath(); ctx.ellipse(sx, sy, 10 * z, 4.5 * z, 0, 0, 7); ctx.fill();   // trampled earth
      const img = AFTER_ART[f.kind];
      if (img) {
        const pic = f.kind === 'banner' ? this.dyed(img, 'after_banner', col) : img, w = 24 * z, h = (img.height / img.width) * w;
        ctx.save(); ctx.translate(sx, sy); ctx.scale(flip, 1); ctx.drawImage(pic, -w / 2, -h * 0.75, w, h); ctx.restore();
        continue;
      }
      ctx.lineCap = 'round';
      if (f.kind === 'spear') {   // a broken ash shaft lying in two pieces, the iron head on the longer one
        const a = (f.turn - 0.5) * 0.9, dx = Math.cos(a) * flip, dy = Math.sin(a) * 0.5;
        for (const [c, w] of [['#24180c', 3], ['#b08a58', 1.6]]) {   // a dark edge under pale ash wood, so it reads on bare earth
          ctx.strokeStyle = c; ctx.lineWidth = Math.max(1, w * z);
          ctx.beginPath(); ctx.moveTo(sx - dx * 11 * z, sy - dy * 11 * z); ctx.lineTo(sx + dx * 2 * z, sy + dy * 2 * z); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(sx + dx * 4 * z, sy + dy * 4 * z + 1.5 * z); ctx.lineTo(sx + dx * 9 * z, sy + dy * 9 * z + 2.5 * z); ctx.stroke();
        }
        ctx.fillStyle = '#5c5f62'; ctx.beginPath(); ctx.moveTo(sx - dx * 11 * z, sy - dy * 11 * z - 1.6 * z); ctx.lineTo(sx - dx * 16 * z, sy - dy * 16 * z); ctx.lineTo(sx - dx * 11 * z, sy - dy * 11 * z + 1.6 * z); ctx.closePath(); ctx.fill();
      } else if (f.kind === 'shield') {   // a round wooden shield lying face up, iron boss and rim
        ctx.fillStyle = '#6b4c2e'; ctx.strokeStyle = '#2a1c10'; ctx.lineWidth = Math.max(1, 1.2 * z);
        ctx.beginPath(); ctx.ellipse(sx + flip * 2 * z, sy - 1 * z, 7 * z, 3.6 * z, flip * 0.15, 0, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#7d8083'; ctx.beginPath(); ctx.ellipse(sx + flip * 2 * z, sy - 1 * z, 1.8 * z, 1 * z, 0, 0, 7); ctx.fill();
      } else {   // a fallen banner: the pole lying aslant, the cloth in the house's colour crumpled on the ground
        ctx.strokeStyle = '#4a3420'; ctx.lineWidth = Math.max(1.2, 1.8 * z);
        ctx.beginPath(); ctx.moveTo(sx - flip * 14 * z, sy + 2 * z); ctx.lineTo(sx + flip * 8 * z, sy - 3 * z); ctx.stroke();
        ctx.fillStyle = col; ctx.strokeStyle = 'rgba(20,14,8,0.6)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(sx + flip * 8 * z, sy - 3 * z); ctx.lineTo(sx - flip * 2 * z, sy - 5 * z); ctx.lineTo(sx - flip * 4 * z, sy + 3 * z); ctx.lineTo(sx + flip * 3 * z, sy + 5 * z); ctx.lineTo(sx + flip * 7 * z, sy + 3 * z); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    }
    ctx.restore();
  }
  // a neutral painting dyed in a colour (multiply keeps the painting, the alpha keeps the shape), cached per key and colour
  dyed(img, key, tint) {
    const k = key + tint, m = (this._marks ||= new Map());
    if (!m.has(k)) { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0); x.globalCompositeOperation = 'multiply'; x.fillStyle = tint; x.fillRect(0, 0, c.width, c.height); x.globalCompositeOperation = 'destination-in'; x.drawImage(img, 0, 0); m.set(k, c); }
    return m.get(k);
  }
  // where each selected soldier of ours is going (T06): a faint line to a march's end, red for an attack-move or an attack, ending in a mark
  orderLines(ctx, ui, t, z) {
    if (!ui || ui.sel?.type !== 'units') return;
    const g = this.game; let n = 0;
    ctx.save(); ctx.lineWidth = Math.max(1, 1.4 * z); ctx.setLineDash([5 * z, 5 * z]); ctx.lineDashOffset = -t * 14;
    for (const id of ui.sel.ids) {
      const u = g.byId.get(id); if (!u || u.team !== PLAYER || u.hp <= 0 || u.inside != null || u.kind === 'camel') continue;
      const k = u.task?.type; let to = null;
      if (k === 'attack') { const e = g.byId.get(u.task.targetId); if (e && e.hp !== 0) to = [e.x, e.y]; }
      else if ((k === 'move' || k === 'amove') && u.path?.length) to = u.pathGoal || u.path[u.path.length - 1];
      else if (k === 'explore') to = [u.task.x, u.task.y];   // a scout exploring (T45): where he rides next
      const pt = g.patrolOf(u);
      if (!pt && (!to || Math.hypot(to[0] - u.x, to[1] - u.y) < 0.8)) continue;
      if (++n > 60) break;
      // a patrol (T39): its round drawn as a closed amber loop through the posts, a post ringed at each turn
      if (pt) {
        const ps = pt.pts.map(([x, y]) => this.toScreen(x, y));
        ctx.strokeStyle = 'rgba(20,14,8,0.4)'; ctx.lineWidth = Math.max(2, 3 * z); ctx.beginPath(); ps.concat([ps[0]]).forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
        ctx.strokeStyle = 'rgba(240,196,92,0.7)'; ctx.lineWidth = Math.max(1, 1.4 * z); ctx.stroke();
        for (const [x, y] of ps) { ctx.fillStyle = 'rgba(240,196,92,0.75)'; ctx.beginPath(); ctx.ellipse(x, y, 3.5 * z, 1.75 * z, 0, 0, 7); ctx.fill(); }
        if (!to || Math.hypot(to[0] - u.x, to[1] - u.y) < 0.8) continue;
      }
      const [ax, ay] = this.toScreen(u.x, u.y), [bx, by] = this.toScreen(to[0], to[1]);
      const col = k === 'move' ? 'rgba(159,224,143,0.55)' : k === 'explore' ? 'rgba(150,200,240,0.6)' : pt ? 'rgba(240,196,92,0.7)' : 'rgba(232,104,90,0.65)';
      // each leg is a dark under-stroke with the coloured dash on top, so it reads on pale sand and snow as well as grass
      const leg = (x0, y0, x1, y1, c, r) => {
        ctx.strokeStyle = 'rgba(20,14,8,0.4)'; ctx.lineWidth = Math.max(2, 3 * z); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
        ctx.strokeStyle = c; ctx.lineWidth = Math.max(1, 1.4 * z); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
        ctx.fillStyle = 'rgba(20,14,8,0.4)'; ctx.beginPath(); ctx.ellipse(x1, y1, r * 1.3 * z, r * 0.65 * z, 0, 0, 7); ctx.fill();
        ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x1, y1, r * z, r * 0.5 * z, 0, 0, 7); ctx.fill();
      };
      leg(ax, ay, bx, by, col, 4);
      // the legs still to come (Shift-queued waypoints, T02), each from the end of the last
      let px = bx, py = by;
      for (const w of k === 'attack' ? (u.task.then ? [{ x: u.task.then.x, y: u.task.then.y, a: true }, ...(u.task.then.next || [])] : []) : u.task.next || []) {
        const [cx, cy] = this.toScreen(w.x, w.y);
        leg(px, py, cx, cy, w.a ? 'rgba(232,104,90,0.6)' : 'rgba(159,224,143,0.55)', 3.5);
        px = cx; py = cy;
      }
    }
    ctx.restore();
  }
  // the loop of every selected camel: a dashed road through its markets, numbered, with a marching dot toward the next one
  routeOverlay(ctx, ui, t, z) {
    if (!ui || ui.sel?.type !== 'units') return;
    const g = this.game, seen = new Set(), zz = Math.max(0.7, Math.min(1.5, z));
    for (const u of g.units) {
      if (u.kind !== 'camel' || u.team !== PLAYER || !u.route || !ui.isSelected(u)) continue;
      const circ = g.circuitOf(u); if (circ.length < 2) continue;
      const key = circ.map((m) => m.id).join('-'); if (seen.has(key)) continue; seen.add(key);
      ctx.save(); ctx.lineWidth = 2.2; ctx.setLineDash([9, 7]); ctx.lineDashOffset = -t * 18; ctx.strokeStyle = 'rgba(244,214,120,0.85)'; ctx.lineJoin = 'round';
      ctx.beginPath();
      circ.concat([circ[0]]).forEach((m, i) => { const [x, y] = this.toScreen(m.x, m.y); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
      ctx.stroke(); ctx.setLineDash([]);
      circ.forEach((m, i) => {
        const [x, y] = this.toScreen(m.x, m.y, 2.2), own = m.team === PLAYER, cur = u.route.i === i;
        ctx.beginPath(); ctx.arc(x, y, (cur ? 12 : 10) * zz, 0, 7); ctx.fillStyle = own ? 'rgba(40,30,12,0.88)' : 'rgba(60,20,16,0.88)'; ctx.fill(); ctx.lineWidth = cur ? 3 : 2; ctx.strokeStyle = cur ? '#fff2b0' : own ? '#e2c15e' : '#f09a6a'; ctx.stroke();
        ctx.fillStyle = '#fff2c4'; ctx.font = `bold ${Math.round(12 * zz)}px Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(i === 0 ? 'H' : String(i), x, y + 1); ctx.textBaseline = 'alphabetic';
      });
      ctx.restore();
    }
  }
  econOverlay(ctx, ui, t, z) {
    const g = this.game, COL = { supply: '#e0a43c', works: '#8fb6d8', homes: '#7fc46a', service: '#c08ae0' }, ORDER = ['supply', 'works', 'homes', 'service'];
    const sel = ui?.selEntity?.(), all = !!ui?.showEcon;
    for (const m of g.buildings) {
      if (m.team !== PLAYER || m.kind !== 'market' || m.built < 1 || m.hp <= 0) continue;
      const [x0, y0, x1, y1] = this.viewBounds(DISTRICT.r);
      if (m.x < x0 || m.x > x1 || m.y < y0 || m.y > y1) continue;
      const d = g.district(m), [sx, sy] = this.toScreen(m.x, m.y);
      if (z > 0.45) {   // pips
        ctx.save(); ctx.translate(sx, sy - 58 * z);
        ctx.fillStyle = 'rgba(10,8,4,.7)'; ctx.beginPath(); ctx.roundRect(-26, -7, 52, 14, 6); ctx.fill();
        ORDER.forEach((k, i) => { ctx.beginPath(); ctx.arc(-18 + i * 12, 0, 4, 0, 7); ctx.fillStyle = d.links[k] > 0 ? COL[k] : '#4a4538'; ctx.fill(); });
        ctx.restore();
      }
      if (!(all || sel === m)) continue;
      ctx.save();
      ctx.beginPath(); for (let a = 0; a <= 48; a++) { const an = (a / 48) * 6.2832, [px, py] = this.toScreen(m.x + Math.cos(an) * DISTRICT.r, m.y + Math.sin(an) * DISTRICT.r); a ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
      ctx.fillStyle = d.thriving ? 'rgba(255,220,120,.07)' : 'rgba(255,255,255,.04)'; ctx.fill();
      ctx.setLineDash([8, 6]); ctx.lineWidth = 2; ctx.strokeStyle = d.thriving ? 'rgba(255,214,110,.8)' : 'rgba(240,226,160,.45)'; ctx.stroke();
      ctx.lineWidth = 2.5 * Math.max(0.7, z);
      for (const l of g.districtLinks(m)) {
        const [lx, ly] = this.toScreen(l.x, l.y);
        ctx.strokeStyle = COL[l.link]; ctx.globalAlpha = 0.85; ctx.setLineDash([7, 7]); ctx.lineDashOffset = -t * 22;
        ctx.beginPath(); ctx.moveTo(lx, ly - 10 * z); ctx.lineTo(sx, sy - 10 * z); ctx.stroke();
        ctx.setLineDash([]); ctx.beginPath(); ctx.arc(lx, ly - 10 * z, 4 * z + 1, 0, 7); ctx.fillStyle = COL[l.link]; ctx.fill();
      }
      ctx.restore();
    }
  }
  smoke(ctx, x, y, z, t, seed, dark = 0) {
    for (let i = 0; i < (dark ? 4 : 2); i++) {
      const ph = (t * (dark ? 0.45 : 0.3) + i / (dark ? 4 : 2) + seed * 0.37) % 1, s = dark ? 1.9 : 1;
      ctx.fillStyle = dark ? `rgba(48,44,40,${0.34 * (1 - ph)})` : `rgba(205,203,196,${0.16 * (1 - ph)})`;
      ctx.beginPath(); ctx.arc(x + Math.sin(ph * 5 + seed) * 3 * z + ph * 8 * z, y - ph * 44 * z * s * 0.7, (2 + ph * 5) * z * s, 0, 7); ctx.fill();
    }
  }

  // ---------------------------------------------------------------- villages
  village(ctx, v0, dim, ui, t, z) {
    const memo = this.game.villageMemo(PLAYER, v0);   // out of sight: drawn as last seen, lord, folk and bars (T46)
    const v = memo ? Object.assign(Object.create(v0), memo, { militia: 0, flash: 0, garrison: null }) : v0;
    const f = v.owner >= 0 ? HOUSES[v.owner] : null, team = v.owner;
    const cx = v.tx + v.size / 2, cy = v.ty + v.size / 2;
    // footing: a tinted diamond and trodden earth
    this.diamond(ctx, v.tx, v.ty, v.size, v.size);
    ctx.fillStyle = f ? f.primary : '#8a7a50'; ctx.globalAlpha = f ? 0.2 : 0.12; ctx.fill(); ctx.globalAlpha = 1;
    if (f) { ctx.strokeStyle = f.accent; ctx.lineWidth = 2; ctx.globalAlpha = 0.75; ctx.stroke(); ctx.globalAlpha = 1; }
    const comp = VCOMP[v.kind] || VCOMP.hamlet;
    const vsz = '1tile';
    // a village you founded shows the given village art by size: hamlet, then farmland, then a market town
    const art = v.founded ? ((v.pop || 0) <= 15 ? 'hamlet' : (v.pop || 0) <= 35 ? 'farm' : 'market') : (VART[v.kind] || 'hamlet');
    const vart = VIMG[vsz]?.[art];
    const grow = 0.85 + 0.3 * Math.min(1, (v.pop || 0) / 50);   // fuller villages look it
    const parts = vart ? [{ name: '#v', img: vart, dx: 0, dy: 0.2, w: VWIDE[vsz] * grow }] : comp.map(([name, dx, dy, w]) => ({ name, dx, dy, w })).sort((a, b) => a.dx + a.dy - (b.dx + b.dy));
    let top = 1e9, midx = 0, left = 1e9, right = -1e9, bottom = -1e9;
    if (dim) ctx.globalAlpha = 0.78;
    for (const p of parts) {
      // a painted village is its own ground diamond, p.w tiles across: its bottom corner sits p.w/2 below the centre of the village's square, so
      // the painting lies on its square (owner, 2026-10-20: pinned at 0.9 it floated most of a tile north, over the bushes behind it)
      const off = p.img ? p.w / 2 : 0.7, [sx, sy] = this.toScreen(cx + (p.img ? 0 : p.dx) + off, cy + (p.img ? 0 : p.dy) + off);
      const c = p.img || (p.name === 'village_cluster' && SIMG.hamlet ? SIMG.hamlet : tinted(p.name, team, 'banner', false));
      if (p.name === 'gold') this.shadowAt(ctx, sx, sy, p.w * HW * z * 0.5, 7 * z, 0.3);
      if (c && p.name !== 'gold' && !dim) this.castShadow(ctx, c, sx, sy, p.w * 2 * HW * z, (c.height / c.width) * p.w * 2 * HW * z * 0.9, false, 0.28, 0.8);
      const h = this.sprite(ctx, c, sx, sy, p.w * 2 * HW * z, false, 1);
      if (h != null) { const ww = p.w * 2 * HW * z; top = Math.min(top, sy - h); left = Math.min(left, sx - ww / 2); right = Math.max(right, sx + ww / 2); bottom = Math.max(bottom, sy); }
    }
    // the folk stay indoors (owner, 2026-10-20: the two old-style serfs idling at every door are gone); when the village is attacked, a
    // quarter muster outside, facing the attackers, drawn as levies of the village's lord's people (else the common painted levy)
    if (!dim) {
      const tin = v.owner >= 0 ? v.owner : -1, g = this.game, folk = [];
      const out = v.militia || 0;
      if (out > 0) {
        let ax = 1, ay = 1, best = 1e9;
        for (const u of g.units) if (u.hp > 0 && (u.task?.targetId === v.id || (v.owner >= 0 && g.isEnemy(v.owner, u.team)))) { const d = Math.hypot(u.x - v.x, u.y - v.y); if (d < best && d < 14) { best = d; ax = u.x - v.x; ay = u.y - v.y; } }
        const L = Math.hypot(ax, ay) || 1; ax /= L; ay /= L;
        for (let i = 0; i < out; i++) {
          const spread = (i - (out - 1) / 2) * 0.7, bob = Math.abs(Math.sin(t * 5 + i * 1.7)) * 0.08;
          folk.push({ x: v.x + ax * (v.size / 2 + 0.9) - ay * spread, y: v.y + ay * (v.size / 2 + 0.9) + ax * spread - bob, flip: ax - ay < 0, w: 44, mil: true });
        }
      }
      folk.sort((a, b) => a.x + a.y - (b.x + b.y));
      for (const f of folk) {
        const [fx, fy] = this.toScreen(f.x, f.y), c = (tin >= 0 && FUNIT[HOUSES[tin]?.faction]?.recruit) || SIMG.recruit || tinted('footman', tin, 'trim', f.flip, 1.15);
        this.shadowAt(ctx, fx, fy, 5 * z, 2 * z, 0.3);
        if (c) { ctx.save(); ctx.translate(fx, fy + 1 * z); if (!f.flip) ctx.scale(-1, 1); const w = (c.width / c.height) * USCALE.recruit * z; ctx.drawImage(c, -w / 2, -USCALE.recruit * z, w, USCALE.recruit * z); ctx.restore(); }   // (painted levies look right; turned to face the foe)
      }
    }
    if (v.flash > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(0.6, v.flash); this.diamond(ctx, v.tx, v.ty, v.size, v.size); ctx.fillStyle = '#fff'; ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
    ctx.globalAlpha = 1;
    this.hit(v0, 'village', left, top, right, bottom);
    const m = this.toScreen(cx, cy), W = v.size * HW * z * 1.4;
    this.bar(ctx, m[0] - W / 2, top - 14, W, 4, v.protection / v.maxProtection, '#c0473b');
    this.bar(ctx, m[0] - W / 2, top - 9, W, 4, v.loyalty / 100, '#5a9ad8');
    if (v.garrison?.length && v.owner === PLAYER) this.badge(ctx, m[0] + W / 2 + 12, top - 6, v.garrison.length, HOUSES[PLAYER], z);
    if (v.need && v.owner === PLAYER && v.need.team === PLAYER) {   // a village of yours asks for something (T56): the request mark over its bars, quickening in its last 30 s
      const left = v.need.until - this.game.time, bob = Math.sin(t * (left < 30 ? 6 : 2.5)) * 2 * z, mx = m[0], my = top - 20 - bob, s = Math.max(14, 20 * z);
      if (!this.mark(ctx, 'need', mx, my + s / 2, s)) {
        const r = s / 2.4;
        ctx.save(); ctx.globalAlpha = left < 30 ? 0.65 + 0.35 * Math.abs(Math.sin(t * 6)) : 1;
        ctx.beginPath(); ctx.arc(mx, my, r, 0, 7); ctx.fillStyle = '#efe0b4'; ctx.fill(); ctx.lineWidth = Math.max(1.2, 1.6 * z); ctx.strokeStyle = '#8a6a2a'; ctx.stroke();
        ctx.fillStyle = '#5a2c14'; ctx.font = `bold ${Math.round(r * 1.5)}px Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('!', mx, my + 0.5); ctx.textBaseline = 'alphabetic';
        ctx.restore();
      }
    }
    if (ui?.isSelected(v0)) { ctx.strokeStyle = '#f0e2a0'; ctx.lineWidth = 2.5; ctx.setLineDash([6, 4]); this.diamond(ctx, v.tx - 0.2, v.ty - 0.2, v.size + 0.4, v.size + 0.4); ctx.stroke(); ctx.setLineDash([]); }
    if (z > 0.7) { ctx.font = `${Math.round(11 * z + 2)}px Georgia, serif`; ctx.textAlign = 'center'; const [lx, ly] = this.toScreen(v.tx + v.size, v.ty + v.size); ctx.fillStyle = '#000'; ctx.fillText(v.name, lx + 1, ly + 15); ctx.fillStyle = '#f0e2b6'; ctx.fillText(v.name, lx, ly + 14); ctx.font = `${Math.round(9 * z + 2)}px Georgia, serif`; ctx.fillStyle = v.hunger ? '#e0866a' : '#cdbb8a'; ctx.fillText(`${Math.floor(v.pop)} folk`, lx, ly + 14 + 12 * z); }
  }

  // Draw order beside big footprints. A building is keyed by its front corner, which is right for things in front of it and wrong for things
  // at its sides: someone standing just east of its back corner would be drawn first and vanish behind its walls. Anything within a tile and a
  // half of a building or village footprint is put in front of it if it stands past its east or south edge, and behind it otherwise.
  orderAround(items) {
    const cell = 8, grid = new Map();
    for (const it of items) {
      if (it.k !== 1 && it.k !== 2) continue;
      const f = it.o;
      for (let gx = Math.floor((f.tx - 2) / cell); gx <= Math.floor((f.tx + f.size + 2) / cell); gx++) for (let gy = Math.floor((f.ty - 2) / cell); gy <= Math.floor((f.ty + f.size + 2) / cell); gy++) {
        const key = gx * 100000 + gy, l = grid.get(key); if (l) l.push(it); else grid.set(key, [it]);
      }
    }
    if (!grid.size) return;
    for (const it of items) {
      if (it.k === 1 || it.k === 2) continue;
      const o = it.o, x = it.k === 0 ? o.x + 0.5 : o.x, y = it.k === 0 ? o.y + 0.5 : o.y;
      const near = grid.get(Math.floor(x / cell) * 100000 + Math.floor(y / cell)); if (!near) continue;
      for (const f of near) {
        const b = f.o;
        if (x < b.tx - 1.5 || x > b.tx + b.size + 1.5 || y < b.ty - 1.5 || y > b.ty + b.size + 1.5) continue;
        const front = x >= b.tx + b.size || y >= b.ty + b.size;
        if (front && it.z <= f.z) it.z = f.z + 0.01;
        else if (!front && it.z >= f.z) it.z = f.z - 0.01;
      }
    }
  }

  // a fallen building's painted ruin, where its people have one; it fades, and goes at once if something is raised on the spot
  ruin(ctx, f, g, z) {
    const img = factionSprite(HOUSES[f.team]?.faction, f.ruin + '_ruin'); if (!img) return;
    if (g.buildings.some((b) => b.hp > 0 && b.tx < f.tx + f.size && b.tx + b.size > f.tx && b.ty < f.ty + f.size && b.ty + b.size > f.ty)) return;
    const [bx, by] = this.toScreen(f.tx + f.size, f.ty + f.size), w = f.size * 2 * HW * z * (FMUL[f.ruin] || 1), h = (img.height / img.width) * w;
    const age = g.time - f.born;
    ctx.globalAlpha = Math.max(0, Math.min(1, age / 1.5, (RUIN_LIFE - age) / (RUIN_LIFE / 3)));
    ctx.drawImage(img, bx - w / 2, by - h + f.size * HH * z * 0.34, w, h);
    ctx.globalAlpha = 1;
  }
  // a small name plate under a mine: a swatch of the mineral's colour and its name
  oreLabel(ctx, x, y, ore, z) {
    const s = Math.max(9, Math.round(10.5 * Math.min(1.3, z))), text = GOOD_LABEL[ore] || ore;
    ctx.font = `bold ${s}px Georgia, serif`; const tw = ctx.measureText(text).width, pw = tw + s * 1.6, ph = s * 1.45;
    ctx.fillStyle = 'rgba(20,14,8,0.78)'; ctx.beginPath(); ctx.roundRect(x - pw / 2, y, pw, ph, 3); ctx.fill();
    ctx.strokeStyle = GOOD_COLOR[ore] || '#cdbb8a'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = GOOD_COLOR[ore] || '#cdbb8a'; ctx.beginPath(); ctx.arc(x - pw / 2 + s * 0.65, y + ph / 2, s * 0.32, 0, 7); ctx.fill();
    ctx.fillStyle = '#f0e2b0'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(text, x - pw / 2 + s * 1.15, y + ph / 2 + 1); ctx.textAlign = 'start'; ctx.textBaseline = 'alphabetic';
  }
  // ---------------------------------------------------------------- buildings
  // a rival's building out of sight, drawn as it was last seen, greyed (T44); no queue, garrison, smoke or rally is known
  remembered(ctx, m, ui, t, z) {
    const b = { ...m, memo: true, queue: [], garrison: [], flash: 0, rally: null };
    ctx.save(); ctx.filter = 'grayscale(0.55) brightness(0.8)'; this.building(ctx, b, true, ui, t, z); ctx.restore();
  }
  building(ctx, b, dim, ui, t, z) {
    const f = HOUSES[b.team], prog = b.built, [name, mul] = BSPR[b.kind] || ['cottage', 1];
    const own = b.kind === 'village' ? null : b.kind === 'mine' ? paintedMine(f.faction, b.ore || 'stone') : factionSprite(f.faction, b.kind);   // the people's own painted building
    const raising = prog < 1 && own ? factionSprite(f.faction, b.kind + '_build') : null;   // painted building site, where there is one
    const c = raising || own || (b.kind === 'mine' ? mineSprite(b.ore || 'stone', b.team) : b.kind === 'village' && VIMG['1tile'].hamlet ? VIMG['1tile'].hamlet : tinted(name, b.team, 'banner'));
    const [bx, by] = this.toScreen(b.tx + b.size, b.ty + b.size);            // bottom corner of the footprint
    let w = b.size * 2 * HW * z * (own ? (FMUL[b.kind] || 1) : b.kind === 'village' ? 1.1 : mul), h = c ? (c.height / c.width) * w : 0;
    if (own && h > b.size * 2 * HW * z * 1.3) { h = b.size * 2 * HW * z * 1.3; w = (c.width / c.height) * h; }   // tall towers stay slim
    const dy = by - h + b.size * HH * z * 0.34;
    // house-colour footing
    this.diamond(ctx, b.tx, b.ty, b.size, b.size); ctx.fillStyle = f.primary; ctx.globalAlpha = 0.08; ctx.fill(); ctx.strokeStyle = f.primary; ctx.globalAlpha = 0.5; ctx.lineWidth = Math.max(1, 1.5 * z); ctx.stroke(); ctx.globalAlpha = 1;
    if (b.works?.wall && prog >= 1) { ctx.save(); this.diamond(ctx, b.tx + 0.06, b.ty + 0.06, b.size - 0.12, b.size - 0.12); ctx.strokeStyle = '#8d877a'; ctx.lineWidth = Math.max(2.5, 4.5 * z); ctx.stroke(); ctx.strokeStyle = 'rgba(40,34,26,.55)'; ctx.lineWidth = Math.max(1, 1.2 * z); ctx.stroke(); ctx.restore(); }   // a Curtain Wall: a stone ring on the footprint (T12)
    this.shadowAt(ctx, bx + 4 * z, by - b.size * HH * z * 0.5, w * 0.42, b.size * HH * z * 0.5, 0.22);
    if (c && prog >= 1) this.castShadow(ctx, c, bx, by - b.size * HH * z * 0.3, w, h * 0.92, false, dim ? 0.14 : 0.3, 0.9);
    ctx.save();
    if (dim) ctx.globalAlpha = 0.8;
    if (c) {
      if (prog < 1 && !raising) {
        const r = 0.2 + 0.8 * prog;
        ctx.beginPath(); ctx.rect(bx - w / 2 - 2, dy + h * (1 - r), w + 4, h * r + 2); ctx.clip();
        ctx.globalAlpha *= 0.94;
      }
      ctx.drawImage(c, bx - w / 2, dy, w, h);
    }
    ctx.restore();
    const live = b.memo ? this.game.byId.get(b.id) : b;   // (a remembered building answers clicks for the real one while it stands, T44)
    if (live && live.type === 'building' && live.hp > 0) this.hit(live, 'building', bx - w * 0.45, dy + h * 0.1, bx + w * 0.45, by);
    if (prog >= 1 && !dim && gfx.q >= 1) {
      this.damageFx(ctx, b, bx, dy, w, h, t, z);
      if (FLAGGED.has(b.kind) && b.hp > 0) { const px = bx + w * 0.08, py = dy + h * 0.02; ctx.strokeStyle = '#2a1c0e'; ctx.lineWidth = Math.max(1.5, 1.8 * z); ctx.beginPath(); ctx.moveTo(px, py + 20 * z); ctx.lineTo(px, py - 4 * z); ctx.stroke(); this.pennant(ctx, px, py - 3 * z, z, t, f.primary, f.accent, b.id); }
    } else if (prog < 1 && gfx.q >= 1) {   // builders raise dust at the foot of the works
      for (let i = 0; i < 3; i++) { const ph = (t * 1.2 + i / 3 + b.id * 0.2) % 1; ctx.fillStyle = `rgba(200,180,140,${0.35 * (1 - ph)})`; ctx.beginPath(); ctx.ellipse(bx + (i - 1) * w * 0.22, by - 4 * z - ph * 10 * z, (3 + ph * 5) * z, (2 + ph * 2.5) * z, 0, 0, 7); ctx.fill(); }
    }
    if (prog < 1 && raising) this.bar(ctx, bx - w * 0.3, by + 6 * z, w * 0.6, 5, prog, '#e2c15e');
    else if (prog < 1) {
      const top = dy + h * (1 - (0.2 + 0.8 * prog)) + 2, bot = by - 2 * z;
      ctx.strokeStyle = '#7a5c30'; ctx.lineWidth = Math.max(2, 3 * z);
      for (const k of [-0.34, 0, 0.34]) { ctx.beginPath(); ctx.moveTo(bx + k * w, bot - Math.abs(k) * w * 0.28); ctx.lineTo(bx + k * w, top - Math.abs(k) * 4); ctx.stroke(); }
      ctx.lineWidth = Math.max(1.5, 2 * z);
      for (let y = bot - 12 * z; y > top; y -= 18 * z) { ctx.beginPath(); ctx.moveTo(bx - 0.34 * w, y); ctx.lineTo(bx + 0.34 * w, y); ctx.stroke(); }
      this.bar(ctx, bx - w * 0.3, by + 6 * z, w * 0.6, 5, prog, '#e2c15e');
    } else if (!dim) {
      const sm = SMOKE[b.kind];
      if (sm) sm.forEach(([fx, fy], i) => this.smoke(ctx, bx - w / 2 + fx * w, dy + fy * h, z, t, b.id + i));
      if (b.kind === 'mine' && this.game.minersOf(b) > 0) for (let i = 0, n = this.game.minersOf(b); i < n; i++) {
        const a = i * 1.7 + b.id, wx = bx + (Math.cos(a) * 20 - 6) * z, wy = by + (Math.sin(a) * 6 + 4) * z, sw = Math.sin(t * 5 + i * 1.3) * 3 * z;
        ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(wx, wy, 4 * z, 1.8 * z, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#8a6a44'; ctx.fillRect(wx - 1.8 * z, wy - 8 * z, 3.6 * z, 7 * z);
        ctx.fillStyle = '#d9b48c'; ctx.beginPath(); ctx.arc(wx, wy - 10 * z, 2.2 * z, 0, 7); ctx.fill();
        ctx.strokeStyle = '#5a4630'; ctx.lineWidth = 1.2 * z; ctx.beginPath(); ctx.moveTo(wx + 1 * z, wy - 6 * z); ctx.lineTo(wx + 6 * z + sw, wy - 11 * z - sw); ctx.stroke();
      }
      if (b.kind === 'mine' && this.game.minersOf(b) > 0) for (let i = 0; i < 3; i++) { const ph = (t * 1.3 + i / 3 + b.id * 0.17) % 1; ctx.fillStyle = `rgba(190,175,140,${0.35 * (1 - ph)})`; ctx.beginPath(); ctx.arc(bx + (ph - 0.4) * 22 * z, by - 26 * z - ph * 18 * z, (2 + ph * 5) * z, 0, 7); ctx.fill(); }
      if (b.kind === 'foundry' && b.working) { const gx = bx - w * 0.3, gy = dy + h * 0.72, gr = 30 * z, a = 0.5 + Math.sin(t * 8 + b.id) * 0.12; const g2 = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr); g2.addColorStop(0, `rgba(255,160,50,${a})`); g2.addColorStop(1, 'rgba(255,100,30,0)'); ctx.fillStyle = g2; ctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2); }
      if (b.kind === 'forge') { const gx = bx - w * 0.3, gy = dy + h * 0.72, gr = 26 * z, a = 0.42 + Math.sin(t * 9 + b.id) * 0.1 + Math.sin(t * 23) * 0.05; const g2 = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr); g2.addColorStop(0, `rgba(255,170,60,${a})`); g2.addColorStop(1, 'rgba(255,110,30,0)'); ctx.fillStyle = g2; ctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2); }
    }
    if (b.flash > 0 && c) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(0.7, b.flash * 2); ctx.drawImage(c, bx - w / 2, dy, w, h); ctx.restore(); }
    if (b.garrison?.length && b.team === PLAYER) this.badge(ctx, bx + w * 0.34, dy + h * 0.12, b.garrison.length, f, z);
    if (b.works && prog >= 1 && z >= 0.45) this.worksMarks(ctx, b, bx - w * 0.3, by - 4 * z, z);   // crown works (T12)
    if (b.kind === 'mine' && b.ore && z >= 0.55) this.oreLabel(ctx, bx, by + 3 * z, b.ore, z);   // what it digs, in the mineral's colour
    if (b.hp < b.maxHp && prog >= 1) this.bar(ctx, bx - w * 0.3, dy - 6, w * 0.6, 4, b.hp / b.maxHp, this.hpColor(b.hp / b.maxHp));
    if (b.queue.length && b.team === PLAYER) this.bar(ctx, bx - w * 0.3, by + 4 * z, w * 0.6, 3, b.queue[0].t / UNITS[b.queue[0].kind].time, '#7ac1ff');
    if (ui?.isSelected(live || b)) { ctx.strokeStyle = '#f0e2a0'; ctx.lineWidth = 2.5; ctx.setLineDash([6, 4]); this.diamond(ctx, b.tx - 0.1, b.ty - 0.1, b.size + 0.2, b.size + 0.2); ctx.stroke(); ctx.setLineDash([]); }
    if (ui?.isSelected(b) && b.rally) { const [sx, sy] = this.toScreen(b.x, b.y), [rx, ry] = this.toScreen(b.rally.x, b.rally.y); ctx.strokeStyle = f.accent; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(rx, ry); ctx.stroke(); ctx.fillStyle = f.accent; ctx.fillRect(rx - 1, ry - 14, 2, 14); ctx.fillRect(rx + 1, ry - 14, 9, 5); }
  }

  // short-lived effects: a collapsing building throws up a dust cloud and rubble, a fallen unit a small puff
  effects(ctx, g, t, z, isVis) {
    const fx = g.fx; if (!fx || !fx.length) return;
    for (let i = fx.length - 1; i >= 0; i--) {
      const f = fx[i], age = g.time - f.born, life = f.kind === 'ruin' ? RUIN_LIFE : f.kind === 'collapse' ? 3 : f.kind === 'rank' ? 1.4 : 1.1;
      if (age > life) { fx.splice(i, 1); continue; }
      if (age < 0 || f.kind === 'ruin' || !isVis(f.x, f.y)) continue;   // ruins are drawn with the ground items
      if (f.kind === 'rank') {   // a gold ring rising off a promoted soldier
        const [rx, ry] = this.toScreen(f.x, f.y), kk = age / life;
        ctx.strokeStyle = `rgba(255,226,122,${0.9 * (1 - kk)})`; ctx.lineWidth = 2.5 * z; ctx.beginPath(); ctx.ellipse(rx, ry - kk * 26 * z, (8 + kk * 14) * z, (4 + kk * 7) * z, 0, 0, 7); ctx.stroke();
        continue;
      }
      const [sx, sy] = this.toScreen(f.x, f.y), k = age / life, n = f.kind === 'collapse' ? 9 : 4, R = (f.kind === 'collapse' ? 16 + f.size * 8 : 8) * z;
      for (let j = 0; j < n; j++) {
        const a = (j / n) * 6.283 + j, d = R * (0.3 + k) * (0.6 + hash(j, i) * 0.6);
        ctx.fillStyle = `rgba(${f.kind === 'collapse' ? '168,148,112' : '190,170,130'},${0.78 * (1 - k)})`;
        ctx.beginPath(); ctx.ellipse(sx + Math.cos(a) * d, sy - k * R * 0.9 + Math.sin(a) * d * 0.4, R * (0.28 + k * 0.4), R * (0.2 + k * 0.28), 0, 0, 7); ctx.fill();
      }
      if (f.kind === 'collapse' && k < 0.7) {   // rubble settling
        ctx.fillStyle = `rgba(60,50,38,${0.8 * (1 - k / 0.7)})`;
        for (let j = 0; j < 7; j++) { const a = j * 0.9, d = R * 0.5 * (1 + hash(j, 3)); ctx.fillRect(sx + Math.cos(a) * d * 1.6 - 3 * z, sy + Math.sin(a) * d * 0.6 - 2 * z + k * 6 * z, (4 + hash(j, 5) * 5) * z, (3 + hash(j, 7) * 3) * z); }
      }
    }
  }
  // a wounded building: cracks first, then smoke, then flames licking the roof
  damageFx(ctx, b, bx, dy, w, h, t, z) {
    const r = b.hp / b.maxHp; if (r > 0.78 || b.hp <= 0) return;
    const seed = b.id * 7;
    ctx.strokeStyle = 'rgba(30,22,14,.7)'; ctx.lineWidth = Math.max(1, 1.4 * z);
    const nc = r > 0.5 ? 2 : r > 0.3 ? 4 : 6;
    for (let i = 0; i < nc; i++) {
      let x = bx - w * 0.32 + hash(seed + i, 1) * w * 0.64, y = dy + h * (0.35 + hash(seed + i, 2) * 0.4);
      ctx.beginPath(); ctx.moveTo(x, y); for (let k = 0; k < 3; k++) { x += (hash(seed + i, 10 + k) - 0.5) * 10 * z; y += (4 + hash(seed + i, 20 + k) * 6) * z; ctx.lineTo(x, y); } ctx.stroke();
    }
    if (r < 0.6) for (let i = 0; i < (r < 0.35 ? 3 : 1); i++) this.smoke(ctx, bx + (i - 1) * w * 0.22, dy + h * 0.2 + i * 4, z, t, seed + i, 1.6);
    if (r < 0.35) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) {
        const fx = bx + (i - 1) * w * 0.22, fy = dy + h * (0.3 + (i & 1) * 0.1), a = 0.75 + Math.sin(t * 11 + seed + i * 2) * 0.2, rad = (26 + Math.sin(t * 7 + i) * 4) * z;
        const gr = ctx.createRadialGradient(fx, fy, 0, fx, fy, rad); gr.addColorStop(0, `rgba(255,190,70,${a})`); gr.addColorStop(0.5, `rgba(255,100,20,${a * 0.6})`); gr.addColorStop(1, 'rgba(255,60,0,0)');
        ctx.fillStyle = gr; ctx.fillRect(fx - rad, fy - rad * 1.4, rad * 2, rad * 2.2);
        ctx.fillStyle = `rgba(255,220,120,${a * 0.8})`; ctx.beginPath(); ctx.moveTo(fx - 5 * z, fy + 4 * z); ctx.quadraticCurveTo(fx + Math.sin(t * 9 + i) * 4 * z, fy - (14 + Math.sin(t * 13 + i * 3) * 5) * z, fx + 5 * z, fy + 4 * z); ctx.fill();
      }
      ctx.restore();
    }
  }
  // a camel's gait from a still painted sprite: the body rocks, the hind and fore legs swing in opposite phase from the hip line,
  // the neck nods, and a laden camel shows its goods as coloured bundles on the saddle
  camelBody(ctx, c, w, h, top, moving, u, t, z) {
    const iw = c.width, ih = c.height, hipS = 0.56, split = 0.42, ph = u.anim * 0.55, hipY = top + h * hipS;
    const sw = moving ? Math.sin(ph) : Math.sin(t * 1.3 + u.id) * 0.015, k = sw * 0.3;
    // legs first (behind the belly): hind pair and fore pair in opposite phase
    for (const [sx0, sx1, kk] of [[0, split, k], [split, 1, -k]]) {
      ctx.save(); ctx.transform(1, 0, kk, 1, -kk * hipY, 0);
      ctx.drawImage(c, sx0 * iw, hipS * ih, (sx1 - sx0) * iw, (1 - hipS) * ih, -w / 2 + sx0 * w, hipY, (sx1 - sx0) * w, h * (1 - hipS));
      ctx.restore();
    }
    // body and head: a slow roll and the neck nodding with each stride
    ctx.save(); ctx.translate(0, hipY); ctx.rotate(moving ? Math.sin(ph * 2) * 0.018 : 0); ctx.translate(0, -hipY);
    ctx.drawImage(c, 0, 0, iw, hipS * ih, -w / 2, top, w, h * hipS);
    ctx.restore();
    // cargo: up to six sacks in the colours of the goods it carries
    const cargo = u.cargo, n = cargo ? Math.min(6, Math.ceil(this.game.cargoTotal(u) / 4)) : 0;
    if (n > 0) {
      const cols = []; for (const g in cargo) for (let i = 0; i < Math.ceil(cargo[g] / 4); i++) cols.push(GOOD_COLOR[g] || '#c9b27a');
      for (let i = 0; i < n; i++) {
        const bx = -w / 2 + w * (0.17 + (i % 3) * 0.085), by = top + h * (0.2 - Math.floor(i / 3) * 0.075);
        ctx.fillStyle = cols[i % cols.length]; ctx.strokeStyle = 'rgba(20,12,4,.8)'; ctx.lineWidth = Math.max(1, z);
        ctx.beginPath(); ctx.roundRect(bx, by, w * 0.075, h * 0.085, 3 * z); ctx.fill(); ctx.stroke();
      }
    }
  }
  // legs that move, from one still painting: the figure is cut at the hip and the part below swings from it while the body stays
  // level. A person's left and right legs swing in opposite phase (a scissor stride); a horse's hind and fore legs do (a trot).
  // `g` is the gait from gaitOf(); `ph` the stride phase.
  strideBody(ctx, c, w, h, top, g, ph) {
    const iw = c.width, ih = c.height, hipY = top + h * g.hip, k = Math.sin(ph) * g.amp;
    for (const [s0, s1, kk] of [[0, g.split, k], [g.split, 1, -k]]) {
      ctx.save(); ctx.transform(1, 0, kk, 1, -kk * hipY, 0);
      ctx.drawImage(c, s0 * iw, g.hip * ih, (s1 - s0) * iw, (1 - g.hip) * ih, -w / 2 + s0 * w, hipY, (s1 - s0) * w, h * (1 - g.hip));
      ctx.restore();
    }
    ctx.drawImage(c, 0, 0, iw, g.hip * ih + 1, -w / 2, top, w, h * g.hip + 1);   // (one pixel over the cut, so no seam shows)
  }
  // how a figure walks: null for anything that should not stride (a chariot rolls, a ram has wheels, a serf at work)
  gaitOf(u, c, fac) {
    if (SIEGE.has(u.kind) || u.kind === 'camel') return null;
    const mounted = c.width / c.height > 0.8;   // a horse and rider is wider than tall; a man on foot is not
    if (mounted) return fac === 'egyptians' && (u.kind === 'knight' || u.kind === 'king') ? null : { hip: 0.64, split: 0.5, amp: 0.34, rate: 0.7 };
    const robed = u.kind === 'spy' || u.kind === 'scholar';   // long robes and cloaks: the hem sways rather than the legs scissoring
    return { hip: robed ? 0.62 : 0.56, split: 0.5, amp: robed ? 0.1 : 0.24, rate: 0.55 };
  }
  // a ram painted as a body and one separate wheel (ARTREQUIREMENTS priority 13): the wheels turn with the distance it rolls.
  // RAM_WHEELS are the hub centres and radii as fractions of the body picture, far wheels first (drawn behind the body).
  ramBody(ctx, body, wheel, w, h, top, u) {
    const spin = (u.anim || 0) * 0.9;
    const one = ([fx, fy, fr]) => {
      ctx.save(); ctx.translate(-w / 2 + fx * w, top + fy * h); ctx.scale(0.62, 1); ctx.rotate(spin);   // (a wheel seen three-quarter on is an upright ellipse)
      ctx.drawImage(wheel, -fr * w, -fr * w, fr * w * 2, fr * w * 2); ctx.restore();
    };
    for (const wh of RAM_WHEELS.filter((x) => x[3] === 'far')) one(wh);
    ctx.drawImage(body, -w / 2, top, w, h);
    for (const wh of RAM_WHEELS.filter((x) => x[3] !== 'far')) one(wh);
  }
  // dust kicked up behind a camel on the move
  dust(ctx, sx, sy, sgn, t, z, id) {
    for (let i = 0; i < 4; i++) {
      const ph = (t * 1.6 + i / 4 + id * 0.13) % 1;
      ctx.fillStyle = `rgba(206,184,138,${0.34 * (1 - ph)})`;
      ctx.beginPath(); ctx.ellipse(sx - sgn * (10 + ph * 22) * z, sy - ph * 9 * z, (2.5 + ph * 6) * z, (1.5 + ph * 3) * z, 0, 0, 7); ctx.fill();
    }
  }
  // ---------------------------------------------------------------- units
  unit(ctx, u, ui, t, z) {
    const st = UNITS[u.kind], [sx, sy] = this.toScreen(u.x, u.y);
    const look = u.kind === 'spy' && u.disguise != null ? u.disguise : u.team;   // a spy in disguise wears another house's colours
    // turning: the art looks left. Face the way it travels on screen (or toward its work); horizontal turns squash through the
    // middle, moving up the screen shows its back (darker), moving toward the camera shows it full-on.
    const moving = u.path.length > 0;
    const tt = t, dtF = Math.min(0.1, Math.max(0, tt - (u._lt ?? tt))); u._lt = tt;
    let vx = 0, vy = 0;
    // direction comes from world motion (the camera may be panning), projected to the screen: right = +x -y, down = +x +y
    if (u._lx != null && moving && Math.hypot(u.x - u._lx, u.y - u._ly) > 0.004) { const wx = u.x - u._lx, wy = u.y - u._ly; vx = (wx - wy) * HW; vy = (wx + wy) * HH; }
    else if (!moving) {
      const k = u.task, tg = k.type === 'gather' ? this.game.resources[k.nodeId] : (k.type === 'mine' || k.type === 'build' || k.type === 'attack' || k.type === 'infiltrate') ? this.game.byId.get(k.buildingId ?? k.targetId) : null;
      if (tg) { const [tx, ty] = this.toScreen(tg.x + (tg.size ? 0 : 0.5), tg.y + (tg.size ? 0 : 0.5)); vx = tx - sx; vy = ty - sy; }
      else if (k.type === 'idle' && k.face) { vx = (k.face[0] - k.face[1]) * HW; vy = (k.face[0] + k.face[1]) * HH; }   // a march's end: face the way it went (T02)
    }
    u._lx = u.x; u._ly = u.y;
    if (vx || vy) { const m = Math.hypot(vx, vy) || 1; u._dx = (u._dx ?? vx / m) * 0.8 + (vx / m) * 0.2; u._dy = (u._dy ?? vy / m) * 0.8 + (vy / m) * 0.2; }
    if (u._dx == null) { u._dx = u.face >= 0 ? 0.8 : -0.8; u._dy = 0.2; }
    const sgn = u._dx > 0.06 ? 1 : u._dx < -0.06 ? -1 : (u._sg || 1); u._sg = sgn;
    const away = u._dy < -0.42, toward = u._dy > 0.5;
    const tgtX = sgn * (1 - 0.26 * Math.min(1, Math.abs(u._dy)) ) * (toward ? 1.04 : 1);
    u._fx = (u._fx ?? tgtX) + (tgtX - (u._fx ?? tgtX)) * Math.min(1, dtF * 16);
    const flip = u._fx > 0, sxScale = Math.abs(u._fx), light = away ? 0.7 : 1;
    const striking = st.dmg > 0 && u.cooldown > st.cd - 0.25;
    const working = !moving && (u.task.type === 'gather' || u.task.type === 'build' || u.task.type === 'mine');
    let c, w, h, fu = null, spriteKey = null;
    let rightArt = false, full = false, sway = false;   // (sway: a stand-in figure with no work frames rocks at his task)   // the painted animals and armed soldiers look right, the older art left; `full` art stands feet-on-ground
    if (u.kind === 'onager' || u.kind === 'trebuchet') { const s2 = SIMG[u.kind]; if (s2) { c = s2; rightArt = true; } else { c = siegeSprite(u.kind, u.team); rightArt = true; } w = (u.kind === 'trebuchet' ? 96 : 82) * z; }
    else if (u.kind === 'ram') { const s2 = SIMG.ram_body && SIMG.ram_wheel ? SIMG.ram_body : SIMG.ram; if (s2) { c = s2; rightArt = true; } else c = ramSprite(u.team); w = 78 * z; }
    else if (u.kind === 'camel') { const pk = packOf(u.team).sprite, s2 = SIMG[pk]; if (s2) { c = s2; rightArt = true; } else c = camelSprite(u.team); w = (c ? c.width / c.height : 1.2) * (PACK_H[pk] || 54) * z; }   // (each people's own pack animal, as tall as it should be beside a man)
    else if (u.kind === 'serf') {   // the house's own serf when its people has one painted (idle, two work frames), else the common one
      fu = FUNIT[HOUSES[u.team]?.faction];
      const woman = WOMEN.has((u.name || '').split(' ')[0]) && fu?.serf_f;
      const base = woman ? 'serf_f' : 'serf';
      spriteKey = base;
      const key = working ? ((Math.floor(t * 2 + u.id) & 1) ? `${base}_work2` : `${base}_work1`) : base, own = fu?.[key] || fu?.[base] || fu?.serf || fu?.recruit;
      if (own) { c = own; rightArt = true; full = true; sway = !fu?.[`${base}_work1`]; } else c = tinted(working && (Math.floor(t * 2 + u.id) & 1) ? 'serf_dig2' : 'serf_dig1', u.team, 'trim', false, light);
      w = (c ? c.width / c.height : 1) * USCALE.serf * z;
    }
    else {
      fu = FUNIT[HOUSES[look]?.faction]; const ak = armedKey(u), armed = (ak && fu?.[ak]) || fu?.[u.kind] || (u.kind === 'king' ? fu?.knight : null);
      spriteKey = (ak && fu?.[ak]) ? ak : (fu?.[u.kind] ? u.kind : null);
      if (armed) { c = armed; rightArt = true; full = true; } else c = tinted(st.art || u.kind, look, 'trim', false, light);
      const hh = USCALE[u.kind] * z; w = (c ? c.width / c.height : 1) * hh;
    }
    let paintedWalk = false;
    if (moving && !working && fu && spriteKey && fu[`${spriteKey}_walk1`]) {
      const wf = fu[`${spriteKey}_walk${(Math.floor((u.anim || 0) * 0.36) % 4) + 1}`] || fu[`${spriteKey}_walk1`];
      if (wf) { c = wf; paintedWalk = true; const hh = (USCALE[u.kind] || 40) * z; w = (c.width / c.height) * hh; }
    }
    if (!c) return;
    h = (c.height / c.width) * w;
    const wheeled = SIEGE.has(u.kind);   // a cart on four wheels: it rumbles over the ground instead of bobbing like a walker, and its shadow spans the wheelbase
    const gait = paintedWalk ? null : (moving && full && gfx.q >= 1 ? this.gaitOf(u, c, HOUSES[u.team]?.faction) : null), sph = gait ? u.anim * gait.rate : 0;   // (striding painted figures; a real walk cycle is used instead when its frames are loaded)
    const bob = wheeled ? (moving ? Math.abs(Math.sin(u.anim * 2.1)) * 0.6 * z : 0) : paintedWalk ? 0 : gait ? (1 - Math.abs(Math.sin(sph))) * 1.6 * z : moving ? Math.abs(Math.sin(u.anim * 0.55)) * 3 * z : working ? Math.abs(Math.sin(t * 6 + u.id)) * 1.5 * z : 0;   // (a striding body rises as the legs pass; a painted cycle already has its own rise)
    const lunge = striking ? 5 * z * (u.cooldown > st.cd - 0.12 ? 1 : 0.5) : 0;
    if (wheeled) this.shadowAt(ctx, sx, sy - h * 0.13, w * 0.5, h * 0.17, 0.42);   // (the three-quarter art puts the rear wheels well up the picture)
    else this.shadowAt(ctx, sx, sy + 1 * z, w * 0.3, 4.5 * z, 0.34);
    if (moving && gfx.q >= 1 && (u.kind === 'camel' || SIEGE.has(u.kind))) this.dust(ctx, sx, sy, u._sg || 1, t, z, u.id);
    if (gfx.q >= 1 && !ui?.isSelected(u) && u.kind !== 'camel') { ctx.strokeStyle = HOUSES[look]?.primary || '#fff'; ctx.globalAlpha = 0.5; ctx.lineWidth = Math.max(1, 1.4 * z); ctx.beginPath(); if (wheeled) ctx.ellipse(sx, sy - h * 0.13, w * 0.44, h * 0.15, 0, 0, 7); else ctx.ellipse(sx, sy + 1 * z, 9 * z, 4.2 * z, 0, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
    this.castShadow(ctx, c, sx, sy, w * (flip !== rightArt ? 1 : 1), h * (SIEGE.has(u.kind) || u.kind === 'serf' || u.kind === 'camel' ? 1.0 : 0.9), (flip !== rightArt), 0.28, 0.8);
    ctx.save();
    ctx.translate(sx + (flip ? lunge : -lunge), sy);
    ctx.rotate(paintedWalk ? 0 : gait ? Math.sin(sph * 2) * 0.012 : moving && !wheeled ? Math.sin(u.anim * 0.55) * 0.045 : working && sway ? Math.sin(t * 6 + u.id) * 0.07 : 0);
    ctx.scale((flip !== rightArt) ? -sxScale : sxScale, 1);
    const foot = full ? 0.985 : SIEGE.has(u.kind) || u.kind === 'serf' || u.kind === 'camel' ? 1.0 : 0.9;
    const top = -h * foot - bob;
    if (u.kind === 'camel' && rightArt && gfx.q >= 1) this.camelBody(ctx, c, w, h, top, moving, u, t, z);
    else if (gait) this.strideBody(ctx, c, w, h, top, gait, sph);
    else if (wheeled && c === SIMG.ram_body) this.ramBody(ctx, c, SIMG.ram_wheel, w, h, top, u);
    else ctx.drawImage(c, -w / 2, top, w, h);
    if (u.flash > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(0.6, u.flash * 2); if (gait) this.strideBody(ctx, c, w, h, top, gait, sph); else ctx.drawImage(c, -w / 2, -h * foot - bob, w, h); }
    ctx.restore();
    this.hit(u, 'unit', sx - w * 0.4, sy - h * foot - bob, sx + w * 0.4, sy + 3 * z);
    if (u.carry && u.carry.amount > 0.5) { ctx.fillStyle = { food: '#c23a56', wood: '#8a5a2a', gold: GOLD }[u.carry.kind]; ctx.strokeStyle = '#1b130b'; ctx.lineWidth = 1; const bx = sx + (flip ? -1 : 1) * w * 0.3, by = sy - h * 0.75 - bob; ctx.fillRect(bx - 4 * z, by, 8 * z, 7 * z); ctx.strokeRect(bx - 4 * z, by, 8 * z, 7 * z); }
    if (u.relic != null) this.relicChest(ctx, sx + (flip ? 1 : -1) * w * 0.32, sy - h * 0.55 - bob, 14 * z, t, u.relic);   // a relic borne in his arms (T96)
    if (this.game.steadied?.(u)) this.cryRing(ctx, u, sx, sy, t, z);   // steadied by the king's war cry (T61)
    if (ui?.isSelected(u)) { ctx.strokeStyle = '#f0e2a0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(sx, sy + 1 * z, 15 * z, 7.5 * z, 0, 0, 7); ctx.stroke(); }
    if (u.name && (ui?.isSelected(u) || (z >= 1.15 && !this.onVillageLabel(sx, sy + 15 * z, u.name.split(' ')[0].length * 3.2 * Math.min(1.3, z)))) && u.team === PLAYER) { ctx.font = `${Math.round(10 * Math.min(1.3, z))}px Georgia, serif`; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(20,12,4,.85)'; ctx.fillStyle = ui?.isSelected(u) ? '#f6e8b0' : 'rgba(240,226,176,.75)'; ctx.strokeText(u.name.split(' ')[0], sx, sy + 15 * z); ctx.fillText(u.name.split(' ')[0], sx, sy + 15 * z); ctx.textAlign = 'start'; }
    if (u.kind === 'spy' && u.disguise != null && u.team === PLAYER && !this.mark(ctx, 'disguise', sx, sy - h * foot - 4 - bob, 16 * z)) { ctx.font = `${Math.round(12 * Math.min(1.4, z))}px Georgia, serif`; ctx.textAlign = 'center'; ctx.fillStyle = '#f0e2a0'; ctx.strokeStyle = 'rgba(20,12,4,.9)'; ctx.lineWidth = 3; ctx.strokeText('🎭', sx, sy - h * foot - 4 - bob); ctx.fillText('🎭', sx, sy - h * foot - 4 - bob); ctx.textAlign = 'start'; }   // (only you see the mask)
    if (u.kind === 'king' && !FUNIT[HOUSES[u.team]?.faction]?.king) this.crownAt(ctx, sx, sy - h * foot - 2 - bob, z, HOUSES[u.team].accent);
    if (u.kind === 'king' && u.team >= 0 && !this.game.seatOf(u.team)) this.mark(ctx, 'fugitive', sx, sy - h * foot - 10 * z - bob, 16 * z);   // a fugitive king, seen by all
    if (u.captain) { const mx = sx - Math.max(20, w * 0.7) / 2 - 4 * z, my = sy - h * foot - bob; if (!this.mark(ctx, 'captain', mx, my, 18 * z, HOUSES[u.team].primary)) { ctx.strokeStyle = '#2a1c0e'; ctx.lineWidth = Math.max(1, 1.4 * z); ctx.beginPath(); ctx.moveTo(mx, my + 14 * z); ctx.lineTo(mx, my - 6 * z); ctx.stroke(); this.pennant(ctx, mx, my - 6 * z, z * 0.7, t, HOUSES[u.team].primary, HOUSES[u.team].accent, u.id); } }
    if (u.merc) { const px = sx - Math.max(16, w * 0.5) / 2 - 3 * z, py = sy - 4 * z; if (!this.mark(ctx, 'merc', px, py + 5 * z, 11 * z)) { const r = 2.8 * z; ctx.fillStyle = '#c9a23a'; ctx.strokeStyle = '#2a1c0e'; ctx.lineWidth = Math.max(1, 0.9 * z); ctx.beginPath(); ctx.ellipse(px, py, r, r * 1.1, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(px - r * 0.6, py - r * 1.05); ctx.lineTo(px, py - r * 0.55); ctx.lineTo(px + r * 0.6, py - r * 1.05); ctx.stroke(); } }   // a hired man's purse (T78; painted mark: ARTREQUIREMENTS priority 42)
    if (u.rank > 0) this.chevrons(ctx, sx + (u.hp < u.maxHp || ui?.isSelected(u) ? Math.max(20, w * 0.7) / 2 + 6 * z : 0), sy - h * foot - 6 - bob, u.rank, z, u.kind === 'king');
    if (u.hp < u.maxHp || ui?.isSelected(u)) { const bw = Math.max(20, w * 0.7); this.bar(ctx, sx - bw / 2, sy - h * foot - 8 - bob, bw, 3, u.hp / u.maxHp, this.hpColor(u.hp / u.maxHp)); }
  }

  // the king's war cry (T61): a turning ring in the house's colour at the feet of every man it steadies, and, as the king cries, a ring
  // that spreads from him over the WARCRY.r tiles his voice carries
  cryRing(ctx, u, sx, sy, t, z) {
    const left = u.cryT - this.game.time, col = HOUSES[u.team]?.accent || '#f0e2a0';
    ctx.save();
    ctx.globalAlpha = 0.6 * Math.min(1, left / 3); ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, 1.5 * z);
    ctx.setLineDash([3 * z, 3 * z]); ctx.lineDashOffset = -t * 12;
    ctx.beginPath(); ctx.ellipse(sx, sy + 1 * z, 12 * z, 6 * z, 0, 0, 7); ctx.stroke();
    const since = WARCRY.secs - left;
    if (u.kind === 'king' && since < 2) {
      const ph = since / 2, r = WARCRY.r * ph / Math.SQRT2, [ox, oy] = this.toScreen(u.x, u.y), [ax] = this.toScreen(u.x + r, u.y - r), [, by] = this.toScreen(u.x + r, u.y + r);
      ctx.setLineDash([]); ctx.globalAlpha = 0.8 * (1 - ph); ctx.lineWidth = Math.max(1.5, 3 * z);
      ctx.beginPath(); ctx.ellipse(sx, sy, Math.max(1, Math.abs(ax - ox)), Math.max(1, Math.abs(by - oy)), 0, 0, 7); ctx.stroke();
    }
    ctx.restore();
  }
  // would a name label centred on x with its baseline at y (half-width hw) print over a village's name or folk count? (T-145)
  onVillageLabel(x, y, hw) { for (const r of this._vlab || []) if (x + hw > r[0] && x - hw < r[2] && y > r[1] && y - 10 < r[3]) return true; return false; }
  // a painted mark (assets/shared/ui/marks) centred on x, bottom at y, `s` px tall; false when the art is missing
  // the great works standing at a keep (T12): one small mark each along its foot, painted once ARTREQUIREMENTS priority 41 arrives, drawn here till then
  worksMarks(ctx, b, x0, y, z) {
    const s = Math.max(10, 14 * z); let i = 0;
    for (const k of ['hall', 'temple', 'wall']) {
      if (!b.works[k]) continue;
      const x = x0 + i++ * s * 1.15;
      if (this.mark(ctx, 'work_' + k, x, y + s / 2, s)) continue;
      const r = s / 2;
      ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = '#2e2216'; ctx.fill(); ctx.lineWidth = Math.max(1, 1.4 * z); ctx.strokeStyle = '#d8b25a'; ctx.stroke();
      ctx.fillStyle = k === 'hall' ? '#d8b25a' : k === 'temple' ? '#f2e6c4' : '#a49e90';
      ctx.beginPath();
      if (k === 'hall') { ctx.moveTo(x - r * 0.55, y + r * 0.45); ctx.lineTo(x - r * 0.55, y - r * 0.05); ctx.lineTo(x, y - r * 0.55); ctx.lineTo(x + r * 0.55, y - r * 0.05); ctx.lineTo(x + r * 0.55, y + r * 0.45); }
      else if (k === 'temple') { ctx.ellipse(x, y, r * 0.22, r * 0.55, 0, 0, 7); }
      else { const q = r * 0.22; ctx.moveTo(x - r * 0.6, y + r * 0.45); for (let j = 0; j < 3; j++) { const xx = x - r * 0.6 + j * q * 2.7; ctx.lineTo(xx, y - r * 0.4); ctx.lineTo(xx + q * 1.3, y - r * 0.4); ctx.lineTo(xx + q * 1.3, y - r * 0.1); ctx.lineTo(xx + q * 2.7, y - r * 0.1); } ctx.lineTo(x + r * 0.6, y + r * 0.45); }
      ctx.closePath(); ctx.fill(); ctx.restore();
    }
  }
  mark(ctx, key, x, y, s, tint) {
    let img = UIART.marks[key]; if (!img) return false;
    if (tint) {   // neutral cloth dyed in the house colour (multiply keeps the painting, the alpha keeps the shape)
      const k = key + tint, m = (this._marks ||= new Map());
      if (!m.has(k)) { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0); x.globalCompositeOperation = 'multiply'; x.fillStyle = tint; x.fillRect(0, 0, c.width, c.height); x.globalCompositeOperation = 'destination-in'; x.drawImage(img, 0, 0); m.set(k, c); }
      img = m.get(k);
    }
    const w = (img.width / img.height) * s; ctx.drawImage(img, x - w / 2, y - s, w, s); return true;
  }
  // a small gold crown over a ruler's head, set with a stone in his house colour
  crownAt(ctx, x, y, z, gem) {
    const w = 7 * z, h = 5.5 * z;
    ctx.save(); ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(x - w, y); ctx.lineTo(x - w, y - h * 0.6); ctx.lineTo(x - w * 0.5, y - h * 0.2); ctx.lineTo(x, y - h); ctx.lineTo(x + w * 0.5, y - h * 0.2); ctx.lineTo(x + w, y - h * 0.6); ctx.lineTo(x + w, y); ctx.closePath();
    ctx.fillStyle = '#e8c547'; ctx.fill(); ctx.lineWidth = Math.max(1, 1.2 * z); ctx.strokeStyle = '#3a2a0c'; ctx.stroke();
    ctx.fillStyle = gem; ctx.beginPath(); ctx.arc(x, y - h * 0.35, Math.max(1.1, 1.3 * z), 0, 7); ctx.fill();
    ctx.restore();
  }
  // rank pips: one gold chevron per rank above Rookie (a crown replaces them on a king)
  chevrons(ctx, x, y, rank, z, king) {
    const sz = Math.max(3, 3.4 * z);
    ctx.save(); ctx.lineWidth = Math.max(1.2, 1.5 * z); ctx.lineJoin = 'round';
    for (let i = 0; i < rank; i++) {
      const cy = y - i * sz * 0.9; ctx.beginPath(); ctx.moveTo(x - sz, cy); ctx.lineTo(x, cy - sz * 0.7); ctx.lineTo(x + sz, cy);
      ctx.strokeStyle = 'rgba(20,12,4,.9)'; ctx.lineWidth = Math.max(2.6, 3 * z); ctx.stroke();
      ctx.strokeStyle = rank >= 4 ? '#ffe27a' : '#e2c15e'; ctx.lineWidth = Math.max(1.2, 1.5 * z); ctx.stroke();
    }
    ctx.restore();
  }
  bar(ctx, x, y, w, h, r, color) {
    ctx.fillStyle = '#1b130b'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color; ctx.fillRect(x, y, w * Math.max(0, Math.min(1, r)), h);
    ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  }
  hpColor(r) { return r > 0.5 ? '#6dbf6a' : r > 0.25 ? '#d4b44a' : '#cc4444'; }

  ghost(ctx, g, ui) {
    const s = BUILDINGS[ui.placing].size, tx = ui.hoverTX, ty = ui.hoverTY;
    const chk = g.canPlace(PLAYER, ui.placing, tx, ty);
    this.diamond(ctx, tx, ty, s, s);
    ctx.fillStyle = chk.ok ? 'rgba(110,200,110,0.38)' : 'rgba(210,70,70,0.4)'; ctx.fill();
    ctx.strokeStyle = chk.ok ? '#8fe08f' : '#e07070'; ctx.lineWidth = 2; ctx.stroke();
    const [name, mul] = BSPR[ui.placing] || ['cottage', 1], own = factionSprite(HOUSES[PLAYER].faction, ui.placing), c = own || (ui.placing === 'village' && VIMG['1tile'].hamlet) || tinted(name, PLAYER, 'banner');
    if (c) { const [bx, by] = this.toScreen(tx + s, ty + s), w = s * 2 * HW * this.cam.zoom * (own ? (FMUL[ui.placing] || 1) : mul), h = (c.height / c.width) * w; ctx.globalAlpha = 0.55; ctx.drawImage(c, bx - w / 2, by - h + s * HH * this.cam.zoom * 0.34, w, h); ctx.globalAlpha = 1; }
    if (ui.placing === 'mine') {
      const cx = tx + s / 2, cy = ty + s / 2, R = MINE_JOBS.r;
      ctx.save(); ctx.beginPath();
      for (let i = 0; i <= 48; i++) { const a = (i / 48) * Math.PI * 2, [px, py] = this.toScreen(cx + Math.cos(a) * R, cy + Math.sin(a) * R); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
      ctx.closePath(); ctx.setLineDash([8, 6]); ctx.strokeStyle = 'rgba(240,215,140,.75)'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore();
      for (const e of g.mineVillages(PLAYER, cx, cy)) { const [vx, vy] = this.toScreen(e.v.x, e.v.y); ctx.beginPath(); ctx.arc(vx, vy, 16 * this.cam.zoom + 4, 0, 7); ctx.strokeStyle = e.own ? '#8fe08f' : '#f0d78c'; ctx.lineWidth = 3; ctx.stroke(); }
    }
    const [lx, ly] = this.toScreen(tx + s / 2, ty);
    ctx.font = 'bold 13px Georgia, serif'; ctx.textAlign = 'center';
    let note = '';
    if (chk.ok) {
      const cx = tx + s / 2, cy = ty + s / 2; let ds = 1e9, db = 1e9;
      for (const b of g.buildings) if (b.team === PLAYER && b.hp > 0 && b.built >= 1) { const d = Math.hypot(b.x - cx, b.y - cy); db = Math.min(db, d); if (STORES.includes(b.kind)) ds = Math.min(ds, d); }
      if (ui.placing === 'mine') { const pw = g.minePower(PLAYER, cx, cy); note = pw <= 0 ? (g.mineVillages(PLAYER, cx, cy).some((e) => e.spare > 0) ? ' · the villagers here all dig at your other mines: no workers' : ' · NO villagers within ' + MINE_JOBS.r + ' tiles: no workers') : pw > 1.05 ? ' · your village digs here: yield x' + pw.toFixed(2) : ' · independent villagers dig here'; }
      if (ui.placing === 'mine' && ds > HAUL.free) note += ` · yield ${Math.round(100 * (ds >= HAUL.far ? HAUL.min : 1 - (1 - HAUL.min) * (ds - HAUL.free) / (HAUL.far - HAUL.free)))}% (far from a store)`;
      else if (db > 30) note += ' · remote: no villagers near, no guard';
    }
    const label = chk.ok ? BUILDINGS[ui.placing].label + note : `${BUILDINGS[ui.placing].label}: ${chk.reason}`;
    ctx.fillStyle = '#000'; ctx.fillText(label, lx + 1, ly - 3); ctx.fillStyle = chk.ok ? '#d9f5d0' : '#ffc4c0'; ctx.fillText(label, lx, ly - 4);
  }
}

// ---------------------------------------------------------------- crests
export function drawCrest(ctx, cx, cy, s, idx) {
  const h = HOUSES[idx];
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  ctx.moveTo(-s * 0.5, -s * 0.55); ctx.lineTo(s * 0.5, -s * 0.55); ctx.lineTo(s * 0.5, s * 0.1);
  ctx.quadraticCurveTo(s * 0.5, s * 0.5, 0, s * 0.62); ctx.quadraticCurveTo(-s * 0.5, s * 0.5, -s * 0.5, s * 0.1); ctx.closePath();
  ctx.fillStyle = h.primary; ctx.fill();
  ctx.lineWidth = Math.max(1.5, s * 0.07); ctx.strokeStyle = '#e2c15e'; ctx.stroke();
  ctx.fillStyle = h.accent; ctx.strokeStyle = h.accent; ctx.lineWidth = Math.max(1.5, s * 0.06);
  switch (h.device) {   // each people bears its own device wherever it sits
    case 'sun': ctx.beginPath(); ctx.arc(0, -s * 0.05, s * 0.17, 0, 7); ctx.fill(); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(Math.cos(a) * s * 0.22, -s * 0.05 + Math.sin(a) * s * 0.22); ctx.lineTo(Math.cos(a) * s * 0.34, -s * 0.05 + Math.sin(a) * s * 0.34); ctx.stroke(); } break;
    case 'sword': ctx.beginPath(); ctx.moveTo(0, -s * 0.42); ctx.lineTo(0, s * 0.4); ctx.moveTo(-s * 0.2, -s * 0.1); ctx.lineTo(s * 0.2, -s * 0.1); ctx.stroke(); break;
    case 'waves': for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-s * 0.3, -s * 0.2 + i * s * 0.2); ctx.quadraticCurveTo(-s * 0.15, -s * 0.34 + i * s * 0.2, 0, -s * 0.2 + i * s * 0.2); ctx.quadraticCurveTo(s * 0.15, -s * 0.06 + i * s * 0.2, s * 0.3, -s * 0.2 + i * s * 0.2); ctx.stroke(); } break;
    case 'tree': ctx.beginPath(); ctx.moveTo(0, -s * 0.42); ctx.lineTo(s * 0.26, s * 0.0); ctx.lineTo(-s * 0.26, s * 0.0); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(0, -s * 0.2); ctx.lineTo(s * 0.3, s * 0.25); ctx.lineTo(-s * 0.3, s * 0.25); ctx.closePath(); ctx.fill(); break;
    case 'ship':   // a longship: hull, dragon prow and stern, square sail
      ctx.beginPath(); ctx.moveTo(-s * 0.36, s * 0.12); ctx.quadraticCurveTo(0, s * 0.36, s * 0.36, s * 0.12); ctx.lineTo(s * 0.3, s * 0.2); ctx.quadraticCurveTo(0, s * 0.42, -s * 0.3, s * 0.2); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(s * 0.34, s * 0.14); ctx.quadraticCurveTo(s * 0.42, -s * 0.06, s * 0.3, -s * 0.12); ctx.moveTo(-s * 0.34, s * 0.14); ctx.quadraticCurveTo(-s * 0.42, -s * 0.06, -s * 0.3, -s * 0.1); ctx.moveTo(0, s * 0.22); ctx.lineTo(0, -s * 0.42); ctx.stroke();
      ctx.fillRect(-s * 0.2, -s * 0.36, s * 0.4, s * 0.38); break;
    case 'crown':   // a closed imperial crown with a cross
      ctx.beginPath(); ctx.moveTo(-s * 0.3, s * 0.22); ctx.lineTo(-s * 0.3, -s * 0.12); ctx.lineTo(-s * 0.15, s * 0.02); ctx.lineTo(0, -s * 0.2); ctx.lineTo(s * 0.15, s * 0.02); ctx.lineTo(s * 0.3, -s * 0.12); ctx.lineTo(s * 0.3, s * 0.22); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(0, -s * 0.22); ctx.lineTo(0, -s * 0.44); ctx.moveTo(-s * 0.08, -s * 0.35); ctx.lineTo(s * 0.08, -s * 0.35); ctx.stroke(); break;
    case 'wings':   // the winged sun
      ctx.beginPath(); ctx.arc(0, -s * 0.08, s * 0.12, 0, 7); ctx.fill();
      for (const d of [-1, 1]) for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(d * s * 0.12, -s * 0.1 + i * s * 0.06); ctx.quadraticCurveTo(d * s * 0.3, -s * 0.2 + i * s * 0.08, d * (s * 0.42 - i * s * 0.07), -s * 0.24 + i * s * 0.12); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(-s * 0.1, s * 0.06); ctx.lineTo(0, s * 0.32); ctx.lineTo(s * 0.1, s * 0.06); ctx.closePath(); ctx.fill(); break;
    default: ctx.beginPath(); ctx.moveTo(0, -s * 0.42); ctx.quadraticCurveTo(s * 0.34, -s * 0.05, s * 0.12, s * 0.28); ctx.quadraticCurveTo(0, s * 0.1, -s * 0.12, s * 0.28); ctx.quadraticCurveTo(-s * 0.34, -s * 0.05, 0, -s * 0.42); ctx.fill();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- minimap
export class Minimap {
  constructor(canvas, game, renderer) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.game = game; this.r = renderer;
    this.buf = document.createElement('canvas');
    this.t = 0;
  }
  setGame(g) { this.game = g; this.t = 0; }
  refresh() {
    const g = this.game, W = g.W, H = g.H;
    if (this.buf.width !== W) { this.buf.width = W; this.buf.height = H; }
    const bc = this.buf.getContext('2d'), img = bc.createImageData(W, H), d = img.data;
    const seen = g.seen[PLAYER], vis = g.vis[PLAYER];
    for (let i = 0; i < W * H; i++) {
      const o = i * 4;
      let c;
      if (g.fogOn && !seen[i]) c = [8, 10, 14];
      else {
        const t = g.terrain[i];
        c = GROUND_RGB[t] || GROUND_RGB[0];
        if (g.fogOn && !vis[i]) c = [c[0] * 0.55, c[1] * 0.55, c[2] * 0.55];
      }
      d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
    }
    for (const n of g.resources) if (n.amount > 0 && (n.kind === 'gold' || MATS.includes(n.kind)) && (!g.fogOn || seen[n.y * W + n.x])) { const o = (n.y * W + n.x) * 4; const col = n.kind === 'gold' ? [240, 200, 70] : n.kind === 'stone' ? [170, 170, 160] : n.kind === 'copper' ? [214, 120, 60] : n.kind === 'iron' ? [120, 140, 170] : n.kind === 'coal' ? [30, 30, 36] : [225, 235, 250]; d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; }
    bc.putImageData(img, 0, 0);
  }
  draw(dt) {
    this.t -= dt;
    if (this.t <= 0) { this.refresh(); this.t = 0.3; }
    const g = this.game, ctx = this.ctx, cw = this.canvas.width, ch = this.canvas.height;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.buf, 0, 0, cw, ch);
    const sx = cw / g.W, sy = ch / g.H;
    const vis = g.vis[PLAYER], seen = g.seen[PLAYER];
    for (const v of g.villages) {
      if (g.fogOn && !seen[Math.floor(v.y) * g.W + Math.floor(v.x)]) continue;
      const vo = g.knownOwner(PLAYER, v);   // as last seen (T46)
      ctx.fillStyle = vo >= 0 ? HOUSES[vo].accent : '#cdbb8a'; ctx.fillRect(v.tx * sx, v.ty * sy, Math.max(4, v.size * sx), Math.max(4, v.size * sy));
      ctx.strokeStyle = '#000'; ctx.strokeRect(v.tx * sx + 0.5, v.ty * sy + 0.5, Math.max(4, v.size * sx), Math.max(4, v.size * sy));
    }
    for (const b of g.knownBuildings(PLAYER)) {   // others' as last seen (T44)
      ctx.fillStyle = HOUSES[b.team].accent; ctx.fillRect(b.tx * sx, b.ty * sy, Math.max(3, b.size * sx), Math.max(3, b.size * sy));
    }
    // field camps (T83 slice 2): a small tent in the house's colour, yours always, a rival's only where your eyes are now
    for (const c of g.camps || []) {
      if (c.team !== PLAYER && g.fogOn && !vis[Math.floor(c.y) * g.W + Math.floor(c.x)]) continue;
      const x = c.x * sx, y = c.y * sy;
      ctx.globalAlpha = c.built >= 1 ? 1 : 0.55;
      ctx.beginPath(); ctx.moveTo(x, y - 4.5); ctx.lineTo(x + 4.5, y + 3); ctx.lineTo(x - 4.5, y + 3); ctx.closePath();
      ctx.fillStyle = HOUSES[c.team].accent; ctx.fill(); ctx.strokeStyle = '#000'; ctx.lineWidth = 1; ctx.stroke();
      const img = UIART.orders?.camp; if (img) ctx.drawImage(img, x - 5, y - 6, 10, 10);   // (the painted Make camp icon over the house-coloured tent, once delivered: priority 45)
      ctx.globalAlpha = 1;
    }
    for (const s of g.shrines || []) {   // sacred sites (T82): a small diamond, stone grey when free, the holder's colour when held
      if (g.fogOn && !seen[Math.floor(s.y) * g.W + Math.floor(s.x)]) continue;
      const x = s.x * sx, y = s.y * sy;
      ctx.beginPath(); ctx.moveTo(x, y - 5); ctx.lineTo(x + 5, y); ctx.lineTo(x, y + 5); ctx.lineTo(x - 5, y); ctx.closePath();
      ctx.fillStyle = s.holder >= 0 ? HOUSES[s.holder].accent : '#b9b4a6'; ctx.fill(); ctx.strokeStyle = '#000'; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = '#f4ecd8'; ctx.fillRect(x - 0.5, y - 2.5, 1, 5); ctx.fillRect(x - 2, y - 1, 4, 1);   // (a small cross: a holy place)
    }
    for (const o of g.outlaws || []) {   // outlaw camps (T84): a dark red cross where a band camps on ground you have seen, a grey one where it is broken
      if (g.fogOn && !seen[Math.floor(o.y) * g.W + Math.floor(o.x)]) continue;
      const x = o.x * sx, y = o.y * sy;
      ctx.strokeStyle = '#000'; ctx.lineWidth = 3.2; ctx.beginPath(); ctx.moveTo(x - 3.5, y - 3.5); ctx.lineTo(x + 3.5, y + 3.5); ctx.moveTo(x + 3.5, y - 3.5); ctx.lineTo(x - 3.5, y + 3.5); ctx.stroke();
      ctx.strokeStyle = (vis[Math.floor(o.y) * g.W + Math.floor(o.x)] || !g.fogOn ? o.men : o.pm ?? o.max) > 0 ? '#c0392b' : '#8a857a'; ctx.lineWidth = 1.6; ctx.stroke(); ctx.lineWidth = 1;
    }
    for (const o of g.outlaws || []) if (o.raid && (!g.fogOn || vis[Math.floor(o.raid.y) * g.W + Math.floor(o.raid.x)])) { const x = o.raid.x * sx, y = o.raid.y * sy; ctx.fillStyle = '#000'; ctx.fillRect(x - 2, y - 2, 4, 4); ctx.fillStyle = '#c0392b'; ctx.fillRect(x - 1.2, y - 1.2, 2.4, 2.4); }   // raiders on the road, where your eyes are now (T84 slice 2)
    for (const r of g.relics || []) {   // relics (T96): a gold square where one lies on ground you have seen, and a carried one wherever it goes (seen by all); a housed one is not marked
      if (r.home >= 0 || (r.carrier < 0 && g.fogOn && !seen[Math.floor(r.y) * g.W + Math.floor(r.x)])) continue;
      const x = r.x * sx, y = r.y * sy, c = r.carrier >= 0 ? g.byId.get(r.carrier) : null;
      ctx.fillStyle = c ? HOUSES[c.team]?.accent || '#d8b04a' : '#d8b04a'; ctx.strokeStyle = '#000'; ctx.lineWidth = 1;
      ctx.fillRect(x - 2.5, y - 2.5, 5, 5); ctx.strokeRect(x - 2.5, y - 2.5, 5, 5);
      if (c) { ctx.fillStyle = '#d8b04a'; ctx.fillRect(x - 1, y - 1, 2, 2); }
    }
    const blink = (g.time * 4) % 1 < 0.5;
    for (const u of g.units) {
      if (u.team !== PLAYER && (!g.fogOn || !vis[Math.floor(u.y) * g.W + Math.floor(u.x)])) continue;
      ctx.fillStyle = u.team === PLAYER && blink && g.time - (u.engagedT ?? -99) < 1.5 ? '#ff4a3a' : HOUSES[u.team !== PLAYER && u.kind === 'spy' && u.disguise != null ? u.disguise : u.team].primary; ctx.fillRect(u.x * sx - 1, u.y * sy - 1, 3, 3);   // ours in a fight blink red (T06)
    }
    // where we are being hit: a pulsing red ring for ten seconds after the last blow (Space jumps there)
    for (const a of g.alerts || []) {
      const age = g.time - a.time; if (age > 10) continue;
      const ph = ((g.time - a.born) * 1.2) % 1;
      ctx.globalAlpha = Math.max(0, 1 - age / 10) * (1 - ph * 0.6); ctx.strokeStyle = '#ff4a3a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(a.x * sx, a.y * sy, 4 + ph * 12, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
    }
    // signals to allies (T54): the mark pulses in the house's colour, each answering band is a dashed line to it in its own colour
    for (const f of g.shownFlares?.(PLAYER) || []) {
      for (const b of f.bands) { ctx.setLineDash([3, 3]); ctx.strokeStyle = HOUSES[b.team].accent; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(b.x * sx, b.y * sy); ctx.lineTo(f.x * sx, f.y * sy); ctx.stroke(); ctx.setLineDash([]); }
      if (f.age > SIGNAL.show) continue;
      const ph = (f.age * 1.1) % 1;
      ctx.globalAlpha = Math.max(0, 1 - f.age / SIGNAL.show) * (1 - ph * 0.5); ctx.strokeStyle = HOUSES[f.team].accent; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(f.x * sx, f.y * sy, 3 + ph * 14, 0, 7); ctx.stroke();
      ctx.fillStyle = HOUSES[f.team].accent; ctx.fillRect(f.x * sx - 2, f.y * sy - 2, 4, 4); ctx.globalAlpha = 1;
    }
    // the player's battles (T67): a crossed mark where each was fought, gold for a good trade of men, red for a costly one, pale for even,
    // fading over AFTERMATH.mark s (the painted battle-report mark, ARTREQUIREMENTS priority 33, once delivered)
    for (const m of battleMarks(g, PLAYER)) {
      const x = m.x * sx, y = m.y * sy, k = 3.5;
      ctx.globalAlpha = Math.max(0.15, 1 - m.age / AFTERMATH.mark);
      const img = UIART.marks.battle, col = m.trade === 'good' ? '#f0c84a' : m.trade === 'bad' ? '#ff5a46' : '#d8d0bc';
      if (img) { ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, 7, 0, 7); ctx.stroke(); ctx.drawImage(img, x - 6, y - 6, 12, 12); }
      else {
        ctx.lineCap = 'round'; ctx.strokeStyle = '#000'; ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.moveTo(x - k, y - k); ctx.lineTo(x + k, y + k); ctx.moveTo(x + k, y - k); ctx.lineTo(x - k, y + k); ctx.stroke();
        ctx.strokeStyle = col; ctx.lineWidth = 1.6; ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    const q = this.r.viewPoly();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.beginPath(); q.forEach(([x, y], i) => (i ? ctx.lineTo(x * sx, y * sy) : ctx.moveTo(x * sx, y * sy))); ctx.closePath(); ctx.stroke();
  }
}

// ---------------------------------------------------------------- vale preview (menu) and campaign map
export function drawVale(canvas, game, { fog = false, poly = null, labels = false } = {}) {
  const ctx = canvas.getContext('2d'), W = game.W, H = game.H, cw = canvas.width, ch = canvas.height;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const sx = cw / W, sy = ch / H;
  const seen = game.seen[PLAYER], vis = game.vis[PLAYER];
  ctx.fillStyle = '#05070a'; ctx.fillRect(0, 0, cw, ch);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (fog && game.fogOn && !seen[i]) continue;
    const t = game.terrain[i];
    let c = t === T_GRASS ? [[102, 106, 44], [106, 110, 46], [96, 100, 40], [112, 114, 50]][(hash(x, y) * 4) | 0] : GROUND_RGB[t] || GROUND_RGB[0];
    if (fog && game.fogOn && !vis[i]) c = c.map((q) => q * 0.55);
    ctx.fillStyle = `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
    ctx.fillRect(x * sx, y * sy, sx + 0.6, sy + 0.6);
  }
  for (const n of game.resources) {
    if (n.amount <= 0 || (fog && game.fogOn && !seen[n.y * W + n.x])) continue;
    ctx.fillStyle = n.kind === 'gold' ? '#f0c84a' : n.kind === 'tree' ? '#1f4a24' : n.kind === 'berry' ? '#b0344f' : GOOD_COLOR[n.kind] || '#999';
    const r = n.kind === 'gold' ? Math.max(2.2, sx * 0.7) : MATS.includes(n.kind) ? Math.max(1.8, sx * 0.6) : Math.max(1.2, sx * 0.45);
    ctx.beginPath(); ctx.arc((n.x + 0.5) * sx, (n.y + 0.5) * sy, r, 0, 7); ctx.fill();
  }
  for (const v of game.villages) {
    if (fog && game.fogOn && !seen[Math.floor(v.y) * W + Math.floor(v.x)]) continue;
    const cx = (v.x) * sx, cy = (v.y) * sy, s = Math.max(9, sx * 3);
    const vo = fog ? game.knownOwner(PLAYER, v) : v.owner;   // as last seen (T46)
    ctx.fillStyle = vo >= 0 ? HOUSES[vo].primary : '#b9a672'; ctx.fillRect(cx - s / 2, cy - s / 2, s, s);
    ctx.strokeStyle = '#f0e2b6'; ctx.lineWidth = 1.5; ctx.strokeRect(cx - s / 2, cy - s / 2, s, s);
    if (labels) { ctx.font = '11px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#000'; ctx.fillText(v.name, cx + 1, cy + s + 11); ctx.fillStyle = '#f0e2b6'; ctx.fillText(v.name, cx, cy + s + 10); }
  }
  for (const b of fog ? game.knownBuildings(PLAYER) : game.buildings) {   // others' keeps as last seen (T44)
    if (b.kind !== 'keep') continue;
    drawDisc(ctx, b.x * sx, b.y * sy, Math.max(9, sx * 3), b.team);
  }
  for (const v of game.villages) { const vo = fog ? game.knownOwner(PLAYER, v) : v.owner; if (v.home != null && vo === v.home && (!fog || !game.fogOn || vo === PLAYER || seen[Math.floor(v.y) * W + Math.floor(v.x)])) drawDisc(ctx, v.x * sx, v.y * sy, Math.max(9, sx * 3), vo); }
  if (!fog) game.map.starts.slice(0, game.houses).forEach(([x, y], i) => drawDisc(ctx, (x + 1.5) * sx, (y + 1.5) * sy, Math.max(9, sx * 3), i));
  if (poly) {
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); poly.forEach(([x, y], i) => (i ? ctx.lineTo(x * sx, y * sy) : ctx.moveTo(x * sx, y * sy))); ctx.closePath(); ctx.stroke();
  }
}
function drawDisc(ctx, cx, cy, r, team) {
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fillStyle = HOUSES[team].accent; ctx.fill();
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.66, 0, 7); ctx.fillStyle = HOUSES[team].primary; ctx.fill();
  ctx.strokeStyle = '#000'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
}
