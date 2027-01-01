// Auld World - HUD, input, menu and campaign map. Talks to the host ONLY through host.send(intent).
import { unlock, play, playAt, settings, setVolume, setMuted } from './audio.js';
import { progress } from './objectives.js';
import { dueTip, tipMemory, loadSeen, saveSeen, TIP_SHOW } from './tips.js';
import { openLetter, letterKind } from './letters.js';
import { noteMsg, msgRows, unreadMsgs, msgClock, MSG_FILTERS, MSG_KEEP } from './msglog.js';
import { newBattle, battleWords, battlesOf, battleRow, BATTLE_SHOW, BATTLE_LIST } from './battle.js';
import { warSides, warWords, pastWars } from './wars.js';
import { seasonText } from './seasons.js';
import { LESSONS, lessonAt, lessonContext, lessonTarget, lessonHint } from './tutorial.js';
import { writeSave, readSave, saveInfo, clearSave, ago, MANUAL, slotLabel, lastSlot, setLastSlot, checkSave, parseFile, downloadSave } from './save.js';
import { camelSprite, FIMG, SIMG, uiArt, RULER_ART } from './art.js';
import { shortName } from './names.js';
import { gfx, setQuality } from './gfx.js';
import {
  COALITION, NEED, SEASON, DOCTRINE, DIFFICULTY, HANDICAP, LEVEL_KEYS, counterWords, CLASS_WORD, ARMY_SEEN, answerTo, TILE, MAP_SIZES, PLAYER, KING, HOUSES, FACTIONS, UNITS, BUILDINGS, BUILD_ORDER_UI, RES, RES_LABEL, NODE_RES, VILLAGE_KINDS, AFTERMATH, WARE_JOY, DEMOLISH, BUILDERS, MIN_HOUSES, MAX_HOUSES, RELATIONS, MATS, MINEABLE, REFIT, SPY_INTEL, CAMEL_CAP, ROUTE_STOPS, ROUTE, WAREHOUSE_CAP, DISTRICT, LINKS, SPY_FEE, TRAIN, STANCES, STANCE, IDLE_ALERT, FORMATIONS, FORMATION, DRAFT, WAGE_FREE, INCOME_SOURCES, TAX, SHELF_CAP, MARKET_RADIUS, ALL_GOODS, GOOD_LABEL, GOOD_COLOR, GOOD_INFO, RES_VALUE, MINE_MAX_WORKERS, MINE_JOBS, RANKS, RANK_BONUS, SCIENCE, ARMS_STEEL, SCI_SILVER, SMELT, GARRISON, DRILL, TRAITS, ABILITIES, LEVY, VILLAGE_GARRISON, POP_HOUSING, SETTLE_FOOD, FARLANDS, DEEDS, CAPTAIN, TEMPERS, TECH, TECH_KEYS, GEAR, GEAR_KEYS, CRAFT_QUEUE, packWords, packOf, SIEGE_STORE, PEACE_COIN, CEDE, WAR_BOOK, BELL, KEEP_ARROWS, unitPlural, plural, FEAST, FEED, WARCRY, routWords, HEIR, WORKS, MERC, WAGE, TAVERN_REFRESH, CAMP, RELIC, MARRY } from './config.js';
import { shrineRows, shrineTip, shrineRule, relicRows, relicTip, relicRule, relicLine } from './shrines.js';
import { outlawTip, raiderTip, outlawRows, outlawRule } from './outlaws.js';
import { drawCrest, drawVale } from './render.js';
import { intel, ranking, DIPLO, pactWhy, allianceNeed, dread, coalitionOf, coalitionAgainst, coalitionWords, coalitionCall, wrongOf, wed } from './diplomacy.js';
import { groupUnits, groupRow, cleanGroups } from './groups.js';
import { productionRows, idleProduction, researchRow } from './production.js';
import { labour, idleSerfs, idleChime, stores, noteStock, netRates, coinBySource, JOBS, JOB_LABEL } from './economy.js';
import { saveSetup, clearSetup, SETUP_DEFAULTS } from './setup.js';
import { dayKey, dayLabel, loadDaily, recordDaily, dailyNote, dailyStreak, clock as dayClock } from './daily.js';
import { KEY_ACTIONS, loadKeys, saveKeys, rebind, actionOf, keyName, normKey, defaultKeys, GRID_KEYS, gridLabel, gridSlotOf, assignGrid, loadGrid, saveGrid, fillKeys } from './keys.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ART_B = new Set(['keep','cottage','farm','mill','warehouse','market','forge','workshop','tavern','academy','temple','barracks','archery','stable','tower','mine','foundry']);
const ART_U = new Set(['recruit','serf','scout','footman','bowman','knight','spy','scholar']);
const artUrl = (kind0, team = PLAYER, kind = kind0 === 'king' ? 'knight' : kind0) => kind === 'village' ? 'assets/shared/villages/1tile/hamlet.png' : FIMG[HOUSES[team].faction]?.[kind] ? FIMG[HOUSES[team].faction][kind].src : kind === 'camel' ? ((SIMG[packOf(team).sprite] || SIMG.dromedary)?.src || camelURL()) : SIMG[kind] && (kind === 'ram' || kind === 'onager' || kind === 'trebuchet') ? SIMG[kind].src :   // (the painted engines stand in for a card)
   ART_U.has(kind) ? `assets/ui/units/${kind}.png` : ART_B.has(kind) ? `assets/ui/buildings/${kind}.png` : null;
let _camel = null;
function camelURL() { try { return (_camel ||= camelSprite(0).toDataURL()); } catch { return null; } }
const icon = (kind, fallback) => { const u = artUrl(kind); return u ? `<img src="${u}" alt="" draggable="false">` : fallback; };
const portrait = (kind, accent, team = PLAYER, src = artUrl(kind, team)) => src ? `<img class="portrait" src="${src}" alt="" draggable="false" style="border-color:${accent}">` : '';
// painted UI art (kit, research, marks, portraits) as an inline <img>, or the fallback text while the file is missing
const uiImg = (group, key, fallback = '', cls = 'ico') => { const u = uiArt(group, key); return u ? `<img class="${cls}" src="${u}" alt="" draggable="false">` : fallback; };
// the face for a person: a far-lander's own portrait, a ruler's portrait for a king, else the unit art
const faceOf = (u) => (u.far && uiArt('portraits', u.far)) || (u.kind === 'king' && uiArt('portraits', RULER_ART[HOUSES[u.team]?.faction])) || null;
const WORK_GLYPH = { hall: '🏛', temple: '🕯', wall: '🧱' };
const COLD_GLYPH = () => uiImg('orders', 'cold', '❄', 'tico');
const CAMP_GLYPH = () => uiImg('orders', 'camp', '⛺', 'tico');   // field camps (T83) until the Make camp order icon is painted (priority 45)   // winter's cold (T81) until the frost mark is painted (priority 44)
const MERC_GLYPH = '💰';   // mercenary companies (T78) until the purse mark is painted (priority 42)   // crown works (T12) until their icons are painted (priority 41)
const GLYPH = {
  cottage: '⌂', farm: '≋', mill: '✢', warehouse: '▣', market: '⚖', barracks: '⚔', archery: '➶', stable: '♞', tower: '♜',
  mine: '⛏', foundry: '♨', forge: '⚒', workshop: '⚙', tavern: '⚱', academy: '✎', temple: '✝', keep: '♚', armoury: '⛨',
  recruit: '☗', serf: '♙', scout: '➤', footman: '♖', bowman: '➶', knight: '♞', king: '♔', spy: '◒', camel: '🐪', scholar: '✎', ram: 'Ram', onager: '☄', trebuchet: '⚖',
};
const costText = (cost, p) => ALL_GOODS.filter((r) => cost[r]).map((r) => `<span class="${p && (p[r] || 0) < cost[r] ? 'need' : ''}">${cost[r]} ${GOOD_LABEL[r].toLowerCase()}</span>`).join(' · ') || 'free';
const SHORT = { food: 'g', wood: 't', gold: 'c', stone: 's' };
const costShort = (cost) => Object.entries(cost).filter(([, v]) => v).map(([k, v]) => `${v}${SHORT[k] || k[0]}`).join(' ');
const dot = (g) => uiImg('goods', g, `<i class="gd" style="background:${GOOD_COLOR[g]}"></i>`, 'gdi');   // (a painted goods icon once delivered: ARTREQUIREMENTS priority 24)

// Redraw a panel by rows: only the rows whose markup changed are swapped, so the row under the mouse stays the same element while
// a live number elsewhere ticks (a click on a replaced row is lost, T-107); a panel whose rows came or went is redrawn whole.
function patchRows(el, html) {
  const top = el.scrollTop, t = document.createElement('div'); t.innerHTML = html;
  const now = [...el.children], next = [...t.children];
  if (now.length !== next.length) el.replaceChildren(...next);
  else next.forEach((n, i) => { if (now[i].outerHTML !== n.outerHTML) now[i].replaceWith(n); });
  el.scrollTop = top;
}

// T-124: the goodwill a rival needs before it swears an alliance with you, and what it holds now (the same allianceNeed judge() uses)
export function allianceBar(g, t) {
  const need = allianceNeed(g, t, PLAYER), o = Math.round(g.opinion[t][PLAYER]), D = dread(g, t, PLAYER), sg = (x) => (x >= 0 ? '+' : '') + x;
  return `An alliance needs their goodwill at ${sg(need)} (now ${sg(o)})${D >= 0 ? `, eased by their fear of ${esc(HOUSES[D].short)}` : ''}.${o >= need ? ' They may well agree.' : ''}`;
}

export class UI {
  constructor({ game, host, renderer, minimap, cfg }) {
    this.game = game; this.host = host; this.r = renderer; this.mini = minimap; this.cfg = cfg;
    this.msgLog = []; this.msgRead = 0; this.sigLog = '';   // the message log (T88), afresh with each match in setGame
    this.sel = { type: 'none', ids: [], id: null };
    this.groups = {};
    this.placing = null; this.hoverTX = 0; this.hoverTY = 0;
    this.dragBox = null; this.drag = null; this.pings = [];
    this.keys = new Set(); this.mouse = { x: 0, y: 0, in: false };
    let store = null; try { store = localStorage; } catch { store = null; }
    this.keyStore = store; this.kmap = loadKeys(store); this.rebinding = null;   // the key map (T03), rebound in Options > Keys
    this.tipSeen = loadSeen(store); this.tipMem = tipMemory(); this.tipAt = -1e9; this.tipLook = -1e9; this.tipShown = null;   // tips on first sight (T58): the ones seen, kept in the browser
    this.gridKeys = loadGrid(store); this.gridMap = [];   // Grid keys (T03, AoE IV layout): the command card's buttons by place, Options > Keys
    this.speed = 1; this.paused = false; this.started = false;
    this.menuOpen = true; this.campaignOpen = false; this.endShown = false;
    this.lastClick = { t: 0, id: null };
    this.want = null; this.hudT = 0; this.sigCmd = ''; this.sigSel = ''; this.tradeIdx = 0;
    this.toastSeen = 0;
    const off = document.createElement('div'); off.id = 'offers'; $('field').appendChild(off);
    off.addEventListener('click', (e) => { const b = e.target.closest('button[data-act]'); if (b) this.onCmd({ ...b.dataset }); });
    // panels are rebuilt several times a second; a rebuild between press and release would lose the click, so they hold still while a button is down
    document.addEventListener('pointerdown', (e) => { if (e.button === 0 && e.target.closest?.('#offers, #cmdPanel, #selPanel, #council, #diplo, #houses, #topbar, #groupBar, #prodPanel')) this.uiHold = true; }, true);
    document.addEventListener('pointerup', () => { this.uiHold = false; }, true); window.addEventListener('blur', () => { this.uiHold = false; });
    this.bind();
    this.buildMenu();
  }
  setGame(game) { this.game = game; this.heard = null; this.mini.setGame(game); this.clearSel(); this.placing = null; this.setAmove(false); this.setPatrol(false); this.setFlare(false); this.endShown = false; this.sigCmd = this.sigSel = this.sigGroups = this.sigProd = this.sigLedger = ''; this.econHist = []; this.ledgerI = {}; this.idleSeen = null; this.idleChimeT = -Infinity; this.groups = {}; this.lastGroup = null; this.lastAuto = game.time; this.tutCam = null; this.tutCouncil = false; this.tutSerfs0 = game.units.filter((u) => u.team === PLAYER && u.kind === 'serf' && u.hp > 0).length; this.objKey = ''; this.objPrev = null; this.tipMem = tipMemory(); this.tipAt = this.tipLook = -1e9; this.hideTip(); this.batSeen = Math.max(0, ...(game.battleLog || []).map((r) => r.id)); this.batLook = -1e9; this.hideBattle(); this.msgLog = []; this.msgRead = 0; this.sigLog = ''; $('end').classList.add('hidden'); $('toasts').replaceChildren(); }   // (a new or loaded match keeps no old groups: their ids would name other men; nor the old autosave clock; nor an armed attack-move or patrol, which ate the first click on the new field: T-091)

  // ------------------------------------------------------------ selection helpers
  isSelected(e) {
    const s = this.sel;
    if (e.type === 'unit') return s.type === 'units' && s.ids.includes(e.id);
    return (s.type === 'building' || s.type === 'village') && (s.id === e.id || (s.type === 'building' && !!s.ids?.includes(e.id)));   // (a set of buildings: T49)
  }
  clearSel() { this.sel = { type: 'none', ids: [], id: null }; }
  // control groups (Ctrl+1-9 sets, 1-9 recalls, again centres); shown as a row over the minimap (T36)
  setGroup(k) { const us = this.selUnits().filter((u) => u.team === PLAYER); if (!us.length) return; this.groups[k] = us.map((u) => u.id); this.toast(`Group ${k} set (${us.length}).`, 'info'); this.renderGroups(); }
  recallGroup(k, centre) { const us = groupUnits(this.game, this.groups[k]); if (!us.length) return; this.setUnits(us); if (centre) this.r.centerOn(us[0].x, us[0].y); this.lastGroup = k; }
  renderGroups() {
    const row = groupRow(this.game, this.groups), el = $('groupBar'); if (!el) return;
    const sig = row.map((c) => `${c.k}${c.n}${c.kind}${c.fighting ? '!' : ''}`).join() + (this.sel.type === 'units' ? '|' + this.lastGroup : '');
    if (sig === this.sigGroups) return; this.sigGroups = sig;
    el.classList.toggle('hidden', !row.length);
    el.innerHTML = row.map((c) => `<button class="grp${c.fighting ? ' fight' : ''}${this.lastGroup === c.k && this.sel.type === 'units' ? ' on' : ''}" data-grp="${c.k}" data-tip="${encodeURIComponent(`<b>Group ${c.k}</b>: ${c.n} ${c.n === 1 ? UNITS[c.kind].label : 'men, most of them ' + unitPlural(c.kind).toLowerCase()}${c.fighting ? '. <b>In a fight now.</b>' : ''}<br>Click or press ${c.k} to select; double-click or press it again to go there. Ctrl+${c.k} stores the selection here.`)}"><b>${c.k}</b><span class="gi">${icon(c.kind, GLYPH[c.kind] || '')}</span><i>${c.n}</i></button>`).join('');
  }
  selUnits() { return this.sel.type === 'units' ? this.sel.ids.map((id) => this.game.byId.get(id)).filter((u) => u && u.hp > 0) : []; }
  selEntity() { return ['building', 'village'].includes(this.sel.type) ? this.game.byId.get(this.sel.id) : null; }
  // several training buildings of one kind selected together (T49): the one shown first, then the others; one building alone is a set of one
  selBuildings() {
    const g = this.game, b = this.selEntity();
    if (!b || b.type !== 'building') return [];
    if (this.sel.type !== 'building' || !(this.sel.ids?.length > 1)) return [b];
    return [b, ...this.sel.ids.filter((id) => id !== b.id).map((id) => g.byId.get(id)).filter((o) => o && o.hp > 0 && o.team === b.team && o.kind === b.kind)];
  }
  // double-click a building of ours: every one of its kind on screen (Ctrl: across the valley), the one clicked first (T49)
  selectKindOf(b, all) {
    const r = this.r;
    const same = this.game.buildings.filter((o) => o.team === PLAYER && o.kind === b.kind && o.hp > 0 && o.built >= 1 && (all || r.onScreen(o.x, o.y)));
    const ids = [b.id, ...same.filter((o) => o.id !== b.id).map((o) => o.id)].slice(0, TRAIN.set);
    this.sel = { type: 'building', ids: ids.length > 1 ? ids : [], id: b.id };
  }
  setUnits(units) {
    if (!units.length) return this.clearSel();
    this.sel = { type: 'units', ids: units.map((u) => u.id), id: null };
  }
  pruneSel() {
    const g = this.game;
    if (this.sel.type === 'units') { const alive = this.sel.ids.filter((id) => { const u = g.byId.get(id); return u && u.hp > 0; }); if (alive.length !== this.sel.ids.length) this.sel.ids = alive; if (!alive.length) this.clearSel(); }
    else if (this.sel.type === 'building' || this.sel.type === 'village') {
      if (this.sel.ids?.length) { this.sel.ids = this.sel.ids.filter((id) => { const o = g.byId.get(id); return o && o.hp > 0 && o.team === PLAYER; }); if (this.sel.ids.length < 2) this.sel.ids = []; }   // (a set of buildings, T49)
      const e = g.byId.get(this.sel.id);
      if ((!e || e.hp <= 0 && e.type !== 'village') && this.sel.ids?.length) { this.sel.id = this.sel.ids[0]; return; }   // the first one fell: show the next
      if (!e || e.hp <= 0 && e.type !== 'village') this.clearSel();
    }
    else if (this.sel.type === 'node') { const n = g.resources[this.sel.id]; if (!n || n.amount <= 0) this.clearSel(); }
  }

  // ------------------------------------------------------------ DOM events
  bind() {
    const cv = $('game');
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    cv.addEventListener('mousedown', (e) => this.onDown(e));
    window.addEventListener('mousemove', (e) => this.onMove(e));
    window.addEventListener('mouseup', (e) => this.onUp(e));
    cv.addEventListener('mouseleave', () => { this.mouse.in = false; });
    cv.addEventListener('mouseenter', () => { this.mouse.in = true; });
    cv.addEventListener('wheel', (e) => this.onWheel(e), { passive: false });
    window.addEventListener('keydown', (e) => this.onKey(e));
    window.addEventListener('keyup', (e) => this.keys.delete(normKey(e.key)));
    window.addEventListener('blur', () => this.keys.clear());
    window.addEventListener('resize', () => { this.r.resize(); this.r.clampCam(); });

    const mm = $('minimap');
    mm.addEventListener('contextmenu', (e) => e.preventDefault());
    const mmPos = (e) => { const b = mm.getBoundingClientRect(); return [((e.clientX - b.left) / b.width) * this.game.W, ((e.clientY - b.top) / b.height) * this.game.H]; };
    mm.addEventListener('mousedown', (e) => {
      const [x, y] = mmPos(e);
      if (e.button === 2) { if (this.flareArm) { this.setFlare(false); return; } this.command(null, null, x, y, e.shiftKey, e.ctrlKey); return; }
      if (e.button === 0 && (e.altKey || this.flareArm)) { this.setFlare(false); this.signalAt(x, y); return; }   // signal your allies (T54)
      this.r.centerOn(x, y); this.mmDrag = true;
    });
    window.addEventListener('mousemove', (e) => { if (this.mmDrag) { const [x, y] = mmPos(e); this.r.centerOn(Math.max(0, Math.min(this.game.W, x)), Math.max(0, Math.min(this.game.H, y))); } });
    window.addEventListener('mouseup', () => { this.mmDrag = false; });

    $('btnMenu').onclick = () => this.openMenu();
    $('btnMap').onclick = () => this.toggleCampaign();
    $('btnHome').onclick = () => this.focusHall();
    $('btnIdle').onclick = () => this.selectIdleSerf();
    $('btnArmy').onclick = (e) => (e.shiftKey ? this.selectIdleArmy() : this.selectArmy());
    if ($('btnBell')) $('btnBell').onclick = () => this.ringBell();
    if ($('btnProd')) $('btnProd').onclick = (e) => (e.shiftKey ? this.selectIdleProd() : this.toggleProd());   // (T40, T50)
    $('prodPanel').addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b) this.onCmd({ ...b.dataset }); });
    if ($('btnLedger')) $('btnLedger').onclick = () => this.toggleLedger();   // (T51)
    if ($('btnLog')) $('btnLog').onclick = () => this.toggleLog();   // (T88)
    { // (as the ledger: a row pressed is remembered at the press, so a redraw under the pointer never eats the click)
      const lp = $('logPanel'); let down = null;
      lp.addEventListener('pointerdown', (e) => { const b = e.target.closest('[data-act]'); down = b ? { d: { ...b.dataset }, t: performance.now() } : null; });
      lp.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'), d = b ? { ...b.dataset } : down && performance.now() - down.t < 800 ? down.d : null; down = null; if (d) this.onLog(d); });
    }
    { // a row pressed is remembered at the press: if the panel is redrawn before the button comes up, the click still reaches it (T-107)
      const lp = $('ledgerPanel'); let down = null;
      lp.addEventListener('pointerdown', (e) => { const b = e.target.closest('[data-act]'); down = b ? { d: { ...b.dataset }, t: performance.now() } : null; });
      lp.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'), d = b ? { ...b.dataset } : down && performance.now() - down.t < 800 ? down.d : null; down = null; if (d) { this.onCmd(d); this.sigLedger = ''; } });
    }
    $('groupBar').addEventListener('click', (e) => { const b = e.target.closest('[data-grp]'); if (b) this.recallGroup(b.dataset.grp, false); });
    $('groupBar').addEventListener('dblclick', (e) => { const b = e.target.closest('[data-grp]'); if (b) this.recallGroup(b.dataset.grp, true); });
    $('btnSpeed').onclick = () => { this.speed = this.speed === 1 ? 2 : this.speed === 2 ? 4 : 1; $('btnSpeed').textContent = this.speed + 'x'; };
    $('eNew').onclick = () => this.newValley();
    $('eRematch').onclick = () => this.rematch();
    $('eStay').onclick = () => $('end').classList.add('hidden');

    const cmd = $('cmdPanel');
    cmd.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b) this.onCmd({ ...b.dataset, shift: e.shiftKey }); });   // (Shift on a unit button trains five: T47)
    $('selPanel').addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b) this.onCmd({ ...b.dataset, shift: e.shiftKey }); });
    $('houses').addEventListener('click', (e) => { const b = e.target.closest('[data-house]'); if (b) this.toggleDiplo(+b.dataset.house); });
    $('council').addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b) this.onCmd({ ...b.dataset }); });
    $('btnCouncil').onclick = () => this.toggleCouncil();
    $('diplo').addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b) this.onCmd({ ...b.dataset }); });

    // tooltips
    document.addEventListener('mouseover', (e) => {
      const el = e.target.closest('[data-tip]'); const tip = $('tip');
      if (!el) { tip.classList.add('hidden'); return; }
      tip.innerHTML = packWords(decodeURIComponent(el.dataset.tip), PLAYER); tip.classList.remove('hidden'); this.placeTip(e);
    });
    document.addEventListener('mousemove', (e) => { if (!$('tip').classList.contains('hidden')) this.placeTip(e); });

    // campaign map
    const cc = $('campaignCanvas');
    const cpos = (e) => { const b = cc.getBoundingClientRect(); return [((e.clientX - b.left) / b.width) * this.game.W, ((e.clientY - b.top) / b.height) * this.game.H]; };
    cc.addEventListener('click', (e) => { const [x, y] = cpos(e); this.r.centerOn(x, y); this.closeCampaign(); });
    cc.addEventListener('mousemove', (e) => {
      const [x, y] = cpos(e), g = this.game, tip = $('cTip');
      const v = g.villages.find((v) => x >= v.tx - 1 && x < v.tx + v.size + 1 && y >= v.ty - 1 && y < v.ty + v.size + 1 && g.wasSeen(PLAYER, v.x, v.y));
      if (!v) { tip.classList.add('hidden'); return; }
      const b = cc.getBoundingClientRect(), pb = cc.parentElement.getBoundingClientRect();
      const o = g.villageMemo(PLAYER, v) || v;   // out of sight: as last seen (T46)
      tip.innerHTML = `<b>${esc(v.name)}</b> · ${VILLAGE_KINDS[v.kind].label}<br>${o.owner >= 0 ? esc(HOUSES[o.owner].name) : 'Independent'} · loyalty ${o.loyalty | 0} · protection ${o.protection | 0}${o !== v ? ' · last seen' : ''}`;
      tip.style.left = Math.min(e.clientX - pb.left + 14, pb.width - 260) + 'px'; tip.style.top = e.clientY - pb.top + 14 + 'px'; tip.classList.remove('hidden');
    });
  }
  placeTip(e) { const tip = $('tip'); const w = tip.offsetWidth, h = tip.offsetHeight; tip.style.left = Math.min(window.innerWidth - w - 8, e.clientX + 14) + 'px'; tip.style.top = Math.max(8, Math.min(window.innerHeight - h - 8, e.clientY - h - 12)) + 'px'; }

  canvasPos(e) { const b = $('game').getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; }
  worldPos(e) { const [sx, sy] = this.canvasPos(e); return this.r.toWorld(sx, sy); }

  onDown(e) {
    if (this.menuOpen || this.campaignOpen) return;
    const [sx, sy] = this.canvasPos(e), [wx, wy] = this.r.toWorld(sx, sy);
    if (e.button === 2) {
      if (this.placing) { this.placing = null; $('game').classList.remove('placing'); return; }
      if (this.amove) { this.setAmove(false); return; }
      if (this.patrolArm) { this.setPatrol(false); return; }
      if (this.flareArm) { this.setFlare(false); return; }
      this.command(sx, sy, wx, wy, e.shiftKey, e.ctrlKey); return;
    }
    if (e.button !== 0) return;
    if (this.placing) { this.tryPlace(e.shiftKey); return; }
    if (e.altKey || this.flareArm) { this.setFlare(false); this.signalAt(wx, wy); return; }   // signal your allies (T54)
    if (this.amove) { if (!e.shiftKey) this.setAmove(false); this.command(sx, sy, wx, wy, e.shiftKey, true); return; }   // Shift keeps attack-move on to queue more legs
    if (this.patrolArm) { if (!e.shiftKey) this.setPatrol(false); this.patrolTo(wx, wy, e.shiftKey); return; }   // Shift keeps patrol on to add more posts (T39)
    this.drag = { sx, sy, shift: e.shiftKey };
  }
  onMove(e) {
    const [sx, sy] = this.canvasPos(e);
    this.mouse.x = sx; this.mouse.y = sy;
    const [wx, wy] = this.r.toWorld(sx, sy);
    if (this.placing) {
      const s = BUILDINGS[this.placing].size; this.hoverTX = Math.round(wx - s / 2); this.hoverTY = Math.round(wy - s / 2);
      if (this.placing === 'mine') { const n = this.game.nodeAt(wx, wy); const sp = n && MINEABLE.includes(n.kind) ? this.game.mineSpot(PLAYER, n) : null; if (sp) { this.hoverTX = sp[0]; this.hoverTY = sp[1]; } }
    }
    // a deposit names itself under the cursor: stone, iron and coal look alike at play zoom, and a mine raised on the wrong one costs minutes (playtest 2026-10-14)
    { const h = this.drag || e.target !== this.r.canvas ? null : this.r.pick(sx, sy), n = h && h.type === 'node' && MINEABLE.includes(h.o.kind) ? h.o : null, tip = $('tip');
      const sh = h && h.type === 'shrine' ? h.o : null;   // a sacred site names itself too (T82)
      const rl = h && h.type === 'relic' ? h.o : null;   // and a relic lying free (T96)
      const ol = h && h.type === 'outlaw' ? h.o : null;   // and an outlaw camp (T84)
      const rd = h && h.type === 'raiders' ? (this.game.outlaws || []).find((o) => o.raid === h.o) : null;   // and its raiders on the road (T84 slice 2)
      if (sh || rl || ol || rd) { tip.innerHTML = sh ? shrineTip(this.game, sh) : ol ? outlawTip(this.game, ol) : rd ? raiderTip(this.game, rd) : relicTip(this.game, rl); tip.classList.remove('hidden'); this.placeTip(e); this.nodeTip = true; }
      else if (n) { tip.innerHTML = `<b>${n.kind === 'gold' ? 'Gold' : GOOD_LABEL[n.kind]} deposit</b><br>${Math.round(n.amount)} left · ${n.covered ? 'being mined' : n.kind === 'gold' ? 'serfs can pan it, or raise a Mine on it' : 'raise a Mine on it'}`; tip.classList.remove('hidden'); this.placeTip(e); this.nodeTip = true; }
      else if (this.nodeTip) { this.nodeTip = false; tip.classList.add('hidden'); } }
    if (this.drag) {
      if (Math.hypot(sx - this.drag.sx, sy - this.drag.sy) > 6) this.dragBox = { x0: Math.min(sx, this.drag.sx), y0: Math.min(sy, this.drag.sy), x1: Math.max(sx, this.drag.sx), y1: Math.max(sy, this.drag.sy) };
    }
  }
  onUp(e) {
    if (e.button !== 0 || !this.drag) return;
    const d = this.drag; this.drag = null;
    const box = this.dragBox; this.dragBox = null;
    if (this.menuOpen || this.campaignOpen) return;
    const g = this.game, r = this.r;
    if (box) {
      const inBox = (o, lift) => { const [px, py] = r.toScreen(o.x, o.y); return px >= box.x0 && px <= box.x1 && py - lift >= box.y0 && py - lift <= box.y1; };
      const mine = g.units.filter((u) => u.team === PLAYER && u.hp > 0 && !u.inside && inBox(u, 14 * r.cam.zoom));
      if (mine.length) {
        if (d.shift && this.sel.type === 'units') { const set = new Map(this.selUnits().map((u) => [u.id, u])); mine.forEach((u) => set.set(u.id, u)); this.setUnits([...set.values()]); }
        else this.setUnits(mine);
      } else {
        const b = g.buildings.find((b) => b.team === PLAYER && b.hp > 0 && inBox(b, 0));
        if (b) this.sel = { type: 'building', ids: [], id: b.id };
      }
      return;
    }
    this.clickAt(d.sx, d.sy, d.shift, e.ctrlKey || e.metaKey);
  }
  clickAt(sx, sy, shift, ctrl = false) {
    const g = this.game, r = this.r, h = r.pick(sx, sy, ['unit']) || r.pick(sx, sy);   // a person under the cursor wins over the building or village behind them
    if (h && h.type === 'unit') {
      const u = h.o, now = performance.now();
      if (u.team === PLAYER) {
        if (this.lastClick.id === u.id && now - this.lastClick.t < 350) {   // double-click: that kind on screen; with Ctrl, across the whole valley (T31)
          this.setUnits(g.units.filter((o) => o.team === PLAYER && o.kind === u.kind && o.hp > 0 && !o.inside && (ctrl || r.onScreen(o.x, o.y))));
        } else if (shift && this.sel.type === 'units') {
          const set = this.selUnits(); const i = set.findIndex((o) => o.id === u.id); if (i >= 0) set.splice(i, 1); else set.push(u); this.setUnits(set);
        } else this.setUnits([u]);
        this.lastClick = { t: now, id: u.id };
      } else this.sel = { type: 'units', ids: [u.id], id: null };
      return;
    }
    if (h && h.type === 'building' && h.o.kind === 'market' && this.sel.type === 'units') {
      const sel = this.selUnits(), camels = sel.filter((u) => u.kind === 'camel');
      if (camels.length && camels.length === sel.length) {   // camels selected: clicking a market adds it to their loop
        if (!this.host.send({ type: 'route', ids: camels.map((u) => u.id), targetId: h.o.id })) this.toast(g.diploNote || 'Cannot add that market.', 'warn');
        return;
      }
    }
    if (h && h.type === 'building') {
      const b = h.o, now = performance.now();
      if (b.team === PLAYER && b.built >= 1 && this.lastClick.id === b.id && now - this.lastClick.t < 350) this.selectKindOf(b, ctrl);   // double-click (T49)
      else if (shift && b.team === PLAYER && this.sel.type === 'building' && this.selEntity()?.team === PLAYER && this.selEntity()?.kind === b.kind && b.id !== this.sel.id) {   // Shift: add or drop one of the same kind
        const ids = this.selBuildings().map((o) => o.id), i = ids.indexOf(b.id); if (i >= 0) ids.splice(i, 1); else ids.push(b.id);
        this.sel = { type: 'building', ids: ids.length > 1 ? ids.slice(0, TRAIN.set) : [], id: ids[0] };
      } else this.sel = { type: 'building', ids: [], id: b.id };
      this.lastClick = { t: now, id: b.id };
      return;
    }
    if (h && h.type === 'village') { this.sel = { type: 'village', ids: [], id: h.o.id }; return; }
    if (h && h.type === 'node') { this.sel = { type: 'node', ids: [], id: h.o.id }; return; }
    if (!shift) this.clearSel();
  }
  // Attack-move is armed by F or the button; the next left-click (or Ctrl+right-click at any time) fights its way to the spot
  setAmove(on) { this.amove = !!on; if (on) this.patrolArm = this.flareArm = false; $('game').classList.toggle('placing', this.amove || this.patrolArm || this.flareArm || !!this.placing); }
  // signal your allies (T54): the key arms it and the next click (field or minimap) marks the spot; Alt-click marks it at once
  setFlare(on) { this.flareArm = !!on; if (on) { this.amove = this.patrolArm = false; this.toast(`Click the field or the minimap to signal your allies (and a coalition you lead) there (${keyName(this.kmap.flare)} again or right-click to cancel).`, 'info'); } $('game').classList.toggle('placing', this.amove || this.patrolArm || this.flareArm || !!this.placing); }
  signalAt(x, y) {
    const r = this.host.send({ type: 'flare', x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 });
    if (!r && this.game.diploNote) this.toast(this.game.diploNote, 'warn');
  }
  // Patrol (T39) is armed by its key or button; the next left-click sets the far post (Shift-clicks add more posts to the round)
  setPatrol(on) { this.patrolArm = !!on; if (on) this.amove = this.flareArm = false; $('game').classList.toggle('placing', this.amove || this.patrolArm || this.flareArm || !!this.placing); }
  patrolTo(wx, wy, shift) {
    const units = this.selUnits().filter((u) => u.team === PLAYER && this.game.fighter(u));
    if (!units.length) return;
    this.host.send({ type: 'patrol', ids: units.map((u) => u.id), x: wx, y: wy, queue: shift });
    this.pings.push({ x: wx, y: wy, age: 0, color: '#f0c45c' });
  }
  command(sx, sy, wx, wy, shift = false, fight = false) {
    const g = this.game, units = this.selUnits().filter((u) => u.team === PLAYER);
    const h = sx == null ? null : this.r.pick(sx, sy), ho = h ? h.o : null;   // the minimap gives world coordinates only
    const eu = h && h.type === 'unit' ? ho : null, v = h && h.type === 'village' ? ho : null, b = h && h.type === 'building' ? ho : null, n = h && h.type === 'node' ? ho : null;
    if (ho) { wx = ho.x + (ho.type === 'node' ? 0.5 : 0); wy = ho.y + (ho.type === 'node' ? 0.5 : 0); } // act on the thing itself, not the ground behind its sprite
    let color = '#8fe08f';
    if ((eu && eu.team !== PLAYER) || (v && v.owner !== PLAYER) || (b && b.team !== PLAYER) || (h?.type === 'outlaw' && ho.men > 0) || h?.type === 'raiders') color = '#e0685a';   // (T84: men sent to an outlaw camp or its raiders go to fight them)
    else if (n) color = '#e2c15e';
    if (units.length && fight && !(eu && eu.team !== PLAYER) && !(v && v.owner !== PLAYER) && !(b && b.team !== PLAYER)) {
      this.host.send({ type: 'amove', ids: units.map((u) => u.id), x: wx, y: wy, queue: shift });
      this.pings.push({ x: wx, y: wy, age: 0, color: '#e0685a' });
      return;
    }
    if (units.length) {
      this.host.send({ type: 'context', ids: units.map((u) => u.id), x: wx, y: wy, queue: shift, want: this.want });
      this.pings.push({ x: wx, y: wy, age: 0, color });
      return;
    }
    const sb = this.selEntity();
    if (sb && sb.type === 'building' && sb.team === PLAYER && sb.kind === 'keep' && v && v.owner === PLAYER) {
      if (this.host.send({ type: 'levy', buildingId: sb.id, villageId: v.id })) this.pings.push({ x: v.x, y: v.y, age: 0, color: '#8fe08f' });
      return;
    }
    if (sb && sb.type === 'building' && sb.team === PLAYER && Object.values(UNITS).some((s) => s.from.includes(sb.kind))) {
      const set = this.selBuildings();
      this.host.send(set.length > 1 ? { type: 'rally', buildingIds: set.map((o) => o.id), x: wx, y: wy, nodeId: n ? n.id : null } : { type: 'rally', buildingId: sb.id, x: wx, y: wy, nodeId: n ? n.id : null });
      this.pings.push({ x: wx, y: wy, age: 0, color: '#7ac1ff' });
      this.toast(n ? 'Rally point set on the resource: new serfs will gather.' : set.length > 1 ? `Rally point set for all ${set.length}.` : 'Rally point set.', 'info');
    }
  }
  tryPlace(keep) {
    const serfs = this.selUnits().filter((u) => BUILDERS[u.kind]).map((u) => u.id);
    const nd = this.placing === 'mine' ? this.game.depositsUnder(this.hoverTX, this.hoverTY, BUILDINGS.mine.size)[0] : null;
    const res = this.host.send({ type: 'place', kind: this.placing, tx: this.hoverTX, ty: this.hoverTY, ids: serfs, nodeId: nd ? nd.id : null });
    if (res) { if (!keep) { this.placing = null; $('game').classList.remove('placing'); } }
  }
  onWheel(e) {
    if (this.menuOpen || this.campaignOpen) return;
    e.preventDefault();
    const [sx, sy] = this.canvasPos(e);
    this.r.zoomAt(e.deltaY < 0 ? 1.1 : 1 / 1.1, sx, sy);
  }

  onKey(e) {
    const k = e.key.toLowerCase();
    const tg = e.target;
    if (tg && (tg.tagName === 'TEXTAREA' || (tg.tagName === 'INPUT' && tg.type !== 'checkbox'))) { if (k === 'enter' || k === 'escape') tg.blur?.(); if (k !== 'escape') return; }
    if (this.rebinding) { e.preventDefault(); return this.takeRebind(k); }   // (Options > Keys: the next key pressed is the new one; Esc cancels)
    if (k === 'escape') { if (this.amove) return this.setAmove(false); if (this.patrolArm) return this.setPatrol(false); if (this.flareArm) return this.setFlare(false); return this.onEsc(); }
    if (k === 'f5') { e.preventDefault(); return void this.saveGame(); }   // (T89: F5 and F9 use the slot saved to or loaded from last)
    if (k === 'f9') { e.preventDefault(); return void this.loadGame(); }
    if (this.menuOpen) { if (k === 'enter' && this.started) this.closeMenu(); return; }
    // Grid keys: a key whose place on the command card holds a button presses it, ahead of the key map (with nothing there, the map still has it)
    if (this.gridKeys && !this.campaignOpen && !(e.ctrlKey || e.metaKey || e.altKey)) { const b = this.gridBtn(gridSlotOf(k, e.shiftKey)); if (b) { e.preventDefault(); if (!e.repeat) b.click(); return; } }
    // every other command goes through the key map (T03: rebindable in Options); Tab and Home stay as fixed extras
    const mod = e.ctrlKey || e.metaKey, act = k === 'tab' ? 'campaign' : k === 'home' ? 'alert' : mod ? null : actionOf(this.kmap, k);
    if (act === 'council') { this.toggleCouncil(); return; }
    if (act === 'standings') { this.showStand = !this.showStand; $('standings').classList.toggle('hidden', !this.showStand); return; }
    if (act === 'campaign') { e.preventDefault(); return this.toggleCampaign(); }
    if (this.campaignOpen) return;
    this.keys.add(normKey(k));
    if (e.repeat) return;
    const fighters = () => this.selUnits().some((u) => u.team === PLAYER && this.game.fighter(u));
    if (/^[1-9]$/.test(k)) {
      if (mod) { e.preventDefault(); this.setGroup(k); }
      else this.recallGroup(k, this.lastGroup === k);
      return;
    }
    switch (act) {
      case 'econ': this.showEcon = !this.showEcon; break;
      case 'hall': this.focusHall(); break;
      case 'king': this.selectKing(); break;
      case 'pause': this.setPaused(!this.paused); break;
      case 'alert': e.preventDefault(); this.jumpToAlert(); break;
      case 'idleSerf': this.selectIdleSerf(); break;
      case 'army': this.selectArmy(); break;
      case 'idleArmy': this.selectIdleArmy(); break;
      case 'idleProd': this.selectIdleProd(); break;
      case 'production': this.toggleProd(); break;
      case 'ledger': this.toggleLedger(); break;
      case 'msglog': this.toggleLog(); break;
      case 'bell': this.ringBell(); break;
      case 'flare': this.setFlare(!this.flareArm); break;
      case 'warcry': this.warCry(); break;
      case 'charge': if (fighters()) this.onCmd({ act: 'charge' }); break;
      case 'retreat': if (this.selUnits().some((u) => u.team === PLAYER && (this.game.fighter(u) || u.kind === 'king'))) this.onCmd({ act: 'retreat' }); break;
      case 'amove': if (fighters()) this.setAmove(!this.amove); break;
      case 'patrol': if (fighters()) this.setPatrol(!this.patrolArm); break;
      case 'explore': if (this.selUnits().some((u) => u.team === PLAYER && u.kind === 'scout')) this.onCmd({ act: 'explore' }); break;
      case 'stop': if (this.selUnits().some((u) => u.team === PLAYER)) this.onCmd({ act: 'stop' }); break;
      case 'faster': this.speed = Math.min(4, this.speed * 2); $('btnSpeed').textContent = this.speed + 'x'; break;
      case 'slower': this.speed = Math.max(1, this.speed / 2); $('btnSpeed').textContent = this.speed + 'x'; break;
      default: break;   // (the pan keys are read each frame from this.keys)
    }
  }
  // the key map changed: redraw the Options list and every label that names a key
  applyKeys() {
    const kn = (id) => keyName(this.kmap[id]);
    this.renderKeys(); this.sigCmd = ''; this.sigSel = '';
    if ($('btnHome')) $('btnHome').title = `Jump to your home village (${kn('hall')})`;
    if ($('btnIdle')) $('btnIdle').title = `Select next idle serf or scout (${kn('idleSerf')})`;
    if ($('btnArmy')) $('btnArmy').title = `Select all soldiers (${kn('army')}); Shift-click or ${kn('idleArmy')}: only the idle ones`;
    if ($('btnCouncil')) $('btnCouncil').title = `The Council of Houses: stats, treaties, letters (${kn('council')})`;
    if ($('btnMap')) $('btnMap').title = `Campaign map (${kn('campaign')} / Tab)`;
    if ($('btnSpeed')) $('btnSpeed').title = `Game speed (${kn('slower')} slower, ${kn('faster')} faster)`;
    if ($('btnProd')) $('btnProd').title = `Production overview (${kn('production')}): every queue, the research and idle training buildings; Shift-click or ${kn('idleProd')}: the next idle one`;
    if ($('btnLedger')) $('btnLedger').title = `Economy ledger (${kn('ledger')}): who works at what, each mine's crew, how every good moves a minute, what each market and warehouse holds`;
    if ($('btnLog')) $('btnLog').title = this.logTitle();
    if ($('btnBell')) $('btnBell').title = `Town bell (${kn('bell')}): your serfs run into the nearest keep, tower, barracks or village; ring again to send them back to work`;
    this.sigCmd = ''; if ($('kGrid')) $('kGrid').checked = this.gridKeys;
    if ($('mKeysHint')) $('mKeysHint').textContent = `Right-click to move, gather, sack, infiltrate. Drag to select. ${this.gridKeys ? 'The arrows pan (Grid keys are on: the command card answers to Q W E R / A S D F / Z X C V).' : `${['panUp', 'panLeft', 'panDown', 'panRight'].map(kn).join('')} or the arrows pan.`} ${kn('campaign')} opens the campaign map. ${kn('alert')} jumps to where you are under attack. Esc returns here.`;
  }
  renderKeys() {
    const g = $('keyGrid'); if (!g || g.classList.contains('hidden')) return;
    let html = '', grp = '';
    for (const a of KEY_ACTIONS) {
      if (a.group !== grp) { grp = a.group; html += `<div class="kgrp">${esc(grp)}</div>`; }
      const on = this.rebinding === a.id;
      html += `<div class="krow"><span>${esc(a.label)}</span><button class="small${on ? ' on' : ''}${this.kmap[a.id] !== a.def ? ' moved' : ''}" data-key="${a.id}">${on ? 'Press a key…' : esc(keyName(this.kmap[a.id]))}</button></div>`;
    }
    g.innerHTML = html + `<div class="tiny">Click a command, then press its new key (Esc cancels). A key already in use swaps over. Fixed: Esc, F5/F9, Tab, 1-9, the arrows, Home.</div>`;
  }
  takeRebind(k) {
    const id = this.rebinding; this.rebinding = null;
    if (k === 'escape') return this.renderKeys();
    const label = (x) => KEY_ACTIONS.find((a) => a.id === x)?.label;
    const r = rebind(this.kmap, id, k);
    if (!r.ok) { this.toast(r.why, 'warn'); return this.renderKeys(); }
    if (!saveKeys(this.keyStore, this.kmap)) this.toast('Could not remember the keys in this browser; they last until you close the tab.', 'warn');
    this.applyKeys();
    this.toast(`${label(id)}: ${keyName(this.kmap[id])}${r.swapped ? ` (${label(r.swapped)} moves to ${keyName(this.kmap[r.swapped])})` : ''}.`, 'info');
  }
  onEsc() {
    if (this.savesOpen) return this.toggleSaves(false);
    if (this.prodOpen) return this.toggleProd(false);
    if (this.ledgerOpen) return this.toggleLedger(false);
    if (this.logOpen) return this.toggleLog(false);
    if (this.councilOpen) { this.councilOpen = false; $('council').classList.add('hidden'); return; }
    if (this.placing) { this.placing = null; $('game').classList.remove('placing'); return; }
    if (this.campaignOpen) return this.closeCampaign();
    if (this.menuOpen) { if (this.started) this.closeMenu(); return; }
    if (this.sel.type !== 'none' && false) return this.clearSel();
    this.openMenu();
  }
  setPaused(p) { this.paused = p; $('pausedBanner').classList.toggle('hidden', !p); }

  focusHall() { const s = this.game.seatOf(PLAYER); if (!s) return; this.r.centerOn(s.x, s.y); this.sel = { type: s.type === 'village' ? 'village' : 'building', ids: [], id: s.id }; }
  selectKing() {
    const k = this.game.kingOf(PLAYER);
    if (!k) { const p = this.game.players[PLAYER]; return this.toast(p.heirAt != null ? `Your heir takes the crown in ${Math.max(0, Math.ceil(p.heirAt - this.game.time))}s.` : 'You have no king.', 'warn'); }
    const b = k.inside != null ? this.game.byId.get(k.inside) : null;
    if (b) { this.r.centerOn(b.x, b.y); this.sel = { type: b.type, ids: [], id: b.id }; return; }
    this.setUnits([k]); this.r.centerOn(k.x, k.y);
  }
  // Space or Home: to where we were last hit (the red rings on the minimap), newest first, then the next one on a second press
  jumpToAlert() {
    const al = (this.game.alerts || []).filter((a) => this.game.time - a.time < 10).sort((a, b) => b.time - a.time);
    if (!al.length) return this.toast('Nothing of yours is under attack.', 'info');
    this.alertI = this.game.time - (this.alertAt ?? -99) < 3 ? ((this.alertI ?? 0) + 1) % al.length : 0; this.alertAt = this.game.time;
    const a = al[this.alertI]; this.r.centerOn(a.x, a.y); this.pings.push({ x: a.x, y: a.y, age: 0, color: '#ff4a3a' });
  }
  selectIdleSerf() {
    // idle serfs, then idle scouts (T45: a scout who has explored all he can reach waits here for new orders)
    const idle = [...idleSerfs(this.game, PLAYER), ...this.game.units.filter((u) => u.team === PLAYER && u.kind === 'scout' && u.hp > 0 && !u.inside && u.task.type === 'idle')];   // (the serfs by the same rule as the count on the button, T52)
    if (!idle.length) return this.toast('No idle serfs or scouts.', 'info');
    this.idleI = ((this.idleI ?? -1) + 1) % idle.length;
    const u = idle[this.idleI]; this.setUnits([u]); this.r.centerOn(u.x, u.y);
  }
  // I (or Shift-click Army): every soldier standing idle, then the camera on the next of them at each press (T31)
  selectIdleArmy() {
    const idle = this.game.idleArmyOf(PLAYER);
    if (!idle.length) return this.toast('No idle soldiers.', 'info');
    this.setUnits(idle);
    this.idleArmyI = ((this.idleArmyI ?? -1) + 1) % idle.length; const u = idle[this.idleArmyI]; this.r.centerOn(u.x, u.y);
  }
  // Y (or Shift-click Prod): the next training building of ours standing idle, selected and centred (T50)
  selectIdleProd() {
    const idle = idleProduction(this.game, PLAYER);
    if (!idle.length) return this.toast('No training building stands idle.', 'info');
    this.idleProdI = ((this.idleProdI ?? -1) + 1) % idle.length;
    this.showBuilding(idle[this.idleProdI].id);
  }
  showBuilding(id) { const b = this.game.byId.get(id); if (!b || b.hp <= 0) return; this.sel = { type: 'building', ids: [], id: b.id }; this.r.centerOn(b.x, b.y); }
  // U (or the Prod button): every queue, Repeat and the research in one panel, idle training buildings first (T40, as in AoE IV)
  toggleProd(open = !this.prodOpen) { if (open && this.ledgerOpen) this.toggleLedger(false); if (open && this.logOpen) this.toggleLog(false); this.prodOpen = open; this.sigProd = ''; $('prodPanel').classList.toggle('hidden', !open); this.renderProd(); }
  prodHtml() {
    const g = this.game, rows = productionRows(g, PLAYER), res = researchRow(g, PLAYER), idle = rows.filter((r) => r.idle).length;
    const bar = (p) => `<span class="pbar"><span style="width:${Math.round(p * 100)}%"></span></span>`;
    let html = `<div class="phead"><b>Production</b><span>${idle ? `<b class="pidle">${idle} idle</b> · ${keyName(this.kmap.idleProd)} goes to the next` : 'nothing idle'}</span><button class="dx" data-act="prodclose" title="Close (Esc)">×</button></div>`;
    const acad = g.hasBuilding(PLAYER, 'academy');
    html += `<div class="prow" ${acad ? `data-act="prodres"` : ''} data-tip="${encodeURIComponent('<b>Research</b><br>What your academies study; learning comes from academies, scholars and abbeys. Click to show an academy.')}"><span class="pname">${uiImg('tech', res?.key || '', '✎')} Research</span>${res ? `<span class="pq">${esc(res.label)} ${bar(res.p)} ${Math.round(res.p * 100)}%${res.left != null ? ` · ~${res.left}s` : ' · <b class="pidle">no learning</b>'}</span>` : `<span class="pq">${acad ? '<b class="pidle">nothing under way</b>: choose at an academy' : 'no academy yet'}</span>`}</div>`;
    if (!rows.length) html += '<div class="hint">No training buildings yet. Raise a barracks, archery range or stable; the keep trains serfs and scouts.</div>';
    for (const r of rows) {
      const q = r.queue.map((x, i) => `<span class="pslot" title="${esc(x.label)}">${x.gear ? uiImg('gear', x.kind, '⚒') : icon(x.kind, GLYPH[x.kind] || x.label[0])}${i === 0 ? bar(x.p) : ''}</span>`).join('');
      const state = r.idle ? '<b class="pidle">idle</b>' : r.waiting ? `<b class="pwait">🔁 waiting: ${esc(r.waiting)}</b>` : r.repeat ? `🔁 ${esc(UNITS[r.repeat].label)}` : '';
      html += `<div class="prow${r.idle ? ' idle' : ''}${this.sel.type === 'building' && this.sel.id === r.id ? ' on' : ''}" data-act="prodgo" data-id="${r.id}" data-tip="${encodeURIComponent(`<b>${esc(r.label)}</b><br>${r.queue.length ? r.queue.map((x) => esc(x.label)).join(', ') : 'Nothing in hand.'}${r.repeat ? `<br>Repeating ${esc(UNITS[r.repeat].label)}` : ''}<br>Click to select it and go there.`)}"><span class="pname">${esc(r.label)}</span><span class="pq">${q}${state ? ` ${state}` : ''}</span></div>`;
    }
    return html;
  }
  // the red count of idle serfs on the Idle button, and the chime when one runs out of work (T52, as AoE II and IV's idle-villager button)
  renderIdle() {
    const g = this.game, idle = idleSerfs(g, PLAYER), n = idle.length, badge = $('serfIdle');
    if (badge) {
      const t = n ? String(n) : ''; if (badge.textContent !== t) { badge.textContent = t; badge.classList.toggle('hidden', !n); }
      const tip = `Select next idle serf or scout (${keyName(this.kmap.idleSerf)})${n ? `: ${n} idle ${n === 1 ? 'serf' : 'serfs'}` : ''}`; if ($('btnIdle').title !== tip) $('btnIdle').title = tip;
    }
    const ids = idle.map((u) => u.id), sel = this.sel.type === 'units' ? this.sel.ids : [];
    const r = idleChime(this.idleSeen, ids, { selected: sel, time: g.time, last: this.idleChimeT, every: IDLE_ALERT.chimeEvery });
    if (r.chime) { this.idleChimeT = g.time; if (this.idleSound) play('idle'); }
    this.idleSeen = new Set(ids);
  }
  // tips on first sight (T58): once a second of game time ask tips.js for a tip not yet seen whose rule holds; show it as a card,
  // mark it seen at once (a reload never repeats it), and take it down after TIP_SHOW seconds or on Got it
  renderTip() {
    const g = this.game; if (!this.tipsOn || !this.started || this.menuOpen || g.time - this.tipLook < 1) return;
    this.tipLook = g.time;
    const t = dueTip(g, this.tipSeen, this.tipMem, this.tipAt); if (!t) return;
    this.tipSeen.add(t.id); saveSeen(this.keyStore, this.tipSeen); this.tipAt = g.time;
    this.showTip(t);
  }
  showTip(t) {
    const el = $('ftip'); if (!el) return;
    el.innerHTML = `<div class="ttitle">${uiImg('marks', 'tip', '', 'tico')}${esc(t.title)}</div><div class="ttext">${String(t.text).split(/(\{key:\w+\})/).map((x) => (/^\{key:\w+\}$/.test(x) ? `<kbd>${esc(fillKeys(x, this.kmap))}</kbd>` : esc(x))).join('')}</div>`
      + `<div class="tbtns"><button data-act="tipok">Got it</button><button data-act="tipoff" title="Turn tips off (back on in Options)">No more tips</button></div>`;
    el.dataset.id = t.id; el.classList.remove('hidden'); this.tipShown = t.id;
    clearTimeout(this.tipTimer); this.tipTimer = setTimeout(() => this.hideTip(), TIP_SHOW * 1000);
  }
  // battle reports (T63): once a second of game time, the newest battle the player's people were in that the rules have filed since the
  // last look (battle.js newBattle) shows as a card at the bottom right of the field, with Show me and Close, for BATTLE_SHOW seconds
  renderBattle() {
    const g = this.game; if (!this.started || this.menuOpen || g.time - this.batLook < 1) return;
    this.batLook = g.time;
    const r = newBattle(g, this.batSeen ?? 0); if (!r) return;
    this.batSeen = r.id; this.showBattle(r);
  }
  showBattle(r) {
    const el = $('bcard'); if (!el) return;
    const w = battleWords(this.game, r);
    el.innerHTML = `<div class="btitle">${uiImg('marks', 'battle', '⚔', 'tico')}<b>${esc(w.title)}</b><small>${esc(w.when)}</small></div>`
      + w.lines.map((l) => `<div class="bline ${l.cls}">${esc(l.text)}</div>`).join('') + `<div class="bverdict ${w.verdict.cls}">${esc(w.verdict.text)}</div>`
      + `<div class="tbtns"><button data-act="bgo" data-x="${r.x}" data-y="${r.y}">Show me</button><button data-act="bclose">Close</button><span class="bmore">All battles: Council (${esc(keyName(this.kmap.council))})</span></div>`;
    el.dataset.id = r.id; el.classList.remove('hidden');
    clearTimeout(this.batTimer); this.batTimer = setTimeout(() => this.hideBattle(), BATTLE_SHOW * 1000);
  }
  hideBattle() { clearTimeout(this.batTimer); $('bcard')?.classList.add('hidden'); }
  hideTip() { clearTimeout(this.tipTimer); this.tipShown = null; $('ftip')?.classList.add('hidden'); }
  setTips(on) {
    this.tipsOn = on; if ($('sTips')) $('sTips').checked = on;
    try { localStorage.setItem('auld-world.tipson', on ? 'on' : 'off'); } catch { /* private window */ }
    if (!on) this.hideTip();
  }
  renderProd() {
    const n = idleProduction(this.game, PLAYER).length, badge = $('prodIdle');
    if (badge) { const t = n ? String(n) : ''; if (badge.textContent !== t) { badge.textContent = t; badge.classList.toggle('hidden', !n); } }
    if (!this.prodOpen) return;
    const html = this.prodHtml();
    if (html !== this.sigProd) { this.sigProd = html; const el = $('prodPanel'), top = el.scrollTop; el.innerHTML = html; el.scrollTop = top; }
  }
  // L (or the Ledger button): the economy in one panel (T51, as AoE IV's economic panel): serfs by work, mine crews, goods a minute, stores
  // the message log (T88): every message of the house in one panel, since the toasts fade in seconds; the same corner as the ledger
  toggleLog(open = !this.logOpen) { if (open && this.prodOpen) this.toggleProd(false); if (open && this.ledgerOpen) this.toggleLedger(false); if (open && !this.logOpen) this.msgSeenAt = this.msgRead ?? 0;   // (rows that came while the log was shut stay marked new while it is open)
    this.logOpen = open; this.sigLog = ''; $('logPanel').classList.toggle('hidden', !open); this.renderLog(); }
  logTitle(n = 0) { return `Message log (${keyName(this.kmap.msglog)}): the last ${MSG_KEEP} messages of your house, newest first; click one that names a place to go there${n ? `: ${n} alarm${n === 1 ? '' : 's'} or warning${n === 1 ? '' : 's'} unread` : ''}`; }
  onLog(d) {
    if (d.act === 'logclose') return this.toggleLog(false);
    if (d.act === 'logfil') { this.logFilter = d.f; this.sigLog = ''; return this.renderLog(); }
    if (d.act === 'loggo') { const m = this.msgLog.find((x) => x.id === +d.id); if (m?.at) { this.r.centerOn(m.at.x, m.at.y); this.pings.push({ x: m.at.x, y: m.at.y, age: 0 }); } }
  }
  logHtml() {
    const f = this.logFilter || 'all', rows = msgRows(this.msgLog, f);
    const mark = { war: 'alarm', bad: 'alarm', warn: 'msgwarn', good: 'msggood', news: 'msgnews' };   // (the alarm horn is painted; the other three are asked for, ARTREQUIREMENTS priority 47, a coloured edge until then)
    let html = `<div class="phead"><b>Messages</b><span>${this.msgLog.length ? `the last ${this.msgLog.length} · the game's clock` : ''}</span><button class="dx" data-act="logclose" title="Close (Esc)">×</button></div>`;
    html += `<div class="lfil">${MSG_FILTERS.map((x) => `<button class="${x.id === f ? 'on' : ''}" data-act="logfil" data-f="${x.id}">${x.label}</button>`).join('')}</div>`;
    if (!rows.length) html += `<div class="hint">${this.msgLog.length ? 'None of this kind yet.' : 'Nothing yet. Every message of your house is kept here: wars, alarms, warnings, good news and the news of the valley.'}</div>`;
    for (const m of rows) {
      const src = mark[m.kind] && uiArt('marks', mark[m.kind]), ico = src ? `<img class="ico" src="${src}" alt="">` : '';
      html += `<div class="lrow ${m.kind}${m.id > this.msgSeenAt ? ' new' : ''}${m.at ? ' go' : ''}" ${m.at ? `data-act="loggo" data-id="${m.id}" title="Go there"` : ''}><span class="lt">${msgClock(m.t)}</span><span class="lx">${ico}${esc(m.text)}${m.n > 1 ? ` <b>x${m.n}</b>` : ''}</span>${m.at ? '<span class="lgo">›</span>' : ''}</div>`;
    }
    return html;
  }
  renderLog() {
    const n = this.logOpen ? 0 : unreadMsgs(this.msgLog, this.msgRead), badge = $('logUnread');
    if (badge) { const t = n ? String(Math.min(n, 99)) : ''; if (badge.textContent !== t) { badge.textContent = t; badge.classList.toggle('hidden', !n); const tip = this.logTitle(n); if ($('btnLog').title !== tip) $('btnLog').title = tip; } }
    if (!this.logOpen) return;
    const last = this.msgLog[this.msgLog.length - 1];
    this.msgRead = last?.id || 0;
    const html = this.logHtml();
    if (html !== this.sigLog) { this.sigLog = html; $('logPanel').innerHTML = html; }
  }
  toggleLedger(open = !this.ledgerOpen) { if (open && this.prodOpen) this.toggleProd(false); if (open && this.logOpen) this.toggleLog(false); this.ledgerOpen = open; this.sigLedger = ''; $('ledgerPanel').classList.toggle('hidden', !open); this.renderLedger(); }
  ledgerHtml() {
    const g = this.game, p = g.players[PLAYER], lab = labour(g, PLAYER), rates = netRates(this.econHist, g, PLAYER), coin = coinBySource(g, PLAYER);
    const tip = (t) => `data-tip="${encodeURIComponent(t)}"`, num = (v) => `${v >= 0 ? '+' : '−'}${Math.abs(v) >= 10 ? Math.round(Math.abs(v)) : Math.abs(v).toFixed(1)}`;
    const bar = (n, of) => `<span class="pbar"><span style="width:${of ? Math.round((n / of) * 100) : 0}%"></span></span>`;
    const idle = lab.jobs.idle.length;
    let html = `<div class="phead"><b>Ledger</b><span>${lab.serfs} ${lab.serfs === 1 ? 'serf' : 'serfs'}${idle ? ` · <b class="pidle">${idle} idle</b>` : ''}</span><button class="dx" data-act="ledclose" title="Close (Esc)">×</button></div>`;
    html += '<div class="lsec">Serfs at work</div>';
    if (!lab.serfs) html += '<div class="hint">No serfs. The keep trains them.</div>';
    for (const j of JOBS) {
      const n = lab.jobs[j].length; if (!n && j !== 'idle') continue;
      html += `<div class="prow${j === 'idle' && n ? ' idle' : ''}" ${n ? `data-act="ledjob" data-job="${j}"` : ''} ${tip(`<b>${JOB_LABEL[j]}</b><br>${n ? `Click to select them; again for the next.` : 'None.'}`)}><span class="pname">${JOB_LABEL[j]}</span><span class="pq">${bar(n, lab.serfs)} <b>${n}</b></span></div>`;
    }
    if (lab.farms.length) { const fm = g.seasonMul('farm'), sn = g.seasonOn() ? SEASON[g.seasonKey()].label.toLowerCase() : '';   // (the season sets their yield, T07)
      html += `<div class="prow${fm ? '' : ' idle'}" data-act="ledfarm" ${tip(`<b>Farms</b><br>Farms grow grain by themselves; a mill beside them helps. The season sets the yield: most at the autumn harvest, ${SEASON.climate[g.biome]?.farm ? 'half' : 'none'} in winter.${sn ? ` This ${sn}: ${Math.round(fm * 100)}%.` : ''} Click for the next farm.`)}><span class="pname">${dot('food')} Farms</span><span class="pq">${fm ? `${lab.farms.length} growing grain${fm !== 1 ? ` (${Math.round(fm * 100)}%)` : ''}` : `<b class="pidle">${lab.farms.length} lying still for winter</b>`}</span></div>`; }
    if (g.winterNeed(PLAYER) > 0) { const need = Math.round(g.winterNeed(PLAYER)), short = p.food < need;   // what winter will eat (T07)
      html += `<div class="prow${short ? ' idle' : ''}" ${tip(`<b>Winter's grain</b><br>In winter every soul of your house eats ${g.winterRate(PLAYER).toFixed(1)} grain a second from the stockpile (${g.mouthsOf(PLAYER)} people). A bare stockpile slows your serfs and costs your villages loyalty.`)}><span class="pname">${dot('food')} Winter</span><span class="pq">${short ? `<b class="pidle">needs ${need}, you hold ${Math.floor(p.food)}</b>` : `needs ${need}: stores hold`}</span></div>`; }
    if (lab.mines.length) {
      html += `<div class="lsec">Mines <small>(dug by the folk of villages within ${MINE_JOBS.r} tiles)</small></div>`;
      for (const m of lab.mines) {
        const what = m.mineral ? GOOD_LABEL[m.mineral] : 'Mine', state = m.spent ? '<b class="pwait">worked out</b>' : m.n ? `${bar(m.n, m.max)} ${m.n}/${m.max} diggers` : `<b class="pidle">no diggers: ${m.reach ? 'its villages\' hands dig elsewhere' : 'no village in reach'}</b>`;
        html += `<div class="prow${!m.spent && !m.n ? ' idle' : ''}${this.sel.type === 'building' && this.sel.id === m.id ? ' on' : ''}" data-act="ledgo" data-id="${m.id}" ${tip(`<b>${esc(what)} mine</b><br>Click to select it and go there.`)}><span class="pname">${m.mineral ? dot(m.mineral) : ''} ${esc(what)}</span><span class="pq">${state}</span></div>`;
      }
    }
    const hungry = g.hungryVillages(PLAYER);
    if (hungry.length) {
      html += `<div class="lsec">Hungry villages <small>(select one and press Send grain)</small></div>`;
      for (const v of hungry) {
        const left = g.foodLeft(v), state = v.hunger ? '<b class="pidle">starving</b>' : `<b class="pwait">${left >= 120 ? Math.round(left / 60) + ' min' : Math.round(left) + ' s'} of grain</b>`;
        html += `<div class="prow idle${this.sel.type === 'village' && this.sel.id === v.id ? ' on' : ''}" data-act="ledvil" data-id="${v.id}" ${tip(`<b>${esc(v.name)}</b><br>${Math.floor(v.stores.food || 0)} grain in store for ${Math.floor(v.pop)} folk.${v.hunger ? ' Out of grain: it shrinks until fed.' : ''}<br>Click to select it and go there.`)}><span class="pname">${dot('food')} ${esc(v.name)}</span><span class="pq">${state}</span></div>`;
      }
    }
    html += `<div class="lsec">Goods <small>${rates ? 'a minute, net, over the last two minutes' : '(rates after half a minute)'}</small></div>`;
    for (const k of ALL_GOODS) {
      const have = Math.floor(p[k] || 0), r = rates?.[k] || 0; if (!have && Math.abs(r) < 0.05 && k !== 'food' && k !== 'wood' && k !== 'gold') continue;
      const coinTip = k === 'gold' && coin.length ? `<br>Earned a minute: ${coin.map(([s, v]) => `${s} ${Math.round(v)}`).join(', ')}` : '';
      html += `<div class="prow lgood" ${tip(`<b>${GOOD_LABEL[k]}</b><br>${have} in store${rates ? `; ${num(r)} a minute after what was spent` : ''}.${coinTip}`)}><span class="pname">${dot(k)} ${GOOD_LABEL[k]}</span><span class="pq"><b>${have}</b>${rates ? ` <span class="${r > 0.05 ? 'lup' : r < -0.05 ? 'ldown' : 'lflat'}">${num(r)}/min</span>` : ''}</span></div>`;
    }
    const camels = g.units.filter((u) => u.team === PLAYER && u.kind === 'camel' && u.hp > 0 && u.route?.stops?.length);
    if (camels.length) {   // every loop and what it earns (T80)
      html += `<div class="lsec">Routes <small>(coin a lap, the last ${ROUTE.book})</small></div>`;
      for (const u of camels) {
        const r = u.route, h = r.hist || [], laps = h.length ? h.map((l) => Math.floor(l.coin)).join(' · ') : 'first lap', bt = r.dry ? this.bestLoopTip(u) : null;   // (T87)
        html += `<div class="prow${r.dry ? ' idle' : ''}${this.sel.type === 'units' && this.sel.ids?.length === 1 && this.sel.ids[0] === u.id ? ' on' : ''}" data-act="ledcamel" data-id="${u.id}" ${tip(`<b>${esc(u.name || 'Camel')}</b><br>${r.stops.length} market${r.stops.length > 1 ? 's' : ''} on its loop, ${r.laps || 0} laps, +${Math.floor(r.earned)} coin in all.${r.dry ? `<br>Dry: ${esc(r.dry)}.` : ''}<br>Click to select it and go there.`)}><span class="pname">${dot('gold')} ${esc((u.name || 'Camel').split(' ')[0])} <small>${r.stops.length}</small></span><span class="pq">${r.dry ? '<b class="pidle">dry</b> ' : ''}${laps}${bt ? `<button class="mini${bt.off ? ' off' : ''}" data-act="routebest" data-id="${u.id}" data-tip="${encodeURIComponent(bt.tip)}">⟳ best</button>` : ''}</span></div>`;
      }
    }
    const st = stores(g, PLAYER);
    if (st.length) {
      html += '<div class="lsec">Markets and warehouses</div>';
      for (const s of st) {
        const label = BUILDINGS[s.kind].label, goods = s.goods.slice(0, 4).map(([k, n]) => `${dot(k)}${n}`).join(' ') || '<i>empty</i>';
        html += `<div class="prow${this.sel.type === 'building' && this.sel.id === s.id ? ' on' : ''}" data-act="ledgo" data-id="${s.id}" ${tip(`<b>${label}</b><br>${s.goods.length ? s.goods.map(([k, n]) => `${GOOD_LABEL[k]} ${n}`).join(', ') : 'Nothing on hand.'}<br>Click to select it and go there.`)}><span class="pname">${label}</span><span class="pq">${goods}</span></div>`;
      }
    }
    return html;
  }
  renderLedger() {
    noteStock(this.econHist ||= [], this.game, PLAYER);   // (noted while closed too, so the rates are ready when it opens)
    if (!this.ledgerOpen) return;
    const now = performance.now();
    if (this.sigLedger && now - (this.ledgerT || 0) < 1000) return;   // live numbers redrawn once a second, not eight times: rows stay put under the mouse (T-107)
    const html = this.ledgerHtml();
    if (html !== this.sigLedger) { this.sigLedger = html; this.ledgerT = now; patchRows($('ledgerPanel'), html); }
  }
  // a village of ours: the spies we posted there as watchmen, and whether someone has lately been turning its folk (T-058: both were unseen)
  watchRow(v) {
    const g = this.game, n = g.watchmenIn(v), at = g.players[PLAYER].spied?.[v.id], hot = at != null && g.time - at < 20;
    const tip = encodeURIComponent(`<b>Watch</b><br>A spy right-clicked onto a village you hold is posted inside as a watchman. Each one makes a rival spy at work there far likelier to be caught.`);
    return `<div class="stat" data-tip="${tip}"><label>${uiImg('marks', 'watch', '👁')} Watch</label><span>${n ? `${n} watchm${n > 1 ? 'en' : 'an'} posted` : 'none: right-click a spy onto it'}${hot ? ' · <b style="color:#ff9a7a">someone is at work here</b>' : ''}</span></div>`;
  }
  selectArmy() {
    const army = this.game.militaryOf(PLAYER);
    if (!army.length) return this.toast('You have no soldiers yet.', 'info');
    this.setUnits(army);
  }

  // ------------------------------------------------------------ commands from buttons
  onCmd(d) {
    const g = this.game;
    switch (d.act) {
      case 'place': {
        const chk = g.canPlace(PLAYER, d.kind, -999, -999);
        const s = BUILDINGS[d.kind];
        const miss = g.missingFor(PLAYER, d.kind)[0];
        if (miss) return this.toast(`${s.label} needs a ${miss}.`, 'warn');
        if (!g.canAfford(PLAYER, s.cost)) return this.toast(g.shortfall(PLAYER, s.cost), 'warn');
        this.placing = d.kind; $('game').classList.add('placing');
        const [wx, wy] = this.r.toWorld(this.mouse.x, this.mouse.y); this.hoverTX = Math.round(wx - s.size / 2); this.hoverTY = Math.round(wy - s.size / 2);
        break;
      }
      case 'train': {
        const b = this.selEntity(); if (!b) break;
        const set = this.selBuildings();   // several of a kind selected: each goes to the least busy (T49)
        if (set.length > 1) this.host.send({ type: 'train', buildingIds: set.map((o) => o.id), kind: d.kind, n: d.shift ? TRAIN.shift : 1 });
        else this.host.send(d.shift ? { type: 'train', buildingId: b.id, kind: d.kind, n: TRAIN.shift } : { type: 'train', buildingId: b.id, kind: d.kind });
        break;
      }
      case 'repeat': {   // T47: on, it repeats the last soldier queued (else the first it can train); off again on a second press; for every building selected (T49)
        const b = this.selEntity(); if (!b) break;
        const set = this.selBuildings(), kind = b.repeat ? null : b.queue.at(-1)?.kind || d.kind;
        const it = set.length > 1 ? { type: 'repeat', buildingIds: set.map((o) => o.id), kind } : { type: 'repeat', buildingId: b.id, kind };
        if (this.host.send(it)) this.toast(kind ? `Repeat: ${UNITS[kind].label} after ${UNITS[kind].label}${set.length > 1 ? ` at all ${set.length}` : ''}, while you can pay and have room.` : 'Repeat training off.', 'info');
        break;
      }
      case 'prodgo': this.showBuilding(+d.id); break;   // (T40)
      case 'prodres': { const a = g.kindB(PLAYER, 'academy').find((b) => b.built >= 1 && b.hp > 0); if (a) this.showBuilding(a.id); break; }
      case 'prodclose': this.toggleProd(false); break;
      case 'ledgo': this.showBuilding(+d.id); break;   // (T51)
      case 'ledclose': this.toggleLedger(false); break;
      case 'ledvil': { const v = g.byId.get(+d.id); if (v) { this.sel = { type: 'village', ids: [], id: v.id }; this.r.centerOn(v.x, v.y); } break; }   // (T53)
      case 'ledjob': {   // every serf at this work selected, the camera on the next of them at each click
        const ids = labour(g, PLAYER).jobs[d.job] || [], us = ids.map((id) => g.byId.get(id)).filter((u) => u && u.hp > 0);
        if (!us.length) break;
        this.setUnits(us.filter((u) => !u.inside).length ? us.filter((u) => !u.inside) : us);
        const L = (this.ledgerI ||= {}), i = L[d.job] = ((L[d.job] ?? -1) + 1) % us.length, u = us[i]; this.r.centerOn(u.x, u.y);
        break;
      }
      case 'ledcamel': { const u = g.byId.get(+d.id); if (u && u.hp > 0) { this.setUnits([u]); this.r.centerOn(u.x, u.y); } break; }   // T80
      case 'ledfarm': { const ids = labour(g, PLAYER).farms; if (!ids.length) break; const L = (this.ledgerI ||= {}), i = L.farm = ((L.farm ?? -1) + 1) % ids.length; this.showBuilding(ids[i]); break; }
      case 'bpick': { if (this.sel.type === 'building' && this.sel.ids?.includes(+d.id)) { this.sel.id = +d.id; if (d.go) { const o = g.byId.get(+d.id); if (o) this.r.centerOn(o.x, o.y); } } break; }   // T49: show this one of the set
      case 'cancel': { const b = this.selEntity(); if (b) this.host.send({ type: 'cancel', buildingId: b.id, index: +d.i }); break; }
      case 'stop': this.host.send({ type: 'stop', ids: this.selUnits().map((u) => u.id) }); break;
      case 'amove': this.setAmove(!this.amove); break;
      case 'patrol': this.setPatrol(!this.patrolArm); break;
      case 'explore': this.host.send({ type: 'explore', ids: this.selUnits().filter((u) => u.team === PLAYER && u.kind === 'scout').map((u) => u.id) }); break;
      case 'disguise': this.host.send({ type: 'disguise', ids: this.selUnits().filter((u) => u.team === PLAYER && u.kind === 'spy').map((u) => u.id), as: +d.as }); break;
      case 'charge': this.host.send({ type: 'charge', ids: this.selUnits().filter((u) => u.team === PLAYER).map((u) => u.id) }); break;
      case 'camp': this.host.send({ type: 'camp', ids: this.selUnits().filter((u) => u.team === PLAYER && this.game.ranked(u)).map((u) => u.id) }); break;
      case 'strikecamp': this.host.send({ type: 'strikecamp', id: +d.id }); break;
      case 'warcry': this.warCry(); break;
      case 'retreat': this.host.send({ type: 'retreat', ids: this.selUnits().filter((u) => u.team === PLAYER).map((u) => u.id) }); break;
      case 'stance': this.host.send({ type: 'stance', ids: this.selUnits().filter((u) => u.team === PLAYER).map((u) => u.id), stance: d.stance }); break;
      case 'formation': this.host.send({ type: 'formation', ids: this.selUnits().filter((u) => u.team === PLAYER).map((u) => u.id), form: d.form }); break;
      case 'kind': this.setUnits(this.selUnits().filter((u) => u.kind === d.kind)); break;
      case 'load': { const u = this.selUnits().find((x) => x.kind === 'camel'); if (u) this.host.send({ type: 'load', unitId: u.id, good: d.good, amount: 20 }); break; }
      case 'unload': { const u = this.selUnits().find((x) => x.kind === 'camel'); if (u) this.host.send({ type: 'unload', unitId: u.id }); break; }
      case 'want': this.want = this.want === d.good ? null : d.good; break;
      case 'spy': { const ids = this.selUnits().filter((u) => u.kind === 'recruit').map((u) => u.id); if (ids.length && !this.host.send({ type: 'role', ids, role: 'spy' })) this.toast(`A spy costs ${SPY_FEE} coin.`, 'warn'); break; }
      case 'selroute': {
        const t = this.selEntity(); if (!t) break;
        const camels = g.units.filter((u) => u.team === PLAYER && u.kind === 'camel' && u.hp > 0 && u.route?.targetId !== t.id);
        camels.sort((a, c) => (a.route ? 1 : 0) - (c.route ? 1 : 0) || Math.hypot(a.x - t.x, a.y - t.y) - Math.hypot(c.x - t.x, c.y - t.y));
        if (camels[0]) this.host.send({ type: 'route', ids: [camels[0].id], targetId: t.id, want: this.want || 'gold' });
        break;
      }
      case 'serfjob': {
        const all = this.selUnits().filter((u) => u.kind === 'serf'), serfs = d.id ? all.filter((u) => u.id === +d.id) : all;
        if (!serfs.length) break;
        if (d.job === 'home') {
          const homes = g.villages.filter((v) => v.owner === PLAYER);
          let sent = 0;
          for (const u of serfs) { const v = homes.slice().sort((a, c) => Math.hypot(a.x - u.x, a.y - u.y) - Math.hypot(c.x - u.x, c.y - u.y))[0]; if (v && this.host.send({ type: 'enter', ids: [u.id], targetId: v.id })) sent++; }
          if (!sent) this.toast('No village of yours to go home to.', 'warn');
          break;
        }
        const kind = d.job === 'wood' ? 'tree' : 'berry';
        let sent = 0;
        for (const u of serfs) {
          const n = g.resources.filter((r) => r.kind === kind && r.amount > 0 && g.ruled(PLAYER, r.x + 0.5, r.y + 0.5)).sort((a, c) => Math.hypot(a.x - u.x, a.y - u.y) - Math.hypot(c.x - u.x, c.y - u.y))[0];
          if (n && this.host.send({ type: 'gather', ids: [u.id], nodeId: n.id })) sent++;
        }
        if (!sent) this.toast(kind === 'tree' ? 'No timber on your ground within reach. Raise a market or keep near trees.' : 'No berries on your ground within reach.', 'warn');
        break;
      }
      case 'routecamel': {
        const t = this.selEntity(), u = g.byId.get(+d.id); if (!t || !u || u.kind !== 'camel') break;
        if (!this.host.send({ type: 'route', ids: [u.id], targetId: t.id })) this.toast(g.diploNote || 'That camel cannot take that road.', 'warn');
        break;
      }
      case 'routeauto': {
        const ids = this.selUnits().filter((x) => x.kind === 'camel').map((x) => x.id);
        if (ids.length && !this.host.send({ type: 'routeauto', ids, mode: d.mode })) this.toast(g.diploNote || 'No loop is possible yet.', 'warn');
        break;
      }
      case 'routebest': {   // T87: from the camel's card (the selection) or its ledger row (data-id)
        const ids = d.id ? [+d.id] : this.selUnits().filter((x) => x.kind === 'camel').map((x) => x.id);
        if (!ids.length) break;
        if (!this.host.send({ type: 'routebest', ids })) this.toast(g.diploNote || 'Nothing better is on offer today.', 'warn');
        this.sigLedger = '';
        break;
      }
      case 'routestop': {
        const ids = this.selUnits().filter((x) => x.kind === 'camel').map((x) => x.id);
        if (ids.length) this.host.send({ type: 'route', ids, targetId: +d.market });
        break;
      }
      case 'stopgo': {
        const sel = this.selUnits().filter((u) => u.kind === 'camel' && u.route), t = this.selEntity();
        const ids = sel.length ? sel.map((u) => u.id) : g.units.filter((u) => u.team === PLAYER && u.route && t && u.route.targetId === t.id).map((u) => u.id);
        if (ids.length) this.host.send({ type: 'stoproute', ids });
        break;
      }
      case 'sell': { const m = this.selEntity(); if (m && m.kind === 'market') this.host.send({ type: 'sell', marketId: m.id, good: d.good, amount: 20 }); break; }
      case 'draft': { const v = this.selEntity(); if (v) this.host.send({ type: 'draft', villageId: v.id, role: d.role, n: +d.n }); break; }
      case 'settle': { const v = this.selEntity(); if (v) this.host.send({ type: 'settle', villageId: v.id }); break; }
      case 'sendspy': case 'sendarmy': case 'sendcamel': case 'entervillage': {
        const v = this.selEntity(); if (!v) break;
        const mine = g.units.filter((u) => u.team === PLAYER && u.hp > 0 && !u.inside);
        const near = (a, c) => Math.hypot(a.x - v.x, a.y - v.y) - Math.hypot(c.x - v.x, c.y - v.y);
        if (d.act === 'sendspy') { const sp = mine.filter((u) => u.kind === 'spy').sort(near)[0]; if (sp) this.host.send({ type: 'infiltrate', ids: [sp.id], villageId: v.id }); }
        else if (d.act === 'sendarmy') { const a = g.militaryOf(PLAYER).map((u) => u.id); if (a.length) this.host.send({ type: 'attack', ids: a, targetId: v.id }); }
        else if (d.act === 'entervillage') { const a = g.militaryOf(PLAYER).filter((u) => u.task.type === 'idle').map((u) => u.id); if (a.length) this.host.send({ type: 'enter', ids: a, targetId: v.id }); }
        else { const c = mine.filter((u) => u.kind === 'camel' && u.task.type !== 'caravan').sort(near)[0]; if (c) this.host.send({ type: 'context', ids: [c.id], x: v.x, y: v.y, want: this.want }); }
        break;
      }
      case 'keephere': { const v = this.selEntity(); if (!v) break; if (!g.canAfford(PLAYER, BUILDINGS.keep.cost)) return this.toast(g.shortfall(PLAYER, BUILDINGS.keep.cost, ' for a keep'), 'warn'); this.placing = 'keep'; $('game').classList.add('placing'); this.hoverTX = Math.round(v.x) - 8; this.hoverTY = Math.round(v.y) - 2; break; }
      case 'sendarmyb': { const b = this.selEntity(); const a = g.militaryOf(PLAYER).map((u) => u.id); if (b && a.length) this.host.send({ type: 'attack', ids: a, targetId: b.id }); break; }
      case 'minehere': { const n = this.sel.type === 'node' ? g.resources[this.sel.id] : null; if (n) { this.placing = 'mine'; $('game').classList.add('placing'); this.hoverTX = Math.round(n.x - 1); this.hoverTY = Math.round(n.y - 1); } break; }
      case 'gathernode': { const n = this.sel.type === 'node' ? g.resources[this.sel.id] : null; if (!n) break; const serfs = g.units.filter((u) => u.team === PLAYER && u.kind === 'serf' && u.hp > 0 && u.task.type === 'idle').sort((a, c) => Math.hypot(a.x - n.x, a.y - n.y) - Math.hypot(c.x - n.x, c.y - n.y)).slice(0, 4); if (!serfs.length) this.toast('No idle serfs.', 'warn'); else this.host.send({ type: 'gather', ids: serfs.map((u) => u.id), nodeId: n.id }); break; }
      case 'treaty': this.treaty(+d.team, d.state, +d.coin || 0, d.cede != null ? +d.cede : -1); break;
      case 'diploclose': this.diploOpen = null; this.renderDiplo(); break;
      case 'openletter': this.letterOpen = +d.id; this.sigOffers = null; this.renderOffers(); break;   // (T34: a one-line letter opened, the open one folds)
      case 'respond': { const r = this.host.send({ type: 'respond', from: +d.team, accept: d.accept === '1', id: d.id != null ? +d.id : null }); if (!r && d.accept === '1' && g.diploNote) this.toast(g.diploNote, 'warn'); this.sigOffers = null; this.sigCouncil = null; this.hudT = 0; break; }   // (null, not '': with no offers left the new html is '' and would look unchanged, leaving the answered card on screen)
      case 'gift': this.ask('gift', +d.team, { amount: +d.amount }); break;
      case 'demand': this.ask('demand', +d.team, { amount: +d.amount }); break;
      case 'askaid': this.ask('askaid', +d.team, { amount: +d.amount }); break;
      case 'askwar': this.ask('askwar', +d.team, { target: +d.target }); break;
      case 'callcoal': this.ask('coalition', +d.team); break;   // T68
      case 'marry': this.ask('marry', +d.team, { heir: -1 }); break;   // T69
      case 'council': this.toggleCouncil(d.team != null ? +d.team : null); break;
      case 'councilclose': this.councilOpen = false; $('council').classList.add('hidden'); break;
      case 'bgo': this.r.centerOn(+d.x, +d.y); break;
      case 'campcall': this.signalAt(+d.x, +d.y); this.r.centerOn(+d.x, +d.y); break;   // T-181: the player's siege camp row calls his allies, as the rivals now do (T94)
      case 'heir': { const r = this.host.send({ type: 'heir', index: +d.i }); if (!r && g.diploNote) this.toast(g.diploNote, 'warn'); break; }   // T65: name the heir-apparent   // a battle report's spot (T63)
      case 'hire': { const b = this.selEntity(); if (b) this.host.send({ type: 'hire', buildingId: b.id, index: +d.i }); break; }
      case 'leave': { const b = this.selEntity(); if (b) this.host.send({ type: 'leave', buildingId: b.id }); break; }
      case 'bell': this.ringBell(); break;
      case 'payoff': { const r = this.host.send({ type: 'payoff', company: d.company }); if (!r && this.game.diploNote) this.toast(this.game.diploNote, 'warn'); this.sigCmd = this.sigSel = ''; break; }   // (T-159)
      case 'buycompany': { const r = this.host.send({ type: 'buycompany', company: d.company }); if (!r && this.game.diploNote) this.toast(this.game.diploNote, 'warn'); this.sigCouncil = null; this.sigCmd = ''; break; }   // (T79)
      case 'company': { const b = this.selEntity(); if (b) { const r = this.host.send({ type: 'company', buildingId: b.id, company: d.company }); if (!r && this.game.diploNote) this.toast(this.game.diploNote, 'warn'); } break; }   // (T78)
      case 'work': { const b = this.selEntity(); if (b) { const r = this.host.send({ type: 'work', buildingId: b.id, work: d.work }); if (!r && this.game.diploNote) this.toast(this.game.diploNote, 'warn'); } break; }   // (T12)
      case 'feast': { const b = this.selEntity(); if (b) { const r = this.host.send({ type: 'feast', buildingId: b.id }); if (!r && this.game.diploNote) this.toast(this.game.diploNote, 'warn'); this.sigCmd = ''; } break; }
      case 'vfeast': { const v = this.selEntity(), k = v && this.game.feastKeepFor(PLAYER, v); if (k) { const r = this.host.send({ type: 'feast', buildingId: k.id }); if (!r && this.game.diploNote) this.toast(this.game.diploNote, 'warn'); } else if (v) this.toast(`No finished keep of yours within ${FEAST.r} tiles of ${v.name}.`, 'warn'); this.sigCmd = ''; break; }   // (T56)
      case 'feed': { const v = this.selEntity(); if (v) { const r = this.host.send({ type: 'feed', villageId: v.id, amount: FEED.amount }); if (!r && this.game.diploNote) this.toast(this.game.diploNote, 'warn'); this.sigCmd = ''; } break; }   // (T53)
      case 'gsel': this.gsel = +d.id; break;
      case 'research': this.host.send({ type: 'research', tech: d.tech }); break;
      case 'craft': { const b = this.selEntity(); if (b) this.host.send({ type: 'craft', buildingId: b.id, item: d.item }); break; }
      case 'uncraft': { const b = this.selEntity(); if (b) this.host.send({ type: 'uncraft', buildingId: b.id, index: +d.i }); break; }
      case 'repair': { const b = this.selEntity(); if (b) this.host.send({ type: 'repair', buildingId: b.id }); break; }
      case 'demolish': {   // two clicks: the first arms it
        const b = this.selEntity(); if (!b) break;
        if (this.demoArm === b.id && performance.now() - this.demoT < 4000) { this.demoArm = null; this.host.send({ type: 'demolish', buildingId: b.id }); this.clearSel(); }
        else { this.demoArm = b.id; this.demoT = performance.now(); this.toast(`Click Pull down again to pull down this ${BUILDINGS[b.kind].label.toLowerCase()}.`, 'warn'); }
        break;
      }
      case 'captain': { const u = this.selUnits()[0]; if (u) this.host.send({ type: 'captain', unitId: u.id }); break; }
      case 'selroll': { const b = this.selEntity(); if (b) { const r = this.rollOf(b).filter((u) => !u.inside); if (r.length) this.setUnits(r); } break; }
      case 'drill': {
        const b = this.selEntity(); if (!b) break;
        let u = this.gsel != null ? g.byId.get(this.gsel) : null;
        if (!u || u.inside !== b.id || u.drilling || (u.kind !== 'recruit' && u.kind !== 'serf')) u = b.garrison.map((id) => g.byId.get(id)).find((x) => x && !x.drilling && (x.kind === 'recruit' || x.kind === 'serf'));
        if (!u) { this.toast('No recruit or serf inside to drill. Right-click the keep with them.', 'warn'); break; }
        this.host.send({ type: 'drill', buildingId: b.id, unitId: u.id, kind: d.kind });
        break;
      }
      case 'select': { const e = g.byId.get(+d.id); if (e) this.sel = e.type === 'unit' ? { type: 'units', ids: [e.id], id: null } : { type: e.type, ids: [], id: e.id }; break; }
      default: break;
    }
    this.sigCmd = this.sigSel = '';
  }
  // One treaty request, with the reason shown whenever it is refused
  treaty(team, state, coin = 0, cede = -1) {
    const g = this.game, name = HOUSES[team].name;
    const r = this.host.send(cede >= 0 ? { type: 'relation', other: team, state, coin, cede } : { type: 'relation', other: team, state, coin });
    if (r === 'pending') this.toast(`Offer sent to ${name}.`, 'info');
    else if (r) this.toast(state === 'war' ? `War on ${name}!` : state === 'trade' ? `Trade treaty with ${name}.` : state === 'alliance' ? `Alliance with ${name}.` : `Peace with ${name}.`, state === 'war' ? 'war' : 'good');
    else this.toast(g.diploNote || `${name} refuses.`, 'warn');
    this.sigDiplo = ''; this.renderDiplo();
  }
  // T60: the tier a rival plays at (set per house in Skirmish setup), and the player's handicap on his own card
  levelTag(t) {
    const g = this.game, p = g.players[t]; if (!p) return '';
    if (t === PLAYER) { const h = HANDICAP[p.handicap]; return h && p.handicap !== 'fair' ? ` <small class="lvl" data-tip="${encodeURIComponent(`<b>Handicap: ${h.label}</b><br>Started with ${Math.round(h.start * 100)}% of the usual stores; every coin earned x${h.earn}. Set in Skirmish setup.`)}">· ${esc(h.label.toLowerCase())}</small>` : ''; }
    if (!p.ai) return '';
    const k = g.levelOf(t), d = DIFFICULTY[k], own = !!p.level;
    return ` <small class="lvl lvl-${k}" data-tip="${encodeURIComponent(`<b>Plays at ${d.label}</b>${own ? ' (set for this house in Skirmish setup)' : ' (the match difficulty)'}<br>Earns x${d.aiMul}, keeps up to ${d.armyCap} soldiers, thinks every ${(1.5 * d.think).toFixed(1)} s, may start a war from minute ${Math.round(d.warAfter * 0.6 / 60)}.`)}">· ${esc(d.label)}</small>`;
  }
  // one house, as a card: leader, size, wealth, power, influence, attitude, and what you may do about it (compact = the small popover)
  houseCard(t, compact = false) {
    const g = this.game, i = intel(g, t), me = t === PLAYER, rel = i.rel;
    if (!i.known && !me) return `<div class="dline">Not met. Scout toward them to open talks.</div>`;
    const DOC_TIP = Object.fromEntries(Object.values(DOCTRINE).map((d) => [d.label, d.tip]));   // (from config for every people, T-140)
    const L = i.leader, lead = L.alive ? `${esc(L.title)} ${esc(L.name)}` : `Throne empty${L.heirIn != null ? ` · heir in ${L.heirIn}s` : ''}`;
    const tempTip = { warlike: 'Quick to war, slow to forgive.', mercantile: 'Loves trade and tribute; despises a poor partner.', honourable: 'Keeps oaths and expects the same.', cunning: 'Allies with the strong, turns on the weak.' }[L.temper] || '';
    const ranks = RANKS[L.rank]?.label || '';
    const stat = (label, val, tip) => `<div class="hs" ${tip ? `data-tip="${encodeURIComponent(tip)}"` : ''}><label>${label}</label><b>${val}</b></div>`;
    const mine = intel(g, PLAYER);
    let html = `<div class="hleader" data-tip="${encodeURIComponent(`<b>${esc(L.temper || '')}</b><br>${tempTip}`)}">${compact ? '' : uiImg('portraits', RULER_ART[HOUSES[t].faction], '', 'rport')}♔ <b>${lead}</b>${L.alive ? ` <span class="rk">${'▲'.repeat(L.rank)} ${ranks}</span>` : ''}${L.temper ? ` <span class="tmp ${L.temper}">${L.temper}</span>` : ''} <small data-tip="${encodeURIComponent('<b>The royal line</b><br>When a king falls the next heir is crowned. When the last of the line dies, the house falls.')}">${i.heirs > 0 ? `· ${i.heirs} heir${i.heirs === 1 ? '' : 's'}` : '· <b style="color:#e0866a">last of the line</b>'}${i.fugitive ? ` · ${uiImg('marks', 'fugitive')}<b style="color:#e0866a">fugitive, seat lost</b>` : ''}</small>${i.doctrine ? ` <small data-tip="${encodeURIComponent(`<b>Doctrine: ${i.doctrine}</b><br>${DOC_TIP[i.doctrine] || ''}<br><span class='info'>How this people plays when it is not copying what it has learned from you.</span>`)}">· plays the ${esc(i.doctrine)}</small>` : ''}${this.levelTag(t)}</div>`;
    if (i.reign || i.line?.length || i.nextHeir) {   // the heirs as people (T65): the ruler's reign, the one to be crowned, the line in order
      const T = (k) => HEIR.traits[k], who = (h) => `<span data-tip="${encodeURIComponent(`<b>${esc(h.name)}</b>, ${h.age}<br><b>${T(h.trait).label}</b>: ${T(h.trait).tip}`)}">${esc(shortName(h.name))} (${uiImg('marks', `heir_${h.trait}`, T(h.trait).glyph, 'tico')} ${T(h.trait).label.toLowerCase()}, ${h.age})</span>`;
      html += `<div class="dline heirline">${i.reign && T(i.reign) ? `Reigns as a <b>${T(i.reign).label.toLowerCase()}</b>. ` : ''}${i.nextHeir ? `To be crowned: <b>${who(i.nextHeir)}</b>. ` : ''}${i.line?.length ? `Heirs: ${i.line.map((h, n) => (n === 0 ? '♛ ' : '') + who(h)).join(', ')}` : ''}</div>`;
    }
    html += `<div class="hstats">`
      + stat('Rank', `#${i.rank}`, `Composite of wealth, villages, folk, power, learning and arms.<br>Score ${i.score}`)
      + stat('Villages', `${i.land}${me ? '' : ` <small>(you ${mine.land})</small>`}`, `${i.landPop} folk live in them.`)
      + stat('Folk', i.pop, 'Population used.')
      + stat('Army', `${i.army}${me ? '' : ` <small>(you ${mine.army})</small>`}`, 'Soldiers in the field and garrisons.')
      + stat('Power', `${i.power}${me ? '' : ` <small>(you ${mine.power})</small>`}`, 'Health × damage of every fighter, ranks and king included. A rookie footman is 1.0.')
      + stat('Money', `${i.moneyExact ? '' : '≈ '}${i.moneyShown}`, i.moneyExact ? 'Their purse, shown because you trade or are allied.' : 'Their purse, guessed. Trade or ally to see it exactly.')
      + stat('Influence', `${i.influence}${i.leaning ? ` <small>(${i.leaning} leaning)</small>` : ''}`, 'How hard their keeps, markets, temples and mines lean on villages they do not hold; villages leaning their way.')
      + stat('Learning', `${i.sci}/${TECH_KEYS.length} · arms ${i.arms}`, `Technologies known (of ${TECH_KEYS.length}) and the forge's arms level.${i.techs ? `<br>Known: ${i.techs.join(', ') || 'none'}` : '<br>Trade, ally or spy on them to learn which.'}`)
      + `</div>`;
    if (me) return html;
    const rels = [];
    if (i.allies.length) rels.push('Allied with ' + i.allies.map((c) => `${c === PLAYER ? 'you' : esc(HOUSES[c].short)} <small>(${esc(pactWhy(g, t, c))})</small>`).join(', '));
    if (i.enemies.length) rels.push('At war with ' + i.enemies.map((c) => esc(HOUSES[c].short)).join(', '));
    if (rels.length) html += `<div class="dline">${rels.join(' · ')}</div>`;
    { const c = coalitionOf(g, t) || coalitionAgainst(g, t);   // a coalition war (T66): who is in it, who leads, against whom, and the wrong
      if (c) html += `<div class="dline coal" data-tip="${encodeURIComponent(`<b>Coalition</b><br>Houses that fear the same far stronger house, one of them wronged by it, war on it together under one leader. Its members make no peace of their own: treat with the leader, whose peace is theirs. The leader's signal (Alt-click or ${esc(keyName(this.kmap.flare))}) on its foe calls every member's spare soldiers to the mark.`)}">${uiImg('marks', 'coalition', '⚑', 'tico')} <b>Coalition</b>: ${esc(coalitionWords(g, c))}</div>`; }
    html += `<div class="dline"><span class="att ${i.opinion >= 10 ? 'good' : i.opinion <= -10 ? 'bad' : ''}">${i.attitude} toward you (${i.opinion >= 0 ? '+' : ''}${i.opinion})</span>${i.why.length ? ' · ' + i.why.map((w) => `${w.d > 0 ? '+' : ''}${w.d} ${esc(w.why)}`).join('; ') : ''}</div>`;
    if (i.stance) {
      const st = i.stance, pct = (x) => Math.round(Math.min(1, x) * 100), top = st.reasons.slice(0, 3).map((r) => esc(r.text)).join('; ');
      const col = st.mood === 'means war' || st.mood === 'fighting on' ? '#e0866a' : st.mood === 'wary' ? '#e8c35a' : '#9fe08f';
      html += `<div class="dline" data-tip="${encodeURIComponent('<b>How they see you</b><br><b>Threat</b>: your buildings swaying their villages, your soldiers in their land, your army close and stronger.<br><b>Temptation</b>: you are weaker, busy at war, leaderless, broke, or a village of yours lies close and poorly guarded.<br><b>Ties</b>: trade, alliance, a common enemy, goodwill, distance, a fresh peace.<br>They go to war when threat and temptation clearly outweigh the ties (and warn you first).')}">They see you: <b style="color:${col}">${st.mood}</b> · threat ${pct(st.threat)}% · temptation ${pct(st.temptation)}% · ties ${pct(st.ties)}%${rel === 'war' ? ` · weariness ${pct(st.weariness)}%` : ''}${top ? `<br><small>${top}</small>` : ''}</div>`;
    }
    html += this.worksLine(t);
    html += this.companyLine(t);
    html += this.buyRow(t);
    html += this.seenArmyLine(t);
    if (i.secrets) {
      const s = i.secrets, mix = Object.entries(s.mix).map(([k, n]) => `${n} ${UNITS[k].label.toLowerCase()}${n === 1 ? '' : 's'}`).join(', ') || 'no soldiers';
      const plan = s.war != null ? `means war on <b>${s.war === PLAYER ? 'you' : esc(HOUSES[s.war].short)}</b>` : s.warIn ? `not ready for war (about ${Math.ceil(s.warIn / 60)} min)` : 'no war planned';
      html += `<div class="dline" data-tip="${encodeURIComponent(`<b>Spy report</b><br>Your spy inside one of their villages sends word. It fades ${SPY_INTEL.fresh} s after the spy leaves or is caught; a caught spy angers their lord.`)}">🕵 <b>Spy report:</b> ${mix}${s.captains.length ? ` · captains ${s.captains.map(esc).join(', ')}` : ''}${s.far.length ? ` · far-landers ${s.far.map(esc).join(', ')}` : ''} · ${plan}${s.village ? ` · marching on <b>${esc(s.village)}</b>` : ''}${s.research ? ` · studying ${esc(s.research)}` : ''}${s.kit?.length ? ` · kit in store: ${s.kit.map(esc).join(', ')}` : ''}</div>`;
    } else if (i.known) html += `<div class="dline" style="opacity:.7">Put a spy inside one of their villages to learn their army, captains and plans.</div>`;
    const known = true, wait = Math.ceil(g.parleyIn(PLAYER, t)), pend = g.offers.some((o) => o.from === PLAYER && o.to === t) || (g.asks || []).some((x) => x.from === PLAYER && x.to === t);
    const btn = (state, label, why) => `<button class="dbtn ${rel === state ? 'cur' : ''} ${state === 'war' ? 'warbtn' : ''}" data-act="treaty" data-team="${t}" data-state="${state}" ${rel === state || why ? 'disabled' : ''} title="${esc(why || '')}">${label}</button>`;
    const peaceWhy = rel === 'war' && wait > 0 ? `Parley in ${wait}s` : pend ? 'Offer sent' : '';
    const tradeWhy = rel === 'war' ? 'Make peace first' : rel === 'alliance' ? 'Allies already trade' : pend ? 'Offer sent' : '';
    const allyWhy = rel === 'war' ? 'End the war first' : pend ? 'Offer sent' : '';
    html += `<div class="drow">${btn('peace', 'Peace', peaceWhy)}${btn('trade', 'Trade', tradeWhy)}${btn('alliance', 'Alliance', allyWhy)}${btn('war', 'War', '')}</div>`;
    if (rel === 'peace' || rel === 'trade') html += `<div class="dnote allyneed">${allianceBar(g, t)}</div>`;
    html += this.marryRow(t);   // T69   // T-124: the bar an alliance must clear, before the envoy rides
    if (rel === 'war' && !me) {   // peace bought with a share of the treasury: the coin rides with the envoy and is paid only if they agree
      const purse = Math.floor(g.players[PLAYER].gold);
      html += `<div class="drow">${PEACE_COIN.shares.map((f) => { const c = Math.floor(purse * f); return `<button class="dbtn sm" data-act="treaty" data-team="${t}" data-state="peace" data-coin="${c}" ${peaceWhy || c < 10 ? 'disabled' : ''} data-tip="${encodeURIComponent(`<b>Peace and ${Math.round(f * 100)}% of our coin</b><br>Your envoy offers peace and ${c} coin. Paid only if ${esc(HOUSES[t].short)} agrees; the more coin, the likelier they take it, even while they are winning.`)}">Peace + ${Math.round(f * 100)}% (${c}c)</button>`; }).join('')}</div>`;
      // T72: peace terms with land: the village they would give (nearest your seat) or the one you would (nearest theirs), as the war stands
      const theirs = g.cedeable(t, PLAYER), ours = g.cedeable(PLAYER, t), L = g.warLoss(PLAYER, t), why = theirs ? g.cedeRefusal(t, PLAYER) : '';
      const loss = `As the war stands they have lost ${Math.round(L[t])} and you ${Math.round(L[PLAYER])} (men by their worth, ${CEDE.razed} a building, ${CEDE.village} a village, ${CEDE.king} a king).`;
      html += `<div class="drow">`
        + `<button class="dbtn sm" data-act="treaty" data-team="${t}" data-state="peace" data-cede="${t}" ${peaceWhy || !theirs ? 'disabled' : ''} data-tip="${encodeURIComponent(`<b>Peace, and they cede ${esc(theirs?.name || 'a village')}</b><br>${theirs ? `Your envoy asks for ${esc(theirs.name)}, their village nearest your seat, with its town.` : `${esc(HOUSES[t].short)} holds no village it could give up (never its seat, never its last).`} They give land only when the war has gone against them (they lost ${CEDE.lead} times what you did, at least ${CEDE.floor}) or they are worn out.<br>${loss}${why ? `<br><i>${esc(why)}</i>` : ''}`)}">${uiImg('marks', 'cede', '📜', 'tico')} Peace, they cede ${esc(theirs?.name || 'a village')}</button>`
        + `<button class="dbtn sm" data-act="treaty" data-team="${t}" data-state="peace" data-cede="${PLAYER}" ${peaceWhy || !ours ? 'disabled' : ''} data-tip="${encodeURIComponent(`<b>Peace, and you cede ${esc(ours?.name || 'a village')}</b><br>${ours ? `Your envoy offers ${esc(ours.name)}, your village nearest their seat, with its town; they weigh it like about ${g.cedeWorth(ours)} coin.` : 'You hold no village you could give up (never your seat, never your last).'}<br>${loss}`)}">${uiImg('marks', 'cede', '📜', 'tico')} Peace, you cede ${esc(ours?.name || 'a village')}</button></div>`;
    }
    const gold = g.players[PLAYER].gold, ask = (act, label, tip, extra = '', off = false) => `<button class="dbtn sm" data-act="${act}" data-team="${t}" ${extra} ${off ? 'disabled' : ''} data-tip="${encodeURIComponent(tip)}">${label}</button>`;
    html += `<div class="drow">${ask('gift', 'Gift 50c', 'Send 50 coin. Warms them (more if they are mercantile).', 'data-amount="50"', gold < 50)}${ask('gift', 'Gift 150c', 'Send 150 coin.', 'data-amount="150"', gold < 150)}`
      + `${ask('demand', 'Demand tribute', 'Demand coin. Only the far weaker pay; the proud refuse and remember.', `data-amount="${Math.max(40, Math.min(300, Math.round((i.moneyShown * 0.15) / 10) * 10))}"`, rel === 'war')}`
      + `${ask('askaid', 'Ask 80c aid', 'A friend with coin to spare may send it.', 'data-amount="80"', rel === 'war')}</div>`;
    // houses they could fight for you: your enemies first (owner, 2026-10-17: there was no way to ask another king for help in a war; the row was only in the Council)
    const others = g.players.filter((p) => p.alive && p.team !== PLAYER && p.team !== t && g.known[PLAYER][p.team]).sort((x, y) => (g.rel[PLAYER][y.team] === 'war') - (g.rel[PLAYER][x.team] === 'war'));
    if (others.length && rel !== 'war') html += `<div class="drow wrap"><span class="dlabel">Ask them to help you: declare war on</span>${others.map((p) => ask('askwar', `⚔ ${esc(HOUSES[p.team].short)}${g.rel[PLAYER][p.team] === 'war' ? ' (your enemy)' : ''}`, `Ask ${esc(HOUSES[t].short)} to take up arms against ${esc(HOUSES[p.team].short)}. Friends and allies listen, if the odds look fair.`, `data-target="${p.team}"`, false)).join('')}</div>`;
    { const w = wrongOf(g, PLAYER, t), cc = w && rel !== 'alliance' ? coalitionCall(g, PLAYER, t) : null;   // T68: call the houses that fear them into a coalition you lead
      if (cc) html += `<div class="drow"><button class="dbtn sm coalbtn" data-act="callcoal" data-team="${t}" ${cc.ok ? '' : 'disabled'} data-tip="${encodeURIComponent(`<b>Call a coalition against ${esc(HOUSES[t].short)}</b><br>They ${esc(w.what)}. Every house you have met hears your call at once; those that fear ${esc(HOUSES[t].short)} (it is ${COALITION.lead} times as strong as each), like you well enough and are free of other oaths join, and with ${COALITION.min - 1} or more you lead them all to war on it. Members make no peace of their own: your peace is theirs, and your signal (Alt-click or ${esc(keyName(this.kmap.flare))}) on ${esc(HOUSES[t].short)} calls their spare soldiers to the mark.${cc.ok ? `<br>Asked: ${cc.asked.map((m) => esc(HOUSES[m].short)).join(', ')}.` : `<br><b>Not now:</b> ${esc(cc.why)}`}`)}">${uiImg('marks', 'coalition', '⚑', 'tico')} Call a coalition</button></div>`; }
    html += `<div class="dnote">${rel === 'war' ? (wait > 0 ? `They will not parley for ${wait}s.` : 'They may take peace if they are not winning.') : rel === 'alliance' ? `Allies trade freely, never fight each other, and take up each other’s wars.${g.sharesSight(PLAYER, t) ? ' Allies share sight: you see what their people see now, and they see what yours do.' : ''} When their host marches on a foe of yours too, they say where: join them in time and they will thank you. Breaking the oath is remembered by everyone. Victory still needs every house to fall.` : rel === 'trade' ? 'Camels may use their markets. Peace cancels it; war breaks it.' : 'No fighting, no trade. A treaty lets your camels use their markets; an alliance binds you.'}</div>`;
    if (compact) html += `<div class="drow"><button class="dbtn sm" data-act="council" data-team="${t}">Open the Council ›</button></div>`;
    return html;
  }
  // T69: a royal marriage with house t: the kinship if there is one, else a Wed button offering the youngest heir of your line
  marryRow(t) {
    const g = this.game, w = wed(g, PLAYER, t), mark = uiImg('marks', 'wedding', '💍', 'tico');
    if (w) return `<div class="dline" data-tip="${encodeURIComponent(`<b>Kin by marriage</b><br>${esc(w.heir.name)} of ${esc(HOUSES[w.from].short)} wed into the line of ${esc(HOUSES[w.to].short)} at ${Math.floor(w.t / 60)}:${String(Math.floor(w.t % 60)).padStart(2, '0')}. Kin count it among the ties that keep the peace, need ${MARRY.ease} less goodwill for an alliance, and are warmed by ${MARRY.mourn} when the other's king falls.`)}">${mark} <b>Kin by marriage</b>: ${esc(w.heir.name)} of ${w.from === PLAYER ? 'your line' : esc(HOUSES[w.from].short)} wed into ${w.to === PLAYER ? 'yours' : 'theirs'}</div>`;
    if (!g.players[t]?.ai) return '';
    const line = g.lineOf(PLAYER), h = line[line.length - 1], why = g.marryWhy(PLAYER, t), o = Math.round(g.opinion[t][PLAYER]);
    const tip = `<b>Offer a royal marriage</b><br>${h ? `${esc(h.name)}, your youngest heir (${h.age}, ${esc(HEIR.traits[h.trait]?.label.toLowerCase() || '')}), weds into the line of ${esc(HOUSES[t].short)}.` : 'An heir of your line weds into theirs.'} <b>The price:</b> the heir leaves your line for good, one life fewer before your house falls; your line must keep ${MARRY.keep} heir.<br><b>The gain:</b> +${MARRY.lift} goodwill each way, kinship counted among the ties that keep the peace, an alliance needing ${MARRY.ease} less goodwill, and warmth from kin when a king falls.<br>They ask goodwill of ${MARRY.need} (now ${o >= 0 ? '+' : ''}${o}).${why ? `<br><b>Not now:</b> ${esc(why)}` : ''}`;
    return `<div class="drow"><button class="dbtn sm" data-act="marry" data-team="${t}" ${why ? 'disabled' : ''} data-tip="${encodeURIComponent(tip)}">${mark} Wed ${h ? esc(shortName(h.name)) : 'an heir'} to their line</button></div>`;
  }
  // an entry in the correspondence list
  letterRow(l) {
    const mine = l.to === PLAYER || l.from === PLAYER;
    const s = { open: 'waiting', accepted: 'accepted', declined: 'declined', ignored: 'lapsed', lapsed: 'lapsed', note: '' }[l.state] || '';
    return `<div class="lrow ${l.state}"><span class="lt">${Math.floor(l.t / 60)}:${String(Math.floor(l.t % 60)).padStart(2, '0')}</span><span class="lx">${esc(l.text)}</span>${s ? `<em>${s}</em>` : ''}${l.at ? `<button class="lgo" data-act="bgo" data-x="${l.at.x}" data-y="${l.at.y}" title="Show the spot">Go there</button>` : ''}</div>`;   // (T94: an ally's call to a siege)
  }
  councilHtml() {
    const g = this.game;
    const rows = ranking(g), dead = g.players.filter((p) => !p.alive);
    const order = [...rows.map((r) => r.team), ...dead.map((p) => p.team)];
    let html = `<div class="chead"><b>The Council of Houses</b><span>Ranked by wealth, villages, folk, power and learning · C or Esc to close</span><button class="dx" data-act="councilclose">×</button></div><div class="ccards">`;
    for (const t of order) {
      const pl = g.players[t], i = intel(g, t), me = t === PLAYER;
      const known = i.known || me;
      html += `<div class="hcard ${me ? 'me' : ''} ${pl.alive ? '' : 'fallen'} ${this.councilFocus === t ? 'focus' : ''}"><div class="hctop"><canvas width="30" height="34" data-ccrest="${t}"></canvas><div><b style="color:${HOUSES[t].accent}">${esc(HOUSES[t].name)}</b><div class="hmotto">${esc(HOUSES[t].motto)}</div></div>${me ? '<span class="rel me">you</span>' : `<span class="rel ${i.rel}">${known ? i.rel : 'unmet'}</span>`}${pl.alive && known ? `<span class="hrank">#${i.rank}</span>` : ''}</div>${pl.alive ? this.houseCard(t) : '<div class="dline">This house has fallen.</div>'}</div>`;
    }
    html += `</div>${this.warsHtml()}`;   // how each war of yours is going (T71)
    const bats = battlesOf(g).slice(0, BATTLE_LIST);   // the player's last battles (T63), each a click to its spot
    html += `<div class="ctitle" data-tip="${encodeURIComponent(`Each battle of yours stays marked on the minimap for ${Math.round(AFTERMATH.mark / 60)} minutes: gold for a good trade of men, red for a costly one, pale for even. The fallen leave broken spears, shields and banners on the field for ${Math.round(AFTERMATH.field / 60)} minutes.`)}">Battles</div><div class="letters battles">${bats.map((r) => `<div class="lrow brow" data-act="bgo" data-x="${r.x}" data-y="${r.y}" title="Show the spot">${esc(battleRow(g, r))}</div>`).join('') || '<div class="hint">No battles yet. Each fight your people are in is told here when it ends.</div>'}</div>`;
    const coals = (g.coalitions || []).filter((c) => c.against === PLAYER || g.known[PLAYER][c.against] || c.members.some((m) => g.known[PLAYER][m]));   // coalition wars under way that you have heard of (T66)
    if (coals.length) html += `<div class="ctitle">Coalitions</div><div class="letters coals">${coals.map((c) => `<div class="lrow ${c.against === PLAYER ? 'declined' : 'note'}">${uiImg('marks', 'coalition', '⚑', 'tico')} ${esc(coalitionWords(g, c))}</div>`).join('')}</div>`;
    { const sites = shrineRows(g);   // the sacred sites you have found (T82), each a click to its spot
      if (g.shrines?.length) html += `<div class="ctitle" data-tip="${encodeURIComponent(`<b>Sacred sites</b><br>${shrineRule()}`)}">Sacred sites</div><div class="letters sites">${sites.map((r) => `<div class="lrow ${r.mine ? 'accepted' : 'note'} srow" data-act="bgo" data-x="${r.s.x}" data-y="${r.s.y}" title="Show the site">${esc(`${r.name.replace(/^the /, 'The ')}: ${r.holder}${r.state ? `, ${r.state}` : ''} · ${r.d} tiles from your seat`)}</div>`).join('') || `<div class="hint">${g.shrines.length} sacred sites stand between the houses; none found yet. Scouts find them.</div>`}</div>`; }
    { const rows = relicRows(g);   // the relics you know of (T96), each a click to where it is
      if (g.relics?.length) html += `<div class="ctitle" data-tip="${encodeURIComponent(`<b>Relics</b><br>${relicRule()}`)}">Relics</div><div class="letters relics">${rows.map((r) => `<div class="lrow ${r.mine ? 'accepted' : 'note'} srow" data-act="bgo" data-x="${r.x}" data-y="${r.y}" title="Show it">${esc(`${r.name.replace(/^the /, 'The ')}: ${r.where} · ${r.d} tiles from your seat`)}</div>`).join('') || `<div class="hint">${g.relics.length} relics lie in the wild; none found yet. Scouts find them.</div>`}${g.relicsOf(PLAYER).length ? `<div class="hint">Your relics bring ${Math.round(g.relicsOf(PLAYER).length * RELIC.coin * 60)} coin a minute.</div>` : ''}</div>`; }
    { const rows = outlawRows(g);   // the outlaw camps you have found (T84 slice 2), each a click to its spot
      if (g.outlaws?.length) html += `<div class="ctitle" data-tip="${encodeURIComponent(`<b>Outlaws</b><br>${outlawRule()}`)}">Outlaws</div><div class="letters outlaws">${rows.map((r) => `<div class="lrow ${r.live ? 'declined' : 'note'} srow" data-act="bgo" data-x="${r.x}" data-y="${r.y}" title="Show the camp">${esc(r.text)}</div>`).join('') || `<div class="hint">${g.outlaws.length} outlaw bands camp in the wild; none found yet. Scouts find them.</div>`}</div>`; }
    html += `<div class="ctitle">Correspondence</div><div class="letters">${g.letters.filter((l) => l.to === PLAYER || l.from === PLAYER).slice(0, 14).map((l) => this.letterRow(l)).join('') || '<div class="hint">No letters yet. Rival lords write once they have met you.</div>'}</div>`;
    return html;
  }
  // The Council's Wars section (T71): one block per war of yours under way, then the wars ended. Read from the war book; no rule reads it.
  warsHtml() {
    const g = this.game, wars = warSides(g), past = pastWars(g);
    let html = '<div class="ctitle">Wars</div><div class="letters wars">';
    for (const w of wars) {
      const W = warWords(g, w);
      html += `<div class="wrow"><div class="wtop">${uiImg('marks', 'war', '⚔', 'tico')} <b>${esc(W.title)}</b> <small>${esc(W.since)}</small> <span class="wv ${W.verdict.cls}" data-tip="${encodeURIComponent(`<b>How the war goes</b><br>Each side's losses: men by their worth, ${CEDE.razed} a building razed, ${CEDE.village} a village taken, ${CEDE.king} a king slain. A side that lost ${WAR_BOOK.won} times what the other did is losing. A house that lost ${CEDE.lead} times what you did (and at least ${CEDE.floor}) will cede a village for peace.`)}">${esc(W.verdict.text)}</span></div>`
        + `<div class="wsides">${esc(W.sides)}</div>${W.lines.map((l) => `<div class="wl">${esc(l)}</div>`).join('')}`
        + (W.spots.length || W.camps.length ? `<div class="wspots">${W.camps.map((n) => `<button class="dbtn sm" data-act="bgo" data-x="${n.x}" data-y="${n.y}" title="Show the camp (seen at ${Math.floor(n.t / 60)}:${String(Math.floor(n.t % 60)).padStart(2, '0')}, ${n.d} tiles from ${esc(n.before)})">${CAMP_GLYPH()} Camp before ${esc(n.before)}</button>${g.flareTo(PLAYER).length ? `<button class="dbtn sm" data-act="campcall" data-x="${n.x}" data-y="${n.y}" title="Signal your allies (and a coalition you lead) to this camp, as Alt-click on it would: each answers with the soldiers it can spare, or says why not (T-181)">Call allies</button>` : ''}`).join('')}${W.spots.map((b) => `<button class="dbtn sm" data-act="bgo" data-x="${b.x}" data-y="${b.y}" title="Show the spot">Battle at ${Math.floor(b.t / 60)}:${String(Math.floor(b.t % 60)).padStart(2, '0')}</button>`).join('')}</div>` : '') + '</div>';
    }
    if (!wars.length) html += '<div class="hint">You are at war with nobody. A war you fight is followed here: battles won and lost, the dead, villages and kings.</div>';
    if (past.length) html += past.slice(0, 4).map((p) => `<div class="lrow ${p.cls === 'good' ? 'accepted' : p.cls === 'bad' ? 'declined' : 'note'}"><span class="lx">${esc(p.text)}</span><em>ended</em></div>`).join('');
    return html + '</div>';
  }
  toggleCouncil(team = null) {
    const el = $('council'); this.councilOpen = team != null ? true : !this.councilOpen; this.councilFocus = team;
    if (this.councilOpen) this.tutCouncil = true;   // (the tutorial's Council lesson, T04)
    if (team != null) { this.diploOpen = null; this.renderDiplo(); }
    el.classList.toggle('hidden', !this.councilOpen); this.sigCouncil = ''; if (this.councilOpen) this.renderCouncil();
  }
  renderCouncil() {
    if (!this.councilOpen) return;
    const html = this.councilHtml();
    if (html !== this.sigCouncil) {
      this.sigCouncil = html; const el = $('council'), top = el.scrollTop; el.innerHTML = html; el.scrollTop = top;
      el.querySelectorAll('canvas[data-ccrest]').forEach((c) => { const x = c.getContext('2d'); x.clearRect(0, 0, 30, 34); drawCrest(x, 15, 17, 28, +c.dataset.ccrest); });
    }
  }
  // asks of another house: one call, with the answer toasted (or the reason it was refused)
  ask(type, other, extra = {}) {
    const g = this.game, r = this.host.send({ type, other, ...extra });
    if (!r && !g.events.some((e) => e.team === PLAYER && e.text === g.diploNote)) this.toast(g.diploNote || 'Refused.', 'warn');   // (the answer is already in the game's own message; say it once)
    this.sigDiplo = this.sigCouncil = ''; this.renderDiplo(); this.renderCouncil();
  }
  toggleDiplo(team) { if (team === PLAYER) return; this.diploOpen = this.diploOpen === team ? null : team; this.sigDiplo = ''; this.renderDiplo(); }
  // the diplomacy panel under a house's chip: where you stand, and the three explicit choices
  renderDiplo() {
    const el = $('diplo'), g = this.game, t = this.diploOpen;
    if (t == null || !g.alive(t)) { this.diploOpen = null; if (!el.classList.contains('hidden')) el.classList.add('hidden'); return; }
    const html = `<div class="dhead"><b style="color:${HOUSES[t].accent}">${esc(HOUSES[t].name)}</b><button class="dx" data-act="diploclose">×</button></div>` + this.houseCard(t, true);
    if (html !== this.sigDiplo) {
      this.sigDiplo = html; el.innerHTML = html;
    }
    const chip = document.querySelector(`#houses [data-house="${t}"]`);
    if (chip) { const r = chip.getBoundingClientRect(); el.style.left = Math.max(8, Math.min(window.innerWidth - 330, r.left)) + 'px'; el.style.top = r.bottom + 6 + 'px'; }
    el.classList.remove('hidden');
  }

  // ------------------------------------------------------------ per-frame
  update(dt) {
    const r = this.r, g = this.game;
    if (!this.menuOpen && !this.campaignOpen) {
      const spd = (this.keys.has('shift') ? 1100 : 620) * dt;
      let dx = 0, dy = 0;
      const km = this.kmap, pan = (id) => this.keys.has(km[id]) && !(this.gridKeys && GRID_KEYS.includes(km[id]));   // (the pan keys are rebindable, T03; the arrows always pan; with Grid keys on, a pan key on the grid is the grid's)
      if (pan('panUp') || this.keys.has('arrowup')) dy -= spd;
      if (pan('panDown') || this.keys.has('arrowdown')) dy += spd;
      if (pan('panLeft') || this.keys.has('arrowleft')) dx -= spd;
      if (pan('panRight') || this.keys.has('arrowright')) dx += spd;
      if (this.mouse.in && !this.dragBox) {
        const e = 12;
        if (this.mouse.x < e) dx -= spd; if (this.mouse.x > r.w - e) dx += spd;
        if (this.mouse.y < e) dy -= spd; if (this.mouse.y > r.h - e) dy += spd;
      }
      if (dx || dy) r.panScreen(dx, dy);
    }
    for (const p of this.pings) p.age += dt;
    this.pings = this.pings.filter((p) => p.age < 0.8);
    this.pruneSel();
    // events -> toasts
    // news of other houses is one quiet line (its first sentence) so it never crowds out what happens to you; a war on you sounds the horn
    for (const ev of g.events.splice(0)) {
      if (ev.team === PLAYER || ev.team === -1) noteMsg(this.msgLog, g, PLAYER, ev);   // (T88: kept in full, though the news toast shows its first sentence)
      if (ev.team === PLAYER) { this.toast(ev.text, ev.kind); if (ev.kind === 'war' || ev.ping) play('alarm'); if (ev.ping && ev.at) this.pings.push({ x: ev.at.x, y: ev.at.y, age: 0, color: '#ff4a3a' }); }   // (a foe's siege camp before your town: the horn and a ping, T91)
      else if (ev.team === -1) this.toast(ev.text.split(/(?<=[.!])\s/)[0], 'news');
    }
    this.renderObjectives();
    g.sfxOn = true; g.dmgNums = this.dmgNums; for (const s of g.sfxQ.splice(0)) playAt(s.name, s.x, s.y, this.r.cam);
    this.hudT -= dt;
    // (not while a button is held down: a panel rebuilt under the pointer loses the click)
    if (this.hudT <= 0 && !this.uiHold) { this.hudT = 0.12; this.autoSave(); this.renderOffers(); this.renderCouncil(); this.renderTop(); this.renderSel(); this.renderCmd(); this.renderGroups(); this.renderProd(); this.renderIdle(); this.renderLog(); this.renderTip(); this.renderBattle(); this.renderLedger(); if (this.diploOpen != null) this.renderDiplo(); }
    if (g.outcome && !this.endShown) this.showEnd();
    if (this.campaignOpen) { this.campT = (this.campT || 0) - dt; if (this.campT <= 0) { this.campT = 0.15; this.drawCampaign(); } }
  }

  rivalUnitSel() { const s = this.sel; return s?.type === 'units' && this.selUnits().some((u) => u.team !== PLAYER); }
  toast(text, kind = 'info') {
    text = packWords(text, PLAYER);
    const box = $('toasts');
    if (box.lastChild && box.lastChild.dataset.t === text) return;
    const el = document.createElement('div'); el.className = `toast ${kind}`; el.textContent = text; el.dataset.t = text;
    if (kind === 'bad' && /under attack/.test(text) && uiArt('marks', 'alarm')) { const i = document.createElement('img'); i.className = 'ico'; i.src = uiArt('marks', 'alarm'); i.alt = ''; el.prepend(i); }   // the war-horn mark when painted (ARTREQUIREMENTS priority 7)
    if (kind === 'news') box.querySelectorAll('.toast.news').forEach((n) => n.remove());   // one line of news at a time
    box.appendChild(el);
    while (box.children.length > 4) (box.querySelector('.toast.news') || box.firstChild).remove();   // news gives way first: an alarm is never pushed off by gossip
    setTimeout(() => el.classList.add('fade'), 3800); setTimeout(() => el.remove(), 4500);
  }

  renderOffers() {
    const g = this.game, p = g.players[PLAYER];
    for (const o of g.offers) if (o.to === PLAYER && !(this.heard ||= new Set()).has(o.id)) { this.heard.add(o.id); this.letterOpen = null; play(o.kind === 'tribute' ? 'alarm' : 'letter'); }   // a letter arrives with a sound, a demand with the horn
    const mine = g.offers.filter((o) => o.to === PLAYER), open = openLetter(mine, this.letterOpen);   // T34: one letter open, the rest one line each
    const html = mine.map((o) => {
      const kind = o.kind || 'treaty', N = esc(HOUSES[o.from].short), left = Math.max(0, Math.ceil((o.expires ?? g.time + 60) - g.time));
      if (o.id !== open) return `<button class="offer mini ${kind}" data-act="openletter" data-id="${o.id}" style="border-color:${HOUSES[o.from].accent}" title="Open this letter"><b style="color:${HOUSES[o.from].accent}">${N}</b><span class="ok">${letterKind(o)}</span><small class="ocd" data-id="${o.id}"></small></button>`;
      const poor = (kind === 'tribute' || kind === 'aid') && p.gold < o.amount;
      const cv = o.cede != null ? g.cedeable(o.cede, o.cede === o.from ? o.to : o.from, o.cedeV) : null, ok = { treaty: o.state === 'peace' && (o.amount || cv) ? `Accept (${[o.amount ? `+${o.amount}c` : '', cv ? `${o.cede === PLAYER ? 'give' : 'take'} ${esc(cv.name)}` : ''].filter(Boolean).join(', ')})` : 'Accept', joinwar: `Join the war on ${o.target != null ? esc(HOUSES[o.target].short) : ''}`, tribute: `Pay ${o.amount}c`, aid: `Send ${o.amount}c`, marry: `${uiImg('marks', 'wedding', '💍', 'tico')} Accept the match` }[kind];
      const no = { treaty: 'Decline', joinwar: 'Decline', tribute: 'Refuse', aid: 'Refuse', marry: 'Decline' }[kind];
      const text = o.text || `${esc(HOUSES[o.from].name)} offers ${o.state === 'trade' ? 'a trade treaty' : o.state === 'alliance' ? 'an alliance' : 'peace'}.`;
      // a demand says what refusing risks: in play a refused (or ignored) demand was the only warning before an army came (playtest 2026-10-14)
      const stake = kind === 'tribute' ? `<div class="ostake">Refuse or let it lapse and ${N} may march on you. Their army <b class="oarm" data-team="${o.from}"></b>, yours <b class="oarm" data-team="${PLAYER}"></b>.</div>` : '';   // (the counts are filled in place below, like the countdown)
      return `<div class="offer ${kind}" style="border-color:${HOUSES[o.from].accent}"><div class="oh"><b style="color:${HOUSES[o.from].accent}">${N}</b><span class="ok">${letterKind(o)}</span><small class="ocd" data-id="${o.id}"></small></div><div class="otext">${esc(text)}</div>${stake}<div class="row"><button data-act="respond" data-team="${o.from}" data-accept="1" data-id="${o.id}" ${poor ? 'disabled title="Not enough coin"' : ''}>${ok}</button><button data-act="respond" data-team="${o.from}" data-accept="0" data-id="${o.id}">${no}</button><button data-act="council" data-team="${o.from}" title="Open the council to see their strength">Intel</button></div></div>`;
    }).join('');
    if (html !== this.sigOffers) { this.sigOffers = html; $('offers').innerHTML = html; }
    for (const el of $('offers').querySelectorAll('.oarm')) { const t = String(g.soldiersOf(+el.dataset.team).length); if (el.textContent !== t) el.textContent = t; }
    for (const el of $('offers').querySelectorAll('.ocd')) { const o = g.offers.find((x) => x.id === +el.dataset.id); const t = o ? `${Math.max(0, Math.ceil((o.expires ?? g.time + 60) - g.time))}s` : ''; if (el.textContent !== t) el.textContent = t; }   // the countdown ticks in place: rebuilding the card would swallow a click
  }
  // T07: the season and what winter will ask of the stockpile
  renderSeason() {
    const g = this.game, el = $('season'), p = g.players[PLAYER];
    if (!el) return;
    const txt = seasonText(g, p), sig = txt.label + txt.cls + txt.tip;
    if (sig === this.sigSeason) return;
    this.sigSeason = sig; el.textContent = txt.label; el.className = `season ${txt.cls}`; el.dataset.tip = encodeURIComponent(txt.tip); el.removeAttribute('title');
  }
  renderTop() {
    const g = this.game, p = g.players[PLAYER];
    $('r-food').textContent = Math.floor(p.food); $('r-wood').textContent = Math.floor(p.wood); $('r-gold').textContent = Math.floor(p.gold);
    {
      const inc = Object.values(p.inc || {}).reduce((a, v) => a + v, 0), net = inc - (p.wageRate || 0);
      const el = $('r-net'), txt = `${net >= 0 ? '+' : '−'}${Math.abs(net).toFixed(1)}/s`;
      if (el.textContent !== txt) el.textContent = txt;
      el.className = net >= 0 ? 'up' : 'down';
      const parts = INCOME_SOURCES.filter((k) => (p.inc?.[k] || 0) >= 0.005).map((k) => `${k} +${p.inc[k].toFixed(2)}`);
      $('r-gold').parentElement.dataset.tip = encodeURIComponent(`<b>Treasury</b><br>Income ${inc.toFixed(2)}/s${parts.length ? ': ' + parts.join(', ') : ''}<br>Army pay −${(p.wageRate || 0).toFixed(2)}/s (the first ${WAGE_FREE} soldiers are household${g.mercWage(PLAYER) ? `; your mercenary company ${g.mercWage(PLAYER).toFixed(2)}/s of it` : ''})${p.broke ? '<br><span class="need">Purse empty: soldiers fight at 70% and desert.</span>' : ''}`);
    }
    const used = g.popUsed(PLAYER), cap = g.popCap(PLAYER);
    {
      const parts = [];
      for (const k of [...MATS, 'steel', 'ware']) {
        const v = Math.floor(p[k] || 0);
        const hasMine = g.buildings.some((b) => b.team === PLAYER && b.kind === 'mine' && b.ore === k);
        if (v > 0 || hasMine) parts.push(`<span class="sk" data-tip="${encodeURIComponent(`<b>${GOOD_LABEL[k]}</b> · worth ${RES_VALUE[k]}<br><span class='info'>${esc(GOOD_INFO[k])}</span>`)}">${dot(k).replace('class="gd"', `class="gd ${k}"`)}<b>${v}</b></span>`);
      }
      if (p.arms) parts.push(`<span class="sk lv" data-tip="${encodeURIComponent(`<b>Arms level ${p.arms}</b><br>Forges feed on steel: ${ARMS_STEEL} steel per level.`)}">⚔ ${p.arms}</span>`);
      if (p.tech && (Object.keys(p.tech).length || p.research)) parts.push(`<span class="sk lv" data-tip="${encodeURIComponent(`<b>Science: ${Object.keys(p.tech).map((k) => TECH[k].label).join(', ') || 'nothing yet'}</b><br>${p.research ? `Researching ${TECH[p.research].label}: ${Math.floor(p.learning || 0)}/${TECH[p.research].cost.learning} learning.` : 'No research under way: select an Academy.'}`)}">✎ ${Object.keys(p.tech).length}${p.research ? '…' : ''}</span>`);
      for (const k of GEAR_KEYS) if (p.gear?.[k] > 0) parts.push(`<span class="sk" data-tip="${encodeURIComponent(`<b>${GEAR[k].label}</b> in store<br>${GEAR[k].info}<br><span class='info'>For ${GEAR[k].for.join(', ')}s. Taken up at training, or when idle near an Armoury.</span>`)}">${uiImg('gear', k, '⛨')} ${esc(GEAR[k].label)} <b>${p.gear[k]}</b></span>`);
      const html = parts.join('');
      if (html !== this.sigStock) { this.sigStock = html; $('stock').innerHTML = html; }
    }
    if (this.showStand) { const sh = this.standingsHtml(); if (sh !== this.sigStand) { this.sigStand = sh; $('standings').innerHTML = `<div class="ctitle">Standings · T to close</div>${sh}`; } }
    $('r-pop').textContent = `${used}/${cap}`; $('r-popwrap').classList.toggle('low', used >= cap);
    const m = Math.floor(g.time / 60), s = Math.floor(g.time % 60);
    $('clock').textContent = `${m}:${String(s).padStart(2, '0')}`;
    this.renderSeason();
    const counts = new Array(g.houses).fill(0); for (const v of g.villages) if (v.owner >= 0) counts[v.owner]++;
    let html = '';
    // the rivals, condensed: each house is its crest, a pip for how you stand with it, and the villages it holds; the rest is in the tip
    for (let i = 0; i < g.houses; i++) {
      if (i === PLAYER) continue;
      const pl = g.players[i], met = g.known[PLAYER][i], rel = met ? g.rel[PLAYER][i] : 'unmet';
      const tip = `<b>${esc(pl.name)}</b> · ${esc(FACTIONS[HOUSES[i].faction]?.label || '')}<br>${pl.alive ? `Relation: <b>${met ? rel : 'not met'}</b> · ${counts[i]} village${counts[i] === 1 ? '' : 's'} · ${(pl.heirs ?? KING.heirs) <= 0 ? 'last of the line' : `${pl.heirs ?? KING.heirs} heir${(pl.heirs ?? KING.heirs) === 1 ? '' : 's'}`}` : 'Fallen.'}<br><span class='info'>${met ? 'Click for diplomacy: peace, trade treaty, alliance or war.' : 'Not met yet: scout toward them to treat.'}</span>`;
      html += `<div class="hchip rv ${pl.alive ? '' : 'fallen'}" data-house="${i}" data-tip="${encodeURIComponent(tip)}"><canvas width="22" height="24" data-crest="${i}"></canvas><i class="pip ${rel}"></i><span class="vc">${pl.alive ? counts[i] : '†'}</span></div>`;
    }
    if (this.brandFac !== HOUSES[PLAYER].faction) { this.brandFac = HOUSES[PLAYER].faction; const bc = $('brandCrest').getContext('2d'); bc.clearRect(0, 0, 36, 40); drawCrest(bc, 18, 20, 34, PLAYER); }   // (your people, and so your crest, change between games)
    if (html !== this.sigHouses) {
      this.sigHouses = html; $('houses').innerHTML = html;
      $('houses').querySelectorAll('canvas[data-crest]').forEach((c) => { const x = c.getContext('2d'); x.clearRect(0, 0, 22, 24); drawCrest(x, 11, 12, 20, +c.dataset.crest); });
    }
    const left = g.players.filter((x) => x.alive && x.team !== PLAYER);
    const frail = left.filter((x) => (x.heirs ?? KING.heirs) <= 0 || !g.seatOf(x.team));   // houses near their end: the last of the line, or a fugitive king
    // (the chips already show who stands; the bar speaks only of a house near its end, or of victory)
    const hb = left.length ? frail.map((x) => esc(HOUSES[x.team].short) + ((x.heirs ?? KING.heirs) <= 0 ? ' last of the line' : '') + (!g.seatOf(x.team) ? ' (fugitive)' : '')).join(', ') : 'Every rival has fallen.';
    if ($('holdbar').innerHTML !== hb) $('holdbar').innerHTML = hb;
    $('holdbar').classList.toggle('empty', !hb);
    document.querySelectorAll('.res').forEach((el) => { const r = el.dataset.res; if (r) el.classList.toggle('low', p[r] < 20); });
  }

  taskText(u) {
    const t = u.task;
    switch (t.type) {
      case 'move': return 'Marching';
      case 'amove': return t.patrol ? 'Patrolling' : 'Attack-moving';
      case 'explore': return 'Exploring';
      case 'attack': if (t.then?.patrol) return t.auto ? 'Fighting on patrol' : 'Attacking'; return t.auto ? 'Fighting' : 'Attacking';
      case 'gather': { const n = this.game.resources[t.nodeId]; return n ? `Gathering ${RES_LABEL[NODE_RES[n.kind]].toLowerCase()}` : 'Gathering'; }
      case 'mine': return 'Digging ore';
      case 'return': return 'Carrying goods home';
      case 'build': return 'Building';
      case 'infiltrate': return 'Infiltrating';
      case 'repair': return 'Repairing';
      case 'infiltrateB': { const b = this.game.byId.get(u.task.targetId); return b && b.team === u.team ? 'On watch' : 'Inside a building'; }
      case 'caravan': return u.route ? (t.stage === 'dwell' ? 'Trading at a market' : 'On its trade loop') : 'Heading home';
      default: return 'Idle';
    }
  }

  renderSel() {
    const g = this.game, p = g.players[PLAYER];
    let html = '';
    const s = this.sel;
    if (s.type === 'none') {
      const serfs = g.units.filter((u) => u.team === PLAYER && u.kind === 'serf' && u.hp > 0).length;
      const army = g.soldiersOf(PLAYER).length;
      const vs = g.villagesOf(PLAYER).length;
      html = `<div class="seltitle">${esc(HOUSES[PLAYER].name)}</div><div class="selsub">${esc(HOUSES[PLAYER].motto)}</div>
        <div class="stat"><label>Serfs</label><span>${serfs}</span></div><div class="stat"><label>Soldiers</label><span>${army}</span></div><div class="stat"><label>Villages</label><span>${vs} of ${g.villages.length}</span></div>
        <div class="selsub">Press <b>${keyName(this.kmap.hall)}</b> for your home village: draft serfs and raise buildings. Drag to select units. Right-click to act.</div>`;
    } else if (s.type === 'units') {
      const us = this.selUnits();
      if (us.length === 1) {
        const u = us[0], st = UNITS[u.kind], mine = u.team === PLAYER, far = u.far ? FARLANDS[u.far] : null;
        const who = far ? `${esc(far.label)} from ${esc(far.land)}<br>` : u.name ? `${u.trait ? `${esc(TRAITS[u.trait]?.label || '')}${u.origin ? ' of ' + esc(u.origin) : ''}<br>` : u.origin ? `Born in ${esc(u.origin)}<br>` : ''}` : '';
        html = `${portrait(u.kind, HOUSES[u.team].accent, u.team, faceOf(u) || undefined)}<div class="seltitle">${esc(u.name || (u.kind === 'camel' ? packOf(u.team).one.replace(/^./, (c) => c.toUpperCase()) : st.label))} <small style="color:${HOUSES[u.team].accent};font-size:12px">${u.captain ? 'Captain · ' : ''}${esc(u.title || st.label)} · ${esc(HOUSES[u.team].short)}</small></div><div class="selsub">${who}${esc(st.info)}</div>
          ${mine ? `<div class="stat"><label>Can</label><span>${esc(ABILITIES[u.kind] || '')}</span></div>` : this.foeRow(u.team)}
          <div class="stat"><label>Health</label><div class="meter"><i class="hp" style="width:${(u.hp / u.maxHp) * 100}%"></i></div><span class="v">${Math.ceil(u.hp)}/${u.maxHp}</span></div>${this.coldLine(u)}${this.campLine(u)}${u.relic != null && (u.team === PLAYER || this.game.canSee(PLAYER, u.x, u.y)) ? `<div class="stat" data-tip="${encodeURIComponent(`<b>Relic</b><br>${relicRule()}`)}"><label>Relic</label><span>${esc(u.team === PLAYER ? relicLine(this.game, u) : this.game.relicName(this.game.relicOf(u) || { id: 1 }).replace(/^the /, 'The '))}</span></div>` : ''}
          <div class="stat"><label>Damage</label><span>${st.dmg ? g.shownDamage(u).toFixed(0) : '0'}${st.range > 1.6 ? ' ranged' : ''}</span><label>Speed</label><span>${(u.speed ?? st.speed).toFixed(1)}</span></div>
          ${counterWords(u.kind) ? `<div class="stat"><label>Counters</label><span class="counter" data-tip="${encodeURIComponent('<b>Unit counters</b><br>Spears stop horse, horse rides down bowmen and siege crews, arrows shoot down foot. The share is added to every blow against that kind.')}">${counterWords(u.kind)}</span></div>` : ''}
          ${g.ranked(u) ? this.rankRow(u) : ''}
          ${this.characterRows(u)}
          ${this.mercLine(u)}${u.merc && !mine ? this.buyRow(u.team) : ''}${u.merc && mine ? this.payoffRow(u.merc) : ''}
          ${mine ? `<div class="stat"><label>Task</label><span>${this.taskText(u)}${u.carry && u.carry.amount > 0.5 ? ` · ${Math.floor(u.carry.amount)} ${u.carry.kind}` : ''}</span></div>` : ''}
          ${g.fighter(u) || u.kind === 'king' ? `<div class="stat"><label>Stance</label><span>${STANCE.label[g.stanceOf(u)]}</span></div>` : ''}`;
      } else {
        const by = {}; us.forEach((u) => { by[u.kind] = (by[u.kind] || 0) + 1; });
        html = `<div class="seltitle">${us.length} units</div><div class="selsub">Click a type to narrow the selection, or a name to pick one out. Ctrl+1..9 stores a group.</div><div class="chips">${Object.entries(by).map(([k, n]) => `<span class="chip x" data-act="kind" data-kind="${k}">${GLYPH[k]?.length === 1 ? GLYPH[k] : ''} ${UNITS[k].label} × ${n}</span>`).join('')}</div>${this.rollChips(us, 16)}`;
      }
    } else if (s.type === 'building') {
      const live = g.byId.get(s.id); if (!live) { this.clearSel(); return; }
      const memo = live.team !== PLAYER && g.fogOn && !g.seesFoot(PLAYER, live) ? g.mem[PLAYER]?.[live.id] : null;   // out of sight: what was last seen, never the live state (T44)
      const b = memo ? { ...live, ...memo, queue: [], garrison: [] } : live;
      const st = BUILDINGS[b.kind], mine = b.team === PLAYER;
      html = `${portrait(b.kind, HOUSES[b.team].accent, b.team)}<div class="seltitle">${st.label}${b.kind === 'mine' && b.ore ? ` · <span style="color:${GOOD_COLOR[b.ore]}">${GOOD_LABEL[b.ore]}</span>` : ''} <small style="color:${HOUSES[b.team].accent};font-size:12px">${esc(HOUSES[b.team].short)}</small></div><div class="selsub">${esc(st.info)}</div>${b.town != null && g.byId.get(b.town) ? `<div class="hint">Part of the town of <b>${esc(g.byId.get(b.town).name)}</b>: it changes hands with the village.</div>` : ''}
        <div class="stat"><label>Health</label><div class="meter"><i class="hp" style="width:${(b.hp / b.maxHp) * 100}%"></i></div><span class="v">${Math.ceil(b.hp)}/${b.maxHp}</span></div>`;
      const bset = mine && !memo ? this.selBuildings() : [];
      if (bset.length > 1) html += `<div class="stat"><label>Selected</label><span>${bset.length} ${esc(plural(st.label).toLowerCase())}: each soldier goes to the least busy</span></div><div class="chips">${bset.map((o, i) => `<span class="chip x${o.id === b.id ? ' on' : ''}" data-act="bpick" data-id="${o.id}" data-go="1" data-tip="${encodeURIComponent(`<b>${esc(st.label)} ${i + 1}</b><br>${o.queue.length ? `${o.queue.length} in training: ${o.queue.map((q) => UNITS[q.kind].label).join(', ')}` : 'Idle'}${o.repeat ? `<br>Repeating ${UNITS[o.repeat].label}` : ''}<br>Click to show it and go there.`)}">${i + 1} · ${o.queue.length ? `${o.queue.length}/${TRAIN.queue}` : 'idle'}${o.repeat ? ' 🔁' : ''}</span>`).join('')}</div>`;   // (T49)
      if (memo) html += `<div class="selsub">Out of sight: as your folk last saw it ${g.time - memo.at < 60 ? 'moments' : Math.round((g.time - memo.at) / 60) + ' min'} ago. Send a scout to see it now.</div>`;
      if (b.built < 1) html += `<div class="stat"><label>Building</label><div class="meter"><i class="prog" style="width:${b.built * 100}%"></i></div><span class="v">${Math.floor(b.built * 100)}%</span></div><div class="selsub">Right-click with serfs to help.</div>`;
      if (mine && b.built >= 1 && st.pop) html += `<div class="stat"><label>Population</label><span>+${st.pop}</span></div>`;
      { const rs = mine || g.canSee(PLAYER, b.x, b.y) ? g.relicsAt(b) : []; if (rs.length) html += `<div class="stat" data-tip="${encodeURIComponent(`<b>Relics</b><br>${relicRule()}`)}"><label>Relics</label><span>${esc(rs.map((r) => g.relicName(r).replace(/^the /, 'The ')).join(', '))}: ${Math.round(rs.length * RELIC.coin * 60)} coin a minute</span></div>`; }   // relics housed here (T96)
      if (mine && b.repeat) html += `<div class="stat"><label>Repeat</label><span>${UNITS[b.repeat].label}${b.repeatWhy ? ` · <b style="color:#ff9a7a">waiting: ${esc(b.repeatWhy)}</b>` : ''}</span></div>`;
      if (mine && b.queue.length) {
        html += `<div class="qrow">${b.queue.map((q, i) => `<div class="qslot" data-act="cancel" data-i="${i}" data-tip="${encodeURIComponent(`<b>${UNITS[q.kind].label}</b><br>Click to cancel (refund).${b.repeat === q.kind ? ' Repeat training stops.' : ''}`)}">${[...GLYPH[q.kind]].length === 1 ? GLYPH[q.kind] : GLYPH[q.kind][0]}${i === 0 ? `<i style="width:${(q.t / UNITS[q.kind].time) * 100}%"></i>` : ''}</div>`).join('')}</div>`;
      }
      if (mine && b.built >= 1 && GARRISON[b.kind]) {
        const inn = b.garrison.map((id) => g.byId.get(id)).filter(Boolean);
        html += `<div class="stat"><label>Garrison</label><span>${inn.length}/${GARRISON[b.kind]} inside${b.kind === 'keep' ? ' (heal while inside)' : ''}</span></div>`;
        if (b.kind === 'keep' && (b.works || (g.players[b.team]?.raising?.id === b.id && b.team === PLAYER))) html += this.worksStat(b);   // (T12)
        if (b.kind === 'keep') { const n = g.keepArrows(b); html += `<div class="stat" data-tip="${encodeURIComponent(`<b>Arrows</b><br>Every ${KEEP_ARROWS.per} folk inside (soldiers, serfs sheltering from the bell, scholars) add an arrow to each volley, up to ${KEEP_ARROWS.cap}${b.works?.wall ? `, and its Curtain Wall's watch ${WORKS.wall.arrows} more` : ''}, at the nearest foes within ${g.keepRange(b)} tiles: ${KEEP_ARROWS.dmg} damage each, a volley every ${KEEP_ARROWS.cd} s.`)}"><label>Arrows</label><span>${n ? `${n} a volley, range ${g.keepRange(b)}` : `none: it shoots with ${KEEP_ARROWS.per} or more folk inside`}</span></div>`; }
        if (inn.length) html += `<div class="chips">${inn.map((u) => `<span class="chip x ${this.gsel === u.id ? 'on' : ''}" data-act="gsel" data-id="${u.id}" data-tip="${encodeURIComponent(`<b>${esc(u.name || UNITS[u.kind].label)}</b><br>${UNITS[u.kind].label}${u.trait ? ' · ' + TRAITS[u.trait].label : ''} · ${Math.ceil(u.hp)}/${u.maxHp} hp${u.drilling ? '<br>In training' : ''}`)}">${GLYPH[u.kind]?.length === 1 ? GLYPH[u.kind] : ''} ${esc(u.name || UNITS[u.kind].label)}${u.drilling ? ' …' : ''}</span>`).join('')}</div>`;
      }
      if (mine && b.kind === 'keep' && b.built >= 1) {   // the sheds: siege engines stored apart from the garrison
        const eng = (b.engines || []).map((id) => g.byId.get(id)).filter(Boolean);
        html += `<div class="stat" data-tip="${encodeURIComponent('<b>Engine sheds</b><br>Right-click this keep with a ram, onager or trebuchet to store it here, out of harm\'s way and kept in repair. <b>Leave</b> rolls them out with the garrison.')}"><label>Engines</label><span>${eng.length}/${SIEGE_STORE} in the sheds${eng.length ? ': ' + eng.map((u) => esc(UNITS[u.kind].label)).join(', ') : ''}</span></div>`;
      }
      if (!mine) html += this.foeRow(b.team) + (GARRISON[b.kind] && g.canSee(PLAYER, b.x, b.y) ? `<div class="stat"><label>Garrison</label><span>${b.garrison.length ? `about ${b.garrison.length} inside` : 'empty, as far as your scouts can tell'}</span></div>` : '');
      if (mine && b.built >= 1) { const roll = this.rollOf(b); if (roll.length) html += `<div class="stat"><label>Muster roll</label><span>${roll.length} raised here still serve${roll.some((u) => u.inside) ? ` (${roll.filter((u) => u.inside).length} inside somewhere)` : ''}</span></div>${this.rollChips(roll, 12)}`; }
      if (mine && b.kind === 'keep' && b.built >= 1) { const lv = b.levy != null ? g.byId.get(b.levy) : null; html += `<div class="stat"><label>Levy</label><span>${lv ? `${esc(lv.name)} (${Math.floor(lv.pop)} villagers left)` : 'none: right-click a village you hold'}</span></div>`; }
      if (b.kind === 'mine' && b.built >= 1) {
        const left = b.nodeIds.reduce((a, id) => a + Math.max(0, g.resources[id].amount), 0), max = b.nodeIds.reduce((a, id) => a + g.resources[id].max, 0);
        html += `<div class="stat"><label>${GOOD_LABEL[b.ore]}</label><div class="meter"><i class="ore" style="width:${(left / max) * 100}%"></i></div><span class="v">${Math.ceil(left)}</span></div>${this.crewHtml(b)}`;
      }
      if (mine && b.kind === 'foundry' && b.built >= 1) html += `<div class="stat"><label>Furnace</label><span>${b.job ? `smelting ${GOOD_LABEL[b.job.kind].toLowerCase()} ${Math.floor((b.job.t / SMELT[b.job.kind].time) * 100)}%` : 'cold: needs iron + coal, or copper + coal'}</span></div>`;
      if (mine && b.kind === 'armoury' && b.built >= 1) html += `<div class="stat"><label>Making</label><span>${b.craft?.length ? `${GEAR[b.craft[0].item].label} ${Math.floor((b.craft[0].t / GEAR[b.craft[0].item].time) * 100)}%${b.craft.length > 1 ? ` · ${b.craft.length - 1} more` : ''}` : 'idle: order kit below'}</span></div>`;
      if (mine && b.kind === 'forge' && b.built >= 1) html += `<div class="stat"><label>Arms</label><span>level ${p.arms}/3 · ${Math.floor(p.steel)}/${ARMS_STEEL} steel for the next</span></div>`;
      if (mine && b.kind === 'academy') { const r = p.research ? TECH[p.research] : null; html += `<div class="stat"><label>Learning</label><span>${Math.floor(p.learning || 0)} banked · +${(p.learnRate || 0).toFixed(2)} a second from your academies</span></div><div class="stat"><label>Research</label>${r ? `<div class="meter"><i class="prog" style="width:${Math.min(100, ((p.learning || 0) / r.cost.learning) * 100)}%"></i></div><span class="v">${esc(r.label)}</span>` : `<span>${Object.keys(p.tech || {}).length}/${TECH_KEYS.length} known · choose the next below</span>`}</div>`; }
      if (mine && b.kind === 'academy') html += `<div class="stat"><label>Scholars</label><span>${b.scholars || 0}/4 near: +${(b.scholars || 0) * 30}% influence</span></div>`;
    } else if (s.type === 'village') {
      const live = g.byId.get(s.id); if (!live) { this.clearSel(); return; }
      const memo = g.villageMemo(PLAYER, live);   // out of sight: as last seen, never the live state (T46)
      const v = memo ? { ...live, ...memo, stores: { ...live.stores, food: memo.food }, garrison: [] } : live;
      const k = VILLAGE_KINDS[v.kind], lord = v.owner >= 0 ? HOUSES[v.owner].name : 'Independent';
      const tr = k.tribute;
      html = `<div class="seltitle">${esc(v.name)} <small style="color:#cdbb8a;font-size:12px">${v.founded ? (v.kind === 'mine' ? 'Mining camp' : 'Village') : k.label}</small></div><div class="selsub">${v.founded ? (v.kind === 'mine' ? `Founded by your house beside ore. Its folk work the mines within ${MINE_JOBS.r} tiles at camp rates, pay tax and can be drafted.` : 'Founded by your house. Its folk till, pay tax and can be drafted.') : esc(k.blurb)}${v.owner === PLAYER ? ` Tax <b>+${(v.pop * TAX * (v.loyalty / 100)).toFixed(2)}</b> coin/s.` : ''}</div>
        <div class="stat"><label>Lord</label><span>${esc(lord)}</span></div>${memo ? '' : this.needRow(v)}
        <div class="stat"><label>Loyalty</label><div class="meter"><i class="loy" style="width:${v.loyalty}%"></i></div><span class="v">${v.loyalty | 0}</span></div>
        <div class="stat"><label>Protection</label><div class="meter"><i class="pro" style="width:${(v.protection / v.maxProtection) * 100}%"></i></div><span class="v">${v.protection | 0}/${v.maxProtection}</span></div>
        <div class="stat"><label>Population</label><div class="meter"><i class="loy" style="width:${(v.pop / v.popMax) * 100}%"></i></div><span class="v">${Math.floor(v.pop)}/${v.popMax}</span></div>
        <div class="stat"><label>Folk</label><span>${v.folk.join(', ')} · ${v.hunger ? '<b style="color:#e0866a">starving: the store is out of grain</b>' : v.owner === PLAYER && !memo && g.villageHungry(v) ? `<b style="color:#e0b86a">short of grain: about ${Math.round(g.foodLeft(v))} s left</b>` : v.pop >= v.popMax ? 'at full strength' : 'growing (fed from the village store)'} · grain ${Math.floor(v.stores.food || 0)}</span></div>${v.owner === PLAYER ? `<div class="stat"><label>Housing</label><span>houses ${Math.floor(v.pop * POP_HOUSING)} of your population cap; tribute ${this.tributeText(v)}</span></div>` : ''}
        <div class="stat"><label>Influence</label><span>${memo ? 'not known out of sight' : this.pullText(v)}</span></div>${memo ? `<div class="selsub">Out of sight: as your folk last saw it ${g.time - memo.at < 60 ? 'moments' : Math.round((g.time - memo.at) / 60) + ' min'} ago. Send a scout to see it now.</div>` : ''}${v.owner === PLAYER ? this.watchRow(v) : ''}${v.owner === PLAYER && v.garrison?.length ? `<div class="stat"><label>Garrison</label><span>${v.garrison.length}/${VILLAGE_GARRISON} inside</span></div>${this.rollChips(v.garrison.map((id) => g.byId.get(id)).filter(Boolean), 8)}` : ''}${v.joyT > 0 ? `<div class="stat"><label>Mood</label><span style="color:#9fe08f">Content (${v.joyBy === 'feast' ? 'a feast' : 'fine ware'}, ${Math.ceil(v.joyT)} s): +${Math.round((WARE_JOY.tribute - 1) * 100)}% tribute</span></div>` : v.owner === PLAYER ? `<div class="stat"><label>Mood</label><span>Fine ware from a foundry (copper + coal) near a market, tavern or temple would please them.</span></div>` : ''}`;
    } else if (s.type === 'node') {
      const n = g.resources[s.id]; if (!n) { this.clearSel(); return; }
      const res = NODE_RES[n.kind];
      if (MINEABLE.includes(n.kind)) {
        const m = g.buildings.find((b) => b.kind === 'mine' && b.hp > 0 && b.nodeIds?.includes(n.id));
        html = `<div class="seltitle">${GOOD_LABEL[n.kind]} deposit</div><div class="selsub">${esc(GOOD_INFO[n.kind])} ${m ? '' : 'Raise a <b>Mine</b> on it, then assign serfs.'}</div><div class="stat"><label>Remaining</label><span>${Math.ceil(n.amount)}</span></div><div class="stat"><label>Worth</label><span>${RES_VALUE[n.kind]} each</span></div>`;
        if (html !== this.sigSel) { this.sigSel = html; $('selPanel').innerHTML = this.rivalUnitSel() ? html : packWords(html, PLAYER); }   // (a rival's beast keeps its own name)
        return;
      }
      html = `<div class="seltitle">${{ tree: 'Timber stand', berry: 'Berry bushes' }[n.kind]}</div><div class="selsub">Right-click with serfs to gather ${RES_LABEL[res].toLowerCase()}.</div><div class="stat"><label>Remaining</label><span>${Math.ceil(n.amount)}</span></div>`;
    }
    if (html !== this.sigSel) { this.sigSel = html; $('selPanel').innerHTML = this.rivalUnitSel() ? html : packWords(html, PLAYER); }   // (a rival's beast keeps its own name)
  }

  // a spy's coat: wear a house's colours (any house met) to walk into its buildings, or your own again
  disguiseGrid(spies) {
    const g = this.game, now = spies[0].disguise ?? null;
    let html = `<div class="ctitle">Disguise${now != null ? `: <b style="color:${HOUSES[now].accent}">${esc(HOUSES[now].short)}</b>` : ''}</div><div class="cgrid c4">`;
    html += this.btn('disguise', { glyph: '◉', name: 'Own colours', cls: now == null ? 'on' : '', data: { as: -1 }, tip: '<b>Own colours</b><br>Drop the disguise.' });
    for (let t = 0; t < g.houses; t++) {
      if (t === PLAYER || !g.known[PLAYER][t] || !g.players[t].alive) continue;
      html += this.btn('disguise', { glyph: '🎭', name: HOUSES[t].short, cls: now === t ? 'on' : '', data: { as: t }, tip: `<b>Disguise as ${esc(HOUSES[t].name)}</b><br>He wears their colours: their soldiers and towers take him for one of theirs. Then right-click one of their buildings (keep, barracks, market, academy...) to send him inside: he sends word home, slows their training, skims a market's coin or copies an academy's learning, until they catch him.<br><span class='info'>Right-click a building of yours with a spy to post him there as a watchman against theirs.</span>` });
    }
    return html + '</div>';
  }
  btn(act, o) {
    const tip = encodeURIComponent(o.tip);
    return `<button class="cbtn ${o.off ? 'off' : ''} ${o.cls || ''}" data-act="${act}" ${Object.entries(o.data || {}).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')} data-tip="${tip}"><span class="g ${o.art || o.img ? 'art' : ''}">${o.img ? `<img src="${o.img}" alt="" draggable="false">` : o.art ? icon(o.art, o.glyph) : o.glyph}</span><span class="n">${esc(o.name)}</span>${o.sub ? `<span class="c">${o.sub}</span>` : ''}</button>`;
  }
  buildGrid() {
    const g = this.game, p = g.players[PLAYER];
    let html = `<div class="ctitle">Raise a building</div><div class="cgrid">`;
    const locked = [];
    for (const kind of BUILD_ORDER_UI) {
      const s = BUILDINGS[kind];
      const miss = g.missingFor(PLAYER, kind);
      if (miss.length) { locked.push(`${s.label.replace('Watchtower', 'Tower').replace('Archery Range', 'Archery')} (${miss.join(' + ')})`); continue; }   // not unlocked yet: hidden
      const afford = g.canAfford(PLAYER, s.cost);
      const tip = `<b>${s.label}</b><br><span class="info">${esc(s.info)}</span><br><span class="cost">${costText(s.cost, p)}</span> · ${s.time}s`;
      html += this.btn('place', { off: !afford, glyph: GLYPH[kind], art: kind, name: s.label.replace('Watchtower', 'Tower').replace('Archery Range', 'Archery'), sub: costShort(s.cost), data: { kind, slot: BUILD_ORDER_UI.indexOf(kind) }, tip });   // (slot: its place for Grid keys)
    }
    html += `</div>`;
    if (locked.length) html += `<div class="hint lockline" data-tip="${encodeURIComponent(`<b>Unlocks as you build</b><br>${esc(locked.join(', '))}.`)}">Unlocks as you build (${locked.length} more): ${esc(locked.join(', '))}.</div>`;   // (T34: one line; the whole list in its tooltip)
    return html;
  }
  trainGrid(b) {
    const g = this.game, p = g.players[PLAYER];
    const kinds = Object.keys(UNITS).filter((k) => UNITS[k].from.includes(b.kind));
    if (!kinds.length) return '';
    let html = `<div class="ctitle">Train</div><div class="cgrid">`;
    for (const k of kinds) {
      const s = UNITS[k];
      const afford = g.canAfford(PLAYER, s.cost), room = s.nopop || g.popUsed(PLAYER) < g.popCap(PLAYER);   // (a pack animal needs no room)
      const needs = s.tech && !g.hasTech(PLAYER, s.tech) ? TECH[s.tech].label : null;   // a siege engine waits on its research
      const tip = `<b>${s.label}</b><br><span class="info">${esc(s.info)}</span><br>HP ${s.hp} · dmg ${s.dmg}${s.range > 1.6 ? ' (ranged)' : ''} · speed ${s.speed}${counterWords(k) ? `<br><span class="info">${counterWords(k)}</span>` : ''}<br><span class="cost">${costText(s.cost, p)}</span> · ${s.time}s${room ? '' : '<br><span class="need">Population capped: raise cottages.</span>'}`;
      html += this.btn('train', { off: !afford || !room || !!needs, glyph: GLYPH[k], art: k, name: s.label, sub: needs ? 'Locked' : costShort(s.cost), data: { kind: k }, tip: (needs ? tip + `<br><span class='need'>Research <b>${needs}</b> at an academy first.</span>` : tip) + `<br><span class='info'><b>Shift</b>+click queues ${TRAIN.shift}. Double-click a ${esc(BUILDINGS[b.kind].label.toLowerCase())} to train at every one on screen (Ctrl: the whole valley).</span>` });
    }
    // repeat training (T47): keeps one of a kind queued
    const first = kinds.find((k) => !UNITS[k].tech || g.hasTech(PLAYER, UNITS[k].tech)), rk = b.repeat || b.queue.at(-1)?.kind || first;
    if (rk) html += this.btn('repeat', { img: uiArt('orders', 'repeat'), glyph: '🔁', name: b.repeat ? 'Repeating' : 'Repeat', sub: b.repeat ? UNITS[b.repeat].label : '', cls: b.repeat ? 'on' : '', data: { kind: first || '' }, tip: b.repeat ? `<b>Repeat training: ${UNITS[b.repeat].label}</b><br>Another is queued each time the last is done, while you can pay and have room. Click to stop.` : `<b>Repeat training</b><br>Keeps one ${UNITS[rk].label} queued here, one after another, while you can pay and have room (it waits, and says why, when you cannot). It repeats the last soldier in the queue. Click again to stop.` });
    return html + `</div>`;
  }
  // the science division: three tiers of research; each tech's button says what it needs or does
  researchPanel() {
    const g = this.game, p = g.players[PLAYER];
    let html = `<div class="ctitle">Research (one at a time: learning from academies and scholars, silver for the deeper arts)</div>`;
    for (const tier of [1, 2, 3]) {
      html += `<div class="cgrid">`;
      for (const k of TECH_KEYS.filter((x) => TECH[x].tier === tier)) {
        const t = TECH[k], known = g.hasTech(PLAYER, k), cur = p.research === k, why = g.researchBlock(PLAYER, k);
        const sub = known ? 'known' : cur ? `${Math.min(100, Math.floor(((p.learning || 0) / t.cost.learning) * 100))}%` : `${t.cost.learning}L${t.cost.silver ? ` ${t.cost.silver}si` : ''}`;
        const tip = `<b>${t.label}</b> · tier ${tier}<br>${t.info}<br><span class="cost">${t.cost.learning} learning${t.cost.silver ? ` · ${t.cost.silver} silver` : ''}</span>${t.needs.length ? `<br><span class="info">Needs ${t.needs.map((x) => TECH[x].label).join(' and ')}</span>` : ''}${why && !known && !cur ? `<br><span class="need">${esc(why)}</span>` : ''}`;
        html += this.btn('research', { glyph: known ? '✓' : cur ? '…' : '✎', img: uiArt('tech', k), name: t.label, sub, off: !known && !cur && !!why, cls: known || cur ? 'on' : '', data: { tech: k }, tip });
      }
      html += `</div>`;
    }
    return html + `<div class="hint">Learning builds up even with nothing chosen (up to 300). More academies and scholars beside them study faster; abbeys you hold help.</div>`;
  }
  // the armoury: order kit (paid at once), see what is in hand, cancel for a refund
  armouryPanel(b) {
    const g = this.game, p = g.players[PLAYER];
    let html = `<div class="ctitle">Make (${(b.craft || []).length}/${CRAFT_QUEUE} in hand)</div><div class="cgrid">`;
    for (const k of GEAR_KEYS) {
      const it = GEAR[k], why = g.craftBlock(PLAYER, b, k), locked = !g.hasTech(PLAYER, it.tech);
      const tip = `<b>${it.label}</b> · ${it.slot}<br>${it.info}<br><span class="info">For ${it.for.join(', ')}s.${locked ? ` Research ${TECH[it.tech].label} to make them.` : ''}</span><br><span class="cost">${costText(it.cost, p)}</span> · ${it.time}s<br>In store: ${p.gear?.[k] || 0}`;
      html += this.btn('craft', { glyph: locked ? '🔒' : '⛨', img: uiArt('gear', k), name: it.label, sub: locked ? TECH[it.tech].label : costShort(it.cost), off: !!why, data: { item: k }, tip });
    }
    html += `</div>`;
    if (b.craft?.length) html += `<div class="qrow">${b.craft.map((q, i) => `<div class="qslot" data-act="uncraft" data-i="${i}" data-tip="${encodeURIComponent(`<b>${GEAR[q.item].label}</b><br>Click to cancel (refund).`)}">${uiImg('gear', q.item, '⛨', 'qico')}${i === 0 ? `<i style="width:${(q.t / GEAR[q.item].time) * 100}%"></i>` : ''}</div>`).join('')}</div>`;
    return html + `<div class="hint">Kit goes into your stockpile. New soldiers take the best for their kind; soldiers standing idle within ${REFIT.r} tiles of an Armoury swap up and hand the old kit back.</div>`;
  }
  stanceGrid(us) {
    const g = this.game, fs = us.filter((u) => g.fighter(u) || u.kind === 'king'), cur = new Set(fs.map((u) => g.stanceOf(u)));
    const glyph = { aggressive: '⚔', defensive: '⛨', hold: '⚓', passive: '☮' };
    const tip = {
      aggressive: '<b>Aggressive</b><br>Engage any foe that comes in sight and chase it down.',
      defensive: `<b>Defensive</b><br>Engage foes that come near, but break off a chase more than ${STANCE.leash} tiles from where it began and come back.`,
      hold: '<b>Hold ground</b><br>Never step off the spot to fight: strike only what comes within reach.',
      passive: '<b>No attack</b><br>Never start a fight (a soldier already locked in combat still cannot run). Your orders still go.',
    };
    return `<div class="ctitle">Stance</div><div class="cgrid c4">${STANCES.map((k) => this.btn('stance', { glyph: glyph[k], img: uiArt('orders', k), name: STANCE.label[k], cls: cur.size === 1 && cur.has(k) ? 'on' : '', data: { stance: k }, tip: tip[k] })).join('')}</div>`;
  }
  // formations (T02): how the group stands at the end of a march; shown for a group, kept by each member
  formationGrid(us) {
    const g = this.game, cur = g.formOf(us);
    const glyph = { mass: '◉', line: '☰', box: '▣', loose: '⁘' };
    const tip = {
      mass: '<b>Mass</b><br>Gather in a tight knot at the spot.',
      line: '<b>Line</b><br>Form ranks across the line of march: footmen and riders in front, bowmen behind. Faces the way it marched.',
      box: '<b>Box</b><br>Form a square: fighters on the edge, bowmen and the weak inside.',
      loose: '<b>Loose</b><br>Spread out wide, so fewer stand in the way of one blow or volley.',
    };
    const after = '<br><span class="info">Kept for the group\'s next marches. Those standing idle form up at once.</span>';
    return `<div class="ctitle">Formation</div><div class="cgrid c4">${FORMATIONS.map((k) => this.btn('formation', { glyph: glyph[k], img: uiArt('orders', k), name: FORMATION.label[k], cls: cur === k ? 'on' : '', data: { form: k }, tip: tip[k] + after })).join('')}</div>`;
  }
  // the king's war cry (T61): on the king's card, and the key wherever the king is
  warCry() {
    const r = this.host.send({ type: 'warcry' });
    if (!r && this.game.diploNote) this.toast(this.game.diploNote, 'warn');
  }
  // T83: Make camp, for a band of the player's fighters standing together
  campBtn(us) {
    const g = this.game, band = us.filter((u) => u.team === PLAYER && g.ranked(u) && !u.inside); if (!band.length) return '';
    const inCamp = band.map((u) => g.campOf(u)).find(Boolean);   // T83 slice 2: men standing in a camp of theirs strike it instead
    if (inCamp) { const back = inCamp.built >= 1 ? Math.floor(CAMP.cost.wood * CAMP.refund) : 0; return this.btn('strikecamp', { img: uiArt('orders', 'camp'), glyph: '⛺', name: 'Strike camp', sub: back ? `+${back}t` : '', cls: '', data: { id: inCamp.id }, tip: `<b>Strike camp</b><br>Pull down the tents they stand among${back ? ` and take ${back} timber back (${Math.round(CAMP.refund * 100)}% of its cost)` : ' (still rising: nothing comes back)'}. A camp left empty for ${CAMP.keep} s is struck anyway, with nothing back.` }); }
    const why = g.campWhy(PLAYER, band), cost = costText(CAMP.cost);
    return this.btn('camp', { off: !!why, img: uiArt('orders', 'camp'), glyph: '⛺', name: 'Make camp', sub: `${CAMP.cost.wood}t`, cls: '', tip: `<b>Make camp</b><br>Pitch tents where they stand (${cost}; ${CAMP.min} or more of them together, rising in ${CAMP.raise} s while one stays). A finished camp shelters your soldiers within ${CAMP.r} tiles from winter's cold and mends the idle ${CAMP.heal} health a second. It is struck when none of your men has stood by it for ${CAMP.keep} s, and burnt by a foe who finds it empty. At most ${CAMP.max}, never within ${CAMP.home} tiles of your own buildings and villages.${why ? `<br><span class="need">${esc(why)}</span>` : ''}` });
  }
  warCryBtn(us) {
    const g = this.game, k = us.find((u) => u.kind === 'king' && u.team === PLAYER); if (!k) return '';
    const why = g.warCryWhy(PLAYER), wait = g.warCryReady(PLAYER), on = g.steadied(k), key = this.gridKeys ? '' : keyName(this.kmap.warcry);
    return this.btn('warcry', { off: !!why && !on, img: uiArt('orders', 'warcry'), glyph: '📯', name: 'War cry', sub: on ? `${Math.ceil(k.cryT - g.time)}s` : wait > 0 ? `${Math.ceil(wait)}s` : key, cls: on ? 'on' : '', tip: `<b>War cry</b> ${key ? `(${key})` : ''}<br>The ${esc(k.title || 'King')} rallies every soldier of yours within ${WARCRY.r} tiles of him: for ${WARCRY.secs} s they strike ${Math.round(WARCRY.dmg * 100)}% harder, and a Retreat they make from that fight is <b>no rout</b>. He must stand on the field, in reach of the foe. Once every ${WARCRY.cool / 60} minutes.${why && !on ? `<br><span class="need">${esc(why)}</span>` : ''}` });
  }
  captainBtn(us) {
    if (us.length !== 1) return '';
    const u = us[0], g = this.game;
    if (u.captain || !['footman', 'bowman', 'knight'].includes(u.kind)) return '';
    const n = g.units.filter((x) => x.team === PLAYER && x.captain && x.hp > 0).length, ok = (u.rank || 0) >= CAPTAIN.minRank && n < CAPTAIN.max && g.canAfford(PLAYER, CAPTAIN.cost);
    return this.btn('captain', { glyph: '⚑', name: 'Make captain', sub: CAPTAIN.cost.gold + 'c', off: !ok, tip: `<b>Make captain</b><br>Soldiers within ${CAPTAIN.aura} tiles hit ${Math.round(CAPTAIN.dmg * 100)}% harder and learn ${Math.round(CAPTAIN.xp * 100)}% faster; a captain on guard counts half again. Needs an ${RANKS[CAPTAIN.minRank].label} or better; ${n}/${CAPTAIN.max} captains.<br><span class="cost">${CAPTAIN.cost.gold} coin</span>` });
  }
  rosterPanel(b) {
    const g = this.game, p = g.players[PLAYER], room = g.popUsed(PLAYER) < g.popCap(PLAYER);   // (a hire needs room: a cottage gives five)
    let html = `<div class="ctitle">Wanderers for hire (new faces every ${Math.round(TAVERN_REFRESH / 60)} min, ${Math.ceil(b.rosterT || 0)} s to the next)</div><div class="cgrid">`;
    b.roster.forEach((w, i) => {
      const far = w.far ? FARLANDS[w.far] : null, t = TRAITS[w.trait], afford = g.canAfford(PLAYER, w.cost);
      if (far) { html += this.btn('hire', { off: !afford || !room, glyph: '✦', art: 'recruit', img: uiArt('portraits', w.far), name: `${w.name.split(' ')[0]}`, sub: `${far.perk} · ${costShort(w.cost)}`, data: { i }, cls: 'far', tip: `<b>${esc(w.name)}</b><br>${esc(far.label)} from ${esc(far.land)}. A traveller of a people with no house in the valley.<br><b>${far.perk}</b>: ${far.tip}<br><span class="info">Starts Trained. Keeps the gift when drilled into a soldier.</span><br><span class="cost">${costText(w.cost, p)}</span>` }); return; }
      const tip = `<b>${esc(w.name)}</b> · ${t.label}<br><span class="info">${t.hp > 1 ? `+${Math.round((t.hp - 1) * 100)}% health. ` : ''}${t.dmg ? `+${t.dmg} damage. ` : ''}${t.spd ? `Faster. ` : ''}${w.trait === 'green' ? 'Untrained but cheap.' : ''}Drill them in a keep to make a soldier.</span><br><span class="cost">${costText(w.cost, p)}</span>`;
      html += this.btn('hire', { off: !afford || !room, glyph: '☗', art: 'recruit', name: `${w.name}`, sub: room ? `${t.label} · ${costShort(w.cost)}` : 'No room: raise a cottage', data: { i }, tip });
    });
    if (!room) html += `</div><div class="hint need">Your population is full (${g.popUsed(PLAYER)}/${g.popCap(PLAYER)}): every serf, soldier and recruit takes a place. Raise a <b>cottage</b> (+5) to hire more.`;
    return html + `</div><div class="hint">Hired wanderers walk to the rally point (right-click ground). Right-click a keep with them to garrison and drill.</div>`;
  }
  // the town bell (T38): the first ring shelters the serfs, the second sends them back to work
  ringBell() {
    const r = this.host.send({ type: 'bell' });
    if (!r && this.game.diploNote) this.toast(this.game.diploNote, 'warn');
    this.sigCmd = ''; this.hudT = 0;
  }
  bellBtn() {
    const on = this.game.players[PLAYER].bell != null, k = this.gridKeys ? '' : keyName(this.kmap.bell);
    return this.btn('bell', { img: uiArt('orders', 'bell'), glyph: '🔔', name: on ? 'All clear' : 'Town bell', sub: k, cls: on ? 'on' : '', tip: on ? `<b>All clear</b> ${k ? `(${k})` : ''}<br>Everyone the bell sent inside comes out and goes back to the work they left.` : `<b>Town bell</b> ${k ? `(${k})` : ''}<br>Every serf and scholar within ${BELL.r} tiles of a keep, tower, barracks or village you hold runs inside the nearest one with room; a keep shoots one arrow for every ${KEEP_ARROWS.per} inside. Ring again for the all-clear.` });
  }
  // a held village's tribute against its kind's base, with what makes it (T-102: the panel once gave the size share alone)
  tributeText(v) {
    const t = this.game.tributeShare(v), pc = (x) => Math.round(x * 100);
    return `${pc(t.total)}% of base (loyalty ${pc(t.loy)}%, size ${pc(t.size)}%${t.glad > 1 ? `, rejoicing x1.3 for ${Math.ceil(v.joyT)} s` : ''}${t.dist > 1 ? `, district x${t.dist.toFixed(2)}` : ''})`;
  }
  // a feast (T33): surplus grain lifts the villages around this keep
  feastBtn(b) {
    const g = this.game, why = g.feastWhy(PLAYER, b), cost = g.feastCost(PLAYER, b), n = g.feastHeld(PLAYER, b).length, wait = g.feastReady(PLAYER);
    return this.btn('feast', { off: !!why, img: uiArt('orders', 'feast'), glyph: '🍖', name: 'Feast', sub: wait > 0 ? `${Math.ceil(wait)}s` : `${cost} grain`, tip: `<b>Feast</b><br>Spend ${cost} grain (${FEAST.food}, and ${FEAST.perVillage} for each village fed${b.works?.hall ? `, ${Math.round(WORKS.hall.feast * 100)}% of it in a Great Hall` : ''}): every village of yours within ${FEAST.r} tiles of this keep (${n} now) gains ${FEAST.loyalty} loyalty, rejoices for ${FEAST.secs} s (tribute x1.3, loyalty climbs) and gets ${FEAST.stock} grain in its store; free villages near that lean on no other lord warm to you. Once every ${FEAST.cool / 60} minutes.${why ? `<br><span class="need">${esc(why)}</span>` : ''}` });
  }
  // the works standing at a keep (and, for the player's own, the one going up)
  worksStat(b) {
    const g = this.game, have = WORKS.order.filter((k) => b.works?.[k]).map((k) => WORKS[k].label), r = b.team === PLAYER ? g.players[PLAYER].raising : null;
    const up = r && r.id === b.id ? `${WORKS[r.k].label} going up, ${Math.ceil(r.left)} s` : '';
    return `<div class="stat" data-tip="${encodeURIComponent(`<b>Great works</b><br>${WORKS.order.map((k) => `<b>${WORKS[k].label}</b>: ${esc(g.workDoes(k))}.`).join('<br>')}<br>Lost with the keep.`)}"><label>Works</label><span>${[...have, up].filter(Boolean).join(', ')}</span></div>`;
  }
  // crown works (T12): a great work raised at this keep for the surplus (painted icons: ARTREQUIREMENTS priority 41; glyphs until then)
  workBtn(b, k) {
    const g = this.game, w = WORKS[k], p = g.players[PLAYER], here = b.works?.[k], has = g.worksOf(PLAYER)[k], r = p.raising, busy = r && r.k === k;
    const why = here || busy ? null : g.workWhy(PLAYER, b, k);
    const sub = here ? 'raised' : busy ? `${Math.ceil(r.left)}s` : has ? 'at another keep' : costShort(w.cost);
    return this.btn('work', { off: !!why || here || busy, cls: here ? 'on' : '', img: uiArt('orders', 'work_' + k), glyph: WORK_GLYPH[k], name: w.label, sub, data: { work: k },
      tip: `<b>${w.label}</b><br><span class="info">${esc(w.info[0].toUpperCase() + w.info.slice(1))}: ${esc(g.workDoes(k))}. Lost with its keep. One of each a house, one at a time.</span><br><span class="cost">${costText(w.cost, p)}</span> · ${w.secs}s${here ? '<br>Standing at this keep.' : busy ? `<br>Going up here: ${Math.ceil(r.left)} s.` : ''}${why ? `<br><span class="need">${esc(why)}</span>` : ''}` });
  }
  keepPanel(b) {
    const g = this.game, p = g.players[PLAYER];
    let html = `<div class="ctitle">Drill garrisoned recruits and serfs</div><div class="cgrid">`;
    for (const k of Object.keys(DRILL)) {
      const d = DRILL[k], afford = g.canAfford(PLAYER, d.cost);
      html += this.btn('drill', { off: !afford, glyph: GLYPH[k], art: k, name: UNITS[k].label, sub: `${costShort(d.cost)} · ${d.time}s`, data: { kind: k }, tip: `<b>Drill a ${UNITS[k].label.toLowerCase()}</b><br><span class="info">Turns the highlighted garrisoned recruit or serf (else the first one) into a ${UNITS[k].label.toLowerCase()}. Keeps their traits.</span><br><span class="cost">${costText(d.cost, p)}</span>` });
    }
    html += this.btn('leave', { glyph: '⇥', name: 'Leave', tip: '<b>Leave</b><br>Everyone steps out.' });
    html += this.bellBtn();
    html += this.feastBtn(b);
    for (const k of WORKS.order) html += this.workBtn(b, k);
    return html + `</div><div class="hint">Right-click the keep with units to garrison them, or a village you hold to <b>levy villagers</b>.</div>`;
  }
  treatyRows() {
    const g = this.game; let html = '';
    for (let i = 0; i < g.houses; i++) {
      if (i === PLAYER || !g.alive(i)) continue;
      const rel = g.rel[PLAYER][i], known = g.known[PLAYER][i], pend = g.offers.some((o) => o.from === PLAYER && o.to === i && o.state === 'trade') || (g.asks || []).some((x) => x.from === PLAYER && x.to === i);
      html += `<div class="treaty"><span class="nm">${esc(HOUSES[i].short)}</span><span class="rel ${rel}">${known ? rel : 'unmet'}</span>${known ? (rel === 'trade' ? `<button data-act="treaty" data-team="${i}" data-state="peace">Cancel</button>` : pend ? '<span class="hint">offer sent</span>' : rel === 'war' ? '<span class="hint">at war</span>' : `<button data-act="treaty" data-team="${i}" data-state="trade">Propose trade</button>`) : '<span class="hint">scout to meet</span>'}</div>`;
    }
    return html;
  }
  goodChips(map, act, sel, cap) {
    return `<div class="goods">${ALL_GOODS.map((x) => { const n = Math.floor(map?.[x] || 0); if (act !== 'want' && map && n < 1) return ''; return `<span class="gchip ${sel === x ? 'on' : ''} ${act && n < 1 && act !== 'want' ? 'off' : ''}" ${act ? `data-act="${act}" data-good="${x}"` : ''} data-tip="${encodeURIComponent(`<b>${GOOD_LABEL[x]}</b> · worth ${RES_VALUE[x]}${cap ? `<br>${n} / ${cap}` : ''}`)}">${dot(x)}${GOOD_LABEL[x]}${n ? ` ${n}` : ''}</span>`; }).join('')}</div>`;
  }
  // the community round a market: which of the four links stand within reach, and what they are worth
  districtHtml(m) {
    const g = this.game, d = g.district(m);
    const chip = (k) => `<span class="lk ${d.links[k] > 0 ? 'on' : ''}" data-tip="${encodeURIComponent(`<b>${LINKS[k].label}</b><br>${d.links[k] > 0 ? 'Here: ' + esc(d.names[k].slice(0, 4).join(', ')) : 'Missing: ' + LINKS[k].tip}`)}">${LINKS[k].label} ${d.links[k]}</span>`;
    const miss = Object.keys(LINKS).filter((k) => !d.links[k]);
    return `<div class="ctitle">Community · ${d.score}/4 links${d.thriving ? ' · thriving' : ''} · market coin ×${d.mult.toFixed(2)}</div><div class="links">${Object.keys(LINKS).map(chip).join('<span class="arr">→</span>')}</div>`
      + `<div class="hint">${miss.length ? `Add ${miss.map((k) => LINKS[k].label.toLowerCase()).join(' and ')} within ${DISTRICT.r} tiles: each link adds +${Math.round(DISTRICT.perLink * 100)}% market coin, faster foundries, richer villages.` : 'Supply feeds works, works feed the market, homes and service keep it paid. Foundries here run fast; villages here pay more.'}</div>`;
  }
  // where a mine or foundry stands in the chain
  // a rival's house as seen from a click on one of their units or buildings: where you stand, their ruler's temper and opinion of you
  foeRow(team) {
    const g = this.game; if (team == null || team < 0 || team === PLAYER) return '';
    const rel = g.rel[PLAYER][team], op = Math.round(g.opinion?.[team]?.[PLAYER] || 0), t = TEMPERS.find((x) => x.key === g.players[team]?.persona?.temper), k = g.kingOf(team);
    return `<div class="stat"><label>House</label><span>${esc(HOUSES[team].name)} · <b class="rel ${rel}" style="padding:0 5px;border-radius:2px">${rel}</b> · thinks of you <b>${op > 0 ? '+' : ''}${op}</b></span></div>`
      + (k ? `<div class="stat"><label>Ruler</label><span>${esc(k.title)} ${esc(k.name)}${t ? ` · <span data-tip="${encodeURIComponent(`<b>${t.label}</b><br>${t.tip}`)}">${t.label}</span>` : ''}</span></div>` : '');
  }
  // T65: the king's reign (the trait he was crowned with) and his heirs by name, the heir-apparent first; on your own king's card each
  // other heir has a Name heir button. (A portrait per people, heir_<people>, shows when delivered: ARTREQUIREMENTS priority 34.)
  heirRows(k) {
    const g = this.game, p = g.players[k.team], line = g.lineOf(k.team), own = k.team === PLAYER, fac = HOUSES[k.team]?.faction;
    const tr = (key) => HEIR.traits[key], trTip = (key) => encodeURIComponent(`<b>${tr(key).label}</b><br>${tr(key).tip}`);
    let h = '';
    if (k.reign && tr(k.reign)) h += `<div class="stat"><label>Reign</label><span data-tip="${trTip(k.reign)}">${uiImg('marks', `heir_${k.reign}`, tr(k.reign).glyph)} <b>${tr(k.reign).label}</b>${k.age ? `, crowned at ${k.age}` : ''}: ${esc(tr(k.reign).tip.replace(/^[^.]*\.\s*Crowned: /, '').replace(/^./, (c) => c.toUpperCase()))}</span></div>`;
    if (!line.length) return h;
    h += `<div class="stat heirs"><label>Heirs</label><span>${line.map((x, i) => `<span class="heir${i === 0 ? ' apparent' : ''}" data-tip="${trTip(x.trait)}">${uiImg('portraits', `heir_${fac}`, '', 'hport')}${i === 0 ? '♛ ' : ''}<b>${esc(shortName(x.name))}</b> ${esc(x.name.slice(shortName(x.name).length + 1))}, ${x.age} · ${uiImg('marks', `heir_${x.trait}`, tr(x.trait).glyph)} ${tr(x.trait).label}${i === 0 ? ' <small>(heir-apparent)</small>' : own ? ` <button class="mini" data-act="heir" data-i="${i}" data-tip="${encodeURIComponent(`<b>Name ${esc(shortName(x.name))} heir-apparent</b><br>Takes the crown if the king falls. ${tr(x.trait).tip}`)}">Name heir</button>` : ''}</span>`).join('<br>')}</span></div>`;
    return h;
  }
  // what makes this person who they are: far-land gift, captaincy, deeds, service record
  characterRows(u) {
    const g = this.game, far = u.far ? FARLANDS[u.far] : null; let h = '';
    if (far) h += `<div class="stat"><label>Gift</label><span data-tip="${encodeURIComponent(`<b>${far.perk}</b><br>${far.tip}`)}"><b>${esc(far.perk)}</b>: ${esc(far.tip)}</span></div>`;
    if (u.gear && (u.gear.weapon || u.gear.armour)) h += `<div class="stat"><label>Kit</label><span>${[u.gear.weapon, u.gear.armour].filter(Boolean).map((k) => `<span data-tip="${encodeURIComponent(`<b>${GEAR[k].label}</b><br>${GEAR[k].info}`)}">${uiImg('gear', k)}${esc(GEAR[k].label.replace(/s$/, ''))}</span>`).join(' · ')}</span></div>`;
    else if (['footman', 'bowman', 'knight'].includes(u.kind) && u.team === PLAYER) h += `<div class="stat"><label>Kit</label><span style="opacity:.7">plain issue: an Armoury makes better</span></div>`;
    if (u.kind === 'king') { const hp = g.players[u.team], n = hp.heirs ?? KING.heirs; h += `<div class="stat"><label>Line</label><span>${n ? `${n} heir${n === 1 ? '' : 's'} after him` : '<b style="color:#e0866a">the last of the line: if he dies, the house falls</b>'}${g.seatOf(u.team) ? '' : ` · ${uiImg('marks', 'fugitive')}a fugitive: every house can see him`}</span></div>`; }
    if (u.kind === 'king') h += this.heirRows(u);
    if (g.steadied(u)) h += `<div class="stat"><label>War cry</label><span>steadied: +${Math.round(WARCRY.dmg * 100)}% damage and no rout for ${Math.ceil(u.cryT - g.time)} s</span></div>`;
    if (u.captain) h += `<div class="stat"><label>Command</label><span>${uiImg('marks', 'captain')}Captain: soldiers within ${CAPTAIN.aura} tiles +${Math.round(CAPTAIN.dmg * 100)}% damage, +${Math.round(CAPTAIN.xp * 100)}% experience</span></div>`;
    if (u.deeds?.length) h += `<div class="chips">${u.deeds.map((d) => `<span class="chip" data-tip="${encodeURIComponent(`<b>${DEEDS[d].label}</b><br>${DEEDS[d].tip}`)}">${uiImg('marks', d)}${esc(DEEDS[d].label)}</span>`).join('')}</div>`;
    if (u.kind !== 'camel' && u.kind !== 'serf') {
      const from = u.from != null ? g.byId.get(u.from) : null, served = Math.max(0, g.time - (u.born ?? g.time));
      h += `<div class="stat"><label>Record</label><span>${u.kills || 0} kill${u.kills === 1 ? '' : 's'}${u.razed ? ` · ${u.razed} building${u.razed === 1 ? '' : 's'} razed` : ''} · served ${served < 60 ? 'under a minute' : Math.floor(served / 60) + ' min'}${from ? ` · raised at a ${BUILDINGS[from.kind].label.toLowerCase()}` : ''}</span></div>`;
    }
    return h;
  }
  // living units first raised by building b, best first
  rollOf(b) {
    return this.game.units.filter((u) => u.from === b.id && u.team === b.team && u.hp > 0).sort((a, c) => (c.rank || 0) - (a.rank || 0) || (c.xp || 0) - (a.xp || 0));
  }
  // one chip per person: name, rank chevrons, captaincy, health; click to select them
  rollChips(list, max) {
    if (!list.length) return '';
    const g = this.game, chev = (r) => (r ? '›'.repeat(r) : '');
    const chips = list.slice(0, max).map((u) => {
      const st = UNITS[u.kind], far = u.far ? FARLANDS[u.far] : null, pct = Math.round((u.hp / u.maxHp) * 100);
      const tip = `<b>${esc(u.name || st.label)}</b>${u.captain ? ' · Captain' : ''}<br>${st.label}${g.ranked(u) ? ' · ' + RANKS[u.rank || 0].label : ''}${far ? ' · ' + esc(far.label) : ''}<br>${Math.ceil(u.hp)}/${u.maxHp} health · ${u.kills || 0} kills${u.deeds?.length ? '<br>' + u.deeds.map((d) => DEEDS[d].label).join(', ') : ''}${u.inside ? '<br>Inside' : ''}<br>Click to select.`;
      return `<span class="chip x" data-act="select" data-id="${u.id}" data-tip="${encodeURIComponent(tip)}" style="${pct < 40 ? 'border-color:#c4533a' : ''}">${GLYPH[u.kind]?.length === 1 ? GLYPH[u.kind] : ''} ${esc((u.name || st.label).split(' ')[0])}${u.captain ? ' ⚑' : ''}${far ? ' ✦' : ''} <b style="color:#e8c35a">${chev(u.rank || 0)}</b></span>`;
    }).join('');
    return `<div class="chips">${chips}${list.length > max ? `<span class="chip">+${list.length - max} more</span>` : ''}</div>`;
  }
  rankRow(u) {
    const r = u.rank || 0, nxt = RANKS[r + 1], lo = RANKS[r].xp, pct = nxt ? Math.min(100, (((u.xp || 0) - lo) / (nxt.xp - lo)) * 100) : 100;
    return `<div class="stat" data-tip="${encodeURIComponent(`<b>${RANKS[r].label}</b><br>+${Math.round(RANK_BONUS.dmg * r * 100)}% damage, +${Math.round(RANK_BONUS.hp * r * 100)}% health. Experience comes from wounding and killing foes. A rated soldier on guard counts for ${(1 + RANK_BONUS.guard * r).toFixed(2)} when a keep or village is swaying its neighbours.`)}"><label>Rank</label><span style="color:#e2c15e">${'▲'.repeat(r) || '·'} ${RANKS[r].label}</span><div class="meter"><i class="ore" style="width:${pct}%"></i></div><span class="v">${nxt ? Math.floor(u.xp || 0) + '/' + nxt.xp : 'max'}</span></div>`;
  }
  crewHtml(b) {
    const g = this.game, c = g.crewOf(b);
    if (!c) return '';
    if (!c.n) return `<div class="stat"><label>Diggers</label><span class="need">none: ${c.villages ? 'the villages in reach have no hands to spare' : `no village within ${MINE_JOBS.r} tiles`}</span></div>`;
    const rows = c.list.map((e) => `${e.n} from ${esc(e.v.name)}${e.own ? ' (yours, +' + Math.round((MINE_JOBS.ownBonus - 1) * 100) + '%)' : ''}`).join(', ');
    return `<div class="stat"><label>Diggers</label><span>${c.n}/${MINE_MAX_WORKERS} · yield ×${c.power.toFixed(2)}</span></div><div class="hint">${rows}. Their goodwill drifts to you.</div>`;
  }
  // T12: the great works a met house holds (known to all: they are spoken of; where they stand only if seen)
  worksLine(t) {
    const w = this.game.worksOf(t), ks = WORKS.order.filter((k) => w[k]);
    if (!ks.length) return '';
    return `<div class="dline" data-tip="${encodeURIComponent(`<b>Great works</b><br>${ks.map((k) => `<b>${WORKS[k].label}</b>: ${esc(this.game.workDoes(k)).replace(/your|yours/g, 'theirs')}.`).join('<br>')}<br>Lost with their keep: take or raze it.`)}">${WORK_GLYPH[ks[0]]} Great works: ${ks.map((k) => WORKS[k].label).join(', ')}</div>`;
  }
  // T78: the mercenary company a met house keeps (spoken of, like its works)
  companyLine(t) {
    const ks = this.game.companiesOf(t); if (!ks.length) return '';
    const men = this.game.mercsOf(t).length;
    return `<div class="dline" data-tip="${encodeURIComponent(`<b>Mercenaries</b><br>${ks.map((k) => `<b>The ${MERC[k].label}</b>: ${esc(MERC[k].info)}.`).join('<br>')}<br>Paid dear by the minute: a house that cannot pay them loses them, and to a foe at war with it if one has no company of its own.`)}">${MERC_GLYPH} Mercenaries: the ${ks.map((k) => MERC[k].label).join(', ')} (${men} men)</div>`;
  }
  // T79: buy a foe's company over, on its paymaster's Council card and on any of its men's cards (price, why not, the rule)
  buyRow(t) {
    const g = this.game; if (t === PLAYER || g.rel[PLAYER]?.[t] !== 'war') return '';
    const ks = g.companiesOf(t); if (!ks.length) return '';
    return `<div class="drow">${ks.map((k) => { const c = MERC[k], why = g.buyWhy(PLAYER, k), price = g.buyPrice(k);
      return `<button class="dbtn sm" data-act="buycompany" data-company="${k}" ${why ? 'disabled' : ''} data-tip="${encodeURIComponent(`<b>Buy the ${c.label} over</b><br>${price} coin (${MERC.buy}x their hire) and they turn on ${esc(HOUSES[t].short)} where they stand, paid by you from then on (${MERC.wage}x a soldier's pay). Only a company your eyes have found within ${Math.round(MERC.seen / 60)} minutes; its captains refuse while their paymaster holds ${Math.round(MERC.loyal / 60)} minutes of their wage and they stand within ${MERC.near} tiles of his lands, so catch them on the march or empty his purse first. One company at a time.${why ? `<br><span class="need">${esc(why)}</span>` : ''}`)}">${uiImg('orders', 'merc', MERC_GLYPH, 'tico')} Buy the ${esc(c.label)} (${price}c)</button>`; }).join('')}</div>`;
  }
  // T-159: pay off your own company (on any of its men's cards)
  payoffRow(k) {
    const g = this.game, c = MERC[k]; if (!c) return '';
    const why = g.payoffWhy(PLAYER, k), due = g.payoffDue(PLAYER, k);
    return `<div class="drow"><button class="dbtn sm" data-act="payoff" data-company="${k}" ${why ? 'disabled' : ''} data-tip="${encodeURIComponent(`<b>Pay off the ${c.label}</b><br>${due} coin (a last ${Math.round(MERC.payoff / 60) === 1 ? 'minute' : Math.round(MERC.payoff / 60) + ' minutes'} of their wage) and they march off down the road, their wage off your purse. Better than going broke: unpaid, they would sell their swords to a house at war with you.${why ? `<br><span class="need">${esc(why)}</span>` : ''}`)}">${uiImg('orders', 'merc', MERC_GLYPH, 'tico')} Pay off the ${esc(c.label)} (${due}c)</button></div>`;
  }
  // what a camp's row says it sits before: yours, the nearest foe's building or village at war (by the rules' siegeOf); a rival's, only
  // the town of yours your eyes saw it before (T91's note), never a third house's building under fog (T-177)
  campBefore(c, mine) {
    if (!mine) { const n = this.game.cmem?.[PLAYER]?.[c.id]; return n ? `Siege camp before ${n.before}` : 'Sheltered in camp'; }
    const g = this.game, at = g.siegeOf(c.team, c.x, c.y), known = at && (at.type === 'village' ? g.wasSeen(PLAYER, at.x, at.y) : g.canSee(PLAYER, at.x, at.y) || !g.fogOn || g.mem?.[PLAYER]?.[at.id]);
    return known ? `Siege camp before ${at.name || BUILDINGS[at.kind]?.label || 'the foe'}` : 'Sheltered in camp';
  }
  // T81: winter's cold on a man far from his house's lands (SEASON.field), with why and how to end it
  campLine(u) {
    const c = this.game.campOf(u); if (!c) return '';
    const mine = u.team === PLAYER;
    return `<div class="stat" data-tip="${encodeURIComponent(`<b>Field camp</b><br>Tents of ${mine ? 'your' : 'their'} house within ${CAMP.r} tiles: no cold in winter, and an idle man mends ${CAMP.heal} health a second once ${CAMP.quiet} s clear of a fight. Struck when nobody of ${mine ? 'yours' : 'theirs'} has stood by it for ${CAMP.keep} s.`)}"><label>${CAMP_GLYPH()} Camp</label><span>${esc(this.campBefore(c, mine))}</span></div>`;
  }
  coldLine(u) {
    if (!u.cold) return '';
    const F = SEASON.field, g = this.game, floor = Math.round(F.floor * 100), mine = u.team === PLAYER;
    const tip = `<b>Cold</b><br>Winter in ${esc(g.biomeLabel || 'the valley')} (${esc(g.climate().note)}): ${mine ? 'he stands' : 'they stand'} more than ${F.r} tiles from every building and village of ${mine ? 'your' : 'their'} house and ${mine ? 'loses' : 'lose'} ${(F.hurt * (g.climate().chill ?? 1) * 100).toFixed(1)}% of full health a second, down to ${floor}%.${mine ? ` Bring him home, inside a building, build near him, or make camp (${CAMP.min} fighters together, ${CAMP.cost.wood} timber); spring ends it.`+' A hired company camps in its own tents and does not feel it.' : ''}`;
    return `<div class="stat" data-tip="${encodeURIComponent(tip)}"><label>${COLD_GLYPH()} Cold</label><span class="bad">Far from home in winter: wearing down to ${floor}%</span></div>`;
  }
  // T78: a hired man's contract on his card
  mercLine(u) {
    if (!u.merc || !MERC[u.merc]) return '';
    const c = MERC[u.merc], mine = u.team === PLAYER, wage = WAGE[u.kind] * MERC.wage * 60;
    return `<div class="stat" data-tip="${encodeURIComponent(`<b>The ${c.label}</b><br>${esc(c.info[0].toUpperCase() + c.info.slice(1))}. Hired at a tavern; camps in its own tents (no cottage room).${mine ? ` Each man draws ${MERC.wage}x a soldier's pay. If your purse runs dry they leave at once, and to a house at war with you if they can. A foe at war may buy them over when they stray more than ${MERC.near} tiles from your lands or your purse holds under ${Math.round(MERC.loyal / 60)} minutes of their wage.` : ''}`)}"><label>${MERC_GLYPH} Company</label><span>The ${esc(c.label)}${mine ? ` · ${wage.toFixed(1)} coin a minute` : ''}</span></div>`;
  }
  // T78: the companies for hire at a finished tavern of yours (painted purse mark: ARTREQUIREMENTS priority 42; glyph until then)
  companyPanel(b) {
    const g = this.game; if (b.team !== PLAYER) return '';
    const mine = g.companiesOf(PLAYER), wageNow = g.mercWage(PLAYER) * 60;
    let html = `<div class="ctitle">Mercenary companies${mine.length ? ` · yours cost ${Math.round(wageNow)} coin a minute` : ''}</div><div class="cgrid">`;
    for (const k of MERC.order) {
      const c = MERC[k], held = g.companyHeldBy(k), why = held === PLAYER ? null : g.mercWhy(PLAYER, b, k);
      const n = Object.values(c.mix).reduce((a, x) => a + x, 0), wage = Object.entries(c.mix).reduce((a, [kind, x]) => a + WAGE[kind] * MERC.wage * x, 0) * 60;
      const mix = Object.entries(c.mix).map(([kind, x]) => `${x} ${(x === 1 ? UNITS[kind].label : unitPlural(kind)).toLowerCase()}`).join(', ');
      const sub = held === PLAYER ? 'serving you' : held >= 0 ? (g.known[PLAYER]?.[held] ? `with ${HOUSES[held].short}` : 'hired elsewhere') : `${c.cost}c · ${n} men`;
      html += this.btn('company', { off: !!why || held === PLAYER, cls: held === PLAYER ? 'on' : '', img: uiArt('orders', 'merc'), glyph: MERC_GLYPH, name: c.label, sub, data: { company: k },
        tip: `<b>The ${c.label}</b><br><span class="info">${esc(c.info[0].toUpperCase() + c.info.slice(1))}: ${mix}, Trained, ready at once beside the tavern. They camp in their own tents (no cottage room) and draw about ${Math.round(wage)} coin a minute (${MERC.wage}x a soldier's pay). Unpaid, they leave at once, to a house at war with you if they can. One company at a time; ${Math.round(MERC.cool / 60)} minutes before the next.</span><br><span class="cost">${c.cost} coin</span>${why ? `<br><span class="need">${esc(why)}</span>` : ''}` });
    }
    return html + '</div>';
  }
  // T64: what the player's eyes have seen of house t's army, one line (or a dim one when nothing has been seen)
  seenArmyLine(t) {
    const a = this.game.armySeen(PLAYER, t);
    const tip = encodeURIComponent(`<b>Seen of their army</b><br>The most of each kind your folk, scouts and buildings (and, while an alliance holds, your allies') have had in sight at once, fading over about ${Math.round(ARMY_SEEN.fade / 60)} minutes once out of sight (soldiers inside buildings, scouts, camels and the king not counted). Only what was in sight, yours or an ally's at the time (never what an ally once saw): send a scout, or a spy for the whole roll.<br>Spears stop horse, horse rides down bowmen and siege crews, arrows shoot down foot.`);
    if (!a) return `<div class="dline seenarmy" style="opacity:.7" data-tip="${tip}">${uiImg('marks', 'seen', '👁', 'tico')} Seen of their army: nothing yet. Scout them (a scout's Explore) to learn their mix.</div>`;
    const ago = a.ago < 5 ? 'in sight now' : a.ago < 90 ? `${Math.round(a.ago)} s ago` : `${Math.round(a.ago / 60)} min ago`;
    const parts = ARMY_SEEN.classes.filter((k) => a[k] > 0).map((k) => `<b>${a[k]}</b> ${a[k] === 1 && k === 'siege' ? 'siege engine' : a[k] === 1 && k === 'bow' ? 'bowman' : CLASS_WORD[k]}`);
    const ans = a.top ? ` · <span class="counter">mostly ${CLASS_WORD[a.top]}: answer with ${answerTo(a.top).join(' or ').toLowerCase()}</span>` : '';
    return `<div class="dline seenarmy" data-tip="${tip}">${uiImg('marks', 'seen', '👁', 'tico')} Seen of their army <small>(${ago})</small>: ${parts.join(', ')}${ans}</div>`;
  }
  chainLine(b) {
    const g = this.game, d = g.districtAt(PLAYER, b.x, b.y), m = g.nearestMarket(PLAYER, b.x, b.y, DISTRICT.r);
    if (b.kind === 'mine') return d ? `<div class="hint">Ore flows to your market ${Math.round(Math.hypot(b.x - m.x, b.y - m.y))} tiles away. Its community of ${d.score}/4 speeds the haul by <b>+${8 * d.score}%</b>. A foundry beside it turns ore into steel and ware.</div>` : `<div class="hint">No market of yours within ${DISTRICT.r} tiles: ore reaches your stores slowly. Raise a market and a foundry beside it.</div>`;
    if (b.kind === 'foundry') return d ? `<div class="hint">In a community of ${d.score}/4: this foundry works at <b>×${(0.8 + 0.15 * d.score + (d.links.supply > 0 ? 0.3 : 0)).toFixed(2)}</b>${d.links.supply > 0 ? '' : ' (a mine, farm or mill beside it adds +0.30)'}.</div>` : `<div class="hint">Alone: no market within ${DISTRICT.r} tiles, so it works at ×${DISTRICT.lone}. Build it beside a market and a mine.</div>`;
    return '';
  }
  marketPanel(b) {
    const g = this.game, shelf = b.stock || {}, any = ALL_GOODS.some((k) => (shelf[k] || 0) >= 1);
    let html = this.districtHtml(b) + `<div class="tentwrap"><div class="tcol"><div class="ctitle">Treaties (houses you have met)</div>${this.treatyRows()}<div class="hint">Trade treaties let your camels use their markets.</div></div>`;
    html += `<div class="tcol"><div class="ctitle">Shelf (fed by mines, foundries, farms, mills and warehouses within ${MARKET_RADIUS} tiles)</div>${any ? this.goodChips(shelf, '', null, SHELF_CAP) : '<div class="hint">Empty: raise a mine, foundry, farm or warehouse near this market.</div>'}`;
    const me = g.players[PLAYER], sellable = ALL_GOODS.filter((k) => k !== 'gold' && (me[k] || 0) >= 1);
    html += `<div class="ctitle">Sell from your stockpile (click = 20) · price falls as you sell</div>${sellable.length ? `<div class="goods sellrow">${sellable.map((k) => `<span class="gchip" data-act="sell" data-good="${k}" data-tip="${encodeURIComponent(`<b>Sell ${GOOD_LABEL[k]}</b><br>${g.sellPrice(b, k).toFixed(2)} coin each now (worth ${(RES_VALUE[k] / RES_VALUE.gold).toFixed(1)}).<br>Caravans to a distant market or village fetch more.`)}">${dot(k)}${GOOD_LABEL[k]} ${Math.floor(me[k])} · ${g.sellPrice(b, k).toFixed(1)}c</span>`).join('')}</div>` : '<div class="hint">Nothing in the stockpile worth selling yet. Mines and foundries fill it.</div>'}`;
    html += `<div class="hint">Train a <b>camel</b>, select it, then click markets (or use the loop buttons): it circles them for ever. Trade so far: <b>+${Math.floor(me.tradeEarned || 0)} coin</b> over ${me.trips || 0} trips.</div></div></div>`;
    return html;
  }
  // a market that is not the camel's own base: what is on its shelf, what a camel could earn there per trip, and a camel to send
  tradeBoard(t) {
    const g = this.game;
    if (t.type === 'village') return `<div class="hint">Camels trade only with markets. Raise a market near this village and its folk become customers.</div>`;
    const chk = g.canDeal(PLAYER, t);
    const name = chk.own ? 'Your market' : `${HOUSES[t.team].short}'s market`;
    let html = `<div class="ctitle">${esc(name)} · goods and what a camel earns here</div>`;
    if (!chk.ok) return html + `<div class="hint">${esc(chk.reason)} Open the diplomacy panel (click their house at the top) to propose a trade treaty.</div>`;
    const have = ALL_GOODS.filter((k) => k !== 'gold' && g.stockOf(t, k) >= 1);
    html += `<div class="hint">${chk.own ? 'A camel moves goods here from where they are plentiful; townsfolk pay for what is scarce.' : `Coin in their purse: <b>${g.availFor(t, 'gold')}</b>.`} ${have.length ? 'On the shelf:' : 'The shelf is empty.'}</div>`;
    if (have.length) html += `<div class="goods">${have.map((k) => `<span class="gchip" data-tip="${encodeURIComponent(`<b>${GOOD_LABEL[k]}</b><br>Pays ${g.priceAt(t, k).toFixed(1)} each (worth ${RES_VALUE[k]})`)}">${dot(k)}${GOOD_LABEL[k]} ${g.stockOf(t, k)} · ${g.priceAt(t, k).toFixed(1)}</span>`).join('')}</div>`;
    const camels = g.units.filter((u) => u.team === PLAYER && u.kind === 'camel' && u.hp > 0);
    html += `<div class="ctitle">Send a camel (it keeps up to ${ROUTE_STOPS} markets on a loop)</div>`;
    if (!camels.length) return html + `<div class="hint">Train a camel at one of your markets first.</div>`;
    const busy = (u) => (u.route?.stops?.length ? 1 : 0);
    const rows = camels.slice().sort((a, b) => busy(a) - busy(b) || Math.hypot(a.x - t.x, a.y - t.y) - Math.hypot(b.x - t.x, b.y - t.y)).slice(0, 9);
    html += `<div class="cgrid">${rows.map((u) => {
      const home = g.routeHome(u), on = u.route?.stops?.includes(t.id), full = !on && (u.route?.stops?.length || 0) >= ROUTE_STOPS;
      const isHome = home && home.id === t.id, q = home && !isHome ? g.quoteStop(home, t) : null;
      const sub = on ? 'on its loop · click to remove' : isHome ? 'its home market' : full ? `already has ${ROUTE_STOPS} markets` : q && q.n >= 1 ? (chk.own ? 'moves goods here' : `+${Math.floor(q.profit)} coin a trip`) : 'little to carry yet';
      return this.btn('routecamel', { glyph: '🐪', art: 'camel', name: esc(u.name?.split(' ')[0] || 'Camel'), sub, off: isHome || full, data: { id: u.id }, tip: `<b>${esc(u.name || 'Camel')}</b><br>${on ? 'Click to take this market off its loop.' : 'Adds this market to its loop: home shelf, here, home, next market, home... until stopped.'}${u.route?.stops?.length ? `<br>${u.route.stops.length} market${u.route.stops.length > 1 ? 's' : ''} on its loop now.` : ''}` });
    }).join('')}</div>`;
    return html;
  }
  standingsHtml() {
    const g = this.game, rows = g.standings();
    const best = (k) => Math.max(...rows.map((r) => r[k]));
    const cell = (r, k, f = (x) => x) => `<td class="${r[k] === best(k) && r[k] > 0 ? 'lead' : ''}">${f(r[k])}</td>`;
    return `<table class="stand"><tr><th></th><th>Money</th><th>Land</th><th>Folk</th><th>Army</th><th>Science</th><th>Loyalty</th></tr>${rows.map((r) => `<tr class="${r.team === PLAYER ? 'me' : ''} ${r.alive ? '' : 'fallen'}"><td style="color:${HOUSES[r.team].accent}">${esc(HOUSES[r.team].short)}</td>${cell(r, 'money')}${cell(r, 'land')}${cell(r, 'pop')}${cell(r, 'army')}${cell(r, 'sci')}${cell(r, 'loyalty', (x) => x + '%')}</tr>`).join('')}</table>`;
  }
  // a camel's loop: its markets, what each leg is worth, what it is doing now, and how to change the route
  camelPanel(us) {
    const g = this.game, u = us[0], single = us.length === 1, r = u.route, circ = g.circuitOf(u), stops = circ.slice(1);
    const home = circ[0], total = g.goodsTotal(u), kinds = (items) => Object.entries(items || {}).filter(([, n]) => n >= 1).map(([k, n]) => `${Math.round(n)} ${GOOD_LABEL[k].toLowerCase()}`).join(', ');
    let html = `<div class="ctitle">${single ? esc(u.name || 'Camel') : us.length + ' camels'} · loop of ${stops.length}/${ROUTE_STOPS} markets${single ? ` · carrying ${Math.floor(total)}/${CAMEL_CAP}${u.cargo?.gold ? ` + ${Math.floor(u.cargo.gold)} coin` : ''}` : ''}</div>`;
    if (!home) html += `<div class="hint">Raise a market first: a camel works out of one of yours.</div>`;
    else html += `<div class="hint">Starts and ends at <b>${esc(HOUSES[PLAYER].short)}'s market</b> (${Math.round(Math.hypot(u.x - home.x, u.y - home.y))} tiles away). It never stops: at each market it unloads, loads for the next, and trades both ways with treaty partners.</div>`;
    html += `<div class="cgrid c4">${this.btn('routeauto', { glyph: '⟲', name: 'All my markets', data: { mode: 'own' }, tip: '<b>Loop all my markets</b><br>The camel circles every market you own, nearest first, moving goods from where mines, foundries and warehouses stock them to where they are scarce. Townsfolk pay for what arrives.' })}${this.btn('routeauto', { glyph: '⇄', name: 'Trade partners', data: { mode: 'partners' }, tip: '<b>Loop to trade partners</b><br>The camel runs between your market and the best treaty-partner markets, selling your goods for coin and buying their cheap goods to bring home.' })}${stops.length ? this.btn('stopgo', { glyph: '■', name: 'Stop loop', tip: '<b>Stop loop</b><br>Finish up and come home; clears every stop.' }) : ''}</div>`;
    if (stops.length) {
      html += `<div class="stoplist">${stops.map((m, i) => {
        const prev = circ[i], q = g.legQuote(PLAYER, prev, m, 100), own = m.team === PLAYER, here = single && r.i === i + 1;
        return `<div class="stoprow ${here ? 'cur' : ''}"><span class="sn">${i + 1}. ${esc(g.stopName(m))}</span><span class="st">${q.n >= 1 ? (q.profit >= 1 ? `${own ? 'carries' : 'sells'} ~${Math.round(q.profit)} coin/trip` : `moves ${q.n} goods, little coin`) : 'little to carry yet'}</span><button class="cbtn mini" data-act="routestop" data-market="${m.id}" data-tip="${encodeURIComponent('<b>Remove this stop</b>')}">×</button></div>`;
      }).join('')}</div>`;
      if (single) {
        const dest = circ[r.i], leg = r.leg && r.leg.to === dest?.id ? r.leg : null;
        html += this.routeBook(r);
        if (r.dry) html += `<div class="cgrid c4">${this.bestLoopBtn(u)}</div>`;   // T87
        html += `<div class="hint">${r.laps || 0} laps, <b>+${Math.floor(r.earned)} coin</b> from trade. ${u.task.stage === 'dwell' ? 'Trading at the market.' : `On its way to <b>${dest ? esc(g.stopName(dest)) : 'a market'}</b>.`} ${leg && leg.n >= 1 ? `Carrying ${esc(kinds(leg.items))}${leg.profit >= 1 ? `, about +${Math.round(leg.profit)} coin` : ''}.` : 'Nothing worth carrying on this leg yet; it keeps walking the loop and will pick up goods as shelves fill.'}</div>`;
      }
    }
    html += stops.length < ROUTE_STOPS ? `<div class="hint">Or <b>click a market</b> on the map to add it to the loop (yours, or a treaty partner's). Click one of its stops again to remove it.</div>` : `<div class="hint">The loop is full (${ROUTE_STOPS} markets). Click a stop's × to swap one.</div>`;
    return html;
  }
  // a route's book (T80): the coin and goods of its last laps, newest last, and why it is dry when it is
  routeBook(r) {
    const h = r?.hist || [];
    if (!h.length) return `<div class="hint routebook">No lap finished yet: the coin of each lap shows here once it is home again.</div>`;
    const mix = (m) => Object.entries(m || {}).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => `${n} ${GOOD_LABEL[k].toLowerCase()}`).join(', ');
    const laps = h.map((l) => `<b class="${l.coin < ROUTE.dry ? 'pidle' : 'lup'}">+${Math.floor(l.coin)}</b>`).join(' · '), last = h[h.length - 1];
    return `<div class="hint routebook${r.dry ? ' dry' : ''}" data-tip="${encodeURIComponent(`<b>The route's book</b><br>Coin earned on each of the last ${h.length} lap${h.length > 1 ? 's' : ''} (home, every stop, home again), oldest first.${last.goods ? `<br>Last lap moved ${last.goods} goods: ${mix(last.mix)}.` : ''}`)}">Last laps: ${laps} coin${last.goods ? `, ${last.goods} goods the last` : ''}.${r.dry ? ` <b class="pidle">Dry: ${esc(r.dry)}.</b>` : ''}</div>`;
  }
  // Try the best loop (T87): the loop the rivals' treasurer would choose for this dry camel today, quoted in the tooltip, or why not
  bestLoopTip(u) {
    const g = this.game, wait = ROUTE.reroute - (g.time - (u.rerouteAt ?? -1e9));
    if (wait > 0) return { off: true, sub: `again in ${Math.ceil(wait)} s`, tip: `<b>Try the best loop</b><br>Weighed ${Math.round(ROUTE.reroute - wait)} s ago; shelves and purses move slowly, so it can be weighed again in ${Math.ceil(wait)} s.` };
    const b = g.bestLoop(u), now = `This loop quotes about +${Math.floor(b.cur)} coin a lap today.`;
    if (!b.stops) return { off: false, sub: 'nothing better yet', tip: `<b>Try the best loop</b><br>${now}<br>Nothing better today: ${esc(b.why)}.` };
    return { off: false, sub: `+${Math.floor(b.q)} a lap`, tip: `<b>Try the best loop</b><br>${now}<br>Best today: <b>${esc(g.loopName(b.stops, u.team))}</b>, about <b>+${Math.floor(b.q)} coin a lap</b> by the same quotes the camel loads by.<br>The rival treasurers make the same choice for their dry loops.` };
  }
  bestLoopBtn(u) {
    const o = this.bestLoopTip(u);
    return this.btn('routebest', { glyph: '⟳', art: 'coin', name: 'Try the best loop', sub: o.sub, off: o.off, tip: o.tip });
  }
  pullText(v) {
    const g = this.game, pulls = g.pullsFor(v);
    const parts = pulls.map((p, t) => [t, p]).filter(([, p]) => p > 0.02).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([t, p]) => `<b style="color:${HOUSES[t].accent}">${esc(HOUSES[t].short)}</b> ${p.toFixed(1)}`);
    return parts.length ? parts.join(' · ') : 'none: no castle, temple, tavern or market near';
  }
  villageActs(v) {
    const g = this.game, mine = v.owner === PLAYER;
    const spies = g.units.filter((u) => u.team === PLAYER && u.kind === 'spy' && u.hp > 0).length, recs = g.units.filter((u) => u.team === PLAYER && u.kind === 'recruit' && u.hp > 0).length;
    const army = g.militaryOf(PLAYER).length, camels = g.units.filter((u) => u.team === PLAYER && u.kind === 'camel' && u.hp > 0).length;
    let html = `<div class="ctitle">Options</div><div class="cgrid">`;
    html += this.btn('keephere', { glyph: '♚', art: 'keep', name: 'Raise keep', sub: costShort(BUILDINGS.keep.cost), off: !g.canAfford(PLAYER, BUILDINGS.keep.cost), tip: '<b>Raise a keep beside it</b><br>A keep with soldiers inside sways this village (and draws it from a rival). Then garrison it.' });
    if (mine) {
      html += this.btn('entervillage', { glyph: '⇥', name: 'Garrison', off: !army, tip: '<b>Garrison</b><br>Sends idle soldiers inside (max 8).' });
      const free = Math.floor(v.pop) - DRAFT.minLeft, room = g.popCap(PLAYER) + 1 - g.popUsed(PLAYER), food = g.players[PLAYER].food;
      html += this.btn('draft', { glyph: GLYPH.serf, art: 'serf', name: 'Serf', sub: SETTLE_FOOD + 'g', data: { role: 'serf', n: 1 }, off: free < 1 || room < 1 || food < SETTLE_FOOD, tip: `<b>Draft a serf</b><br>One villager becomes a serf of yours (${SETTLE_FOOD} grain). Serfs gather and build.` });
      html += this.btn('draft', { glyph: GLYPH.serf, art: 'serf', name: 'Serfs ×5', sub: SETTLE_FOOD * 5 + 'g', data: { role: 'serf', n: 5 }, off: free < 1 || room < 1 || food < SETTLE_FOOD, tip: `<b>Draft serfs</b><br>Up to five villagers leave as serfs (${SETTLE_FOOD} grain each). They regrow while the village has grain.` });
      html += this.feedBtn(v);
      if (v.need?.kind === 'feast') html += this.needFeastBtn(v);   // (T56)
      { const wait = Math.max(0, Math.ceil((v.armAt ?? -1e9) + DRAFT.armEvery - g.time)); html += this.btn('draft', { glyph: '⚔', art: 'recruit', name: 'Arm villager', sub: wait ? `${wait}s` : `${DRAFT.soldierFood}g`, data: { role: 'soldier', n: 1 }, off: free < 1 || room < 1 || food < DRAFT.soldierFood || wait > 0, tip: `<b>Arm a villager</b><br>One villager takes up a spear: a recruit who fights at about a quarter of a footman's strength. A village can arm one every ${DRAFT.armEvery}s. For real soldiers train them at a barracks, or put recruits in a keep and drill them.<br><span class="cost">${DRAFT.soldierFood} grain</span>` }); }
    } else {
      html += this.btn('sendspy', { glyph: GLYPH.spy, art: 'spy', name: 'Send spy', off: !spies, sub: spies ? `${spies} ready` : 'need a spy', tip: `<b>Send a spy</b><br>Sways loyalty without a fight. Spies can be caught.${spies ? '' : `<br><span class="need">Hire a recruit at a tavern, select it, press Become spy (${SPY_FEE} coin).</span>`}` });
      html += this.btn('sendarmy', { glyph: '⚔', name: 'Send army', off: !army, sub: army ? `${army} soldiers` : '', tip: '<b>Sack</b><br>Sends every soldier to attack. Protection must reach zero.' });
    }
    return html + `</div>`;
  }

  // a village that asks for a feast (T56): hold it at your keep nearest the village, as the keep's own Feast button does
  needFeastBtn(v) {
    const g = this.game, k = g.feastKeepFor(PLAYER, v), why = k ? g.feastWhy(PLAYER, k) : `No finished keep of yours within ${FEAST.r} tiles of ${v.name}.`;
    return this.btn('vfeast', { off: !!why, cls: why ? '' : 'warnb', img: uiArt('orders', 'feast'), glyph: '🍖', name: 'Feast', sub: why || !k ? '' : `${g.feastCost(PLAYER, k)} grain`, tip: `<b>Feast for ${esc(v.name)}</b><br>${esc(v.name)} asks for a feast to mark the victory nearby. Holds one at your nearest keep, as its Feast button does: every village of yours within ${FEAST.r} tiles of the keep rejoices.${why ? `<br><span class="need">${esc(why)}</span>` : ''}` });
  }
  // what a village of yours asks for (T56), on its card
  needRow(v) {
    const g = this.game, n = v.need; if (!n || v.owner !== PLAYER) return '';
    const left = Math.max(0, Math.ceil(n.until - g.time));
    return `<div class="stat" title="${esc(`Met in time: +${NEED.gain} loyalty. Left unanswered: -${NEED.loss}.`)}"><label>Asks</label><span class="need">${uiImg('marks', 'need', '❕', 'tico')} ${esc(g.needWords(v))} ${esc(g.needHow(v))} ${left} s left.</span></div>`;
  }
  // Send grain (T53): carted from your stockpile into this village's store
  feedBtn(v) {
    const g = this.game, why = g.feedWhy(PLAYER, v), n = g.feedAmount(PLAYER, v), hungry = g.villageHungry(v);
    const from = g.feedFrom(PLAYER, v), fd = from ? Math.round(Math.hypot(from.x - v.x, from.y - v.y)) : 0, fromTxt = !from ? '' : from.type === 'village' ? (from.id === v.id ? 'from your hall here' : `from your seat at ${esc(from.name)}, ${fd} tiles away`) : `from your ${BUILDINGS[from.kind].label.toLowerCase()} ${fd} tiles away`;
    return this.btn('feed', { off: !!why, cls: hungry && !why ? 'warnb' : '', img: uiArt('orders', 'feed'), glyph: '🌾', name: 'Send grain', sub: why ? '' : `${n} grain`, tip: `<b>Send grain</b><br>Carts up to ${FEED.amount} grain ${fromTxt || 'from your seat or a keep, market or warehouse of yours'} into ${esc(v.name)}'s store (it holds up to ${FEED.cap}). A fed village grows; a dry one starves and shrinks. The panel gives the grain in store and how long it lasts.${why ? `<br><span class="need">${esc(why)}</span>` : ''}` });
  }

  // serfs: one set of job buttons for the whole group, and a row for each serf with its own
  serfPanel(serfs, stop = '', hint = '') {   // (T34: Stop beside the jobs, the one hint above the per-serf rows, a lone serf's task in the title)
    const job = (j, glyph, label, id, tip) => `<button class="cbtn mini" data-act="serfjob" data-job="${j}" ${id != null ? `data-id="${id}"` : ''} data-tip="${encodeURIComponent(tip)}">${glyph} ${label}</button>`;
    let html = `<div class="ctitle">Serfs (${serfs.length})${serfs.length === 1 ? ` · <span class="stask">${esc(serfs[0].name || 'Serf')}: <b>${esc(this.taskText(serfs[0]))}</b></span>` : ''}</div><div class="serfjobs">${job('wood', '🪓', 'Cut timber', null, '<b>Cut timber</b><br>Each selected serf walks to the nearest tree on your ground and starts felling.')}${job('food', '🫐', 'Pick berries', null, '<b>Pick berries</b><br>Each selected serf goes to the nearest berry bush on your ground.')}${job('home', '⌂', 'Go home', null, '<b>Go home</b><br>Each selected serf walks back to the nearest village of yours and goes inside.')}${stop}</div>${hint}`;
    if (serfs.length > 1) html += serfs.slice(0, 10).map((u) => `<div class="serfrow"><span class="sn">${esc(u.name || 'Serf')}</span><span class="st">${esc(this.taskText(u))}</span>${job('wood', '🪓', '', u.id, '<b>Cut timber</b>')}${job('home', '⌂', '', u.id, '<b>Go home</b>')}</div>`).join('') + (serfs.length > 10 ? `<div class="hint">…and ${serfs.length - 10} more.</div>` : '');
    return html;
  }

  renderCmd() {
    const g = this.game, s = this.sel;
    let html = '';
    const us = this.selUnits().filter((u) => u.team === PLAYER);
    const ent = this.selEntity();
    if (s.type === 'units' && us.length) {
      const gridFirst = us.some((u) => u.kind === 'serf') && !us.some((u) => g.fighter(u) || u.kind === 'king');
      if (gridFirst) html += this.buildGrid();   // (T34: soldiers who can build get the grid last, under their orders, so a laptop's HUD shows the orders first)
      const kn = (id) => (this.gridKeys ? '' : keyName(this.kmap[id]));   // (the key each order is bound to now, T03; with Grid keys on, the key in the corner says it)
      const serfsOnly = us.every((u) => u.kind === 'serf');   // (T34: a serf's orders fit the HUD at 1366x768: Stop rides in the jobs row, one hint)
      if (us.some((u) => u.kind === 'serf')) html += this.serfPanel(us.filter((u) => u.kind === 'serf'), serfsOnly ? `<button class="cbtn mini" data-act="stop" data-tip="${encodeURIComponent(`<b>Stop</b> ${this.gridKeys ? '' : `(${kn('stop')})`}<br>Halt and hold position.`)}">${uiArt('orders', 'stop') ? `<img class="mico" src="${uiArt('orders', 'stop')}" alt="" draggable="false">` : '■'} Stop</button>` : '', `<div class="hint">Right-click: a <b>mine</b> to dig, timber, berries or gold to gather, a site to build (<b>Shift</b> queues more), a keep or your village to go inside.</div>`);
      if (!serfsOnly) html += `<div class="cgrid c4" style="margin-top:6px">${this.btn('stop', { img: uiArt('orders', 'stop'), glyph: '■', name: 'Stop', sub: kn('stop'), tip: `<b>Stop</b> ${this.gridKeys ? '' : `(${kn('stop')})`}<br>Halt and hold position.`, cls: '' })}${us.some((u) => g.fighter(u)) ? this.btn('amove', { img: uiArt('orders', 'amove'), glyph: '⚔', name: 'Attack-move', sub: kn('amove'), cls: this.amove ? 'on' : '', tip: `<b>Attack-move</b> (${this.gridKeys ? '' : `${kn('amove')}, or `}Ctrl+right-click)`+'<br>Click the ground: they march there and fight every foe they meet on the way. Hold <b>Shift</b> to add more legs.' }) : ''}${us.some((u) => g.fighter(u)) ? this.btn('patrol', { img: uiArt('orders', 'patrol'), glyph: '⟲', name: 'Patrol', sub: kn('patrol'), cls: this.patrolArm ? 'on' : '', tip: `<b>Patrol</b> ${this.gridKeys ? '' : `(${kn('patrol')})`}`+'<br>Click the ground: they walk there and back for ever, fighting every foe they meet and walking on. Hold <b>Shift</b> to add more posts to the round. Any other order ends it.' }) : ''}${us.some((u) => u.kind === 'scout') ? this.btn('explore', { img: uiArt('orders', 'explore'), glyph: '🧭', name: 'Explore', sub: kn('explore'), cls: us.filter((u) => u.kind === 'scout').every((u) => u.task.type === 'explore') ? 'on' : '', tip: `<b>Explore</b> ${this.gridKeys ? '' : `(${kn('explore')})`}`+'<br>Scouts ride off on their own to the nearest ground you have not seen, then the next, keeping clear of foes, until nothing is left. Any other order ends it.' }) : ''}${us.some((u) => g.fighter(u)) ? this.btn('charge', { img: uiArt('orders', 'charge'), glyph: '⚑', name: 'Attack', sub: kn('charge'), cls: '', tip: `<b>Attack</b> ${this.gridKeys ? '' : `(${kn('charge')})`}`+'<br>Fall on the nearest foe in sight: soldiers first, then their buildings, then a village of a house you are at war with.' }) : ''}${us.some((u) => g.fighter(u) || u.kind === 'king') ? this.btn('retreat', { img: uiArt('orders', 'retreat'), glyph: '↩', name: 'Retreat', sub: kn('retreat'), cls: '', tip: `<b>Retreat</b> ${this.gridKeys ? '' : `(${kn('retreat')})`}`+`<br>Off the field to your nearest keep, even out of a fight. <span class='need'>If ${routWords().min} of them (or your king) were fighting, it is a rout: every village of yours loses ${routWords().share} of its loyalty, slow to come back for ${routWords().mins}, and the other houses smell weakness.</span> Men steadied by the king's war cry leave with no rout.` }) : ''}${this.captainBtn(us)}${this.warCryBtn(us)}${this.campBtn(us)}</div>`;
      if (us.some((u) => g.fighter(u))) html += `<div class="hint"><b>Shift</b>+right-click adds waypoints to a march; a group keeps to its slowest member's pace.</div>`;
      if (us.some((u) => g.fighter(u) || u.kind === 'king')) html += this.stanceGrid(us);
      const marchers = us.filter((u) => u.kind !== 'camel');
      if (marchers.length > 1 && marchers.some((u) => g.fighter(u) || u.kind === 'king')) html += this.formationGrid(marchers);
      if (us.some((u) => u.kind === 'spy' && u.team === PLAYER)) html += this.disguiseGrid(us.filter((u) => u.kind === 'spy'));
      if (us.some((u) => u.kind === 'camel')) html += this.camelPanel(us.filter((u) => u.kind === 'camel'));
      if (us.some((u) => u.kind === 'recruit')) html += `<div class="ctitle">Role</div><div class="cgrid c4">${this.btn('spy', { glyph: GLYPH.spy, art: 'spy', name: 'Become spy', sub: SPY_FEE + 'c', off: g.players[PLAYER].gold < SPY_FEE, tip: `<b>Become a spy</b><br>${SPY_FEE} coin. Spies right-click an independent or rival village to sway its loyalty (and can be caught).` })}</div><div class="hint">Or right-click a keep to garrison, then drill into a soldier.</div>`;
      if (!us.some((u) => u.kind === 'serf' || u.kind === 'camel' || u.kind === 'recruit')) {
        const sp = us.some((u) => u.kind === 'spy');
        html += `<div class="hint">Right-click: <b>move</b>, <b>attack</b> a foe, <b>sack</b> a village${sp ? ', or send the <b>spy</b> in to turn its loyalty' : ''}. Right-click your own <b>keep, tower, barracks</b> or a village you hold to go <b>inside</b>${sp ? ' (a spy keeps <b>watch</b> there)' : ''}. Attacking a house at peace declares war. <b>${keyName(this.kmap.amove)}</b> then a click (or Ctrl+right-click) <b>attack-moves</b>.</div>`;
      }
      if (!gridFirst && us.some((u) => u.kind === 'serf' || BUILDERS[u.kind])) html += this.buildGrid();
    } else if (ent && ent.type === 'building' && ent.team === PLAYER) {
      if (ent.built < 1) html = `<div class="hint">Under construction. Select serfs and right-click this building to help raise it.</div><div class="cgrid" style="margin-top:6px">${this.btn('demolish', { glyph: '✕', name: 'Cancel site', sub: `${Math.round(DEMOLISH.site * 100)}% back`, cls: this.demoArm === ent.id ? 'on' : '', tip: `<b>Cancel the site</b><br>Click twice. ${Math.round(DEMOLISH.site * 100)}% of the cost comes back.` })}</div>`;
      else {
        html += this.trainGrid(ent);
        if (ent.kind === 'market') html += this.marketPanel(ent);
        if (ent.kind === 'tavern' && ent.roster) html += this.rosterPanel(ent);
        if (ent.kind === 'tavern' && ent.built >= 1) html += this.companyPanel(ent);
        if (ent.kind === 'academy') html += this.researchPanel();
        if (ent.kind === 'armoury') html += this.armouryPanel(ent);
        { const roll = this.rollOf(ent); if (roll.length > 1) html += `<div class="cgrid" style="margin-top:6px">${this.btn('selroll', { glyph: '☰', name: 'Select roll', sub: `${roll.filter((u) => !u.inside).length} outside`, tip: '<b>Select the muster roll</b><br>Selects everyone raised here who is out in the field.' })}</div>`; }
        if (ent.kind === 'keep') html += this.keepPanel(ent);
        else if (GARRISON[ent.kind] && ent.garrison.length) html += `<div class="cgrid" style="margin-top:6px">${this.btn('leave', { glyph: '⇥', name: 'Leave', tip: '<b>Leave</b><br>Everyone steps out.' })}</div>`;
        if (ent.kind === 'mine') html += `<div class="hint">Local villagers dig for you: no villages in reach means no workers. Your own villages work harder. Ore goes straight into your stockpile.</div>`;
        if (ent.kind === 'mine' || ent.kind === 'foundry') html += this.chainLine(ent);
        if (ent.kind === 'warehouse') { const st = Object.entries(ent.stock || {}).filter(([, n]) => n >= 1); html += `<div class="hint">Holds what the markets within ${MARKET_RADIUS} tiles cannot shelve, and refills them as they empty: ${st.length ? st.map(([k, n]) => `<b>${Math.floor(n)}</b> ${GOOD_LABEL[k].toLowerCase()}`).join(', ') : 'empty so far'} (up to ${WAREHOUSE_CAP} of each).</div>`; }
        if (ent.kind === 'foundry') html += `<div class="hint">Smelts on its own from your stockpile: <b>iron + coal → steel</b> (forges turn it into arms), <b>copper + coal → fine ware</b> (content villages). Sell the surplus through a market's camels.</div>`;
        if (ent.kind === 'keep') html += this.buildGrid();
        if (!html) html = `<div class="hint">${esc(BUILDINGS[ent.kind].info)}</div>`;
        else if (Object.values(UNITS).some((u) => u.from.includes(ent.kind))) html += `<div class="hint">Right-click the field to set a <b>rally point</b>; on a resource, new serfs gather it.</div>`;
        html += `<div class="cgrid" style="margin-top:6px">${ent.hp < ent.maxHp ? this.btn('repair', { img: uiArt('orders', 'repair'), glyph: '🔨', name: 'Repair', sub: `${Math.round((100 * ent.hp) / ent.maxHp)}%`, tip: `<b>Repair</b><br>Sends the nearest four serfs to mend it. Repairs cost half the price of the health put back, paid as they work (grain, timber, coin or stone as the building needs). You can also select serfs and right-click it.` }) : ''}${this.btn('demolish', { glyph: '⚒', name: 'Pull down', sub: `${Math.round(DEMOLISH.built * 100)}% back`, cls: this.demoArm === ent.id ? 'on' : '', tip: `<b>Pull down</b><br>Click twice. Those inside step out and ${Math.round(DEMOLISH.built * 100)}% of its cost comes back. A keep or temple pulled down stops swaying the villages around it.` })}</div>`;
      }
    } else if (ent && ent.type === 'village') {
      html = this.villageActs(ent) + this.tradeBoard(ent) + `<div class="hint">${ent.owner === PLAYER ? 'Yours: right-click with soldiers to garrison. Select a keep and right-click it to <b>levy</b> villagers.' : 'Win it by <b>sack</b> (soldiers), <b>influence</b> (a keep with soldiers inside, plus a temple, tavern or market near it) or a <b>spy</b>.'}</div>`;
    } else if (ent && ent.type === 'building') {
      const army = g.militaryOf(PLAYER).length;
      html = `<div class="ctitle">Options</div><div class="cgrid">${this.btn('sendarmyb', { glyph: '⚔', name: 'Attack', off: !army, sub: army ? `${army} soldiers` : '', tip: '<b>Attack</b><br>Sends every soldier at it. Or select units and right-click it (rams are best against walls).' })}${ent.team >= 0 && ent.team !== PLAYER ? this.btn('council', { glyph: '⚜', name: 'Council', data: { team: ent.team }, tip: '<b>Council of Houses</b><br>Everything about this house and every dealing with it.' }) : ''}</div>${ent.kind === 'market' ? this.tradeBoard(ent) : ''}<div class="hint">${esc(HOUSES[ent.team].name)} building. Select units and right-click it to attack.</div>`;
    } else if (s.type === 'units' && this.selUnits().length) {
      const t = this.selUnits()[0].team;
      html = `<div class="ctitle">${esc(HOUSES[t].name)}</div><div class="cgrid">${this.btn('council', { glyph: '⚜', name: 'Council', data: { team: t }, tip: `<b>Council of Houses</b><br>Their strength, wealth and temper, and every dealing with them: peace, trade, alliance, gifts, war.` })}</div>` + (t >= 0 && t !== PLAYER ? this.seenArmyLine(t) : '');
    } else if (s.type === 'node' && g.resources[s.id]) {
      const n = g.resources[s.id], mined = MINEABLE.includes(n.kind), hasMine = mined && g.buildings.some((b) => b.kind === 'mine' && b.hp > 0 && b.nodeIds?.includes(n.id));
      html = `<div class="ctitle">Options</div><div class="cgrid">${mined && !hasMine ? this.btn('minehere', { glyph: '⛏', art: 'mine', name: 'Build mine', sub: costShort(BUILDINGS.mine.cost), off: !g.canAfford(PLAYER, BUILDINGS.mine.cost), tip: `<b>Mine</b><br>Raised beside the deposit; then assign serfs. <span class="cost">${costText(BUILDINGS.mine.cost, g.players[PLAYER])}</span>` }) : ''}${!mined ? this.btn('gathernode', { glyph: '⚒', name: 'Gather', sub: '4 idle serfs', tip: '<b>Gather</b><br>Sends up to four idle serfs.' }) : ''}</div><div class="hint">${mined ? (hasMine ? 'A mine stands here: select it to send diggers.' : 'Ore needs a <b>Mine</b>. Once built, serfs dig it into your stockpile.') : 'Select serfs and right-click to gather.'}</div>`;
    } else {
      html = `<div class="hint">Press <b>${keyName(this.kmap.hall)}</b> for your home village: <b>draft serfs</b> and <b>raise buildings</b>. Right-click timber, berries or gold with serfs to gather. <b>${keyName(this.kmap.campaign)}</b> opens the campaign map.</div>`;
    }
    if (html !== this.sigCmd) { this.sigCmd = html; $('cmdPanel').innerHTML = packWords(html, PLAYER); this.labelGrid(); }
  }
  // Grid keys: give each button of the card its key and show it in the corner. Per-person buttons (a serf's row) are left out.
  // A fighting card keeps AoE IV's rows: orders on Q W E R (Stop, Attack-move, Attack, Retreat), stances on A S D F, formations on
  // Z X C V; anything else (captain, disguise, the build menu) takes the Shift page. When the build menu leads a card with no stances
  // (serfs), every building keeps its own key, and the keys of those still locked are kept free for them.
  labelGrid() {
    this.gridMap = [];
    if (!this.gridKeys) return;
    const bs = [...$('cmdPanel').querySelectorAll('.cbtn:not([data-id])')];
    const fight = bs.some((b) => b.dataset.act === 'stance'), lead = !fight && bs[0]?.dataset.slot != null;
    const ORDER = ['stop', 'amove', 'charge', 'retreat'];
    const own = (b) => {
      if (fight) { const d = b.dataset; return ORDER.includes(d.act) ? ORDER.indexOf(d.act) : d.act === 'stance' ? 4 + STANCES.indexOf(d.stance) : d.act === 'formation' ? 8 + FORMATIONS.indexOf(d.form ?? d.formation) : null; }
      return lead && b.dataset.slot != null ? +b.dataset.slot : null;
    };
    const slots = assignGrid(bs.map(own), fight ? [...Array(12).keys()] : lead ? BUILD_ORDER_UI.map((_, i) => i) : []);
    bs.forEach((b, i) => { const sl = slots[i]; if (sl < 0) return; this.gridMap[sl] = b; b.insertAdjacentHTML('beforeend', `<span class="hk">${gridLabel(sl)}</span>`); });
  }
  gridBtn(slot) { const b = slot >= 0 ? this.gridMap[slot] : null; return b && b.isConnected ? b : null; }
  setGridKeys(on) {
    this.gridKeys = !!on;
    if (!saveGrid(this.keyStore, this.gridKeys)) this.toast('Could not remember that in this browser; it lasts until you close the tab.', 'warn');
    this.applyKeys();
    this.toast(this.gridKeys ? 'Grid keys on: Q W E R / A S D F / Z X C V press the command card by place (Shift for the second page); the arrows pan.' : 'Grid keys off.', 'info');
  }

  // ------------------------------------------------------------ screens: menu, campaign, end
  buildMenu() {
    const cfg = this.cfg;
    const seg = $('mHouses');
    const refreshSeg = () => seg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', +b.dataset.n === cfg.houses));
    seg.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      cfg.houses = +b.dataset.n; refreshSeg(); this.keepSetup();
      if (!this.started) this.onReroll?.({ seed: this.game.seed, houses: cfg.houses }); // pre-match: preview updates at once
      else this.toast(`${cfg.houses} houses from the next New Valley.`, 'info');
      this.refreshMenu();
    });
    const dseg = $('mDiff');
    const refreshDiff = () => dseg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.d === cfg.diff));
    dseg.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      cfg.diff = b.dataset.d; refreshDiff(); this.keepSetup();
      if (!this.started) this.onReroll?.({ seed: this.game.seed, houses: cfg.houses }); else this.toast(`${b.textContent} from the next New Valley.`, 'info');
    });
    refreshDiff();
    const pseg = $('mPeople');
    const refreshPeople = () => pseg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.p === cfg.people));
    pseg.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      cfg.people = b.dataset.p; refreshPeople(); try { localStorage.setItem('auld.people', cfg.people); } catch {}
      if (!this.started) { this.onReroll?.({ seed: this.game.seed, houses: cfg.houses }); this.refreshMenu(); } else this.toast(`${b.textContent} from the next New Valley.`, 'info');
    });
    refreshPeople();
    if ($('buildTag')) $('buildTag').textContent = 'build ' + (window.__BUILD || '?') + ' · graphics ' + ['Low', 'Medium', 'High'][gfx.q];
    const gseg = $('mGfx');
    const showGfx = () => gseg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', +b.dataset.q === gfx.q));
    showGfx();
    gseg.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; setQuality(+b.dataset.q); showGfx(); if ($('buildTag')) $('buildTag').textContent = 'build ' + (window.__BUILD || '?') + ' · graphics ' + ['Low', 'Medium', 'High'][gfx.q]; this.toast(['Low', 'Medium', 'High'][gfx.q] + ' graphics.', 'info'); });
    const sseg = $('mSize');
    const curSize = Object.keys(MAP_SIZES).find((k) => MAP_SIZES[k] === this.game.W) || 'standard';
    sseg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.s === curSize));
    sseg.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b || b.dataset.s === curSize) return;
      if (this.started && !confirm('Changing the board size restarts the game (save first with F5 if you want to keep it). Continue?')) return;
      try { localStorage.setItem('auld-world.mapsize', b.dataset.s); } catch (err) { this.toast('Could not remember the size here.', 'warn'); return; }
      location.reload();
    });
    $('mBegin').onclick = () => this.closeMenu();
    if ($('mTutor')) $('mTutor').onclick = () => this.startTutorial();
    if ($('mDaily')) $('mDaily').onclick = () => this.startDaily();
    $('mBack').onclick = () => this.showMain();
    $('hContinue').onclick = () => this.closeMenu();
    // sound: browsers only start audio after a click or key, so unlock on the first one
    const wake = () => { unlock(); window.removeEventListener('pointerdown', wake, true); window.removeEventListener('keydown', wake, true); };
    window.addEventListener('pointerdown', wake, true); window.addEventListener('keydown', wake, true);
    document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('button')) play('click'); });
    const sliders = { sMaster: 'master', sMusic: 'music', sSfx: 'sfx' };
    for (const [id, k] of Object.entries(sliders)) { const el = $(id); if (!el) continue; el.value = Math.round(settings[k] * 100); el.oninput = () => { unlock(); setVolume(k, el.value / 100); if (k === 'sfx') play('coin'); }; }
    const syncMute = () => { $('btnSound').textContent = settings.muted ? 'Sound off' : 'Sound on'; if ($('sMute')) $('sMute').checked = settings.muted; };
    $('btnSound').onclick = () => { unlock(); setMuted(!settings.muted); syncMute(); };
    if ($('sMute')) $('sMute').onchange = () => { setMuted($('sMute').checked); syncMute(); };
    syncMute();
    // objectives: on for new players, off once hidden (remembered)
    try { this.objHidden = localStorage.getItem('auld-world.objectives') === 'off'; } catch { this.objHidden = false; }
    this.objCollapsed = false;
    // damage numbers over a fight: off unless chosen (remembered)
    try { this.idleSound = localStorage.getItem('auld-world.idlechime') !== 'off'; } catch { this.idleSound = true; }   // (T52: on unless switched off)
    if ($('sIdle')) { $('sIdle').checked = this.idleSound; $('sIdle').onchange = () => { this.idleSound = $('sIdle').checked; try { localStorage.setItem('auld-world.idlechime', this.idleSound ? 'on' : 'off'); } catch { /* private window */ } if (this.idleSound) { unlock(); play('idle'); } }; }
    try { this.tipsOn = localStorage.getItem('auld-world.tipson') !== 'off'; } catch { this.tipsOn = true; }   // (T58: on unless switched off)
    if ($('sTips')) { $('sTips').checked = this.tipsOn; $('sTips').onchange = () => this.setTips($('sTips').checked); }
    if ($('sTipsAgain')) $('sTipsAgain').onclick = () => { this.tipSeen.clear(); saveSeen(this.keyStore, this.tipSeen); this.setTips(true); this.toast('Every tip will show again the next time it applies.', 'info'); };
    $('bcard')?.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.act === 'bgo') this.r.centerOn(+b.dataset.x, +b.dataset.y); else this.hideBattle(); });
    $('ftip')?.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.act === 'tipoff') { this.setTips(false); this.toast('Tips off. Turn them back on under Options.', 'info'); } this.hideTip(); });
    try { this.dmgNums = localStorage.getItem('auld-world.dmgnums') === 'on'; } catch { this.dmgNums = false; }
    if ($('sDmg')) { $('sDmg').checked = this.dmgNums; $('sDmg').onchange = () => { this.dmgNums = $('sDmg').checked; try { localStorage.setItem('auld-world.dmgnums', this.dmgNums ? 'on' : 'off'); } catch { /* private window */ } }; }
    if ($('sObj')) { $('sObj').checked = !this.objHidden; $('sObj').onchange = () => { this.objHidden = !$('sObj').checked; this.objKey = ''; try { localStorage.setItem('auld-world.objectives', this.objHidden ? 'off' : 'on'); } catch { /* private window */ } }; }
    $('objectives').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-act]'); if (!b) return;
      if (b.dataset.act === 'objcollapse') { this.objCollapsed = !this.objCollapsed; this.objKey = ''; this.objT = 0; }
      if (b.dataset.act.startsWith('tut')) this.tutorAct(b.dataset.act);
      if (b.dataset.act === 'objhide') { this.objHidden = true; if ($('sObj')) $('sObj').checked = false; try { localStorage.setItem('auld-world.objectives', 'off'); } catch { /* ignore */ } this.toast('Objectives hidden. Turn them back on under Options.', 'info'); $('objectives').classList.add('hidden'); }
    });
    // Options > Keys (T03): every command's key, rebound by clicking it and pressing the new key; kept in the browser
    if ($('kShow')) $('kShow').onclick = () => { const g = $('keyGrid'); g.classList.toggle('hidden'); $('kShow').textContent = g.classList.contains('hidden') ? 'Change keys' : 'Hide keys'; this.rebinding = null; this.renderKeys(); };
    if ($('kGrid')) { $('kGrid').checked = this.gridKeys; $('kGrid').onchange = () => this.setGridKeys($('kGrid').checked); }
    if ($('kReset')) $('kReset').onclick = () => { this.kmap = defaultKeys(); this.rebinding = null; saveKeys(this.keyStore, this.kmap); this.applyKeys(); this.toast('Keys back to their defaults.', 'info'); };
    if ($('keyGrid')) $('keyGrid').addEventListener('click', (e) => { const b = e.target.closest('button[data-key]'); if (!b) return; this.rebinding = this.rebinding === b.dataset.key ? null : b.dataset.key; this.renderKeys(); });
    this.applyKeys();
    $('sbSave').onclick = () => this.saveGame();
    $('sbLoad').onclick = () => this.loadGame();
    $('sbAuto').onclick = () => this.loadGame('auto');
    // T89: five named slots, the autosave, and saves to and from a file
    if ($('sbSlots')) $('sbSlots').onclick = () => this.toggleSaves();
    if ($('savepanel')) $('savepanel').addEventListener('click', (e) => { const b = e.target.closest('button[data-sv]'); if (b) this.saveAct(b.dataset.sv, b.dataset.slot); });
    if ($('svFile')) $('svFile').onchange = () => { const f = $('svFile').files?.[0]; $('svFile').value = ''; if (f) this.importFile(f); };
    window.addEventListener('visibilitychange', () => { if (document.hidden) { this.lastAuto = -999; this.autoSave(); } });
    window.addEventListener('pagehide', () => { this.lastAuto = -999; this.autoSave(); });
    this.refreshSaveBar();
    $('hNew').onclick = () => this.newValley();
    $('hMap').onclick = () => { this.closeMenu(true); this.toggleCampaign(); };
    $('hSkirmish').onclick = () => this.showSetup();
    $('hOptions').onclick = () => this.showSetup();
    $('hQuit').onclick = () => { $('quit').classList.remove('hidden'); };
    const splash = $('splash'), leave = () => { if (splash.classList.contains('gone')) return; splash.classList.add('gone'); setTimeout(() => splash.classList.add('hidden'), 650); $('mainmenu').classList.remove('hidden'); };
    splash.addEventListener('click', leave);
    window.addEventListener('keydown', () => { if (!splash.classList.contains('hidden')) leave(); }, true);
    if (new URLSearchParams(location.search).get('start') === '1') { splash.classList.add('hidden'); }
    $('mNew').onclick = () => this.newValley();
    $('mRestart').onclick = () => { if (this.started && !this.game.outcome && !confirm('Restart this valley from the first minute? The match in progress ends (save first with F5 if you want to keep it).')) return; this.rematch(); };   // (T101: after Keep looking the end card's Rematch is gone; this is the way back to it)
    $('mMap').onclick = () => { this.closeMenu(true); this.toggleCampaign(); };
    $('mQuit').onclick = () => { $('quit').classList.remove('hidden'); };
    $('mFog').onchange = (e) => { cfg.fog = e.target.checked; this.game.setFog(cfg.fog); this.mini.t = 0; this.keepSetup(); };
    // T74: Reset setup puts houses, difficulty, every tier, the handicap, the fog and your people back to the defaults and forgets them
    if ($('mReset')) $('mReset').onclick = () => {
      Object.assign(cfg, { ...SETUP_DEFAULTS, levels: [], people: 'random' }); clearSetup(this.setupStore());
      refreshSeg(); refreshDiff(); refreshPeople();
      this.game.setFog(cfg.fog); this.mini.t = 0;   // the fog box acts at once, as its own click does
      if (!this.started) { this.onReroll?.({ seed: this.game.seed, houses: cfg.houses }); this.toast('Setup back to the defaults: 8 houses, Mid, every rival at the match level, a fair start, fog on, a random people.', 'info'); }
      else this.toast('Setup back to the defaults from the next New Valley.', 'info');
      this.refreshMenu();
    };
    $('mSeedGo').onclick = () => { const v = parseInt($('mSeed').value, 10); if (v > 0) { this.onReroll?.({ seed: v, houses: cfg.houses }); this.started = false; this.refreshMenu(); } };
    $('crests').addEventListener('click', (e) => { const b = e.target.closest('button.lvlb'); if (b) this.cycleSeatLevel(+b.dataset.seat); });
    refreshSeg();
  }
  refreshMenu() {
    const g = this.game;
    $('mSeed').value = g.seed; $('mSeedShow').textContent = g.daily ? `${g.seed} (daily valley, ${dayLabel(g.daily.day)})` : g.seed;
    $('mBegin').textContent = this.started ? 'Resume the Valley' : 'Begin the Valley';
    $('mRestart').classList.toggle('hidden', !this.started);
    if ($('mDailyNote')) $('mDailyNote').textContent = dailyNote(loadDaily(this.setupStore()), dayKey());   // T08
    $('mFog').checked = !!g._fog;   // the real setting (the title view lifts fog for display only)
    $('mHouses').querySelectorAll('button').forEach((b) => b.classList.toggle('on', +b.dataset.n === this.cfg.houses));
    $('mDiff').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.d === this.cfg.diff));
    drawVale($('vale'), g, { fog: false });
    const box = $('crests'); box.innerHTML = '';
    for (let i = 0; i < MAX_HOUSES; i++) {
      const d = document.createElement('div'); d.className = 'crestcard' + (i < g.houses ? '' : ' off');
      d.innerHTML = `<canvas width="44" height="48"></canvas><b>${esc(HOUSES[i].short)}</b><i>${i === 0 ? 'You' : 'Rival'} · ${HOUSES[i].color}</i>${i < g.houses ? this.seatLevelBtn(i) : ''}`;
      box.appendChild(d); drawCrest(d.querySelector('canvas').getContext('2d'), 22, 24, 40, i);
    }
  }
  // T60: under each seat's crest in Skirmish setup, a button that cycles that rival's tier (Match, then Easy, Mid, Hard) or the player's
  // handicap (Fair, Rich start, Lean start); a change re-deals the valley on the same seed before the match, else from the next New Valley
  seatLevelBtn(i) {
    const cfg = this.cfg;
    if (i === PLAYER) { const h = HANDICAP[cfg.handicap] ? cfg.handicap : 'fair', H = HANDICAP[h]; return `<button class="lvlb${h !== 'fair' ? ' set' : ''}" data-seat="${i}" data-tip="${encodeURIComponent(`<b>Your handicap: ${H.label}</b><br>${h === 'fair' ? 'The usual start for the difficulty.' : `Start with ${Math.round(H.start * 100)}% of the usual stores; every coin you earn x${H.earn}.`}<br>Click to change: Fair, Rich start (for a learner), Lean start (for a veteran).`)}">${esc(H.label)}</button>`; }
    const k = LEVEL_KEYS.includes(cfg.levels?.[i]) ? cfg.levels[i] : null, lab = k ? DIFFICULTY[k].label : `Match (${DIFFICULTY[cfg.diff]?.label || 'Mid'})`;
    return `<button class="lvlb${k ? ' set lvl-' + k : ''}" data-seat="${i}" data-tip="${encodeURIComponent(`<b>This rival plays at ${k ? DIFFICULTY[k].label : 'the match difficulty'}</b><br>Click to cycle: Match, Easy, Mid, Hard. Fight one strong and one weak house, or any mix.`)}">${esc(lab)}</button>`;
  }
  cycleSeatLevel(i) {
    const cfg = this.cfg;
    if (i === PLAYER) { const ks = Object.keys(HANDICAP); cfg.handicap = ks[(ks.indexOf(cfg.handicap) + 1) % ks.length] || 'fair'; }
    else { const ks = [null, ...LEVEL_KEYS]; cfg.levels = cfg.levels || []; cfg.levels[i] = ks[(ks.indexOf(cfg.levels[i] ?? null) + 1) % ks.length]; }
    this.keepSetup();
    if (!this.started) this.onReroll?.({ seed: this.game.seed, houses: cfg.houses });
    else this.toast(`${i === PLAYER ? 'Your handicap' : HOUSES[i].name + "'s level"} applies from the next New Valley.`, 'info');
    this.refreshMenu();
  }
  // T74: the Skirmish setup is kept in the browser after every change (js/setup.js); a refusal is said once a session, never thrown
  setupStore() { try { return globalThis.localStorage || null; } catch { return null; } }
  keepSetup() { if (!saveSetup(this.setupStore(), this.cfg) && !this.setupWarned) { this.setupWarned = true; this.toast('Could not remember the setup in this browser; it lasts until you close the tab.', 'warn'); } }
  openMenu() { this.menuOpen = true; this.setPaused(false); this.refreshMenu(); this.showMain(); $('campaign').classList.add('hidden'); this.campaignOpen = false; }
  // ------------------------------------------------------------ guided objectives
  renderObjectives() {
    const el = $('objectives'); if (!el) return;
    const show = this.started && !this.menuOpen && !this.game.outcome && this.cfg.objectives !== false && !this.objHidden;
    if (!show) { el.classList.add('hidden'); return; }
    this.objT = (this.objT || 0) - 1; if (this.objT > 0) return; this.objT = 20;   // re-evaluate a few times a second
    if (this.game.tutorial && !this.game.tutorial.done) return this.renderLessons(el);
    const p = progress(this.game), key = p.index + ':' + this.objCollapsed;
    if (key === this.objKey) { el.classList.remove('hidden'); return; }
    this.objKey = key;
    if (this.objPrev != null && p.index > this.objPrev) { this.toast(`Done: ${p.steps[this.objPrev]?.title}. Next: ${p.step.title}.`, 'good'); play('ready'); }
    this.objPrev = p.index;
    el.classList.remove('hidden');
    el.innerHTML = `<div class="ohead"><b>Objective ${p.index + 1}/${p.total}</b><span><button data-act="objcollapse" title="Fold">${this.objCollapsed ? '+' : '-'}</button><button data-act="objhide" title="Hide objectives (turn back on in Options)">x</button></span></div>`
      + `<div class="otitle">${esc(p.step.title)}</div>` + (this.objCollapsed ? '' : `<div class="ohint">${esc(fillKeys(p.step.hint, this.kmap))}</div><div class="osteps">${p.steps.map((s) => `<i class="${s.done ? 'on' : ''}" title="${esc(s.title)}"></i>`).join('')}</div>`);
  }

  // ------------------------------------------------------------ the tutorial's coach (T04): one lesson at a time, checked as you play
  tutorContext() {
    const g = this.game, c = lessonContext(g, this.sel), cam = this.r.cam;
    if (!this.tutCam) this.tutCam = { x: cam.x, y: cam.y };
    c.panned = Math.hypot(cam.x - this.tutCam.x, cam.y - this.tutCam.y) > 6;
    c.council = !!this.tutCouncil; c.serfs0 = this.tutSerfs0 ?? 3;
    return c;
  }
  renderLessons(el) {
    const g = this.game, at = lessonAt(g, this.tutorContext());
    if (at.index > (g.tutorial.step | 0)) this.host.send({ type: 'tutor', step: at.index });
    if (at.done) {
      this.host.send({ type: 'tutor', done: true });
      this.toast('The lessons are done. The rival houses wake now: build up, guard your king and end their lines. The objectives panel guides you on.', 'good'); play('ready');
      this.objKey = ''; this.objPrev = null; return;
    }
    const key = 'T' + at.index + ':' + this.objCollapsed;
    if (key === this.objKey) { el.classList.remove('hidden'); return; }
    this.objKey = key;
    if (this.objPrev != null && at.index > this.objPrev) { this.toast(`Well done: ${LESSONS[at.index - 1].title}. Next: ${at.step.title}.`, 'good'); play('ready'); }
    this.objPrev = at.index;
    el.classList.remove('hidden');
    const where = lessonTarget(g, at.step);
    el.innerHTML = `<div class="ohead"><b>Lesson ${at.index + 1}/${at.total}</b><span><button data-act="objcollapse" title="Fold">${this.objCollapsed ? '+' : '-'}</button></span></div>`
      + `<div class="otitle">${uiImg('portraits', 'steward', '', 'tport')}${esc(at.step.title)}</div>` + (this.objCollapsed ? '' : `<div class="ohint">${esc(fillKeys(lessonHint(g, at.step), this.kmap))}</div>`
      + `<div class="obtns">${where ? '<button data-act="tutshow" title="Centre the view on it">Show me</button>' : ''}<button data-act="tutskip" title="Count this lesson as done">Skip</button><button data-act="tutleave" title="End the lessons: the rivals stop holding back and the match goes on">Leave tutorial</button></div>`
      + `<div class="osteps">${LESSONS.map((s, k) => `<i class="${k < at.index ? 'on' : ''}" title="${esc(s.title)}"></i>`).join('')}</div>`
      + `<div class="onote">${g.tutorial.foe != null && g.rel[PLAYER][g.tutorial.foe] === 'war' ? `You are at war with ${esc(g.players[g.tutorial.foe].name)}; the other houses keep the peace until the lessons end.` : 'The rival houses keep the peace with you until the lessons end.'}</div>`);
  }
  tutorAct(act) {
    const g = this.game; if (!g.tutorial || g.tutorial.done) return;
    const at = lessonAt(g, this.tutorContext());
    if (act === 'tutshow') {
      const t = lessonTarget(g, at.step); if (!t) return;
      this.r.centerOn(t.x, t.y);
      if (t.type === 'village') this.sel = { type: 'village', ids: [], id: t.id };
      else if (t.type === 'building' && t.team === PLAYER) this.sel = { type: 'building', ids: [], id: t.id };
      else if (t.type === 'unit' && t.team === PLAYER && at.step.id !== 'select' && at.step.id !== 'king') this.sel = { type: 'units', ids: [t.id], id: null };   // (never a rival's man)
    }
    if (act === 'tutskip') this.host.send({ type: 'tutor', step: at.index + 1 });
    if (act === 'tutleave') { this.host.send({ type: 'tutor', done: true }); this.toast('Tutorial left. The rival houses no longer hold back.', 'info'); }
    this.objKey = ''; this.objT = 0;
  }

  // ------------------------------------------------------------ save / load
  saveGame(slot = lastSlot(), quiet = false) {
    const g = this.game;
    if (!this.started || g.outcome) { if (!quiet) this.toast('There is no game in progress to save.', 'warn'); return false; }
    const data = { ...g.serialize(), groups: this.groups };   // (the control groups ride along with the match)
    const r = writeSave(slot, data);
    if (r.ok) { setLastSlot(slot); this.autoWarned = false; if (!quiet) this.toast(`Game saved to ${slotLabel(slot)}.`, 'good'); }
    else if (!quiet) {   // T89: a refused save says so on screen and hands over the file instead (before, only the console heard of it)
      const filed = downloadSave(data);
      this.toast(`Could not save to ${slotLabel(slot)}: ${r.why}.${filed ? ' The game was saved to a file instead (Load from file under All saves brings it back).' : ''}`, 'warn');
    } else if (!this.autoWarned) { this.autoWarned = true; this.toast(`The autosave failed: ${r.why}. Use Save to file under Menu > All saves to keep this match.`, 'warn'); }
    this.refreshSaveBar();
    return r.ok;
  }
  loadGame(slot = lastSlot()) {
    const d = readSave(slot);
    if (!d) { this.toast(`No saved game in ${slotLabel(slot)} yet.`, 'warn'); return false; }
    if (!this.loadData(d)) return false;
    setLastSlot(slot); this.toast(`Game loaded from ${slotLabel(slot)}.`, 'good');
    return true;
  }
  // Hands a save to the Game; a save the Game cannot take leaves the match in progress as it was (T-173).
  loadData(d) {
    const why = checkSave(d);
    if (why) { this.toast(why, 'warn'); return false; }
    const back = this.started && !this.game.outcome ? { ...this.game.serialize(), groups: this.groups } : null;
    try { this.onLoad(d); } catch (e) {
      console.error('[auld-world] load failed', e);
      let kept = false; if (back) try { this.onLoad(back); this.groups = cleanGroups(back.groups); kept = true; } catch (e2) { console.error('[auld-world] could not go back', e2); }
      this.toast('That save could not be loaded: ' + e.message + (kept ? ' The match in progress goes on.' : ''), 'warn'); return false;
    }
    this.groups = cleanGroups(d.groups); this.sigGroups = '';
    this.started = true; this.firstFocus = true; this.toggleSaves(false); this.closeMenu();
    return true;
  }
  importFile(file) {
    if (file.size > 64 * 1024 * 1024) return void this.toast('That file is too large to be an Auld World save.', 'warn');
    const rd = new FileReader();
    rd.onload = () => { const r = parseFile(String(rd.result || '')); if (r.why) return void this.toast(r.why, 'warn'); if (this.loadData(r.data)) this.toast(`Game loaded from ${file.name}.`, 'good'); };
    rd.onerror = () => this.toast('That file could not be read.', 'warn');
    rd.readAsText(file);
  }
  exportFile() {
    const g = this.game;
    if (!this.started || g.outcome) return void this.toast('There is no game in progress to save.', 'warn');
    this.toast(downloadSave({ ...g.serialize(), groups: this.groups }) ? 'Game saved to a file (see your downloads).' : 'Could not write the file.', 'good');
  }
  autoSave() {
    if (!this.started || this.game.outcome || this.menuOpen) return;
    if (this.game.time - (this.lastAuto ?? -999) < 90) return;
    this.lastAuto = this.game.time; this.saveGame('auto', true);
  }
  saveLine(slot) { const i = saveInfo(slot); return i ? `${i.house ? esc(i.house) : 'A house'}${i.people ? ` (${esc(i.people)})` : ''} · minute ${i.minutes} · ${i.houses} houses${i.tutorial ? ' · tutorial' : ''} · ${ago(i.saved)}` : ''; }
  refreshSaveBar() {
    const bar = $('savebar'); if (!bar) return;
    const last = lastSlot(), li = saveInfo(last), ai = saveInfo('auto');
    $('sbInfo').textContent = `${slotLabel(last)}: ${li ? `${li.minutes} min played, ${ago(li.saved)}` : 'empty'}  |  Autosave: ${ai ? `${ai.minutes} min played, ${ago(ai.saved)}` : 'empty'}`;
    $('sbSave').disabled = !this.started || !!this.game.outcome;
    $('sbSave').textContent = `Save to ${slotLabel(last)} (F5)`; $('sbLoad').textContent = `Load ${slotLabel(last)} (F9)`;
    $('sbLoad').disabled = !li; $('sbAuto').disabled = !ai;
    if (this.savesOpen) this.renderSaves();
  }
  toggleSaves(on = !this.savesOpen) {
    this.savesOpen = !!on; const el = $('savepanel'); if (!el) return;
    el.classList.toggle('hidden', !on); if (!on) return;
    this.renderSaves();
    const bar = $('savebar')?.getBoundingClientRect(), top = bar && bar.height ? bar.top : window.innerHeight * 0.9;   // (above the save bar, however it wraps)
    el.style.bottom = Math.round(window.innerHeight - top + 8) + 'px'; el.style.maxHeight = Math.max(160, Math.round(top - 16)) + 'px';
  }
  renderSaves() {
    const el = $('svRows'); if (!el) return;
    const can = this.started && !this.game.outcome, last = lastSlot();
    el.innerHTML = [...MANUAL, 'auto'].map((s) => { const line = this.saveLine(s);
      return `<div class="svrow${s === last ? ' last' : ''}" data-slot="${s}"><b>${slotLabel(s)}</b><span class="svinfo">${line || '<i>empty</i>'}</span>` +
        (s === 'auto' ? '<button disabled title="The game saves here by itself every 90 seconds of play">Saves itself</button>' : `<button data-sv="save" data-slot="${s}"${can ? '' : ' disabled'}>Save here</button>`) +
        `<button data-sv="load" data-slot="${s}"${line ? '' : ' disabled'}>Load</button><button data-sv="del" data-slot="${s}"${line ? '' : ' disabled'} title="Delete this save">×</button></div>`; }).join('');
    $('svExport').disabled = !can;
  }
  saveAct(act, slot) {
    if (act === 'close') return this.toggleSaves(false);
    if (act === 'export') return this.exportFile();
    if (act === 'import') return void $('svFile')?.click();
    const info = saveInfo(slot);
    if (act === 'save') { if (info && slot !== lastSlot() && !confirm(`Overwrite ${slotLabel(slot)} (${info.house}, minute ${info.minutes})?`)) return; this.saveGame(slot); }
    if (act === 'load') { if (this.started && !this.game.outcome && !confirm(`Load ${slotLabel(slot)}? The match in progress ends unless it is saved.`)) return; this.loadGame(slot); }
    if (act === 'del') { if (!info || !confirm(`Delete the save in ${slotLabel(slot)}?`)) return; clearSave(slot); this.toast(`${slotLabel(slot)} is empty now.`, 'info'); }
    this.refreshSaveBar(); this.renderSaves();
  }
  showMain() { this.refreshSaveBar(); $('menu').classList.add('hidden'); $('mainmenu').classList.remove('hidden'); }
  showSetup() { this.toggleSaves(false); $('mainmenu').classList.add('hidden'); $('menu').classList.remove('hidden'); this.refreshMenu(); }
  closeMenu(keepStarted) { this.toggleSaves(false); this.menuOpen = false; this.started = true; $('menu').classList.add('hidden'); $('mainmenu').classList.add('hidden'); if (!this.firstFocus) { this.focusHall(); this.firstFocus = true; } }
  startDaily() {   // T08: today's valley, dealt the same for every player; the menu's own setup is left as it was for the next New Valley
    if (this.started && !this.game.outcome && !confirm("Start today's daily valley? The match in progress ends (save first with F5 if you want to keep it).")) return;
    this.onDaily?.();
    this.started = false; this.firstFocus = false; this.refreshMenu(); this.closeMenu();
    $('end').classList.add('hidden');
    const d = this.game.daily?.day || dayKey();
    this.toast(`Daily valley, ${dayLabel(d)}: ${this.game.houses} houses on the small board, Mid. End every rival line; your best time is kept. Lifting the fog takes the match off the day's board.`, 'info');
  }
  // T08: the end card's line for a daily valley, booking the result in the browser once a match (a save of an ended match is not booked twice)
  dailyEnd() {
    const g = this.game, dl = g.daily; if (!dl) return '';
    const store = this.setupStore(), won = g.outcome?.result === 'victory';
    if (dl.fogLifted) return `Daily valley, ${dayLabel(dl.day)}: the fog was lifted, so this match is not on the day's board.`;
    let rec, newBest = false;
    if (!dl.booked) { dl.booked = true; const r = recordDaily(store, dl.day, won ? 'victory' : 'defeat', g.time); rec = r.rec; newBest = won && r.newBest; if (!r.kept) return `Daily valley, ${dayLabel(dl.day)}: this browser would not keep the result.`; }
    else rec = loadDaily(store)[dl.day] || { wins: 0, falls: 0, best: null };
    const tries = rec.wins + rec.falls, streak = dailyStreak(loadDaily(store), dl.day);
    const best = rec.best != null ? (newBest ? `a new best for the day: ${dayClock(rec.best)}` : `your best for the day: ${dayClock(rec.best)}`) : 'not yet conquered';
    const mk = uiArt('marks', 'daily');   // (ARTREQUIREMENTS priority 49; plain text until painted and listed in UI_KEYS.marks)
    return `${mk ? `<img class="dailymk" src="${mk}" alt="">` : ''}<b>Daily valley, ${esc(dayLabel(dl.day))}</b>: ${won ? 'conquered' : 'fallen'}; ${best} (${tries} ${tries === 1 ? 'try' : 'tries'})${streak > 1 ? ` · ${streak} days in a row won` : ''}.`;
  }
  startTutorial() {   // T04: a fixed small match on Easy with three houses; the rivals keep a truce until the lessons end
    if (this.started && !this.game.outcome && !confirm('Start the tutorial? The match in progress ends (save first with F5 if you want to keep it).')) return;
    this.onTutorial?.();
    this.started = false; this.firstFocus = false; this.objHidden = false; this.objCollapsed = false; this.closeMenu();
    $('end').classList.add('hidden');
  }
  newValley() {
    const seed = $('mSeedLock').checked ? this.game.seed : undefined;
    this.onReroll?.({ seed, houses: this.cfg.houses });
    this.started = false; this.firstFocus = false; this.refreshMenu(); this.closeMenu();
    $('end').classList.add('hidden');
  }
  rematch() {   // T101: the same ground, houses, tiers, handicap and people again; the menu's setup is left as the player set it
    const tut = !!this.game.tutorial;
    this.onRematch?.();
    this.started = false; this.firstFocus = false; if (tut) { this.objHidden = false; this.objCollapsed = false; }   // (the lessons show their objectives, as Tutorial does)
    this.refreshMenu(); this.closeMenu();
    $('end').classList.add('hidden');
    this.toast(tut ? 'The tutorial again, from the first lesson.' : `Rematch: valley ${this.game.seed}, the same houses and ground${this.game.daily ? ` (the daily valley of ${dayLabel(this.game.daily.day)}; this try counts for that day)` : ''}.`, 'info');
  }
  toggleCampaign() { this.campaignOpen ? this.closeCampaign() : this.openCampaign(); }
  openCampaign() { if (this.menuOpen && !this.started) return; this.campaignOpen = true; this.menuOpen = false; $('menu').classList.add('hidden'); $('mainmenu').classList.add('hidden'); $('campaign').classList.remove('hidden'); this.drawCampaign(); }
  closeCampaign() { this.campaignOpen = false; $('campaign').classList.add('hidden'); }
  drawCampaign() {
    const r = this.r;
    drawVale($('campaignCanvas'), this.game, { fog: true, poly: r.viewPoly(), labels: true });
  }
  showEnd() {
    this.endShown = true;
    const o = this.game.outcome;
    $('endTitle').textContent = o.result === 'victory' ? 'The valley is yours.' : 'Your house has fallen.';
    $('endText').textContent = o.reason + ` (${Math.floor(this.game.time / 60)} min ${Math.floor(this.game.time % 60)} s)`;
    // a short chronicle: what happened and, after a fall, one thing to try next time (a bare "you lost" gave no reason to try again: playtest 2026-10-14)
    const g = this.game, p = g.players[PLAYER], by = p.lineEndedBy, standing = g.players.filter((q) => q.team !== PLAYER && q.alive).length;
    const lines = [
      by != null && by >= 0 && by !== PLAYER ? `Your line was ended by ${esc(g.players[by].name)}.` : '',
      `Kings lost: ${p.kingsLost || 0} · villages held: ${g.villagesOf(PLAYER).length} · coin earned: ${Math.round(p.earnedTotal || 0)} · rival houses standing: ${standing} of ${g.players.length - 1}`,
      this.dailyEnd(),
      o.result === 'victory' ? '' : '<i>Next time: rival houses demand tribute from about minute 7 and march on the weak. Train soldiers early, and when raiders come, put your king inside a keep or your village.</i>',
    ].filter(Boolean);
    let ch = $('endChron'); if (!ch) { ch = document.createElement('p'); ch.id = 'endChron'; ch.className = 'chron'; $('endText').after(ch); }
    ch.innerHTML = lines.join('<br>');
    $('end').classList.remove('hidden');
  }
}
