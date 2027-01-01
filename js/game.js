// Auld World - the host-authoritative simulation. One Game object owns ALL state and ticks on dt.
// Clients never mutate it directly: they send intents through applyIntent() (see net.js) and read state to draw.
// No DOM access in this file, so it runs unchanged under Node for tests.

import {
  MAP_W, MAP_H, VISION_MUL, ALLIED_SIGHT, PLAYER, MIN_HOUSES, MAX_HOUSES, DEFAULT_HOUSES, HOUSES, setPeoples, seatPeoples, T_DIRT, T_WATER, T_GRASS, T_FORD, T_ROCK, GROUND_COST, FARM_SOIL, POP_FOOD, POP_GROW, POP_HOUSING, SETTLE_FOOD, MILITIA, WANDER, SEASON,
  WAGE, WAGE_FREE, BROKE, SELL, TAX, INCOME_SOURCES,
  RES_VALUE, NODE_RES, GATHER_RATE, CARRY_CAP, START_RES, UNITS, BUILDINGS, DROP_OFF, DROP_BONUS, HAUL, STORES, CONSUMERS, GUARD, RULE,
  INFLUENCE, LOYALTY_RATE, FREE_RATE, TOWN_RANGE, VILLAGE_SIZE, SUBMIT_LOYALTY, SPY_RATE, SPY_CATCH, SPY_INTEL, SPY_WATCH, RETREAT, SPY_COVER, REPAIR, DIFFICULTY, HANDICAP, LEVEL_KEYS, WAR_MIN,
  VILLAGE_KINDS, DEMOLISH, RANKS, RANK_BONUS, XP, KING, TEMPERS, SALLY, STANCES, STANCE, FORMATIONS, FORMATION, DEFEND_R, BUILD_GAP, RELATIONS, DEFAULT_RELATION, RES, MATS, ALL_GOODS, MINE_RATE, MINE_MAX_WORKERS, MINE_JOBS, SMELT, ARMS_STEEL, SCI_SILVER, SCIENCE, WARE_JOY, GOOD_LABEL,
  counterOf, UNIT_CLASS, ARMY_SEEN, NOT_ARMY, MINEABLE, CAMEL_CAP, ROUTE_STOPS, ROUTE, WAREHOUSE_CAP, WAREHOUSE_KEEP, WAREHOUSE_GOODS, MARKET_RADIUS, DISTRICT, LINKS, SHELF_CAP, SHELF_RESERVE, SPY_FEE, PROCESSED,
  FOUND, COALITION, HOME_POP, INFLUENCE_HOME, DRAFT, SACK, GARRISON, VILLAGE_GARRISON, BUILDERS, DRILL, LEVY, TAVERN_ROSTER, TAVERN_REFRESH, WAYPOINTS, WANDERER_NAMES, TRAITS, ASK_DELAY, NEED, LEARNING, TECH, TECH_KEYS, TUTOR_FOE, MEDICINE, FORGE_RESERVE, GEAR, GEAR_KEYS, REFIT, CRAFT_QUEUE, FARLANDS, FARLAND_CHANCE, PERK, DEEDS, CAPTAIN, packWords, SIEGE, SIEGE_STORE, SITE_FRAGILE, BELL, KEEP_ARROWS, EXPLORE, TRAIN, unitPlural, FEAST, FEED, SIGNAL, WARCRY, routWords, BATTLE, BATTLE_CLASS, AFTERMATH, WAR_BOOK, CEDE, HEIR, HEIR_TRAITS, WORKS, MERC, CAMP, RELIEF, SHRINE, RELIC, MARRY, OUTLAW } from './config.js';
import { createMap } from './map.js';
import { isDay } from './daily.js';
import { makeUnit, makeBuilding, makeVillage, distTo, dist } from './entities.js';
import { updateAI, answerFlare } from './ai.js';
import * as dip from './diplomacy.js';
import { pickName, shortName, FOUNDED, FAR_NAMES } from './names.js';

const SPIRAL = (() => {
  const a = [];
  for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) a.push([x, y]);
  a.sort((p, q) => p[0] ** 2 + p[1] ** 2 - (q[0] ** 2 + q[1] ** 2));
  return a;
})();

const SOLDIER = new Set(['footman', 'bowman', 'knight', 'king']);
const RENDER_ONLY = new Set(['_lt', '_lx', '_ly', '_dx', '_dy', '_sg', '_fx']);   // per-frame fields render.js keeps on units (not saved)
const ENTITY = new Set(['unit', 'building', 'village']);
const mix32 = (a) => { let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };   // mulberry32 output step

const NONE = Object.freeze([]);
const UCELL = 8;
const VILLAGE_STEP = 0.2;   // (seconds between working out each village: see updateVillages)
const INF_REACH = Math.max(...Object.values(INFLUENCE).map((i) => i.r)) + Math.max(...Object.values(BUILDINGS).map((b) => b.size || 0));   // (how far from a village a building can lean on it: see pullsFor)
const FIXED_REACH = Math.max(VILLAGE_SIZE, ...Object.values(BUILDINGS).map((b) => b.size || 0)) + BUILD_GAP + 3;   // (canPlace's search window, beyond its own size)   // (tiles to a side of a cell of the unit grid: see unitsNear)   // (an empty list shared by every lookup that finds nothing)

export class Game {
  constructor(opts = {}) {
    this.events = [];
    this.sfxQ = []; this.sfxOn = false;   // the client turns this on; the headless sim never queues sounds
    this.reset(opts);
  }

  // ------------------------------------------------------------------ setup
  // title screens show the whole valley under the menu: the view ignores fog until the match begins (never affects the sim)
  get fogOn() { return this._fog && !this.titleView; }
  set fogOn(v) { this._fog = v; }
  reset({ seed, houses = DEFAULT_HOUSES, fog = true, ai = true, diff = 'mid', people, order, tutorial = false, size, levels = [], handicap = 'fair', daily = null } = {}) {
    this.titleView = false;
    this.daily = isDay(daily) && !tutorial ? { day: daily, booked: false, fogLifted: !fog } : null;   // T08: the day of a daily valley (its result booked once; a lifted fog keeps it off the day's board)   // (the title screen's fog-free view is switched on again by the client each frame)
    this.tutorial = tutorial ? { step: 0, done: false } : null;   // T04: the lessons' place, saved; null in every other match
    this.asks = [];   // the player's envoys on the road to rival houses: { from, to, state, coin, at } (coin: offered with a peace)
    this.mercSeen = {}; this._mercSeenT = 0;   // T79: when each house last saw a man of another's company
    this.losses = {}; this.spyIntel = {}; this._stance = {};   // nothing of the last match's wars or spies carries over
    this.diffKey = DIFFICULTY[diff] ? diff : 'mid'; this.diff = DIFFICULTY[this.diffKey];
    this.houses = Math.max(MIN_HOUSES, Math.min(MAX_HOUSES, houses));
    this.fogOn = fog;
    this.aiOn = ai;
    this.seed = seed ?? Math.floor(Math.random() * 1e9) + 1;
    this.people = people; this.peopleOrder = setPeoples(order || seatPeoples(people, this.seed));   // which nation sits in which seat
    this.rndA = (this.seed ^ 0x9e3779b9) >>> 0; this.rollA = (this.seed ^ 0x85ebca6b) >>> 0; this.named = [];
    const map = createMap(this.seed, this.houses, size || MAP_W);   // (a size per match: the tutorial's small board, or a save's own size)
    this.map = map;
    this.W = map.w;
    this.H = map.h;
    this.terrain = map.terrain; this._fords = null; this.fordShut = false;   // (T81: the fords counted afresh for a new board)
    this.resources = map.resources;
    this.resAt = map.resAt;
    this.biome = map.biome;
    this.biomeLabel = map.biomeLabel;
    this.nextId = 1;
    this.time = 0;
    this.seasonT = 0; this.seasonWalk = 1; this.seasonWarned = -1;   // T07: the year's own clock (held while the tutorial's lessons last)
    this.outcome = null;
    this.units = []; this._ug = null;
    this.buildings = [];
    this.villages = [];
    this.wanderers = [];
    this.projectiles = [];
    this._crewT = 0;
    // timers and caches of the last match must not carry over: a reused Game would play a seed differently from a fresh one, and the
    // last match's times would silence the spy warning, the king's alarm and repeated log lines for minutes (T-058)
    this._refitT = 0; this._sallyT = 0; this._crewV = undefined; this._infl = undefined; this._spyWarn = {}; this._kingAlertT = -99; this._repairWarn = -99; this._lastLog = new Map();
    this.floaters = []; this.fx = [];   // fx: collapse/poof effects for the renderer (only queued when a UI is attached)
    this.alerts = [];   // where the player is being hit, for the minimap and the Space key (UI only, like fx)
    this.byId = new Map();
    this.alertT = new Array(this.houses).fill(-99);
    this.winHold = { team: -1, t: 0 }; this.richHold = { team: -1, t: 0 };
    this.visT = 0;
    this.events.length = 0;

    const n = this.houses;
    this.players = Array.from({ length: n }, (_, i) => ({
      team: i, name: HOUSES[i].name, ...START_RES, ...(i === PLAYER ? Object.fromEntries(Object.entries(START_RES).map(([k, v]) => [k, Math.round(v * this.startMulFor(tutorial ? 'fair' : handicap))])) : {}), alive: true, ai: i !== PLAYER, think: 0.8 + i * 0.55, arms: 0, sci: 0, armsT: 0, sciT: 0, tech: {}, learning: 0, learnRate: 0, research: null, gear: {}, offerT: 60 + i * 20, tradeEarned: 0, trips: 0,
      acc: {}, inc: {}, spent: 0, wageRate: 0, wageDebt: 0, brokeT: 0, deserterT: 0, earnedTotal: 0,
    }));
    // T60: a rival seat set to its own tier in Skirmish setup keeps it as `level` (saved with the house); the player keeps his handicap
    if (!tutorial) for (const p of this.players) { if (p.ai && LEVEL_KEYS.includes(levels?.[p.team])) p.level = levels[p.team]; }
    if (!tutorial && HANDICAP[handicap] && handicap !== 'fair') this.players[PLAYER].handicap = handicap;
    this.known = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
    this.offers = []; // letters waiting on an answer { id, from, to, kind: treaty|joinwar|tribute|aid, state, target, amount, text, t, expires }
    this.opinion = Array.from({ length: n }, () => Array(n).fill(0)); this.whyOp = {}; this.letters = []; this.cool = {}; this.nextLetter = 1; this._opT = 0; this._inflT = -99;
    this.snub = Array.from({ length: n }, () => Array(n).fill(-999)); // when a house last turned another's offer down
    this.rel = Array.from({ length: n }, () => Array(n).fill(DEFAULT_RELATION));
    this.relSince = Array.from({ length: n }, () => Array(n).fill(0));
    this.seen = Array.from({ length: n }, () => new Uint8Array(this.W * this.H));
    this.vis = Array.from({ length: n }, () => new Uint8Array(this.W * this.H));
    this.mem = Array.from({ length: n }, () => ({}));   // what each house last saw of others' buildings under fog, by id (T44; drawn, never read by the rules)
    this.vmem = Array.from({ length: n }, () => ({}));   // and of every village (owner, folk, loyalty...), by id (T46; the same)
    this.amem = Array.from({ length: n }, () => ({}));   // and of every rival house's army, by class, fading (T64; the same: panels only)
    this.battles = []; this.battleLog = []; this.nextBattle = 1; this._batT = 0; this._needT = 0; this._needN = 0;   // fights under way and battles filed (T63; panels only)
    this.warBook = {}; this.warsPast = [];   // every war under way, by pair, and the last wars ended (T71; panels only)
    this.coalitions = []; this.wrongs = {}; this.coalEnd = {}; this.nextCoalition = 0; this._coalT = 0;   // coalition wars and the wrongs they avenge (T66)
    this.camps = []; this.nextCamp = 1;   // field camps in the open (T83): { id, team, x, y, t0, built, emptyT }
    this.cmem = Array.from({ length: n }, () => ({}));   // the foes' siege camps each house has seen before its towns, by camp id, with the men last seen by each (T91; the rivals' answer reads it, T93)
    this.shrines = []; this._shrT = 0;   // sacred sites (T82): { id, tx, ty, size, x, y, holder, who, prog, contest, t }
    this.weds = [];   // royal marriages (T69): { from (the house that gave the heir), to, heir: { name, age, trait }, t }
    this.outlaws = []; this._outT = 0;   // outlaw camps (T84): { id, tx, ty, x, y, max, men, hp, dealt: { team: blows }, loot, raidT, back, troubled: [village ids], t }
    this.relics = []; this._relT = 0;   // relics (T96): { id, x, y, carrier (unit id or -1), home (building id or -1), t }
    this.walk = new Uint8Array(this.W * this.H);
    this.block = new Uint8Array(this.W * this.H);

    // path finder scratch
    const N = this.W * this.H;
    this._g = new Float32Array(N);
    this._came = new Int32Array(N);
    this._stamp = new Uint32Array(N);
    this._closed = new Uint32Array(N);
    this._run = 0;

    map.villages.forEach((spec) => this.addVillage(spec));
    map.starts.slice(0, n).forEach(([sx, sy], team) => {
      // no hall: a house begins in its home village of thirty folk, with three serfs already at work
      const names = FOUNDED[HOUSES[team].faction] || FOUNDED.british;
      const v = this.addVillage({ kind: 'hamlet', name: names[0], tx: sx, ty: sy });
      v.owner = team; this._vOwn = null; v.lean = team; v.home = team; v.founded = true; v.loyalty = FOUND.loyalty + 10;
      v.pop = HOME_POP; v.popMax = FOUND.max; v.stores = { food: 140, wood: 10, gold: 10 };
      v.protection = v.maxProtection = 320; v.hp = v.maxHp = 320;
      this.addUnit('serf', team, sx + 1.2, sy + 3.6);
      this.addUnit('serf', team, sx + 2.0, sy + 3.6);
      this.addUnit('serf', team, sx + 2.8, sy + 3.6);
      this.crown(team, sx + 0.4, sy + 4.6);
    });
    if (this.tutorial) this.tutorFoe();
    this.recomputeWalk();
    if (!this.tutorial && this.placeShrines(map.starts.slice(0, n))) this.recomputeWalk();   // T82 (none in the tutorial's lessons)
    if (!this.tutorial) this.placeRelics(map.starts.slice(0, n));   // T96 (after the sites, which they keep clear of; they block nothing)
    if (!this.tutorial) this.placeOutlaws(map.starts.slice(0, n));   // T84 (after the sites and relics, which they keep clear of; they block nothing)
    this.updateVisibility(true);
    this.log(PLAYER, `${this.biomeLabel}. Your home village of thirty folk, three serfs and a starting purse: draft more serfs, raise a mine, a market and a keep, then claim the villages around you.`, 'info');
  }

  nid() { return this.nextId++; }
  log(team, text, kind = 'info', at = null, opt = null) {   // (at: the spot the message is about, for the Log panel's click: T88; opt.ping: ping it on the minimap at once, T91)
    if (team === PLAYER) text = packWords(text, PLAYER);   // (a donkey is a donkey to the house that keeps donkeys)
    // the same line twice within a few seconds is one line (orders re-issued every tick would otherwise flood the feed)
    this._lastLog ||= new Map();
    const last = this._lastLog.get(text);
    if (last !== undefined && this.time - last < 6) return;
    this._lastLog.set(text, this.time);
    this.events.push({ t: this.time, team, text, kind, ...(at ? { at: { x: at.x, y: at.y } } : {}), ...(opt?.ping && at ? { ping: true } : {}) });
  }

  // Seeded chance, its state saved with the game, so the same seed and the same orders always play out the same (T05). `rnd` names people
  // and sets tempers; `roll` is everything else the simulation leaves to chance (spawn jitter, spy catches, wanderers, rival whims).
  // Nothing in the simulation may use Math.random.
  rnd() { this.rndA = (this.rndA + 0x6d2b79f5) >>> 0; return mix32(this.rndA); }
  roll() { this.rollA = (this.rollA + 0x6d2b79f5) >>> 0; return mix32(this.rollA); }

  addUnit(kind, team, x, y) {
    const u = makeUnit(this.nid(), kind, team, x, y);
    u.aggroT = this.roll() * 0.5;
    { const set = (this.named[team] ||= new Set()); u.name = pickName(HOUSES[team]?.faction, set, () => this.rnd()); set.add(u.name); }
    if (this.hasTech(team, 'drill') && kind !== 'serf' && kind !== 'camel') { u.maxHp = Math.round(u.maxHp * 1.15); u.hp = u.maxHp; } // Drill
    if (SIEGE.has(kind) && this.hasTech(team, 'mechanics')) { u.maxHp = Math.round(u.maxHp * 1.3); u.hp = u.maxHp; } // Mechanics
    u.born = this.time || 0; u.kills = 0;   // service record: when they joined and how many foes they have felled
    this.units.push(u);
    if (this._ug) { const k = this.ugKey(u.x, u.y); this._ug.cells[k].push(u); this._ug.at.set(u, k); }   // (see unitsNear)
    this.byId.set(u.id, u);
    return u;
  }
  addBuilding(kind, team, tx, ty, built) {
    const b = makeBuilding(this.nid(), kind, team, tx, ty, built);
    if (kind !== 'village') { const tv = this.townOf(b); if (tv) b.town = tv.id; }   // raised beside a village: part of that town
    this.buildings.push(b);
    this.byId.set(b.id, b);
    return b;
  }
  addVillage(spec) {
    const v = makeVillage(this.nid(), spec);
    this.villages.push(v);
    this.byId.set(v.id, v);
    return v;
  }

  recomputeWalk() {
    const { W, H, terrain, block, walk } = this;
    block.fill(0);
    const mark = (e) => {
      for (let y = e.ty; y < e.ty + e.size; y++) for (let x = e.tx; x < e.tx + e.size; x++) if (x >= 0 && y >= 0 && x < W && y < H) block[y * W + x] = 1;
    };
    for (const b of this.buildings) if (b.hp > 0) mark(b);
    for (const v of this.villages) mark(v);
    for (const s of this.shrines || []) mark(s);   // (a sacred site's stone ring stands like a village: T82)
    for (const v of this.villages) for (let y = v.ty; y < v.ty + v.size; y++) for (let x = v.tx; x < v.tx + v.size; x++) {   // a bush or tree inside a village's footprint is part of the village
      const r = x >= 0 && y >= 0 && x < W && y < H ? this.resAt?.[y * W + x] : -1; if (r >= 0 && this.resources[r]) this.resources[r].covered = true;   // (no mine can stand inside a village either)
    }
    const shut = this.fordShut = this.floodOn();   // (spring floods: the fords are water for a while, T81)
    for (let i = 0; i < W * H; i++) walk[i] = terrain[i] !== T_WATER && terrain[i] !== T_ROCK && !block[i] && !(shut && terrain[i] === T_FORD) ? 1 : 0;
    this._comp = null;   // (the ground changed: which places connect is worked out again when next asked)
  }
  // Speed (T18): every walkable tile labelled with its connected region (4-neighbour, the same reach A* has, since a diagonal step
  // needs both side tiles open). Two tiles in different regions have no path, which findPath now knows at once instead of searching
  // the whole region first (a chase after something across water searched it eight times a second).
  walkComp() {
    if (this._comp) return this._comp;
    const { W, H, walk } = this, n = W * H;
    const comp = this._compBuf && this._compBuf.length === n ? this._compBuf : (this._compBuf = new Int32Array(n));
    const q = this._compQ && this._compQ.length === n ? this._compQ : (this._compQ = new Int32Array(n));
    comp.fill(0);
    let id = 0;
    for (let s = 0; s < n; s++) {
      if (!walk[s] || comp[s]) continue;
      id++; let head = 0, tail = 0; q[tail++] = s; comp[s] = id;
      while (head < tail) {
        const c = q[head++], x = c % W, y = (c / W) | 0;
        if (x > 0 && walk[c - 1] && !comp[c - 1]) { comp[c - 1] = id; q[tail++] = c - 1; }
        if (x < W - 1 && walk[c + 1] && !comp[c + 1]) { comp[c + 1] = id; q[tail++] = c + 1; }
        if (y > 0 && walk[c - W] && !comp[c - W]) { comp[c - W] = id; q[tail++] = c - W; }
        if (y < H - 1 && walk[c + W] && !comp[c + W]) { comp[c + W] = id; q[tail++] = c + W; }
      }
    }
    return (this._comp = comp);
  }

  // ------------------------------------------------------------------ queries
  alive(team) { return this.players[team]?.alive; }
  isEnemy(a, b) { return a !== b && b >= 0 && this.rel[a][b] === 'war'; }
  // a spy in `team`'s colours passes for one of theirs: their soldiers and towers let him be
  passesFor(u, team) { return u.kind === 'spy' && u.disguise === team; }
  // Speed (T18): buildings by house, and by house and kind, each list in the order of this.buildings. Buildings only join by push and
  // leave when cleanup() replaces the list, and change hands only in claimTown(), so the index is current while the list is the same
  // array at the same length (claimTown drops it). Whether one is finished and standing is still read from the building itself.
  bIdx() {
    const c = this._bIdx, B = this.buildings;
    if (c && c.arr === B && c.len === B.length) return c;
    const team = new Map(), kind = new Map();
    for (const b of B) {
      let l = team.get(b.team); if (!l) team.set(b.team, (l = [])); l.push(b);
      const k = b.team + '|' + b.kind; let m = kind.get(k); if (!m) kind.set(k, (m = [])); m.push(b);
    }
    return (this._bIdx = { arr: B, len: B.length, team, kind });
  }
  // Speed (T18): a grid of the units by 8x8-tile cell, so 'who is near here' looks at a few cells instead of every unit.
  // A unit is filed by where it stands; every place that moves one (follow, separate, rescueStranded, enter, eject, the shove off a
  // new building) calls ugMove, and a new unit is filed by addUnit. cleanup() and a load drop the grid; it is rebuilt when next asked.
  // unitsNear returns the units in the cells that touch the square round a point, in the order of this.units (ids rise with it, and
  // units are only appended or filtered out), so a search over them finds exactly what a search over every unit found.
  ugInit() {
    const cols = Math.ceil(this.W / UCELL), rows = Math.ceil(this.H / UCELL);
    const g = (this._ug = { cols, rows, cells: Array.from({ length: cols * rows }, () => []), at: new Map() });
    for (const u of this.units) { const k = this.ugKey(u.x, u.y); g.cells[k].push(u); g.at.set(u, k); }
    return g;
  }
  ugKey(x, y) {
    const g = this._ug, cx = Math.min(g.cols - 1, Math.max(0, Math.floor(x / UCELL))), cy = Math.min(g.rows - 1, Math.max(0, Math.floor(y / UCELL)));
    return (cy * g.cols + cx) | 0;   // (a position that is not a number files in cell 0, where its distance never wins a search)
  }
  ugMove(u) {
    const g = this._ug; if (!g) return;
    const k = this.ugKey(u.x, u.y), was = g.at.get(u);
    if (was === k) return;
    if (was !== undefined) { const c = g.cells[was], i = c.indexOf(u); if (i >= 0) { c[i] = c[c.length - 1]; c.pop(); } }
    g.cells[k].push(u); g.at.set(u, k);
  }
  unitsNear(x, y, r) {
    const g = this._ug || this.ugInit();
    if (this._ugCheck) this.ugVerify();
    const x0 = Math.max(0, Math.floor((x - r) / UCELL)), x1 = Math.min(g.cols - 1, Math.floor((x + r) / UCELL));
    const y0 = Math.max(0, Math.floor((y - r) / UCELL)), y1 = Math.min(g.rows - 1, Math.floor((y + r) / UCELL));
    if (!(x1 >= x0 && y1 >= y0) || (x1 - x0 + 1) * (y1 - y0 + 1) * 2 > g.cols * g.rows) return this.units;   // (half the board or more, or no number: just everyone)
    const out = [];
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) { const c = g.cells[cy * g.cols + cx]; for (let i = 0; i < c.length; i++) out.push(c[i]); }
    return out.length > 1 ? out.sort((a, b) => a.id - b.id) : out;
  }
  // (tests: every unit is filed where it stands, and the grid holds exactly the units)
  ugVerify() {
    const g = this._ug; if (!g) return;
    let n = 0; for (const c of g.cells) n += c.length;
    if (n !== this.units.length) throw new Error(`unit grid holds ${n}, there are ${this.units.length}`);
    for (const u of this.units) if (g.at.get(u) !== this.ugKey(u.x, u.y) || !g.cells[g.at.get(u)].includes(u)) throw new Error(`unit grid: ${u.kind} ${u.id} is filed in the wrong cell`);
    for (let i = 1; i < this.units.length; i++) if (this.units[i].id <= this.units[i - 1].id) throw new Error('units are not in id order');
  }
  // Speed (T18): buildings and villages filed by the 8x8 cell of their corner tile (they never move), for the yes-or-no 'is anything too
  // close to this footprint?' checks in canPlace. Refiled when a list is replaced or grows. Returns every one whose corner is within
  // `reach` tiles of (tx, ty) on both axes, and perhaps a few more; the caller's own test decides.
  fixedNear(list, tx, ty, reach) {
    const key = list === this.villages ? '_vGrid' : '_bGrid', c = this[key];
    let g = c && c.arr === list && c.len === list.length ? c : null;
    if (!g) {
      const cols = Math.ceil(this.W / UCELL) + 1, cells = new Map();
      for (const e of list) { const k = Math.floor(e.ty / UCELL) * cols + Math.floor(e.tx / UCELL); let l = cells.get(k); if (!l) cells.set(k, (l = [])); l.push(e); }
      g = this[key] = { arr: list, len: list.length, cols, cells };
    }
    const rows = Math.ceil(this.H / UCELL) + 1, out = [];
    const x0 = Math.max(0, Math.floor((tx - reach) / UCELL)), x1 = Math.min(g.cols - 1, Math.floor((tx + reach) / UCELL));
    const y0 = Math.max(0, Math.floor((ty - reach) / UCELL)), y1 = Math.min(rows - 1, Math.floor((ty + reach) / UCELL));   // (each cell once: no corner lies outside the board)
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) { const l = g.cells.get(cy * g.cols + cx); if (l) for (const e of l) out.push(e); }
    return out;
  }
  // the same in the list's own order (ids rise along both lists), for sums that must come out as before to the last bit
  fixedNearSorted(list, x, y, reach) { return this.fixedNear(list, x, y, reach).sort((a, b) => a.id - b.id); }
  teamB(team) { return this.bIdx().team.get(team) || NONE; }
  kindB(team, kind) { return this.bIdx().kind.get(team + '|' + kind) || NONE; }
  hasBuilding(team, kind) { return this.kindB(team, kind).some((b) => b.team === team && b.kind === kind && b.built >= 1 && b.hp > 0); }
  popUsed(team) {
    let n = 0;
    for (const u of this.units) if (u.team === team && u.hp > 0 && u.kind !== 'king' && !UNITS[u.kind]?.nopop && !u.merc) n++;   // (pack animals are not people; a mercenary company camps in its own tents, T78)
    for (const b of this.teamB(team)) if (b.team === team) n += b.queue.filter((q) => !UNITS[q.kind]?.nopop).length;
    return n;
  }
  popCap(team) {
    let n = 0;
    for (const b of this.teamB(team)) if (b.team === team && b.built >= 1 && b.hp > 0) n += BUILDINGS[b.kind].pop;
    for (const v of this.villages) if (v.owner === team) n += Math.floor(Math.max(v.pop, v.home >= 0 ? HOME_POP : 0.3 * (v.popMax || 50)) * POP_HOUSING);   // folk of held villages are housed there
    return n;
  }
  canAfford(team, cost) {
    const p = this.players[team];
    for (const k in cost) if (cost[k] && (p[k] || 0) < cost[k]) return false;
    return true;
  }
  // what a house still lacks for `cost`, in words ("5 stone and 20 timber"), so a refusal says what to fetch rather than just "not enough"
  lacking(team, cost) {
    const p = this.players[team], miss = Object.keys(cost).filter((k) => cost[k] && (p[k] || 0) < cost[k]).map((k) => `${Math.ceil(cost[k] - (p[k] || 0))} ${(GOOD_LABEL[k] || k).toLowerCase()}`);
    return miss.length > 1 ? miss.slice(0, -1).join(', ') + ' and ' + miss[miss.length - 1] : miss[0] || '';
  }
  shortfall(team, cost, what = '') { return `Not enough goods${what}: you need ${this.lacking(team, cost)} more.`; }
  pay(team, cost, sign = 1) {
    const p = this.players[team];
    for (const k in cost) if (cost[k]) p[k] -= cost[k] * sign;
  }
  // the seat of a house: its home village while it holds it, else a keep, else any village it holds
  seatOf(team) {
    return this.villages.find((v) => v.home === team && v.owner === team)
      || this.kindB(team, 'keep').find((b) => b.team === team && b.kind === 'keep' && b.hp > 0)
      || this.villages.find((v) => v.owner === team);
  }
  villagesOf(team) { return this.vOwn(team).slice(); }
  // Speed (T18): the villages each house holds, in the order of this.villages. Every line that sets a village's owner drops it
  // (this._vOwn = null; test/perf.test.js checks there is one beside each), and it is rebuilt when next asked.
  vOwn(team) {
    let c = this._vOwn;
    if (!c || c.arr !== this.villages || c.len !== this.villages.length) {
      c = this._vOwn = { arr: this.villages, len: this.villages.length, m: new Map() };
      for (const v of this.villages) { let l = c.m.get(v.owner); if (!l) c.m.set(v.owner, (l = [])); l.push(v); }
    }
    return c.m.get(team) || NONE;
  }
  // every soldier a house has, in the field or inside its buildings (what the panels count; militaryOf is those free to march)
  soldiersOf(team) { return this.units.filter((u) => u.team === team && u.hp > 0 && u.kind !== 'serf' && u.kind !== 'scholar' && u.kind !== 'spy' && u.kind !== 'camel' && u.kind !== 'king'); }
  // soldiers standing about with no order (no march, fight, queued leg or drill): what the idle-army key picks (T31)
  idleArmyOf(team) { return this.militaryOf(team).filter((u) => u.task.type === 'idle' && !u.task.next?.length && !u.drilling); }
  militaryOf(team) { return this.units.filter((u) => u.team === team && u.hp > 0 && u.kind !== 'serf' && u.kind !== 'scholar' && u.kind !== 'spy' && u.kind !== 'camel' && u.kind !== 'king' && !u.inside); }
  // does `viewer` have a spy's fresh report on house `t`?
  spiedOn(viewer, t) { const at = this.spyIntel?.[viewer + '>' + t]; return at != null && this.time - at <= SPY_INTEL.fresh; }
  canSee(team, x, y) {
    if (!this.fogOn) return true;
    const tx = Math.floor(x), ty = Math.floor(y);
    return tx >= 0 && ty >= 0 && tx < this.W && ty < this.H && this.vis[team][ty * this.W + tx] === 1;
  }
  wasSeen(team, x, y) {
    if (!this.fogOn) return true;
    const tx = Math.floor(x), ty = Math.floor(y);
    return tx >= 0 && ty >= 0 && tx < this.W && ty < this.H && this.seen[team][ty * this.W + tx] === 1;
  }
  // is any square of this footprint in `team`'s sight now? (a building is seen when any of it is, as in AoE)
  seesFoot(team, f) {
    if (!this.fogOn) return true;
    const vis = this.vis[team], W = this.W;
    for (let y = Math.max(0, f.ty); y < Math.min(this.H, f.ty + f.size); y++) for (let x = Math.max(0, f.tx); x < Math.min(W, f.tx + f.size); x++) if (vis[y * W + x] === 1) return true;
    return false;
  }
  // Fog memory (T44): what `team` last saw of every other house's buildings. A building raised in fog stays unknown until seen; one razed
  // or taken there is remembered as it was until its ground is seen again. Only the drawing, the minimap and the panels read it.
  remember(team) {
    const m = this.mem[team]; if (!m) return;
    for (const b of this.buildings) if (b.team !== team && b.hp > 0 && this.seesFoot(team, b)) {
      const o = m[b.id] ||= { id: b.id };
      o.kind = b.kind; o.team = b.team; o.tx = b.tx; o.ty = b.ty; o.size = b.size; o.x = b.x; o.y = b.y; o.ore = b.ore; o.hp = b.hp; o.maxHp = b.maxHp; o.built = b.built; o.at = this.time;
    }
    for (const k in m) { const o = m[k], b = this.byId.get(o.id); if ((!b || b.type !== 'building' || b.hp <= 0 || b.team === team) && this.seesFoot(team, o)) delete m[k]; }   // seen gone (or now ours)
  }
  // Villages remembered (T46): a village in sight, or held by `team`, is noted as it is; out of sight it keeps its last-seen lord, folk and
  // loyalty, so a village changing hands far from any eye is not shown live. One the house itself loses is noted once more (it hears of it).
  rememberVillages(team) {
    const m = this.vmem[team]; if (!m) return;
    for (const v of this.villages) {
      const o = m[v.id];
      if (v.owner !== team && !(o && o.owner === team) && !this.seesFoot(team, v)) continue;
      m[v.id] = this.villageNote(v, o);
    }
  }
  // What `team` has seen of each other house's army (T64): soldiers in sight now, by class (foot, bow, horse, siege; not the king, scouts,
  // camels or anyone inside a building), kept as the most seen at once and fading over ARMY_SEEN.fade s, with when any was last in sight.
  // The same fading memory the rivals keep of their foes (ai.js noteFoes), but per house. Never read by the rules.
  rememberArmies(team) {
    const m = this.amem[team]; if (!m) return;
    const now = this.time, cur = {};
    for (const u of this.units) {
      const c = UNIT_CLASS[u.kind];
      if (!c || u.team === team || u.team < 0 || u.hp <= 0 || u.inside || NOT_ARMY.has(u.kind) || !this.canSee(team, u.x, u.y)) continue;
      (cur[u.team] ||= { foot: 0, bow: 0, horse: 0, siege: 0 })[c]++;
    }
    for (const t of new Set([...Object.keys(m), ...Object.keys(cur)])) {
      const o = m[t] ||= { foot: 0, bow: 0, horse: 0, siege: 0, at: now, t: now }, c = cur[t], keep = Math.exp(-Math.max(0, now - o.t) / ARMY_SEEN.fade);
      for (const k of ARMY_SEEN.classes) o[k] = Math.round(Math.max(o[k] * keep, c ? c[k] : 0) * 100) / 100;
      o.t = now; if (c) o.at = now;
      if (ARMY_SEEN.classes.every((k) => o[k] < ARMY_SEEN.show)) delete m[t];   // all forgotten
    }
  }
  // what `team` remembers of house `of`'s army: { foot, bow, horse, siege (whole numbers, faded), ago (s since any was seen), top, answer }
  // or null when it has seen none (or forgotten them)
  armySeen(team, of) {
    const o = this.amem[team]?.[of]; if (!o) return null;
    const keep = Math.exp(-Math.max(0, this.time - o.t) / ARMY_SEEN.fade), out = { ago: Math.max(0, this.time - o.at) };
    for (const k of ARMY_SEEN.classes) out[k] = Math.round(o[k] * keep);
    if (ARMY_SEEN.classes.every((k) => out[k] < 1)) return null;
    const top = ARMY_SEEN.classes.reduce((a, k) => (out[k] > out[a] ? k : a), 'foot');
    out.top = out[top] >= ARMY_SEEN.min ? top : null;
    return out;
  }
  villageNote(v, o = {}) {
    return Object.assign(o, { id: v.id, owner: v.owner, pop: v.pop, popMax: v.popMax, loyalty: v.loyalty, protection: v.protection, maxProtection: v.maxProtection, hunger: !!v.hunger, food: v.stores?.food || 0, joyT: v.joyT > 0 ? 1 : 0, at: this.time });
  }
  // news reaches the player: a village it has seen changing hands is known to have, though its folk and loyalty stay as last seen
  heardOf(v) { const o = this.fogOn && this.vmem[PLAYER]?.[v.id]; if (o) o.owner = v.owner; }
  // what `team` knows of a village now: null when it sees it as it is (fog off, its own, or in sight), else the note it last made
  villageMemo(team, v) {
    if (!this.fogOn || v.owner === team || this.seesFoot(team, v)) return null;
    return this.vmem[team]?.[v.id] || null;
  }
  // the lord `team` believes a village has (as last seen under fog)
  knownOwner(team, v) { const o = this.villageMemo(team, v); return o ? o.owner : v.owner; }
  // the buildings `team` knows of on the ground: its own as they are, others' as last seen (fog off: all as they are)
  knownBuildings(team) {
    if (!this.fogOn) return this.buildings;
    const out = this.buildings.filter((b) => b.team === team), m = this.mem[team] || {};
    for (const k in m) out.push(m[k]);
    return out;
  }

  unitAt(x, y, r = 0.7, team = null) {
    let best = null, bd = r;
    for (const u of this.units) {
      if (u.hp <= 0 || u.inside || (team !== null && u.team !== team)) continue;
      const d = Math.hypot(u.x - x, u.y - (y + 0.15));
      if (d < bd) { best = u; bd = d; }
    }
    return best;
  }
  buildingAt(x, y) {
    for (let i = this.buildings.length - 1; i >= 0; i--) {
      const b = this.buildings[i];
      if (b.hp > 0 && x >= b.tx && x < b.tx + b.size && y >= b.ty && y < b.ty + b.size) return b;
    }
    return null;
  }
  villageAt(x, y) {
    return this.villages.find((v) => x >= v.tx && x < v.tx + v.size && y >= v.ty && y < v.ty + v.size) || null;
  }
  nodeAt(x, y) {
    const tx = Math.floor(x), ty = Math.floor(y);
    let best = null, bd = 1.3;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const xx = tx + i, yy = ty + j;
      if (xx < 0 || yy < 0 || xx >= this.W || yy >= this.H) continue;
      const k = this.resAt[yy * this.W + xx];
      if (k < 0) continue;
      const n = this.resources[k];
      if (n.amount <= 0) continue;
      const d = Math.hypot(n.x + 0.5 - x, n.y + 0.5 - y);
      if (d < bd) { best = n; bd = d; }
    }
    return best;
  }
  // is this ground ruled by the house? (near one of its finished buildings or a village it holds)
  ruled(team, x, y) {
    for (const b of this.teamB(team)) {
      if (b.team !== team || b.hp <= 0 || b.built < 1) continue;
      if (Math.hypot(b.x - x, b.y - y) <= (RULE[b.kind] ?? RULE.default)) return true;
    }
    for (const v of this.villages) if (v.owner === team && Math.hypot(v.x - x, v.y - y) <= RULE.village) return true;
    return false;
  }
  nearestNode(x, y, res, maxDist = 1e9, team = null) {
    let best = null, bd = maxDist * maxDist;
    for (const n of this.resources) {
      if (n.amount <= 0 || n.covered || NODE_RES[n.kind] !== res) continue;
      const d = (n.x + 0.5 - x) ** 2 + (n.y + 0.5 - y) ** 2;
      if (d >= bd) continue;   // (the distance first: ruled() walks every building, so it is asked only of a node that would win)
      if (team !== null && !this.ruled(team, n.x + 0.5, n.y + 0.5)) continue;
      best = n; bd = d;
    }
    return best;
  }
  nearestDrop(u, res) {
    let best = null, bd = 1e9;
    for (const b of this.teamB(u.team)) {
      if (b.team !== u.team || b.hp <= 0 || b.built < 1) continue;
      if (!DROP_OFF[b.kind] || !DROP_OFF[b.kind].includes(res)) continue;
      const d = distTo(u.x, u.y, b);
      if (d < bd) { best = b; bd = d; }
    }
    if (res === 'food' || res === 'wood' || res === 'gold') for (const v of this.vOwn(u.team)) {   // a village you hold takes goods too
      if (v.owner !== u.team) continue;
      const d = distTo(u.x, u.y, v);
      if (d < bd) { best = v; bd = d; }
    }
    return best;
  }
  closestEnemy(from, range, team) {
    let best = null, bd = range;
    for (const u of this.unitsNear(from.x, from.y, range)) {
      if (u.hp <= 0 || u.inside || u.hidden || !this.isEnemy(team, u.team) || this.passesFor(u, team)) continue;
      const d = Math.hypot(u.x - from.x, u.y - from.y);
      if (d < bd) { best = u; bd = d; }
    }
    for (const b of this.buildings) {
      if (b.hp <= 0 || !this.isEnemy(team, b.team)) continue;
      const d = distTo(from.x, from.y, b) + 1.5; // prefer people over walls
      if (d < bd) { best = b; bd = d; }
    }
    return best;
  }

  // ------------------------------------------------------------------ path finding (A*)
  nearestWalkable(tx, ty, maxR = 8, px = null, py = null) {
    const { W, H, walk } = this;
    if (tx >= 0 && ty >= 0 && tx < W && ty < H && walk[ty * W + tx]) return [tx, ty];
    for (let r = 1; r <= maxR; r++) {
      let best = null, bd = 1e9;
      for (let y = ty - r; y <= ty + r; y++) for (let x = tx - r; x <= tx + r; x++) {
        if (Math.max(Math.abs(x - tx), Math.abs(y - ty)) !== r) continue;
        if (x < 0 || y < 0 || x >= W || y >= H || !walk[y * W + x]) continue;
        const d = px === null ? (x - tx) ** 2 + (y - ty) ** 2 : (x - px) ** 2 + (y - py) ** 2;
        if (d < bd) { best = [x, y]; bd = d; }
      }
      if (best) return best;
    }
    return null;
  }

  findPath(sx, sy, gx, gy) {
    const { W, H, walk } = this;
    sx = Math.max(0, Math.min(W - 1, sx)); sy = Math.max(0, Math.min(H - 1, sy));
    gx = Math.max(0, Math.min(W - 1, gx)); gy = Math.max(0, Math.min(H - 1, gy));
    if (!walk[sy * W + sx]) { const n = this.nearestWalkable(sx, sy, 6); if (!n) return null; [sx, sy] = n; }
    if (!walk[gy * W + gx]) { const n = this.nearestWalkable(gx, gy, 8, sx, sy); if (!n) return null; [gx, gy] = n; }
    if (sx === gx && sy === gy) return [];
    { const comp = this.walkComp(); if (comp[sy * W + sx] !== comp[gy * W + gx]) return null; }   // no way through: A* would only prove it the long way
    const work = (this.work ||= { paths: 0, nodes: 0, pulls: 0 }); work.paths++;   // (counted for the speed budget in test/perf.test.js; never saved)
    const run = ++this._run;
    const g = this._g, came = this._came, stamp = this._stamp, closed = this._closed;
    const terrain = this.terrain;
    const start = sy * W + sx, goal = gy * W + gx;
    const hx = (x, y) => { const dx = Math.abs(x - gx), dy = Math.abs(y - gy); return (dx + dy - 0.586 * Math.min(dx, dy)) * 0.85; };
    // binary heap of [f, node], in typed arrays kept between searches (Speed, T18: the same pushes and pops in the same order as the
    // plain arrays it replaces, so the same paths; it only grows when a search needs more room)
    let hf = this._hf, hn = this._hn, size = 0;
    if (!hf) { hf = this._hf = new Float64Array(4096); hn = this._hn = new Int32Array(4096); }
    const push = (f, n) => {
      if (size === hf.length) { const f2 = new Float64Array(size * 2), n2 = new Int32Array(size * 2); f2.set(hf); n2.set(hn); hf = this._hf = f2; hn = this._hn = n2; }
      let i = size++;
      while (i > 0) { const p = (i - 1) >> 1; if (hf[p] <= f) break; hf[i] = hf[p]; hn[i] = hn[p]; i = p; }
      hf[i] = f; hn[i] = n;
    };
    const pop = () => {
      const top = hn[0]; size--; const lf = hf[size], ln = hn[size];
      if (size) {
        let i = 0; const n = size;
        for (;;) {
          let c = i * 2 + 1; if (c >= n) break;
          if (c + 1 < n && hf[c + 1] < hf[c]) c++;
          if (hf[c] >= lf) break;
          hf[i] = hf[c]; hn[i] = hn[c]; i = c;
        }
        hf[i] = lf; hn[i] = ln;
      }
      return top;
    };
    g[start] = 0; stamp[start] = run; came[start] = -1;
    push(hx(sx, sy), start);
    const DX = [1, -1, 0, 0, 1, 1, -1, -1], DY = [0, 0, 1, -1, 1, -1, 1, -1];
    while (size) {
      const cur = pop();
      if (closed[cur] === run) continue;
      if (cur === goal) {
        const out = [];
        for (let c = cur; c !== -1; c = came[c]) out.push([(c % W) + 0.5, ((c / W) | 0) + 0.5]);
        out.reverse(); out.shift();
        return out;
      }
      closed[cur] = run; work.nodes++;
      const cx = cur % W, cy = (cur / W) | 0;
      for (let k = 0; k < 8; k++) {
        const nx = cx + DX[k], ny = cy + DY[k];
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const ni = ny * W + nx;
        if (!walk[ni] || closed[ni] === run) continue;
        if (k >= 4 && (!walk[cy * W + nx] || !walk[ny * W + cx])) continue;
        const step = (k >= 4 ? 1.414 : 1) * GROUND_COST[terrain[ni]];
        const ng = g[cur] + step;
        if (stamp[ni] !== run || ng < g[ni]) {
          stamp[ni] = run; g[ni] = ng; came[ni] = cur;
          push(ng + hx(nx, ny), ni);
        }
      }
    }
    return null;
  }

  setPath(u, x, y) {
    x = Math.min(this.W - 0.5, Math.max(0.5, x)); y = Math.min(this.H - 0.5, Math.max(0.5, y));   // a spot past the board's edge (a formation slot, a retreat behind an edge keep) is its edge (T-157)
    const p = this.findPath(Math.floor(u.x), Math.floor(u.y), Math.floor(x), Math.floor(y));
    u.path = p ? (p.length ? p : [[x, y]]) : [];   // same tile: still walk to the exact point (edge-hugging units never arrive otherwise)
    u.pathGoal = [x, y];
    u.repathT = 0.9 + Math.min(1.6, Math.max(0, (u.path.length - 12) * 0.04));   // Speed (T18): a long way to go is planned again less often (2.5 s at most)
    return !!p;
  }
  // head toward the footprint of a building/village: goal is the free tile beside it, on the unit's side
  setPathToEntity(u, t) {
    if (!t.size) return this.setPath(u, t.x, t.y);
    // the free tiles around the footprint, nearest to the unit first; some may be sealed pockets, so take the first that can be reached
    const { W, H, walk } = this, cx = Math.floor(t.x), cy = Math.floor(t.y), R = Math.ceil(t.size / 2) + 3, ux = Math.floor(u.x), uy = Math.floor(u.y);
    const cands = [];
    for (let y = cy - R; y <= cy + R; y++) for (let x = cx - R; x <= cx + R; x++) {
      if (x < 0 || y < 0 || x >= W || y >= H || !walk[y * W + x]) continue;
      const edge = Math.max(Math.abs(x + 0.5 - t.x) - t.size / 2, Math.abs(y + 0.5 - t.y) - t.size / 2);
      // a trade animal waits where the buyer can see it: the near (south-east) face of the building, never behind it where the roof would hide it
      const hidden = u.kind === 'camel' && (x + 0.5) + (y + 0.5) < t.x + t.y + t.size - 0.4 ? 3e6 : 0;
      cands.push([x, y, (distTo(x + 0.5, y + 0.5, t) > 1.2 ? 1e8 : 0) + hidden + Math.max(0, Math.ceil(edge - 0.01)) * 1e6 + (x - ux) ** 2 + (y - uy) ** 2]);   // tiles within working reach (1.35) come first
    }
    if (!cands.length) { const n = this.nearestWalkable(cx, cy, R, ux, uy); cands.push(n ? [n[0], n[1], 0] : null); if (!n) { u.path = []; return false; } }
    cands.sort((a, b) => a[2] - b[2]);
    for (let i = 0; i < Math.min(8, cands.length); i++) if (this.setPath(u, cands[i][0] + 0.5, cands[i][1] + 0.5)) {
      if (u.kind === 'camel') u._front = { id: t.id, x: cands[i][0] + 0.5, y: cands[i][1] + 0.5 };
      u.repathT = 0.9 + Math.min(3.1, Math.max(0, (u.path.length - 12) * 0.06));   // a building or village does not move: a long way to it is planned again every 4 s at most
      return true;
    }
    u.path = []; return false;
  }

  follow(u, dt) {
    if (!u.path.length) return false;
    let step = u.speed ?? UNITS[u.kind].speed;
    if (u.task.pace && (u.task.type === 'move' || u.task.type === 'amove')) step = Math.min(step, u.task.pace);   // marching with a slower group (T02)
    if (u.relic != null) step *= RELIC.slow;   // a relic is borne slowly (T96)
    if (u.kind === 'camel' && this._aura?.caravan.length && this.auraNear('caravan', u, PERK.caravanR)) step *= PERK.caravan;
    const tileIdx = Math.floor(u.y) * this.W + Math.floor(u.x);
    step *= (1 / (GROUND_COST[this.terrain[tileIdx]] || 1)) * dt * this.seasonWalk;   // (winter slows the march, T07)
    while (step > 0 && u.path.length) {
      const [px, py] = u.path[0];
      const dx = px - u.x, dy = py - u.y, d = Math.hypot(dx, dy);
      if (d <= step) { u.x = px; u.y = py; u.path.shift(); step -= d; if (d > 0.001) u.face = dx >= 0 ? 1 : -1; }
      else { u.x += (dx / d) * step; u.y += (dy / d) * step; u.face = dx >= 0 ? 1 : -1; step = 0; }
    }
    this.ugMove(u);
    return true;
  }

  // ------------------------------------------------------------------ intents (the network surface)
  applyIntent(it) {
    const r = this._applyIntent(it);
    if (this.tap && it.team === PLAYER) { try { this.tap(it, r); } catch (e) { this.tap = null; } }   // the recorder watches the player's orders; it can never break play
    return r;
  }
  _applyIntent(it) {
    const team = it.team;
    if (this.outcome || !this.alive(team)) return null;
    const mine = () => (it.ids || []).map((id) => this.byId.get(id)).filter((u) => u && u.type === 'unit' && u.team === team && u.hp > 0);
    // an order given to someone sheltering inside brings them out to obey it (they used to take the order and sit inside for ever: playtest 2026-10-14)
    const out = () => { const us = mine(); for (const u of us) if (u.inside && !u.drilling) this.eject(u, this.byId.get(u.inside)); return us; };
    switch (it.type) {
      case 'move': return this.cmdMove(out(), it.x, it.y, !!it.queue);
      case 'amove': return this.cmdAttackMove(out(), it.x, it.y, !!it.queue);
      case 'patrol': return this.cmdPatrol(out(), it.x, it.y, !!it.queue);
      case 'explore': return this.cmdExplore(out());
      case 'charge': return this.cmdCharge(out());
      case 'retreat': return this.cmdRetreat(out());
      case 'stance': return this.setStance(mine(), it.stance);
      case 'formation': return this.formUp(mine(), it.form);
      case 'stop': mine().forEach((u) => { u.route = null; u.parked = true; u.task = { type: 'idle' }; u.path = []; }); return true;
      case 'route': return this.cmdRoute(mine(), this.byId.get(it.targetId), it.want);
      case 'stoproute': return this.stopRoute(mine());
      case 'routeauto': return this.cmdRouteAuto(mine(), it.mode);
      case 'routebest': return this.cmdRouteBest(mine());   // T87
      case 'draft': return this.draft(team, it.villageId, it.n || 1, it.role || 'serf') > 0;
      case 'sell': return this.sellGoods(team, it.marketId, it.good, it.amount) > 0;
      case 'attack':
      case 'pillage': return this.cmdAttack(out(), this.byId.get(it.targetId));
      case 'infiltrate': { const t = this.byId.get(it.villageId ?? it.targetId); return t?.type === 'building' ? this.cmdInfiltrateB(out(), t) : this.cmdInfiltrate(out(), t); }
      case 'disguise': return this.disguise(mine(), it.as);
      case 'gather': return this.cmdGather(out(), this.resources[it.nodeId]);
      case 'build': return this.cmdBuild(out(), this.byId.get(it.buildingId), !!it.queue);
      case 'repair': return this.repairWith(team, this.byId.get(it.buildingId));
      case 'enter': return this.cmdEnter(mine(), this.byId.get(it.targetId));
      case 'leave': return this.leave(team, it.buildingId);
      case 'bell': return this.ringBell(team);
      case 'tutor': return this.tutor(team, it.step, !!it.done);
      case 'feast': return this.feast(team, it.buildingId);
      case 'work': return this.raiseWork(team, it.buildingId, it.work);
      case 'feed': return this.feedVillage(team, it.villageId, it.amount) > 0;
      case 'flare': return this.flare(team, +it.x, +it.y);
      case 'warcry': return this.warCry(team);
      case 'camp': return !!this.makeCamp(team, mine());
      case 'strikecamp': return this.strikeCamp(team, +it.id);
      case 'heir': return this.nameHeir(team, +it.index);
      case 'hire': return this.hire(team, it.buildingId, it.index);
      case 'company': return this.hireCompany(team, it.buildingId, it.company);
      case 'buycompany': return this.buyCompany(team, it.company);
      case 'payoff': return this.payoffCompany(team, it.company);
      case 'research': return this.startResearch(team, it.tech);
      case 'craft': return this.craft(team, it.buildingId, it.item);
      case 'uncraft': return this.uncraft(team, it.buildingId, it.index);
      case 'demolish': return this.demolish(team, it.buildingId);
      case 'captain': return this.appoint(team, it.unitId);
      case 'levy': return this.setLevy(team, it.buildingId, it.villageId);
      case 'settle': return this.settle(team, it.villageId);
      case 'drill': return this.drill(team, it.buildingId, it.unitId, it.kind);
      case 'place': out(); return this.place(team, it.kind, it.tx, it.ty, it.ids, it.nodeId ?? null);
      case 'mine': return this.cmdMine(mine(), this.byId.get(it.buildingId));
      case 'unmine': return this.unassignMine(team, it.buildingId);
      case 'respond': return this.respondOffer(team, it.from, !!it.accept, it.id ?? null);
      case 'train': if (Array.isArray(it.buildingIds)) return this.trainSet(team, it.buildingIds, it.kind, it.n || 1);   // several buildings at once (T49)
        return it.n > 1 ? this.trainMany(team, it.buildingId, it.kind, it.n) : this.train(team, it.buildingId, it.kind);
      case 'repeat': if (Array.isArray(it.buildingIds)) return it.buildingIds.slice(0, TRAIN.set).filter((id) => this.setRepeat(team, id, it.kind ?? null)).length;
        return this.setRepeat(team, it.buildingId, it.kind ?? null);
      case 'cancel': return this.cancelTrain(team, it.buildingId, it.index);
      case 'rally': if (Array.isArray(it.buildingIds)) return it.buildingIds.slice(0, TRAIN.set).filter((id) => this.setRally(team, id, it.x, it.y, it.nodeId)).length;
        return this.setRally(team, it.buildingId, it.x, it.y, it.nodeId);
      case 'load': return this.load(team, it.unitId, it.good, it.amount);
      case 'unload': return this.unloadShelf(team, it.unitId);
      case 'role': return this.assignRole(team, it.ids, it.role);
      case 'relation': return this.proposeRelation(team, it.other, it.state, false, it.coin || 0, it.cede ?? -1);
      case 'gift': return this.giveGift(team, it.other, it.amount || 50);
      case 'demand': return this.askOf(team, it.other, 'demand', { amount: it.amount || 60 });
      case 'askwar': return this.askOf(team, it.other, 'askwar', { target: it.target });
      case 'askaid': return this.askOf(team, it.other, 'askaid', { amount: it.amount || 80 });
      case 'marry': return this.marry(team, it.other, Number.isInteger(it.heir) ? it.heir : -1);   // T69: an heir given in marriage
      case 'coalition': return this.callCoalition(team, it.other);   // T68: call the houses that fear it to war on it together
      case 'context': return this.contextCommand(team, it.ids, it.x, it.y, !!it.queue, it.want);
      default: return null;
    }
  }

  // Right-click: decide what the point means for these units (as the owning player sees it)
  contextCommand(team, ids, x, y, queue = false, want = null) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return false;   // an order needs a spot on the map
    const all = (ids || []).map((id) => this.byId.get(id)).filter((u) => u && u.type === 'unit' && u.team === team && u.hp > 0);
    if (!all.length) return false;
    // camels trade: right-click a market or village; anywhere else they just walk
    const camels = all.filter((u) => u.kind === 'camel'); let units = all.filter((u) => u.kind !== 'camel');
    if (camels.length) {
      const tgt = this.tradeTargetAt(team, x, y);
      if (tgt) this.cmdRoute(camels, tgt, want); else { camels.forEach((c) => { c.route = null; }); this.cmdMove(camels, x, y); }
      if (!units.length) return true;
    }
    const eu = this.unitAt(x, y, 0.75);
    if (eu && eu.team !== team && this.canSee(team, eu.x, eu.y)) { const fs = units.filter((u) => u.kind !== 'spy'); return fs.length ? this.cmdAttack(fs, eu) : false; }   // (spies do not brawl)
    const v = this.villageAt(x, y);
    if (v && v.owner === team) {
      const carriers = units.filter((u) => u.kind === 'serf' && u.carry && ['food', 'wood', 'gold'].includes(u.carry.kind));
      carriers.forEach((u) => { u.task = { type: 'return', resume: null }; this.setPathToEntity(u, v); });
      const watchers = units.filter((u) => u.kind === 'spy'); if (watchers.length) this.cmdInfiltrate(watchers, v);   // a spy sent to a village of ours keeps watch there
      const rest = units.filter((u) => !carriers.includes(u) && u.kind !== 'spy');
      return rest.length ? this.cmdEnter(rest, v) : true;
    }
    if (v && v.owner !== team && this.wasSeen(team, v.x, v.y)) {
      const spies = units.filter((u) => u.kind === 'spy'), rest = units.filter((u) => u.kind !== 'spy' && u.kind !== 'serf' && u.kind !== 'scholar');
      if (spies.length) this.cmdInfiltrate(spies, v);
      if (rest.length) this.cmdAttack(rest, v);
      const others = units.filter((u) => u.kind === 'serf' || u.kind === 'scholar');
      if (others.length) this.cmdMove(others, x, y, queue);
      return true;
    }
    const b = this.buildingAt(x, y);
    if (b && b.team !== team && this.wasSeen(team, b.x, b.y)) {
      const spies = units.filter((u) => u.kind === 'spy'), rest = units.filter((u) => u.kind !== 'spy');
      if (spies.length) this.cmdInfiltrateB(spies, b);   // a spy goes in, in their colours (he never attacks)
      return rest.length ? this.cmdAttack(rest, b) : !!spies.length;
    }
    if (b && b.team === team && b.built < 1) {
      const serfs = units.filter((u) => BUILDERS[u.kind]);
      if (serfs.length) { this.cmdBuild(serfs, b, queue); const rest = units.filter((u) => !BUILDERS[u.kind]); if (rest.length) this.cmdMove(rest, x, y, queue); return true; }
    }
    if (b && b.team === team && b.kind === 'mine') {
      const serfs = units.filter((u) => u.kind === 'serf');
      if (serfs.length) this.cmdMine(serfs, b);
      const rest = units.filter((u) => u.kind !== 'serf');
      if (rest.length) this.cmdMove(rest, x, y, queue);
      return true;
    }
    if (b && b.team === team && b.built >= 1 && b.hp < b.maxHp && units.some((u) => BUILDERS[u.kind] && !(u.carry && u.carry.amount > 0.5))) {   // serfs to a damaged building of ours mend it
      const menders = units.filter((u) => BUILDERS[u.kind] && !(u.carry && u.carry.amount > 0.5)); this.cmdRepair(menders, b);
      const rest = units.filter((u) => !menders.includes(u)); if (!rest.length) return true; units = rest;
    }
    if (b && b.team === team && b.built >= 1 && units.some((u) => u.kind === 'spy')) {   // a spy sent into one of our buildings keeps watch there
      this.cmdInfiltrateB(units.filter((u) => u.kind === 'spy'), b);
      const rest = units.filter((u) => u.kind !== 'spy'); if (!rest.length) return true; units = rest;
    }
    if (b && b.team === team && b.built >= 1) {
      const carriers = units.filter((u) => u.kind === 'serf' && u.carry && DROP_OFF[b.kind]?.includes(u.carry.kind));
      if (carriers.length) carriers.forEach((u) => { u.task = { type: 'return', resume: null }; this.setPathToEntity(u, b); });
      const rest = units.filter((u) => !carriers.includes(u));
      if (rest.length && GARRISON[b.kind]) this.cmdEnter(rest, b);
      else if (rest.length) this.cmdMove(rest, x, y, queue);
      return true;
    }
    const node = this.nodeAt(x, y);
    if (node && this.wasSeen(team, node.x, node.y)) {
      const serfs = units.filter((u) => u.kind === 'serf');
      if (serfs.length) this.cmdGather(serfs, node);
      const rest = units.filter((u) => u.kind !== 'serf');
      if (rest.length) this.cmdMove(rest, x, y, queue);
      return true;
    }
    return this.cmdMove(units, x, y, queue);
  }

  // ---- garrisons: right-click a friendly keep, tower, barracks or village to go inside --------------------
  garrisonCap(t) { return t.type === 'village' ? VILLAGE_GARRISON : (GARRISON[t.kind] || 0); }
  cmdEnter(units, t) {
    if (!t || t.hp <= 0 && t.type !== 'village') return false;
    const owner = t.type === 'village' ? t.owner : t.team;
    if (!units.length || units[0].team !== owner || (t.type === 'building' && t.built < 1) || !this.garrisonCap(t)) return false;
    units = this.freeOf(units);
    let sent = 0;
    for (const u of units) {
      if (u.hp <= 0 || u.inside || (SIEGE.has(u.kind) && t.kind !== 'keep')) continue;   // (engines go only into a keep's sheds)
      u.buildQ = [];
      u.task = { type: 'enter', targetId: t.id };
      this.setPathToEntity(u, t);
      sent++;
    }
    return sent > 0;
  }
  doEnter(u, dt) {
    const t = this.byId.get(u.task.targetId);
    if (!t || (t.type === 'building' && t.hp <= 0)) { u.task = { type: 'idle' }; return; }
    if (distTo(u.x, u.y, t) > 1.35) {
      if (!u.path.length || u.repathT <= 0) this.setPathToEntity(u, t);
      this.follow(u, dt);
      return;
    }
    if (SIEGE.has(u.kind)) {   // into the keep's sheds, apart from the garrison
      if (t.kind !== 'keep' || (t.engines ||= []).length >= SIEGE_STORE) { u.task = { type: 'idle' }; u.path = []; if (u.team === PLAYER) this.log(PLAYER, `The keep's sheds hold ${SIEGE_STORE} engines and are full.`, 'warn'); return; }
      u.path = []; u.inside = t.id; u.task = { type: 'idle' }; t.engines.push(u.id); return;
    }
    if (t.garrison.length >= this.garrisonCap(t)) { u.task = { type: 'idle' }; u.path = []; if (u.team === PLAYER) this.log(PLAYER, `${t.type === 'village' ? t.name : BUILDINGS[t.kind].label} is full.`, 'warn'); return; }
    u.path = []; u.carry = null;
    u.inside = t.id; u.task = { type: 'idle' };
    t.garrison.push(u.id);
  }
  // inside a building: rest and heal, drills run in the keep's update
  tickInside(u, dt) {
    const t = this.byId.get(u.inside);
    if (!t || (t.type === 'building' && t.hp <= 0) || (t.type === 'village' && t.owner !== u.team)) { this.eject(u, t); return; }
    u.x = t.x; u.y = t.y; this.ugMove(u);
    if (u.hp < u.maxHp) u.hp = Math.min(u.maxHp, u.hp + 2 * dt);
  }
  eject(u, t) {
    u.inside = null; u.task = { type: 'idle' }; u.path = [];
    if (t) { t.garrison = t.garrison.filter((id) => id !== u.id); if (t.engines) t.engines = t.engines.filter((id) => id !== u.id); }
    const ref = t || u;
    if (t && t.tx != null) {   // the ring of open tiles round the footprint, front (south and east) first, and the least crowded of them
      const ring = [];
      for (let y = t.ty - 1; y <= t.ty + t.size; y++) for (let x = t.tx - 1; x <= t.tx + t.size; x++) {
        if (x >= t.tx && x < t.tx + t.size && y >= t.ty && y < t.ty + t.size) continue;
        if (x < 0 || y < 0 || x >= this.W || y >= this.H || this.walk[y * this.W + x] !== 1) continue;
        let crowd = 0; for (const o of this.unitsNear(x + 0.5, y + 0.5, 1)) if (o !== u && o.hp > 0 && !o.inside && Math.abs(o.x - x - 0.5) < 1 && Math.abs(o.y - y - 0.5) < 1) crowd++;
        ring.push({ x, y, score: crowd * 3 - (x >= t.tx + t.size || y >= t.ty + t.size ? 1 : 0) + this.roll() * 0.5 });
      }
      ring.sort((a, b) => a.score - b.score);
      if (ring.length) { u.x = ring[0].x + 0.5 + (this.roll() - 0.5) * 0.5; u.y = ring[0].y + 0.5 + (this.roll() - 0.5) * 0.5; this.ugMove(u); return; }
    }
    const n = this.nearestWalkable(Math.floor(ref.x), Math.floor((ref.ty ?? ref.y) + (ref.size || 0) + 0.5), 8);
    if (n) { u.x = n[0] + 0.5 + (this.roll() - 0.5) * 0.5; u.y = n[1] + 0.5 + (this.roll() - 0.5) * 0.5; this.ugMove(u); }
  }
  leave(team, id) {
    const t = this.byId.get(id);
    if (!t || (t.type === 'building' ? t.team : t.owner) !== team) return false;
    const ids = [...t.garrison, ...(t.engines || [])];   // everyone, and the engines out of the sheds
    for (const uid of ids) { const u = this.byId.get(uid); if (u && !u.drilling) { this.eject(u, t); if (t.rally && t.type === 'building') this.cmdMove([u], t.rally.x, t.rally.y); } }
    return ids.length > 0;
  }
  ejectAll(t) { for (const uid of [...t.garrison, ...(t.engines || [])]) { const u = this.byId.get(uid); if (u) this.eject(u, t); } t.garrison = []; t.engines = []; }

  // ---- the town bell (T38): the first ring shelters the house's workers, the second sends them back to what they were doing -------------
  shelters(team) {
    return [...this.teamB(team).filter((b) => b.team === team && b.built >= 1 && b.hp > 0 && GARRISON[b.kind]), ...this.villages.filter((v) => v.owner === team)];
  }
  ringBell(team) {
    const p = this.players[team]; if (!p || !this.alive(team)) return false;
    if (p.bell != null) return this.allClear(team);
    const room = new Map(this.shelters(team).map((t) => [t, this.garrisonCap(t) - t.garrison.length]));
    const folk = this.units.filter((u) => u.team === team && u.hp > 0 && !u.inside && BELL.kinds.includes(u.kind) && u.task.type !== 'enter');
    let sent = 0;
    for (const u of folk) {
      let best = null, bd = BELL.r;
      for (const [t, n] of room) { if (n <= 0) continue; const d = distTo(u.x, u.y, t); if (d < bd) { bd = d; best = t; } }
      if (!best) continue;
      const k = u.task, job = { type: k.type, nodeId: k.nodeId, targetId: k.targetId, resume: k.resume, buildQ: [...(u.buildQ || [])], afterBuild: u.afterBuild || null };
      if (!this.cmdEnter([u], best)) continue;
      u.bellJob = { ...job, post: best.id }; room.set(best, room.get(best) - 1); sent++;
    }
    if (!sent) { if (team === PLAYER) this.deny(team, `No serfs within ${BELL.r} tiles of a keep, tower, barracks or village with room.`); return false; }
    p.bell = this.time;
    this.log(team === PLAYER ? PLAYER : -1, team === PLAYER ? `The town bell rings: ${sent} of your folk run for shelter. Ring it again to send them back to work.` : `${p.name} rings the town bell.`, team === PLAYER ? 'warn' : 'info');
    if (team === PLAYER) this.sfx('alarm', this.seatOf(team)?.x, this.seatOf(team)?.y);
    return true;
  }
  // the all-clear: everyone the bell sent in comes out and takes up the work they left (anyone given other orders since keeps them)
  allClear(team) {
    const p = this.players[team]; if (!p || p.bell == null) return false;
    p.bell = null; p.bellQuiet = null;
    let back = 0;
    for (const u of this.units) {
      const j = u.bellJob; if (!j || u.team !== team) continue;
      u.bellJob = null;
      const post = this.byId.get(j.post);
      if (u.hp <= 0 || !BELL.kinds.includes(u.kind)) continue;
      if (u.inside === j.post) this.eject(u, post);
      else if (u.task.type === 'enter' && u.task.targetId === j.post) { u.task = { type: 'idle' }; u.path = []; }
      else if ((!post || post.type === 'building' && post.hp <= 0 || post.type === 'village' && post.owner !== team) && u.task.type === 'idle' && !u.inside) { /* the shelter fell and turned them out: they go back too */ }
      else continue;   // (left or re-ordered while the bell rang: their new orders stand)
      back++;
      const t = j.targetId != null ? this.byId.get(j.targetId) : null, node = this.resources[j.type === 'gather' ? j.nodeId : j.resume];
      if ((j.type === 'build' || j.type === 'repair') && t && t.hp > 0 && t.team === team) { this.cmdBuild([u], t); u.buildQ = j.buildQ.filter((id) => this.byId.get(id)?.hp > 0); if (j.afterBuild) u.afterBuild = j.afterBuild; }
      else if ((j.type === 'gather' || j.type === 'return') && node && node.amount > 0) { if (u.kind === 'serf') this.cmdGather([u], node); }
    }
    this.log(team === PLAYER ? PLAYER : -1, team === PLAYER ? `All clear: ${back} of your folk go back to work.` : `${p.name} sounds the all-clear.`, 'info');
    return true;
  }

  // ---- feasts (T33): surplus grain spent at a keep lifts the villages around it ------------------------------------------------------
  feastHeld(team, b) { return this.villages.filter((v) => v.owner === team && Math.hypot(v.x - b.x, v.y - b.y) <= FEAST.r); }
  feastCost(team, b) { return Math.round((FEAST.food + FEAST.perVillage * this.feastHeld(team, b).length) * (b?.works?.hall ? WORKS.hall.feast : 1)); }   // (a Great Hall halves it, T12)
  feastReady(team) { const p = this.players[team]; return Math.max(0, (p?.feastT ?? -1e9) + FEAST.cool - this.time); }   // seconds until the house may feast again
  // why a feast cannot be held at this keep now (null when it can)
  feastWhy(team, b) {
    const p = this.players[team];
    if (!p || !b || b.type !== 'building' || b.kind !== 'keep' || b.team !== team || b.hp <= 0 || b.built < 1) return 'A feast is held at a finished keep of yours.';
    const wait = this.feastReady(team); if (wait > 0) return `The hall is still sweeping up after the last feast: ${Math.ceil(wait)} s.`;
    if (!this.feastHeld(team, b).length) return `No village of yours within ${FEAST.r} tiles of this keep to feast.`;
    const cost = this.feastCost(team, b); if (p.food < cost) return `A feast here needs ${cost} grain (you have ${Math.floor(p.food)}).`;
    return null;
  }
  feast(team, buildingId) {
    const b = this.byId.get(buildingId), why = this.feastWhy(team, b);
    if (why) { if (team === PLAYER) this.deny(team, why); return false; }
    const p = this.players[team], cost = this.feastCost(team, b), held = this.feastHeld(team, b);
    p.food -= cost; p.feastT = this.time; p.feasts = (p.feasts || 0) + 1;
    for (const v of held) {
      v.loyalty = Math.min(100, v.loyalty + FEAST.loyalty);
      if (FEAST.secs >= (v.joyT || 0)) { v.joyT = FEAST.secs; v.joyBy = 'feast'; }   // (what lifts it, for the village card, T-134)
      v.stores.food = Math.min(Math.max(v.stores.food || 0, 150), (v.stores.food || 0) + FEAST.stock); v.hunger = 0;
      if (v.need?.kind === 'feast' || v.need?.kind === 'grain') this.needMet(v);   // a village that asked for a feast, or for grain, has it (T56)
    }
    let warmed = 0;
    for (const v of this.villages) {   // free folk nearby come for the bread too, unless they already lean on another lord
      if (v.owner >= 0 || (v.lean >= 0 && v.lean !== team) || Math.hypot(v.x - b.x, v.y - b.y) > FEAST.r) continue;
      v.lean = team; v.loyalty = Math.min(100, v.loyalty + FEAST.sway); warmed++;
    }
    const town = held.length === 1 ? held[0].name : `${held.length} villages`;
    this.log(team === PLAYER ? PLAYER : -1, team === PLAYER ? `A feast at your keep: ${town} eat${held.length === 1 ? 's' : ''} and rejoice${held.length === 1 ? 's' : ''} for ${FEAST.secs} s (${cost} grain${warmed ? `; ${warmed} free village${warmed === 1 ? '' : 's'} warm${warmed === 1 ? 's' : ''} to you` : ''}).` : `${p.name} holds a feast for ${town}.`, team === PLAYER ? 'good' : 'info');
    if (team === PLAYER) this.sfx('fanfare', b.x, b.y);
    return true;
  }


  // ---- crown works (T12): great works raised at a keep for the surplus a house piles up --------------------------------------------
  // b.works = { hall: 1, ... } on the keep that holds them; p.raising = { k, id, left } while one is going up (one at a time a house).
  worksOf(team) { const out = {}; for (const b of this.kindB(team, 'keep')) if (b.team === team && b.hp > 0 && b.works) for (const k in b.works) out[k] = b; return out; }
  hasWork(team, k) { return !!this.worksOf(team)[k]; }
  workWhy(team, b, k) {
    const p = this.players[team], w = WORKS[k];
    if (!w || !WORKS.order.includes(k)) return 'No such work.';
    if (!p || !b || b.type !== 'building' || b.kind !== 'keep' || b.team !== team || b.hp <= 0 || b.built < 1) return 'A great work is raised at a finished keep of yours.';
    if (this.hasWork(team, k)) return `Your house already has a ${w.label}.`;
    if (p.raising) return `Your masons are busy on the ${WORKS[p.raising.k].label}: ${Math.ceil(p.raising.left)} s to go.`;
    if (!this.canAfford(team, w.cost)) return this.shortfall(team, w.cost, ` for the ${w.label}`);
    return null;
  }
  raiseWork(team, buildingId, k) {
    const b = this.byId.get(buildingId), why = this.workWhy(team, b, k);
    if (why) { if (team === PLAYER) this.diploNote = why; return false; }
    const p = this.players[team], w = WORKS[k];
    this.pay(team, w.cost); p.raising = { k, id: b.id, left: w.secs };
    if (team === PLAYER) this.log(PLAYER, `Masons begin the ${w.label} at your keep: ${w.secs} s.`, 'info');
    return true;
  }
  // a work under way is lost (the price with it) when its keep falls or changes hands
  updateWorks(dt) {
    for (const p of this.players) {
      const r = p.raising; if (!r) continue;
      const b = this.byId.get(r.id), w = WORKS[r.k];
      if (!b || b.hp <= 0 || b.team !== p.team || !p.alive) { p.raising = null; if (p.team === PLAYER) this.log(PLAYER, `The ${w.label} is abandoned: its keep is lost.`, 'bad'); continue; }
      r.left -= dt; if (r.left > 0) continue;
      p.raising = null; (b.works ||= {})[r.k] = 1; p.worksRaised = (p.worksRaised || 0) + 1;
      if (r.k === 'wall') { const f = b.hp / b.maxHp; b.maxHp = Math.round(b.maxHp * w.hp); b.hp = b.maxHp * f; }
      if (p.team === PLAYER) { this.log(PLAYER, `The ${w.label} stands at your keep: ${this.workDoes(r.k)}.`, 'good', b); this.sfx('fanfare', b.x, b.y); }
      else if (this.known[PLAYER]?.[p.team]) this.log(-1, `${p.name} has raised a ${w.label}.`, 'info');
    }
  }
  workDoes(k) {
    const w = WORKS[k];
    return k === 'hall' ? `the keep sways villages ${w.pull}x as hard and its feasts cost ${Math.round(w.feast * 100)}% of the grain`
      : k === 'temple' ? 'every house that knows yours thinks a little better of it, all the time'
      : `the keep has ${w.hp}x the health and shoots ${w.arrows} more arrows a volley`;
  }

  // ---- villages that ask (T56) ------------------------------------------------------------------------------------------------------
  // A held village may carry one request, v.need = { kind: 'grain'|'guard'|'feast', team, t, until }. Made from the village's state (no roll),
  // met by the player's existing actions (Send grain, a soldier billeted or on watch, a feast), +NEED.gain loyalty when met, -NEED.loss when it lapses.
  needsOf(team) { return this.villages.filter((v) => v.need && v.owner === team && v.need.team === team); }
  needWords(v) {
    const n = v.need; if (!n) return '';
    return n.kind === 'grain' ? `${v.name} asks for grain: its store is nearly bare.` : n.kind === 'guard' ? `${v.name} asks for a guard: foe soldiers were seen near it.` : `${v.name} asks for a feast to mark the victory nearby.`;
  }
  needHow(v) {
    const k = v.need?.kind;
    return k === 'grain' ? 'Send grain to it, or hold a feast at a keep near it.' : k === 'guard' ? 'Billet a soldier in it (right-click it) or leave one standing beside it.' : k === 'feast' ? `Hold a feast at a keep of yours within ${FEAST.r} tiles of it.` : '';
  }
  // may this village ask now? (held, nothing open, its last request closed NEED.gap ago, its house under NEED.max open)
  canAsk(v, open) { return v.owner >= 0 && !v.need && this.time - (v.needEnd ?? -1e9) >= NEED.gap && (open.get(v.owner) || 0) < NEED.max && this.alive(v.owner); }
  askNeed(v, kind, open) {
    const secs = NEED[kind].secs;
    v.need = { kind, team: v.owner, t: this.time, until: this.time + secs };
    open?.set(v.owner, (open.get(v.owner) || 0) + 1);
    if (v.owner === PLAYER) { this.log(PLAYER, `${this.needWords(v)} ${this.needHow(v)} (${secs} s)`, 'warn'); this.sfx('letter', v.x, v.y); }
  }
  needMet(v) {
    const n = v.need; if (!n) return;
    v.need = null; v.needEnd = this.time; v.needsMet = (v.needsMet || 0) + 1;
    if (v.owner !== n.team) return;
    v.loyalty = Math.min(100, v.loyalty + NEED.gain);
    const p = this.players[n.team]; p.needsMet = (p.needsMet || 0) + 1;
    if (n.team === PLAYER) this.log(PLAYER, `${v.name} has what it asked for (${n.kind === 'grain' ? 'grain' : n.kind === 'guard' ? 'a guard' : 'a feast'}): its folk think the better of you (+${NEED.gain} loyalty).`, 'good');
  }
  needLapsed(v) {
    const n = v.need; v.need = null; v.needEnd = this.time;
    if (!n || v.owner !== n.team) return;
    v.loyalty = Math.max(0, v.loyalty - NEED.loss);
    const p = this.players[n.team]; p.needsLapsed = (p.needsLapsed || 0) + 1;
    if (n.team === PLAYER) this.log(PLAYER, `${v.name} asked for ${n.kind === 'grain' ? 'grain' : n.kind === 'guard' ? 'a guard' : 'a feast'} and nothing came (-${NEED.loss} loyalty).`, 'warn');
  }
  guardNear(v) { return this.garrisonWeight(v) + this.watchersOf(v); }
  foeSoldiersNear(v, r) {
    for (const u of this.unitsNear(v.x, v.y, r)) if (u.hp > 0 && !u.inside && SOLDIER.has(u.kind) && u.team !== v.owner && u.team >= 0 && this.rel[v.owner]?.[u.team] === 'war' && Math.hypot(u.x - v.x, u.y - v.y) <= r) return true;
    return false;
  }
  // the house's finished keep nearest this village within FEAST.r (where a feast for it is held), or null
  feastKeepFor(team, v) {
    let best = null, bd = FEAST.r + 1e-9;
    for (const b of this.buildings) { if (b.team !== team || b.kind !== 'keep' || b.built < 1 || b.hp <= 0) continue; const d = Math.hypot(b.x - v.x, b.y - v.y); if (d < bd || (d === bd && b.id < best.id)) { bd = d; best = b; } }
    return best;
  }
  hasKeepNear(team, v) { return !!this.feastKeepFor(team, v); }
  // once a second: every village is looked at once in NEED.look seconds (by id), requests met, lapsed or made
  // ------------------------------------------------------------------ seasons (T07)
  seasonOn() { return !this.tutorial || this.tutorial.done; }
  seasonKey(t = this.seasonT) { return SEASON.order[Math.floor(t / SEASON.len) % SEASON.order.length]; }
  seasonLeft() { return SEASON.len - (this.seasonT % SEASON.len); }
  seasonYear(t = this.seasonT) { return 1 + Math.floor(t / (SEASON.len * SEASON.order.length)); }
  climate() { return SEASON.climate[this.biome] || SEASON.climate.temperate; }
  // what this season does to `k` (farm, forage, walk): 1 while the year waits (the tutorial); the climate sets winter's farms and walking
  seasonMul(k) {
    if (!this.seasonOn()) return 1;
    const key = this.seasonKey();
    if (key === 'winter' && this.climate()[k] != null) return this.climate()[k];
    return SEASON[key][k] ?? 1;
  }
  villageEat() { return this.seasonOn() && this.seasonKey() === 'winter' ? SEASON.winter.village : 1; }
  // people of a house who eat from its stockpile in winter: everyone but camels and engines
  mouthsOf(team) { let n = 0; for (const u of this.units) if (u.team === team && u.hp > 0 && u.kind !== 'camel' && !SIEGE.has(u.kind)) n++; return n; }
  winterRate(team) { return this.mouthsOf(team) * SEASON.winter.eat * this.climate().eat; }   // grain a second, in winter
  // grain the coming (or present) winter will eat at today's head count; 0 when winter is not near (more than one season off)
  winterNeed(team) {
    if (!this.seasonOn()) return 0;
    const key = this.seasonKey(), rate = this.winterRate(team);
    if (key === 'winter') return rate * this.seasonLeft();
    if (key === 'autumn') return rate * SEASON.len;
    return 0;
  }
  // rivals keep this much grain back from feasts, works and sends before and through the winter
  grainReserve(team) {
    if (!this.seasonOn()) return 0;
    const key = this.seasonKey(), rate = this.winterRate(team) * SEASON.aiStore;
    if (key === 'winter') return rate * this.seasonLeft();
    if (key === 'autumn' || (key === 'summer' && this.seasonLeft() <= SEASON.aiLead)) return rate * SEASON.len;
    return 0;
  }
  // ---- T81: spring floods. From year SEASON.flood.from the first climate().flood seconds of spring close every ford (read from the
  // saved clock, so a load or a reset needs nothing kept); recomputeWalk makes them water while it lasts.
  hasFords() { if (this._fords == null) { let n = 0; for (let i = 0; i < this.terrain.length; i++) if (this.terrain[i] === T_FORD) n++; this._fords = n; } return this._fords > 0; }
  floodLen() { return this.climate().flood ?? 60; }
  floodOn(t = this.seasonT) { return this.seasonOn() && this.seasonKey(t) === 'spring' && this.seasonYear(t) >= SEASON.flood.from && (t % SEASON.len) < this.floodLen(); }
  floodLeft() { return this.floodOn() ? this.floodLen() - (this.seasonT % SEASON.len) : 0; }
  // seconds until the next flood closes the fords (0 while it lasts); the warning and the AI read it
  floodIn() {
    if (!this.seasonOn()) return Infinity;
    if (this.floodOn()) return 0;
    const year = SEASON.len * SEASON.order.length, next = Math.max(Math.ceil(this.seasonT / year), SEASON.flood.from - 1) * year;
    return next - this.seasonT;
  }
  // the fords close or open: the walk grid is laid again; whoever stood on a ford wades to the nearest bank (towards where he was going)
  // and whoever meant to cross halts at the bank, his path cut before the first ford tile
  floodTurn() {
    this.recomputeWalk();
    const { W, terrain } = this, F = SEASON.flood;
    if (!this.fordShut) { if (this.hasFords()) this.log(PLAYER, 'The spring waters fall: the fords can be crossed again.', 'good'); return; }
    let halted = 0;
    for (const u of this.units) {
      if (u.hp <= 0 || u.inside) continue;
      const tx = Math.floor(u.x), ty = Math.floor(u.y);
      if (terrain[ty * W + tx] === T_FORD) {
        const g = u.pathGoal, n = this.nearestWalkable(tx, ty, F.reach, g ? Math.floor(g[0]) : null, g ? Math.floor(g[1]) : null);
        if (n) { u.x = n[0] + 0.5; u.y = n[1] + 0.5; this.ugMove(u); }
        u.path = []; u.repathT = 0; if (u.team === PLAYER) halted++;
        continue;
      }
      const i = u.path.findIndex(([x, y]) => terrain[Math.floor(y) * W + Math.floor(x)] === T_FORD);
      if (i >= 0) { u.path = u.path.slice(0, i); if (u.team === PLAYER) halted++; }
    }
    if (this.hasFords()) this.log(PLAYER, `Spring floods: the river is over the fords for ${Math.round(this.floodLen())} s. Nobody crosses until the waters fall${halted ? `; ${halted} of yours halt at the bank` : ''}.`, 'warn');
  }
  updateSeason(dt) {
    if (!this.seasonOn()) { this.seasonWalk = 1; if (this.fordShut) this.floodTurn(); return; }
    const was = this.seasonKey();
    this.seasonT += dt;
    const key = this.seasonKey();
    this.seasonWalk = this.seasonMul('walk');
    if (this.floodOn() !== !!this.fordShut) this.floodTurn();
    if (key === 'winter' && this.hasFords() && this.floodIn() <= SEASON.flood.warn && this.seasonWarned !== Math.floor(this.seasonT / SEASON.len)) {
      this.seasonWarned = Math.floor(this.seasonT / SEASON.len);   // (the autumn warning is keyed by autumn's index, this by winter's)
      this.log(PLAYER, `The thaw comes: in ${Math.ceil(this.floodIn())} s the spring floods close the fords for ${Math.round(this.floodLen())} s. A host that means to cross should cross now.`, 'info');
    }
    if (key !== was) {
      const s = SEASON[key];
      this.log(PLAYER, key === 'winter' ? `Winter comes: ${this.climate().note}. Farms lie still and your people eat about ${this.winterRate(PLAYER).toFixed(1)} grain a second from the stockpile.${this.climate().chill > 0 ? ` Soldiers more than ${SEASON.field.r} tiles from your buildings and villages wear down in the cold.` : ''}` : `${s.label} (year ${this.seasonYear()}). ${s.info}`, key === 'winter' ? 'warn' : 'info');
      if (key !== 'winter') { for (const p of this.players) p.hungry = false; for (const u of this.units) if (u.cold) u.cold = false; }
    }
    if (key === 'autumn' && this.seasonLeft() <= SEASON.warn && this.seasonWarned !== Math.floor(this.seasonT / SEASON.len)) {
      this.seasonWarned = Math.floor(this.seasonT / SEASON.len);
      const p = this.players[PLAYER], need = Math.round(this.winterRate(PLAYER) * SEASON.len);
      if (p?.alive) this.log(PLAYER, `Winter in ${Math.ceil(this.seasonLeft())} s: it will eat about ${need} grain${p.food >= need ? '; your stores will hold' : `, and you hold ${Math.floor(p.food)}. Gather or send for grain`}.`, p.food >= need ? 'info' : 'warn');
    }
    if (key !== 'winter') return;
    const mouths = new Map();
    for (const u of this.units) if (u.hp > 0 && u.kind !== 'camel' && !SIEGE.has(u.kind)) mouths.set(u.team, (mouths.get(u.team) || 0) + 1);
    const per = SEASON.winter.eat * this.climate().eat * dt;
    for (const p of this.players) {
      if (!p.alive) continue;
      const eat = (mouths.get(p.team) || 0) * per;
      const got = Math.min(Math.max(0, p.food), eat);
      p.food -= got; p.eaten = (p.eaten || 0) + got;
      const hungry = eat > 0 && p.food < 1;
      if (hungry && !p.hungry && p.team === PLAYER) this.log(PLAYER, 'The stockpile is bare and your people go hungry: serfs gather slower and your villages grumble until spring or fresh grain.', 'bad');
      p.hungry = hungry;
    }
    if (Math.floor(this.seasonT) !== Math.floor(this.seasonT - dt)) this.winterField();   // once a second, from the saved clock (T81)
  }
  // T81: winter wears down a host far from home (SEASON.field): u.cold marks who feels it, for the card; a load recomputes it within a second
  homeOf(team) { return [...this.villagesOf(team), ...this.teamB(team).filter((b) => b.team === team && b.hp > 0 && b.built >= 1)]; }
  winterField() {
    const F = SEASON.field, chill = this.climate().chill ?? 1, homes = new Map();
    for (const u of this.units) {
      if (u.hp <= 0 || u.inside || u.merc || u.team < 0 || chill <= 0 || !this.ranked(u)) { if (u.cold) u.cold = false; continue; }
      let h = homes.get(u.team); if (!h) homes.set(u.team, h = this.homeOf(u.team));
      u.cold = !h.some((x) => Math.hypot(x.x - u.x, x.y - u.y) <= F.r + (x.size || 0) / 2) && !this.campOf(u);   // (a finished camp of his house is shelter too: T83)
      if (u.cold && u.hp > u.maxHp * F.floor) u.hp = Math.max(u.maxHp * F.floor, u.hp - u.maxHp * F.hurt * chill);
    }
  }

  // ---- T83: field camps (CAMP). A record in this.camps, not a building: no footprint, no pop, no influence, no serf.
  campFighter(u, team) { return u.hp > 0 && u.team === team && !u.inside && this.ranked(u); }
  // the finished camp of his house that shelters a man where he stands (null: none)
  campOf(u) { if (u.team < 0 || u.inside) return null; for (const c of this.camps) if (c.team === u.team && c.built >= 1 && Math.hypot(c.x - u.x, c.y - u.y) <= CAMP.r) return c; return null; }
  campsOf(team) { return this.camps.filter((c) => c.team === team); }
  // why these men cannot make camp here (null: they can), and where it would stand
  campSpot(units) {
    const band = units.filter((u) => this.ranked(u) && u.hp > 0 && !u.inside);
    if (!band.length) return null;
    const cx = band.reduce((n, u) => n + u.x, 0) / band.length, cy = band.reduce((n, u) => n + u.y, 0) / band.length;
    const lead = band.reduce((a, u) => (Math.hypot(u.x - cx, u.y - cy) < Math.hypot(a.x - cx, a.y - cy) ? u : a));   // the man nearest the band's middle: the camp rises at his feet, on ground he stands on
    return { band, x: lead.x, y: lead.y };
  }
  campWhy(team, units) {
    const sp = this.campSpot(units);
    if (!sp) return 'Only soldiers, scouts and the king make camp.';
    const near = sp.band.filter((u) => Math.hypot(u.x - sp.x, u.y - sp.y) <= CAMP.r);
    if (near.length < CAMP.min) return `A camp needs ${CAMP.min} fighters standing together (within ${CAMP.r} tiles); ${near.length === 1 ? 'one stands' : `${near.length} stand`} there.`;
    if (near.some((u) => u.engagedT != null && this.time - u.engagedT < CAMP.quiet)) return 'Not in the middle of a fight.';
    const mine = this.campsOf(team);
    if (mine.length >= CAMP.max) return `A house keeps at most ${CAMP.max} camps: strike one first (march its men away).`;
    if (mine.some((c) => Math.hypot(c.x - sp.x, c.y - sp.y) < CAMP.gap)) return `Another of your camps stands within ${CAMP.gap} tiles.`;
    if (this.homeOf(team).some((x) => Math.hypot(x.x - sp.x, x.y - sp.y) <= CAMP.home + (x.size || 0) / 2)) return `Too near your own buildings and villages (within ${CAMP.home} tiles): a camp is for the field.`;
    if (!this.canAfford(team, CAMP.cost)) return this.shortfall(team, CAMP.cost);
    return null;
  }
  makeCamp(team, units) {
    const why = this.campWhy(team, units);
    if (why) { if (team === PLAYER) this.log(team, why, 'warn'); return null; }
    const sp = this.campSpot(units);
    this.pay(team, CAMP.cost);
    const c = { id: this.nextCamp++, team, x: +sp.x.toFixed(2), y: +sp.y.toFixed(2), t0: this.time, built: 0, emptyT: 0 };
    this.camps.push(c);
    if (team === PLAYER) this.log(team, `Your men make camp: the tents rise in ${CAMP.raise} s while one of them stays. A camp shelters your soldiers within ${CAMP.r} tiles from the cold and mends the idle.`, 'good');
    return c;
  }
  // T83 slice 2: the nearest building or village of a house at war with this one within CAMP.siege tiles (null: none), what a siege camp sits before
  siegeOf(team, x, y, r = CAMP.siege) {
    let best = null, bd = r;
    for (const b of this.buildings) if (b.hp > 0 && b.team !== team && b.team >= 0 && this.isEnemy(team, b.team)) { const d = Math.hypot(b.x - x, b.y - y) - (b.size || 0) / 2; if (d <= bd) { bd = d; best = b; } }
    for (const v of this.villages) if (v.owner >= 0 && v.owner !== team && this.isEnemy(team, v.owner)) { const d = Math.hypot(v.x - x, v.y - y); if (d <= bd) { bd = d; best = v; } }
    return best;
  }
  // strike a camp of the house by order: gone at once, half its timber back if it stood finished
  strikeCamp(team, id) {
    const c = this.camps.find((x) => x.id === id && x.team === team);
    if (!c) return false;
    const back = c.built >= 1 ? Math.floor((CAMP.cost.wood || 0) * CAMP.refund) : 0;
    if (back) this.players[team].wood += back;
    this.camps = this.camps.filter((x) => x !== c);
    if (team === PLAYER) this.log(team, `Your men strike camp${back ? `: ${back} timber comes back` : ''}.`, 'info', c);
    return true;
  }
  // ---- T82: sacred sites (SHRINE). Placed once from the map alone (no chance drawn, so every stream plays as before): spots on open ground
  // in the walkable land the homes share, clear of ore, water, fords and villages, far from every home and from each other, best where the two
  // nearest homes are about as far (between the houses). Returns how many stand.
  // the ground a man can walk to from the first home (null: none), shared by the sites and the relics
  homeReach(starts) {
    const { W, H, walk } = this, reach = new Uint8Array(W * H), st = [];
    { const [sx, sy] = starts[0]; let best = -1, bd = 1e9; for (let y = Math.max(0, sy - 8); y < Math.min(H, sy + 12); y++) for (let x = Math.max(0, sx - 8); x < Math.min(W, sx + 12); x++) { const i = y * W + x, d = Math.hypot(x - sx - 1, y - sy - 4); if (walk[i] && d < bd) { bd = d; best = i; } } if (best < 0) return null; reach[best] = 1; st.push(best); }
    while (st.length) { const c = st.pop(), cx = c % W, cy = (c / W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = cx + dx, ny = cy + dy, j = ny * W + nx; if (nx >= 0 && ny >= 0 && nx < W && ny < H && walk[j] && !reach[j]) { reach[j] = 1; st.push(j); } } }
    return reach;
  }
  placeShrines(starts) {
    const { W, H, terrain, resAt } = this, S = SHRINE.size, want = Object.entries(SHRINE.count).find(([w]) => W <= +w)?.[1] ?? 5;
    if (!starts.length) return 0;
    const reach = this.homeReach(starts); if (!reach) return 0;
    const minStart = W * SHRINE.start, gap = W * SHRINE.gap, cand = [];
    const edge = Math.max(8, Math.round(W * 0.08));   // (not on the board's rim: a site is for meeting in the middle)
    for (let ty = edge; ty < H - edge - S; ty += 2) for (let tx = edge; tx < W - edge - S; tx += 2) {
      let ok = true;
      for (let y = ty - 1; y <= ty + S && ok; y++) for (let x = tx - 1; x <= tx + S && ok; x++) { const i = y * W + x; if (!reach[i] || terrain[i] === T_FORD || (resAt[i] >= 0 && this.resources[resAt[i]]?.amount > 0)) ok = false; }
      if (!ok) continue;
      if (this.villages.some((v) => Math.max(tx - (v.tx + v.size), v.tx - (tx + S), ty - (v.ty + v.size), v.ty - (ty + S)) < SHRINE.vil)) continue;
      const cx = tx + S / 2, cy = ty + S / 2, ds = starts.map(([sx, sy]) => Math.hypot(sx + 1.5 - cx, sy + 1.5 - cy)).sort((a, b) => a - b);
      if (ds[0] < minStart) continue;
      cand.push({ tx, ty, score: Math.min(ds[0], W * 0.4) - 0.6 * ((ds[1] ?? ds[0]) - ds[0]) });
    }
    cand.sort((a, b) => b.score - a.score || a.ty - b.ty || a.tx - b.tx);
    for (const c of cand) {
      if (this.shrines.length >= want) break;
      if (this.shrines.some((h) => Math.hypot(h.tx - c.tx, h.ty - c.ty) < gap)) continue;
      this.shrines.push({ id: this.shrines.length + 1, tx: c.tx, ty: c.ty, size: S, x: c.tx + S / 2, y: c.ty + S / 2, holder: -1, who: -1, prog: 0, contest: false, t: 0 });
    }
    return this.shrines.length;
  }
  shrineName(s) { return `the ${['Old Stones', 'Hallowed Well', 'Saints\' Cairn', 'Grey Altar', 'Pilgrims\' Cross'][(s.id - 1) % 5]}`; }
  shrinesOf(team) { return this.shrines.filter((s) => s.holder === team); }
  // the fighters of each house within reach of a shrine now, by house
  shrineMen(s) {
    const by = {};
    for (const u of this.unitsNear(s.x, s.y, SHRINE.r + 1)) if (u.hp > 0 && !u.inside && u.team >= 0 && this.ranked(u) && Math.hypot(u.x - s.x, u.y - s.y) <= SHRINE.r) by[u.team] = (by[u.team] || 0) + 1;
    return by;
  }
  updateShrines(dt) {
    if (!this.shrines.length || (this._shrT += dt) < SHRINE.step) return;
    const step = this._shrT; this._shrT = 0;
    const rate = step / SHRINE.take, mine = (s) => s.holder === PLAYER || this.wasSeen(PLAYER, s.x, s.y);
    for (const s of this.shrines) {
      const by = this.shrineMen(s), teams = Object.keys(by).map(Number);
      s.contest = teams.length > 1;
      if (teams.length === 1) {
        const T = teams[0];
        if (s.who !== T) {   // another house's mark is worn away first
          s.prog -= rate;
          if (s.prog <= 0) {
            const lost = s.holder;
            s.prog = 0; s.who = T;
            if (lost >= 0 && lost !== T) {
              s.holder = -1; s.t = this.time;
              if (this.rel[T][lost] !== 'war' && this.opinionShift) this.opinionShift(lost, T, -8, `drove us from ${this.shrineName(s)}`);   // (no war between them: a wrong, remembered)
              if (lost === PLAYER) this.log(PLAYER, `${this.players[T]?.name || 'A foe'} has driven your men from ${this.shrineName(s)}: it stands free, and they are taking it.`, 'bad', s, { ping: true });
            }
          }
        } else if (s.holder !== T) {
          s.prog = Math.min(1, s.prog + rate);
          if (s.prog >= 1) {
            s.holder = T; s.t = this.time;
            if (T === PLAYER) this.log(PLAYER, `Your men hold ${this.shrineName(s)}: pilgrims' coin comes in (${Math.round(SHRINE.coin * 60)} a minute) and your villages within ${SHRINE.near} tiles grow loyal.`, 'good', s);
            else if (mine(s)) this.log(PLAYER, `${this.players[T].name} holds ${this.shrineName(s)}.`, 'info', s);
          }
        } else s.prog = Math.min(1, s.prog + rate);
      } else if (!teams.length && s.who !== s.holder) {   // left half-taken: the holder's mark (or none) slowly returns
        s.prog = Math.max(0, s.prog - rate / 2);
        if (s.prog <= 0) { s.who = s.holder; s.prog = s.holder >= 0 ? 1 : 0; }
      }
      if (s.holder >= 0 && this.players[s.holder]?.alive) {
        this.earn(s.holder, 'shrines', SHRINE.coin * step);
        for (const v of this.villages) if (v.owner === s.holder && Math.hypot(v.x - s.x, v.y - s.y) <= SHRINE.near) v.loyalty = Math.min(100, v.loyalty + SHRINE.loyal * step);
      }
    }
  }
  // ---- T96: relics (RELIC). Placed once from the map alone, like the sites (no chance drawn): tiles the homes can walk to, far from every
  // home and from each other, clear of ore, fords, villages and the sites, best where the two nearest homes are about as far, with a spread
  // taken from the tile itself so they do not line up. A relic lies on the ground and blocks nothing (placement audits untouched).
  placeRelics(starts) {
    const { W, H, terrain, resAt } = this, want = Object.entries(RELIC.count).find(([w]) => W <= +w)?.[1] ?? 4;
    if (!starts.length) return 0;
    const reach = this.homeReach(starts); if (!reach) return 0;
    const minStart = W * RELIC.start, gap = W * RELIC.gap, edge = Math.max(6, Math.round(W * 0.06)), cand = [];
    for (let ty = edge; ty < H - edge; ty += 3) for (let tx = edge; tx < W - edge; tx += 3) {
      let ok = true;
      for (let y = ty - 1; y <= ty + 1 && ok; y++) for (let x = tx - 1; x <= tx + 1 && ok; x++) { const i = y * W + x; if (!reach[i] || terrain[i] === T_FORD || (resAt[i] >= 0 && this.resources[resAt[i]]?.amount > 0)) ok = false; }
      if (!ok) continue;
      if (this.villages.some((v) => Math.max(tx - (v.tx + v.size), v.tx - tx, ty - (v.ty + v.size), v.ty - ty) < 4)) continue;
      if (this.shrines.some((h) => Math.hypot(h.x - tx - 0.5, h.y - ty - 0.5) < 8)) continue;
      const ds = starts.map(([sx, sy]) => Math.hypot(sx + 1.5 - tx, sy + 1.5 - ty)).sort((a, b) => a - b);
      if (ds[0] < minStart) continue;
      const jit = (((tx * 73856093) ^ (ty * 19349663)) >>> 0) % 1000 / 1000;   // (the tile's own spread: the same every time)
      cand.push({ tx, ty, score: Math.min(ds[0], W * 0.35) - 0.8 * ((ds[1] ?? ds[0]) - ds[0]) + jit * W * 0.12 });
    }
    cand.sort((a, b) => b.score - a.score || a.ty - b.ty || a.tx - b.tx);
    for (const c of cand) {
      if (this.relics.length >= want) break;
      if (this.relics.some((r) => Math.hypot(r.x - c.tx - 0.5, r.y - c.ty - 0.5) < gap)) continue;
      this.relics.push({ id: this.relics.length + 1, x: c.tx + 0.5, y: c.ty + 0.5, carrier: -1, home: -1, t: 0 });
    }
    return this.relics.length;
  }
  relicName(r) { return `the ${['Gilded Reliquary', 'Pilgrims\' Bell', 'Abbot\'s Crozier', 'Old Gospel', 'Martyr\'s Cup'][(r.id - 1) % 5]}`; }
  relicOf(u) { return u?.relic != null ? this.relics.find((r) => r.id === u.relic && r.carrier === u.id) || null : null; }
  // who may take one up: a soldier, recruit, scout or the king (never a serf, camel, spy or engine), not carrying one already
  relicBearer(u) { return u.hp > 0 && u.inside == null && u.team >= 0 && this.ranked(u) && !SIEGE.has(u.kind) && u.relic == null; }
  // a finished building of its house that keeps relics (RELIC.holds), nearest (x, y) first; null: none
  relicHall(team, x, y) {
    let best = null, bd = Infinity;
    for (const b of this.teamB(team)) if (b.team === team && b.hp > 0 && b.built >= 1 && RELIC.holds.includes(b.kind)) { const d = Math.hypot(b.x - x, b.y - y); if (d < bd) { bd = d; best = b; } }
    return best;
  }
  relicsAt(b) { return this.relics.filter((r) => r.home === b.id); }
  relicsOf(team) { return this.relics.filter((r) => r.home >= 0 && this.byId.get(r.home)?.team === team); }
  // a relic lies free on the ground at (x, y) (a fallen carrier, a razed hall): on the nearest tile a man can stand on
  dropRelic(r, x, y) {
    const n = this.walk[Math.floor(y) * this.W + Math.floor(x)] ? null : this.nearestWalkable(Math.floor(x), Math.floor(y), 6, x, y);
    r.x = n ? n[0] + 0.5 : x; r.y = n ? n[1] + 0.5 : y; r.carrier = -1; r.home = -1; r.t = this.time;
  }
  houseRelic(r, u, b) {
    r.carrier = -1; r.home = b.id; r.x = b.x; r.y = b.y; r.t = this.time; u.relic = null; u.relicT = null;
    if (u.team === PLAYER) this.log(PLAYER, `${this.relicName(r).replace(/^the /, 'The ')} is housed in your ${BUILDINGS[b.kind]?.label?.toLowerCase() || b.kind}: pilgrims bring ${Math.round(RELIC.coin * 60)} coin a minute while it stands.`, 'good', b);
    else if (this.wasSeen(PLAYER, b.x, b.y)) this.log(PLAYER, `${this.players[u.team]?.name || 'A house'} has housed ${this.relicName(r)}.`, 'info', b);
  }
  updateRelics(dt) {
    if (!this.relics.length || (this._relT += dt) < RELIC.step) return;
    const step = this._relT; this._relT = 0;
    for (const r of this.relics) {
      if (r.home >= 0) {   // housed: it pays the house that holds the building
        const b = this.byId.get(r.home);
        if (!b || b.hp <= 0) { this.dropRelic(r, r.x, r.y + 1.5); continue; }   // (cleanup spills it first; this is a guard)
        r.x = b.x; r.y = b.y;
        if (this.players[b.team]?.alive) this.earn(b.team, 'relics', RELIC.coin * step);
        continue;
      }
      if (r.carrier >= 0) {   // carried: it goes where its bearer goes, and is housed at the first hall of his house he reaches
        const u = this.byId.get(r.carrier);
        if (!u || u.hp <= 0 || u.relic !== r.id) { this.dropRelic(r, r.x, r.y); continue; }
        if (u.inside != null) { const b = this.byId.get(u.inside); if (b && b.team === u.team && b.built >= 1 && RELIC.holds.includes(b.kind)) this.houseRelic(r, u, b); continue; }
        r.x = u.x; r.y = u.y;
        const hall = this.relicHall(u.team, u.x, u.y);
        if (hall && Math.hypot(hall.x - u.x, hall.y - u.y) - (hall.size || 0) / 2 <= RELIC.home) { this.houseRelic(r, u, hall); continue; }
        if (hall && u.task.type === 'idle' && !u.path.length && (u.relicT ?? -1e9) <= this.time - 5) {   // an idle bearer walks it home by himself (at most once each 5 s if no way is found)
          u.relicT = this.time; u.task = { type: 'move' }; this.setPathToEntity(u, hall);
        }
        continue;
      }
      let who = null;   // lying free: the first bearer (lowest id) within reach takes it up
      for (const u of this.unitsNear(r.x, r.y, RELIC.pick + 1)) if (this.relicBearer(u) && Math.hypot(u.x - r.x, u.y - r.y) <= RELIC.pick) { who = u; break; }
      if (!who) continue;
      r.carrier = who.id; who.relic = r.id; who.relicT = null; r.t = this.time;
      if (who.team === PLAYER) this.log(PLAYER, `Your ${UNITS[who.kind]?.label?.toLowerCase() || 'man'} has found ${this.relicName(r)}: ${this.relicHall(PLAYER, who.x, who.y) ? 'he carries it home to a keep or temple, slowly' : 'raise a keep or a temple to house it'}.`, 'good', who);
      else if (this.wasSeen(PLAYER, r.x, r.y) && this.vis[PLAYER][Math.floor(r.y) * this.W + Math.floor(r.x)]) this.log(PLAYER, `${this.players[who.team]?.name || 'A house'} has taken up ${this.relicName(r)}.`, 'info', r);
    }
  }
  // ---- T84: outlaw camps (OUTLAW). Placed once from the map alone, like the relics (no chance drawn): ground the homes can walk to, far from
  // every home and each other, clear of ore, fords, villages, sites and relics, best between the houses, with the tile's own spread. A camp
  // blocks no ground; its band is a number of men (drawn round the fire by render.js), fought where it stands.
  placeOutlaws(starts) {
    const { W, H, terrain, resAt } = this, want = Object.entries(OUTLAW.count).find(([w]) => W <= +w)?.[1] ?? 4;
    if (!starts.length) return 0;
    const reach = this.homeReach(starts); if (!reach) return 0;
    const minStart = W * OUTLAW.start, gap = W * OUTLAW.gap, edge = Math.max(6, Math.round(W * 0.05)), cand = [];
    for (let ty = edge; ty < H - edge; ty += 3) for (let tx = edge; tx < W - edge; tx += 3) {
      let ok = true;
      for (let y = ty - 2; y <= ty + 2 && ok; y++) for (let x = tx - 2; x <= tx + 2 && ok; x++) { const i = y * W + x; if (!reach[i] || terrain[i] === T_FORD || (resAt[i] >= 0 && this.resources[resAt[i]]?.amount > 0)) ok = false; }
      if (!ok) continue;
      if (this.villages.some((v) => Math.max(tx - (v.tx + v.size), v.tx - tx, ty - (v.ty + v.size), v.ty - ty) < 7)) continue;
      if (this.shrines.some((h) => Math.hypot(h.x - tx - 0.5, h.y - ty - 0.5) < 10) || this.relics.some((r) => Math.hypot(r.x - tx - 0.5, r.y - ty - 0.5) < 6)) continue;
      const ds = starts.map(([sx, sy]) => Math.hypot(sx + 1.5 - tx, sy + 1.5 - ty)).sort((a, b) => a - b);
      if (ds[0] < minStart) continue;
      const jit = (((tx * 2654435761) ^ (ty * 40503)) >>> 0) % 1000 / 1000;   // (the tile's own spread: the same every time)
      cand.push({ tx, ty, score: -Math.abs(ds[0] - W * OUTLAW.ring) - 0.2 * ((ds[1] ?? ds[0]) - ds[0]) + jit * W * 0.1 });   // (best about OUTLAW.ring x board from the nearest home, nearer the middle between two)
    }
    cand.sort((a, b) => b.score - a.score || a.ty - b.ty || a.tx - b.tx);
    for (const c of cand) {
      if (this.outlaws.length >= want) break;
      if (this.outlaws.some((o) => Math.hypot(o.tx - c.tx, o.ty - c.ty) < gap)) continue;
      const max = OUTLAW.min + ((c.tx * 7 + c.ty * 13) % (OUTLAW.max - OUTLAW.min + 1));   // (the band's size from the tile, not a draw)
      this.outlaws.push({ id: this.outlaws.length + 1, tx: c.tx, ty: c.ty, x: c.tx + 0.5, y: c.ty + 0.5, max, men: max, hp: max * OUTLAW.hp, dealt: {}, loot: 0, raidT: OUTLAW.raid * (1 + this.outlaws.length * 0.25), back: 0, troubled: [], t: 0 });
    }
    return this.outlaws.length;
  }
  outlawName(o) { return OUTLAW.names[(o.id - 1) % OUTLAW.names.length]; }
  // a live outlaw camp whose band reaches (x, y) (null: none): men standing there are in its fight
  outlawAt(x, y, pad = 0) { for (const o of this.outlaws) if (o.men > 0 && Math.hypot(o.x - x, o.y - y) <= OUTLAW.r + pad) return o; return null; }
  // a man's blow a second against a band (what powerOf weighs, without his health)
  blowRate(u) {
    const s = UNITS[u.kind]; if (!s || !s.dmg || !this.ranked(u) || SIEGE.has(u.kind)) return 0;
    return ((s.dmg + (u.dmgAdd || 0) + (this.gearOf(u, 'weapon')?.dmg || 0)) * (1 + RANK_BONUS.dmg * (u.rank || 0))) / this.cdOf(u);
  }
  // no fighter of `team` within OUTLAW.guard of (x, y): fair game for a raid
  unguarded(team, x, y) { return !this.unitsNear(x, y, OUTLAW.guard).some((g) => g.team === team && g.hp > 0 && !g.inside && this.blowRate(g) > 0 && Math.hypot(g.x - x, g.y - y) <= OUTLAW.guard); }
  updateOutlaws(dt) {
    if (!this.outlaws.length) return;
    for (const o of this.outlaws) if (o.raid) this.walkRaid(o.raid, dt);   // (slice 2: a raiding party walks every tick, fights and robs on the step)
    if ((this._outT += dt) < OUTLAW.step) return;
    const step = this._outT; this._outT = 0;
    const seenBy = (o) => this.wasSeen(PLAYER, o.x, o.y);
    for (const o of this.outlaws) {
      if (this.canSee(PLAYER, o.x, o.y)) o.pm = o.men;   // what the player last saw of the band (drawn under fog; read by no rule)
      if (o.men <= 0) {   // an empty camp: a new band comes after a long while, if the ground stays empty
        if (this.time < o.back) continue;
        if (this.unitsNear(o.x, o.y, OUTLAW.clear).some((u) => u.team >= 0 && u.hp > 0 && Math.hypot(u.x - o.x, u.y - o.y) <= OUTLAW.clear)) continue;
        if (this.buildings.some((b) => b.team >= 0 && b.hp > 0 && Math.hypot(b.x - o.x, b.y - o.y) <= OUTLAW.clear)) { o.back = this.time + OUTLAW.back; continue; }
        o.men = o.max; o.hp = o.max * OUTLAW.hp; o.dealt = {}; o.loot = 0; o.troubled = []; o.raidT = this.time + OUTLAW.raid; o.t = this.time;
        if (this.canSee(PLAYER, o.x, o.y)) o.pm = o.men;
        if (seenBy(o)) this.log(PLAYER, `Outlaws have come back to ${this.outlawName(o)}.`, 'warn', o);
        continue;
      }
      const near = this.unitsNear(o.x, o.y, OUTLAW.r + 1).filter((u) => u.team >= 0 && u.hp > 0 && u.inside == null && this.blowRate(u) > 0 && Math.hypot(u.x - o.x, u.y - o.y) <= OUTLAW.r)
        .sort((a, b) => Math.hypot(a.x - o.x, a.y - o.y) - Math.hypot(b.x - o.x, b.y - o.y) || a.id - b.id);   // (armed men only: a serf or camel passing by is robbed at the raid, not cut down)
      if (near.length) {   // the fight at the camp: both sides strike for the step
        let blows = 0;
        for (const u of near) { const b = this.blowRate(u) * step; blows += b; o.dealt[u.team] = (o.dealt[u.team] || 0) + b; u.engagedT = this.time; }
        const men = o.men;
        for (let i = 0; i < men; i++) { const u = near[i % near.length]; if (u.hp > 0) this.damage(u, OUTLAW.dmg * step, -2, null); }
        o.hp = Math.max(0, o.hp - blows); o.men = Math.ceil(o.hp / OUTLAW.hp - 1e-9);
        if (o.men <= 0) { this.clearOutlaws(o, near); continue; }
      }
      if (o.raid) this.stepRaid(o, step);
      if (this.time >= o.raidT) { o.raidT = this.time + OUTLAW.raid; if (!o.raid) this.outlawRaid(o); }
    }
  }
  // what the band would rob now: the nearest unguarded camel, serf, mine or village within its leash (null: nothing)
  raidTarget(o) {
    const L = OUTLAW.leash, d = (e) => Math.hypot(e.x - o.x, e.y - o.y), cand = [];
    for (const u of this.unitsNear(o.x, o.y, L)) if (this.raidable(u) && d(u) <= L) cand.push(u);
    for (const b of this.buildings) if (b.kind === 'mine' && this.raidable(b) && d(b) <= L) cand.push(b);
    for (const v of this.villages) if (d(v) <= L && this.raidable(v)) cand.push(v);
    cand.sort((a, b) => d(a) - d(b) || (a.id ?? 0) - (b.id ?? 0));
    return cand[0] || null;
  }
  // a thing a band may rob: a living camel or serf in the open, a finished mine, a village with grain; none with a fighter of its house near
  raidable(t) {
    if (!t) return false;
    if (t.type === 'village') return (t.stores?.food || 0) > 0 && (t.owner < 0 || this.unguarded(t.owner, t.x, t.y));
    if (t.type === 'unit') return t.team >= 0 && t.hp > 0 && t.inside == null && (t.kind === 'camel' || t.kind === 'serf') && this.unguarded(t.team, t.x, t.y);
    return t.type === 'building' && t.kind === 'mine' && t.team >= 0 && t.hp > 0 && t.built >= 1 && this.unguarded(t.team, t.x, t.y);
  }
  // T84 slice 2: the band sends a raiding party (OUTLAW.party men, one at least kept at the fire) walking to what it would rob. The party
  // robs on arrival if the thing is still unguarded, else turns back empty-handed; it gives up a chase after OUTLAW.chase s. Armed men of any
  // house within OUTLAW.meet of it fight it on the road; cut down, its plunder goes to the house that struck hardest. Home again, the men and
  // the plunder rejoin the band. A lone outlaw does not raid.
  outlawRaid(o) {
    const t = this.raidTarget(o), n = Math.min(OUTLAW.party, o.men - 1);
    if (!t || n <= 0) return false;
    const hp = (o.hp * n) / o.men;   // (the party takes its share of the band's wounds)
    o.hp -= hp; o.men -= n;
    o.raid = { n, hp, x: o.x, y: o.y, tid: t.id, t0: this.time, back: false, loot: 0, grain: 0, dealt: {}, path: [], f: 1 };
    this.pathRaid(o);
    return true;
  }
  raidWord(t) { return t.type === 'village' ? `village of ${t.name}` : t.type === 'unit' ? UNITS[t.kind].label.toLowerCase() : BUILDINGS[t.kind].label.toLowerCase(); }
  // the party's way to its mark (the thing it means to rob, or the camp going home), planned again each step as a camel walks on
  pathRaid(o) {
    const r = o.raid, t = r.back ? null : this.byId.get(r.tid), gx = t ? t.x : o.x, gy = t ? t.y : o.y;
    const p = this.findPath(Math.floor(r.x), Math.floor(r.y), Math.floor(gx), Math.floor(gy));
    r.path = p && p.length ? p.map(([x, y]) => [x, y]) : [[gx, gy]];
    if (!p && !r.back) r.back = true;   // (no way there: home)
  }
  walkRaid(r, dt) {
    if (r.hold) return;   // (met on the road, they stand and fight)
    let go = OUTLAW.pace * dt;
    while (go > 0 && r.path.length) {
      const [px, py] = r.path[0], dx = px - r.x, dy = py - r.y, d = Math.hypot(dx, dy);
      if (Math.abs(dx - dy) > 0.01) r.f = dx - dy > 0 ? 1 : -1;   // (which way he faces on screen: right when going east on the diamond)
      if (d <= go) { r.x = px; r.y = py; r.path.shift(); go -= d; } else { r.x += (dx / d) * go; r.y += (dy / d) * go; go = 0; }
    }
  }
  stepRaid(o, step) {
    const r = o.raid;
    const near = this.unitsNear(r.x, r.y, OUTLAW.meet + 1).filter((u) => u.team >= 0 && u.hp > 0 && u.inside == null && this.blowRate(u) > 0 && Math.hypot(u.x - r.x, u.y - r.y) <= OUTLAW.meet)
      .sort((a, b) => Math.hypot(a.x - r.x, a.y - r.y) - Math.hypot(b.x - r.x, b.y - r.y) || a.id - b.id);
    r.hold = near.length > 0;
    if (near.length) {   // met on the road: they stand and both sides strike for the step, as at the fire
      let blows = 0;
      for (const u of near) { const b = this.blowRate(u) * step; blows += b; r.dealt[u.team] = (r.dealt[u.team] || 0) + b; u.engagedT = this.time; }
      for (let i = 0; i < r.n; i++) { const u = near[i % near.length]; if (u.hp > 0) this.damage(u, OUTLAW.dmg * step, -2, null); }
      r.hp = Math.max(0, r.hp - blows); r.n = Math.ceil(r.hp / OUTLAW.hp - 1e-9);
      if (r.n <= 0) { this.raidSlain(o, near); return; }
    }
    if (!r.back) {
      const t = this.byId.get(r.tid);
      if (!r.warned && t && (t.team === PLAYER || t.owner === PLAYER) && this.canSee(PLAYER, r.x, r.y)) { r.warned = true; this.log(PLAYER, `Outlaws from ${this.outlawName(o)} are on the road toward your ${this.raidWord(t)}. A soldier near it keeps them off.`, 'warn', { x: r.x, y: r.y }, { ping: true }); }   // (once a raid, when your eyes first see the party)
      if (!this.raidable(t) || this.time - r.t0 > OUTLAW.chase) r.back = true;   // (gone, guarded now, or too long a chase: home empty-handed)
      else if (Math.hypot(t.x - r.x, t.y - r.y) <= OUTLAW.reach + (t.size || 0) / 2) { this.outlawRob(o, t); r.back = true; }
    } else if (Math.hypot(o.x - r.x, o.y - r.y) <= 1) {   // home: the men and what they carry rejoin the band
      o.hp += r.hp; o.men += r.n; o.loot += r.loot + r.grain * 0.5; o.raid = null; return;
    }
    this.pathRaid(o);
  }
  // the party on the road is cut down: what it carried goes to the house that struck hardest, and its men earn the kill
  raidSlain(o, near) {
    const r = o.raid, win = Object.keys(r.dealt).map(Number).filter((t) => this.players[t]?.alive).sort((a, b) => r.dealt[b] - r.dealt[a] || a - b)[0], name = this.outlawName(o);
    o.raid = null;
    if (win == null) return;
    const coin = Math.round(r.loot), grain = Math.round(r.grain);
    if (coin) this.earn(win, 'loot', coin);
    if (grain) this.players[win].food = (this.players[win].food || 0) + grain;
    for (const u of near) if (u.team === win && u.hp > 0 && this.blowRate(u) > 0) this.award(u, XP.kill);
    if (win === PLAYER) this.log(PLAYER, `Your men cut down raiders of ${name} on the road${coin || grain ? ` and took back ${[coin ? `${coin} coin` : '', grain ? `${grain} grain` : ''].filter(Boolean).join(' and ')}` : ''}.`, 'good', { x: r.x, y: r.y });
    else if (this.canSee(PLAYER, r.x, r.y)) this.log(PLAYER, `${this.players[win].name} cut down raiders of ${name} on the road.`, 'info', { x: r.x, y: r.y });
  }
  // the party robs what it reached: coin from a camel's or mine's house (none from a serf), grain from a village (and loyalty from its lord)
  outlawRob(o, t) {
    const r = o.raid, name = this.outlawName(o);
    if (t.type === 'village') {
      const took = Math.min(t.stores.food, OUTLAW.grain); t.stores.food -= took; r.grain += took;
      if (t.owner >= 0) t.loyalty = Math.max(0, t.loyalty - OUTLAW.sour);
      if (!o.troubled.includes(t.id)) o.troubled.push(t.id);
      if (t.owner === PLAYER) this.log(PLAYER, `Outlaws from ${name} raided ${t.name} and carried off ${Math.round(took)} grain: its folk blame you (-${OUTLAW.sour} loyalty). Cut them down on the road home to take it back, or clear the camp.`, 'bad', t, { ping: true });
      return true;
    }
    const p = this.players[t.team], coin = t.kind === 'serf' ? 0 : Math.min(Math.max(0, p.gold), OUTLAW.steal);
    p.gold -= coin; r.loot += coin;
    this.damage(t, OUTLAW.hurt, -2, null);
    if (t.team === PLAYER) this.log(PLAYER, `Outlaws from ${name} fell on your ${this.raidWord(t)}${coin ? ` and took ${Math.round(coin)} coin` : ''}. Cut them down on the road home to take it back, or clear the camp.`, 'bad', t, { ping: true });
    return true;
  }
  // the band is broken: the house that struck hardest takes the purse and the hoard, and the villages near the camp and those it troubled warm to it
  clearOutlaws(o, near) {
    const win = Object.keys(o.dealt).map(Number).filter((t) => this.players[t]?.alive).sort((a, b) => o.dealt[b] - o.dealt[a] || a - b)[0];
    if (o.raid) { o.loot += o.raid.loot + o.raid.grain * 0.5; o.raid = null; }   // (a party on the road scatters when its fire is taken; its plunder was the band's)
    const purse = OUTLAW.purse + Math.round(o.loot), name = this.outlawName(o);
    o.men = 0; o.hp = 0; o.back = this.time + OUTLAW.back; o.t = this.time;
    if (this.canSee(PLAYER, o.x, o.y) || near.some((u) => u.team === PLAYER)) o.pm = 0;   // (the player's men saw it broken, even if none lived to stand there)
    if (win == null) { o.dealt = {}; o.loot = 0; o.troubled = []; return; }
    this.earn(win, 'loot', purse);
    for (const u of near) if (u.team === win && u.hp > 0 && this.blowRate(u) > 0) this.award(u, XP.kill);
    let warmed = 0;
    for (const v of this.villages) {
      if (!(o.troubled.includes(v.id) || Math.hypot(v.x - o.x, v.y - o.y) <= OUTLAW.near)) continue;
      if (v.owner === win) { v.loyalty = Math.min(100, v.loyalty + OUTLAW.loyal); warmed++; }
      else if (v.owner < 0 && (v.lean == null || v.lean < 0 || v.lean === win)) { v.lean = win; v.loyalty = Math.min(100, v.loyalty + OUTLAW.loyal); warmed++; }
    }
    if (win === PLAYER) this.log(PLAYER, `Your men have broken the outlaws of ${name}: ${purse} coin from their hoard${warmed ? `, and ${warmed} village${warmed === 1 ? '' : 's'} near it think the better of you` : ''}.`, 'good', o);
    else if (this.wasSeen(PLAYER, o.x, o.y)) this.log(PLAYER, `${this.players[win].name} has broken the outlaws of ${name}.`, 'info', o);
    o.dealt = {}; o.loot = 0; o.troubled = [];
  }
  // T91: the nearest building or village of house `of` within r of (x, y) (null: none), what a camp of its foe sits before
  campBefore(of, x, y, r = CAMP.siege) {
    let best = null, bd = r;
    for (const b of this.teamB(of)) if (b.team === of && b.hp > 0) { const d = Math.hypot(b.x - x, b.y - y) - (b.size || 0) / 2; if (d <= bd) { bd = d; best = b; } }
    for (const v of this.villages) if (v.owner === of) { const d = Math.hypot(v.x - x, v.y - y); if (d <= bd) { bd = d; best = v; } }
    return best;
  }
  // T91: word of a siege camp. Each house notes the camps of houses at war with it that its eyes find within CAMP.siege tiles of its
  // buildings or villages (cmem: where, whose, before what, when first seen), and is told once a camp with the spot; a note goes when
  // its eyes find the ground empty again, or at peace. Fog-honest: a camp struck out of sight stays noted until someone looks.
  campWord() {
    for (let t = 0; t < this.houses; t++) {
      const m = this.cmem[t]; if (!m || !this.players[t]?.alive) continue;
      for (const id in m) {
        const n = m[id], c = this.camps.find((x) => x.id === +id);
        if (!this.isEnemy(t, n.team) || !this.players[n.team]?.alive) { delete m[id]; continue; }
        if (c) { if (this.canSee(t, c.x, c.y)) { n.built = c.built >= 1; n.seen = this.time; Object.assign(n, this.campHost(t, c)); } continue; }
        if (this.canSee(t, n.x, n.y)) delete m[id];   // the ground is empty now
      }
      for (const c of this.camps) {
        if (m[c.id] || !this.isEnemy(t, c.team) || !this.canSee(t, c.x, c.y)) continue;
        const at = this.campBefore(t, c.x, c.y); if (!at) continue;
        const vil = at.type === 'village', before = vil ? at.name : `your ${BUILDINGS[at.kind].label.toLowerCase()}`;
        m[c.id] = { team: c.team, x: c.x, y: c.y, t: this.time, before, d: Math.round(Math.max(0, Math.hypot(at.x - c.x, at.y - c.y) - (vil ? 0 : (at.size || 0) / 2))), built: c.built >= 1, seen: this.time, ...this.campHost(t, c) };
        if (t === PLAYER) this.log(PLAYER, `${this.players[c.team]?.name || 'A foe'} ${c.built >= 1 ? 'has pitched' : 'is pitching'} a camp before ${before}, ${m[c.id].d} tiles off: a siege is coming. Burn it while none of theirs stands by it, or meet them before they move.`, 'bad', c, { ping: true });
      }
    }
  }
  // T93: the men of a camp's house that `team`'s eyes see standing by it (within CAMP.r + RELIEF.by), and their strength, as last seen
  campHost(team, c) {
    let men = 0, pow = 0;
    for (const u of this.unitsNear(c.x, c.y, CAMP.r + RELIEF.by)) {
      if (u.hp <= 0 || u.inside || u.team !== c.team || !this.ranked(u) || Math.hypot(u.x - c.x, u.y - c.y) > CAMP.r + RELIEF.by || !this.canSee(team, u.x, u.y)) continue;
      men++; pow += this.powerOf(u);
    }
    return { men, pow: Math.round(pow) };
  }
  // T91: the siege camps a house has seen before its towns and still knows of, nearest-first per foe (for the Council)
  siegeCamps(team, foe = null) {
    return Object.entries(this.cmem[team] || {}).filter(([, n]) => (foe == null || n.team === foe) && this.isEnemy(team, n.team)).map(([id, n]) => ({ id: +id, ...n })).sort((a, b) => a.t - b.t);
  }
  updateCamps(dt) {
    this.campWord(); this.reliefDue(); this.joinsDue();
    if (!this.camps.length) return;
    for (const c of this.camps) {
      let own = 0, foe = false;
      for (const u of this.unitsNear(c.x, c.y, CAMP.r + 1)) {
        if (u.hp <= 0 || u.inside || !this.ranked(u)) continue;
        const d = Math.hypot(u.x - c.x, u.y - c.y);
        if (u.team === c.team && d <= CAMP.r) own++;
        else if (d <= CAMP.burn && this.isEnemy(c.team, u.team)) foe = u.team;
      }
      if (own === 0 && foe !== false) { c.gone = 'burnt'; c.by = foe; continue; }
      if (own === 0) { if ((c.emptyT += dt) >= CAMP.keep) c.gone = 'struck'; continue; }
      c.emptyT = 0;
      if (c.built < 1) c.built = Math.min(1, c.built + dt / CAMP.raise);
    }
    for (const c of this.camps) if (c.gone) {
      if (c.team === PLAYER) this.log(PLAYER, c.gone === 'burnt' ? `${this.players[c.by]?.name || 'A foe'} burnt one of your camps: none of your men stood by it.` : `A camp of yours was struck: none of your men had stood by it for ${CAMP.keep} s.`, c.gone === 'burnt' ? 'bad' : 'info', c);
      else if (c.gone === 'burnt' && c.by === PLAYER) this.log(PLAYER, `Your men burnt a camp of ${this.players[c.team]?.name || 'a foe'}.`, 'good', c);
    }
    this.camps = this.camps.filter((c) => !c.gone);
    for (const u of this.units) {   // the idle mend in a finished camp (with or without Medicine)
      if (u.hp <= 0 || u.hp >= u.maxHp || u.inside || u.task.type !== 'idle' || !this.ranked(u) || this.time - (u.engagedT ?? -1e9) <= CAMP.quiet) continue;
      if (this.campOf(u)) u.hp = Math.min(u.maxHp, u.hp + CAMP.heal * dt);
    }
  }

  updateNeeds(dt) {
    if ((this._needT -= dt) > 0) return;
    this._needT = 1; this._needN = ((this._needN | 0) + 1) % NEED.look;
    let open = null;
    for (const v of this.villages) {
      if (v.need) {
        if (v.owner !== v.need.team) { v.need = null; v.needEnd = this.time; continue; }   // it changed hands: the request goes with the old lord
        if (v.need.kind === 'guard' && this.guardNear(v) >= 1) { this.needMet(v); continue; }
        if (this.time >= v.need.until) this.needLapsed(v);
        continue;
      }
      if (v.owner < 0 || v.id % NEED.look !== this._needN) continue;
      if (!open) { open = new Map(); for (const x of this.villages) if (x.need && x.owner === x.need.team) open.set(x.owner, (open.get(x.owner) || 0) + 1); }
      if (!this.canAsk(v, open)) continue;
      if (v.pop > 0 && this.foodLeft(v) < NEED.grain.below && this.feedFrom(v.owner, v)) this.askNeed(v, 'grain', open);
      else if (this.guardNear(v) < 1 && this.foeSoldiersNear(v, NEED.guard.r)) this.askNeed(v, 'guard', open);
    }
  }
  // a battle won clearly (the foe lost NEED.feast.worth in men, NEED.feast.lead times the winner's) makes the winner's nearest village with a keep ask for a feast
  victoryNeeds(r) {
    let open = null;
    for (const s of r.sides) {
      const foes = r.sides.filter((o) => o.team !== s.team && this.rel[s.team]?.[o.team] === 'war'); if (!foes.length) continue;
      const lost = foes.reduce((a, o) => a + (o.worth || 0), 0);
      if (lost < NEED.feast.worth || lost < NEED.feast.lead * (s.worth || 0)) continue;
      if (!open) { open = new Map(); for (const x of this.villages) if (x.need && x.owner === x.need.team) open.set(x.owner, (open.get(x.owner) || 0) + 1); }
      let best = null, bd = NEED.feast.r + 1e-9;
      for (const v of this.villages) {
        if (v.owner !== s.team || !this.canAsk(v, open) || !this.hasKeepNear(s.team, v)) continue;
        const d = Math.hypot(v.x - r.x, v.y - r.y); if (d < bd || (d === bd && v.id < best.id)) { bd = d; best = v; }
      }
      if (best) this.askNeed(best, 'feast', open);
    }
  }

  // ---- feeding a village (T53): grain carted from the stockpile into a held village's store --------------------------------------
  // seconds of eating left in a village's store (Infinity when nobody eats)
  foodLeft(v) { const eat = v.pop * POP_FOOD * this.villageEat(); return eat > 0 ? (v.stores.food || 0) / eat : Infinity; }
  villageHungry(v) { return !!v.hunger || this.foodLeft(v) < FEED.warn; }
  hungryVillages(team) { return this.villages.filter((v) => v.owner === team && this.villageHungry(v)).sort((a, b) => this.foodLeft(a) - this.foodLeft(b)); }
  // the nearest finished keep, market or warehouse of the house (or its seat) within FEED.r tiles: where the cart sets out from
  feedFrom(team, v) {
    let best = null, bd = FEED.r + 1e-9;
    const seat = this.seatOf(team);
    if (seat && seat.hp !== 0) { const d = Math.hypot(seat.x - v.x, seat.y - v.y); if (d <= bd) { bd = d; best = seat; } }
    for (const b of this.buildings) {
      if (b.team !== team || b.hp <= 0 || b.built < 1 || !(b.kind === 'keep' || b.kind === 'market' || b.kind === 'warehouse')) continue;
      const d = Math.hypot(b.x - v.x, b.y - v.y); if (d <= bd) { bd = d; best = b; }
    }
    return best;
  }
  // how much grain one send would put in this village's store now (0 when it cannot be sent)
  feedAmount(team, v, amount = FEED.amount) {
    const p = this.players[team]; if (!p || !v) return 0;
    return Math.max(0, Math.floor(Math.min(amount, FEED.cap - (v.stores.food || 0), p.food)));
  }
  // why grain cannot be sent to this village now (null when it can)
  feedWhy(team, v) {
    const p = this.players[team];
    if (!p || !v || v.type !== 'village' || v.owner !== team) return 'Grain can be sent only to a village of yours.';
    if ((v.stores.food || 0) >= FEED.cap - 1) return `${v.name}'s store is full (${FEED.cap} grain).`;
    if (!this.feedFrom(team, v)) return `No seat, keep, market or warehouse of yours within ${FEED.r} tiles of ${v.name} to cart grain from.`;
    if (p.food < 1) return 'You have no grain to send.';
    return null;
  }
  feedVillage(team, villageId, amount = FEED.amount) {
    const v = this.byId.get(villageId), why = this.feedWhy(team, v);
    if (why) { if (team === PLAYER) this.deny(team, why); return 0; }
    const n = this.feedAmount(team, v, Math.max(1, +amount || FEED.amount));
    if (n <= 0) return 0;
    const p = this.players[team], was = !!v.hunger;
    p.food -= n; v.stores.food = (v.stores.food || 0) + n; v.hunger = 0; p.fed = (p.fed || 0) + n;
    if (v.need?.kind === 'grain') this.needMet(v);   // it asked for grain (T56)
    if (team === PLAYER) this.log(PLAYER, `${n} grain carted to ${v.name}${was ? ': its folk eat again' : ''} (${Math.floor(v.stores.food)} in store, about ${Math.round(this.foodLeft(v) / 60)} min).`, 'info');
    return n;
  }

  // ---- signal your allies (T54, AoE II's flare) --------------------------------------------------------------------------------
  // The house at war with `team` that stands most at (x, y): its soldiers, buildings and villages within SIGNAL.r tiles, counted only where
  // one of `viewers` can see them (an answer must not tell what the fog hides). A house that `prefer` is also at war with comes first,
  // and `want` (a coalition's foe, when a coalition member is called, T70) before any.
  flareFoe(team, x, y, viewers = [team], prefer = -1, want = -1) {
    const r = SIGNAL.r, seen = (o) => viewers.some((v) => this.canSee(v, o.x, o.y)), w = new Map();
    const add = (t, n) => { if (t >= 0 && t !== team && this.rel[team][t] === 'war' && this.alive(t)) w.set(t, (w.get(t) || 0) + n); };
    for (const u of this.unitsNear(x, y, r)) if (u.hp > 0 && !u.inside && Math.hypot(u.x - x, u.y - y) <= r && seen(u)) add(u.team, 1);
    for (const b of this.buildings) if (b.hp > 0 && Math.hypot(b.x - x, b.y - y) <= r && seen(b)) add(b.team, 2);
    for (const v of this.villages) if (v.owner >= 0 && Math.hypot(v.x - x, v.y - y) <= r && seen(v)) add(v.owner, 3);
    let best = -1, bw = 0;
    for (const [t, n] of [...w].sort((a, b) => a[0] - b[0])) {
      const s = n + (prefer >= 0 && this.rel[prefer][t] === 'war' ? 1000 : 0) + (t === want ? 2000 : 0);   // (want: a coalition's foe, T70)
      if (s > bw) { bw = s; best = t; }
    }
    return best;
  }
  alliesOf(team) { return this.players.filter((q) => q.alive && q.team !== team && this.rel[team][q.team] === 'alliance').map((q) => q.team); }
  // the coalition `team` leads at war (T70): its other members answer its signals on the coalition's foe as allies do
  ledCoalition(team) { const c = dip.coalitionOf(this, team); return c && c.state === 'war' && c.leader === team ? c : null; }
  // the houses a signal of `team` reaches: its allies, and the members of a coalition it leads at war (T70)
  flareTo(team) {
    const to = this.alliesOf(team), c = this.ledCoalition(team);
    if (c) for (const m of c.members) if (m !== team && this.players[m]?.alive && !to.includes(m)) to.push(m);
    return to.sort((a, b) => a - b);
  }
  // why `team` cannot signal now (null when it can)
  flareWhy(team, x, y) {
    const p = this.players[team];
    if (!p?.alive) return 'Your house has fallen.';
    if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x >= this.W || y >= this.H) return 'Mark a spot on the field.';
    const ago = this.time - (p.flareT ?? -1e9);
    if (ago < SIGNAL.cool) return `Your last signal was ${Math.floor(ago)} s ago; signal again in ${Math.ceil(SIGNAL.cool - ago)} s.`;
    if (!this.flareTo(team).length) return 'You have no allies to signal and lead no coalition. Seal an alliance or call a coalition on the Council first.';
    return null;
  }
  // Mark a spot for every ally: an AI ally judges it (dip.judge 'flare': at war with the foe there, not too far) and sends the soldiers it
  // can spare (answerFlare in ai.js), or says why not, in a letter; an ally the player commands is told where he is called. The mark and the
  // answering bands are kept on the house (p.flare) for the field and minimap. True when the mark was made, whatever the answers.
  flare(team, x, y, host = null) {   // (host: the ids of a rival's own war host marching on the mark, T99: drawn as its band while it marches)
    const why = this.flareWhy(team, x, y);
    if (why) { if (team === PLAYER) this.deny(team, why); return false; }
    const p = this.players[team], to = this.flareTo(team), me = team === PLAYER, coal = this.ledCoalition(team);
    // a coalition member who is no ally looks first for the coalition's foe at the mark (T70)
    const want = (a) => (coal && coal.members.includes(a) && this.rel[team][a] !== 'alliance' ? coal.against : -1);
    p.flareT = this.time; p.flares = (p.flares || 0) + 1;
    const f = p.flare = { x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, t: this.time, to, answers: [], ...(host?.length ? { host: host.slice() } : {}) };
    if (me) this.sfx('horn', x, y);
    for (const a of to) {
      const who = `${dip.leaderName(this, a)} of ${HOUSES[a].short}`;
      if (!this.players[a].ai) {   // the player is called by an ally (a rival house's war host marching)
        const foe = this.flareFoe(team, x, y, [team, a], a, want(a)), both = foe >= 0 && this.rel[a][foe] === 'war';
        // T99: a war host marching on a foe of you both says where, with the spot and a ping, and a fighter of yours there in time is thanked (joinsDue)
        const text = both
          ? `${dip.leaderName(this, team)} of ${HOUSES[team].short}: "My host marches on ${HOUSES[foe].short}. Join us at the mark on your map." Men of yours there within ${Math.round(SIGNAL.march / 60)} minutes will be thanked.`
          : `${dip.leaderName(this, team)} of ${HOUSES[team].short} calls you to the mark on your map${foe >= 0 ? ` against ${HOUSES[foe].short}` : ''}.`;
        dip.record(this, team, a, 'flare', text, 'note'); this.letters[0].at = { x: f.x, y: f.y };
        if (both) p.joins = [...(p.joins || []).filter((r) => r.to !== a), { to: a, foe, x: f.x, y: f.y, t: this.time }];
        if (a === PLAYER) this.log(PLAYER, text, 'info', f, both ? { ping: true } : null);
        continue;
      }
      const foe = this.flareFoe(team, x, y, [team, a], a, want(a)), j = dip.judge(this, 'flare', team, a, { foe, x, y });
      const ans = j.ok ? answerFlare(this, a, x, y) : { ids: [], why: j.why };
      if (ans.ids.length) {
        f.answers.push({ team: a, ids: ans.ids, foe });
        this.opinionShift(team, a, SIGNAL.thanks, 'answered our call');
        const text = `${who} sends ${ans.ids.length} soldier${ans.ids.length === 1 ? '' : 's'} against ${HOUSES[foe].short} at the mark.`;
        dip.record(this, a, team, 'flare', text, 'accepted'); this.log(me ? PLAYER : -1, text, me ? 'good' : 'info');
      } else {
        const text = j.ok ? `${who} ${ans.why}.` : `${who} will not come: ${j.why}`;
        dip.record(this, a, team, 'flare', text, 'declined'); if (me) this.log(PLAYER, text, 'warn');
      }
    }
    return true;
  }

  // T94: a besieged house calls its allies, once a camp (breakSiege, when its men shelter before a camp too strong to break). An AI ally at
  // war with the besiegers and not itself shut in by a siege sends the soldiers it can spare to the camp (dip.judge 'flare' and answerFlare,
  // the signal's rules, the reach RELIEF.call); the player, if an ally, gets a letter naming the camp and the town with a Go there in the
  // Council and the log, and the camp is marked on his map as an ally's signal. Returns the answers [{ team, ids }].
  callRelief(team, n) {
    const p = this.players[team], to = this.alliesOf(team), foe = n.team, x = n.x, y = n.y;
    if (!p?.alive || !to.length || !this.alive(foe)) return [];
    const before = String(n.before || 'our town').replace(/^your /, 'our ');
    const f = p.flare = { x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, t: this.time, to, answers: [], siege: true };
    const lord = `${dip.leaderName(this, team)} of ${HOUSES[team].short}`;
    for (const a of to) {
      if (!this.players[a].ai) {
        const text = `${lord}: "${HOUSES[foe].short} lays siege to ${before}; their camp is too strong for us to break. Come to our relief, friend." The camp is marked on your map; ${Math.round(RELIEF.late / 60)} minutes to send men there, or it will be remembered.`;
        dip.record(this, team, a, 'siege', text, 'note'); this.letters[0].at = { x: f.x, y: f.y };
        if (n.id != null) (p.relief ||= []).push({ to: a, camp: n.id, x: f.x, y: f.y, t: this.time, before, able: this.militaryOf(a).filter((u) => this.fighter(u)).length >= SIGNAL.min + SIGNAL.keep });   // T95: remembered, and judged in RELIEF.late s
        if (a === PLAYER) { this.log(PLAYER, text, 'warn', f, { ping: true }); this.sfx('horn', x, y); }
        continue;
      }
      const who = `${dip.leaderName(this, a)} of ${HOUSES[a].short}`, seat = this.seatOf(a);
      let j = dip.judge(this, 'flare', team, a, { foe, x, y });
      if (j.ok && this.players[a].siegeHold != null) j = { ok: false, why: `${who} is shut in by a siege of his own` };
      else if (j.ok && seat && Math.hypot(seat.x - x, seat.y - y) > RELIEF.call * this.W) j = { ok: false, why: `${who}: "${before[0].toUpperCase() + before.slice(1)} is too far from my halls."` };
      const ans = j.ok ? answerFlare(this, a, x, y) : { ids: [], why: j.why };
      if (ans.ids.length) {
        f.answers.push({ team: a, ids: ans.ids, foe });
        this.opinionShift(team, a, SIGNAL.thanks, 'came to break a siege');
        dip.record(this, a, team, 'flare', `${who} sends ${ans.ids.length} soldier${ans.ids.length === 1 ? '' : 's'} to break the siege of ${before} by ${HOUSES[foe].short}.`, 'accepted');
      } else dip.record(this, a, team, 'flare', j.ok ? `${who} ${ans.why}.` : `${who} cannot break the siege of ${before}: ${j.why}`, 'declined');
    }
    return f.answers.map((a) => ({ team: a.team, ids: a.ids }));
  }

  // T95: an ally the house called to a siege (callRelief) that had the men to come (SIGNAL.min + SIGNAL.keep fighters when called) and has
  // none of its fighters within RELIEF.near of the camp RELIEF.late s later, while the camp still stands and the two are still allied, has
  // left it to the siege: the caller loses RELIEF.left opinion of it ('left us to the siege', shown on the Council) and writes to say so.
  // One who came is thanked; a camp gone (burnt, struck) or a broken alliance ends the call without a word. Every tick; few calls are open.
  reliefDue() {
    for (const p of this.players) {
      if (!p.relief?.length) continue;
      p.relief = p.relief.filter((r) => {
        const c = this.camps.find((x) => x.id === r.camp);
        if (!p.alive || !c || !this.players[r.to]?.alive || this.rel[p.team][r.to] !== 'alliance') return false;
        if (this.unitsNear(r.x, r.y, RELIEF.near).some((u) => u.team === r.to && u.hp > 0 && !u.inside && this.fighter(u) && Math.hypot(u.x - r.x, u.y - r.y) <= RELIEF.near)) {
          this.opinionShift(p.team, r.to, SIGNAL.thanks, 'came to break a siege'); return false;
        }
        if (this.time - r.t < RELIEF.late) return true;
        if (r.able) {
          this.opinionShift(p.team, r.to, -RELIEF.left, 'left us to the siege');
          const text = `${dip.leaderName(this, p.team)} of ${HOUSES[p.team].short}: "We called you to break the siege of ${r.before} and you sent no one. It will be remembered."`;
          dip.record(this, p.team, r.to, 'siege', text, 'note'); this.letters[0].at = { x: r.x, y: r.y };
          if (r.to === PLAYER) this.log(PLAYER, text, 'warn', r);
        }
        return false;
      });
    }
  }

  // T99: an ally whose war host called a house it commands (the player) to its attack (flare, p.joins) thanks it, SIGNAL.thanks opinion
  // 'joined our attack', once, when a fighter of that house stands within SIGNAL.r of the mark (in the open) within SIGNAL.march s while
  // both are still at war with the foe there and still bound to each other. Not coming costs nothing: an attack is not a siege (T95).
  joinsDue() {
    for (const p of this.players) {
      if (!p.joins?.length) continue;
      p.joins = p.joins.filter((r) => {
        const q = this.players[r.to];
        if (!p.alive || !q?.alive || this.time - r.t > SIGNAL.march || !this.flareTo(p.team).includes(r.to) || this.rel[p.team][r.foe] !== 'war' || this.rel[r.to][r.foe] !== 'war') return false;
        if (!this.unitsNear(r.x, r.y, SIGNAL.r).some((u) => u.team === r.to && u.hp > 0 && !u.inside && this.fighter(u) && Math.hypot(u.x - r.x, u.y - r.y) <= SIGNAL.r)) return true;
        this.opinionShift(p.team, r.to, SIGNAL.thanks, 'joined our attack');
        if (r.to === PLAYER) this.log(PLAYER, `${dip.leaderName(this, p.team)} of ${HOUSES[p.team].short} thanks you for joining the attack on ${HOUSES[r.foe].short}.`, 'good', r);
        return false;
      });
    }
  }

  // The signals the player sees (drawn on the field and minimap, never read by the rules): his own, and his allies' that called him; each
  // { team, x, y, age, bands: [{ team, x, y }] }, a band being the middle of an answering ally's soldiers still marching to the mark.
  shownFlares(viewer = PLAYER) {
    const out = [];
    for (const p of this.players) {
      const f = p.flare; if (!f || !p.alive) continue;
      if (p.team !== viewer && !(f.to || []).includes(viewer)) continue;
      const age = this.time - f.t; if (age < 0 || age > Math.max(SIGNAL.show, SIGNAL.march)) continue;
      const bands = [];
      for (const a of [...(f.answers || []), ...(f.host?.length ? [{ team: p.team, ids: f.host }] : [])]) {   // (the caller's own host too, T99)
        const us = a.ids.map((id) => this.byId.get(id)).filter((u) => u && u.hp > 0 && u.team === a.team && !u.inside && u.task.type === 'amove' && Math.hypot(u.task.x - f.x, u.task.y - f.y) < SIGNAL.r);
        if (us.length) bands.push({ team: a.team, n: us.length, x: us.reduce((s, u) => s + u.x, 0) / us.length, y: us.reduce((s, u) => s + u.y, 0) / us.length });
      }
      if (age > SIGNAL.show && !bands.length) continue;
      out.push({ team: p.team, x: f.x, y: f.y, age, bands });
    }
    return out;
  }

  // ---- science: learning and research ----------------------------------------------------------------------------------
  hasTech(team, key) {
    const p = this.players?.[team]; if (!p) return false;
    if (!p.tech) { p.tech = {}; ['husbandry', 'masonry', 'drill'].slice(0, p.sci || 0).forEach((k) => { p.tech[k] = true; }); }   // old saves: levels became the first three techs
    return !!p.tech[key];
  }
  learnRate(team) {
    let r = 0;
    for (const b of this.kindB(team, 'academy')) if (b.team === team && b.kind === 'academy' && b.built >= 1 && b.hp > 0) r += LEARNING.academy + LEARNING.scholar * (b.scholars || 0);
    for (const v of this.villages) if (v.owner === team && v.kind === 'abbey') r += LEARNING.abbey;
    return r;
  }
  // why `key` cannot be researched now (null when it can)
  researchBlock(team, key) {
    const p = this.players[team], t = TECH[key];
    if (!t) return 'No such research.';
    if (this.hasTech(team, key)) return 'Already known.';
    if (!this.hasBuilding(team, 'academy')) return 'Needs an Academy.';
    const miss = t.needs.filter((k) => !this.hasTech(team, k)); if (miss.length) return `Needs ${miss.map((k) => TECH[k].label).join(' and ')} first.`;
    if (p.research === key) return 'Under way.';
    if ((t.cost.silver || 0) > (p.silver || 0)) return `Needs ${t.cost.silver} silver.`;
    return null;
  }
  // choose what the academies study next (silver is paid now; it comes back if the research is changed before it is done)
  startResearch(team, key) {
    const p = this.players[team], why = this.researchBlock(team, key);
    if (why) { if (team === PLAYER) this.log(PLAYER, why, 'warn'); return false; }
    if (p.research && TECH[p.research].cost.silver) p.silver += TECH[p.research].cost.silver;
    p.silver -= TECH[key].cost.silver || 0; p.research = key;
    if (team === PLAYER) this.log(PLAYER, `Your academies turn to ${TECH[key].label}.`, 'info');
    return true;
  }
  updateScience(p, dt) {
    p.learnRate = this.learnRate(p.team);
    if (!p.tech) this.hasTech(p.team, 'husbandry');
    p.learning = Math.min(LEARNING.cap, (p.learning || 0) + p.learnRate * dt);
    const key = p.research; if (!key) return;
    if (p.learning < TECH[key].cost.learning) return;
    p.learning -= TECH[key].cost.learning; p.tech[key] = true; p.research = null; p.sci = Object.keys(p.tech).length;
    this.log(p.team === PLAYER ? PLAYER : -1, `${p.name}'s academy masters ${TECH[key].label}.${p.team === PLAYER ? ' ' + TECH[key].info : ''}`, p.team === PLAYER ? 'good' : 'info');
  }
  // ---- the Armoury: weapons and armour into the stockpile; soldiers take up the best they can use ---------------------------
  craftBlock(team, b, item) {
    const g = GEAR[item], p = this.players[team];
    if (!g) return 'Nothing of that kind is made here.';
    if (!b || b.team !== team || b.kind !== 'armoury' || b.built < 1 || b.hp <= 0) return 'Needs a finished Armoury.';
    if (!this.hasTech(team, g.tech)) return `Research ${TECH[g.tech].label} first.`;
    if ((b.craft || []).length >= CRAFT_QUEUE) return 'The armoury is busy: wait for the work in hand.';
    if (!this.canAfford(team, g.cost)) return this.shortfall(team, g.cost);
    return null;
  }
  craft(team, buildingId, item) {
    const b = this.byId.get(buildingId), why = this.craftBlock(team, b, item);
    if (why) { if (team === PLAYER) this.log(PLAYER, why, 'warn'); return false; }
    this.pay(team, GEAR[item].cost); (b.craft ||= []).push({ item, t: 0 });
    return true;
  }
  uncraft(team, buildingId, index) {
    const b = this.byId.get(buildingId); if (!b || b.team !== team || !b.craft?.[index]) return false;
    const [q] = b.craft.splice(index, 1), p = this.players[team];
    for (const k in GEAR[q.item].cost) p[k] = (p[k] || 0) + GEAR[q.item].cost[k];
    return true;
  }
  tickArmoury(b, dt) {
    const q = b.craft?.[0]; if (!q) return;
    q.t += dt;
    if (q.t >= GEAR[q.item].time) { b.craft.shift(); const p = this.players[b.team]; (p.gear ||= {})[q.item] = (p.gear[q.item] || 0) + 1; }
  }
  // a person's full health from scratch (for a change of kind): their kind, trait, rank, deeds and the Drill research; kit is added by equip()
  maxHpFor(u) {
    let hp = UNITS[u.kind].hp * (u.hpMul || 1) * (1 + RANK_BONUS.hp * (u.rank || 0));
    if (this.hasTech(u.team, 'drill') && u.kind !== 'serf' && u.kind !== 'camel') hp *= 1.15;
    for (const d of u.deeds || []) hp *= 1 + (DEEDS[d]?.hp || 0);
    return Math.round(hp);
  }
  gearOf(u, slot) { const k = u.gear?.[slot]; return k ? GEAR[k] : null; }
  rangeOf(u) { return UNITS[u.kind].range + (this.gearOf(u, 'weapon')?.range || 0); }
  cdOf(u) { return UNITS[u.kind].cd + (this.gearOf(u, 'weapon')?.cd || 0); }
  // take up the best kit in the stockpile for each slot (better tier than what is carried), handing the old kit back
  equip(u) {
    const p = this.players[u.team]; if (!p || !['footman', 'bowman', 'knight'].includes(u.kind)) return false;
    let changed = false;
    for (const slot of ['weapon', 'armour']) {
      const cur = this.gearOf(u, slot), best = GEAR_KEYS.filter((k) => GEAR[k].slot === slot && GEAR[k].for.includes(u.kind) && (p.gear?.[k] || 0) > 0 && GEAR[k].tier > (cur?.tier || 0)).sort((a, c) => GEAR[c].tier - GEAR[a].tier)[0];
      if (!best) continue;
      const was = u.gear?.[slot]; p.gear[best]--; if (was) p.gear[was] = (p.gear[was] || 0) + 1;
      (u.gear ||= {})[slot] = best; changed = true;
      if (slot === 'armour') {
        const oldMul = 1 + (was ? GEAR[was].hp || 0 : 0), newMul = 1 + (GEAR[best].hp || 0), ratio = u.hp / u.maxHp;
        u.maxHp = Math.round((u.maxHp / oldMul) * newMul); u.hp = Math.max(1, u.maxHp * ratio);
        u.speed = (u.speed ?? UNITS[u.kind].speed) - (was ? GEAR[was].spd || 0 : 0) + (GEAR[best].spd || 0);
      }
    }
    return changed;
  }
  // soldiers idle near an Armoury swap up; Medicine lets idle soldiers mend
  updateGear(dt) {
    this._refitT = (this._refitT || 0) - dt;
    const refit = this._refitT <= 0; if (refit) this._refitT = REFIT.every;
    const arm = refit ? this.buildings.filter((b) => b.kind === 'armoury' && b.built >= 1 && b.hp > 0) : [];
    for (const u of this.units) {
      if (u.hp <= 0) continue;
      if (u.inside) {   // a garrison in a keep or barracks is fitted from the stockpile, if the house has an armoury
        if (refit && arm.some((b) => b.team === u.team)) { const h = this.byId.get(u.inside); if (h && h.type === 'building' && (h.kind === 'keep' || h.kind === 'barracks')) this.equip(u); }
        continue;
      }
      if (u.task.type !== 'idle') continue;
      if (refit && arm.length && arm.some((b) => b.team === u.team && Math.hypot(b.x - u.x, b.y - u.y) <= REFIT.r)) this.equip(u);
      if (u.hp < u.maxHp && this.powerOf(u) > 0 && this.hasTech(u.team, 'medicine') && this.time - (u.engagedT ?? -1e9) > MEDICINE.quiet) u.hp = Math.min(u.maxHp, u.hp + MEDICINE.heal * dt);
    }
  }
  // ---- pulling down a building of your own: those inside step out; DEMOLISH.built of the cost comes back (DEMOLISH.site while it is still a site)
  demolish(team, id) {
    const b = this.byId.get(id);
    if (!b || b.type !== 'building' || b.team !== team || b.hp <= 0) return false;
    const back = b.built >= 1 ? DEMOLISH.built : DEMOLISH.site, p = this.players[team], cost = BUILDINGS[b.kind]?.cost || {};
    for (const k in cost) if (cost[k]) p[k] = (p[k] || 0) + Math.floor(cost[k] * back);
    for (const q of b.craft || []) for (const k in GEAR[q.item].cost) p[k] = (p[k] || 0) + GEAR[q.item].cost[k];   // kit ordered but not made: its goods come back
    b.craft = [];
    this.ejectAll(b); b.hp = 0; this._stance = {};
    if (team === PLAYER) this.log(PLAYER, `Your ${BUILDINGS[b.kind].label.toLowerCase()} is pulled down (${Math.round(back * 100)}% of its cost recovered).`, 'info');
    this.cleanup();
    return true;
  }
  // ---- tavern: random wanderers for hire; keep: levy villagers and drill soldiers ----------------------------
  rollWanderer(roster = []) {
    if (this.roll() < FARLAND_CHANCE && !roster.some((w) => w && w.far)) {   // a traveller from a land with no house in the valley
      const keys = Object.keys(FARLANDS), far = keys[Math.floor(this.roll() * keys.length)], f = FARLANDS[far], pool = FAR_NAMES[far];
      const name = `${pool.first[Math.floor(this.roll() * pool.first.length)]} ${pool.by[Math.floor(this.roll() * pool.by.length)]}`;
      return { name, trait: 'veteran', far, cost: { food: 20, wood: 0, gold: f.cost } };
    }
    const keys = Object.keys(TRAITS);
    const trait = keys[Math.floor(this.roll() * keys.length)], t = TRAITS[trait];
    const name = WANDERER_NAMES[Math.floor(this.roll() * WANDERER_NAMES.length)];
    return { name, trait, cost: { food: 15, wood: 0, gold: t.cost } };
  }
  newRoster() { const r = []; for (let i = 0; i < TAVERN_ROSTER; i++) r.push(this.rollWanderer(r)); return r; }
  hire(team, buildingId, index) {
    const b = this.byId.get(buildingId), say = (m) => { if (team === PLAYER) this.log(team, m, 'warn'); return null; };
    if (!b || b.team !== team || b.kind !== 'tavern' || b.built < 1 || b.hp <= 0 || !b.roster?.[index]) return null;
    const w = b.roster[index];
    if (!this.canAfford(team, w.cost)) return say(this.shortfall(team, w.cost, ' to hire'));
    if (this.popUsed(team) + 1 > this.popCap(team)) return say('Population capped: raise cottages.');
    this.pay(team, w.cost);
    const u = this.addUnit('recruit', team, b.x + (this.roll() - 0.5) * 1.2, b.ty + b.size + 0.7);
    this.applyTrait(u, w.trait, w.far); u.name = w.name; u.from = b.id;
    b.roster[index] = null; b.roster[index] = this.rollWanderer(b.roster);
    if (b.rally) this.cmdMove([u], b.rally.x, b.rally.y);
    if (team === PLAYER) this.log(team, w.far ? `${w.name}, a ${FARLANDS[w.far].label.toLowerCase()} from ${FARLANDS[w.far].land}, joins your banner.` : `${w.name} the ${TRAITS[w.trait].label.toLowerCase()} joins your banner.`, 'good');
    return u;
  }
  applyTrait(u, trait, far = null) {
    const f = far ? FARLANDS[far] : null, t = f || TRAITS[trait] || TRAITS.green, st = UNITS[u.kind];
    if ((trait === 'veteran' || f) && !(u.rank > 0)) { u.rank = 1; u.xp = RANKS[1].xp; }
    u.trait = f ? null : trait; u.hpMul = t.hp; u.dmgAdd = t.dmg; u.spdAdd = t.spd;
    if (f) { u.far = far; u.origin = f.land; }
    u.maxHp = Math.round(st.hp * t.hp); u.hp = u.maxHp; u.speed = st.speed + t.spd;
  }
  // ---- mercenary companies (T78): hired whole at a tavern for coin, paid dear while they serve, gone (or turned) when the coin runs out ----
  // u.merc = the company's key on each of its men; a company serves one house at a time in the valley; p.mercT: no new company before then.
  companyHeldBy(k) { const u = this.units.find((x) => x.merc === k && x.hp > 0); return u ? u.team : -1; }
  companiesOf(team) { const out = []; for (const u of this.units) if (u.merc && u.team === team && u.hp > 0 && !out.includes(u.merc)) out.push(u.merc); return out; }
  mercsOf(team, k = null) { return this.units.filter((u) => u.merc && u.team === team && u.hp > 0 && (!k || u.merc === k)); }
  mercWage(team) { let w = 0; for (const u of this.units) if (u.merc && u.team === team && u.hp > 0) w += (WAGE[u.kind] || 0) * MERC.wage; return w; }   // coin a second
  mercWhy(team, b, k) {
    const p = this.players[team], c = MERC[k];
    if (!c || !MERC.order.includes(k)) return 'No such company.';
    if (!p || !b || b.type !== 'building' || b.kind !== 'tavern' || b.team !== team || b.hp <= 0 || b.built < 1) return 'A company is hired at a finished tavern of yours.';
    const held = this.companyHeldBy(k);
    if (held === team) return `The ${c.label} already serve you.`;
    if (held >= 0) return `The ${c.label} are in the pay of ${this.known[team]?.[held] ? HOUSES[held].short : 'another house'}.${this.rel[team]?.[held] === 'war' ? ' At war, they can be bought over: see their card or the Council.' : ''}`;
    const mine = this.companiesOf(team); if (mine.length >= MERC.max) return `The ${MERC[mine[0]].label} already serve you: ${MERC.max === 1 ? 'one company' : MERC.max + ' companies'} at a time.`;
    const wait = (p.mercT || 0) - this.time; if (wait > 0) return `No other captain will treat with you yet: ${Math.ceil(wait)} s.`;
    if (p.broke) return 'No company signs on with a house that cannot pay its soldiers.';
    if ((p.gold || 0) < c.cost) return this.shortfall(team, { gold: c.cost }, ` for the ${c.label}`);
    return null;
  }
  hireCompany(team, buildingId, k) {
    const b = this.byId.get(buildingId), why = this.mercWhy(team, b, k);
    if (why) { if (team === PLAYER) this.diploNote = why; return false; }
    const p = this.players[team], c = MERC[k], men = [];
    p.gold -= c.cost; p.spent += c.cost; p.mercT = this.time + MERC.cool; p.mercsHired = (p.mercsHired || 0) + 1;
    b.garrison ||= [];
    for (const kind of Object.keys(c.mix)) for (let i = 0; i < c.mix[kind]; i++) {
      const u = this.addUnit(kind, team, b.x, b.y);
      this.eject(u, b);   // (on the open ring round the tavern, the least crowded tile first)
      this.applyTrait(u, 'veteran'); u.merc = k; u.from = b.id;
      u.name = `${WANDERER_NAMES[Math.floor(this.roll() * WANDERER_NAMES.length)]} of the ${c.label}`;
      men.push(u);
    }
    if (b.rally) this.cmdMove(men, b.rally.x, b.rally.y);
    if (team === PLAYER) { this.log(PLAYER, `The ${c.label} sign on: ${men.length} men for ${c.cost} coin and ${Math.round(this.mercWage(team) * 60)} coin a minute while they serve.`, 'good'); this.sfx('coin', b.x, b.y); }
    else if (this.known[PLAYER]?.[team]) this.log(-1, `${p.name} has hired the ${c.label}.`, 'info');
    return true;
  }
  // a house pays off its own company (T-159): the men take a last week's wage (MERC.payoff seconds of it) and march off down the road
  payoffWhy(team, k) {
    const c = MERC[k]; if (!c || !MERC.order.includes(k)) return 'No such company.';
    if (this.companyHeldBy(k) !== team) return `The ${c.label} do not serve you.`;
    const due = this.payoffDue(team, k);
    if ((this.players[team].gold || 0) < due) return this.shortfall(team, { gold: due }, ` to pay off the ${c.label}`);
    return null;
  }
  payoffDue(team, k) { return Math.ceil(this.mercsOf(team, k).reduce((a, u) => a + (WAGE[u.kind] || 0) * MERC.wage, 0) * MERC.payoff); }
  payoffCompany(team, k) {
    const why = this.payoffWhy(team, k);
    if (why) { if (team === PLAYER) this.diploNote = why; return false; }
    const p = this.players[team], due = this.payoffDue(team, k);
    p.gold -= due; p.spent += due;
    const n = this.turnCompany(k, team, -1);
    if (team === PLAYER) this.log(PLAYER, `The ${MERC[k].label} take their last ${due} coin and march off down the road: ${n} men, their wage off your purse.`, 'info');
    else if (this.known[PLAYER]?.[team]) this.log(-1, `${p.name} has paid off the ${MERC[k].label}.`, 'info');
    return true;
  }
  // ---- buying a foe's company over (T79) ----
  buyPrice(k) { return Math.round((MERC[k]?.cost || 0) * MERC.buy / 10) * 10; }
  // has `team` had one of company k's men in sight within MERC.seen seconds? (fog-honest: noted by updateMercs)
  companySeen(team, k) { const at = this.mercSeen?.[team]?.[k]; return at != null && this.time - at <= MERC.seen; }
  // does company k stand by its paymaster? (a man within MERC.near tiles of a building or village of his)
  companyNear(k) {
    const men = this.mercsOf(this.companyHeldBy(k), k); if (!men.length) return false;
    const t = men[0].team, R = MERC.near;
    for (const u of men) {
      for (const b of this.buildings) if (b.team === t && b.hp > 0 && Math.abs(b.x - u.x) <= R && Math.abs(b.y - u.y) <= R && Math.hypot(b.x - u.x, b.y - u.y) <= R) return true;
      for (const v of this.villages) if (v.owner === t && Math.hypot(v.x - u.x, v.y - u.y) <= R) return true;
    }
    return false;
  }
  // why company k will not come over to `team`, or null: its paymaster must be at war with `team`, the company seen, the price in hand,
  // and the paymaster neither near it nor paying well
  buyWhy(team, k) {
    const p = this.players[team], c = MERC[k];
    if (!c || !MERC.order.includes(k)) return 'No such company.';
    if (!p?.alive) return 'Your house has fallen.';
    const held = this.companyHeldBy(k);
    if (held === team) return `The ${c.label} already serve you.`;
    if (held < 0) return `The ${c.label} serve nobody: hire them at a tavern of yours.`;
    const who = this.known[team]?.[held] ? HOUSES[held].short : 'their paymaster';
    if (this.rel[team]?.[held] !== 'war') return `The ${c.label} serve ${who}, and you are not at war with ${who}.`;
    if (!this.companySeen(team, k)) return `Your eyes have not found the ${c.label} lately: a man of theirs must have been in sight within ${Math.round(MERC.seen / 60)} minutes.`;
    const mine = this.companiesOf(team); if (mine.length >= MERC.max) return `The ${MERC[mine[0]].label} already serve you: ${MERC.max === 1 ? 'one company' : MERC.max + ' companies'} at a time.`;
    const wait = (p.mercT || 0) - this.time; if (wait > 0) return `No other captain will treat with you yet: ${Math.ceil(wait)} s.`;
    if (p.broke) return 'No company signs on with a house that cannot pay its soldiers.';
    const price = this.buyPrice(k); if ((p.gold || 0) < price) return this.shortfall(team, { gold: price }, ` to buy the ${c.label}`);
    const q = this.players[held];
    if ((q.gold || 0) >= this.mercWage(held) * MERC.loyal && this.companyNear(k)) return `The ${c.label} stand by ${who}: paid well and near their paymaster's lands. Catch them far afield, or empty ${who}'s purse.`;
    return null;
  }
  buyCompany(team, k) {
    const why = this.buyWhy(team, k);
    if (why) { if (team === PLAYER) this.diploNote = why; return false; }
    const p = this.players[team], c = MERC[k], from = this.companyHeldBy(k), q = this.players[from], price = this.buyPrice(k);
    p.gold -= price; p.spent += price; p.mercsBought = (p.mercsBought || 0) + 1;
    const n = this.turnCompany(k, from, team);
    if (team === PLAYER) { this.log(PLAYER, `The ${c.label} take your ${price} coin and turn on ${q.name}: ${n} men, ${Math.round(this.mercWage(team) * 60)} coin a minute while they serve.`, 'good'); this.sfx('coin', this.mercsOf(team, k)[0]?.x, this.mercsOf(team, k)[0]?.y); }
    else if (from === PLAYER) this.log(PLAYER, `${p.name} has bought the ${c.label} from under you: ${n} men now fight for them.`, 'bad');
    else if (this.known[PLAYER]?.[team] || this.known[PLAYER]?.[from]) this.log(-1, `${p.name} has bought the ${c.label} away from ${q.name}.`, 'info');
    return true;
  }
  // company k's men change sides from `from` to `to` (or leave the board when to < 0); returns how many went
  turnCompany(k, from, to) {
    const men = this.mercsOf(from, k);
    for (const u of men) {
      if (u.inside != null) this.eject(u, this.byId.get(u.inside));
      if (to < 0) { u.hp = 0; continue; }
      u.team = to; u.task = { type: 'idle' }; u.path = []; u.route = null; u.queue = null; u.captain = false; u.parked = false; u.from = null;
    }
    if (to >= 0) { this._ug = null; this.players[to].mercT = this.time + MERC.cool; }
    return men.length;
  }
  // what each house has seen of the others' companies lately (T79), looked at with the fog
  noteCompanies() {
    if ((this._mercSeenT || 0) > this.time) return;
    this._mercSeenT = this.time + 1;
    const men = this.units.filter((u) => u.merc && u.hp > 0 && u.inside == null);   // (a man inside a building is not seen)
    if (!men.length) return;
    this.mercSeen ||= {};
    for (const p of this.players) {
      if (!p.alive) continue;
      for (const u of men) if (u.team !== p.team && this.canSee(p.team, u.x, u.y)) (this.mercSeen[p.team] ||= {})[u.merc] = this.time;
    }
  }
  // a broke paymaster loses his company at once: to the nearest house at war with him that has none, else off down the road
  updateMercs() {
    this.noteCompanies();
    for (const p of this.players) {
      if (p.alive && !p.broke) continue;
      for (const k of this.companiesOf(p.team)) {
        const men = this.mercsOf(p.team, k), c = MERC[k], at = men[0];
        const foes = this.players.filter((q) => q.alive && q.team !== p.team && this.rel[p.team]?.[q.team] === 'war' && !this.companiesOf(q.team).length).map((q) => ({ q, s: this.seatOf(q.team) })).filter((o) => o.s);
        foes.sort((a, b) => Math.hypot(a.s.x - at.x, a.s.y - at.y) - Math.hypot(b.s.x - at.x, b.s.y - at.y) || a.q.team - b.q.team);
        const to = p.alive ? foes[0]?.q : null;
        this.turnCompany(k, p.team, to ? to.team : -1);
        const said = to ? `The ${c.label}, unpaid, sell their swords to ${to.name}.` : `The ${c.label}, unpaid, march off down the road.`;
        if (p.team === PLAYER) this.log(PLAYER, said, 'bad');
        else if (to?.team === PLAYER) this.log(PLAYER, `The ${c.label}, unpaid by ${p.name}, come over to you: their wage is yours now.`, 'good');
        else if (this.known[PLAYER]?.[p.team]) this.log(-1, said, 'info');
      }
    }
  }
  // ---- characters: far-landers' gifts, deeds and captains ---------------------------------------------------
  // the far-landers and captains whose presence works on the folk around them, gathered once a tick
  updateAuras() {
    const a = this._aura = { physician: [], drill: [], caravan: [], envoy: [], captain: [] };
    for (const u of this.units) {
      if (u.hp <= 0) continue;
      if (u.captain) a.captain.push(u);
      if (!u.far) continue;
      if (u.far === 'greek') a.physician.push(u); else if (u.far === 'han') a.drill.push(u); else if (u.far === 'moor') a.caravan.push(u); else if (u.far === 'aksum') a.envoy.push(u);
    }
  }
  auraNear(list, u, r) {
    for (const o of this._aura?.[list] || []) {
      if (o === u || o.team !== u.team || o.hp <= 0) continue;
      const h = o.inside ? this.byId.get(o.inside) : o; if (h && Math.hypot(u.x - h.x, u.y - h.y) <= r) return o;
    }
    return null;
  }
  captainNear(u) { return !u.captain && SOLDIER.has(u.kind) && !!this.auraNear('captain', u, CAPTAIN.aura); }
  // damage multiplier from a soldier's own gifts and deeds against target t (null: an ordinary foot soldier)
  charMul(u, t) {
    let m = 1;
    for (const d of u.deeds || []) m += (DEEDS[d]?.dmg || 0) + (t && t.type === 'building' ? DEEDS[d]?.bld || 0 : 0);
    if (u.far === 'norse') m += PERK.berserk * Math.max(0, 1 - u.hp / u.maxHp);
    if (u.far === 'rus' && t && t.type === 'unit' && (t.kind === 'knight' || t.kind === 'king' || SIEGE.has(t.kind))) m += PERK.breaker;
    if (u.far === 'nihon' && t && t.type === 'unit' && (t.rank || 0) >= 1) m += PERK.duel;
    if (this.captainNear(u)) m += CAPTAIN.dmg;
    return m;
  }
  // the damage a unit's panel shows: its plain blow, every standing bonus counted (unit counters, T59, are a row of their own on the card)
  shownDamage(u) {
    const s = UNITS[u.kind], p = this.players[u.team]; if (!s || !s.dmg || !p) return 0;
    let d = (s.dmg + (u.dmgAdd || 0)) * (1 + RANK_BONUS.dmg * (u.rank || 0));
    if (this.kingNear(u)) d *= 1 + KING.dmg;
    if (p.leaderless) d *= KING.leaderless;
    if (this.steadied(u)) d *= 1 + WARCRY.dmg;
    if (p.broke) d *= BROKE.fight;
    d *= this.charMul(u, null);
    d += this.gearOf(u, 'weapon')?.dmg || 0;
    const forge = this.hasBuilding(u.team, 'forge'), arms = p.arms || 0;
    if (forge && (u.kind === 'footman' || u.kind === 'knight')) d += 3 + arms * 1.5;
    if (forge && u.kind === 'bowman') d += 2 + arms;
    return d;
  }
  earnDeed(u, key) {
    if (!u || u.hp <= 0 || !DEEDS[key] || (u.deeds ||= []).includes(key)) return;
    u.deeds.push(key);
    if (key !== 'blooded') { const f = this.battleWith(u); if (f && f.deeds.length < 12) f.deeds.push({ id: u.id, team: u.team, name: u.name ? shortName(u.name) : UNITS[u.kind].label, deed: key }); }
    const hp = DEEDS[key].hp; if (hp) { const old = u.maxHp; u.maxHp = Math.round(old * (1 + hp)); u.hp += u.maxHp - old; }
    if (u.team === PLAYER && key !== 'blooded') this.log(PLAYER, `${u.name ? shortName(u.name) : UNITS[u.kind].label} is now called ${DEEDS[key].label}.`, 'good');
  }
  // a rated soldier (Elite or better) may be given command; captains lift the soldiers around them
  appoint(team, id) {
    const u = this.byId.get(id), say = (m) => { if (team === PLAYER) this.log(team, m, 'warn'); return false; };
    if (!u || u.team !== team || u.hp <= 0 || u.captain || !SOLDIER.has(u.kind) || u.kind === 'king') return false;
    if ((u.rank || 0) < CAPTAIN.minRank) return say(`Only an ${RANKS[CAPTAIN.minRank].label} or better can lead.`);
    if (this.units.filter((x) => x.team === team && x.captain && x.hp > 0).length >= CAPTAIN.max) return say(`A house may have ${CAPTAIN.max} captains.`);
    if (!this.canAfford(team, CAPTAIN.cost)) return say('Not enough coin to commission a captain.');
    this.pay(team, CAPTAIN.cost); u.captain = true;
    if (team === PLAYER) this.log(PLAYER, `${u.name ? shortName(u.name) : 'A soldier'} is made captain.`, 'good');
    return true;
  }
  // a recruit may be sent out as a spy (for a fee); spies right-click villages to infiltrate and sway their loyalty
  assignRole(team, ids, role) {
    if (role !== 'spy') return false;
    let n = 0;
    for (const id of ids || []) {
      const u = this.byId.get(id);
      if (!u || u.team !== team || u.kind !== 'recruit' || u.hp <= 0) continue;
      const fee = { food: 0, wood: 0, gold: SPY_FEE };
      if (!this.canAfford(team, fee)) { if (team === PLAYER) this.log(team, `A spy costs ${SPY_FEE} coin.`, 'warn'); break; }
      this.pay(team, fee);
      const st = UNITS.spy, ratio = u.hp / u.maxHp;
      u.kind = 'spy'; u.gear = null; u.maxHp = this.maxHpFor(u); u.hp = Math.max(1, u.maxHp * ratio); u.speed = st.speed + (u.spdAdd || 0);
      if (u.inside) { const t = this.byId.get(u.inside); if (t) this.eject(u, t); }
      n++;
    }
    return n > 0;
  }
  // A family sets out for another village: they walk the roads, add their number on arrival and carry word of their lord.
  sendWanderers(v) {
    if (v.pop < WANDER.minPop && !(v.hunger && v.pop >= 3)) return;
    const cands = this.villages.filter((o) => o !== v && o.pop < o.popMax - 1 && Math.hypot(o.x - v.x, o.y - v.y) <= WANDER.range)
      .sort((a, b) => ((b.stores.food || 0) - Math.hypot(b.x - v.x, b.y - v.y) * 0.8) - ((a.stores.food || 0) - Math.hypot(a.x - v.x, a.y - v.y) * 0.8));
    const to = cands[Math.floor(this.roll() * Math.min(3, cands.length))];
    if (!to) return;
    const path = this.findPath(Math.floor(v.x), v.ty + v.size, Math.floor(to.x), to.ty + to.size);
    if (!path || !path.length) return;
    const n = v.pop >= 9 ? 2 : 1;
    v.pop -= n;
    this.wanderers.push({ id: this.nid(), from: v.id, to: to.id, n, team: v.owner, x: v.x, y: v.ty + v.size + 0.4, path, face: 1 });
  }
  updateWanderers(dt) {
    for (const w of this.wanderers) {
      let step = WANDER.speed * dt;
      if (this.fordShut && w.path.length) {   // spring floods (T81): folk on the road wait at the bank (one already wading wades on)
        const ford = (x, y) => this.terrain[Math.floor(y) * this.W + Math.floor(x)] === T_FORD;
        if (!ford(w.x, w.y) && ford(w.path[0][0], w.path[0][1])) continue;
      }
      while (step > 0 && w.path.length) {
        const [px, py] = w.path[0], dx = px - w.x, dy = py - w.y, d = Math.hypot(dx, dy);
        if (d <= step) { w.x = px; w.y = py; w.path.shift(); step -= d; if (d > 0.001) w.face = dx >= 0 ? 1 : -1; } else { w.x += (dx / d) * step; w.y += (dy / d) * step; w.face = dx >= 0 ? 1 : -1; step = 0; }
      }
      if (w.path.length) continue;
      w.done = true;
      const to = this.byId.get(w.to), from = this.byId.get(w.from);
      if (!to) continue;
      to.pop = Math.min(to.popMax, to.pop + w.n);
      if (w.team >= 0 && to.owner !== w.team && !this.isEnemy(w.team, to.owner)) {          // word of their lord spreads
        const old = (to.news || (to.news = [])).find((q) => q.team === w.team);
        if (old) old.t = WANDER.newsTime; else to.news.push({ team: w.team, amt: WANDER.newsPull, t: WANDER.newsTime });
      }
      if (to.owner >= 0 && w.team !== to.owner) to.loyalty = Math.max(0, to.loyalty - WANDER.unrest);   // strangers unsettle a held village
      const mine = [to.owner, w.team].includes(PLAYER);
      if (mine && from) this.log(PLAYER, `Folk of ${from.name} move to ${to.name}${w.team >= 0 && w.team !== to.owner ? `, speaking well of ${HOUSES[w.team].short}` : ''}.`, 'info');
    }
    this.wanderers = this.wanderers.filter((w) => !w.done);
  }

  // a village you hold sends one of its folk out as a serf (needs grain and a free place in your population)
  settle(team, villageId) {
    const v = this.byId.get(villageId), p = this.players[team], say = (m) => { if (team === PLAYER) this.log(team, m, 'warn'); return false; };
    if (!v || v.type !== 'village' || v.owner !== team) return say('Only a village you hold can send settlers.');
    if (v.pop < 4) return say(`${v.name} is too small to spare anyone.`);
    if (p.food < SETTLE_FOOD) return say(`Settlers need ${SETTLE_FOOD} grain for the road.`);
    if (this.popUsed(team) + 1 > this.popCap(team) + 0) return say('Population capped: raise cottages.');
    p.food -= SETTLE_FOOD; v.pop -= 1;
    const u = this.addUnit('serf', team, v.x - 0.5 + (this.roll() - 0.5), v.ty + v.size + 0.7);
    u.origin = v.name;
    if (team === PLAYER) this.log(team, `${shortName(u.name)} leaves ${v.name} as a settler (${Math.floor(v.pop)} folk remain).`, 'info');
    return true;
  }
  // a finished Village site turns into a living village of the house: a few settlers who grow to fifty
  foundVillage(b) {
    const team = b.team, list = FOUNDED[HOUSES[team].faction] || FOUNDED.british, used = new Set(this.villages.map((v) => v.name));
    const name = list.find((n) => !used.has(n)) || `${list[0]} ${this.villages.length}`;
    b.hp = 0; b.founded = true;
    const ore = this.depositsNear(b.x, b.y, FOUND.campR), camp = ore.length > 0;   // raised beside ore: a mining camp, its folk dig from the first day
    const v = this.addVillage({ kind: camp ? 'mine' : 'hamlet', name, tx: b.tx, ty: b.ty });
    v.owner = team; this._vOwn = null; v.lean = team; v.loyalty = FOUND.loyalty; v.founded = true;
    v.pop = camp ? FOUND.campPop : FOUND.pop; v.popMax = FOUND.max; v.stores = { food: 70, wood: 10, gold: 10 };
    v.protection = v.maxProtection = 260; v.hp = v.maxHp = 260;
    if (team === PLAYER) this.log(PLAYER, camp ? `${name} is founded as a mining camp beside ${[...new Set(ore.map((n) => GOOD_LABEL[n.kind].toLowerCase()))].join(', ')}: raise a mine on the deposit and its folk will dig.` : `${name} is founded. Its folk will grow to ${FOUND.max}: draft them as serfs, miners or soldiers.`, 'good');
    return v;
  }
  // villagers leave a village you hold to work (serf), dig (mine) or fight (soldier)
  draft(team, villageId, n, role) {
    const v = this.byId.get(villageId), p = this.players[team], say = (m) => { if (team === PLAYER) this.log(team, m, 'warn'); return 0; };
    if (!v || v.type !== 'village' || v.owner !== team) return say('Only a village you hold can send its folk out.');
    n = Math.max(1, Math.min(n | 0 || 1, Math.floor(v.pop) - DRAFT.minLeft));
    if (Math.floor(v.pop) - DRAFT.minLeft < 1) return say(`${v.name} is too small to spare anyone.`);
    if (role === 'mine') return say('Mines are worked by the folk of nearby villages. Raise a mine within reach of a village.');
    const soldier = role === 'soldier', foodEach = soldier ? DRAFT.soldierFood : role === 'mine' ? DRAFT.mineFood : SETTLE_FOOD, goldEach = 0;
    if (soldier) {   // villagers are armed one at a time and fight as villagers do; soldiers proper come from a barracks or a keep's drill
      const wait = (v.armAt ?? -1e9) + DRAFT.armEvery - this.time;
      if (wait > 0) return say(`${v.name} can arm another villager in ${Math.ceil(wait)}s.`);
      n = 1; v.armAt = this.time;
    }
    let made = 0;
    for (let i = 0; i < n; i++) {
      if (p.food < foodEach) { say(`The road needs ${foodEach} grain a head.`); break; }
      if (p.gold < goldEach) { say('Arms for a footman cost coin.'); break; }
      if (this.popUsed(team) + 1 > this.popCap(team) + 1) { say('Population capped: raise cottages.'); break; }
      p.food -= foodEach; p.gold -= goldEach; v.pop -= 1;
      const x = v.x - 1.2 + i * 0.7, y = v.ty + v.size + 0.7;
      const u = this.addUnit(soldier ? 'recruit' : 'serf', team, x, y);
      u.origin = v.name; made++;
    }
    if (made && team === PLAYER) this.log(team, `${made} ${soldier ? 'villager takes up a spear (no match for a soldier: drill them in a keep)' : role === 'mine' ? 'miners leave' : 'settlers leave'} ${v.name} (${Math.floor(v.pop)} folk remain).`, 'info');
    return made;
  }
  // the spoils of a sack: most of the stores, and survivors who take service
  plunder(v, team) {
    const p = this.players[team], got = {};
    for (const k in v.stores) {
      const amt = Math.floor((v.stores[k] || 0) * SACK.stores);
      if (amt < 1) continue;
      v.stores[k] -= amt; got[k] = amt;
      if (k === 'gold') this.earn(team, 'loot', amt); else p[k] = (p[k] || 0) + amt;
    }
    const fort = v.kind === 'hillfort' || v.kind === 'inn';
    let ns = Math.floor(v.pop * (fort ? 0.4 : SACK.soldiers)), nw = Math.floor(v.pop * SACK.serfs);
    const room = Math.max(0, this.popCap(team) + 4 - this.popUsed(team));
    ns = Math.min(ns, room); nw = Math.min(nw, Math.max(0, room - ns));
    for (let i = 0; i < ns + nw; i++) {
      const u = this.addUnit(i < ns ? 'recruit' : 'serf', team, v.x - 1.5 + (i % 5) * 0.7, v.ty + v.size + 0.8 + Math.floor(i / 5) * 0.6);
      u.origin = v.name; v.pop -= 1;
    }
    const goods = Object.entries(got).filter(([, n]) => n >= 1).map(([k, n]) => `${n} ${GOOD_LABEL[k]?.toLowerCase() || k}`).join(', ');
    return { got, serfs: nw, soldiers: ns, text: `${goods ? `Spoils: ${goods}. ` : ''}${nw} serfs and ${ns} soldiers of ${v.name} take service.` };
  }
  setLevy(team, buildingId, villageId) {
    const b = this.byId.get(buildingId), v = this.byId.get(villageId);
    if (!b || b.team !== team || b.kind !== 'keep' || b.built < 1 || !v || v.type !== 'village' || v.owner !== team) {
      if (team === PLAYER) this.log(team, 'Only a keep can levy, and only from a village you hold.', 'warn');
      return false;
    }
    b.levy = v.id; b.levyT = 0;
    if (team === PLAYER) this.log(team, `${v.name} will send villagers to the keep.`, 'info');
    return true;
  }
  drill(team, buildingId, unitId, kind) {
    const b = this.byId.get(buildingId), u = this.byId.get(unitId), d = DRILL[kind], say = (m) => { if (team === PLAYER) this.log(team, m, 'warn'); return false; };
    if (!b || b.team !== team || b.kind !== 'keep' || b.built < 1 || !u || u.inside !== b.id || !d) return false;
    if (u.kind !== 'recruit' && u.kind !== 'serf') return say('Only recruits and serfs can be drilled.');
    if (u.drilling) return say('Already training.');
    if (b.drills.length >= 4) return say('The drill yard is full.');
    if (!this.canAfford(team, d.cost)) return say(this.shortfall(team, d.cost, ' to drill'));
    this.pay(team, d.cost);
    u.drilling = true; b.drills.push({ uid: u.id, kind, t: 0 });
    return true;
  }
  tickKeep(b, dt) {
    // drills
    if (b.drills.length) {
      const q = b.drills[0], u = this.byId.get(q.uid);
      if (!u || u.hp <= 0 || u.inside !== b.id) b.drills.shift();
      else {
        q.t += dt;
        if (q.t >= DRILL[q.kind].time) {
          b.drills.shift();
          const st = UNITS[q.kind], ratio = u.hp / u.maxHp, was = u.kind;
          u.kind = q.kind; u.drilling = false; u.drilledAt = this.time;
          u.gear = null; u.maxHp = this.maxHpFor(u); u.hp = Math.max(1, u.maxHp * ratio); u.speed = st.speed + (u.spdAdd || 0); this.equip(u);
          if (b.team === PLAYER) this.log(PLAYER, `${u.name || (was === 'serf' ? 'A serf' : 'A recruit')} is drilled into a ${st.label.toLowerCase()}.`, 'good');
        }
      }
    }
    // levy: villagers walk in from the assigned village
    const v = b.levy != null ? this.byId.get(b.levy) : null;
    if (v && v.owner === b.team) {
      b.levyT = (b.levyT || 0) + dt;
      if (b.levyT >= LEVY.every) {
        const p = this.players[b.team];
        if (v.pop >= 1 && b.garrison.length < GARRISON.keep && p.food >= LEVY.food && this.popUsed(b.team) < this.popCap(b.team)) {
          b.levyT = 0; v.pop -= 1; p.food -= LEVY.food;
          const u = this.addUnit('recruit', b.team, b.x, b.y);
          u.origin = v.name; u.trait = 'green'; u.inside = b.id; b.garrison.push(u.id);
        } else if (v.pop < 1) b.levyT = LEVY.every; // wait for the village to regrow
      }
    } else if (b.levy != null) b.levy = null;
  }

  // ---- no running from a fight -------------------------------------------------------------------------
  // A fighter who has traded blows in the last few seconds with a foe still within reach cannot break off (movement, garrison and work orders
  // turn into fighting on): he finishes the foe first. Serfs, scouts, spies and camels may still run.
  locked(u) {
    if (!(this.time - (u.engagedT ?? -99) < SALLY.lockFor) || !this.ranked(u) || u.kind === 'scout' || u.inside) return false;
    // a foe who has turned away (retreating, or marching off elsewhere) no longer holds you: your men may go where they are sent
    for (const o of this.units) if (o.hp > 0 && !o.inside && o.team !== u.team && this.isEnemy(u.team, o.team) && !o.task.retreat && o.task.type !== 'move' && Math.hypot(o.x - u.x, o.y - u.y) <= SALLY.lockR) return true;
    return false;
  }
  // locked fighters among `units` turn on the nearest foe; the rest are returned
  freeOf(units) {
    const free = [];
    for (const u of units) {
      if (!this.locked(u)) { free.push(u); continue; }
      const t = this.closestEnemy(u, SALLY.lockR + 1, u.team);
      if (t) { u.task = { type: 'attack', targetId: t.id, auto: true, anchor: u.task.anchor || [u.x, u.y], then: u.task.then || (u.task.type === 'amove' ? { x: u.task.x, y: u.task.y, next: u.task.next, pace: u.task.pace, face: u.task.face, patrol: u.task.patrol } : null) }; u.path = []; u.repathT = 0; }
      if (u.team === PLAYER) this.log(PLAYER, `${u.name ? shortName(u.name) : UNITS[u.kind].label} is locked in combat and cannot break off.`, 'warn');
    }
    return free;
  }
  // Attack: fall on the nearest foe the band can see (soldiers first, then their buildings, then a village of a house we are at war with)
  cmdCharge(units) {
    const us = units.filter((u) => this.fighter(u) || u.kind === 'king'); if (!us.length) return false;
    const team = us[0].team, cx = us.reduce((a, u) => a + u.x, 0) / us.length, cy = us.reduce((a, u) => a + u.y, 0) / us.length;
    const near = (o) => Math.hypot(o.x - cx, o.y - cy);
    const foe = this.units.filter((o) => o.hp > 0 && !o.inside && this.isEnemy(team, o.team) && this.canSee(team, o.x, o.y) && near(o) < 18).sort((a, b) => near(a) - near(b))[0]
      || this.buildings.filter((b) => b.hp > 0 && b.team !== team && this.isEnemy(team, b.team) && this.canSee(team, b.x, b.y) && near(b) < 22).sort((a, b) => near(a) - near(b))[0]
      || this.villages.filter((v) => v.owner >= 0 && v.owner !== team && this.isEnemy(team, v.owner) && this.wasSeen(team, v.x, v.y) && near(v) < 22).sort((a, b) => near(a) - near(b))[0];
    if (!foe) { if (team === PLAYER) this.log(PLAYER, 'No foe in sight to attack. Use Attack-move to march out and fight what you meet.', 'info'); return false; }
    this.setStance(us, 'aggressive');
    return this.cmdAttack(us, foe);
  }
  // Retreat: off the field to the nearest keep of ours (else the seat), even out of a fight. Leaving a fight with a band is a rout (RETREAT).
  cmdRetreat(units) {
    const us = units.filter((u) => this.fighter(u) || u.kind === 'king' || u.kind === 'scout'); if (!us.length) return false;
    const team = us[0].team, cx = us.reduce((a, u) => a + u.x, 0) / us.length, cy = us.reduce((a, u) => a + u.y, 0) / us.length;
    const keep = this.kindB(team, 'keep').filter((b) => b.team === team && b.kind === 'keep' && b.built >= 1 && b.hp > 0).sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy))[0];
    const to = keep || this.seatOf(team); if (!to) return false;
    const inFight = us.filter((u) => !this.steadied(u) && (this.time - (u.engagedT ?? -99) < RETREAT.engaged || this.locked(u)));   // (men steadied by the king's war cry leave in order: no rout, T61)
    const pace = this.paceOf(us), slot = this.formSlots(us, to.x + 1, to.y + (to.size || 2) / 2 + 2, false);
    for (const u of us) { const [tx, ty] = slot.at.get(u); u.task = { type: 'move', pace, retreat: true }; u.sally = null; u.engagedT = -99; this.setPath(u, tx, ty); }   // (the lock is broken: they turn and go)
    if (inFight.length >= RETREAT.min || inFight.some((u) => u.kind === 'king')) this.rout(team);
    if (team === PLAYER && this.tutorial && !this.tutorial.done) this.tutorial.retreated = true;   // (the tutorial's Fall back lesson, T57)
    return true;
  }
  // a house's army left the field: its villages lose faith, slowly regained, and every other house smells weakness
  rout(team) {
    const p = this.players[team]; if (!p || this.time - (p.routT ?? -1e9) < RETREAT.cool) return;
    p.routT = this.time; p.routs = (p.routs || 0) + 1;
    for (const f of this.battles) if (f.sides[team] && this.time - f.t1 < BATTLE.quiet && !f.routs.includes(team)) f.routs.push(team);
    for (const v of this.villages) if (v.owner === team) v.loyalty = Math.max(0, v.loyalty * (1 - RETREAT.loyalty));
    if (team === PLAYER) this.log(PLAYER, `Your army fled the field. Your villages lose faith in you (${routWords().share} of their loyalty, slow to come back), and the other houses smell weakness.`, 'bad');
    else if (this.known[PLAYER][team]) this.log(PLAYER, `${this.players[team].name}'s army fled the field. Their villages waver.`, 'good');
  }
  // ---- battle reports (T63) -------------------------------------------------------------------------------
  // A blow between two houses (a unit or building of one struck by a unit or building of another) joins the fight under way within
  // BATTLE.r tiles of where it fell, or starts one. A fight keeps, per house, who took part (by id and class), its dead and their worth,
  // buildings lost and blows struck; and whose men fought steadied by a war cry, deeds earned, kings fallen, routs and villages taken.
  // With no blow for BATTLE.quiet s it is over and filed in battleLog (the last BATTLE.keep). Panels only: no rule ever reads them.
  battleAt(x, y) { let best = null, bd = BATTLE.r; for (const f of this.battles) { const d = Math.hypot(f.x - x, f.y - y); if (d <= bd) { bd = d; best = f; } } return best; }
  battleWith(u) { return u && u.team >= 0 ? this.battles.find((f) => f.sides[u.team]?.men[u.id]) || null : null; }
  noteBlow(t, by, byTeam) {
    const tt = t.type === 'unit' || t.type === 'building' ? t.team : -1;
    if (!(tt >= 0) || !(byTeam >= 0) || tt === byTeam || !this.players[tt] || !this.players[byTeam]) return null;
    let f = this.battleAt(t.x, t.y);
    if (!f) { f = { id: this.nextBattle++, x: t.x, y: t.y, sx: 0, sy: 0, n: 0, t0: this.time, t1: this.time, sides: {}, cries: [], deeds: [], kings: [], routs: [], villages: [], falls: [] }; this.battles.push(f); }
    f.n++; f.sx += t.x; f.sy += t.y; f.x = f.sx / f.n; f.y = f.sy / f.n; f.t1 = this.time;
    const side = (team) => (f.sides[team] ||= { men: {}, dead: {}, worth: 0, razed: 0, struck: 0 });
    const join = (u) => { if (u?.type !== 'unit' || !(u.team >= 0)) return; side(u.team).men[u.id] = BATTLE_CLASS(u.kind); if (this.steadied(u) && !f.cries.includes(u.team)) f.cries.push(u.team); };
    side(tt); side(byTeam).struck++; join(t); join(by);
    return f;
  }
  noteFallen(f, t) {
    const s = f.sides[t.team]; if (!s) return;
    if (t.type === 'unit') {
      const c = BATTLE_CLASS(t.kind); s.dead[c] = (s.dead[c] || 0) + 1; s.worth += Object.values(UNITS[t.kind]?.cost || {}).reduce((a, n) => a + n, 0);
      const falls = (f.falls ||= []); if (falls.length < AFTERMATH.falls) falls.push({ x: Math.round(t.x * 10) / 10, y: Math.round(t.y * 10) / 10, team: t.team, c });   // where he fell (T67: the field remembers)
    }
    else if (t.built >= 1) s.razed++;
  }
  updateBattles(dt) {
    if ((this._batT -= dt) > 0) return;
    this._batT = 1;
    for (const f of this.battles) if (this.time - f.t1 > BATTLE.quiet) this.fileBattle(f);
    this.battles = this.battles.filter((f) => this.time - f.t1 <= BATTLE.quiet);
  }
  fileBattle(f) {
    const sides = Object.keys(f.sides).map(Number).sort((a, b) => a - b).map((team) => {
      const s = f.sides[team], men = {}; let hurt = 0, n = 0;
      for (const id in s.men) { const c = s.men[id]; men[c] = (men[c] || 0) + 1; n++; const u = this.byId.get(+id); if (u && u.hp > 0 && u.hp < u.maxHp - 0.5) hurt++; }
      return { team, n, men, dead: { ...s.dead }, worth: s.worth, hurt, razed: s.razed, struck: s.struck };
    });
    const fallen = sides.reduce((a, s) => a + s.razed + Object.values(s.dead).reduce((x, k) => x + k, 0), 0);
    if (f.n < BATTLE.minBlows && !fallen) return null;
    const r = { id: f.id, x: Math.round(f.x * 10) / 10, y: Math.round(f.y * 10) / 10, t0: f.t0, t1: f.t1, blows: f.n, sides, cries: [...f.cries], deeds: f.deeds.map((d) => ({ ...d })), kings: f.kings.map((k) => ({ ...k })), routs: [...f.routs], villages: f.villages.map((v) => ({ ...v })), falls: (f.falls || []).map((x) => ({ ...x })),
      wars: sides.flatMap((x, i) => sides.slice(i + 1).filter((y) => this.rel[x.team][y.team] === 'war').map((y) => this.warKey(x.team, y.team))) };   // who was at war with whom when it ended (T-136: an ally in the fight is not a foe)
    this.battleLog.push(r);
    if (this.battleLog.length > BATTLE.keep) this.battleLog.shift();
    this.bookBattle(r);
    this.victoryNeeds(r);
    return r;
  }
  // ---- the war book (T71) ---------------------------------------------------------------------------------
  // One record per war under way, keyed by the pair (lower team first): when it began, who declared it, the battles between the two
  // (each side's dead, their worth and buildings lost), villages each took from the other and kings each lost. Panels, and the
  // peace terms through warLoss (T72).
  warKey(a, b) { return a < b ? `${a}>${b}` : `${b}>${a}`; }
  warOf(a, b) { return this.warBook[this.warKey(a, b)] || null; }
  openWar(a, b) {
    const k = this.warKey(a, b); if (this.warBook[k]) return this.warBook[k];
    return (this.warBook[k] = { a: Math.min(a, b), b: Math.max(a, b), by: a, t0: this.time, bat: [], vil: {}, kings: {} });
  }
  closeWar(a, b, how) {
    const k = this.warKey(a, b), w = this.warBook[k]; if (!w) return;
    delete this.warBook[k]; w.t1 = this.time; w.how = how;
    this.warsPast.push(w); if (this.warsPast.length > WAR_BOOK.keep) this.warsPast.shift();
  }
  bookBattle(r) {
    for (let i = 0; i < r.sides.length; i++) for (let j = i + 1; j < r.sides.length; j++) {
      const x = r.sides[i], y = r.sides[j], w = this.warOf(x.team, y.team); if (!w) continue;
      const d = {}, wo = {}, rz = {};
      for (const s of [x, y]) { d[s.team] = Object.values(s.dead).reduce((a, n) => a + n, 0); wo[s.team] = s.worth; rz[s.team] = s.razed; }
      w.bat.push({ id: r.id, t: r.t0, x: r.x, y: r.y, d, w: wo, r: rz }); if (w.bat.length > WAR_BOOK.battles) w.bat.shift();
    }
  }
  bookVillage(to, from) { const w = from >= 0 && to >= 0 && this.warOf(to, from); if (w) w.vil[to] = (w.vil[to] || 0) + 1; }
  bookKing(team, byTeam) { const w = byTeam >= 0 && this.warOf(team, byTeam); if (w) w.kings[team] = (w.kings[team] || 0) + 1; }
  // ---- peace terms: a village ceded (T72) ------------------------------------------------------------------------
  // What each side of the war between a and b has lost so far, from the war book: { [a]: n, [b]: n } (CEDE weights, as the war overview's verdict).
  warLoss(a, b) {
    const w = this.warOf(a, b), L = { [a]: 0, [b]: 0 }; if (!w) return L;
    for (const e of w.bat) for (const t of [a, b]) L[t] += (e.w[t] || 0) + (e.r[t] || 0) * CEDE.razed;
    for (const [t, o] of [[a, b], [b, a]]) L[t] += (w.vil[o] || 0) * CEDE.village + (w.kings[t] || 0) * CEDE.king;
    return L;
  }
  // The village `from` would give up to `to`: its held village nearest `to`'s seat (or king), never its own seat, never its last village.
  cedeable(from, to, named = null) {
    const held = this.vOwn(from); if (held.length < 2) return null;
    if (named != null) { const v = held.find((x) => x.id === named && x.home !== from); if (v) return v; }   // the village a letter named, while it is still theirs to give
    const at = this.seatOf(to) || this.kingOf(to); if (!at) return null;
    let best = null, bd = Infinity;
    for (const v of held) { if (v.home === from) continue; const d = Math.hypot(v.x - at.x, v.y - at.y); if (d < bd || (d === bd && v.id < best.id)) { bd = d; best = v; } }
    return best;
  }
  // has the war between w and l gone clearly w's way? (l lost at least CEDE.floor, and CEDE.lead times what w did)
  warWonBy(w, l) { const L = this.warLoss(w, l); return L[l] >= CEDE.floor && L[l] >= L[w] * CEDE.lead; }
  cedeWorth(v) { return v ? Math.round(CEDE.worth + (v.pop || 0) * CEDE.perPop) : 0; }
  // 'peace', 'peace and 120 coin', 'peace and Dunmore' (the village a would give, or b): for envoys' and offers' words
  termsText(a, b, coin = 0, cede = -1) {
    const v = cede >= 0 ? this.cedeable(cede, cede === a ? b : a) : null;
    const parts = [coin ? `${coin} coin` : '', v ? `${v.name}${cede === a ? '' : ` (theirs)`}` : ''].filter(Boolean);
    return parts.length ? `peace and ${parts.join(' and ')}` : 'peace';
  }
  // Would AI house b give a village to a for peace? Only when the war has gone clearly against it, or it is worn out. Returns '' or why not.
  cedeRefusal(b, a) {
    const v = this.cedeable(b, a), B = this.players[b].name;
    if (!v) return `${B} has no village it could give up.`;
    const L = this.warLoss(a, b);
    if (this.warWonBy(a, b)) return '';
    if (dip.stance(this, b, a).peace >= CEDE.weary) return '';
    return `${B} will not give up ${v.name}: the war has not gone that badly for them (they lost ${Math.round(L[b])}, you ${Math.round(L[a])}; they yield a village at ${CEDE.lead} times your losses).`;
  }
  // The peace's village changes hands with its town (the submit rules), as agreed: no grudge for a taking.
  cedeVillage(from, to, named = null) {
    const v = this.cedeable(from, to, named); if (!v) return null;
    this.submit(v, to, 'cede');
    return v;
  }
  cmdMove(units, x, y, queue = false) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
    const pace = this.paceOf(units), slot = this.formSlots(units, x, y, queue), face = slot.face;
    // Shift: a march under way takes the spot as its next leg; the others go there now
    units = this.freeOf(queue ? units.filter((u) => !this.queueLeg(u, slot.at.get(u), face, false)) : units);
    units.forEach((u) => {
      const [tx, ty] = slot.at.get(u);
      u.task = { type: 'move', pace, face }; u.sally = null; if (u.kind === 'camel') u.parked = true;   // sent by hand: it waits there until given work
      this.setPath(u, tx, ty);
    });
    return true;
  }
  // ---- formations (T02) ----------------------------------------------------------------------------------
  // The formation a group marches in: the one most of its members are set to (ties go to the first in FORMATIONS), else mass.
  formOf(units) {
    const n = {}; for (const u of units) { const f = FORMATIONS.includes(u.form) ? u.form : 'mass'; n[f] = (n[f] || 0) + 1; }
    return FORMATIONS.reduce((best, f) => ((n[f] || 0) > (n[best] || 0) ? f : best), 'mass');
  }
  setFormation(units, form) {
    if (!FORMATIONS.includes(form) || !units.length) return false;
    for (const u of units) u.form = form;
    return true;
  }
  // Where each member of a group stands at the end of a march to (x, y), and the way they face (the line of march).
  // Mass and loose keep the order the group was given in (mass is exactly the old knot); line and box put the fighters in front or outside.
  formSlots(units, x, y, queue = false, dir = null) {
    const form = this.formOf(units), at = new Map(), n = units.length;
    if (!dir) {   // from where the group is (or, for a Shift-queued leg, where its march will end) to the spot
      let ox = 0, oy = 0;
      for (const u of units) { const [ex, ey] = queue ? this.marchEnd(u) : [u.x, u.y]; ox += ex; oy += ey; }
      dir = [x - ox / Math.max(1, n), y - oy / Math.max(1, n)];
    }
    const m = Math.hypot(dir[0], dir[1]), fx = m > 0.3 ? dir[0] / m : 1, fy = m > 0.3 ? dir[1] / m : 0, face = [Math.round(fx * 100) / 100, Math.round(fy * 100) / 100];
    if (form === 'mass' || form === 'loose') {
      const k = FORMATION[form];
      units.forEach((u, i) => { const [ox, oy] = SPIRAL[Math.min(i, SPIRAL.length - 1)]; at.set(u, [x + ox * k, y + oy * k]); });
      return { at, face, form };
    }
    const role = (u) => (u.kind === 'bowman' ? 1 : this.fighter(u) || u.kind === 'king' ? 0 : 2);
    const order = units.map((u, i) => [u, i]).sort((a, b) => role(a[0]) - role(b[0]) || a[1] - b[1]).map((e) => e[0]);
    const g = FORMATION.gap, rx = -fy, ry = fx;   // across the line of march
    const put = (u, across, back) => at.set(u, [x + rx * across * g - fx * back * g, y + ry * across * g - fy * back * g]);
    if (form === 'line') {
      const cols = Math.min(n, Math.max(4, Math.ceil(Math.sqrt(n * 3))));
      let r0 = 0;   // each kind starts its own rank: fighters, then bowmen, then the rest
      for (const k of [0, 1, 2]) {
        const grp = order.filter((u) => role(u) === k);
        grp.forEach((u, i) => { const r = Math.floor(i / cols), c = i % cols, len = Math.min(cols, grp.length - r * cols); put(u, c - (len - 1) / 2, r0 + r); });
        r0 += Math.ceil(grp.length / cols);
      }
    } else {   // box: the outermost cells of a square first, so the first in order (the fighters) stand on its edge
      const side = Math.ceil(Math.sqrt(n)), h = (side - 1) / 2, cells = [];
      for (let j = 0; j < side; j++) for (let i = 0; i < side; i++) cells.push([i - h, j - h]);
      cells.sort((a, b) => Math.max(Math.abs(b[0]), Math.abs(b[1])) - Math.max(Math.abs(a[0]), Math.abs(a[1])));   // a stable sort: ties keep grid order
      order.forEach((u, i) => put(u, cells[i][0], cells[i][1] + h));
    }
    return { at, face, form };
  }
  // The player picks a formation: the group keeps it for its next marches, and those standing idle form up in it where they stand,
  // facing the way they last marched.
  formUp(units, form) {
    if (!this.setFormation(units, form)) return false;
    const idle = units.filter((u) => u.task.type === 'idle' && !u.inside && !u.drilling && u.kind !== 'camel');
    if (idle.length > 1) {
      const cx = idle.reduce((a, u) => a + u.x, 0) / idle.length, cy = idle.reduce((a, u) => a + u.y, 0) / idle.length;
      const slot = this.formSlots(idle, cx, cy, false, idle.find((u) => u.task.face)?.task.face || [1, 0]);
      for (const u of idle) { const [tx, ty] = slot.at.get(u); u.task = { type: 'move', face: slot.face }; u.sally = null; this.setPath(u, tx, ty); }
    }
    return true;
  }
  // where a unit's march ends: the last queued leg, else the end of the path it walks, else where it stands
  marchEnd(u) {
    const k = u.task.type, tail = k === 'move' || k === 'amove' ? u.task : k === 'attack' ? u.task.then : null;
    const q = tail?.next; if (q?.length) return [q[q.length - 1].x, q[q.length - 1].y];
    if (tail && u.path.length) return u.path[u.path.length - 1];
    return [u.x, u.y];
  }
  // ---- waypoints and marching together (T02) -------------------------------------------------------------
  // A group sent together keeps together: every member walks at the slowest one's pace (a lone unit, or a group all of one speed, has none).
  paceOf(units) {
    const sp = units.filter((u) => u.kind !== 'camel').map((u) => u.speed ?? UNITS[u.kind].speed);
    return sp.length > 1 && Math.min(...sp) < Math.max(...sp) ? Math.min(...sp) : null;
  }
  // Shift-click adds a leg to a march, an attack-move, or the attack-move a fight broke into; up to WAYPOINTS legs wait their turn.
  // Each member keeps its place in the group (the same spiral offset as a fresh order). False if the unit has no march to add to.
  queueLeg(u, [x, y], face, fight) {
    const k = u.task.type, tail = k === 'move' || k === 'amove' ? u.task : k === 'attack' && u.task.then ? u.task.then : null;
    if (!tail) return false;
    tail.next ||= [];
    if (tail.next.length < WAYPOINTS) tail.next.push({ x, y, a: !!fight && this.fighter(u), f: face });
    return true;
  }
  // a leg is done: take the next one, if any (skipping any that cannot be reached). False when the march is over.
  nextLeg(u) {
    const q = u.task.next, pace = u.task.pace ?? null;
    while (q?.length) {
      const w = q.shift();
      u.task = w.a && this.fighter(u) ? { type: 'amove', x: w.x, y: w.y, next: q, pace, face: w.f } : { type: 'move', next: q, pace, face: w.f };
      if (w.a) u.aggroT = 0;
      if (this.setPath(u, w.x, w.y)) return true;
    }
    return false;
  }
  // Attack-move: march to (x, y), turning on any foe met on the way and walking on once it is dealt with. Those who do not fight just walk.
  cmdAttackMove(units, x, y, queue = false) {
    if (!units.length || !Number.isFinite(x) || !Number.isFinite(y)) return false;
    const pace = this.paceOf(units), slot = this.formSlots(units, x, y, queue), face = slot.face;
    units = this.freeOf(queue ? units.filter((u) => !this.queueLeg(u, slot.at.get(u), face, true)) : units);
    units.forEach((u) => {
      const [tx, ty] = slot.at.get(u);
      if (!this.fighter(u)) { this.cmdMove([u], tx, ty); if (pace) u.task.pace = pace; u.task.face = face; return; }
      u.task = { type: 'amove', x: tx, y: ty, pace, face }; u.sally = null; u.aggroT = 0;
      this.setPath(u, tx, ty);
    });
    return true;
  }
  // ---- patrol (T39): attack-move legs that loop -----------------------------------------------------------
  // Soldiers walk from where they stand to (x, y) and back again for ever, fighting what they meet and walking on (as in AoE II).
  // Shift adds a post to the round of those already patrolling (up to WAYPOINTS posts); each keeps its place in the group at every post.
  // Those who do not fight are simply sent there. False if nobody could be sent.
  patrolOf(u) { return u.task.type === 'amove' ? u.task.patrol : u.task.type === 'attack' ? u.task.then?.patrol : null; }
  cmdPatrol(units, x, y, queue = false) {
    if (!units.length || !Number.isFinite(x) || !Number.isFinite(y)) return false;
    const pace = this.paceOf(units), slot = this.formSlots(units, x, y, false);
    let fresh = units;
    if (queue) fresh = units.filter((u) => { const pt = this.patrolOf(u); if (!pt) return true; if (pt.pts.length < WAYPOINTS) pt.pts.push(slot.at.get(u).map((v) => Math.round(v * 100) / 100)); return false; });
    fresh = this.freeOf(fresh);
    for (const u of fresh) {
      const [tx, ty] = slot.at.get(u);
      if (!this.fighter(u)) { this.cmdMove([u], tx, ty); continue; }
      u.task = { type: 'amove', x: tx, y: ty, pace, face: null, patrol: { pts: [[Math.round(u.x * 100) / 100, Math.round(u.y * 100) / 100], [tx, ty]], i: 1 } };
      u.sally = null; u.aggroT = 0;
      if (!this.setPath(u, tx, ty)) u.task = { type: 'idle' };
    }
    return true;
  }
  // a patroller reached its post: on to the next one round the loop (skipping any that cannot be reached). False if none can be.
  nextPost(u) {
    const pt = u.task.patrol; if (!pt?.pts?.length) return false;
    for (let k = 0; k < pt.pts.length; k++) {
      pt.i = (pt.i + 1) % pt.pts.length;
      const [px, py] = pt.pts[pt.i];
      if (Math.hypot(px - u.x, py - u.y) < 0.6) continue;
      u.task.x = px; u.task.y = py; u.task.next = null;
      if (this.setPath(u, px, py)) return true;
    }
    return false;
  }
  // ---- explore (T45): a scout maps the valley on his own -------------------------------------------------------------------
  // He rides to the nearest unseen ground he can reach, then the next, keeping clear of foes, until nothing is left or he is given
  // another order. Only scouts explore (AoE IV). False if none of these could set out.
  cmdExplore(units) {
    let any = false;
    for (const u of this.freeOf(units.filter((x) => x.kind === 'scout' && !x.inside))) {
      u.task = { type: 'explore', x: u.x, y: u.y, lookT: 0 }; u.path = []; u.sally = null;
      if (this.exploreNext(u)) any = true;
      else { u.task = { type: 'idle' }; if (u.team === PLAYER) this.log(PLAYER, `${u.name ? 'Scout ' + shortName(u.name) : 'Your scout'} finds no unseen ground he can reach.`, 'info'); }
    }
    return any;
  }
  // where foes of `team` are known to stand: its war rivals' folk and buildings in sight now, and buildings remembered from before (T44)
  foesKnown(team) {
    const out = [];
    for (const u of this.units) if (u.hp > 0 && !u.inside && this.isEnemy(team, u.team) && this.canSee(team, u.x, u.y)) out.push(u.x, u.y);
    if (!this.fogOn) { for (const b of this.buildings) if (b.hp > 0 && this.isEnemy(team, b.team)) out.push(b.x, b.y); return out; }
    for (const b of this.buildings) if (b.hp > 0 && this.isEnemy(team, b.team) && this.seesFoot(team, b)) out.push(b.x, b.y);
    const m = this.mem[team] || {};
    for (const k in m) if (this.isEnemy(team, m[k].team) && !this.seesFoot(team, m[k])) out.push(m[k].x, m[k].y);
    return out;
  }
  // choose the explorer's next goal: the unseen sample places he can reach, away from foes and other explorers' goals, nearest first
  exploreNext(u) {
    if (!this.fogOn) return false;
    const { W, H, walk } = this, seen = this.seen[u.team], S = EXPLORE.step, comp = this.walkComp();
    const here = comp[Math.floor(u.y) * W + Math.floor(u.x)];
    const foes = this.foesKnown(u.team), others = this.units.filter((o) => o !== u && o.team === u.team && o.hp > 0 && o.task.type === 'explore');
    const cands = [];
    for (let y = S >> 1; y < H; y += S) for (let x = S >> 1; x < W; x += S) {
      const i = y * W + x;
      if (seen[i] || !walk[i] || (here && comp[i] !== here)) continue;
      let bad = false;
      for (let k = 0; k < foes.length && !bad; k += 2) if (Math.hypot(foes[k] - x, foes[k + 1] - y) < EXPLORE.foe) bad = true;
      for (const o of others) if (!bad && Math.hypot(o.task.x - x, o.task.y - y) < EXPLORE.apart) bad = true;
      if (!bad) cands.push([x + 0.5, y + 0.5, Math.hypot(x + 0.5 - u.x, y + 0.5 - u.y)]);
    }
    cands.sort((a, b) => a[2] - b[2]);
    while (cands.length) {
      const k = Math.floor(this.roll() * Math.min(EXPLORE.pick, cands.length)), [x, y] = cands.splice(k, 1)[0];
      if (this.setPath(u, x, y)) { u.task.x = x; u.task.y = y; u.task.lookT = EXPLORE.look; return true; }
    }
    return false;
  }
  doExplore(u, dt) {
    u.task.lookT = (u.task.lookT ?? 0) - dt;
    let again = !u.path.length;
    if (!again && u.task.lookT <= 0) {
      u.task.lookT = EXPLORE.look;
      if (this.wasSeen(u.team, u.task.x, u.task.y)) again = true;   // seen on the way: on to the next unseen place
      else { const f = this.foesKnown(u.team); for (let k = 0; k < f.length; k += 2) if (Math.hypot(f[k] - u.task.x, f[k + 1] - u.task.y) < EXPLORE.foe || Math.hypot(f[k] - u.x, f[k + 1] - u.y) < EXPLORE.foe * 0.6) { again = true; break; } }
    }
    if (again && !this.exploreNext(u)) {
      u.task = { type: 'idle' }; u.path = [];
      if (u.team === PLAYER) this.log(PLAYER, `${u.name ? 'Scout ' + shortName(u.name) : 'Your scout'} has explored all the ground he can safely reach.`, 'info');
      return;
    }
    this.follow(u, dt);
  }
  // who may pick fights of their own (stances and attack-move apply to them)
  fighter(u) { return u.kind !== 'serf' && u.kind !== 'scholar' && u.kind !== 'spy' && u.kind !== 'camel' && this.powerOf(u) > 0; }
  stanceOf(u) { return STANCES.includes(u.stance) ? u.stance : 'aggressive'; }
  setStance(units, stance) {
    if (!STANCES.includes(stance)) return false;
    units = units.filter((u) => this.fighter(u) || u.kind === 'king');
    for (const u of units) {
      u.stance = stance;
      if (u.task.type === 'attack' && u.task.auto && stance === 'passive') { u.task = { type: 'idle' }; u.path = []; }   // a fight it chose itself is broken off; a fight it was ordered into is not
    }
    return units.length > 0;
  }
  // how far an idle fighter looks for a fight of its own
  acquireR(u) { return u.kind === 'king' ? 4.5 : Math.max(6.5, this.rangeOf(u) + 2); }
  // a fight is over (the foe is dead, gone or no longer a foe): walk on if it was met on an attack-move, else stand
  // a fighter battering a building or village who is struck by a foe turns on him (owner, 2026-10-16: he used to keep hitting the wall
  // and die); once that foe is dealt with he goes back to the wall (`resume`)
  turnOnAttacker(u, by) {
    if (u.type !== 'unit' || !by || by.type !== 'unit' || by.hp <= 0 || u.hp <= 0 || !this.fighter(u) || u.task.type !== 'attack') return;
    const cur = this.byId.get(u.task.targetId);
    if (!cur || cur.type === 'unit' || !this.isEnemy(u.team, by.team) || this.stanceOf(u) === 'passive') return;
    if (this.stanceOf(u) === 'hold' && distTo(u.x, u.y, by) > this.rangeOf(u) + 0.15) return;
    u.task = { type: 'attack', targetId: by.id, auto: true, resume: cur.id, then: u.task.then, anchor: u.task.anchor }; u.path = []; u.repathT = 0;
  }
  endFight(u) {
    const back = u.task.resume != null ? this.byId.get(u.task.resume) : null;   // the wall he left to deal with an attacker
    if (back && (back.type === 'village' ? back.owner !== u.team && (back.owner < 0 || this.isEnemy(u.team, back.owner)) : back.hp > 0 && this.isEnemy(u.team, back.team))) { u.task = { type: 'attack', targetId: back.id, then: u.task.then }; u.path = []; u.repathT = 0; return; }
    const th = u.task.then;
    if (th) { u.task = { type: 'amove', x: th.x, y: th.y, next: th.next, pace: th.pace ?? null, face: th.face, patrol: th.patrol }; u.aggroT = 0.45; if (!this.setPath(u, th.x, th.y) && !this.nextLeg(u) && !this.nextPost(u)) u.task = { type: 'idle' }; return; }
    u.task = { type: 'idle' }; u.path = [];
  }
  doAttackMove(u, dt) {
    if (u.engagedT != null && this.locked(u)) { this.freeOf([u]); return; }
    u.aggroT -= dt;
    if (u.aggroT <= 0) {
      u.aggroT = 0.45;
      const t = this.closestEnemy(u, this.acquireR(u), u.team);
      if (t) { u.task = { type: 'attack', targetId: t.id, auto: true, then: { x: u.task.x, y: u.task.y, next: u.task.next, pace: u.task.pace ?? null, face: u.task.face, patrol: u.task.patrol } }; u.path = []; u.repathT = 0; return; }
    }
    if (!this.follow(u, dt) && !this.nextLeg(u) && !this.nextPost(u)) u.task = { type: 'idle', face: u.task.face };
  }
  cmdAttack(units, target) {
    if (!target || !units.length) return false;
    const team = units[0].team;
    if (target.type === 'village') {
      if (target.owner === team) return false;
      if (target.owner >= 0 && this.rel[team][target.owner] !== 'war') this.setRelation(team, target.owner, 'war');
    } else if (target.team === team) return false;
    else if (this.rel[team][target.team] !== 'war') this.setRelation(team, target.team, 'war');
    for (const u of units) {
      if (u.kind === 'camel' || u.inside) continue;
      if (target.type === 'village' && (u.kind === 'serf' || u.kind === 'scholar')) continue;
      u.task = { type: 'attack', targetId: target.id };
      u.path = [];
      u.repathT = 0;
    }
    return true;
  }
  cmdInfiltrate(spies, v) {
    if (!v || v.type !== 'village') return false;
    for (const u of spies) {
      if (u.kind !== 'spy') continue;
      u.task = { type: 'infiltrate', targetId: v.id };
      this.setPathToEntity(u, v);
    }
    return true;
  }
  // put on a house's colours (or take them off: as < 0 or our own). Only houses we have met.
  disguise(units, as) {
    const spies = units.filter((u) => u.kind === 'spy'); if (!spies.length) return false;
    const team = spies[0].team, to = as == null || as < 0 || as === team ? null : +as;
    if (to != null && (!this.known[team][to] || !this.alive(to))) return false;
    for (const u of spies) { if (u.disguise !== to && u.task.type === 'infiltrateB') { u.task = { type: 'idle' }; u.path = []; } u.disguise = to; }   // (a change of coat inside would be noticed: he steps out)
    if (team === PLAYER) this.log(PLAYER, to == null ? 'Your spy wears your own colours again.' : `Your spy now wears the colours of ${HOUSES[to].short}: their soldiers will take him for one of theirs. Right-click one of their buildings to send him in.`, 'info');
    return true;
  }
  // into a building: a rival's only in its colours; one of our own to keep watch
  cmdInfiltrateB(spies, b) {
    if (!b || b.type !== 'building' || b.hp <= 0) return false;
    let ok = false;
    for (const u of spies) {
      if (u.kind !== 'spy') continue;
      if (b.team !== u.team && u.disguise !== b.team) { if (u.team === PLAYER) this.log(PLAYER, `${shortName(u.name)} would be seen at once: disguise him as ${HOUSES[b.team].short} first (Disguise, on the spy's panel).`, 'warn'); continue; }
      if (b.team !== u.team && !SPY_COVER.kinds.includes(b.kind)) { if (u.team === PLAYER) this.log(PLAYER, `There is nothing for a spy to do in a ${BUILDINGS[b.kind].label.toLowerCase()}: try their keep, barracks, market or academy.`, 'warn'); continue; }
      u.task = { type: 'infiltrateB', targetId: b.id }; this.setPathToEntity(u, b); ok = true;
    }
    return ok;
  }
  cmdGather(units, node) {
    if (!node || node.amount <= 0 || (node.covered && !this.buildings.some((b) => b.kind === 'mine' && b.hp > 0 && b.nodeIds?.includes(node.id)))) return false;   // covered by a village: out of reach (a mine's deposit is handled below)
    if (MINEABLE.includes(node.kind)) {
      const mine = this.buildings.find((b) => b.kind === 'mine' && b.hp > 0 && b.nodeIds?.includes(node.id));
      const t = units[0]?.team;
      if (mine) return mine.team === t ? this.cmdMine(units, mine) : false;
      if (node.kind !== 'gold') { // other ores need a mine; gold may also be gathered by hand
        if (t === PLAYER) this.log(t, `Raise a Mine on the ${GOOD_LABEL[node.kind].toLowerCase()} deposit, then assign serfs.`, 'warn');
        return false;
      }
    }
    const owner = units[0]?.team;
    if (owner !== undefined && !this.ruled(owner, node.x + 0.5, node.y + 0.5)) {
      if (owner === PLAYER) this.log(owner, 'Not your ground: raise a warehouse, keep or market beside it, or win a village near it, before serfs work there.', 'warn');
      return false;
    }
    for (const u of units) {
      if (u.kind !== 'serf' || u.inside) continue;
      const res = NODE_RES[node.kind];
      if (u.carry && u.carry.kind !== res) u.carry = null; // drop whatever else was in hand
      u.task = { type: 'gather', nodeId: node.id };
      this.setPath(u, node.x + 0.5, node.y + 0.5);
    }
    return true;
  }
  // ---- mines are worked by the folk of nearby villages --------------------------------------------------------
  // Every couple of seconds each finished mine takes on a crew: villagers from the villages within MINE_JOBS.r tiles that are the mine's own or
  // still independent (own villages first, then the nearest), up to MINE_MAX_WORKERS, never more than a village can spare. A mine with no
  // village in range has no workers and yields nothing.
  refreshCrews() {
    this._crewT = MINE_JOBS.refresh;
    const used = new Map(), mines = this.buildings.filter((b) => b.kind === 'mine' && b.built >= 1 && b.hp > 0).sort((a, c) => a.id - c.id);
    for (const b of this.buildings) if (b.kind === 'mine' && !(b.built >= 1 && b.hp > 0)) b._crew = null;
    for (const b of mines) {
      const near = [];
      for (const v of this.villages) {
        if (v.owner >= 0 && v.owner !== b.team) continue;   // a rival's villagers work for their own lord
        const d = Math.hypot(v.x - b.x, v.y - b.y);
        if (d <= MINE_JOBS.r) near.push({ v, d, own: v.owner === b.team });
      }
      near.sort((a, c) => (c.own - a.own) || a.d - c.d);
      let need = MINE_MAX_WORKERS; const list = [];
      for (const e of near) {
        if (!need) break;
        const camp = e.v.kind === 'mine', spare = Math.floor(Math.max(0, e.v.pop - (camp ? MINE_JOBS.campKeep : MINE_JOBS.keep)) * (camp ? MINE_JOBS.campShare : MINE_JOBS.share)) - (used.get(e.v.id) || 0);
        const n = Math.min(spare, need); if (n <= 0) continue;
        used.set(e.v.id, (used.get(e.v.id) || 0) + n); need -= n; list.push({ v: e.v, n, own: e.own });
      }
      const n = MINE_MAX_WORKERS - need, power = n ? list.reduce((s, c) => s + c.n * (c.own ? MINE_JOBS.ownBonus : MINE_JOBS.freeBonus), 0) / n : 0;
      b._crew = { n, list, power, villages: near.length };
      b.idleT = n > 0 ? 0 : (b.idleT || 0) + MINE_JOBS.refresh;   // how long it has stood with nobody to dig (the AI founds a camp beside it)
    }
    this._crewV = this.villages.length;
  }
  crewOf(b) { return b._crew || null; }
  // what a mine raised at (x, y) would have to work with: the villages (yours or independent) within reach and how many hands they could spare
  // spare: the hands a village could lend at all; free: what is left once the standing mines have taken their crews (they are crewed first, by id,
  // so a new mine only gets what they leave: T28, rivals kept raising mines beside villages whose folk all dug elsewhere)
  mineVillages(team, x, y) {
    const out = [], taken = new Map();
    for (const b of this.buildings) if (b.kind === 'mine' && b._crew && b.built >= 1 && b.hp > 0) for (const c of b._crew.list) taken.set(c.v.id, (taken.get(c.v.id) || 0) + c.n);
    for (const v of this.villages) {
      if (v.owner >= 0 && v.owner !== team) continue;
      const d = Math.hypot(v.x - x, v.y - y); if (d > MINE_JOBS.r) continue;
      const camp = v.kind === 'mine', spare = Math.floor(Math.max(0, v.pop - (camp ? MINE_JOBS.campKeep : MINE_JOBS.keep)) * (camp ? MINE_JOBS.campShare : MINE_JOBS.share));
      out.push({ v, d, own: v.owner === team, spare, free: Math.max(0, spare - (taken.get(v.id) || 0)) });
    }
    return out.sort((a, c) => (c.own - a.own) || a.d - c.d);
  }
  // 0 with no free hands in reach; otherwise the digging power a fresh mine would have (1 = independent folk, up to ownBonus for your own village)
  minePower(team, x, y) {
    let need = MINE_MAX_WORKERS, sum = 0;
    for (const e of this.mineVillages(team, x, y)) { const n = Math.min(need, e.free); sum += n * (e.own ? MINE_JOBS.ownBonus : MINE_JOBS.freeBonus); need -= n; if (!need) break; }
    const n = MINE_MAX_WORKERS - need; return n ? sum / n : 0;
  }
  minersOf(b) { return b._crew ? b._crew.n : 0; }
  cmdMine() { return false; }   // retired: folk of nearby villages work the mines on their own
  unassignMine() { return false; }
  tickMine(b, dt) {
    const c = b._crew; if (!c || !c.n) return;
    const node = b.nodeIds.map((id) => this.resources[id]).find((n) => n.amount > 0);
    if (!node) return;
    const p = this.players[b.team];
    const take = Math.min(node.amount, MINE_RATE[node.kind] * c.n * c.power * dt * (this.hasTech(p.team, 'husbandry') ? 1.1 : 1));
    node.amount -= take;
    if (node.kind === 'gold') this.earn(b.team, 'mining', take * this.haulOf(b)); else p[node.kind] += take * this.haulOf(b);
    b._dig = (b._dig || 0) + take;
    if (b._dig >= 5) { b._dig = 0; if (b.team === PLAYER) this.floaters.push({ x: b.x, y: b.y - 0.8, text: '+5', res: node.kind, age: 0 }); }
    if (node.amount <= 0) this.resAt[node.y * this.W + node.x] = -1;
  }
  // share of a mine's yield that reaches the stockpile: full near your stores, thinning with distance to the nearest one
  haulOf(b) {
    if (b._haulT === undefined || this.time - b._haulT > 5) {
      let d = 1e9;
      for (const o of this.teamB(b.team)) if (o.team === b.team && o.hp > 0 && o.built >= 1 && STORES.includes(o.kind)) d = Math.min(d, Math.hypot(o.x - b.x, o.y - b.y));
      for (const v of this.villages) if (v.owner === b.team) d = Math.min(d, Math.hypot(v.x - b.x, v.y - b.y));
      const dist = this.districtAt(b.team, b.x, b.y);
      b._haul = (d <= HAUL.free ? 1 : Math.max(HAUL.min, 1 - (1 - HAUL.min) * (d - HAUL.free) / (HAUL.far - HAUL.free))) * (dist ? 1 + 0.08 * dist.score : 1);   // short haul to a market, and a community round it, speed the ore home
      b._haulT = this.time;
    }
    return b._haul;
  }
  cmdBuild(units, b, queue = false) {
    if (b && b.type === 'building' && b.built >= 1 && b.hp > 0 && b.hp < b.maxHp) return this.cmdRepair(units, b);   // finished but damaged: mend it
    if (!b || b.type !== 'building' || b.built >= 1) return false;
    for (const u of units) {
      if (!BUILDERS[u.kind] || u.inside) continue;
      if (queue && u.task.type === 'build' && u.task.targetId !== b.id) {
        const cur = this.byId.get(u.task.targetId);
        if (cur && cur.hp > 0 && cur.built < 1) { if (!u.buildQ.includes(b.id)) u.buildQ.push(b.id); continue; }
      }
      u.buildQ = [];
      if (u.task.type === 'gather' || u.task.type === 'return') u.afterBuild = u.task.type === 'gather' ? { nodeId: u.task.nodeId } : { nodeId: u.task.resume };
      u.task = { type: 'build', targetId: b.id };
      this.setPathToEntity(u, b);
    }
    return true;
  }

  // ------------------------------------------------------------------ building, training, trade, relations
  // labels of what a house still lacks before it may raise `kind` (all of `requires`, and one of `requiresAny`)
  missingFor(team, kind) {
    const s = BUILDINGS[kind]; if (!s) return [];
    const miss = s.requires.filter((r) => !this.hasBuilding(team, r)).map((r) => BUILDINGS[r].label);
    if (s.requiresAny && !s.requiresAny.some((r) => this.hasBuilding(team, r))) miss.push(s.requiresAny.map((r) => BUILDINGS[r].label).join(' or '));
    if (s.tech && !this.hasTech(team, s.tech)) miss.push(`${TECH[s.tech].label} (research)`);
    return miss;
  }
  // ore deposits (not yet dug out) within `r` tiles of a point
  depositsNear(x, y, r) { return this.resources.filter((n) => MINEABLE.includes(n.kind) && n.amount > 0 && Math.hypot(n.x - x, n.y - y) <= r); }
  canPlace(team, kind, tx, ty) {
    const s = BUILDINGS[kind];
    if (!s || !s.cost) return { ok: false, reason: 'Unknown building' };
    { const miss = this.missingFor(team, kind); if (miss.length) return { ok: false, reason: `Needs a ${miss[0]}` }; }
    if (kind === 'village' && this.villages.filter((v) => v.owner === team && v.founded).length + this.buildings.filter((b) => b.team === team && b.kind === 'village' && b.hp > 0).length >= FOUND.limit) return { ok: false, reason: `A house may found only ${FOUND.limit} villages: win the rest` };
    if (!this.canAfford(team, s.cost)) return { ok: false, reason: this.shortfall(team, s.cost) };
    const { W, H } = this;
    if (tx < 1 || ty < 1 || tx + s.size > W - 1 || ty + s.size > H - 1) return { ok: false, reason: 'Out of bounds' };
    for (let y = ty; y < ty + s.size; y++) for (let x = tx; x < tx + s.size; x++) {
      const i = y * W + x, t = this.terrain[i];
      if (t === T_WATER || t === T_FORD) return { ok: false, reason: 'Cannot build on water' };
      if (t === T_ROCK) return { ok: false, reason: 'Solid rock: nothing can be built here' };
      if (this.block[i]) return { ok: false, reason: 'Blocked' };
      if (this.resAt[i] >= 0 && this.resources[this.resAt[i]].amount > 0) {
        const n = this.resources[this.resAt[i]];
        if (!(s.onDeposit && MINEABLE.includes(n.kind))) return { ok: false, reason: 'Blocked by resources' };
      }
    }
    if (kind === 'mine' || kind === 'village') {   // a mine and a village never stand flush against each other (the village's art spreads past its footprint)
      for (const v of this.fixedNear(this.villages, tx, ty, FIXED_REACH + s.size)) if (Math.max(tx - (v.tx + v.size), v.tx - (tx + s.size), ty - (v.ty + v.size), v.ty - (ty + s.size)) < BUILD_GAP) return { ok: false, reason: 'Too close to a village: leave a gap' };
      if (kind === 'village') for (const o of this.fixedNear(this.buildings, tx, ty, FIXED_REACH + s.size)) if (o.hp > 0 && o.kind === 'mine' && Math.max(tx - (o.tx + o.size), o.tx - (tx + s.size), ty - (o.ty + o.size), o.ty - (ty + s.size)) < BUILD_GAP) return { ok: false, reason: 'Too close to a mine: leave a gap' };
    }
    if (kind !== 'mine') {   // leave a lane between buildings: tall sprites would otherwise pile onto one another
      for (const o of this.fixedNear(this.buildings, tx, ty, FIXED_REACH + s.size)) {
        if (o.hp <= 0 || o.kind === 'mine' || Math.abs(o.tx - tx) > Math.max(s.size, o.size) + 2 || Math.abs(o.ty - ty) > Math.max(s.size, o.size) + 2) continue;   // (the larger footprint decides how far to look)
        if (Math.max(tx - (o.tx + o.size), o.tx - (tx + s.size), ty - (o.ty + o.size), o.ty - (ty + s.size)) < BUILD_GAP) return { ok: false, reason: 'Too close to another building: leave a gap' };
      }
      for (const v of this.fixedNear(this.villages, tx, ty, FIXED_REACH + s.size)) {   // a village's art spreads past its footprint: keep the same lane from it
        if (Math.abs(v.tx - tx) > Math.max(s.size, v.size) + 2 || Math.abs(v.ty - ty) > Math.max(s.size, v.size) + 2) continue;
        if (Math.max(tx - (v.tx + v.size), v.tx - (tx + s.size), ty - (v.ty + v.size), v.ty - (ty + s.size)) < BUILD_GAP) return { ok: false, reason: 'Too close to a village: leave a gap' };
      }
    }
    for (const h of this.shrines) if (Math.max(tx - (h.tx + h.size), h.tx - (tx + s.size), ty - (h.ty + h.size), h.ty - (ty + s.size)) < BUILD_GAP + 1) return { ok: false, reason: 'Too close to a sacred site: leave it room' };   // (T82: its stones and pilgrims' ground, mines too)
    for (const o of this.outlaws || []) if (o.men > 0 && Math.max(tx - o.x, o.x - (tx + s.size), ty - o.y, o.y - (ty + s.size)) < OUTLAW.keep) return { ok: false, reason: `Outlaws camp here (${this.outlawName(o)}): clear them first` };   // (T84: an empty camp may be built over)
    if (this.wallsOff(tx, ty, s.size)) return { ok: false, reason: 'Would wall off a pocket of ground' };
    if (s.onDeposit) {
      const nodes = this.depositsUnder(tx, ty, s.size);
      if (!nodes.length) return { ok: false, reason: 'A mine must stand on a mineral deposit' };
      if (nodes.some((n) => n.kind !== nodes[0].kind)) return { ok: false, reason: 'Mixed deposits: cover one kind of ore' };
    }
    // no territory: you may build wherever you have scouted (the person at the keyboard; rival houses see the whole valley)
    if (team === PLAYER && this.fogOn && !this.seen[team][Math.floor(ty + s.size / 2) * W + Math.floor(tx + s.size / 2)]) return { ok: false, reason: 'Unexplored: scout there first' };
    if (!this.units.some((u) => u.team === team && u.kind === 'serf' && u.hp > 0)) return { ok: false, reason: 'You need a serf to build' };
    return { ok: true };
  }

  // Would a footprint at (tx, ty) split the walkable ground around it into more separate pieces than before?
  // (rock, water and other buildings make pockets; units sealed inside one are stuck for good)
  wallsOff(tx, ty, size) {
    const { W, H, walk } = this;
    const ring = [];
    let inBounds = 0;
    for (let y = ty - 1; y <= ty + size; y++) for (let x = tx - 1; x <= tx + size; x++) {
      if (x > tx - 1 && x < tx + size && y > ty - 1 && y < ty + size) continue;
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      inBounds++;
      if (walk[y * W + x]) ring.push(x + y * W);
    }
    if (ring.length === inBounds || ring.length < 2) return false; // a fully open ring cannot be split
    const x0 = Math.max(0, tx - 10), x1 = Math.min(W - 1, tx + size + 9), y0 = Math.max(0, ty - 10), y1 = Math.min(H - 1, ty + size + 9);
    const inFoot = (x, y) => x >= tx && x < tx + size && y >= ty && y < ty + size;
    const comps = (blockFoot) => {
      const seen = new Set(), want = new Set(ring);
      let n = 0;
      for (const r of ring) {
        if (seen.has(r)) continue;
        n++;
        const st = [r]; seen.add(r);
        while (st.length) {
          const c = st.pop(), cx = c % W, cy = (c / W) | 0;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = cx + dx, ny = cy + dy;
            if (nx < x0 || nx > x1 || ny < y0 || ny > y1) continue;
            const ni = ny * W + nx;
            if (seen.has(ni) || !walk[ni] || (blockFoot && inFoot(nx, ny))) continue;
            seen.add(ni); st.push(ni);
          }
        }
      }
      return n;
    };
    return comps(true) > comps(false);
  }

  depositsUnder(tx, ty, size) {
    const out = [];
    for (let y = ty; y < ty + size; y++) for (let x = tx; x < tx + size; x++) {
      const k = this.resAt[y * this.W + x];
      if (k >= 0 && MINEABLE.includes(this.resources[k].kind) && this.resources[k].amount > 0) out.push(this.resources[k]);
    }
    return out;
  }
  // best footprint for a mine that covers this deposit (try each way the 2x2 can sit over it)
  mineSpot(team, node) {
    const sz = BUILDINGS.mine.size;
    let best = null, bn = -1;
    for (let oy = 0; oy < sz; oy++) for (let ox = 0; ox < sz; ox++) {
      const tx = node.x - ox, ty = node.y - oy;
      if (!this.canPlace(team, 'mine', tx, ty).ok) continue;
      const n = this.depositsUnder(tx, ty, sz).length;
      if (n > bn) { bn = n; best = [tx, ty]; }
    }
    return best;
  }

  place(team, kind, tx, ty, ids = null, nodeId = null) {
    if (kind === 'mine' && nodeId != null) { const sp = this.resources[nodeId] ? this.mineSpot(team, this.resources[nodeId]) : null; if (sp) [tx, ty] = sp; }
    const chk = this.canPlace(team, kind, tx, ty);
    if (!chk.ok) { if (team === PLAYER) this.log(team, chk.reason, 'warn'); return null; }
    const s = BUILDINGS[kind];
    this.pay(team, s.cost);
    const b = this.addBuilding(kind, team, tx, ty, false);
    for (const o of this.units) if (o.path?.some(([px, py]) => px >= tx && px < tx + s.size && py >= ty && py < ty + s.size)) {   // a route through the new site is planned again
      o.repathT = 0;
      if (o.task.type === 'move' || o.task.type === 'amove') { const [ex, ey] = o.path[o.path.length - 1]; if (!this.setPath(o, ex, ey)) o.path = []; }   // a plain march has no target to re-plan toward: re-plan to where it was going
    }
    const pl = this.players[team];
    if (this.hasTech(pl.team, 'masonry')) { b.maxHp *= 1.15; b.hp *= 1.15; } // Masonry
    if ((kind === 'keep' || kind === 'tower') && this.hasTech(pl.team, 'engineering')) { b.maxHp *= 1.25; b.hp *= 1.25; } // Engineering
    if (s.onDeposit) { b.nodeIds = this.depositsUnder(tx, ty, s.size).map((n) => n.id); b.nodeIds.forEach((id) => { this.resources[id].covered = true; }); b.ore = this.resources[b.nodeIds[0]].kind; }
    this.recomputeWalk();
    // shove anyone standing in the footprint out of it, and re-route walkers whose route crosses it
    for (const u of this.units) {
      if (u.x >= tx && u.x < tx + s.size && u.y >= ty && u.y < ty + s.size) {
        const n = this.nearestWalkable(Math.floor(u.x), Math.floor(u.y), 8);
        if (n) { u.x = n[0] + 0.5; u.y = n[1] + 0.5; this.ugMove(u); }
      }
      if (u.path.length && u.path.some(([px, py]) => px >= tx && px < tx + s.size && py >= ty && py < ty + s.size) && u.pathGoal) {
        this.setPath(u, u.pathGoal[0], u.pathGoal[1]);
      }
    }
    let builders = (ids || []).map((id) => this.byId.get(id)).filter((u) => u && u.team === team && BUILDERS[u.kind] && u.hp > 0);
    if (!builders.length) {
      builders = this.units.filter((u) => u.team === team && u.kind === 'serf' && u.hp > 0)
        .sort((a, c) => Math.hypot(a.x - b.x, a.y - b.y) - Math.hypot(c.x - b.x, c.y - b.y)).slice(0, 2);
    }
    this.cmdBuild(builders, b, !!(ids && ids.length));
    if (s.onDeposit) builders.forEach((u) => { u.afterBuild = { mineId: b.id }; });
    return b;
  }

  // why a building cannot take one more of a kind now (null: it can); quiet, for Shift-trains-five and repeat training (T47)
  trainBlock(team, b, kind) {
    const s = UNITS[kind];
    if (!b || b.type !== 'building' || b.team !== team || b.built < 1 || b.hp <= 0 || !s) return 'gone';
    if (!s.from.includes(b.kind)) return `A ${BUILDINGS[b.kind].label} cannot train that.`;
    if (s.tech && !this.hasTech(team, s.tech)) return `Research ${TECH[s.tech].label} at an academy first.`;
    if (!this.canAfford(team, s.cost)) return this.shortfall(team, s.cost);
    if (!s.nopop && this.popUsed(team) + 1 > this.popCap(team)) return 'Population capped: raise cottages.';   // (pack animals are not people)
    if (b.queue.length >= TRAIN.queue) return 'Training queue is full.';
    return null;
  }
  train(team, buildingId, kind) {
    const b = this.byId.get(buildingId), why = this.trainBlock(team, b, kind);
    if (why === 'gone') return null;
    if (why) { if (team === PLAYER) this.log(team, why, 'warn'); return null; }
    this.pay(team, UNITS[kind].cost);
    b.queue.push({ kind, t: 0 });
    return true;
  }
  // Shift-click: up to n at once, as far as coin, room and the queue allow, with one message if fewer fit (T47)
  trainMany(team, buildingId, kind, n = 1) {
    n = Math.max(1, Math.min(TRAIN.queue, n | 0));
    if (n === 1) return this.train(team, buildingId, kind) ? 1 : 0;
    const b = this.byId.get(buildingId);
    let k = 0, why = null;
    while (k < n && !(why = this.trainBlock(team, b, kind))) { this.pay(team, UNITS[kind].cost); b.queue.push({ kind, t: 0 }); k++; }
    if (team === PLAYER && why && why !== 'gone') this.log(team, k ? `${k} of ${n} ${unitPlural(kind)} queued: ${why}` : why, k ? 'info' : 'warn');
    return k;
  }
  // several training buildings selected together (T49, AoE IV): each soldier goes to the least busy of them that can take him
  // (fewest queued, then least training time left, then the order given), as far as coin and room allow; one message if fewer fit
  trainSet(team, ids, kind, n = 1) {
    n = Math.max(1, Math.min(TRAIN.queue, n | 0));
    const set = [...new Set((ids || []).slice(0, TRAIN.set))].map((id) => this.byId.get(id)).filter((b) => b && b.type === 'building' && b.team === team);
    const left = (b) => b.queue.reduce((a, q) => a + UNITS[q.kind].time - q.t, 0);
    let k = 0, why = null;
    while (k < n) {
      let best = null, bWhy = null;
      for (const b of set) {
        const w = this.trainBlock(team, b, kind);
        if (w) { bWhy = bWhy || w; continue; }
        if (!best || b.queue.length < best.queue.length || (b.queue.length === best.queue.length && left(b) < left(best))) best = b;
      }
      if (!best) { why = bWhy || 'gone'; break; }
      this.pay(team, UNITS[kind].cost); best.queue.push({ kind, t: 0 }); k++;
    }
    if (team === PLAYER && why && why !== 'gone') this.log(team, k ? `${k} of ${n} ${unitPlural(kind)} queued: ${why}` : why, k ? 'info' : 'warn');
    return k;
  }
  // repeat training: the building keeps one of this kind queued while the house can pay and has room (kind null: off) (T47)
  setRepeat(team, buildingId, kind) {
    const b = this.byId.get(buildingId);
    if (!b || b.type !== 'building' || b.team !== team || b.hp <= 0) return false;
    if (kind == null) { b.repeat = null; b.repeatWhy = null; return true; }
    const s = UNITS[kind];
    if (!s || !s.from.includes(b.kind)) return false;
    b.repeat = kind; b.repeatWhy = null;
    return true;
  }
  tickRepeat(b) {
    if (!b.repeat || b.queue.length || b.built < 1) return;
    const why = this.trainBlock(b.team, b, b.repeat);
    b.repeatWhy = why;
    if (why) return;
    this.pay(b.team, UNITS[b.repeat].cost);
    b.queue.push({ kind: b.repeat, t: 0 });
  }
  cancelTrain(team, buildingId, index) {
    const b = this.byId.get(buildingId);
    if (!b || b.team !== team || !b.queue[index]) return false;
    const [q] = b.queue.splice(index, 1);
    this.pay(team, UNITS[q.kind].cost, -1);
    if (b.repeat && b.repeat === q.kind) { b.repeat = null; b.repeatWhy = null; if (team === PLAYER) this.log(team, 'Repeat training off.', 'info'); }   // (else it would queue him again at once: T47)
    return true;
  }
  setRally(team, buildingId, x, y, nodeId) {
    const b = this.byId.get(buildingId);
    if (!b || b.team !== team) return false;
    b.rally = { x, y, nodeId: nodeId ?? null };
    return true;
  }

  // ---- trade: markets keep shelves of goods, camels carry them -------------------------------------------------
  // A market is stocked automatically from the house stockpile when a supplier stands within MARKET_RADIUS: a mine for its
  // ore, a foundry for steel and fine ware, a farm for grain, a mill for timber, or a warehouse for anything.
  // Camels load from a shelf, walk to another market or village, swap goods there at a fee, and walk home to unload.
  marketsOf(team) { return this.kindB(team, 'market').filter((b) => b.team === team && b.kind === 'market' && b.built >= 1 && b.hp > 0); }
  nearestMarket(team, x, y, maxD = 1e9) {
    let best = null, bd = maxD;
    for (const m of this.marketsOf(team)) { const d = distTo(x, y, m); if (d < bd) { best = m; bd = d; } }
    return best;
  }
  // ---- districts: the community around a market (see LINKS in config). Cached for two seconds.
  linkOfBuilding(kind) { for (const k in LINKS) if (LINKS[k].blds.includes(kind)) return k; return null; }
  linkOfVillage(v) {
    if (v.founded) return v.kind === 'mine' ? 'supply' : 'homes';
    for (const k in LINKS) if (LINKS[k].towns.includes(v.kind)) return k;
    return null;
  }
  district(m) {
    if (m._d && this.time - m._dT < 2) return m._d;
    const r = DISTRICT.r, links = {}, names = {};
    for (const k in LINKS) { links[k] = 0; names[k] = []; }
    for (const o of this.teamB(m.team)) {
      if (o.team !== m.team || o.built < 1 || o.hp <= 0 || o === m || Math.hypot(o.x - m.x, o.y - m.y) > r) continue;
      const k = this.linkOfBuilding(o.kind); if (k) { links[k]++; if (!names[k].includes(BUILDINGS[o.kind].label)) names[k].push(BUILDINGS[o.kind].label); }
    }
    for (const v of this.villages) {
      if (v.owner !== m.team || Math.hypot(v.x - m.x, v.y - m.y) > r) continue;
      const k = this.linkOfVillage(v); if (k) { links[k]++; names[k].push(v.name); }
    }
    const score = Object.values(links).filter((n) => n > 0).length;
    const thriving = score === 4;
    m._dT = this.time;
    return (m._d = { links, names, score, thriving, mult: 1 + DISTRICT.perLink * score + (thriving ? DISTRICT.thrive : 0) });
  }
  // every link a market has right now, with where it stands: used to draw the community on the map
  districtLinks(m) {
    const out = [], r = DISTRICT.r;
    for (const o of this.buildings) {
      if (o.team !== m.team || o.built < 1 || o.hp <= 0 || o === m || Math.hypot(o.x - m.x, o.y - m.y) > r) continue;
      const k = this.linkOfBuilding(o.kind); if (k) out.push({ x: o.x, y: o.y, link: k });
    }
    for (const v of this.villages) {
      if (v.owner !== m.team || Math.hypot(v.x - m.x, v.y - m.y) > r) continue;
      const k = this.linkOfVillage(v); if (k) out.push({ x: v.x, y: v.y, link: k });
    }
    return out;
  }
  // the district a building or village of this team works within: its nearest own market inside DISTRICT.r, or null if it stands alone
  districtAt(team, x, y) {
    const m = this.nearestMarket(team, x, y, DISTRICT.r);
    return m ? this.district(m) : null;
  }
  // the market's coin: cottages and villages of ours within reach are its customers
  consumerIncome(b) {
    let n = 0;
    for (const o of this.kindB(b.team, 'cottage')) if (o.team === b.team && o.kind === 'cottage' && o.built >= 1 && o.hp > 0 && Math.hypot(o.x - b.x, o.y - b.y) <= MARKET_RADIUS) n++;
    for (const v of this.vOwn(b.team)) if (v.owner === b.team && Math.hypot(v.x - b.x, v.y - b.y) <= MARKET_RADIUS) n += 2;
    return (CONSUMERS.base + CONSUMERS.each * Math.min(CONSUMERS.max, n)) * this.district(b).mult;   // a rounded community earns more than the same buildings scattered
  }
  near(b, kinds, r = MARKET_RADIUS) { return kinds.some((k) => this.kindB(b.team, k).some((o) => o.team === b.team && o.built >= 1 && o.hp > 0 && kinds.includes(o.kind) && Math.hypot(o.x - b.x, o.y - b.y) <= r)); }   // (a yes or no: the order looked in does not matter)
  supplied(b, k) {
    if (this.near(b, ['warehouse'])) return true;
    if (MINEABLE.includes(k) && this.kindB(b.team, 'mine').some((o) => o.team === b.team && o.kind === 'mine' && o.built >= 1 && o.hp > 0 && o.ore === k && Math.hypot(o.x - b.x, o.y - b.y) <= MARKET_RADIUS)) return true;
    if (PROCESSED.includes(k)) return this.near(b, ['foundry']);
    if (k === 'food') return this.near(b, ['farm']);
    if (k === 'wood') return this.near(b, ['mill']);
    return false;
  }
  // townsfolk use up goods that arrived by camel (anything the market is not stocked with locally), so a scarce good stays wanted
  consumeShelf(b, dt) {
    const shelf = b.stock; if (!shelf) return;
    const eat = (ROUTE.eat + ROUTE.eatEach * Math.min(8, Math.max(0, Math.round((this.consumerIncome(b) - CONSUMERS.base) / CONSUMERS.each)))) * dt;
    let coin = 0;
    for (const k in shelf) {
      if (k === 'gold' || !(shelf[k] > 0) || this.supplied(b, k)) continue;
      const n = Math.min(shelf[k], eat); shelf[k] -= n;
      coin += n * (RES_VALUE[k] / RES_VALUE.gold) * this.priceMul(b, k) * ROUTE.pay;
    }
    if (coin > 0) this.earn(b.team, 'market', coin);
  }
  // warehouses within reach of a market: they take what the shelf cannot hold and hand it back as the shelf empties
  depotsOf(m) { return this.kindB(m.team, 'warehouse').filter((o) => o.team === m.team && o.kind === 'warehouse' && o.built >= 1 && o.hp > 0 && Math.hypot(o.x - m.x, o.y - m.y) <= MARKET_RADIUS); }
  // put `n` of a good into the warehouse nearest the market with room; returns what could not be stored
  depotStore(m, k, n) {
    for (const w of this.depotsOf(m)) {
      const st = w.stock || (w.stock = {}), room = WAREHOUSE_CAP - (st[k] || 0);
      if (room >= 1) { const put = Math.min(room, n); st[k] = (st[k] || 0) + put; n -= put; if (n < 0.01) return 0; }
    }
    return n;
  }
  // pull up to `n` of a good from the warehouses beside the market
  depotTake(m, k, n) {
    let got = 0;
    for (const w of this.depotsOf(m)) { const st = w.stock; if (!st || !(st[k] >= 1)) continue; const t = Math.min(st[k], n - got); st[k] -= t; got += t; if (got >= n - 0.01) break; }
    return got;
  }
  supplyMarket(b, p, dt) {
    const shelf = b.stock || (b.stock = {}), depots = this.depotsOf(b), cap = depots.length ? SHELF_CAP + 40 : SHELF_CAP;
    for (const k of ALL_GOODS) {
      const have = shelf[k] || 0, reserve = SHELF_RESERVE[k] ?? SHELF_RESERVE.other;
      if (have < cap && depots.length) { const got = this.depotTake(b, k, Math.min(4 * dt, cap - have)); if (got > 0) { shelf[k] = have + got; continue; } }   // the warehouse refills the shelf first
      if (!this.supplied(b, k)) continue;
      if (have >= cap) {   // the shelf is full: what the suppliers make now goes into the warehouse
        if (depots.length && WAREHOUSE_GOODS.includes(k)) { const move = Math.min(2 * dt, (p[k] || 0) - Math.max(reserve, WAREHOUSE_KEEP)); if (move > 0) { const left = this.depotStore(b, k, move); p[k] -= move - left; } }
        continue;
      }
      const move = Math.min(2 * dt, cap - have, (p[k] || 0) - reserve);
      if (move > 0) { p[k] -= move; shelf[k] = have + move; }
    }
  }
  cargoTotal(u) { let n = 0; if (u.cargo) for (const k in u.cargo) n += u.cargo[k]; return n; }
  load(team, unitId, good, amount) {
    const u = this.byId.get(unitId), say = (m) => { if (team === PLAYER) this.log(team, m, 'warn'); return false; };
    if (!u || u.team !== team || u.kind !== 'camel' || u.hp <= 0 || !ALL_GOODS.includes(good)) return false;
    const m = this.nearestMarket(team, u.x, u.y, 4.5);
    if (!m) return say('Bring the camel next to one of your markets to load it.');
    const shelf = m.stock || (m.stock = {});
    const amt = Math.floor(Math.min(amount, CAMEL_CAP - this.cargoTotal(u), shelf[good] || 0));
    if (amt < 1) return say(CAMEL_CAP - this.cargoTotal(u) < 1 ? 'The camel is fully laden.' : `The market has no ${GOOD_LABEL[good].toLowerCase()} on its shelf.`);
    shelf[good] -= amt; u.cargo = u.cargo || {}; u.cargo[good] = (u.cargo[good] || 0) + amt; u.home = m.id;
    return true;
  }
  // put a camel's cargo on a market's shelf up to its cap; the surplus goes to a warehouse beside it, and what even that cannot hold stays on the camel
  shelve(m, u) {
    const shelf = m.stock || (m.stock = {}), cap = this.near(m, ['warehouse']) ? SHELF_CAP + 40 : SHELF_CAP;
    for (const k of Object.keys(u.cargo || {})) {
      const have = shelf[k] || 0, put = Math.min(u.cargo[k], Math.max(0, cap - have));
      shelf[k] = have + put;
      let rest = u.cargo[k] - put;
      if (rest > 0.01 && WAREHOUSE_GOODS.includes(k)) rest = this.depotStore(m, k, rest);
      if (rest > 0.01) u.cargo[k] = rest; else delete u.cargo[k];
    }
  }
  unloadShelf(team, unitId) {
    const u = this.byId.get(unitId);
    if (!u || u.team !== team || u.kind !== 'camel' || !u.cargo) return false;
    const m = this.nearestMarket(team, u.x, u.y, 4.5); if (!m) return false;
    this.shelve(m, u);
    return true;
  }
  // may these people deal with that market or village? { ok, reason, own }
  canDeal(team, t) {
    if (!t) return { ok: false, reason: 'Nothing to trade with there.' };
    if (t.type === 'building') {
      if (t.kind !== 'market' || t.built < 1 || t.hp <= 0) return { ok: false, reason: 'Only markets and villages trade.' };
      if (t.team === team) return { ok: true, own: true };
      if (this.rel[team][t.team] === 'war') return { ok: false, reason: `At war with ${this.players[t.team].name}.` };
      if ((this.rel[team][t.team] !== 'trade' && this.rel[team][t.team] !== 'alliance') || !this.known[team][t.team]) return { ok: false, reason: `You need a trade treaty with ${this.players[t.team].name}.` };
      return { ok: true };
    }
    if (t.type === 'village') {
      if (t.owner === team || t.owner === -1) return { ok: true, own: t.owner === team };
      if (this.rel[team][t.owner] === 'war') return { ok: false, reason: `${t.name} belongs to a house you are at war with.` };
      if (this.rel[team][t.owner] !== 'trade' && this.rel[team][t.owner] !== 'alliance') return { ok: false, reason: `${t.name} trades only under a treaty with ${this.players[t.owner].name}.` };
      return { ok: true };
    }
    return { ok: false, reason: 'Nothing to trade with there.' };
  }
  stockOf(t, k) { return Math.floor(t.type === 'village' ? (t.stores[k] || 0) : (t.stock?.[k] || 0)); }
  feeFor(from, t) {
    const d = Math.hypot(from.x - t.x, from.y - t.y);
    if (t.type === 'village') return t.owner === -1 ? Math.max(0.1, Math.min(0.3, 0.1 + d / 700)) : Math.max(0.06, Math.min(0.22, 0.05 + d / 600));
    return Math.max(0.06, Math.min(0.22, 0.05 + d / 600));
  }
  // What a market or village will pay for a good, as a multiple of its base worth: scarce there = dear, plentiful = cheap.
  priceMul(t, k) { return this.pmAt(t, k, this.stockOf(t, k)); }
  // the same, as if the shelf held `have` of the good (used to price a whole load as the shelf empties or fills)
  pmAt(t, k, have) {
    if (k === 'gold') return 1;
    const ref = t.type === 'village' ? (VILLAGE_KINDS[t.kind].stores[k] || 0) : SHELF_CAP * 0.5;
    have = Math.max(0, have);
    const m = ref > 0 ? 1.75 - 1.1 * Math.min(1.6, have / ref) : 1.6 - 0.25 * Math.min(1, have / 40);
    return Math.max(0.6, Math.min(1.9, m));
  }
  priceAt(t, k) { return RES_VALUE[k] * this.priceMul(t, k); }
  quoteFor(from, t, give, want, amount) {
    if (!ALL_GOODS.includes(give) || !ALL_GOODS.includes(want) || give === want) return null;
    const fee = this.feeFor(from, t);
    return { fee, got: Math.floor((amount * this.priceAt(t, give) * (1 - fee)) / this.priceAt(t, want)) };
  }
  // what the far side can hand over of `want`: a village's store, a market's shelf, or (for coin) the house's treasury
  availFor(t, want) {
    if (t.type === 'building' && want === 'gold') return Math.floor(this.players[t.team].gold * 0.5);
    return this.stockOf(t, want);
  }
  // the best load for a route: goods on the home shelf that the target pays more than they are worth, most profit first
  routeQuote(home, t, cap = CAMEL_CAP) {
    const shelf = home?.stock || {}, fee = this.feeFor(home, t), items = {};
    const opts = [];
    for (const k of ALL_GOODS) {
      const have = Math.floor(shelf[k] || 0);
      if (k === 'gold' || have < 1) continue;
      const r = (this.priceAt(t, k) * (1 - fee)) / RES_VALUE[k];
      if (r > 1.02) opts.push({ k, have, r, per: (RES_VALUE[k] * (r - 1)) / RES_VALUE.gold });
    }
    opts.sort((a, b) => b.per - a.per);
    let room = cap, profit = 0;
    for (const o of opts) {
      const n = Math.min(o.have, room, 25);
      if (n < 1) continue;
      items[o.k] = n; room -= n; profit += n * o.per;
    }
    return { items, profit, fee, n: cap - room };
  }
  // the six measures a house is judged on: money, land influence, population, army, science, loyalty
  standings() {
    return this.players.map((p, i) => {
      const held = this.villages.filter((v) => v.owner === i);
      const goods = ALL_GOODS.reduce((a, k) => a + (k === 'gold' ? 0 : (p[k] || 0) * RES_VALUE[k]), 0);
      return {
        team: i, name: p.name, alive: this.alive(i),
        money: Math.floor(p.gold), wealth: Math.floor(p.gold + goods / RES_VALUE.gold), traded: Math.floor(p.tradeEarned || 0),
        land: held.length, landPop: Math.floor(held.reduce((a, v) => a + v.pop, 0)),
        pop: this.popUsed(i), army: this.soldiersOf(i).length, arms: p.arms || 0, sci: p.sci || 0,
        loyalty: held.length ? Math.round(held.reduce((a, v) => a + v.loyalty, 0) / held.length) : 0,
      };
    });
  }
  tradeTargetAt(team, x, y) {
    const b = this.buildingAt(x, y); return b && b.kind === 'market' ? b : null;   // camels trade with markets only
  }
  doCaravan(u, dt) {
    const k = u.task;
    const t = this.byId.get(k.targetId);
    if (!t || (t.type === 'building' && t.hp <= 0)) { k.stage === 'out' ? this.caravanHome(u) : (u.task = { type: 'idle' }); return; }
    if (distTo(u.x, u.y, t) > 1.6) {
      if (!u.path.length || u.repathT <= 0) this.setPathToEntity(u, t);
      this.follow(u, dt); return;
    }
    u.path = [];
    if (k.stage === 'out') { this.exchange(u, t, k.want); this.caravanHome(u); return; }
    // home: unload what it carries into the stockpile
    const p = this.players[u.team];
    if (u.cargo) for (const g in u.cargo) { if (g === 'gold') this.earn(u.team, 'trade', u.cargo[g]); else p[g] = (p[g] || 0) + u.cargo[g]; if (u.team === PLAYER && u.cargo[g] >= 1) this.floaters.push({ x: t.x, y: t.y - 1, text: `+${Math.round(u.cargo[g])}`, res: g, age: 0 }); }
    u.cargo = {}; u.task = { type: 'idle' };
  }
  // ---- routes. A camel is given up to ROUTE_STOPS markets (other markets only: yours or a treaty partner's). It shuttles
  // home shelf -> stop -> home -> next stop -> home ... for ever until told to stop. At a partner's market it sells the shelf's best-paying goods
  // for coin; at one of your own it moves goods your home shelf has too many of.
  routeHome(u) {
    const alive = (b) => b && b.hp > 0 && b.team === u.team && b.built >= 1 && b.kind === 'market';
    return (alive(this.byId.get(u.home)) ? this.byId.get(u.home) : null) || this.nearestMarket(u.team, u.x, u.y);
  }
  // click a market to add it to the camel's route; click it again to take it off
  cmdRoute(units, t, want) {
    const camels = units.filter((u) => u.kind === 'camel' && u.hp > 0);
    if (!camels.length) return false;
    const team = camels[0].team, say = (m) => { if (team === PLAYER) this.log(team, m, 'warn'); this.diploNote = m; return false; };
    if (!t || t.type !== 'building' || t.kind !== 'market') return say('Camels trade only with markets. Click a market.');
    if (t.built < 1 || t.hp <= 0) return say('That market is not finished.');
    const chk = this.canDeal(team, t);
    if (!chk.ok) return say(chk.reason);
    let done = 0;
    for (const u of camels) {
      const home = this.routeHome(u);
      if (!home) return say('A route starts at one of your markets: raise a market first.');
      if (t.id === home.id) { say('That is this camel\'s home market. Choose another market for it to visit.'); continue; }
      u.inside = null; u.home = home.id; u.parked = false;
      const r = u.route || (u.route = { stops: [], i: 0, want: ALL_GOODS.includes(want) ? want : 'gold', earned: 0, trips: 0, laps: 0, moved: false });
      const at = r.stops.indexOf(t.id);
      r.hist = []; r.dry = null; r.lapFrom = r.earned; r.lapGoods = 0; r.lapMix = {}; r.lapDrop = 0;   // a changed route starts a fresh book (T80)
      if (at >= 0) { r.stops.splice(at, 1); if (r.i >= r.stops.length) r.i = 0; if (!r.stops.length) { u.route = null; this.caravanHome(u); } done++; continue; }
      if (r.stops.length >= ROUTE_STOPS) { say(`A camel keeps at most ${ROUTE_STOPS} markets. Click one of its stops to remove it first.`); continue; }
      r.stops.push(t.id); done++;
      if (!(u.task.type === 'caravan' && u.task.route)) {
        if (this.goodsTotal(u) >= 1) { r.i = 1; u.task = { type: 'caravan', route: true, stage: 'go', t: 0 }; this.setPathToEntity(u, this.circuitOf(u)[1] || t); }
        else { r.i = 0; u.task = { type: 'caravan', route: true, stage: 'go', t: 0 }; this.setPathToEntity(u, home); }
      }
    }
    if (done && team === PLAYER) { const u = camels[0], r = u.route; this.log(team, r ? `${camels.length > 1 ? `${camels.length} camels` : (u.name || 'The camel')} will trade at ${r.stops.length} market${r.stops.length > 1 ? 's' : ''}.` : 'The route is cleared.', 'good'); }
    return done > 0;
  }
  // how far a partner's market may be for Trade partners: a fixed 160 left every partner out of reach on the full board (T-120)
  routeReach() { return Math.max(ROUTE.reach, this.W * ROUTE.reachBoard); }

  // one click: loop every market of yours ('own'), or the best treaty-partner markets ('partners'); replaces the camel's route
  cmdRouteAuto(units, mode, quiet = false) {
    const camels = units.filter((u) => u.kind === 'camel' && u.hp > 0);
    if (!camels.length) return false;
    const team = camels[0].team, say = (m) => { if (quiet) return false; if (team === PLAYER) this.log(team, m, 'warn'); this.diploNote = m; return false; };
    let n = 0;
    for (const u of camels) {
      const home = this.routeHome(u);
      if (!home) return say('A route starts at one of your markets: raise a market first.');
      const plan = this.autoStops(team, home, mode);
      if (plan.why) return say(plan.why);
      this.setLoop(u, home, plan.stops); n++;
    }
    if (team === PLAYER && !quiet) this.log(team, `${camels.length > 1 ? camels.length + ' camels' : (camels[0].name || 'The camel')} now loop${camels.length > 1 ? '' : 's'} ${mode === 'partners' ? 'to your trade partners' : 'between all your markets'}.`, 'good');
    return n > 0;
  }
  // the stops of an automatic loop from this home market: every market of the house ('own') or the three best partner markets in reach
  // ('partners'), nearest first; { stops: [ids] } or { why } (shared by the Trade buttons and the rivals' re-routing, T86)
  autoStops(team, home, mode) {
    let pool;
    if (mode === 'partners') {
      const deal = this.buildings.filter((b) => b.kind === 'market' && b.team !== team && b.built >= 1 && b.hp > 0 && this.canDeal(team, b).ok);
      pool = deal.filter((b) => Math.hypot(b.x - home.x, b.y - home.y) < this.routeReach());
      if (deal.length && !pool.length) return { why: `Your trade partners' markets are too far for a camel (over ${Math.round(this.routeReach())} tiles from its home market): raise a market nearer them.` };
      pool.sort((a, b) => (this.legQuote(team, home, b, ROUTE.purse).profit + this.legQuote(team, b, home, ROUTE.purse).profit) - (this.legQuote(team, home, a, ROUTE.purse).profit + this.legQuote(team, a, home, ROUTE.purse).profit));
      pool = pool.slice(0, Math.min(3, ROUTE_STOPS));
    } else pool = this.marketsOf(team).filter((m) => m.id !== home.id);
    const order = []; let cur = home;
    while (pool.length && order.length < ROUTE_STOPS) { pool.sort((a, b) => Math.hypot(a.x - cur.x, a.y - cur.y) - Math.hypot(b.x - cur.x, b.y - cur.y)); cur = pool.shift(); order.push(cur); }
    if (!order.length) return { why: mode === 'partners' ? 'No treaty partner has a market in reach: open trade with a house you have met first.' : 'You have no other market to loop to: raise a second market.' };
    return { stops: order.map((m) => m.id) };
  }
  // a fresh loop from home through these stops (a fresh book too); the camel heads home first with whatever it carries
  setLoop(u, home, stops) {
    u.inside = null; u.home = home.id; u.parked = false;
    u.route = { stops: stops.slice(), i: 0, want: 'gold', earned: 0, trips: 0, laps: 0, moved: false };
    u.task = { type: 'caravan', route: true, stage: 'go', t: 0 }; u.path = []; this.setPathToEntity(u, home);
  }
  // what a whole lap of these stops would earn today, by the same quotes the camel loads by (home -> each stop -> home)
  loopQuote(team, home, stops) {
    const c = [home, ...stops.map((id) => this.byId.get(id)).filter(Boolean)];
    if (c.length < 2) return 0;
    let s = 0;
    for (let i = 0; i < c.length; i++) s += this.legQuote(team, c[i], c[(i + 1) % c.length], ROUTE.purse).profit;
    return s;
  }
  // ---- a rival's treasurer reads the route book (T86): a loop marked dry is given the best other loop the house can run from its home
  // market (all its own markets, its best partners', or the one partner market that quotes best), judged by loopQuote; never the same
  // stops again, and only one that quotes at least ROUTE.dry coin a lap and better than the dry one. At most once a camel per
  // ROUTE.reroute seconds (u.rerouteAt, saved with the camel); with nothing better the loop runs on (a route camel never stands idle).
  rerouteDry(u) {
    const r = u.route;
    if (!r || !r.dry || u.hp <= 0 || u.kind !== 'camel') return false;
    if (this.time - (u.rerouteAt ?? -1e9) < ROUTE.reroute) return false;
    u.rerouteAt = this.time;
    const best = this.bestLoop(u); if (!best.stops) return false;
    this.setLoop(u, this.routeHome(u), best.stops);
    u.rerouted = (u.rerouted || 0) + 1;
    return true;
  }
  // the loop rerouteDry would choose for this camel today, with nothing changed: { stops, q, cur } or { why, cur } (shared by the rivals'
  // treasurer and the player's Try the best loop, T87, so both judge by the same quotes)
  bestLoop(u) {
    const r = u.route, team = u.team, home = this.routeHome(u);
    if (!home) return { why: 'A route starts at one of your markets: raise a market first.', cur: 0 };
    const stops = r?.stops || [], key = (ids) => ids.slice().sort((a, b) => a - b).join(','), curQ = this.loopQuote(team, home, stops);
    const plans = [];
    for (const mode of ['own', 'partners']) { const p = this.autoStops(team, home, mode); if (p.stops) plans.push(p.stops); }
    const single = this.buildings.filter((b) => b.kind === 'market' && b.team !== team && b.built >= 1 && b.hp > 0 && this.canDeal(team, b).ok && Math.hypot(b.x - home.x, b.y - home.y) < this.routeReach());
    for (const b of single) plans.push([b.id]);
    let best = null, bs = Math.max(ROUTE.dry, curQ + 0.5);
    const seen = new Set([key(stops)]);
    for (const ids of plans) {
      const k = key(ids); if (seen.has(k)) continue; seen.add(k);
      const q = this.loopQuote(team, home, ids);
      if (q > bs) { bs = q; best = ids; }
    }
    if (!best) return { why: plans.length ? `no other loop from its home market quotes ${Math.floor(Math.max(ROUTE.dry, curQ + 0.5))} coin a lap or more` : 'no other market is open to it: raise a second market or open trade with a house', cur: curQ };
    return { stops: best, q: bs, cur: curQ };
  }
  // the player's half of T86 (T87): a dry camel is given the loop the rivals' treasurer would give it, under the same cooldown; refused
  // with the reason when the loop is not dry, was tried lately, or nothing beats it today (the try still counts, as the rivals' does)
  cmdRouteBest(units, quiet = false) {
    const u = units.find((x) => x.kind === 'camel' && x.hp > 0 && x.route?.dry) || units.find((x) => x.kind === 'camel' && x.hp > 0);
    if (!u) return false;
    const team = u.team, say = (m) => { if (!quiet && team === PLAYER) this.log(team, m, 'warn'); this.diploNote = m; return false; };
    const who = u.name || 'The camel';
    if (!u.route?.dry) return say(`${who}'s loop is not dry: it has earned coin in its last ${ROUTE.book} laps.`);
    const wait = ROUTE.reroute - (this.time - (u.rerouteAt ?? -1e9));
    if (wait > 0) return say(`${who}'s loop was weighed ${Math.round(ROUTE.reroute - wait)} s ago: try again in ${Math.ceil(wait)} s, when shelves and purses have moved.`);
    u.rerouteAt = this.time;
    const best = this.bestLoop(u);
    if (!best.stops) return say(`Nothing better for ${who} today: ${best.why}. It keeps walking its loop.`);
    this.setLoop(u, this.routeHome(u), best.stops);
    u.rerouted = (u.rerouted || 0) + 1;
    if (!quiet && team === PLAYER) this.log(team, `${who} now loops to ${this.loopName(best.stops, team)}: about +${Math.floor(best.q)} coin a lap today.`, 'good');
    return true;
  }
  // a loop's stops in words, for a message or a tooltip: "your 2 other markets and Aurelius's market"
  loopName(stops, team) {
    const ms = stops.map((id) => this.byId.get(id)).filter(Boolean), own = ms.filter((m) => m.team === team).length;
    const others = [...new Set(ms.filter((m) => m.team !== team).map((m) => this.stopName(m)))];
    const parts = []; if (own) parts.push(own > 1 ? `your ${own} other markets` : 'your other market');
    if (others.length) parts.push(others.length > 2 ? `${others.length} partner markets` : others.join(' and '));
    return parts.join(' and ') || 'no market';
  }
  // A camel with nothing to do never just stands there: once idle it goes back to work, round its own route, or round every market of its house,
  // or to the best treaty partners. Only a camel the player stopped or sent somewhere by hand stays put until given a route again.
  autoCamels(dt) {
    for (const u of this.units) {
      if (u.kind !== 'camel' || u.hp <= 0 || u.inside) continue;
      if (u.task.type !== 'idle') { u._idleT = 0; continue; }
      if (u.parked) continue;
      u._idleT = (u._idleT || 0) + dt; if (u._idleT < 1.5) continue;
      u._idleT = -3 - (u.id % 5);   // not again for a few seconds if nothing came of it
      if (u.route && u.route.stops?.length) { u.task = { type: 'caravan', route: true, stage: 'go', t: 0 }; u.path = []; this.setPathToEntity(u, this.routeHome(u) || this.byId.get(u.route.stops[0])); u._idleT = 0; continue; }
      u.route = null;
      if (this.cmdRouteAuto([u], 'own', true) || this.cmdRouteAuto([u], 'partners', true)) u._idleT = 0;
    }
  }
  stopRoute(units) {
    for (const u of units) if (u.kind === 'camel' && u.route) { u.route = null; u.parked = true; if (u.task.type === 'caravan' && u.task.route) { this.caravanHome(u); } }
    return true;
  }
  stopName(t) { return t.team === undefined ? t.name : `${this.players[t.team].short || HOUSES[t.team].short}'s market`; }
  // ---- route trading. A camel runs a circuit for ever: home market -> stop 1 -> stop 2 ... -> home. At every stop it
  //  * at one of your markets: unloads onto the shelf, is paid a bounty by the townsfolk for goods that were scarce there (priced against the
  //    shelf it loaded from), banks any coin, has the shelf topped up from the stockpile (mines, foundries, warehouses beside it), and loads
  //    whatever the next stop wants most;
  //  * at a partner's market: sells what it carries for coin (or the wanted good), then spends its coin on goods that are cheap there and
  //    dear at the next stop. Goods flow both ways; nothing waits for a "worth it" load, the camel simply keeps walking the circuit.
  // top up an own market's shelf from the stockpile for every good its suppliers make (instant: a camel at the door is a customer)
  restock(m) {
    const p = this.players[m.team], shelf = m.stock || (m.stock = {}), cap = this.near(m, ['warehouse']) ? SHELF_CAP + 40 : SHELF_CAP;
    for (const k of ALL_GOODS) {
      if (k === 'gold') continue;
      let have = shelf[k] || 0;
      if (have < cap) { const got = this.depotTake(m, k, cap - have); if (got > 0) { shelf[k] = have += got; } }
      if (!this.supplied(m, k)) continue;
      const move = Math.min(cap - have, (p[k] || 0) - (SHELF_RESERVE[k] ?? SHELF_RESERVE.other));
      if (move >= 1) { p[k] -= move; shelf[k] = have + move; }
    }
  }
  goodsTotal(u) { let n = 0; if (u.cargo) for (const k in u.cargo) if (k !== 'gold') n += u.cargo[k]; return n; }
  // the best load to take from market S to market N for this house: { items, srcSum, costOf, profit, cost, n }. Gains are in coin and count each unit at the
  // price it would really fetch as the shelves empty and fill, so shuttling the same goods back and forth earns nothing.
  legQuote(team, S, N, budget = 0, cap = CAMEL_CAP) {
    const sOwn = S.team === team, nOwn = N.team === team, sh = S.stock || {}, fee = sOwn && nOwn ? 0 : this.feeFor(S, N);
    const goldAvail = nOwn ? 1e9 : this.availFor(N, 'gold');
    const marg = (k, i) => {
      const W = RES_VALUE[k] / RES_VALUE.gold, pS = this.pmAt(S, k, (sh[k] || 0) - i), pN = nOwn ? this.pmAt(N, k, this.stockOf(N, k) + i) : this.priceMul(N, k);
      let g, c = 0;
      if (sOwn) g = nOwn ? ROUTE.arb * ROUTE.home * W * (pN - pS) : W * (pN * (1 - fee) - 1);
      else { c = pS * (1 + fee) * W; g = nOwn ? W * (1 - pS * (1 + fee)) + ROUTE.arb * W * (pN - pS) : W * (pN * (1 - fee) - pS * (1 + fee)); }
      return { g, c, pS, pN, W };
    };
    const cands = [];
    for (const k of ALL_GOODS) { const have = Math.floor(sh[k] || 0); if (k !== 'gold' && have >= 1) cands.push({ k, have, g0: marg(k, 0).g }); }
    cands.sort((a, b) => b.g0 - a.g0);
    let room = cap, spend = budget, profit = 0, cost = 0, need = 0; const items = {}, srcSum = {}, costOf = {};
    for (const o of cands) {
      if (o.g0 < ROUTE.minGain) break;
      for (let i = 0; i < o.have && i < ROUTE.perGood && room > 0; i++) {
        const m = marg(o.k, i);
        if (m.g < ROUTE.minGain || (m.c > 0 && spend < m.c)) break;
        const take = !nOwn && sOwn ? this.priceAt(N, o.k) * (1 - fee) / RES_VALUE.gold : 0;
        if (need + take > goldAvail) break;
        items[o.k] = (items[o.k] || 0) + 1; srcSum[o.k] = (srcSum[o.k] || 0) + m.pS; costOf[o.k] = (costOf[o.k] || 0) + m.c;
        room--; spend -= m.c; cost += m.c; profit += m.g; need += take;
      }
    }
    return { items, srcSum, costOf, profit, cost, fee, n: cap - room };
  }
  quoteStop(home, t) { return this.legQuote(home.team, home, t, ROUTE.purse); }
  // a circuit's markets in order: home first, then the stops that are still good
  circuitOf(u) {
    const home = this.routeHome(u); if (!home) return [];
    return [home, ...(u.route?.stops || []).map((id) => this.byId.get(id)).filter(Boolean)];
  }
  // business at one market, then load for the next and set off
  routeArrive(u, S, r, circ, k) {
    const team = u.team, p = this.players[team], own = S.team === team, mine = team === PLAYER, W = (g) => RES_VALUE[g] / RES_VALUE.gold;
    u.cargo = u.cargo || {}; u.src = u.src || {}; u.imp = u.imp || {};
    if (own) {
      const shelf = S.stock || (S.stock = {}); let bounty = 0, moved = 0;
      for (const g of Object.keys(u.cargo)) {
        let n = u.cargo[g]; if (g === 'gold' || !(n > 0.01)) { if (g !== 'gold') delete u.cargo[g]; continue; }
        const imp = Math.min(n, u.imp[g] || 0);   // goods bought abroad come home to the stockpile; the rest stocks this shelf
        if (imp > 0) { p[g] = (p[g] || 0) + imp; n -= imp; if (mine && imp >= 1) this.floaters.push({ x: S.x, y: S.y - 1, text: `+${Math.round(imp)}`, res: g, age: 0 }); }
        if (n <= 0.01) { delete u.cargo[g]; continue; }
        let sum = 0; const have = shelf[g] || 0;
        for (let i = 0; i < Math.floor(n); i++) sum += this.pmAt(S, g, have + i);
        bounty += ROUTE.arb * ROUTE.home * W(g) * Math.max(0, sum - (u.src[g] ?? sum));   // (goods moved between our own towns: a small carrier's fee, not a merchant's profit)
        const capS = this.near(S, ['warehouse']) ? SHELF_CAP + 40 : SHELF_CAP, put = Math.min(n, Math.max(0, capS - have));
        if (n - put > 0.01) this.depotStore(S, g, n - put);   // a full shelf spills into a warehouse; what even that cannot hold is bought up by the townsfolk
        shelf[g] = have + put;
        moved += n; delete u.cargo[g];
      }
      const gold = u.cargo.gold || 0;
      if (gold > 0) { const back = Math.min(gold, u.purse || 0); p.gold += back; if (gold > back) this.earn(team, 'trade', gold - back); r.earned += Math.max(0, gold - back); p.tradeEarned += Math.max(0, gold - back); delete u.cargo.gold; }
      u.purse = 0; u.src = {}; u.imp = {};
      if (bounty >= 0.5) { this.earn(team, 'trade', bounty); r.earned += bounty; p.tradeEarned += bounty; if (mine) this.floaters.push({ x: S.x, y: S.y - 1, text: `+${Math.round(bounty)}`, res: 'gold', age: 0 }); }
      if (moved >= 1 && mine) this.floaters.push({ x: S.x + 1, y: S.y, text: `${Math.round(moved)} goods`, res: 'wood', age: 0 });
      this.restock(S);
    } else {
      const before = { ...u.cargo };
      const gain = this.exchange(u, S, r.want) || 0; r.earned += gain; p.tradeEarned += gain;
      for (const g in u.cargo) if (g !== 'gold' && u.cargo[g] > (before[g] || 0) + 0.01) u.imp[g] = (u.imp[g] || 0) + u.cargo[g] - (before[g] || 0);
    }
    // on to the next stop
    const nextI = (r.i + 1) % circ.length, N = circ[nextI];
    if (r.i === 0 && r.moved) { r.laps++; r.trips++; p.trips++; this.closeLap(u, r); }
    if (own && N.team !== team && !(u.purse > 0)) { const w = Math.min(ROUTE.purse, Math.floor(p.gold * 0.5)); if (w >= 10) { p.gold -= w; u.cargo.gold = (u.cargo.gold || 0) + w; u.purse = w; } }
    const q = this.legQuote(team, S, N, own ? 0 : (u.cargo.gold || 0), Math.max(0, CAMEL_CAP - this.goodsTotal(u)));
    const shelf = S.stock || (S.stock = {}), them = !own ? this.players[S.team] : null;
    for (const g in q.items) {
      const n = q.items[g];
      if (!own) { const pay = q.costOf[g] || 0; u.cargo.gold = Math.max(0, (u.cargo.gold || 0) - pay); them.gold += pay; }
      shelf[g] -= n; u.cargo[g] = (u.cargo[g] || 0) + n; u.src[g] = (u.src[g] || 0) + q.srcSum[g]; if (!own) u.imp[g] = (u.imp[g] || 0) + n;
      r.lapGoods = (r.lapGoods || 0) + n; const mx = r.lapMix || (r.lapMix = {}); mx[g] = (mx[g] || 0) + n;   // (what this lap moves, for the route's book: T80)
    }
    r.leg = { from: S.id, to: N.id, n: q.n, profit: q.profit, items: q.items };
    r.i = nextI; r.moved = true; k.stage = 'dwell'; k.t = 0; k.stuck = 0; u._front = null;
  }
  // ---- the route's book (T80): each finished lap notes the coin it earned and the goods it moved; the last ROUTE.book laps are kept on the
  // route (saved with the camel, read by no rule). A route whose last ROUTE.book laps all earned under ROUTE.dry coin is marked dry, and the
  // player is told once why. A lap is home -> every stop -> home; it closes on arrival home, before the next load.
  closeLap(u, r) {
    const coin = Math.max(0, r.earned - (r.lapFrom || 0)), mix = {};
    for (const g in r.lapMix || {}) if (r.lapMix[g] >= 1) mix[g] = Math.round(r.lapMix[g]);
    (r.hist || (r.hist = [])).push({ coin: Math.round(coin * 10) / 10, goods: Math.round(r.lapGoods || 0), mix, drop: r.lapDrop || 0, t: Math.round(this.time) });
    while (r.hist.length > ROUTE.book) r.hist.shift();
    r.lapFrom = r.earned; r.lapGoods = 0; r.lapMix = {}; r.lapDrop = 0;
    const dry = r.hist.length >= ROUTE.book && r.hist.every((h) => h.coin < ROUTE.dry);
    if (!dry) { r.dry = null; return; }
    if (r.dry) return;
    r.dry = this.routeWhy(u, r);
    if (u.team === PLAYER) this.log(PLAYER, `${u.name || 'A camel'}'s route has earned nothing for ${ROUTE.book} laps: ${r.dry}.`, 'warn', u);
  }
  // why a route earns nothing, in the player's words
  routeWhy(u, r) {
    const circ = this.circuitOf(u), goods = (m) => { let n = 0; for (const k in m.stock || {}) if (k !== 'gold') n += m.stock[k] || 0; return n; };
    if (r.hist.some((h) => h.drop)) return 'a market was dropped from it, so it runs short';
    const bare = circ.find((m) => m.team !== u.team && goods(m) < 1 && this.availFor(m, 'gold') < 5);
    if (bare) return `${this.stopName(bare)} has nothing on its shelf and no coin to buy with`;
    if (r.hist.every((h) => h.goods < 1)) return circ.filter((m) => m.team === u.team).every((m) => goods(m) < 1) ? 'your markets have nothing to send: their shelves are bare (mines, foundries and warehouses beside a market stock it)' : 'nothing on its shelves fetches more at the next stop: add a market further off or a trade partner\'s';
    return 'what it carries fetches no more at the next stop than where it was loaded: add a market further off or a trade partner\'s';
  }
  doRoute(u, dt) {
    const k = u.task, r = u.route;
    const cancel = (why) => { if (u.team === PLAYER) this.log(PLAYER, why, 'warn'); u.route = null; this.caravanHome(u); };
    if (!r || !r.stops?.length) { u.route = null; this.caravanHome(u); return; }
    const home = this.routeHome(u);
    if (!home) return cancel('A route ends: you have no market to start from.');
    u.home = home.id;
    // drop stops that are gone or can no longer be dealt with (war, treaty ended, market destroyed)
    for (let n = r.stops.length - 1; n >= 0; n--) {
      const m = this.byId.get(r.stops[n]);
      const why = !m || m.hp <= 0 || m.kind !== 'market' ? 'the market is gone' : (() => { const c = this.canDeal(u.team, m); return c.ok ? '' : c.reason; })();
      if (why) { if (u.team === PLAYER) this.log(PLAYER, `A camel drops a stop: ${why}`, 'warn'); r.stops.splice(n, 1); r.i = 0; r.lapDrop = (r.lapDrop || 0) + 1; }
    }
    if (!r.stops.length) return cancel('A route ends: no market is left to visit.');
    const circ = this.circuitOf(u);
    // a route down to its home market alone (its partner's market fell) would circle that one market for ever and earn nothing (T-154):
    // it ends, the camel goes home and, idle, finds a new circuit of its own (autoCamels)
    if (new Set(circ.map((m) => m.id)).size < 2) return cancel(`A route ends: ${this.stopName(circ[0])} is the only market left on it.`);
    if (r.i >= circ.length || r.i < 0) r.i = 0;
    const dest = circ[r.i];
    if (k.stage === 'dwell') {
      k.t = (k.t || 0) + dt;
      if (k.t >= ROUTE.dwell) { k.stage = 'go'; k.stuck = 0; u._front = null; this.setPathToEntity(u, dest); }
      return;
    }
    // walk to the chosen front tile of the market
    const f = u._front && u._front.id === dest.id && u.path.length ? u._front : null;
    if (f ? Math.hypot(u.x - f.x, u.y - f.y) > 0.8 : distTo(u.x, u.y, dest) > 1.6) {
      if (!u.path.length || u.repathT <= 0) this.setPathToEntity(u, dest);
      this.follow(u, dt);
      k.stuck = u.path.length ? 0 : (k.stuck || 0) + dt;
      if (k.stuck > 8) { r.i = (r.i + 1) % circ.length; k.stuck = 0; r.skipped = (r.skipped || 0) + 1; if (u.team === PLAYER && r.skipped % 3 === 1) this.log(PLAYER, `${u.name || 'A camel'} cannot find a road to ${this.stopName(dest)} and skips it.`, 'warn'); }
      return;
    }
    u.path = [];
    this.routeArrive(u, dest, r, circ, k);
  }
  caravanHome(u) {
    const alive = (b) => b && b.hp > 0 && b.team === u.team && b.built >= 1;
    // back to the market it left from, else any market of ours, else the hall or keep: the goods always come home to the stockpile
    const m = (alive(this.byId.get(u.home)) ? this.byId.get(u.home) : null) || this.nearestMarket(u.team, u.x, u.y) || this.seatOf(u.team);
    if (!m) { u.task = { type: 'idle' }; return; }
    u.task = { type: 'caravan', targetId: m.id, stage: 'home' }; this.setPathToEntity(u, m);
  }
  // the swap at the far end: sell what the camel carries for the wanted good, limited by the partner's stock and the camel's load
  exchange(u, t, want) {
    const team = u.team, say = (m, kind = 'info') => { if (team === PLAYER) this.log(team, m, kind); };
    const chk = this.canDeal(team, t);
    if (!chk.ok) { say(chk.reason, 'warn'); return; }
    u.cargo = u.cargo || {};
    const name = t.type === 'village' ? t.name : `${this.players[t.team].short || HOUSES[t.team].short}'s market`;
    if (chk.own) {   // our own market: just stock its shelf
      this.shelve(t, u);
      u.home = t.id; say(`The caravan stocks ${name}.`); return;
    }
    if (!want) { say(`The caravan reaches ${name} with nothing to buy.`, 'warn'); return; }
    const them = t.type === 'building' ? this.players[t.team] : null;
    let soldAny = false, profit = 0;
    for (const give of Object.keys(u.cargo)) {
      if (give === want || give === 'gold' || u.cargo[give] < 1) continue;   // coin in the saddlebag is the purse, spent by the buying step, not a good to sell
      const fee = this.feeFor(u, t), r = (this.priceAt(t, give) / this.priceAt(t, want)) * (1 - fee), avail = this.availFor(t, want);
      const total = this.goodsTotal(u);   // coin is light: it never fills the saddlebags
      let s = Math.floor(u.cargo[give]);
      for (; s > 0; s--) { const got = Math.floor(s * r); if (got <= avail && (want === 'gold' || total - s + got <= CAMEL_CAP)) break; }   // coin is light: it never fills the saddlebags
      const got = Math.floor(s * r);
      if (s < 1 || got < 1) continue;
      if (t.type === 'village') { t.stores[want] -= got; t.stores[give] = (t.stores[give] || 0) + s; }
      else { if (want === 'gold') them.gold -= got; else t.stock[want] -= got; them[give] = (them[give] || 0) + s; }
      u.cargo[give] -= s; u.cargo[want] = (u.cargo[want] || 0) + got; soldAny = true;
      profit += (got * RES_VALUE[want] - s * RES_VALUE[give]) / RES_VALUE.gold;
      say(`Caravan: ${s} ${give} for ${got} ${want} at ${name} (fee ${Math.round(fee * 100)}%).`, 'good');
    }
    if (!soldAny) say(`${name} could not trade ${GOOD_LABEL[want].toLowerCase()} for what you carry (empty shelf, or nothing to sell).`, 'warn');
    for (const g of Object.keys(u.cargo)) if (u.cargo[g] < 0.01) delete u.cargo[g];
    return profit;
  }

  setRelation(a, b, state) {
    if (a === b || !RELATIONS.includes(state) || this.rel[a][b] === state) return;
    if (state === 'war' && a !== PLAYER && this.truce(a, b)) return;   // the tutorial's truce (T57): only the learner can break his, house by house; nobody else wars on the scripted rival
    const was = this.rel[a][b];
    this.rel[a][b] = this.rel[b][a] = state;
    this.relSince[a][b] = this.relSince[b][a] = this.time;
    if (state === 'war') this.openWar(a, b); else if (was === 'war') this.closeWar(a, b, 'peace');   // the war book (T71)
    const A = this.players[a].name, B = this.players[b].name;
    const text = state === 'war' ? `${A} declares war on ${B}.` : state === 'trade' ? `${A} and ${B} open trade.` : state === 'alliance' ? `${A} and ${B} swear an alliance.` : was === 'alliance' ? `${A} breaks its alliance with ${B}.` : `${A} and ${B} are at peace.`;
    this.log(a === PLAYER || b === PLAYER ? PLAYER : -1, text, state === 'war' ? 'war' : 'info');
    if (was === 'war' && state !== 'war') {
      this.opinionShift(a, b, 15, 'made peace'); this.opinionShift(b, a, 15, 'made peace');
      for (const u of this.units) {   // the peace is kept: soldiers of either side stop fighting the other (or they would start the war again)
        if (u.task.type !== 'attack' || (u.team !== a && u.team !== b)) continue;
        const t = this.byId.get(u.task.targetId), tt = t ? (t.type === 'village' ? t.owner : t.team) : -1;
        if (tt === (u.team === a ? b : a)) { u.task = { type: 'idle' }; u.path = []; u.sally = null; }
      }
    }
    if (was === 'alliance' && state !== 'alliance') {   // an oath broken is remembered by the one betrayed and, a little, by every house that hears of it
      this.opinionShift(b, a, -35, 'broke our alliance');
      for (const p of this.players) if (p.alive && p.team !== a && p.team !== b && this.known[p.team][a]) this.opinionShift(p.team, a, -5, `broke faith with ${HOUSES[b].short}`);
    }
    if (state === 'war') {   // striking a house strikes its friends
      for (const p of this.players) if (p.alive && p.team !== a && p.team !== b && this.rel[p.team][b] === 'alliance') this.opinionShift(p.team, a, -25, `attacked our ally ${HOUSES[b].short}`);
      this.opinionShift(b, a, -20, 'declared war on us'); dip.wronged(this, b, a, 'declared war on us');   // (a wrong a coalition may avenge, T66)
    }
    if (state !== 'war') {
      // units of both houses stand down
      for (const u of this.units) {
        if (u.task.type !== 'attack') continue;
        const t = this.byId.get(u.task.targetId);
        const owner = t ? (t.type === 'village' ? t.owner : t.team) : -1;
        if ((u.team === a && owner === b) || (u.team === b && owner === a)) { u.task = { type: 'idle' }; u.path = []; }
      }
    }
  }
  // Treaties. Peace/trade need a house you have met; the other side must grant it (an AI house answers the player by letter once the envoy arrives, ASK_DELAY; a human gets an offer to accept).
  meet(a, b) { this.known[a][b] = this.known[b][a] = 1; }
  // Why the last treaty request was refused, for the interface to show (cleared by whoever reads it).
  deny(a, text) { this.diploNote = text; if (a === PLAYER && !this._envoy) this.log(PLAYER, text, 'warn'); return false; }
  // seconds before a house that went to war will hear of peace again
  parleyIn(a, b) { return this.rel[a][b] === 'war' ? Math.max(0, WAR_MIN - (this.time - this.relSince[a][b])) : 0; }
  // would an AI house b take peace from a? Yes once the war has cooled and it is not winning clearly.
  // Coin offered with the peace sweetens it: at peacePrice it buys the peace outright, less lowers the bar.
  peacePrice(b, a) { const mine = this.militaryOf(b).length, theirs = this.militaryOf(a).length; return Math.round((150 + this.players[b].gold * 0.4 + 25 * Math.max(0, mine - theirs)) / 10) * 10; }
  willMakePeace(b, a, coin = 0) {
    const mine = this.militaryOf(b).length, theirs = this.militaryOf(a).length, s = coin / this.peacePrice(b, a);
    if (s >= 1) return true;                                                   // paid well enough
    const heldB = this.villages.filter((v) => v.owner === b).length, heldA = this.villages.filter((v) => v.owner === a).length;
    if (this.time - this.relSince[a][b] > 600) return true;                  // a long war wears everyone out
    if (dip.stance(this, b, a).peace >= 0.35 - 0.3 * s) return true;          // weary, or outmatched
    return mine <= theirs * (1.25 + s) || heldB < heldA * (0.7 + 0.3 * s);   // outgunned, or being outgrown
  }
  // the coin that comes with a peace: paid by `from` to `to` (what they still have), and remembered as a tie (they paid us to keep the peace)
  payPeace(from, to, amount) {
    const amt = Math.max(0, Math.min(Math.floor(amount || 0), Math.floor(this.players[from].gold)));
    if (!amt) return 0;
    this.players[from].gold -= amt; this.players[to].gold += amt;
    (this.players[from].appeased ||= {})[to] = this.time; this._stance = {};
    const text = `${this.players[from].name} pays ${amt} coin to ${HOUSES[to].short} for the peace.`;
    dip.record(this, from, to, 'gift', text, 'note'); this.log(from === PLAYER || to === PLAYER ? PLAYER : -1, text, 'info');
    return amt;
  }
  // cede (T72): the house (a or b) that gives a village with the peace; -1 for none. Only a peace out of war carries coin or a village.
  proposeRelation(a, b, state, now = false, coin = 0, cede = -1) {
    this.diploNote = '';
    coin = state === 'peace' && this.rel[a]?.[b] === 'war' ? Math.max(0, Math.min(Math.floor(coin || 0), Math.floor(this.players[a]?.gold || 0))) : 0;   // coin only buys a peace from war
    cede = state === 'peace' && this.rel[a]?.[b] === 'war' && (cede === a || cede === b) ? cede : -1;
    if (!this.alive(b) || a === b) return false;
    const B = this.players[b].name, human = !this.players[b].ai;
    if (state === 'war') { if (this.rel[a][b] !== 'war') this.setRelation(a, b, 'war'); return true; }
    if (this.rel[a][b] === state) return true;
    if (state === 'peace' && (this.rel[a][b] === 'trade' || this.rel[a][b] === 'alliance')) { this.setRelation(a, b, 'peace'); return true; } // either side may cancel a treaty
    if (state === 'trade' && this.rel[a][b] === 'alliance') return true;   // allies trade freely
    if (!this.known[a][b]) return this.deny(a, `You have not met ${B} yet. Scout toward them.`);
    { const bound = state === 'peace' && this.rel[a][b] === 'war' ? dip.boundTo(this, a, b) : null;   // T-132: a sworn member makes no peace of its own, the player included
      if (bound) return this.deny(a, `You are sworn to the coalition under ${dip.leaderName(this, bound.leader)} of ${HOUSES[bound.leader].short}: its leader makes the peace with ${B}.`); }
    if (a === PLAYER && this.players[b].ai && !now) {   // the player's envoy rides to them; their ruler answers by letter in a few seconds
      if ((this.asks ||= []).some((x) => x.from === a && x.to === b)) return this.deny(a, `Your envoy is already on the road to ${B}.`);
      if (cede >= 0 && !this.cedeable(cede, cede === a ? b : a)) return this.deny(a, cede === a ? 'You hold no village you could give up (never your seat, never your last village).' : `${B} holds no village it could give up.`);
      this.asks.push({ from: a, to: b, state, coin, cede, at: this.time + ASK_DELAY.min + this.roll() * (ASK_DELAY.max - ASK_DELAY.min) });
      this.log(PLAYER, `Your envoy rides to ${B} with the offer of ${state === 'trade' ? 'a trade treaty' : state === 'alliance' ? 'an alliance' : this.termsText(a, b, coin, cede)}. Their answer will come by letter.`, 'info');
      return true;
    }
    if (this.rel[a][b] === 'war') {
      const wait = this.parleyIn(a, b);
      if (wait > 0) return this.deny(a, `${B} will not parley for ${Math.ceil(wait)} more seconds.`);
      if (state !== 'peace') return this.deny(a, `Make peace with ${B} first, then propose ${state === 'alliance' ? 'an alliance' : 'trade'}.`);
      if (state === 'peace' && this.players[b].ai) {
        const given = cede === a ? this.cedeable(a, b) : null, worth = this.cedeWorth(given);
        if (cede === a && !given) return this.deny(a, 'You hold no village you could give up (never your seat, never your last village).');
        const j = dip.judge(this, 'peace', a, b, { coin: coin + worth });
        if (!j.ok) { this.snub[b][a] = this.time; return this.deny(a, j.why); }
        if (cede === b) { const why = this.cedeRefusal(b, a); if (why) { this.snub[b][a] = this.time; return this.deny(a, why); } }
        else if (!this.willMakePeace(b, a, coin + worth)) { this.snub[b][a] = this.time; return this.deny(a, `${B} refuses peace${coin || given ? `, even with ${[coin ? `${coin} coin` : '', given ? given.name : ''].filter(Boolean).join(' and ')}` : ''}: they think they are winning. Beat their army, wait, or offer more (they might take it for about ${this.peacePrice(b, a)} coin).`); }
        if (coin) this.payPeace(a, b, coin);
        if (cede >= 0) { this.setRelation(a, b, 'peace'); this.cedeVillage(cede, cede === a ? b : a); return true; }   // (a plain peace goes on below: a peace letter of theirs waiting is accepted with its coin)
      }
    }
    // a pending offer from them to us is simply accepted
    const back = this.offers.findIndex((o) => o.from === b && o.to === a && (o.kind || 'treaty') === 'treaty' && o.state === state);
    if (back >= 0) return this.respondOffer(a, b, true, this.offers[back].id);
    if (this.players[b].ai) {
      if (a === PLAYER && this.time - this.snub[b][a] < 45 && state === 'trade') return this.deny(a, `${B} is still sulking over your last offer (${Math.ceil(45 - (this.time - this.snub[b][a]))}s).`);
      if (state === 'trade' || state === 'alliance') {
        const j = dip.judge(this, state, a, b);
        if (!j.ok) { if (state === 'alliance') dip.snubbed(this, 'alliance', a, b); else this.snub[b][a] = this.time; return this.deny(a, j.why); }
      }
      if (state === 'alliance') { dip.exec(this, 'alliance', a, b); if (a === PLAYER) dip.record(this, b, a, 'alliance', `${dip.leaderName(this, b)} of ${HOUSES[b].short} accepts your alliance.`, 'accepted'); return true; }
      this.setRelation(a, b, state);
      return true;
    }
    if (this.offers.some((o) => o.from === a && o.to === b && (o.kind || 'treaty') === 'treaty' && o.state === state)) return this.deny(a, `Your offer to ${B} is still waiting.`);
    if (cede >= 0 && !this.cedeable(cede, cede === a ? b : a)) return this.deny(a, cede === a ? 'You hold no village you could give up.' : `${B} holds no village it could give up.`);
    this.offers.push({ id: this.nextLetter++, from: a, to: b, kind: 'treaty', state, amount: coin || undefined, cede: cede >= 0 ? cede : undefined, cedeV: cede >= 0 ? this.cedeable(cede, cede === a ? b : a).id : undefined, t: this.time, expires: this.time + dip.DIPLO.expire.treaty });
    this.log(b === PLAYER ? PLAYER : -1, `${this.players[a].name} offers ${state === 'trade' ? 'a trade treaty' : state === 'alliance' ? 'an alliance' : this.termsText(a, b, coin, cede)}.`, 'info');
    return 'pending';
  }
  // The answer to a letter waiting on `team`. Several kinds: a treaty, an invitation into a war, a demand for tribute, a plea for aid.
  respondOffer(team, from, accept, id = null) {
    const i = this.offers.findIndex((o) => o.to === team && o.from === from && (id == null || o.id === id));
    if (i < 0) return false;
    const [o] = this.offers.splice(i, 1), kind = o.kind || 'treaty', N = HOUSES[from].short;
    const settle = (s) => dip.settleLetter(this, o.id, s);
    if (!accept) {
      settle('declined');
      if (kind === 'treaty') { this.snub[team][from] = this.time; if (o.state === 'alliance') dip.snubbed(this, 'alliance', from, team); }
      else dip.snubbed(this, kind, from, team, o);
      if (team === PLAYER) this.log(PLAYER, `You decline ${N}.`, 'info');
      return false;
    }
    if (!this.alive(from)) { settle('lapsed'); return false; }
    if (kind === 'treaty') {
      const bound = o.state === 'peace' && this.rel[o.from][o.to] === 'war' ? dip.boundTo(this, team, from) : null;   // T-132: sworn to a coalition
      if (bound) { this.offers.splice(i, 0, o); return this.deny(team, `You are sworn to the coalition under ${dip.leaderName(this, bound.leader)} of ${HOUSES[bound.leader].short}: its leader makes the peace with ${N}.`); }
      const fromWar = o.state === 'peace' && this.rel[o.from][o.to] === 'war', buys = fromWar && o.amount > 0;   // a peace that comes with coin: the one who asked pays
      const cede = fromWar && (o.cede === o.from || o.cede === o.to) ? o.cede : -1;   // a peace that comes with a village (T72)
      if (cede >= 0 && !this.cedeable(cede, cede === o.from ? o.to : o.from, o.cedeV)) { settle('lapsed'); return this.deny(team, `${cede === team ? 'You hold' : `${N} holds`} no village left to give up: the offer lapses.`); }
      if (o.state === 'alliance') dip.exec(this, 'alliance', from, team); else this.setRelation(o.from, o.to, o.state);
      if (buys) this.payPeace(o.from, o.to, o.amount);
      if (cede >= 0) this.cedeVillage(cede, cede === o.from ? o.to : o.from, o.cedeV);
      settle('accepted'); return true;
    }
    if (kind === 'marry') {   // T69 slice 2: a rival offered an heir of its own line into yours
      const k = o.heir != null ? this.lineOf(from).findIndex((h) => h.name === o.heir) : -1;
      const why = this.matchLapsed(from, team) || (o.heir != null && k < 0 ? `${o.heir} is no longer of the line of ${N}: the match is off.` : null);
      if (why) { settle('lapsed'); return this.deny(team, why); }
      settle('accepted'); return this.wedLines(from, team, k);
    }
    if (kind === 'tribute' || kind === 'aid') {
      if (this.players[team].gold < o.amount) { this.offers.splice(i, 0, o); return this.deny(team, `You do not have ${o.amount} coin.`); }
      dip.exec(this, kind, from, team, o); settle('accepted');
      this.log(team === PLAYER ? PLAYER : -1, kind === 'tribute' ? `You pay ${o.amount} coin to ${N}.` : `You send ${o.amount} coin to ${N}.`, 'info');
      return true;
    }
    if (kind === 'joinwar') {
      if (!this.alive(o.target)) { settle('lapsed'); return false; }
      dip.exec(this, 'joinwar', from, team, o); settle('accepted');
      const c = dip.coalitionOf(this, from);   // T-132: answering a coalition leader's call makes you one of its members (bound like them: its leader's peace is yours)
      const sworn = c && c.state === 'war' && c.leader === from && c.against === o.target && !dip.coalitionOf(this, team) && this.rel[team][o.target] === 'war';
      if (sworn) c.members.push(team);
      this.log(team === PLAYER ? PLAYER : -1, `You join ${N} against ${HOUSES[o.target].short}${sworn ? ', sworn to the coalition: you make no peace of your own, and its leader\'s peace is yours' : ''}.`, 'war');
      return true;
    }
    return false;
  }
  // letters left unanswered lapse; ignoring a demand or a call to arms counts as refusing it
  updateDiplomacy(dt) {
    for (const x of (this.asks || []).filter((q) => this.time >= q.at)) {   // envoys come back with an answer
      this.asks = this.asks.filter((q) => q !== x);
      if (!this.alive(x.to) || !this.alive(x.from)) continue;
      this._envoy = true; const ok = this.proposeRelation(x.from, x.to, x.state, true, x.coin || 0, x.cede ?? -1); this._envoy = false;   // (the refusal comes in the letter, not twice)
      const who = `${dip.leaderName(this, x.to)} of ${HOUSES[x.to].short}`;
      const yes = { trade: 'Our markets are open to your caravans, and yours to ours. Let the trade begin.', alliance: 'You have my hand and my word. Our houses stand together.', peace: x.cede === x.to ? 'It is a hard price, but we pay it. The village is yours; let the swords rest.' : x.cede === x.from ? 'The village is accepted. Let the swords rest; there is peace between us.' : x.coin ? 'Your coin is received. Let the swords rest; there is peace between us.' : 'Let the swords rest. There is peace between us.' }[x.state];
      const text = ok ? `${who}: "${yes}"` : `${who} declines your offer of ${x.state === 'trade' ? 'a trade treaty' : x.state === 'alliance' ? 'an alliance' : 'peace'}: ${this.diploNote || 'no reason given.'}`;
      if (x.state !== 'alliance' || !ok) dip.record(this, x.to, x.from, x.state, text, ok ? 'accepted' : 'declined');   // (an accepted alliance writes its own letter)
      this.log(PLAYER, text, ok ? 'good' : 'warn');
    }
    this._opT -= dt;
    if (this._opT <= 0) { this._opT = dip.DIPLO.opinionEvery; dip.drift(this); }
    this._coalT = (this._coalT ?? 0) - dt;
    if (this._coalT <= 0) { this._coalT = COALITION.every; if (this.aiOn) dip.updateCoalitions(this); }   // coalition wars (T66)
    for (let i = this.offers.length - 1; i >= 0; i--) {
      const o = this.offers[i];
      if (o.expires == null) o.expires = this.time + dip.DIPLO.expire.treaty;
      if (this.time < o.expires) continue;
      this.offers.splice(i, 1); dip.settleLetter(this, o.id, 'ignored');
      if ((o.kind === 'tribute' || o.kind === 'joinwar' || o.kind === 'aid' || o.kind === 'marry') && this.players[o.to]) dip.snubbed(this, o.kind, o.from, o.to, o);
    }
  }
  // how hard each house leans on the independent and rival villages around it, and how many villages lean its way (cached: it walks every village)
  influenceMap() {
    if (this._infl && this.time - this._inflT < 3) return this._infl;
    const pull = new Array(this.houses).fill(0), leaning = new Array(this.houses).fill(0);
    for (const v of this.villages) {
      const pv = this.pullsFor(v);
      for (let i = 0; i < this.houses; i++) if (v.owner !== i) pull[i] += pv[i];
      if (v.owner < 0 && v.lean >= 0) leaning[v.lean]++;
    }
    this._inflT = this.time; return (this._infl = { pull, leaning });
  }
  opinionShift(a, b, d, why) { dip.shift(this, a, b, d, why); }
  // ---- what the player may ask of another house -------------------------------------------------------
  giveGift(a, b, amount) {
    this.diploNote = '';
    if (!this.alive(b) || a === b || !this.known[a][b]) return this.deny(a, 'You have not met them.');
    amount = Math.floor(amount);
    if (amount < dip.DIPLO.minGiftGold) return this.deny(a, `A gift of less than ${dip.DIPLO.minGiftGold} coin insults them.`);
    if (this.players[a].gold < amount) return this.deny(a, 'You do not have that much coin.');
    const pr = this.players[b].persona || { greed: 0.5 };
    this.players[a].gold -= amount; this.players[b].gold += amount;
    const fresh = dip.cooled(this, a, b, 'gift'); dip.stamp(this, a, b, 'gift');
    this.opinionShift(b, a, Math.min(18, (amount / 6) * (1 + pr.greed * 0.5)) * (fresh ? 1 : 0.3), 'sent a gift');
    const text = `${this.players[a].name} sends ${amount} coin to ${HOUSES[b].short}.`;
    dip.record(this, a, b, 'gift', text, 'note'); this.log(a === PLAYER || b === PLAYER ? PLAYER : -1, text, 'info');
    return true;
  }
  // T68: `a` calls every AI house it has met into a coalition against D (diplomacy.js callCoalition); refused with reasons
  callCoalition(a, D) {
    this.diploNote = '';
    if (!Number.isInteger(D) || !this.players[D]) return this.deny(a, 'Choose a house to stand against.');
    const r = dip.callCoalition(this, a, D);
    if (!r.ok) return this.deny(a, r.why);
    const N = HOUSES[D].short, no = r.refused.map((x) => HOUSES[x.t].short);
    if (a === PLAYER) this.log(PLAYER, `${r.willing.map((m) => HOUSES[m].short).join(', ')} answer your call and march on ${N} under your banner${no.length ? `; ${no.join(', ')} stay out (see the Council)` : ''}.`, 'good');
    return true;
  }
  askOf(a, b, kind, ctx = {}) {   // kind: demand | askwar | askaid
    this.diploNote = '';
    if (!this.alive(b) || a === b || !this.known[a][b]) return this.deny(a, 'You have not met them.');
    if (!this.players[b].ai) return this.deny(a, 'Only rival lords answer at once.');
    const map = { demand: 'tribute', askwar: 'joinwar', askaid: 'aid' }, jk = map[kind];
    if (!dip.cooled(this, a, b, kind)) return this.deny(a, `${HOUSES[b].short} has heard enough from you for now.`);
    if (kind === 'askwar' && (this.rel[a][b] === 'war')) return this.deny(a, 'You are at war with them.');
    if (kind === 'askwar' && (ctx.target == null || ctx.target === a || ctx.target === b || !this.alive(ctx.target))) return this.deny(a, 'Choose a house to fight.');
    if (ctx.amount != null && (this.players[a].gold < 0)) return false;
    dip.stamp(this, a, b, kind);
    const j = dip.judge(this, jk, a, b, ctx);
    const who = `${dip.leaderName(this, b)} of ${HOUSES[b].short}`;
    if (!j.ok) {
      if (kind === 'demand') this.opinionShift(b, a, -12, 'demanded tribute'); else if (kind === 'askwar') this.opinionShift(b, a, -2); else this.opinionShift(b, a, -1);
      dip.record(this, b, a, kind, `${who} refuses: ${j.why}`, 'declined'); return this.deny(a, j.why);
    }
    dip.exec(this, jk, a, b, ctx);
    const text = kind === 'demand' ? `${who} pays ${ctx.amount} coin to avoid trouble.` : kind === 'askwar' ? `${who} agrees to fight ${HOUSES[ctx.target].short}.` : `${who} sends ${ctx.amount} coin.`;
    dip.record(this, b, a, kind, text, 'accepted'); this.log(a === PLAYER ? PLAYER : -1, text, 'good');
    return true;
  }

  // ---- stockpile economy: smelting, arms, science, contented villages ----------------------
  smelt(b, p, dt) {
    if (!b.job) {
      const opts = Object.entries(SMELT).filter(([, r]) => Object.entries(r.in).every(([k, n]) => p[k] >= n)).sort((x, y) => p[x[0]] - p[y[0]]);
      if (!opts.length) { b.working = false; return; }
      const [kind, r] = opts[0];
      for (const [k, n] of Object.entries(r.in)) p[k] -= n;
      b.job = { kind, t: 0 };
    }
    b.working = true;
    const dist = this.districtAt(b.team, b.x, b.y);
    b.job.t += dt * (dist ? 0.8 + 0.15 * dist.score + (dist.links.supply > 0 ? 0.3 : 0) : DISTRICT.lone);   // ore on the doorstep and a market to sell to: a foundry in a community works fastest; alone it crawls
    if (b.job.t >= SMELT[b.job.kind].time) {
      p[b.job.kind] += 1;
      if (b.team === PLAYER) this.floaters.push({ x: b.x, y: b.y - 1, text: `+1`, res: b.job.kind, age: 0 });
      b.job = null;
    }
  }
  // T60: the tier a house plays at (its own from Skirmish setup, else the match's) and the player's handicap
  diffOf(team) { return DIFFICULTY[this.players[team]?.level] || this.diff; }
  levelOf(team) { const k = this.players[team]?.level; return DIFFICULTY[k] ? k : this.diffKey; }
  startMulFor(h) { return HANDICAP[h]?.start ?? this.diff.playerMul; }
  get startMul() { return this.startMulFor(this.players?.[PLAYER]?.handicap || 'fair'); }
  // every coin that comes in is booked by source, so the treasury strip can show where the money comes from
  earn(team, src, amt) {
    const p = this.players[team];
    if (!(amt > 0)) return;
    if (p.ai) amt *= this.diffOf(team).aiMul; else if (p.handicap) amt *= HANDICAP[p.handicap]?.earn ?? 1;
    p.gold += amt; p.earnedTotal += amt; p.acc[src] = (p.acc[src] || 0) + amt;
    if (team === PLAYER && amt >= 3 && (src === 'trade' || src === 'sales' || src === 'loot')) { const m = this.seatOf(PLAYER); if (m) this.sfx('coin', m.x, m.y); }
  }
  // the army's pay: due every second, taken from the purse; an empty purse breeds trouble
  payWages(p, dt, paid = null) {
    let rate = 0, n = 0, list = [];
    if (paid) { list = paid; n = list.length; }   // (Speed, T18: updateEconomy lists every house's paid men in one pass, in the units' order)
    else for (const u of this.units) if (u.team === p.team && u.hp > 0 && WAGE[u.kind]) { n++; list.push(u); }
    if (list.some((u) => u.merc)) {   // a company is paid in full, MERC.wage times a soldier's pay, and never among the household's free men (T78)
      for (const u of list) if (u.merc) rate += WAGE[u.kind] * MERC.wage;
      list = list.filter((u) => !u.merc); n = list.length;
    }
    if (n > WAGE_FREE) { list.sort((a, b) => WAGE[b.kind] - WAGE[a.kind]); for (let i = WAGE_FREE; i < n; i++) rate += WAGE[list[i].kind]; }
    p.wageRate = rate;
    p.wageDebt += rate * dt;
    if (p.wageDebt >= 1) {
      const pay = Math.min(Math.floor(p.wageDebt), Math.floor(p.gold));
      if (pay > 0) { p.gold -= pay; p.wageDebt -= pay; p.spent += pay; }
      if (p.wageDebt >= 3) { p.brokeT += dt; } else p.brokeT = Math.max(0, p.brokeT - dt);
    } else p.brokeT = Math.max(0, p.brokeT - dt);
    p.broke = p.brokeT > BROKE.grace;
    if (p.broke && list.length > WAGE_FREE) {
      p.deserterT += dt;
      if (p.deserterT >= BROKE.desertEvery) {
        p.deserterT = 0;
        const d = list.filter((u) => WAGE[u.kind]).sort((a, b) => a.hp - b.hp)[0];
        if (d) { d.hp = 0; this.log(p.team === PLAYER ? PLAYER : -1, `${d.name || 'A soldier'} deserts for want of pay.`, 'bad'); p.wageDebt = Math.max(0, p.wageDebt - 3); }
      }
    } else p.deserterT = 0;
  }
  // a market buys from the stockpile at a fraction of worth that sags as you sell and recovers with time
  sellPrice(b, k) { const glut = b.glut?.[k] || 0; return Math.max(SELL.floor, 1 / (1 + glut / SELL.glut)) * SELL.rate * RES_VALUE[k] / RES_VALUE.gold; }
  sellGoods(team, marketId, good, amount) {
    const b = this.byId.get(marketId), p = this.players[team], say = (m) => { if (team === PLAYER) this.log(team, m, 'warn'); return 0; };
    if (!b || b.team !== team || b.kind !== 'market' || b.built < 1 || b.hp <= 0) return say('Goods are sold at one of your markets.');
    if (!ALL_GOODS.includes(good) || good === 'gold') return say('Nothing to sell there.');
    b.glut ||= {};
    let n = Math.min(Math.floor(p[good] || 0), Math.floor(amount || 20)), got = 0;
    if (n < 1) return say(`You have no ${GOOD_LABEL[good].toLowerCase()} to sell.`);
    for (let i = 0; i < n; i++) { got += this.sellPrice(b, good); b.glut[good] = (b.glut[good] || 0) + 1; }
    p[good] -= n; this.earn(team, 'sales', got);
    if (team === PLAYER) { this.floaters.push({ x: b.x, y: b.y - 1, text: `+${Math.round(got)}`, res: 'gold', age: 0 }); this.log(team, `Sold ${n} ${GOOD_LABEL[good].toLowerCase()} for ${Math.round(got)} coin.`, 'good'); }
    return Math.round(got);
  }

  updateEconomy(dt) {
    const paid = new Map();
    for (const u of this.units) if (u.hp > 0 && WAGE[u.kind]) { let l = paid.get(u.team); if (!l) paid.set(u.team, (l = [])); l.push(u); }
    for (const p of this.players) {
      if (!p.alive) continue;
      this.payWages(p, dt, paid.get(p.team) || []);
      p.rateT = (p.rateT || 0) + dt;
      if (p.rateT >= 1) {   // smoothed income by source, per second
        for (const k of INCOME_SOURCES) { p.inc[k] = (p.inc[k] || 0) * 0.92 + ((p.acc[k] || 0) / p.rateT) * 0.08; p.acc[k] = 0; }
        p.rateT = 0;
      }
      // forge: steel -> arms levels
      if (p.arms < 3 && p.steel >= ARMS_STEEL + (this.hasBuilding(p.team, 'armoury') ? FORGE_RESERVE : 0) && this.hasBuilding(p.team, 'forge')) {   // with an armoury, the forge leaves it steel for kit
        p.armsT += dt;
        if (p.armsT >= 14) { p.armsT = 0; p.steel -= ARMS_STEEL; p.arms++; this.log(p.team === PLAYER ? PLAYER : -1, `${p.name}'s forges turn out better arms (level ${p.arms}).`, p.team === PLAYER ? 'good' : 'info'); }
      } else p.armsT = 0;
      // the science division: academies make learning, which pays for the research under way
      this.updateScience(p, dt);
    }
    // villages: a ware from the stockpile keeps a village content while a market, tavern or temple stands near it
    for (const v of this.villages) {
      if (v.joyT > 0) v.joyT -= dt;
      if (v.owner < 0) { v.joyT = 0; continue; }
      if (!(v.joyT > 0)) {
        const p = this.players[v.owner];
        if (p.ware >= 1 && this.teamB(v.owner).some((b) => b.team === v.owner && b.built >= 1 && b.hp > 0 && (b.kind === 'market' || b.kind === 'tavern' || b.kind === 'temple') && Math.hypot(b.x - v.x, b.y - v.y) <= 20)) {
          p.ware -= 1; v.joyT = WARE_JOY.secs; v.joyBy = 'ware';
          if (v.owner === PLAYER) this.log(PLAYER, `${v.name} rejoices over fine ware.`, 'good');
        }
      }
    }
  }

  // ------------------------------------------------------------------ main tick
  tick(dt) {
    if (this.outcome) return;
    this.time += dt;
    this.visT -= dt;
    if (this.visT <= 0) { this.updateVisibility(); this.visT = 0.25; }
    this.updateKings(dt); this.updateAuras();
    this.updateDiplomacy(dt);
    this.updateSeason(dt);
    this.updateBuildings(dt);
    this.updateEconomy(dt);
    this.updateVillages(dt);
    this.updateWanderers(dt);
    this.updateSally(dt);
    this.updateUnits(dt); this.updateGear(dt); this.separate(dt); this.autoCamels(dt);
    this.updateProjectiles(dt); this.updateBattles(dt); this.updateNeeds(dt); this.updateWorks(dt); this.updateMercs(); this.updateCamps(dt); this.updateShrines(dt); this.updateRelics(dt); this.updateOutlaws(dt);
    if (this.aiOn) updateAI(this, dt);
    this.cleanup();
    this.checkEnd(dt);
  }

  updateBuildings(dt) {
    if (this._crewT === undefined || (this._crewT -= dt) <= 0) this.refreshCrews();
    for (const b of this.buildings) {
      if (b.hp <= 0) continue;
      b.flash = Math.max(0, b.flash - dt);
      if (b.built < 1) continue;
      const p = this.players[b.team];
      switch (b.kind) {
        case 'farm': p.food += 0.8 * dt * (FARM_SOIL[this.terrain[Math.floor(b.y) * this.W + Math.floor(b.x)]] || 0.9) * (this.nearBuilding(b, 'mill', 8) ? 1.25 : 1) * (this.hasTech(p.team, 'husbandry') ? 1.15 : 1) * this.seasonMul('farm'); break;
        case 'foundry': this.smelt(b, p, dt); break;
        case 'mine': this.tickMine(b, dt); break;
        case 'keep': this.tickKeep(b, dt); this.keepFire(b, dt); break;
        case 'tavern': if (!b.roster) { b.roster = this.newRoster(); b.rosterT = TAVERN_REFRESH; } else if ((b.rosterT -= dt) <= 0) { b.roster = this.newRoster(); b.rosterT = TAVERN_REFRESH; }
          this.earn(b.team, 'tavern', 0.35 * dt); break;
        case 'market': this.earn(b.team, 'market', this.consumerIncome(b) * dt); this.supplyMarket(b, p, dt); this.consumeShelf(b, dt); if (b.glut) for (const k in b.glut) b.glut[k] = Math.max(0, b.glut[k] - SELL.decay * dt); break;
        case 'temple': if (this.hasBuilding(b.team, 'academy')) this.earn(b.team, 'temple', 0.3 * dt); break;
        case 'academy': {
          let n = 0;
          for (const u of this.unitsNear(b.x, b.y, 8)) if (u.team === b.team && u.kind === 'scholar' && u.hp > 0 && Math.hypot(u.x - b.x, u.y - b.y) < 8) n++;
          b.scholars = Math.min(4, n);
          break;
        }
        case 'tower': this.towerFire(b, dt); break;
        case 'armoury': this.tickArmoury(b, dt); break;
        default: break;
      }
      if (b.repeat) this.tickRepeat(b);
      if (b.queue.length) {
        const q = b.queue[0];
        q.t += dt * (this.time - (b._spyT ?? -9) < 1 ? SPY_COVER.slow : 1);   // (a rival's spy inside slows the work)
        if (q.t >= UNITS[q.kind].time) {
          b.queue.shift();
          const u = this.addUnit(q.kind, b.team, b.x + (this.roll() - 0.5) * 1.2, b.ty + b.size + 0.7);
          u.from = b.id; this.equip(u);
          if (b.rally) {
            const node = b.rally.nodeId != null ? this.resources[b.rally.nodeId] : null;
            if (node && node.amount > 0 && u.kind === 'serf') this.cmdGather([u], node);
            else this.cmdMove([u], b.rally.x, b.rally.y);
          }
          if (b.team === PLAYER) { this.log(PLAYER, `${UNITS[q.kind].label} trained.`, 'info'); this.sfx('ready', b.x, b.y); }
        }
      }
    }
  }
  nearBuilding(b, kind, r) {
    return this.kindB(b.team, kind).some((o) => o.team === b.team && o.kind === kind && o.built >= 1 && o.hp > 0 && Math.hypot(o.x - b.x, o.y - b.y) <= r);
  }

  towerFire(b, dt) {
    b.cooldown -= dt;
    if (b.cooldown > 0) return;
    const s = BUILDINGS.tower;
    let best = null, bd = s.range + (this.hasTech(b.team, 'engineering') ? 2 : 0);
    for (const u of this.unitsNear(b.x, b.y, bd)) {
      if (u.hp <= 0 || u.inside || u.hidden || !this.isEnemy(b.team, u.team) || this.passesFor(u, b.team)) continue;
      const d = Math.hypot(u.x - b.x, u.y - b.y);
      if (d < bd) { best = u; bd = d; }
    }
    if (!best) return;
    b.cooldown = s.cd;
    this.projectiles.push({ x: b.x, y: b.y - 0.5, targetId: best.id, dmg: s.dmg, team: b.team }); this.sfx('arrow', b.x, b.y);
  }

  // a garrisoned keep shoots back (T43): one arrow per KEEP_ARROWS.per folk inside, each at the next nearest foe in range
  keepArrows(b) { return b.built >= 1 && b.hp > 0 ? Math.min(KEEP_ARROWS.cap, Math.floor((b.garrison?.length || 0) / KEEP_ARROWS.per)) + (b.works?.wall ? WORKS.wall.arrows : 0) : 0; }   // (a Curtain Wall keeps its own watch: more arrows, garrison or none, T12)
  keepRange(b) { return KEEP_ARROWS.range + (this.hasTech(b.team, 'engineering') ? 2 : 0); }
  keepFire(b, dt) {
    b.arrowT = (b.arrowT || 0) - dt;
    if (b.arrowT > 0) return;
    const n = this.keepArrows(b);
    if (!n) { b.arrowT = 0; return; }
    const r = this.keepRange(b), foes = [];
    for (const u of this.units) {
      if (u.hp <= 0 || u.inside || u.hidden || !this.isEnemy(b.team, u.team) || this.passesFor(u, b.team)) continue;
      const d = Math.hypot(u.x - b.x, u.y - b.y);
      if (d < r) foes.push({ u, d });
    }
    if (!foes.length) return;
    foes.sort((a, c) => a.d - c.d || a.u.id - c.u.id);
    b.arrowT = KEEP_ARROWS.cd;
    for (let i = 0; i < n; i++) this.projectiles.push({ x: b.x, y: b.y - 1, targetId: foes[i % foes.length].u.id, dmg: KEEP_ARROWS.dmg, team: b.team });
    this.sfx('arrow', b.x, b.y);
  }

  // idle soldiers of the lord standing around a village (an occupation force)
  watchersOf(v) {
    let n = 0;
    for (const u of this.unitsNear(v.x, v.y, 7)) if (u.team === v.owner && u.hp > 0 && !u.inside && SOLDIER.has(u.kind) && u.task.type === 'idle' && Math.hypot(u.x - v.x, u.y - v.y) <= 7) n += this.guardWeight(u);
    return n;
  }
  // soldiers keeping a castle: those garrisoned inside plus idle ones standing watch nearby
  guardOf(b) {
    let n = 0;
    for (const id of b.garrison || []) { const u = this.byId.get(id); if (u && u.hp > 0 && SOLDIER.has(u.kind)) n += this.guardWeight(u); }
    for (const u of this.unitsNear(b.x, b.y, GUARD.watch + b.size / 2)) if (u.team === b.team && u.hp > 0 && !u.inside && SOLDIER.has(u.kind) && u.task.type === 'idle' && Math.hypot(u.x - b.x, u.y - b.y) <= GUARD.watch + b.size / 2) n += this.guardWeight(u);
    return n;
  }
  // influence of each house on a village: sum over its seats, falling off linearly with distance
  pullsFor(v) {
    (this.work ||= { paths: 0, nodes: 0, pulls: 0 }).pulls++;
    const pulls = new Array(this.houses).fill(0);
    for (const b of this.fixedNearSorted(this.buildings, v.x, v.y, INF_REACH)) {   // (Speed, T18: those that can reach it, in the same order)
      const inf = INFLUENCE[b.kind];
      if (!inf || b.hp <= 0 || b.built < 1) continue;
      const d = Math.hypot(v.x - b.x, v.y - b.y);
      if (d >= inf.r) continue;
      let p = (1 - d / inf.r) * inf.w;
      if (inf.guard) p *= GUARD.floor + (1 - GUARD.floor) * Math.min(1, this.guardOf(b) / GUARD.full);
      if (b.kind === 'academy') p *= 1 + 0.3 * (b.scholars || 0);
      if (b.works?.hall) p *= WORKS.hall.pull;   // a Great Hall (T12)
      pulls[b.team] += p;
    }
    for (let t = 0; t < this.houses; t++) for (const b of this.kindB(t, 'mine')) if (b._crew && b.kind === 'mine') for (const c of b._crew.list) if (c.v === v) pulls[b.team] += c.n * MINE_JOBS.pull;   // jobs at the mine win the village's goodwill
    for (const o of this.fixedNearSorted(this.villages, v.x, v.y, INFLUENCE_HOME.r + VILLAGE_SIZE)) {   // villages you hold lean on the ones around them, steadier with soldiers inside
      if (o === v || o.owner < 0) continue;
      const d = Math.hypot(v.x - o.x, v.y - o.y), inf = INFLUENCE_HOME;
      if (d >= inf.r) continue;
      pulls[o.owner] += (1 - d / inf.r) * inf.w * (GUARD.floor + (1 - GUARD.floor) * Math.min(1, this.garrisonWeight(o) / GUARD.full));
    }
    for (const p of this.players) {   // a ruler among the folk sways them: handshakes, feasts, promises
      const k = this._kings?.[p.team]; if (!k || k.inside || !p.alive) continue;
      const d = Math.hypot(v.x - k.x, v.y - k.y); if (d >= KING.pullR) continue;
      pulls[p.team] += KING.pull * (1 - d / KING.pullR) * (1 + RANK_BONUS.guard * (k.rank || 0)) * (k.reign === 'diplomat' ? HEIR.traits.diplomat.pull : 1);   // (a diplomat king sways further, T65)
    }
    for (const e of this._aura?.envoy || []) {   // an envoy from a far land talks the folk round
      if (e.inside) continue; const d = Math.hypot(v.x - e.x, v.y - e.y); if (d < PERK.envoyR) pulls[e.team] += PERK.envoy * (1 - d / PERK.envoyR);
    }
    for (const w of v.news || []) pulls[w.team] += w.amt;   // word brought by wanderers from a village that team holds
    return pulls;
  }

  // Speed (T18, part 2): each village is worked out every VILLAGE_STEP seconds (four ticks) with all the time it has gathered
  // since, so rates and totals are as before and a village notices a change at most 0.15 s later. Each keeps its own countdown
  // (saved with it), started a quarter-step apart by its id so a quarter of them are worked out each tick, whatever the tick's
  // length. Its flash (drawing only) still fades every tick.
  updateVillages(dt) {
    for (const v of this.villages) {
      v.flash = Math.max(0, v.flash - dt);
      v._vdt = (v._vdt || 0) + dt;
      if (v._vw === undefined) v._vw = (v.id % 4) * (VILLAGE_STEP / 4);
      v._vw -= dt;
      if (v._vw > 1e-9) continue;
      v._vw = Math.max(0, v._vw + VILLAGE_STEP);
      const vdt = v._vdt; v._vdt = 0;
      this.updateVillage(v, vdt);
    }
  }
  updateVillage(v, dt) {
    {
      { // villages restock slowly: mining camps dig more ore than they started with
        const base = VILLAGE_KINDS[v.kind].stores;
        // the village purse refills from its folk's trade: bigger villages pay out more coin
        if (base.gold) v.stores.gold = Math.min(base.gold * 1.5, (v.stores.gold || 0) + (0.04 + v.pop * 0.012) * dt);
        for (const k in base) { if (k === 'gold') continue; const cap = v.kind === 'mine' && MATS.includes(k) ? base[k] * 1.5 : base[k]; if ((v.stores[k] || 0) < cap) v.stores[k] = Math.min(cap, (v.stores[k] || 0) + (v.kind === 'mine' && MATS.includes(k) ? 0.12 : 0.05) * dt); }
      }
      { // the folk eat from the village store: fed villages grow, dry ones shrink
        const food = v.stores.food || 0;
        v.stores.food = Math.max(0, food - v.pop * POP_FOOD * this.villageEat() * dt);
        if (v.owner >= 0 && this.players[v.owner]?.hungry) v.loyalty = Math.max(0, v.loyalty - SEASON.hungry.loyalty * dt);   // a hungry lord's villages grumble (T07)
        v.hunger = food < 2 ? 1 : 0;
        if (v.founded && v.owner >= 0) v.stores.food = Math.min(90, (v.stores.food || 0) + (0.08 + v.pop * 0.0045) * dt);   // their own fields
        if (food > 10 && v.pop < v.popMax) v.pop = Math.min(v.popMax, v.pop + dt / (v.founded ? FOUND.grow : POP_GROW));
        else if (food < 2 && v.pop > 2) v.pop = Math.max(2, v.pop - dt / 90);
      }
      { // a quarter of the folk muster at the walls while the village is under attack, and go back in afterwards
        const want = v.hitT > 0 ? Math.floor(v.pop * MILITIA.share) : 0;
        v.mT = (v.mT || 0) + dt; v.militia = v.militia || 0;
        if (v.mT >= MILITIA.rampEvery) { v.mT = 0; if (v.militia < want) v.militia++; else if (v.militia > want) v.militia--; }
        if (v.news?.length) { for (const w of v.news) w.t -= dt; v.news = v.news.filter((w) => w.t > 0); }
        v.wanderT = (v.wanderT ?? (WANDER.every[0] + this.roll() * (WANDER.every[1] - WANDER.every[0]))) - dt * (v.hunger ? 3 : 1);
        if (v.wanderT <= 0) { v.wanderT = WANDER.every[0] + this.roll() * (WANDER.every[1] - WANDER.every[0]); this.sendWanderers(v); }
      }
      if (v.hitT > 0) v.hitT -= dt;
      else if (v.protection < v.maxProtection) v.protection = Math.min(v.maxProtection, v.protection + 1.5 * dt);
      // who leans on this village is worked out twice a second, not every tick (there are hundreds of villages on the big board)
      if (v._pt === undefined || (v._pt -= dt) <= 0) { v._pulls = this.pullsFor(v); v._pt = 0.4 + (v.id % 5) * 0.08; }
      const pulls = v._pulls;
      let best = -1, bp = 0;
      pulls.forEach((p, t) => { if (t !== v.owner && p > bp) { bp = p; best = t; } });
      if (v.owner < 0) {
        if (best >= 0 && bp > 0.02) {
          v.lean = best;
          v.loyalty = Math.min(100, v.loyalty + bp * LOYALTY_RATE * FREE_RATE * (v.spyFlip === best ? 2.5 : 1) * dt);
        } else {
          const base = VILLAGE_KINDS[v.kind].loyalty;
          v.loyalty += (base - v.loyalty) * 0.03 * dt;
        }
        if (v.loyalty >= SUBMIT_LOYALTY && v.lean >= 0 && this.alive(v.lean)) this.submit(v, v.lean, v.spyFlip === v.lean ? 'spy' : 'castle');
      } else {
        const vd = this.districtAt(v.owner, v.x, v.y), own = pulls[v.owner] + 0.12 * Math.min(6, this.garrisonWeight(v) + this.watchersOf(v)) + (vd ? 0.06 * vd.score : 0);   // soldiers billeted in or standing watch over the village steady it
        const net = own - bp;
        if (own === 0 && bp === 0) v.loyalty = Math.max(0, v.loyalty - 0.06 * dt); // a lord far away is slowly forgotten
        else v.loyalty = Math.max(0, Math.min(100, v.loyalty + net * (net > 0 && this.time - (this.players[v.owner].routT ?? -1e9) < RETREAT.shame ? RETREAT.regain : 1) * LOYALTY_RATE * dt));   // (after a rout faith comes back slowly)
        if (v.loyalty <= 8) {
          const lost = v.owner;
          this.ejectAll(v);
          v.owner = -1; this._vOwn = null; v.lean = best; v.loyalty = 18; v.spyFlip = -1;
          this.log(lost, `${v.name} slips from its lord.`, 'warn');
        } else {
          const spec = VILLAGE_KINDS[v.kind].tribute, ts = this.tributeShare(v, vd), rate = ts.rate, p = this.players[v.owner];
          const joy = ts.joy; p.food += spec.food * rate * joy * dt; p.wood += spec.wood * rate * joy * dt; this.earn(v.owner, 'tribute', spec.gold * rate * joy * dt); this.earn(v.owner, 'tax', v.pop * TAX * (v.loyalty / 100) * dt);
          if (v.joyT > 0) v.loyalty = Math.min(100, v.loyalty + 0.5 * dt);
        }
      }
    }
  }

  // a held village's tribute against its kind's base: loyalty and size (`rate`), rejoicing and the district (`joy`); the panel shows the same numbers (T-102)
  tributeShare(v, vd = v.owner >= 0 ? this.districtAt(v.owner, v.x, v.y) : null) {
    const loy = 0.4 + (0.8 * v.loyalty) / 100, size = 0.5 + 0.7 * (v.pop / v.popMax), glad = v.joyT > 0 ? WARE_JOY.tribute : 1, dist = vd ? 1 + 0.12 * vd.score : 1;
    const crown = v.owner >= 0 && this.kingOf(v.owner)?.reign === 'steward' ? 1 + HEIR.traits.steward.tribute : 1;   // a steward king (T65)
    return { loy, size, glad, dist, crown, rate: loy * size, joy: glad * dist * crown, total: loy * size * glad * dist * crown };
  }

  // the village a building belongs to: the nearest one whose walls are within TOWN_RANGE tiles of it
  townOf(b) {
    let best = null, bd = TOWN_RANGE + 0.01;
    for (const v of this.villages) {
      const dx = Math.max(v.tx - (b.tx + b.size), b.tx - (v.tx + VILLAGE_SIZE), 0), dy = Math.max(v.ty - (b.ty + b.size), b.ty - (v.ty + VILLAGE_SIZE), 0), d = Math.max(dx, dy);
      if (d < bd) { bd = d; best = v; }
    }
    return best;
  }
  // when a village changes hands, the buildings of the old lord that stand in its town go with it
  claimTown(v, team, prev) {
    let n = 0;
    for (const b of this.buildings) {
      if (b.hp <= 0 || b.kind === 'village' || b.team === team || b.team !== prev || prev < 0) continue;
      if (this.townOf(b) !== v) continue;
      this.ejectAll(b); b.queue = []; b.craft = []; b.drills = b.drills && []; b.levy = null; b.rally = null; b.repeat = null; b.repeatWhy = null; b.team = team; b.town = v.id; b.flash = 1; n++; this._bIdx = null;   // (the index of buildings by house: see bIdx)
      for (const u of this.units) if (u.team !== team && u.task?.buildingId === b.id) { u.task = { type: 'idle' }; u.path = []; }
    }
    if (n) { this.recomputeWalk?.(); this.updateVisibility?.(true); }
    return n;
  }

  submit(v, team, how) {
    if (v.owner === team) return;
    const prev = v.owner;
    this.ejectAll(v);
    v.owner = team; this._vOwn = null; v.lean = team; v.spyFlip = -1; if (team === PLAYER) this.sfx('fanfare', v.x, v.y);
    const fv = this.battleAt(v.x, v.y); if (fv && this.time - fv.t1 < BATTLE.quiet) fv.villages.push({ id: v.id, name: v.name, to: team, from: prev });
    this.bookVillage(team, prev);   // (a village taken from a house you are at war with counts in the war book, T71)
    const taken = this.claimTown(v, team, prev);
    let spoils = null;
    if (how === 'pillage') { v.pop = Math.max(2, v.pop * (1 - SACK.killed)); spoils = this.plunder(v, team); }   // the sack costs lives
    v.loyalty = how === 'pillage' ? 48 : 62;
    v.protection = v.maxProtection * 0.4;
    v.hitT = 0; v.flash = 1;
    if (prev >= 0 && prev !== team && how !== 'cede') { this.opinionShift(prev, team, how === 'pillage' ? -20 : -10, how === 'pillage' ? `sacked ${v.name}` : `swayed ${v.name} away`); dip.wronged(this, prev, team, how === 'pillage' ? `sacked ${v.name}` : `took ${v.name}`); }
    const who = HOUSES[team].short;
    const text = { pillage: `${v.name} falls to ${who} after the sack.`, castle: `${v.name} bows to ${who}'s influence.`, spy: `${v.name} is turned by ${who}'s spy.`, cede: `${v.name} is ceded to ${who} in the peace.` }[how] || `${v.name} submits to ${who}.`;
    this.heardOf(v);   // (the news below names the new lord, so the map must not still show the old one: T-093)
    this.log(team === PLAYER || prev === PLAYER ? PLAYER : -1, text + (taken ? ` ${taken} building${taken > 1 ? 's' : ''} in the town change hands.` : '') + (spoils ? ' ' + spoils.text : ''), team === PLAYER ? 'good' : 'warn');
  }

  // When foes come near a garrisoned keep, tower, barracks or village (or something in its town is being hit), the soldiers inside march out and fight.
  // doIdle then has them assess the town and go back in once it is quiet.
  updateSally(dt) {
    this._sallyT = (this._sallyT ?? 0) - dt;
    if (this._sallyT > 0) return;
    this._sallyT = SALLY.every;
    const posts = [...this.buildings, ...this.villages].filter((t) => t.garrison?.length && t.hp > 0 || (t.type === 'village' && t.garrison?.length));
    if (!posts.length) return;
    for (const t of posts) {
      const team = t.type === 'village' ? t.owner : t.team;
      if (team < 0 || (t.type === 'building' && t.built < 1)) continue;
      const r = t.type === 'village' || t.kind === 'keep' ? SALLY.townR : SALLY.postR;
      const foe = this.closestEnemy({ x: t.x, y: t.y }, r, team);
      if (!foe) continue;
      for (const id of t.garrison.slice()) {
        const u = this.byId.get(id); if (!u || u.hp <= 0 || u.drilling || !this.ranked(u) || u.kind === 'recruit' && false) continue;
        if (u.kind === 'king' && u.hp < u.maxHp * 0.6) continue;   // a wounded king stays behind the walls
        this.eject(u, t); u.sally = t.id; u.task = { type: 'attack', targetId: foe.id }; u.repathT = 0;
      }
    }
  }

  // Folk keep a little room: units that overlap are eased apart (never into blocked ground), so a marching group is a column of people, not one body.
  separate(dt) {
    this.rescueStranded();
    const R = 1.0, W = this.W, cells = new Map(), live = [];
    for (const u of this.units) if (u.hp > 0 && !u.inside) { live.push(u); const k = Math.floor(u.x) * 4096 + Math.floor(u.y); const c = cells.get(k); if (c) c.push(u); else cells.set(k, [u]); }
    const k = Math.min(1, 7 * dt);
    for (const u of live) {
      const cx = Math.floor(u.x), cy = Math.floor(u.y); let px = 0, py = 0;
      for (let ax = cx - 1; ax <= cx + 1; ax++) for (let ay = cy - 1; ay <= cy + 1; ay++) {
        const c = cells.get(ax * 4096 + ay); if (!c) continue;
        for (const o of c) {
          if (o === u) continue;
          if (o.team === u.team && !u.path.length !== !o.path.length) continue;   // a walker slips past a friend standing still (so a formation can sort itself: T02); two walkers, or two standing, keep apart
          let dx = u.x - o.x, dy = u.y - o.y, d = Math.hypot(dx, dy);
          if (d >= R) continue;
          if (d < 0.01) { const a = ((u.id + o.id) * 2.399) % 6.283, sg = u.id > o.id ? 1 : -1; dx = Math.cos(a) * sg; dy = Math.sin(a) * sg; d = 0.01; }   // stacked exactly: the pair part in opposite directions
          const push = (R - d) / 2 / Math.max(d, 0.01); px += dx * push; py += dy * push;
        }
      }
      if (!px && !py) continue;
      const m = Math.hypot(px, py), cap = 0.3, f = m > cap ? cap / m : 1;
      const nx = u.x + px * f * k, ny = u.y + py * f * k;
      const free = (x, y) => { const a = Math.floor(x), b = Math.floor(y); return a >= 0 && b >= 0 && a < W && b < this.H && this.walk[b * W + a] === 1; };
      if (free(nx, ny) || !free(u.x, u.y)) { u.x = nx; u.y = ny; }   // (a unit already on bad ground may step anywhere to get out)
      else if (free(nx, u.y)) u.x = nx; else if (free(u.x, ny)) u.y = ny;   // pressed against water, rock or a wall: slide along italls
      this.ugMove(u);
    }
  }

  // anyone standing still where nobody can stand (a building raised over them, a village grown round them, a push onto water) steps off
  rescueStranded() {
    for (const u of this.units) {
      if (u.hp <= 0 || u.inside || u.hidden || u.path.length) continue;
      const tx = Math.floor(u.x), ty = Math.floor(u.y);
      if (this.walk[ty * this.W + tx] === 1) continue;
      const n = this.nearestWalkable(tx, ty, 6, u.x, u.y); if (!n) continue;
      u.x = n[0] + 0.5; u.y = n[1] + 0.5; this.ugMove(u);
    }
  }
  updateUnits(dt) {
    for (const u of this.units) {
      if (u.hp <= 0) continue;
      if (u.inside) { this.tickInside(u, dt); continue; }
      const s = UNITS[u.kind];
      u.cooldown = Math.max(0, u.cooldown - dt);
      u.flash = Math.max(0, (u.flash || 0) - dt);
      u.repathT -= dt;
      u.anim += dt * (u.path.length ? 8 : 2);
      switch (u.task.type) {
        case 'move': if (!u.task.retreat && u.engagedT != null && this.locked(u)) { this.freeOf([u]); break; } if (!this.follow(u, dt) && !this.nextLeg(u)) u.task = { type: 'idle', face: u.task.face }; break;   // (a retreat does not turn back when struck: it takes the blows)
        case 'attack': this.doAttack(u, s, dt); break;
        case 'amove': this.doAttackMove(u, dt); break;
        case 'explore': this.doExplore(u, dt); break;
        case 'gather': this.doGather(u, dt); break;
        case 'mine': u.task = { type: 'idle' }; u.path = []; break;   // old saves: serfs no longer dig, the villagers do
        case 'return': this.doReturn(u, dt); break;
        case 'build': this.doBuild(u, dt); break;
        case 'repair': this.doRepair(u, dt); break;
        case 'infiltrate': this.doInfiltrate(u, dt); break;
        case 'infiltrateB': this.doInfiltrateB(u, dt); break;
        case 'enter': this.doEnter(u, dt); break;
        case 'caravan': if (u.task.route) this.doRoute(u, dt); else this.doCaravan(u, dt); break;
        default: this.doIdle(u, s, dt);
      }
      if (u.far === 'greek') { for (const o of this.units) if (o.team === u.team && o.hp > 0 && o.hp < o.maxHp && !o.inside && o.kind !== 'camel' && Math.hypot(o.x - u.x, o.y - u.y) < PERK.healR) o.hp = Math.min(o.maxHp, o.hp + PERK.heal * dt); }
      if (u._brink && u.hp > u.maxHp * 0.5) { u._brink = false; this.earnDeed(u, 'survivor'); }
      if (u.kind === 'scholar' && u.task.type === 'idle') {
        for (const o of this.units) if (o.team === u.team && o.hp > 0 && o.hp < o.maxHp && Math.hypot(o.x - u.x, o.y - u.y) < 3.5) o.hp = Math.min(o.maxHp, o.hp + 1.6 * (this.hasTech(u.team, 'medicine') ? 2 : 1) * dt);
      }
    }
  }

  doIdle(u, s, dt) {
    if (u.kind === 'serf' || u.kind === 'scholar' || u.kind === 'spy' || u.kind === 'camel') return;
    u.aggroT -= dt;
    if (u.aggroT > 0) return;
    u.aggroT = 0.45;
    if (u.sally) {   // a soldier who sallied from his post: finish the job, look round the town, then go back inside
      const home = this.byId.get(u.sally), hx = home?.x ?? u.x, hy = home?.y ?? u.y;
      const foe = this.closestEnemy(u, SALLY.lookR, u.team) || this.closestEnemy({ x: hx, y: hy }, SALLY.townR, u.team);
      if (foe) { u.task = { type: 'attack', targetId: foe.id }; u.repathT = 0; return; }
      u.sally = null;
      const ok = home && home.hp > 0 && (home.type === 'village' ? home.owner === u.team : home.team === u.team) && home.garrison.length < this.garrisonCap(home);
      if (ok) this.cmdEnter([u], home);
      return;
    }
    const st = this.stanceOf(u);
    if (st === 'passive') return;
    const t = this.closestEnemy(u, st === 'hold' ? this.rangeOf(u) + 0.15 : this.acquireR(u), u.team);
    if (t) { u.task = { type: 'attack', targetId: t.id, auto: true, anchor: [u.x, u.y] }; u.repathT = 0; }
  }

  doAttack(u, s, dt) {
    const t = this.byId.get(u.task.targetId);
    const gone = !t || t.hp <= 0 && t.type !== 'village';
    if (gone) return this.endFight(u);
    if (t.type === 'village') { if (t.owner === u.team || (t.owner >= 0 && !this.isEnemy(u.team, t.owner))) return this.endFight(u); }
    else if (!this.isEnemy(u.team, t.team)) return this.endFight(u);
    const d = distTo(u.x, u.y, t);
    if (d > this.rangeOf(u) + 0.15) {
      if (u.task.auto && !u.task.then) {   // a fight it picked itself: the stance decides how far it may go
        const st = this.stanceOf(u), a = u.task.anchor;
        if (st === 'hold' || st === 'passive') { u.task = { type: 'idle' }; u.path = []; return; }
        if (st === 'defensive' && a && Math.hypot(u.x - a[0], u.y - a[1]) > STANCE.leash) { u.task = { type: 'move' }; if (!this.setPath(u, a[0], a[1])) u.task = { type: 'idle' }; return; }
      }
      if (!u.path.length || u.repathT <= 0) this.setPathToEntity(u, t);
      if (!this.follow(u, dt) && !u.path.length) u.repathT = Math.min(u.repathT, 0.3);
      return;
    }
    u.path = [];
    u.face = t.x >= u.x ? 1 : -1;
    if (u.cooldown > 0) return;
    u.cooldown = this.cdOf(u);
    let dmg = s.dmg;
    const arms = this.players[u.team].arms || 0;
    dmg += u.dmgAdd || 0;
    dmg *= 1 + RANK_BONUS.dmg * (u.rank || 0);
    if (this.kingNear(u)) dmg *= 1 + KING.dmg;
    if (this.players[u.team].leaderless) dmg *= KING.leaderless;
    if (this.steadied(u)) dmg *= 1 + WARCRY.dmg;   // the king's war cry (T61)
    if (this.players[u.team].broke) dmg *= BROKE.fight;
    dmg *= this.charMul(u, t);
    { const w = this.gearOf(u, 'weapon'); if (w) { dmg += w.dmg || 0; if (w.vsHorse && t.type === 'unit' && (t.kind === 'knight' || t.kind === 'king' || SIEGE.has(t.kind))) dmg *= 1 + w.vsHorse; } }   // the kit from the armoury
    if ((u.kind === 'footman' || u.kind === 'knight') && this.hasBuilding(u.team, 'forge')) dmg += 3 + arms * 1.5;
    if (u.kind === 'bowman' && this.hasBuilding(u.team, 'forge')) dmg += 2 + arms;
    if (t.type === 'unit') dmg *= 1 + counterOf(u.kind, t.kind);   // the counter triangle: spears on horse, horse on bowmen, arrows on foot (T59)
    if (t.type === 'village') return this.hitVillage(u, t, dmg * s.vil, s);
    if (t.type === 'building') dmg *= s.bld * (t.built < 1 ? SITE_FRAGILE : 1);   // scaffolding comes down far easier than finished walls
    if (t.type === 'unit' && s.unit != null) dmg *= s.unit;   // (a siege engine's shot is made for walls)
    if (s.range > 1.6) { this.projectiles.push({ x: u.x, y: u.y - 0.3, targetId: t.id, dmg, team: u.team, by: u.id, stone: SIEGE.has(u.kind) || undefined }); this.sfx('arrow', u.x, u.y); }
    else this.damage(t, dmg, u.team, u);
  }

  hitVillage(u, v, dmg, s) {
    const m = v.militia || 0;
    v.protection -= dmg / (1 + 0.2 * this.garrisonWeight(v) + 0.06 * m); v.hitT = 6; v.flash = 0.2;
    if (m > 0) v.pop = Math.max(2, v.pop - MILITIA.loss * Math.min(m, 4));   // militia fall as they fight
    v.loyalty = Math.max(0, v.loyalty - 1.5);
    this.rallyDefenders(v, u, u.team); this.alertPlayer(v, u.team);
    const loot = Math.min(2, v.stores.gold || 0);
    if (loot) { v.stores.gold -= loot; this.earn(u.team, 'loot', loot * 0.6); }
    // the folk fight back: its fighting folk (more with walls, more when armed), their blows shared among all who attack it
    const foes = Math.max(1, this.units.filter((o) => o.hp > 0 && o.team === u.team && o.task.type === 'attack' && o.task.targetId === v.id && distTo(o.x, o.y, v) <= this.rangeOf(o) + 0.6).length);
    const back = MILITIA.dps * Math.max(1, v.pop * MILITIA.share) * (v.maxProtection / 220) * (1 + MILITIA.bite * m);
    u.hp -= (back * s.cd) / foes;
    if (u.hp <= 0) u.hp = 0;
    if (v.protection <= 0) this.submit(v, u.team, 'pillage');
  }

  sfx(name, x, y) { if (this.sfxOn && this.sfxQ.length < 40) this.sfxQ.push({ name, x, y }); }
  // ---- the ruler ---------------------------------------------------------------------------------------
  crown(team, x, y) {
    const p = this.players[team], fac = HOUSES[team]?.faction;
    if (!p.persona) {   // a temper for the leader: four leanings, the strongest names him
      const r = () => 0.15 + this.rnd() * 0.75, aggr = r(), greed = r(), honor = r(), wary = r();
      const top = Math.max(aggr, greed, honor, wary);
      p.persona = { aggr, greed, honor, wary, temper: aggr === top ? 'warlike' : greed === top ? 'mercantile' : honor === top ? 'honourable' : 'cunning' };
    }
    const k = this.addUnit('king', team, x, y);
    k.title = KING.titles[fac] || 'King'; k.hpMul = 1;
    p.kingId = k.id; p.kingName = k.name; p.heirAt = null;
    return k;
  }
  // T04: the tutorial's truce. While the lessons last the rivals neither war on the learner nor demand tribute of him, nor he of them by
  // accident: it holds until the last lesson (or Leave tutorial), or until a war touches the learner (he struck first, say).
  // T57: the truce holds house by house, so the war the last lessons teach (on the scripted weak rival) leaves the other rivals at peace.
  // The scripted weak rival (tutorial.foe) is left for the learner: no other house wars on him while the lessons last.
  truce(a, b) {
    const t = this.tutorial; if (!t || t.done || a === b) return false;
    if (a !== PLAYER && b !== PLAYER) return t.foe != null && (a === t.foe || b === t.foe);
    const o = a === PLAYER ? b : a;
    return !!this.players[o] && this.rel[PLAYER][o] !== 'war';
  }
  // T57: the scripted weak rival of the tutorial's war lessons: the rival seat nearest the learner's, no heirs, a small army (TUTOR_FOE);
  // met at the start (a herald), so the Council lists him from the first minute
  tutorFoe() {
    const h = this.seatOf(PLAYER); if (!h) return;
    let foe = -1, bd = Infinity;
    for (const p of this.players) { if (p.team === PLAYER) continue; const s = this.seatOf(p.team); const d = s ? Math.hypot(s.x - h.x, s.y - h.y) : Infinity; if (d < bd) { bd = d; foe = p.team; } }
    if (foe < 0) return;
    const p = this.players[foe];
    p.heirs = TUTOR_FOE.heirs; p.meek = TUTOR_FOE.army;
    this.tutorial.foe = foe; this.meet(PLAYER, foe);
  }
  // the learner's place in the lessons (only forward); done ends the truce
  tutor(team, step, done) {
    const t = this.tutorial; if (team !== PLAYER || !t || t.done) return false;
    if (Number.isFinite(step)) t.step = Math.max(t.step, Math.min(50, step | 0));
    if (done) { t.done = true; this.log(PLAYER, 'The lessons are over: the rival houses no longer hold back.', 'warning'); }
    return true;
  }
  // ---- the king's war cry (T61): a king on the field steadies the soldiers round him for a while (WARCRY) ------------------------------------
  steadied(u) { return (u.cryT ?? -1) > this.time; }
  warCryReady(team) { const p = this.players[team]; return Math.max(0, (p?.cryT ?? -1e9) + WARCRY.cool - this.time); }   // seconds until the king may cry again
  cryHearers(team, k) { return this.units.filter((u) => u.team === team && u !== k && u.hp > 0 && !u.inside && this.fighter(u) && Math.hypot(u.x - k.x, u.y - k.y) <= WARCRY.r); }
  // why the king cannot cry now (null when he can)
  warCryWhy(team) {
    const p = this.players[team]; if (!p || !p.alive) return 'Your house has fallen.';
    const k = this.kingOf(team);
    if (!k) return p.leaderless ? 'No king to cry: the next heir is not yet crowned.' : 'Your house has no king on the field.';
    if (k.inside) return 'The king must stand on the field to cry, not inside walls.';
    const wait = this.warCryReady(team); if (wait > 0) return `The king's voice is spent: ${Math.ceil(wait)} s.`;
    if (!this.cryHearers(team, k).length) return `No soldier of yours within ${WARCRY.r} tiles of the king to hear him.`;
    return null;
  }
  warCry(team) {
    const why = this.warCryWhy(team);
    if (why) { if (team === PLAYER) this.deny(team, why); return false; }
    const p = this.players[team], k = this.kingOf(team), hear = this.cryHearers(team, k), until = this.time + WARCRY.secs;
    for (const u of hear) u.cryT = until;
    k.cryT = until; p.cryT = this.time; p.cries = (p.cries || 0) + 1;
    const title = k.title || 'King';
    if (team === PLAYER) { this.log(PLAYER, `Your ${title} cries out: ${hear.length} soldier${hear.length === 1 ? '' : 's'} round him strike ${Math.round(WARCRY.dmg * 100)}% harder for ${WARCRY.secs} s, and may fall back from this fight with no rout.`, 'good'); this.sfx('horn', k.x, k.y); }
    else if (this.known[PLAYER][team] && this.canSee(PLAYER, k.x, k.y)) this.log(PLAYER, `${p.name}'s ${title} cries his men on: they fight harder for ${WARCRY.secs} s.`, 'warn');
    return true;
  }
  kingOf(team) { const k = this.byId.get(this.players[team]?.kingId); return k && k.hp > 0 ? k : null; }
  // is a soldier of `team` standing within the king's presence?
  kingNear(u) {
    const k = this._kings?.[u.team]; if (!k || k.hp <= 0 || k === u) return false;
    const ax = k.inside ? this.byId.get(k.inside)?.x : k.x, ay = k.inside ? this.byId.get(k.inside)?.y : k.y;
    return ax != null && Math.hypot(u.x - ax, u.y - ay) <= KING.aura;
  }
  // where an heir is crowned: the house's seat, else any village or building it still holds, else beside its largest band of fighters
  // (not into the arms of raiders: the first holding with no hostile soldier within KING.safeR, else the seat as before. In play an heir
  // crowned at a seat under attack died at once, and the next one too: three kings lost in five minutes, playtest 2026-10-14)
  thronePlace(team) {
    const held = [this.seatOf(team), ...this.villagesOf(team), ...this.teamB(team).filter((b) => b.team === team && b.hp > 0 && b.built >= 1)].filter(Boolean);
    const raided = (s) => this.units.some((u) => u.hp > 0 && !u.inside && u.kind !== 'serf' && u.kind !== 'camel' && this.isEnemy(team, u.team) && Math.hypot(u.x - s.x, u.y - s.y) < KING.safeR);
    const s = held.find((h) => !raided(h)) || held[0];
    if (s) return { x: s.x + 0.4, y: (s.ty != null ? s.ty + (s.size || 3) : s.y) + 0.8 };
    const u = this.units.find((x) => x.team === team && x.hp > 0 && !x.inside && x.kind !== 'camel');
    return u ? { x: u.x + 0.6, y: u.y + 0.6 } : null;
  }
  updateKings(dt) {
    this._kings = this.players.map((p) => { const k = this.byId.get(p.kingId); return k && k.hp > 0 ? k : null; });
    for (const p of this.players) {
      if (p.alive) this.lineOf(p.team);   // the heirs as people (T65), kept to the line's count
      if (!p.alive || this._kings[p.team]) continue;
      if (p.heirs == null) p.heirs = KING.heirs;
      if (p.heirAt == null) p.heirAt = this.time + KING.heir;   // a king who vanished without a record (old saves, odd cases) is followed like any other
      p.leaderless = true;
      const at = this.time >= p.heirAt ? this.thronePlace(p.team) : null;
      if (this.time >= p.heirAt && !at) { this.endLine(p.team, null, -1); continue; }   // nobody left to crown an heir among
      if (at) {
        const k = this.crown(p.team, at.x, at.y), h = p.nextHeir || this.makeHeir(p.team);
        p.leaderless = false; this._kings[p.team] = k; p.nextHeir = null;
        this.reignBegins(k, h);
        const tr = HEIR.traits[h.trait];
        this.log(p.team === PLAYER ? PLAYER : -1, p.team === PLAYER ? `An heir, ${shortName(k.name)} (${tr.label.toLowerCase()}, ${h.age}), takes the crown of your house. ${tr.tip.replace(/^[^.]*\.\s*/, '')}` : `${p.name} has a new ${k.title}: ${k.name}, a ${tr.label.toLowerCase()}.`, p.team === PLAYER ? 'good' : 'info');
      }
    }
  }
  // T65: the heirs of a house as people. `lineOf` keeps p.line (heir-apparent first) to the line's count: it fills from the end with new
  // heirs and drops the youngest when the count was cut (the tutorial's foe, tests). An heir is drawn from a hash of the seed, the house
  // and his place in its count, never from the seeded streams, so it does not matter when the line is first read.
  lineOf(team) {
    const p = this.players[team]; if (!p) return [];
    const n = Math.max(0, p.heirs ?? KING.heirs), line = (p.line ||= []);
    while (line.length > n) line.pop();
    while (line.length < n) line.push(this.makeHeir(team));
    return line;
  }
  makeHeir(team) {
    const p = this.players[team], seq = p.heirSeq = (p.heirSeq || 0) + 1;
    let a = (Math.imul(this.seed | 0, 0x9e3779b1) ^ Math.imul(team + 1, 0x85ebca6b) ^ Math.imul(seq, 0xc2b2ae35)) >>> 0;
    const r = () => { a = (a + 0x6d2b79f5) >>> 0; return mix32(a); };
    const taken = new Set([...(p.line || []).map((h) => h.name), p.kingName, ...(this.named[team] || [])].filter(Boolean));
    const [lo, hi] = HEIR.age;
    const firsts = new Set([...(p.line || []).map((h) => shortName(h.name)), shortName(p.kingName)]);
    let name = pickName(HOUSES[team]?.faction, taken, r);
    for (let n = 0; n < 12 && firsts.has(shortName(name)); n++) name = pickName(HOUSES[team]?.faction, taken, r);   // (no two of the line, king included, share a given name)
    return { name, age: lo + Math.floor(r() * (hi - lo + 1)), trait: HEIR_TRAITS[Math.floor(r() * HEIR_TRAITS.length)] };
  }
  // why `team` may not name heir `i` its heir-apparent, or null
  nameHeirWhy(team, i) {
    const line = this.lineOf(team);
    if (!line.length) return 'There is no heir left to name: the king is the last of his line.';
    if (!(i >= 0 && i < line.length)) return 'There is no such heir.';
    if (i === 0) return `${shortName(line[0].name)} is already the heir-apparent.`;
    return null;
  }
  nameHeir(team, i) {
    const why = this.nameHeirWhy(team, i); if (why) { if (team === PLAYER) this.deny(team, why); return false; }
    const line = this.lineOf(team), [h] = line.splice(i, 1); line.unshift(h);
    if (team === PLAYER) this.log(PLAYER, `${h.name}, the ${HEIR.traits[h.trait].label.toLowerCase()}, is named heir-apparent, to take the crown if the king falls.`, 'info');
    return true;
  }
  // ---- T69: royal marriages. House a gives heir i of its line (-1: the youngest) in marriage to house b: judged by b (judge('marry')),
  // the heir leaves a's line for good, and the two houses are joined (dip.wed): opinion each way, a tie in how they read each other,
  // an alliance easier, and kin warmed when either's king falls. Why a may not offer, or null (`quiet`: the AI's own check, no deny).
  marryWhy(a, b, quiet = false) {
    if (a === b || !this.alive(a) || !this.alive(b)) return 'There is no such house.';
    if (!this.known[a]?.[b]) return 'You have not met them.';
    if (!quiet && !this.players[b].ai) return 'Only rival lords answer at once.';
    if (this.rel[a][b] === 'war') return 'End the war first.';
    if (dip.wed(this, a, b)) return 'Your houses are already joined by marriage.';
    if (this.truce?.(a, b)) return 'Not while the lessons last.';
    if (this.offers.some((o) => o.kind === 'marry' && o.from === b && o.to === a)) return `${HOUSES[b].short} has offered you a match: answer their letter (it costs your line nothing).`;   // T-198
    const line = this.lineOf(a);
    if (line.length <= MARRY.keep) return line.length ? `${shortName(line[0].name)} is the last heir of the line: he must stay to carry it on.` : 'There is no heir left to give: the king is the last of his line.';
    if (!dip.cooled(this, a, b, 'marry')) return `${HOUSES[b].short} has heard a match from you lately.`;
    return null;
  }
  marry(a, b, i = -1) {
    this.diploNote = '';
    const why = this.marryWhy(a, b); if (why) return this.deny(a, why);
    const line = this.lineOf(a), k = i >= 0 && i < line.length ? i : line.length - 1;
    dip.stamp(this, a, b, 'marry');
    const j = dip.judge(this, 'marry', a, b), who = `${dip.leaderName(this, b)} of ${HOUSES[b].short}`;
    if (!j.ok) { this.opinionShift(b, a, -2); dip.record(this, b, a, 'marry', `${who} refuses the match: ${j.why}`, 'declined'); return this.deny(a, j.why); }
    return this.wedLines(a, b, k);
  }
  // T69 slice 2: why a match house a offered by letter (its own heir into b's line) can no longer be made when b accepts, or null
  matchLapsed(a, b) {
    if (!this.alive(a) || !this.alive(b)) return 'That house is no more.';
    if (this.rel[a][b] === 'war') return 'You are at war now: the match is off.';
    if (dip.wed(this, a, b)) return 'Your houses are already joined by marriage.';
    if (this.lineOf(a).length <= MARRY.keep) return `${HOUSES[a].short} has no heir left to give: the match is off.`;
    return null;
  }
  // the wedding itself (a gives heir k of its line to b's), once both have said yes
  wedLines(a, b, k = -1) {
    const line = this.lineOf(a); if (k < 0 || k >= line.length) k = line.length - 1;
    const who = `${dip.leaderName(this, b)} of ${HOUSES[b].short}`;
    const [h] = line.splice(k, 1), p = this.players[a];
    p.heirs = Math.max(0, (p.heirs ?? KING.heirs) - 1);
    this.weds.push({ from: a, to: b, heir: { name: h.name, age: h.age, trait: h.trait }, t: this.time });
    this.opinionShift(a, b, MARRY.lift, 'joined our lines by marriage'); this.opinionShift(b, a, MARRY.lift, 'joined our lines by marriage');
    this._stance = {};
    const text = `${h.name} of ${HOUSES[a].short} weds into the line of ${HOUSES[b].short}: the two houses are kin.`;
    dip.record(this, a, b, 'marry', text, a === PLAYER || b === PLAYER ? 'accepted' : 'note');
    if (a === PLAYER) this.log(PLAYER, `${who} accepts: ${h.name} weds into his line. Your houses are kin (+${MARRY.lift} goodwill each way, an alliance easier); your line has ${p.heirs} heir${p.heirs === 1 ? '' : 's'} now.`, 'good');
    else if (b === PLAYER) this.log(PLAYER, `${text} ${h.name} leaves the line of ${HOUSES[a].short}; yours is untouched (+${MARRY.lift} goodwill each way, an alliance easier).`, 'good');
    else if (this.known[PLAYER]?.[a] || this.known[PLAYER]?.[b]) this.log(-1, text, 'info');
    return true;
  }
  // an heir crowned: his name, age and trait are the new king's, and the trait tells at once (a soldier's strength, a diplomat's welcome)
  reignBegins(k, h) {
    const p = this.players[k.team], t = HEIR.traits[h.trait]; if (!t) return;
    (this.named[k.team] ||= new Set()).add(h.name);
    k.name = h.name; k.age = h.age; k.reign = h.trait; p.kingName = k.name;
    if (t.hp) { k.hpMul = t.hp; k.dmgAdd = (k.dmgAdd || 0) + t.dmg; k.maxHp = this.maxHpFor(k); k.hp = k.maxHp; }
    if (t.warm) for (const q of this.players) if (q.alive && q.team !== k.team && this.known[q.team]?.[k.team]) this.opinionShift(q.team, k.team, t.warm, `crowned a gracious ${k.title || 'king'}`);
  }
  kingFalls(k, byTeam, by) {
    const p = this.players[k.team]; if (!p || p.kingId !== k.id) return;
    if (p.heirs == null) p.heirs = KING.heirs;
    const f = this.battleWith(k); if (f) f.kings.push({ team: k.team, name: `${k.title || 'King'} ${shortName(k.name || '')}`.trim(), last: p.heirs <= 0 });
    p.kingsLost = (p.kingsLost || 0) + 1; this.bookKing(k.team, byTeam);
    if (p.heirs <= 0) { if (by) this.award(by, KING.killXp); this.endLine(k.team, k, byTeam); return; }   // the last of the line: the house falls with him
    p.nextHeir = this.lineOf(k.team).shift() || null;   // the heir-apparent will be crowned (T65)
    p.heirs -= 1; p.heirAt = this.time + KING.heir; p.leaderless = true;
    for (const v of this.villages) if (v.owner === k.team) v.loyalty = Math.max(0, v.loyalty - KING.loyaltyHit);
    if (by) this.award(by, KING.killXp);
    this.log(k.team === PLAYER || byTeam === PLAYER ? PLAYER : -1, k.team === PLAYER ? `Your ${k.title} ${shortName(k.name)} has fallen! Your soldiers lose heart until ${p.nextHeir ? `${shortName(p.nextHeir.name)} the ${HEIR.traits[p.nextHeir.trait].label.toLowerCase()} is crowned` : 'an heir rises'} (${p.heirs} heir${p.heirs === 1 ? '' : 's'} left after this one${p.heirs ? '' : ': guard the last of your line'}).` : `${k.title} ${shortName(k.name)} of ${HOUSES[k.team].short} has fallen!`, k.team === PLAYER ? 'bad' : 'good', k);
    if (this.opinionShift && byTeam >= 0 && byTeam !== k.team) { this.opinionShift(k.team, byTeam, -40, 'slew your king'); dip.wronged(this, k.team, byTeam, 'slew our king'); }
    if (this.opinionShift) for (const c of dip.kinOf(this, k.team)) if (c !== byTeam) this.opinionShift(k.team, c, MARRY.mourn, 'grieved with us as kin');   // T69
  }

  // ---- ratings -----------------------------------------------------------------------------------------
  // A soldier's rank: experience for damage dealt and for kills; each rank adds damage and health (RANK_BONUS) and raises its worth on guard.
  ranked(u) { return u.type === 'unit' && (SOLDIER.has(u.kind) || u.kind === 'recruit' || u.kind === 'scout' || u.kind === 'king'); }
  award(u, xp) {
    if (!u || u.hp <= 0 || !this.ranked(u) || !(xp > 0)) return;
    u.xp = (u.xp || 0) + xp * (this.kingNear(u) ? 1 + KING.xp : 1) * (this.auraNear('drill', u, PERK.drillR) ? 1 + PERK.drillXp : 1) * (this.captainNear(u) ? 1 + CAPTAIN.xp : 1);
    while ((u.rank || 0) < RANKS.length - 1 && u.xp >= RANKS[(u.rank || 0) + 1].xp) this.promote(u);
  }
  promote(u) {
    const r = (u.rank || 0) + 1, grow = (1 + RANK_BONUS.hp * r) / (1 + RANK_BONUS.hp * (r - 1)), old = u.maxHp;
    u.rank = r; u.xp = Math.max(u.xp || 0, RANKS[r].xp);
    u.maxHp = Math.round(old * grow); u.hp = Math.min(u.maxHp, u.hp + (u.maxHp - old) + old * 0.15);
    if (this.sfxOn) this.fx.push({ x: u.x, y: u.y, kind: 'rank', size: 1, born: this.time });
    if (u.team === PLAYER) this.log(PLAYER, `${u.name ? shortName(u.name) : UNITS[u.kind].label} is promoted to ${RANKS[r].label}.`, 'good');
    return r;
  }
  garrisonWeight(t) { let n = 0; for (const id of t.garrison || []) { const u = this.byId.get(id); if (u && u.hp > 0 && this.ranked(u)) n += this.guardWeight(u); } return n; }   // (serfs sheltering from the bell are no garrison)
  // worth of one soldier for the standing guard of a keep or village (1 for a rookie)
  guardWeight(u) { return (u.kind === 'king' ? 2 : u.captain ? CAPTAIN.guard : 1) * (1 + RANK_BONUS.guard * (u.rank || 0)); }
  // fighting power of one unit: health times damage per second, 1.0 for a rookie footman; archers count double for fighting from range
  powerOf(u) {
    const s = UNITS[u.kind]; if (!s || !s.dmg || u.kind === 'serf' || u.kind === 'camel' || u.kind === 'spy' || u.kind === 'scholar') return 0;
    return (u.maxHp * (((s.dmg + (u.dmgAdd || 0) + (this.gearOf(u, 'weapon')?.dmg || 0)) * (1 + RANK_BONUS.dmg * (u.rank || 0))) / this.cdOf(u))) / 818 * (s.range > 1.6 ? 2 : 1);
  }
  // everyone a house could field, garrisoned or marching
  forcesOf(team) { return this.units.filter((u) => u.team === team && u.hp > 0 && this.powerOf(u) > 0); }
  powerOfTeam(team) { return this.forcesOf(team).reduce((a, u) => a + this.powerOf(u), 0); }
  damage(t, amt, byTeam, by = null) {
    if (t.hp <= 0) return;
    const before = t.hp;
    if (t.type === 'unit' && byTeam >= 0) { t.engagedT = this.time; if (by) by.engagedT = this.time; }
    this.turnOnAttacker(t, by);
    const fight = this.noteBlow(t, by, byTeam);   // (the battle report's account of the fight: T63)
    t.hp -= amt; t.flash = 0.15; this.sfx('hit', t.x, t.y);
    if (this.dmgNums && this.sfxOn && amt >= 0.5 && this.floaters.length < 60 && (t.team === PLAYER || byTeam === PLAYER || !this.fogOn || this.vis[PLAYER][Math.floor(t.y) * this.W + Math.floor(t.x)])) this.floaters.push({ x: t.x, y: t.y - 0.4, text: `-${Math.round(amt)}`, res: t.team === PLAYER ? 'hurt' : 'hit', age: 0 });   // optional damage numbers (Options)
    if (byTeam >= 0 && (t.type === 'building' || t.type === 'unit') && t.hp > 0) this.rallyDefenders(t, by, byTeam);
    if (by) this.award(by, Math.min(amt, before) * XP.perDamage);
    if (t.type === 'unit' && t.hp > 0 && t.hp < t.maxHp * 0.1 && SOLDIER.has(t.kind)) t._brink = true;   // near death: if they live through it, a deed
    if (t.hp <= 0) {
      t.hp = 0;
      if (fight) this.noteFallen(fight, t);
      if (by && by.type === 'unit' && by.team !== t.team) {   // the killer's service record and deeds
        if (t.type === 'unit') {
          if (t.team >= 0) { const lk = t.team + '>' + by.team; (this.losses ||= {})[lk] = (this.losses[lk] || 0) + 1; }   // men lost to whom: war weariness
          by.kills = (by.kills || 0) + 1;
          this.earnDeed(by, 'blooded');
          if (by.kills >= 10) this.earnDeed(by, 'slayer');
          if (t.kind === 'king') this.earnDeed(by, 'kingslayer');
          if ((t.rank || 0) >= (by.rank || 0) + 2) this.earnDeed(by, 'giant');
        } else if (t.type === 'building') { by.razed = (by.razed || 0) + 1; if (by.razed >= 3) this.earnDeed(by, 'breaker'); }
      }
      if (t.kind === 'king') this.kingFalls(t, byTeam, by);
      if (by) this.award(by, t.type === 'building' ? XP.killBuilding : XP.kill * (1 + XP.killRankMul * (t.rank || 0))); this.sfx(t.type === 'building' ? 'crumble' : 'death', t.x, t.y);
      if (this.sfxOn && this.fx.length < 30) this.fx.push({ x: t.x, y: t.y, kind: t.type === 'building' ? 'collapse' : 'poof', size: t.size || 1, born: this.time });
      if (this.sfxOn && t.type === 'building' && t.built >= 1 && t.team >= 0) this.fx.push({ x: t.x, y: t.y, tx: t.tx, ty: t.ty, size: t.size, kind: 'ruin', ruin: t.kind, team: t.team, born: this.time, pv: t.team === PLAYER || this.seesFoot(PLAYER, t) });   // drawn only where the people have ruin art
      if (t.type === 'building') {
        if (t.team === PLAYER) this.log(PLAYER, `Your ${BUILDINGS[t.kind].label} is destroyed!`, 'bad', t);
        else if (byTeam === PLAYER) this.log(PLAYER, `${HOUSES[t.team].short} ${BUILDINGS[t.kind].label} destroyed.`, 'good', t);
      }
      return;
    }
    this.alertPlayer(t, byTeam);
  }

  // Something of the player's is struck (a unit, a building or one of their villages): one warning line and alarm every 8 s, and an alert
  // spot for the minimap and the Space key while a UI is attached (T06).
  alertPlayer(t, byTeam) {
    if ((t.type === 'village' ? t.owner : t.team) !== PLAYER || byTeam === PLAYER) return;
    if (this.sfxOn) { const a = this.alerts.find((p) => Math.hypot(p.x - t.x, p.y - t.y) < 8); if (a) { a.time = this.time; a.x = t.x; a.y = t.y; } else if (this.alerts.length < 12) this.alerts.push({ x: t.x, y: t.y, time: this.time, born: this.time }); }
    if (t.type === 'unit' && t.kind === 'king') {   // the king is the game: his alarm never waits behind a mine's, and says what is at stake
      if (this.time - (this._kingAlertT ?? -99) <= 8) return;
      this._kingAlertT = this.alertT[PLAYER] = this.time;
      const left = this.players[PLAYER].heirs ?? KING.heirs;
      this.log(PLAYER, `Your ${t.title || 'King'} is under attack! ${left ? `${left} heir${left > 1 ? 's' : ''} left` : 'He is the last of your line: if he dies, your house falls'}. Get him inside a keep or your village.`, 'bad', t); this.sfx('alarm', t.x, t.y);
      return;
    }
    if (this.time - this.alertT[PLAYER] <= 8) return;
    this.alertT[PLAYER] = this.time;
    this.log(PLAYER, t.type === 'village' ? `Your village of ${t.name} is under attack!` : `Your ${t.type === 'unit' ? UNITS[t.kind].label : BUILDINGS[t.kind].label} is under attack!`, 'bad', t); this.sfx('alarm', t.x, t.y);
  }

  // Something of ours is being hit: every idle soldier within DEFEND_R squares of it turns on the attacker (or the nearest foe), so a town is never watched burning.
  rallyDefenders(t, by, byTeam) {
    const team = t.type === 'village' ? t.owner : t.team; if (team == null || team < 0 || byTeam === team || !this.isEnemy(team, byTeam)) return;
    if ((t._rallyT ?? -9) > this.time - 0.4) return; t._rallyT = this.time;
    const foe = by && by.hp > 0 && by.type === 'unit' ? by : this.closestEnemy(t, 12, team);
    if (!foe) return;
    for (const u of this.units) {
      if (u.team !== team || u.hp <= 0 || u.inside || u.kind === 'king') continue;
      if (u.kind === 'serf') {   // serfs fight back at serf strength: the one struck (unless carrying goods home or marching), and idle serfs beside it
        const struck = u === t && (u.task.type === 'idle' || u.task.type === 'gather' || u.task.type === 'build');
        if (!struck && !(u.task.type === 'idle' && distTo(u.x, u.y, t) <= 2.5)) continue;
        if (foe.type !== 'unit') continue;
        u.task = { type: 'attack', targetId: foe.id }; u.path = []; u.repathT = 0; continue;
      }
      if (u.task.type !== 'idle' || this.powerOf(u) <= 0) continue;
      if (distTo(u.x, u.y, t) > DEFEND_R) continue;
      const st = this.stanceOf(u);
      if (st === 'passive' || (st === 'hold' && distTo(u.x, u.y, foe) > this.rangeOf(u) + 0.15)) continue;
      u.task = { type: 'attack', targetId: foe.id, auto: true, anchor: [u.x, u.y] }; u.path = []; u.repathT = 0;
    }
  }

  updateProjectiles(dt) {
    for (const p of this.projectiles) {
      const t = this.byId.get(p.targetId);
      if (!t || t.hp <= 0) { p.dead = true; continue; }
      const dx = t.x - p.x, dy = t.y - p.y, d = Math.hypot(dx, dy), step = 13 * dt;
      p.ang = Math.atan2(dy, dx);
      if (d <= step + 0.2) { p.dead = true; this.damage(t, p.dmg, p.team, p.by != null ? this.byId.get(p.by) : null); } else { p.x += (dx / d) * step; p.y += (dy / d) * step; }
    }
    this.projectiles = this.projectiles.filter((p) => !p.dead);
    for (const f of this.floaters) f.age += dt;
    this.floaters = this.floaters.filter((f) => f.age < 1.3);
    if (this.alerts.length) this.alerts = this.alerts.filter((a) => this.time - a.time < 10);
  }

  doGather(u, dt) {
    let node = this.resources[u.task.nodeId];
    if (node && node.covered) node = null;   // a mine (or a village) stands on it now
    if (!node || node.amount <= 0) {
      const res = node ? NODE_RES[node.kind] : u.carry?.kind;
      const next = res ? this.nearestNode(u.x, u.y, res, 14, u.team) : null;
      if (next) { u.task = { type: 'gather', nodeId: next.id }; this.setPath(u, next.x + 0.5, next.y + 0.5); }
      else if (u.carry && u.carry.amount > 0) { u.task = { type: 'return', resume: null }; u.path = []; }
      else u.task = { type: 'idle' };
      return;
    }
    if ((u.ruleT = (u.ruleT ?? 0) - dt) <= 0) {   // the ground may have slipped from our rule (a building fell, a village left)
      u.ruleT = 3;
      if (!this.ruled(u.team, node.x + 0.5, node.y + 0.5)) { if (u.carry && u.carry.amount > 0) { u.task = { type: 'return', resume: null }; u.path = []; } else u.task = { type: 'idle' }; return; }
    }
    const res = NODE_RES[node.kind];
    if (u.carry && (u.carry.kind !== res)) { u.task = { type: 'return', resume: node.id }; u.path = []; return; }
    if (u.carry && u.carry.amount >= CARRY_CAP) { u.task = { type: 'return', resume: node.id }; u.path = []; return; }
    const d = Math.hypot(u.x - (node.x + 0.5), u.y - (node.y + 0.5));
    if (d > 0.95) {
      if (!u.path.length || u.repathT <= 0) { if (!this.setPath(u, node.x + 0.5, node.y + 0.5) && d > 3) { u.task = { type: 'idle' }; return; } }
      this.follow(u, dt);
      return;
    }
    u.path = [];
    const take = Math.min(GATHER_RATE[res] * dt * (this.hasTech(u.team, 'husbandry') ? 1.1 : 1) * (res === 'food' ? this.seasonMul('forage') : 1) * (this.players[u.team]?.hungry ? SEASON.hungry.work : 1), node.amount, CARRY_CAP - (u.carry?.amount || 0));
    node.amount -= take;
    if (!u.carry) u.carry = { kind: res, amount: 0 };
    u.carry.amount += take;
    if (node.amount <= 0) this.resAt[node.y * this.W + node.x] = -1;
  }

  doReturn(u, dt) {
    if (!u.carry || u.carry.amount <= 0) { this.resumeOrIdle(u); return; }
    const drop = this.nearestDrop(u, u.carry.kind);
    if (!drop) { u.task = { type: 'idle' }; return; }
    if (distTo(u.x, u.y, drop) > 1.35) {
      if (!u.path.length || u.repathT <= 0) this.setPathToEntity(u, drop);
      this.follow(u, dt);
      return;
    }
    u.path = [];
    const bonus = DROP_BONUS[drop.kind]?.[u.carry.kind] || 1;
    const amt = u.carry.amount * bonus;
    if (u.carry.kind === 'gold') this.earn(u.team, 'panning', amt); else this.players[u.team][u.carry.kind] += amt;
    if (u.team === PLAYER) this.floaters.push({ x: u.x, y: u.y - 0.6, text: `+${Math.round(amt)}`, res: u.carry.kind, age: 0 });
    u.carry = null;
    this.resumeOrIdle(u);
  }
  resumeOrIdle(u) {
    const node = u.task.resume != null ? this.resources[u.task.resume] : null;
    if (node && node.amount > 0) { u.task = { type: 'gather', nodeId: node.id }; this.setPath(u, node.x + 0.5, node.y + 0.5); }
    else u.task = { type: 'idle' };
  }

  // a serf with nothing left to do pitches in: grain or timber, whichever the house is short of, on ground it rules
  serfFallback(u) {
    u.task = { type: 'idle' };
    if (u.kind !== 'serf') return;
    const p = this.players[u.team], seat = this.seatOf(u.team);
    if (!seat) return;
    const node = this.nearestNode(u.x, u.y, p.wood < p.food ? 'wood' : 'food') || this.nearestNode(u.x, u.y, 'wood');
    if (node && Math.hypot(node.x - seat.x, node.y - seat.y) < 24) this.cmdGather([u], node);
  }

  // serfs to a damaged building of ours: they mend it, paying as they go (REPAIR)
  cmdRepair(units, b) {
    let ok = false;
    for (const u of units) {
      if (!BUILDERS[u.kind] || u.inside || b.team !== u.team) continue;
      if (u.task.type === 'gather' || u.task.type === 'return') u.afterBuild = u.task.type === 'gather' ? { nodeId: u.task.nodeId } : { nodeId: u.task.resume };
      u.buildQ = []; u.task = { type: 'repair', targetId: b.id }; this.setPathToEntity(u, b); ok = true;
    }
    return ok;
  }
  // the Repair button: the nearest few serfs who are not raising something else
  repairWith(team, b, n = 4) {
    if (!b || b.team !== team || b.built < 1 || b.hp >= b.maxHp || b.hp <= 0) return false;
    const ss = this.units.filter((u) => u.team === team && u.kind === 'serf' && u.hp > 0 && !u.inside && u.task.type !== 'build' && u.task.type !== 'repair')
      .sort((a, c) => Math.hypot(a.x - b.x, a.y - b.y) - Math.hypot(c.x - b.x, c.y - b.y)).slice(0, n);
    if (!ss.length) { if (team === PLAYER) this.log(PLAYER, 'No serf is free to repair it.', 'warn'); return false; }
    return this.cmdRepair(ss, b);
  }
  doRepair(u, dt) {
    const b = this.byId.get(u.task.targetId), p = this.players[u.team];
    if (!b || b.hp <= 0 || b.team !== u.team || b.hp >= b.maxHp) { u.task = { type: 'build', targetId: b?.id ?? -1 }; return this.doBuild(u, dt); }   // done: on to the next job, as after building
    if (distTo(u.x, u.y, b) > 1.25) { if (!u.path.length || u.repathT <= 0) this.setPathToEntity(u, b); this.follow(u, dt); return; }
    u.path = [];
    const gain = Math.min(b.maxHp - b.hp, (b.maxHp * dt * (BUILDERS[u.kind] || 1) * REPAIR.pace) / BUILDINGS[b.kind].time), share = (gain / b.maxHp) * REPAIR.cost, cost = BUILDINGS[b.kind].cost;
    for (const k in cost) if ((p[k] || 0) < cost[k] * share) { if (u.team === PLAYER && this.time - (this._repairWarn ?? -99) > 10) { this._repairWarn = this.time; this.log(PLAYER, `Repairs to your ${BUILDINGS[b.kind].label.toLowerCase()} have stopped: not enough ${GOOD_LABEL[k]?.toLowerCase() || k}.`, 'warn'); } u.task = { type: 'idle' }; return; }
    for (const k in cost) p[k] -= cost[k] * share;
    b.hp += gain;
    if (b.hp >= b.maxHp && u.team === PLAYER) this.log(PLAYER, `${BUILDINGS[b.kind].label} repaired.`, 'good');
  }
  doBuild(u, dt) {
    const b = this.byId.get(u.task.targetId);
    if (!b || b.hp <= 0 || b.built >= 1) {
      // queued sites first (Shift-placed or Shift-right-clicked), then anything unfinished close by
      while (u.buildQ.length) {
        const q = this.byId.get(u.buildQ.shift());
        if (q && q.hp > 0 && q.built < 1 && q.team === u.team) { u.task = { type: 'build', targetId: q.id }; this.setPathToEntity(u, q); return; }
      }
      // look for another unfinished building of ours close by before going idle
      const next = b ? null : this.teamB(u.team).find((o) => o.team === u.team && o.built < 1 && o.hp > 0 && Math.hypot(o.x - u.x, o.y - u.y) < 6);
      let nxt = next;
      if (!nxt && b && b.built >= 1 && b.team === u.team) nxt = this.teamB(u.team).find((o) => o.team === u.team && o.built < 1 && o.hp > 0 && Math.hypot(o.x - u.x, o.y - u.y) < 6);
      if (nxt) { u.task = { type: 'build', targetId: nxt.id }; this.setPathToEntity(u, nxt); return; }
      if (u.afterBuild?.mineId != null) {
        const m = this.byId.get(u.afterBuild.mineId); u.afterBuild = null;
        if (m && m.hp > 0 && m.built >= 1 && this.cmdMine([u], m)) return;
        this.serfFallback(u); return;
      }
      const back = u.afterBuild != null ? this.resources[u.afterBuild.nodeId] : null;
      u.afterBuild = null;
      if (back && back.amount > 0) { u.task = { type: 'gather', nodeId: back.id }; this.setPath(u, back.x + 0.5, back.y + 0.5); } else this.serfFallback(u);
      return;
    }
    if (distTo(u.x, u.y, b) > 1.25) {
      if (!u.path.length || u.repathT <= 0) this.setPathToEntity(u, b);
      this.follow(u, dt);
      return;
    }
    u.path = [];
    const time = BUILDINGS[b.kind].time;
    const rate = BUILDERS[u.kind] || 1;
    b.built = Math.min(1, b.built + (dt * rate) / time);
    b.hp = Math.min(b.maxHp, b.hp + (b.maxHp * 0.88 * dt * rate) / time);
    if (b.built >= 1) {
      if (b.hp > b.maxHp * 0.99) b.hp = b.maxHp;   // (finishing does not mend the damage the site took)
      if (b.kind === 'village') { this.foundVillage(b); return; }
      if (b.team === PLAYER) { this.log(PLAYER, `${BUILDINGS[b.kind].label} complete.`, 'good'); this.sfx('built', b.x, b.y); }
    }
  }

  doInfiltrate(u, dt) {
    const v = this.byId.get(u.task.targetId);
    if (!v) { u.task = { type: 'idle' }; return; }
    if (distTo(u.x, u.y, v) > 1.6) {
      if (!u.path.length || u.repathT <= 0) this.setPathToEntity(u, v);
      this.follow(u, dt);
      return;
    }
    u.path = [];
    u.hidden = true;
    if (v.owner === u.team) { v.loyalty = Math.min(100, v.loyalty + SPY_RATE * 0.4 * dt); return; }
    if (v.owner >= 0) (this.spyIntel ||= {})[u.team + '>' + v.owner] = this.time;   // inside a rival's village: word of their house reaches us
    // Spies can be caught: sturdier villages watch harder, and every spy of the lord's posted inside as a watchman watches harder still
    const watch = v.owner >= 0 ? this.watchmenIn(v) : 0;
    if (v.owner >= 0) this.spiedOnVillage(v, u);
    if (this.roll() < (SPY_CATCH + v.protection / 16000 + SPY_WATCH.watch * watch) * dt) {
      u.hp = 0;
      const by = watch ? (v.owner === PLAYER ? 'Your watchman' : `A watchman of ${HOUSES[v.owner].short}`) : '';
      this.log(u.team === PLAYER || v.owner === PLAYER ? PLAYER : -1, u.team === PLAYER ? `Your spy was caught in ${v.name}${watch ? ' by their watchman' : ''}!` : `${by ? by + ' caught' : 'They caught'} a spy of ${HOUSES[u.team].short} in ${v.name}.`, u.team === PLAYER ? 'bad' : 'good');
      if (v.owner >= 0 && v.owner !== u.team) this.opinionShift(v.owner, u.team, SPY_INTEL.caught, 'sent spies among us');   // the lord of the village hears of it
      return;
    }
    if (v.owner < 0) {
      if (v.lean !== u.team && v.loyalty > 25) v.loyalty = Math.max(25, v.loyalty - SPY_RATE * dt * 0.5); // turning a village someone else leans on is slower
      v.lean = u.team; v.spyFlip = u.team;
      v.loyalty = Math.min(100, v.loyalty + SPY_RATE * dt);
      v.protection = Math.max(v.maxProtection * 0.5, v.protection - 0.5 * dt);
    } else {
      v.loyalty = Math.max(0, v.loyalty - SPY_RATE * SPY_WATCH.owned * dt);   // a village with a lord resists: time for him to hear of it and post a watchman
      v.spyFlip = u.team;
      v.lean = u.team;
    }
  }

  // a spy inside a building: ours, he keeps watch; a rival's (in its colours), he sends word home and works against them
  doInfiltrateB(u, dt) {
    const b = this.byId.get(u.task.targetId);
    if (!b || b.hp <= 0 || (b.team !== u.team && u.disguise !== b.team)) { u.task = { type: 'idle' }; return; }
    if (Math.hypot(u.x - b.x, u.y - b.y) > b.size / 2 + 2) { if (!u.path.length || u.repathT <= 0) this.setPathToEntity(u, b); this.follow(u, dt); return; }
    u.path = []; u.hidden = true;
    if (b.team === u.team) return;   // on watch in a building of ours
    const O = b.team, T = u.team, po = this.players[O], pt = this.players[T];
    (this.spyIntel ||= {})[T + '>' + O] = this.time;
    if (this.roll() < (SPY_COVER.catch + SPY_WATCH.watch * this.watchmenInB(b)) * dt) {
      u.hp = 0;
      const what = BUILDINGS[b.kind].label.toLowerCase();
      this.log(T === PLAYER || O === PLAYER ? PLAYER : -1, T === PLAYER ? `Your spy was unmasked in ${HOUSES[O].short}'s ${what}!` : O === PLAYER ? `A spy of ${HOUSES[T].short} was unmasked in your ${what}.` : `A spy of ${HOUSES[T].short} was unmasked in ${HOUSES[O].short}'s ${what}.`, T === PLAYER ? 'bad' : 'good');
      this.opinionShift(O, T, SPY_INTEL.caught, 'sent spies among us');
      return;
    }
    b._spyT = this.time;   // (training here goes slowly while he is inside)
    let lost = '';
    if (b.kind === 'market' && po.gold > 1) { const c = Math.min(po.gold, SPY_COVER.coin * dt); po.gold -= c; pt.gold += c; lost = 'coin is going missing'; }
    else if (b.kind === 'academy' && (po.learning || 0) > 0) { const l = Math.min(po.learning, SPY_COVER.learning * dt); po.learning -= l; pt.learning = Math.min(LEARNING.cap, (pt.learning || 0) + l); lost = 'the scholars\' notes are being copied'; }
    else if (b.queue.length) lost = 'training is going slowly';
    this.spiedOnBuilding(b, lost || 'strangers are about');
  }
  watchmenInB(b) { return this.units.filter((w) => w.kind === 'spy' && w.hp > 0 && w.team === b.team && w.hidden && w.task.type === 'infiltrateB' && w.task.targetId === b.id).length; }
  spiedOnBuilding(b, what) {
    (this.players[b.team].spied ||= {})[b.id] = this.time;
    if (b.team !== PLAYER) return;
    this._spyWarn ||= {};
    if (this.time - (this._spyWarn['b' + b.id] ?? -1e9) < SPY_WATCH.warnEvery) return;
    this._spyWarn['b' + b.id] = this.time;
    this.log(PLAYER, `Something is wrong at your ${BUILDINGS[b.kind].label.toLowerCase()}: ${what}. ${this.watchmenInB(b) ? 'Your watchman is looking for the spy.' : 'Post a spy of yours inside as a watchman (right-click it with a spy) to catch them.'}`, 'warn');
  }
  // the village's own lord's spies posted inside it (infiltrating a village of their own house = keeping watch)
  watchmenIn(v) { return this.units.filter((w) => w.kind === 'spy' && w.hp > 0 && w.team === v.owner && w.hidden && w.task.type === 'infiltrate' && w.task.targetId === v.id).length; }
  // a rival spy is at work in one of a house's villages: its loyalty falls, so the lord notices (without knowing whose spy until one is caught)
  spiedOnVillage(v, spy) {
    const lord = this.players[v.owner]; if (!lord) return;
    (lord.spied ||= {})[v.id] = this.time;   // (the AI posts a watchman where this is fresh)
    if (v.owner !== PLAYER) return;
    this._spyWarn ||= {};
    if (this.time - (this._spyWarn[v.id] ?? -1e9) < SPY_WATCH.warnEvery) return;
    this._spyWarn[v.id] = this.time;
    this.log(PLAYER, this.watchmenIn(v) ? `Someone is turning the folk of ${v.name} against you. Your watchman is hunting them.` : `Someone is turning the folk of ${v.name} against you (loyalty ${Math.round(v.loyalty)}). Post a spy there as a watchman to catch them.`, 'warn');
  }

  // ------------------------------------------------------------------ fog of war
  setFog(on) {
    const was = !!this._fog;   // (T-191: Reset setup sets the fog in a match in progress; fog already on must keep what was explored)
    this.titleView = false; this.fogOn = on;
    if (!on && this.daily) this.daily.fogLifted = true;   // T08: a daily valley seen without fog is no longer the day's race
    if (on && !was) { this.seen.forEach((a) => a.fill(0)); this.mem.forEach((m) => { for (const k in m) delete m[k]; }); this.vmem.forEach((m) => { for (const k in m) delete m[k]; }); this.amem.forEach((m) => { for (const k in m) delete m[k]; }); }
    this.updateVisibility(true);
  }

  // half-widths of a sight circle of radius r, row by row (cached): the largest w with w^2 + dy^2 <= r^2, in whole numbers
  visSpans(r) {
    const c = (this._spans ||= new Map()); let s = c.get(r); if (s) return s;
    s = new Int32Array(2 * r + 1);
    for (let dy = -r; dy <= r; dy++) { const n = r * r - dy * dy; let w = Math.floor(Math.sqrt(n)); while (w * w > n) w--; while ((w + 1) * (w + 1) <= n) w++; s[dy + r] = w; }
    c.set(r, s); return s;
  }
  // T98 allied sight: every house sees, besides its own, what each ally sees with its own eyes at this pass (current sight only: an ally's memory and
  // its other allies' sight are not passed on). The ground so shown counts as explored. Returns each house's own sight (kept buffers) for the meeting check.
  shareSight() {
    const n = this.houses, own = (this._ownVis ||= []);
    for (let t = 0; t < n; t++) { if (!own[t] || own[t].length !== this.vis[t].length) own[t] = new Uint8Array(this.vis[t].length); own[t].set(this.vis[t]); }
    own.length = n;
    if (!this.fogOn || !ALLIED_SIGHT) return own;
    const w32 = (a) => (a.length % 4 === 0 && a.byteOffset % 4 === 0 ? new Uint32Array(a.buffer, a.byteOffset, a.length / 4) : null);
    for (let t = 0; t < n; t++) {
      if (!this.players[t]?.alive) continue;
      for (const a of this.alliesOf(t)) {
        if (a >= n) continue;
        const src = own[a], vis = this.vis[t], seen = this.seen[t], s4 = w32(src), v4 = w32(vis), e4 = w32(seen);
        if (s4 && v4 && e4) { for (let i = 0; i < s4.length; i++) { const x = s4[i]; if (x) { v4[i] |= x; e4[i] |= x; } } }
        else for (let i = 0; i < src.length; i++) if (src[i]) { vis[i] = 1; seen[i] = 1; }
      }
    }
    return own;
  }
  sharesSight(a, b) { return ALLIED_SIGHT && a !== b && this.rel[a]?.[b] === 'alliance' && !!this.players[a]?.alive && !!this.players[b]?.alive; }
  updateVisibility(force = false) {
    const { W, H } = this;
    for (let t = 0; t < this.houses; t++) {
      const vis = this.vis[t], seen = this.seen[t];
      if (!this.fogOn) { vis.fill(1); seen.fill(1); continue; }
      vis.fill(0);
      const done = new Set();
      const mark = (x, y, r0) => {
        const r = Math.round(r0 * VISION_MUL), cx = Math.floor(x), cy = Math.floor(y);   // sight reaches VISION_MUL times further: eight times the ground is revealed
        const key = (cy * W + cx) * 256 + Math.min(255, r); if (r < 256 && done.has(key)) return; if (r < 256) done.add(key);   // (two of a house on one tile with one sight see the same)
        const span = this.visSpans(r);   // the circle's half-width on each row: every tile with (i-cx)^2 + (j-cy)^2 <= r^2, as before
        for (let j = Math.max(0, cy - r); j <= Math.min(H - 1, cy + r); j++) {
          const w = span[j - cy + r], a = Math.max(0, cx - w), b = Math.min(W - 1, cx + w);
          if (a > b) continue;
          vis.fill(1, j * W + a, j * W + b + 1); seen.fill(1, j * W + a, j * W + b + 1);
        }
      };
      for (const u of this.units) if (u.team === t && u.hp > 0) mark(u.x, u.y, UNITS[u.kind].sight * (u.far === 'parthian' ? PERK.sight : 1));
      for (const b of this.teamB(t)) if (b.team === t && b.hp > 0) mark(b.x, b.y, BUILDINGS[b.kind].sight);
      for (const v of this.villages) if (v.owner === t) mark(v.x, v.y, v.home === t ? 13 : 8);
      for (const p of this.players) { const k = p.alive && p.team !== t && !this.seatOf(p.team) ? this.kingOf(p.team) : null; if (k && !k.inside) mark(k.x, k.y, KING.fugitiveSight); }   // a king without a seat is hunted: all can see him
    }
    const own = this.shareSight();   // T98: each house's own eyes, before its allies' are added (meeting a house still needs your own)
    if (this.fogOn) { this.remember(PLAYER); this.rememberVillages(PLAYER); }
    this.rememberArmies(PLAYER);   // (fog or not: with the fog off every soldier is in sight)   // (only the player's eyes are drawn; the network branch remembers for every seat)
    // meeting: a house is "known" once any of its people or buildings has been in sight (mutual: they have seen you too)
    for (let a = 0; a < this.houses; a++) for (let b = 0; b < this.houses; b++) {
      if (a === b || this.known[a][b]) continue;
      if (!this.fogOn) { this.meet(a, b); continue; }
      const va = own[a];
      const hit = this.units.some((u) => u.team === b && u.hp > 0 && va[Math.floor(u.y) * W + Math.floor(u.x)] === 1)
        || this.teamB(b).some((o) => o.team === b && o.hp > 0 && va[Math.floor(o.y) * W + Math.floor(o.x)] === 1);
      if (hit) {
        this.meet(a, b);
        if (a === PLAYER || b === PLAYER) this.log(PLAYER, `You have met ${this.players[a === PLAYER ? b : a].name}. Treaties are now possible.`, 'good');
      }
    }
  }

  // ------------------------------------------------------------------ cleanup, elimination, victory
  cleanup() {
    let rebuilt = false;
    if (this.units.some((u) => u.hp <= 0)) {
      for (const u of this.units) if (u.hp <= 0) {
        if (u.relic != null) { const r = this.relicOf(u); if (r) { this.dropRelic(r, u.x, u.y); if (u.team === PLAYER) this.log(PLAYER, `Your bearer is slain: ${this.relicName(r)} lies where he fell.`, 'bad', r, { ping: true }); } }   // (T96)
        // one who dies inside (a soldier deserting for want of pay from a keep) leaves its roll too, or the keep counts him for ever (T-058)
        if (u.inside != null) { const t = this.byId.get(u.inside); if (t?.garrison) t.garrison = t.garrison.filter((id) => id !== u.id); if (t?.engines) t.engines = t.engines.filter((id) => id !== u.id); }
        this.byId.delete(u.id);
      }
      this.units = this.units.filter((u) => u.hp > 0); this._ug = null;   // (the grid is filed afresh when next asked)
    }
    if (this.buildings.some((b) => b.hp <= 0)) {
      for (const b of this.buildings) if (b.hp <= 0) {
        for (const r of this.relicsAt(b)) { this.dropRelic(r, b.x, b.y + (b.size || 2) / 2 + 1); if (b.team === PLAYER) this.log(PLAYER, `Your ${BUILDINGS[b.kind]?.label?.toLowerCase() || b.kind} is gone: ${this.relicName(r)} lies spilled in the ruins.`, 'bad', r, { ping: true }); }   // (T96)
        this.ejectAll(b); this.byId.delete(b.id);
      }
      this.buildings = this.buildings.filter((b) => b.hp > 0);
      rebuilt = true;
    }
    if (rebuilt) this.recomputeWalk();
  }

  // the last of a royal line is dead: the house falls, and whoever slew him is famed for it
  endLine(team, k, byTeam) {
    const p = this.players[team]; if (!p.alive) return;
    p.lineEndedBy = byTeam;
    const who = k ? `${k.title} ${shortName(k.name)}` : `the last of ${p.name}'s line`;
    this.log(PLAYER, team === PLAYER ? `${who}, the last of your line, is dead. Your house has fallen.` : `${who}, the last of ${p.name}'s line, is dead${byTeam >= 0 ? ` at the hands of ${HOUSES[byTeam].short}` : ''}. ${p.name} is no more.`, team === PLAYER ? 'bad' : 'good');
    if (byTeam >= 0 && this.opinionShift) for (const q of this.players) if (q.alive && q.team !== byTeam && q.team !== team) this.opinionShift(q.team, byTeam, -6, `ended the line of ${HOUSES[team].short}`);
    this.eliminate(team);
  }
  eliminate(team) {
    const p = this.players[team];
    p.alive = false;
    for (const q of this.players) if (q.team !== team && this.warOf(team, q.team)) this.closeWar(team, q.team, p.lineEndedBy === q.team ? 'ended' : 'fell');   // (T71)
    for (const u of this.units) if (u.team === team) u.hp = 0;
    for (const b of this.buildings) if (b.team === team) b.hp = 0;
    for (const s of this.shrines) { if (s.holder === team) { s.holder = -1; s.t = this.time; } if (s.who === team) { s.who = s.holder; s.prog = s.holder >= 0 ? 1 : 0; } }   // (T82: a fallen house's shrines stand free)
    this.camps = this.camps.filter((c) => c.team !== team);   // T-178: a fallen house's camps go with it (and every house's word of them, in campWord)
    for (const v of this.villages) if (v.owner === team) { v.owner = -1; this._vOwn = null; v.loyalty = 25; v.lean = -1; this.heardOf(v); }
    this.log(PLAYER, team === PLAYER ? 'Your house has fallen.' : `${p.name} has fallen.`, team === PLAYER ? 'bad' : 'good');
    this.cleanup();
  }

  // a house's fortune: coin plus the market value of its stockpile, counted in coin (grain and timber are bulk, not wealth)
  wealthOf(team) {
    const p = this.players[team];
    let w = p.gold;
    for (const k of ALL_GOODS) if (k !== 'gold' && k !== 'food' && k !== 'wood') w += ((p[k] || 0) * RES_VALUE[k]) / RES_VALUE.gold;
    return w;
  }
  // Victory is conquest only: the royal line of every rival house must end. Wealth and village share no longer win the game (they still count in the standings).
  checkEnd(dt) {
    const living = this.players.filter((p) => p.alive).map((p) => p.team);
    if (!this.players[PLAYER].alive) { this.outcome = { result: 'defeat', kind: 'fallen', reason: 'The last of your royal line is dead.' }; return; }
    this.rivalsLeft = living.length - 1;
    if (living.length === 1) this.outcome = { result: 'victory', kind: 'conquest', reason: 'The last king of every rival house is dead.' };
  }

  // ------------------------------------------------------------------ save / load
  // A save keeps the seed (the map is regenerated, identically) plus everything that changes during play. Entities hold ids, never
  // references to each other, so plain JSON round-trips them. Fields starting with "_" are caches and are rebuilt.
  // T101: the options that deal this very match again (Rematch on the end card): the same seed, board size, houses, seating, difficulty, fog,
  // each rival's tier and the player's handicap, read from the match itself (a Skirmish setup changed since, or a save loaded, cannot skew it)
  matchSetup() {
    const levels = []; for (const p of this.players) if (p.ai && p.level) levels[p.team] = p.level;
    return { seed: this.seed, houses: this.houses, fog: this.fogOn, ai: this.aiOn, diff: this.diffKey, order: [...this.peopleOrder], size: this.W, levels, handicap: this.players[PLAYER]?.handicap || 'fair', tutorial: !!this.tutorial, daily: this.daily?.day || null };
  }
  serialize() {
    // Everything the simulation keeps is saved, its '_' timers and caches too (a load then plays on exactly as if never saved, T05); only the
    // renderer's own '_' fields are left out, and a link to a unit, building or village inside a cache is saved as its id ({ $ref }).
    const clean = (o) => JSON.parse(JSON.stringify(o, function (k, v) {
      if (k[0] === '_' && (RENDER_ONLY.has(k) || typeof v === 'function' || ArrayBuffer.isView(v))) return undefined;
      if (v && typeof v === 'object' && this !== o && ENTITY.has(v.type) && typeof v.id === 'number') return { $ref: v.id };
      return v;
    }));
    const rle = (a) => { const out = []; let v = a[0], n = 0; for (let i = 0; i < a.length; i++) { if (a[i] === v && n < 65535) n++; else { out.push(v, n); v = a[i]; n = 1; } } out.push(v, n); return out; };
    return {
      v: 1, size: this.W, seed: this.seed, peopleOrder: this.peopleOrder, houses: this.houses, fog: this.fogOn, ai: this.aiOn, diff: this.diffKey, saved: Date.now(), tutorial: this.tutorial ? { ...this.tutorial } : null, daily: this.daily ? { ...this.daily } : null,
      time: this.time, seasonT: this.seasonT, seasonWarned: this.seasonWarned, nextId: this.nextId, rndA: this.rndA, rollA: this.rollA, outcome: this.outcome, forfeits: this.forfeits || 0, losses: this.losses || {}, spyIntel: this.spyIntel || {}, asks: this.asks || [], mercSeen: this.mercSeen || {},
      units: clean(this.units), buildings: clean(this.buildings), villages: clean(this.villages), wanderers: clean(this.wanderers), projectiles: clean(this.projectiles),
      players: clean(this.players), known: this.known, offers: clean(this.offers), opinion: this.opinion, whyOp: this.whyOp, letters: clean(this.letters), cool: this.cool, nextLetter: this.nextLetter, snub: this.snub, rel: this.rel, relSince: this.relSince,
      alertT: this.alertT, winHold: this.winHold, richHold: this.richHold, named: this.named.map((x) => (x ? [...x] : [])),
      resAmt: this.resources.map((r) => r.amount), resCov: this.resources.filter((r) => r.covered).map((r) => r.id), seen: this.seen.map(rle), vis: this.vis.map(rle), mem: this.mem, vmem: this.vmem, amem: this.amem, battles: this.battles, battleLog: this.battleLog, nextBattle: this.nextBattle, warBook: this.warBook, warsPast: this.warsPast,
      coalitions: this.coalitions, wrongs: this.wrongs, coalEnd: this.coalEnd, nextCoalition: this.nextCoalition, camps: this.camps, nextCamp: this.nextCamp, cmem: this.cmem, shrines: this.shrines, relics: this.relics, outlaws: this.outlaws, weds: this.weds,
      timers: clean({ _shrT: this._shrT, _relT: this._relT, _outT: this._outT, visT: this.visT, _opT: this._opT, _crewT: this._crewT, _crewV: this._crewV, _refitT: this._refitT, _sallyT: this._sallyT, _inflT: this._inflT, _infl: this._infl, _stance: this._stance || {}, _batT: this._batT, _coalT: this._coalT, _needT: this._needT, _needN: this._needN, _mercSeenT: this._mercSeenT }),   // (the houses' cached readings of each other: a load re-reading them early played on differently, T-055)
    };
  }
  restore(d) {
    this.titleView = false;
    if (!d || d.v !== 1) throw new Error('This save is from a different version.');
    this.reset({ seed: d.seed, houses: d.houses, fog: d.fog, ai: d.ai, diff: d.diff, order: d.peopleOrder, size: d.size || 320 });   // (a save brings its own board size: T57)
    this.daily = d.daily && isDay(d.daily.day) ? { day: d.daily.day, booked: !!d.daily.booked, fogLifted: !!d.daily.fogLifted } : null;   // (T08)
    this.tutorial = d.tutorial ? { step: d.tutorial.step | 0, done: !!d.tutorial.done, ...(Number.isInteger(d.tutorial.foe) ? { foe: d.tutorial.foe } : {}), ...(d.tutorial.retreated ? { retreated: true } : {}) } : null;
    this.time = d.time; this.seasonT = d.seasonT ?? (d.tutorial && !d.tutorial.done ? 0 : d.time); this.seasonWarned = d.seasonWarned ?? -1; this.nextId = d.nextId; this.outcome = d.outcome; this.forfeits = d.forfeits || 0; this.losses = d.losses || {}; this.spyIntel = d.spyIntel || {}; this.asks = d.asks || []; this._stance = {}; this.mercSeen = d.mercSeen || {};
    this._ug = null; this.units = d.units; this.buildings = d.buildings; this.villages = d.villages; this.wanderers = d.wanderers; this.projectiles = d.projectiles;
    this.players = d.players; this.known = d.known; this.offers = d.offers; this.snub = d.snub; if (d.opinion) { this.opinion = d.opinion; this.whyOp = d.whyOp || {}; this.letters = d.letters || []; this.cool = d.cool || {}; this.nextLetter = d.nextLetter || 1; } this.rel = d.rel; this.relSince = d.relSince;
    this.alertT = d.alertT; this.winHold = d.winHold; this.richHold = d.richHold; this.named = d.named.map((x) => new Set(x));
    if (d.rndA != null) { this.rndA = d.rndA >>> 0; this.rollA = d.rollA >>> 0; }   // older saves: reseed from the clock
    else { this.rndA = ((this.seed ^ 0x9e3779b9) + Math.floor(this.time * 1000)) >>> 0; this.rollA = ((this.seed ^ 0x85ebca6b) + Math.floor(this.time * 1000)) >>> 0; }
    d.resAmt.forEach((a, i) => { const n = this.resources[i]; if (!n) return; n.amount = a; if (a <= 0 && this.resAt[n.y * this.W + n.x] === i) this.resAt[n.y * this.W + n.x] = -1; });   // a node used up is off the tile index, as in play (T-142: else a village founded on stumps covered them only after a load)
    for (const id of [...(d.resCov || []), ...this.buildings.flatMap((b) => b.nodeIds || [])]) if (this.resources[id]) this.resources[id].covered = true;   // deposits under a building or village stay out of reach (T-049)
    const unrle = (r) => { const a = new Uint8Array(this.W * this.H); let p = 0; for (let i = 0; i < r.length; i += 2) { a.fill(r[i], p, p + r[i + 1]); p += r[i + 1]; } return a; };
    this.seen = d.seen.map(unrle);
    this.byId = new Map(); for (const e of [...this.units, ...this.buildings, ...this.villages]) this.byId.set(e.id, e);
    // links saved as { $ref: id } inside '_' caches point back at the live unit, building or village
    const deref = (x) => { if (!x || typeof x !== 'object') return x; if (x.$ref != null && Object.keys(x).length === 1) return this.byId.get(x.$ref) || null; for (const k in x) x[k] = deref(x[k]); return x; };
    for (const e of [...this.units, ...this.buildings, ...this.villages]) for (const k in e) if (k[0] === '_') e[k] = deref(e[k]);
    this.floaters = []; this.fx = []; this.alerts = []; this.events.length = 0;
    this.relics = Array.isArray(d.relics) ? d.relics : []; this._relT ??= 0;   // (an older save: no relics, T96)
    this.outlaws = Array.isArray(d.outlaws) ? d.outlaws : []; this._outT ??= 0;   // (an older save: no outlaw camps, T84)
    this.weds = Array.isArray(d.weds) ? d.weds : [];   // (an older save: no marriages, T69)
    this.shrines = d.shrines || [];   // (an older save: no sacred sites, T82; set before the walk grid, which their stones block)
    this.recomputeWalk();
    if (d.vis && d.timers) { this.vis = d.vis.map(unrle); Object.assign(this, deref(d.timers)); }   // fog and timers exactly as saved
    else { this.visT = 0; this.updateVisibility(true); }
    if (d.mem) this.mem = this.mem.map((m, i) => d.mem[i] || {});
    else if (this.fogOn) for (const b of this.buildings) if (b.team !== PLAYER && this.wasSeen(PLAYER, b.x, b.y)) this.mem[PLAYER][b.id] = { id: b.id, kind: b.kind, team: b.team, tx: b.tx, ty: b.ty, size: b.size, x: b.x, y: b.y, ore: b.ore, hp: b.hp, maxHp: b.maxHp, built: b.built, at: this.time };   // an older save: what was on seen ground counts as seen
    if (d.amem) this.amem = this.amem.map((m, i) => d.amem[i] || {});   // (an older save starts with nothing seen)
    this.battles = d.battles || []; this.battleLog = d.battleLog || []; this.nextBattle = d.nextBattle || 1; this._batT ??= 0; this._needT ??= 0; this._needN ??= 0;   // (an older save starts with no reports: T63)
    this.warBook = d.warBook || {}; this.warsPast = d.warsPast || [];   // (an older save: its wars under way get a record from now, T71)
    if (!d.warBook) for (let a = 0; a < this.players.length; a++) for (let b = a + 1; b < this.players.length; b++) if (this.rel[a][b] === 'war') this.warBook[this.warKey(a, b)] = { a, b, by: a, t0: this.relSince[a][b] || 0, bat: [], vil: {}, kings: {} };
    this.coalitions = d.coalitions || []; this.wrongs = d.wrongs || {}; this.coalEnd = d.coalEnd || {}; this.nextCoalition = d.nextCoalition || 0; this._coalT ??= 0;   // (an older save: no coalitions yet, T66)
    this.camps = d.camps || []; this.nextCamp = d.nextCamp || 1;   // (an older save: no camps, T83)
    if (d.cmem) this.cmem = this.cmem.map((m, i) => d.cmem[i] || {});   // (an older save: a camp already in sight is told again at once, T91)
    if (d.vmem) this.vmem = this.vmem.map((m, i) => d.vmem[i] || {});
    else if (this.fogOn) for (const v of this.villages) if (this.wasSeen(PLAYER, v.x, v.y)) this.vmem[PLAYER][v.id] = this.villageNote(v);   // an older save: as it is
    if (this.tutorial && !this.tutorial.done && this.tutorial.foe == null && this.rel[PLAYER].every((r, i) => i === PLAYER || r !== 'war')) this.tutorFoe();   // a tutorial saved before the war lessons (T57) gets its weak rival
    return this;
  }

  // ------------------------------------------------------------------ snapshot for a future network client
  snapshot() {
    return {
      time: this.time, seed: this.seed, outcome: this.outcome, rel: this.rel,
      players: this.players.map((p) => { const o = { team: p.team, name: p.name, alive: p.alive, arms: p.arms, sci: p.sci, tech: Object.keys(p.tech || {}), research: p.research, gear: p.gear || {} }; for (const k of ALL_GOODS) o[k] = (p[k] || 0) | 0; return o; }),
      known: this.known, offers: this.offers,
      units: this.units.map((u) => ({ id: u.id, k: u.kind, t: u.team, x: +u.x.toFixed(2), y: +u.y.toFixed(2), hp: u.hp | 0 })),
      buildings: this.buildings.map((b) => ({ id: b.id, k: b.kind, t: b.team, tx: b.tx, ty: b.ty, hp: b.hp | 0, built: +b.built.toFixed(2), nodeIds: b.nodeIds })),
      villages: this.villages.map((v) => ({ id: v.id, o: v.owner, loy: v.loyalty | 0, pro: v.protection | 0, pop: v.pop | 0 })),
    };
  }
}
