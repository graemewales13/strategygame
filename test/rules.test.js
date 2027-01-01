// Tests for ratings, kings and diplomacy. Fast: `node test/rules.test.js` (part of `npm test`).
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { HOUSES, MAP_W, MAP_SIZES } from '../js/config.js';
import { Game } from '../js/game.js';
import { makeCamps as aiMakeCamps, reachForWork, breakSiege, guardShrines, comeUnbidden, fetchRelics, clearOutlaws as aiClearOutlaws } from '../js/ai.js';
import { outlawTip, outlawWords, outlawRule } from '../js/outlaws.js';
import { shrineRows, shrineWords, shrineTip, relicRows, relicWords, relicTip, relicLine, relicRule } from '../js/shrines.js';
import { treasury, huntGoal, updateAI, findSpot, townBell, patrolBounds, exploreAbroad, holdFeast, feedVillages, answerNeeds, regroup, warCry as aiWarCry, noteFoes, answerMix } from '../js/ai.js';
import { Renderer } from '../js/render.js';
import { OBJECTIVES } from '../js/objectives.js';
import { TIPS, TIP_IDS, TIP_GAP, TIP_STORE, dueTip, tipMemory, noteTips, loadSeen, saveSeen } from '../js/tips.js';
import { TUTORIAL, LESSONS, lessonAt, lessonContext, lessonTarget, lessonHint, wonVillage, tutorFoe, foeFelled } from '../js/tutorial.js';
import { TUTOR_FOE, SIGNAL, DEFEND_R, MINE_JOBS, MINE_MAX_WORKERS, RETREAT, WARCRY, routWords, countWord, shareWord } from '../js/config.js';
import { deliberate as dip_deliberate, intel, stance, pressWar, dread, allianceNeed, judge as dip_judge, pactWhy, drift as dip_drift, strength as dip_strength, STANCE as STANCE_D } from '../js/diplomacy.js';
import { updateCoalitions, coalitionOf, coalitionAgainst, coalitionWords, boundTo, wronged, coalitionCall } from '../js/diplomacy.js';
import { COALITION, BATTLE, BATTLE_CLASS, DISTRICT, WARE_JOY, DEMOLISH } from '../js/config.js';
import { battleWords, battlesOf, newBattle, battleRow, menWords, battleSides, battleTrade, battleMarks, battleLitter } from '../js/battle.js';
import { AFTERMATH, NEED } from '../js/config.js';
import * as CONFIG from '../js/config.js';
import { warSides, warTally, warWords, warVerdict, pastWars } from '../js/wars.js';
import { DOCTRINE, FACTIONS, WAR_BOOK, CEDE, WAR_MIN, DIFFICULTY, HANDICAP, START_RES } from '../js/config.js';
import { KEY_ACTIONS, defaultKeys, loadKeys, saveKeys, rebind, actionOf, keyName, KEY_STORE, GRID_KEYS, GRID_SLOTS, GRID_STORE, gridLabel, gridSlotOf, assignGrid, loadGrid, saveGrid, fillKeys } from '../js/keys.js';
import { groupUnits, groupRow, cleanGroups } from '../js/groups.js';
import { seasonText } from '../js/seasons.js';
import { openLetter, letterKind } from '../js/letters.js';
import * as SAVE from '../js/save.js';
import { DAILY_KEY, DAILY_KEEP, dayKey, dayLabel, daySeed, dailySetup, cleanDaily, loadDaily, recordDaily, dailyNote, dailyStreak } from '../js/daily.js';
import { SETUP_KEY, SETUP_DEFAULTS, cleanSetup, loadSetup, saveSetup, clearSetup, applySetup } from '../js/setup.js';
import { noteMsg, msgRows, msgSpot, unreadMsgs, msgClock, MSG_KEEP, MSG_FILTERS } from '../js/msglog.js';
import { productionRows, idleProduction, researchRow, IDLE_KINDS } from '../js/production.js';
import { labour, idleSerfs, idleChime, stores, noteStock, netRates, coinBySource, jobOf, JOBS } from '../js/economy.js';
import { IDLE_ALERT, ROUTE, COUNTER, COUNTER_AI, counterOf, counterWords, ARMY_SEEN, answerTo } from '../js/config.js';
import { MARKET_RADIUS, HAUL, SHELF_CAP, WAREHOUSE_CAP, FEAST, FEED, POP_FOOD, SETTLE_FOOD } from '../js/config.js';
import { PLAYER, RANKS, RANK_BONUS, UNITS, KING, STANCE, SPY_COVER, BUILDINGS, packWords, packOf, TECH, BELL, PATROL, KEEP_ARROWS, GEAR, VILLAGE_SIZE, EXPLORE, TRAIN, unitPlural, plural } from '../js/config.js';

let _s = 777;
Math.random = () => { _s = (_s + 0x6d2b79f5) >>> 0; let t = _s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
let passed = 0;
const test = (name, fn) => { try { fn(); passed++; console.log('  ok  ', name); } catch (e) { console.log('  FAIL', name, '\n      ', e.stack.split('\n').slice(0, 4).join('\n       ')); process.exitCode = 1; } };
const reservedKeyLike = (k) => !/^[a-z]$/.test(k);
const run = (g, secs, dt = 0.1) => { for (let t = 0; t < secs; t += dt) g.tick(dt); };
const mk = (opts = {}) => new Game({ seed: 8, houses: 3, ai: false, ...opts });

test('ratings: a soldier earns experience from damage and kills, is promoted, and then hits harder and is tougher', () => {
  const g = mk(); g.rel[0][1] = g.rel[1][0] = 'war';
  const h = g.seatOf(PLAYER), e = g.seatOf(1);
  const a = g.addUnit('footman', PLAYER, h.x, h.y + 6), hp0 = a.maxHp;
  assert.equal(a.rank, 0);
  g.award(a, RANKS[1].xp);
  assert.equal(a.rank, 1); assert.ok(a.maxHp > hp0, 'promotion raises health');
  const foe = g.addUnit('recruit', 1, h.x + 2, h.y + 6); foe.hp = 5;
  g.damage(foe, 50, PLAYER, a);
  assert.ok(a.xp > RANKS[1].xp, 'a kill earns experience');
  // damage scales with rank
  const dmgOf = (rank) => { const u = g.addUnit('footman', PLAYER, h.x, h.y + 9); u.rank = rank; const t = g.addUnit('knight', 1, h.x + 1, h.y + 9); t.hp = t.maxHp = 9999; u.task = { type: 'attack', targetId: t.id }; u.cooldown = 0; g.doAttack(u, UNITS.footman, 0.1); return 9999 - t.hp; };
  assert.ok(dmgOf(3) > dmgOf(0) * (1 + RANK_BONUS.dmg * 2.5), 'a rank-3 footman hits clearly harder');
  assert.ok(g.powerOf(Object.assign(g.addUnit('footman', PLAYER, 5, 5), { rank: 4 })) > g.powerOf(g.addUnit('footman', PLAYER, 5, 5)) * 1.4, 'power counts rank');
});

test('ratings: rated soldiers on guard sway a village more than rookies', () => {
  const g = mk(); const v = g.villages.find((x) => x.owner < 0);
  const k = g.addBuilding('keep', PLAYER, Math.round(v.x - 9), Math.round(v.y), true); g.recomputeWalk();
  const us = [0, 1, 2, 3].map((i) => g.addUnit('footman', PLAYER, k.x + i * 0.3, k.y + 2));
  const rookie = g.guardOf(k); us.forEach((u) => { u.rank = 4; });
  const champ = g.guardOf(k);
  assert.ok(champ > rookie * 1.8, `guard ${rookie} -> ${champ}`);
});

test('king: every house starts with a named ruler who is not counted as soldier or population', () => {
  const g = mk();
  for (const p of g.players) { const k = g.kingOf(p.team); assert.ok(k && k.name && k.title, 'a titled, named king'); assert.ok(p.persona.temper, 'a temper'); }
  assert.equal(g.militaryOf(PLAYER).length, 0, 'the king is not in the army count');
  assert.equal(g.popUsed(PLAYER), 3, 'only the three serfs use population');
});

test('king: soldiers near him hit harder; his fall leaves the house leaderless until an heir rises', () => {
  const g = mk(); const h = g.seatOf(PLAYER), k = g.kingOf(PLAYER);
  const px = k.x, py = k.y, hit = () => { const u = g.addUnit('footman', PLAYER, px + 1, py); const t = g.addUnit('knight', 1, px + 2, py); g.rel[0][1] = g.rel[1][0] = 'war'; t.hp = t.maxHp = 9999; u.task = { type: 'attack', targetId: t.id }; u.cooldown = 0; g.updateKings(0); g.doAttack(u, UNITS.footman, 0.1); return 9999 - t.hp; };
  const near = hit(); k.x += 30; const far = hit(); k.x -= 30;
  assert.ok(near > far * 1.05, `aura ${far} -> ${near}`);
  const killer = g.addUnit('footman', 1, k.x, k.y); g.damage(k, 99999, 1, killer);
  assert.ok(g.players[PLAYER].leaderless === true); assert.ok(killer.xp >= 80, 'the slayer is famed');
  g.updateKings(0); assert.equal(g.kingOf(PLAYER), null);
  run(g, KING.heir + 1);
  const heir = g.kingOf(PLAYER); assert.ok(heir && heir.id !== k.id && heir.rank === 0, 'an heir rises'); assert.equal(g.players[PLAYER].leaderless, false);
});

test('king: a throne is never left empty - an heir is named within moments', () => {
  const g = mk(); const k = g.kingOf(PLAYER); const killer = g.addUnit('footman', 1, k.x, k.y); g.damage(k, 99999, 1, killer);
  run(g, KING.heir + 1); assert.ok(g.kingOf(PLAYER) && g.kingOf(PLAYER).id !== k.id, 'a new king stands once the heir is crowned');
  g.players[1].kingId = -1; g.players[1].heirAt = null; run(g, KING.heir + 1); assert.ok(g.kingOf(1), 'even a house whose king vanished without a record is given one');
});

test('defence: idle soldiers within DEFEND_R (14) squares of a building under attack turn on the attacker; those farther off do not', () => {
  const g = mk(); const h = g.seatOf(PLAYER);
  const b = g.addBuilding('cottage', PLAYER, h.tx + 8, h.ty, true);
  const near = g.addUnit('footman', PLAYER, b.x + 11, b.y), far = g.addUnit('footman', PLAYER, b.x + 20, b.y), busy = g.addUnit('footman', PLAYER, b.x - 3, b.y);   // (owner, 2026-10-16: the call reaches the town, not just the doorstep)
  busy.task = { type: 'move' };
  g.rel[0][1] = g.rel[1][0] = 'war';
  const foe = g.addUnit('bowman', 1, b.x, b.y + 8); foe.hp = foe.maxHp = 9999;
  near.aggroT = far.aggroT = 99;   // not their own eyes: the alarm alone must move them
  g.damage(b, 5, 1, foe);
  assert.equal(near.task.type, 'attack', 'the near soldier answers'); assert.equal(near.task.targetId, foe.id);
  assert.equal(far.task.type, 'idle', 'the far one does not'); assert.equal(busy.task.type, 'move', 'one on an order keeps it');
});

test('crowding: a group sent to one spot ends up spread out, never stacked into one body', () => {
  const g = mk(); const h = g.seatOf(PLAYER), us = [];
  for (let i = 0; i < 8; i++) us.push(g.addUnit('footman', PLAYER, h.x + 4, h.y + 4));   // all spawned on one point
  g.cmdMove(us, h.x + 14, h.y + 4); run(g, 20);
  let min = 9; for (let i = 0; i < us.length; i++) for (let j = i + 1; j < us.length; j++) min = Math.min(min, Math.hypot(us[i].x - us[j].x, us[i].y - us[j].y));
  assert.ok(min > 0.9, 'nobody overlaps: closest pair ' + min.toFixed(2));
  assert.ok(us.every((u) => Math.hypot(u.x - (h.x + 14), u.y - (h.y + 4)) < 5), 'and they all arrived');
});

test('peoples: names fit the nation; the player can pick or be dealt any people; the seating is deterministic and survives a save', () => {
  const g0 = mk(); assert.equal(HOUSES[0].faction, 'egyptians'); assert.match(HOUSES[0].short, /Khemet/);
  const NAT = { egyptians: /Khemet/, romans: /Aurelius/, scottish: /MacAlpin/, british: /Wessex/, mongols: /Borjigin/, vikings: /Ynglings/, byzantines: /Komnenos/, persians: /Sassan/ };
  for (const f of Object.keys(NAT)) {
    const g = new Game({ seed: 11, houses: 4, ai: false, people: f });
    assert.equal(HOUSES[0].faction, f, 'the player is ' + f); assert.match(HOUSES[0].name, NAT[f], 'and the house name fits: ' + HOUSES[0].name);
    assert.equal(g.players[0].name, HOUSES[0].name);
    assert.equal(new Set(HOUSES.map((h) => h.faction)).size, 8, 'every people sits once');
    assert.ok(HOUSES.every((h) => NAT[h.faction].test(h.name)), 'every house name fits its people');
  }
  const a = new Game({ seed: 5, houses: 3, ai: false, people: 'random' }).peopleOrder.join(), b = new Game({ seed: 5, houses: 3, ai: false, people: 'random' }).peopleOrder.join();
  assert.equal(a, b, 'the same seed seats the same peoples');
  const seen = new Set(); for (let s = 1; s <= 40; s++) seen.add(new Game({ seed: s, houses: 3, ai: false, people: 'random' }).peopleOrder[0]);
  assert.ok(seen.size >= 4, 'random deals the player different peoples: ' + [...seen]);
  const g = new Game({ seed: 8, houses: 3, ai: false, people: 'mongols' }), data = JSON.parse(JSON.stringify(g.serialize()));
  new Game({ seed: 99, houses: 3, ai: false });   // another game reseats the world...
  new Game({ seed: 8, houses: 3, ai: false }).restore(data);
  assert.equal(HOUSES[0].faction, 'mongols', '...but loading the save restores the seating');
  new Game({ seed: 1, houses: 3, ai: false });
});

test('building: a lane of at least one tile is kept between buildings', () => {
  const g = mk(); const h = g.seatOf(PLAYER); g.players[PLAYER].wood = 999; g.players[PLAYER].stone = 999; g.seen[PLAYER].fill(1);
  const b = g.addBuilding('market', PLAYER, h.tx + 7, h.ty + 7, true);
  assert.equal(g.canPlace(PLAYER, 'market', b.tx + b.size, b.ty).ok, false, 'touching is refused');
  assert.match(g.canPlace(PLAYER, 'market', b.tx + b.size, b.ty).reason, /gap/);
  assert.equal(g.canPlace(PLAYER, 'market', b.tx + b.size + 1, b.ty).ok, true, 'one tile of lane is allowed');
});

test('title view: the fog-free backdrop never leaks into the match (loading or toggling fog from the title screen keeps fog)', () => {
  const g = new Game({ seed: 3, houses: 3, ai: false, fog: true }); const data = JSON.parse(JSON.stringify(g.serialize()));
  g.titleView = true; assert.equal(g.fogOn, false, 'the view is lifted'); g.restore(data);
  assert.equal(g.fogOn, true, 'a loaded game has fog'); assert.ok(g.seen[PLAYER].some((v) => v === 0), 'and the map is not revealed');
  g.titleView = true; g.setFog(true); assert.equal(g.fogOn, true); assert.ok(g.seen[PLAYER].some((v) => v === 0));
});

test('king: his presence sways a nearby free village', () => {
  const g = mk(); const v = g.villages.find((x) => x.owner < 0), k = g.kingOf(PLAYER);
  g.updateKings(0);
  const far = g.pullsFor(v)[PLAYER]; k.x = v.x - 3; k.y = v.y; const near = g.pullsFor(v)[PLAYER];
  assert.ok(near > far + 0.3, `pull ${far} -> ${near}`);
});

// ---- diplomacy ---------------------------------------------------------------------------------------
const meet = (g) => { for (let i = 0; i < g.houses; i++) for (let j = 0; j < g.houses; j++) g.known[i][j] = 1; };
const boost = (g, team, n) => { for (let i = 0; i < n; i++) { const u = g.addUnit('knight', team, 5 + i * 0.1, 5); u.hp = u.maxHp; } };
const nice = (g, a, b, v = 50) => { g.opinion[a][b] = v; g.players[a].persona.temper = 'honourable'; };

test('peoples: colour and crest go with the people; eight houses seat well apart; an older five-people save still loads its seating', () => {
  const g = new Game({ seed: 7, houses: 8, ai: false, people: 'scottish' });
  assert.equal(g.players.length, 8);
  assert.equal(HOUSES[0].faction, 'scottish'); assert.equal(HOUSES[0].color, 'blue', 'the Scots are blue in any seat'); assert.equal(HOUSES[0].device, 'waves');
  assert.equal(new Set(HOUSES.map((h) => h.color)).size, 8, 'eight colours'); assert.equal(new Set(HOUSES.map((h) => h.device)).size, 8, 'eight devices');
  for (const f of ['vikings', 'byzantines', 'persians']) assert.ok(HOUSES.some((h) => h.faction === f), f + ' sit at the table');
  let near = 1e9; for (let a = 0; a < 8; a++) for (let b = 0; b < a; b++) near = Math.min(near, Math.hypot(g.seatOf(a).x - g.seatOf(b).x, g.seatOf(a).y - g.seatOf(b).y));
  assert.ok(near > 60, `the closest two halls are ${near.toFixed(0)} tiles apart`);
  const h = new Game({ seed: 7, houses: 4, ai: false }); h.restore({ ...JSON.parse(JSON.stringify(h.serialize())), peopleOrder: [4, 3, 2, 1, 0] });
  assert.equal(HOUSES[0].faction, 'mongols'); assert.equal(HOUSES[0].color, 'violet'); assert.ok(HOUSES[7]?.faction, 'the newer peoples fill the seats after');
});

test('envoy: a treaty offered to an AI house is answered by letter a few seconds later, not at once', () => {
  const g = mk(); meet(g); g.time = 200; g.players[1].ai = true; nice(g, 1, PLAYER, 60);
  assert.equal(g.proposeRelation(PLAYER, 1, 'trade'), true, 'the envoy sets out');
  assert.notEqual(g.rel[PLAYER][1], 'trade', 'no treaty yet'); assert.equal(g.asks.length, 1);
  assert.equal(g.proposeRelation(PLAYER, 1, 'trade'), false, 'one envoy at a time'); assert.match(g.diploNote, /already on the road/);
  const saved = JSON.parse(JSON.stringify(g.serialize())); const h = mk(); h.restore(saved); assert.equal(h.asks.length, 1, 'the envoy survives a save');
  for (let i = 0; i < 100 && g.asks.length; i++) { g.time += 0.1; g.updateDiplomacy(0.1); }
  assert.equal(g.asks.length, 0, 'the answer came'); assert.equal(g.rel[PLAYER][1], 'trade', 'and it was yes');
  assert.ok(g.time >= 204, 'after the ride');
});

test('diplomacy: a gift warms a rival, and a cold house refuses an alliance until it warms', () => {
  const g = mk(); meet(g); g.time = 200; g.players[PLAYER].gold = 500;
  assert.equal(g.proposeRelation(PLAYER, 1, 'alliance', true), false, 'strangers do not ally'); assert.match(g.diploNote, /friend/);
  const before = g.opinion[1][PLAYER];
  assert.equal(g.giveGift(PLAYER, 1, 120), true);
  assert.ok(g.opinion[1][PLAYER] > before + 8, 'the gift warms him');
  g.opinion[1][PLAYER] = 40; g.players[1].persona.temper = 'honourable';
  assert.equal(g.proposeRelation(PLAYER, 1, 'alliance', true), true); assert.equal(g.rel[PLAYER][1], 'alliance');
  assert.equal(g.isEnemy(PLAYER, 1), false, 'allies are not enemies');
  const m = g.addBuilding('market', 1, 30, 30, true); assert.equal(g.canDeal(PLAYER, m).ok, true, 'allies trade');
});

test('diplomacy: breaking an alliance is remembered; striking a house angers its friends', () => {
  const g = mk(); meet(g); g.time = 200; g.opinion[1][PLAYER] = 50; g.opinion[2][PLAYER] = 0;
  g.setRelation(PLAYER, 1, 'alliance'); g.setRelation(PLAYER, 1, 'peace');
  assert.ok(g.opinion[1][PLAYER] < 50 - 30, 'the betrayed leader is furious: ' + g.opinion[1][PLAYER]);
  assert.ok(g.opinion[2][PLAYER] < 0, 'others hear of it');
  g.setRelation(1, 2, 'alliance'); const o = g.opinion[1][PLAYER]; g.setRelation(PLAYER, 2, 'war');
  assert.ok(g.opinion[1][PLAYER] < o - 20, 'he was the ally of the one you struck');
});

test('diplomacy: a friendly leader writes to propose an alliance; accepting it makes allies', () => {
  const g = mk(); meet(g); g.time = 300; nice(g, 1, PLAYER, 45);
  g.setRelation(1, 2, 'war');   // a shared enemy makes it sensible
  g.setRelation(PLAYER, 2, 'war');
  dip_deliberate(g, 1);
  const o = g.offers.find((x) => x.to === PLAYER && x.from === 1 && x.kind === 'treaty' && x.state === 'alliance');
  assert.ok(o, 'a letter arrived'); assert.ok(o.text.length > 20 && /Calder|Varr|Cael|Thorn|Ash|[A-Z]/.test(o.text));
  assert.equal(g.respondOffer(PLAYER, 1, true, o.id), true); assert.equal(g.rel[PLAYER][1], 'alliance');
  assert.equal(g.letters.find((l) => l.id === o.id).state, 'accepted');
});

test('diplomacy: an ally asks you to join its war; accept and you are at war, decline and it remembers', () => {
  const g = mk(); meet(g); g.time = 300; nice(g, 1, PLAYER, 40); g.setRelation(1, PLAYER, 'alliance'); g.setRelation(1, 2, 'war');
  dip_deliberate(g, 1);
  const o = g.offers.find((x) => x.kind === 'joinwar'); assert.ok(o && o.target === 2, 'a call to arms');
  const op0 = g.opinion[1][PLAYER];
  g.respondOffer(PLAYER, 1, false, o.id);
  assert.ok(g.opinion[1][PLAYER] < op0 - 10, 'refusing an ally stings'); assert.equal(g.rel[PLAYER][2], 'peace');
  g.cool = {}; g.players[1].lastLetter = -999; g.opinion[1][PLAYER] = 40;
  dip_deliberate(g, 1); const o2 = g.offers.find((x) => x.kind === 'joinwar'); assert.ok(o2);
  g.respondOffer(PLAYER, 1, true, o2.id); assert.equal(g.rel[PLAYER][2], 'war');
});

test('diplomacy: your ally fights your enemy without being asked', () => {
  const g = mk(); meet(g); g.time = 300; nice(g, 1, PLAYER, 45); g.setRelation(1, PLAYER, 'alliance'); boost(g, 1, 3); boost(g, PLAYER, 3);
  g.setRelation(PLAYER, 2, 'war');
  dip_deliberate(g, 1);
  assert.equal(g.rel[1][2], 'war', 'he stands with you');
});

test('diplomacy: a far stronger, greedy neighbour demands tribute; defying it costs goodwill, paying it costs coin', () => {
  const g = mk(); meet(g); g.time = 600; const p1 = g.players[1]; p1.persona.aggr = 0.9; p1.persona.temper = 'warlike'; g.opinion[1][PLAYER] = 0;
  boost(g, 1, 25); g.players[PLAYER].gold = 400;
  dip_deliberate(g, 1);
  const o = g.offers.find((x) => x.kind === 'tribute'); assert.ok(o && o.amount >= 40, 'a demand');
  const gold = g.players[PLAYER].gold;
  assert.equal(g.respondOffer(PLAYER, 1, true, o.id), true); assert.equal(g.players[PLAYER].gold, gold - o.amount);
  // another time: defy it
  g.cool = {}; p1.lastLetter = -999; dip_deliberate(g, 1); const o2 = g.offers.find((x) => x.kind === 'tribute'); assert.ok(o2);
  const op0 = g.opinion[1][PLAYER]; g.respondOffer(PLAYER, 1, false, o2.id);
  assert.ok(g.opinion[1][PLAYER] < op0 - 10); assert.ok(p1.defied[PLAYER] != null);
});

test('diplomacy: unanswered letters lapse (and a snubbed call to arms is remembered)', () => {
  const g = mk(); meet(g); g.time = 300; nice(g, 1, PLAYER, 40); g.setRelation(1, PLAYER, 'alliance'); g.setRelation(1, 2, 'war');
  dip_deliberate(g, 1); assert.ok(g.offers.some((x) => x.kind === 'joinwar'));
  const op0 = g.opinion[1][PLAYER]; g.time += 200; g.tick(0.1);
  assert.equal(g.offers.length, 0); assert.ok(g.opinion[1][PLAYER] < op0, 'ignoring it counts as refusing');
  assert.ok(g.letters.some((l) => l.state === 'ignored'));
});

test('diplomacy: the player may demand, ask for a war, and ask for aid; houses answer by opinion and strength', () => {
  const g = mk(); meet(g); g.time = 400; boost(g, PLAYER, 25); g.players[1].persona.wary = 0.2; g.players[1].persona.honor = 0.2;
  const gold1 = g.players[1].gold;
  assert.equal(g.askOf(PLAYER, 1, 'demand', { amount: 40 }), true, 'a weak house pays the strong');
  assert.equal(g.players[1].gold, gold1 - 40);
  g.opinion[2][PLAYER] = 40; g.players[2].gold = 900; g.players[2].persona.temper = 'honourable';
  assert.equal(g.askOf(PLAYER, 2, 'askaid', { amount: 80 }), true);
  g.opinion[2][PLAYER] = 40; g.setRelation(PLAYER, 1, 'war'); boost(g, 2, 8);
  assert.equal(g.askOf(PLAYER, 2, 'askwar', { target: 1 }), true); assert.equal(g.rel[2][1], 'war');
  assert.equal(g.askOf(PLAYER, 1, 'demand', { amount: 40 }), false, 'cooling off'); 
});

test('diplomacy: sacking a house\'s village costs its goodwill; a save keeps opinions and letters', () => {
  const g = mk(); meet(g); g.time = 300;
  const v = g.villages.find((x) => x.owner < 0); v.owner = 1; g.opinion[1][PLAYER] = 10;
  g.submit(v, PLAYER, 'pillage'); assert.ok(g.opinion[1][PLAYER] <= -9);
  g.opinion[2][PLAYER] = 33; g.players[2].persona.temper = 'honourable'; g.setRelation(2, PLAYER, 'alliance');
  const d = JSON.parse(JSON.stringify(g.serialize())); const h = mk(); h.restore(d);
  assert.equal(h.opinion[2][PLAYER], g.opinion[2][PLAYER]); assert.equal(h.rel[2][PLAYER], 'alliance'); assert.ok(h.letters.length >= 0);
});

test('council: intel for a house lists leader, size, power, influence, money (fuzzed unless a partner) and attitude', () => {
  const g = mk(); meet(g); g.time = 100; g.players[1].gold = 437; boost(g, 1, 2);
  const i = intel(g, 1);
  assert.ok(i.leader.name && i.leader.title && i.leader.temper); assert.equal(i.land, 1); assert.ok(i.power > 8, 'power ' + i.power);
  assert.ok(i.rank >= 1 && i.rank <= 3); assert.equal(i.moneyExact, false); assert.equal(i.moneyShown % 10, 0); assert.notEqual(i.moneyShown, 437);
  g.setRelation(PLAYER, 1, 'trade'); assert.equal(intel(g, 1).moneyShown, g.standings()[1].money, 'a partner shows its books');
  assert.ok(typeof i.influence === 'number' && Array.isArray(i.why));
});

test('fighting: a fighter in melee cannot run away until the foe is dead; workers still can', () => {
  const g = mk(); g.rel[0][1] = g.rel[1][0] = 'war'; const h = g.seatOf(PLAYER);
  const a = g.addUnit('footman', PLAYER, h.x + 6, h.y + 6), b = g.addUnit('footman', 1, h.x + 7, h.y + 6); b.hp = b.maxHp = 400;
  g.damage(a, 5, 1, b);
  g.cmdMove([a], h.x, h.y);
  assert.equal(a.task.type, 'attack', 'ordered to flee, he fights on'); assert.equal(a.task.targetId, b.id);
  g.cmdEnter([a], h); assert.equal(a.task.type, 'attack', 'and cannot hide in the keep either');
  const s = g.addUnit('serf', PLAYER, h.x + 6.5, h.y + 6); s.engagedT = g.time; g.cmdMove([s], h.x, h.y); assert.equal(s.task.type, 'move', 'serfs run');
  b.hp = 0; g.cleanup(); g.cmdMove([a], h.x, h.y); assert.equal(a.task.type, 'move', 'free once the foe is dead');
  // a moving soldier caught by a foe turns and fights
  const c = g.addUnit('footman', PLAYER, h.x + 9, h.y + 9), d = g.addUnit('footman', 1, h.x + 9.5, h.y + 9); g.cmdMove([c], h.x, h.y); g.damage(c, 3, 1, d); g.tick(0.1);
  assert.equal(c.task.type, 'attack');
});

test('fighting: garrisoned soldiers march out when foes come near, then return when it is quiet', () => {
  const g = mk(); g.rel[0][1] = g.rel[1][0] = 'war'; const h = g.seatOf(PLAYER);
  const keep = g.addBuilding('keep', PLAYER, Math.round(h.x + 6), Math.round(h.y), true); g.recomputeWalk();
  const men = [0, 1, 2].map((i) => { const u = g.addUnit('footman', PLAYER, keep.x, keep.y); u.inside = keep.id; keep.garrison.push(u.id); return u; });
  const serf = g.addUnit('serf', PLAYER, keep.x, keep.y); serf.inside = keep.id; keep.garrison.push(serf.id);
  g.tick(0.6); assert.ok(men.every((u) => u.inside === keep.id), 'quiet: they stay in');
  const foe = g.addUnit('footman', 1, keep.x + 8, keep.y + 2); foe.hp = foe.maxHp = 60;
  g.tick(0.6);
  assert.ok(men.every((u) => !u.inside && u.task.type === 'attack' && u.sally === keep.id), 'they sally'); assert.equal(serf.inside, keep.id, 'serfs stay hidden');
  run(g, 40);
  assert.ok(foe.hp <= 0, 'the intruder is dead');
  run(g, 25);
  assert.ok(men.every((u) => u.inside === keep.id), 'and they go back inside: ' + men.map((u) => u.inside + '/' + u.task.type));
  // a second wave while they are out: they assess and fight on instead of going in
  const f2 = g.addUnit('footman', 1, keep.x + 7, keep.y); f2.hp = f2.maxHp = 60; g.tick(0.6);
  assert.ok(men.every((u) => !u.inside));
});

test('crowding: twelve people idling on one spot each get their own room', () => {
  const g = mk(); const h = g.seatOf(PLAYER), us = [];
  for (let i = 0; i < 12; i++) us.push(g.addUnit('footman', PLAYER, h.x + 4, h.y + 4));
  run(g, 4);
  let min = 9; for (let i = 0; i < us.length; i++) for (let j = i + 1; j < us.length; j++) min = Math.min(min, Math.hypot(us[i].x - us[j].x, us[i].y - us[j].y));
  assert.ok(min > 0.9, 'closest pair ' + min.toFixed(2));
});

test('camels: an idle camel goes back to work by itself; only one the player stopped stays put', () => {
  const g = mk(); const h = g.seatOf(PLAYER);
  const m1 = g.addBuilding('market', PLAYER, h.tx + 7, h.ty + 7, true), m2 = g.addBuilding('market', PLAYER, h.tx + 7, h.ty - 9, true);
  const c = g.addUnit('camel', PLAYER, m1.x + 2, m1.y + 3), d = g.addUnit('camel', PLAYER, m1.x + 3, m1.y + 3);
  g.applyIntent({ team: PLAYER, type: 'stop', ids: [d.id] });
  run(g, 6);
  assert.ok(c.route && c.route.stops.length, 'the camel took a route round the markets');
  assert.equal(c.task.type, 'caravan', 'and is walking it');
  assert.equal(d.task.type, 'idle', 'a stopped camel stays');
  c.route = null; c.task = { type: 'idle' }; c.path = []; run(g, 6);
  assert.equal(c.task.type, 'caravan', 'after its route is lost it picks another');
  g.applyIntent({ team: PLAYER, type: 'routeauto', ids: [d.id], mode: 'own' }); run(g, 1);
  assert.equal(d.task.type, 'caravan', 'giving the stopped camel a route sends it off again');
});

test('characters: a far-lander hired at a tavern keeps the gift of their homeland, also once drilled', () => {
  const g = mk(); const h = g.seatOf(PLAYER); g.players[PLAYER].gold = 2000;
  const tav = g.addBuilding('tavern', PLAYER, h.tx + 8, h.ty + 8, true); run(g, 0.2);
  tav.roster[0] = { name: 'Dobrynya Bear-Spear', trait: 'veteran', far: 'rus', cost: { food: 20, wood: 0, gold: 80 } };
  const u = g.hire(PLAYER, tav.id, 0);
  assert.equal(u.far, 'rus'); assert.equal(u.rank, 1, 'far-landers start Trained'); assert.ok(/Rus/.test(u.origin));
  const knight = g.addUnit('knight', 1, u.x + 1, u.y), foot = g.addUnit('footman', 1, u.x + 1, u.y);
  assert.ok(g.charMul(u, knight) > g.charMul(u, foot) + 0.7, 'the bear-hunter breaks horsemen');
  u.kind = 'footman'; assert.ok(g.charMul(u, knight) > 1.7, 'and still does as a footman');
  const rolls = []; for (let i = 0; i < 400; i++) rolls.push(g.rollWanderer([]));
  assert.ok(rolls.some((w) => w.far) && rolls.some((w) => !w.far), 'taverns offer both folk and far-landers');
  for (let i = 0; i < 50; i++) assert.ok(g.newRoster().filter((w) => w.far).length <= 1, 'never two far-landers at once');
});

test('characters: berserker, physician and envoy gifts work', () => {
  const g = mk(); const h = g.seatOf(PLAYER);
  const n = g.addUnit('footman', PLAYER, h.x, h.y + 8); n.far = 'norse';
  const full = g.charMul(n, null); n.hp = n.maxHp * 0.1; assert.ok(g.charMul(n, null) > full + 0.4, 'the wounded berserker hits harder');
  const doc = g.addUnit('recruit', PLAYER, h.x + 4, h.y + 8); doc.far = 'greek';
  const hurt = g.addUnit('footman', PLAYER, h.x + 5, h.y + 8); hurt.hp = 20;
  run(g, 3); assert.ok(hurt.hp > 24, `the physician heals (${hurt.hp})`);
  const v = g.villages.find((x) => x.owner < 0);
  const p0 = g.pullsFor(v)[PLAYER];
  const e = g.addUnit('recruit', PLAYER, v.x + 2, v.y + 2); e.far = 'aksum'; g.updateAuras();
  assert.ok(g.pullsFor(v)[PLAYER] > p0 + 0.1, 'an envoy leans on the village');
});

test('characters: deeds and the service record come from what a soldier does', () => {
  const g = mk(); g.rel[0][1] = g.rel[1][0] = 'war';
  const h = g.seatOf(PLAYER), a = g.addUnit('footman', PLAYER, h.x, h.y + 6);
  for (let i = 0; i < 10; i++) { const f = g.addUnit('recruit', 1, h.x + 1, h.y + 6); g.damage(f, 9999, PLAYER, a); }
  assert.equal(a.kills, 10); assert.ok(a.deeds.includes('blooded') && a.deeds.includes('slayer'));
  const k = g.kingOf(1); g.damage(k, 99999, PLAYER, a); assert.ok(a.deeds.includes('kingslayer'));
  const b = g.addUnit('footman', PLAYER, h.x, h.y + 7), hp0 = b.maxHp;
  g.damage(b, b.maxHp * 0.95, 1, null); b.hp = b.maxHp; run(g, 0.2);
  assert.ok(b.deeds?.includes('survivor') && b.maxHp > hp0, 'cheating death makes them tougher');
});

test('characters: only an Elite can be made captain; captains lift the soldiers near them', () => {
  const g = mk(); const h = g.seatOf(PLAYER); g.players[PLAYER].gold = 1000;
  const c = g.addUnit('footman', PLAYER, h.x, h.y + 6), s = g.addUnit('footman', PLAYER, h.x + 2, h.y + 6), far = g.addUnit('footman', PLAYER, h.x + 30, h.y + 6);
  assert.equal(g.appoint(PLAYER, c.id), false, 'a rookie cannot lead');
  c.rank = 3; assert.equal(g.appoint(PLAYER, c.id), true); g.updateAuras();
  assert.ok(g.charMul(s, null) > g.charMul(far, null), 'the soldier beside the captain hits harder');
  const xp0 = s.xp || 0, xpf = far.xp || 0; g.award(s, 10); g.award(far, 10);
  assert.ok(s.xp - xp0 > far.xp - xpf, 'and learns faster');
  for (let i = 0; i < 4; i++) { const x = g.addUnit('knight', PLAYER, h.x, h.y + 9); x.rank = 4; g.appoint(PLAYER, x.id); }
  assert.equal(g.units.filter((u) => u.team === PLAYER && u.captain).length, 3, 'at most three captains');
});

test('characters: a unit trained in a building is on that building\'s muster roll', () => {
  const g = mk(); const h = g.seatOf(PLAYER); Object.assign(g.players[PLAYER], { food: 999, wood: 999, gold: 999 });
  const b = g.addBuilding('barracks', PLAYER, h.tx + 9, h.ty - 9, true);
  g.train(PLAYER, b.id, 'footman'); run(g, 16);
  assert.ok(g.units.some((u) => u.from === b.id && u.kind === 'footman'), 'the footman remembers his barracks');
});

test('villages: serfs may found a village with only a mine; founded beside ore it is a mining camp that works the mine at once', () => {
  const g = mk(); const h = g.seatOf(PLAYER); Object.assign(g.players[PLAYER], { food: 999, wood: 999, gold: 999 });
  const ore = g.resources.filter((n) => ['iron', 'copper', 'coal', 'silver', 'stone'].includes(n.kind)).sort((a, b) => Math.hypot(b.x - h.x, b.y - h.y) - Math.hypot(a.x - h.x, a.y - h.y))[0];
  assert.ok(g.missingFor(PLAYER, 'village').length, 'no keep and no mine: locked');
  const mine = g.addBuilding('mine', PLAYER, ore.x - 1, ore.y - 1, true);
  if (mine.nodeIds === undefined) mine.nodeIds = [ore.id];
  assert.deepEqual(g.missingFor(PLAYER, 'village'), [], 'a mine is enough to found a village');
  const site = g.addBuilding('village', PLAYER, Math.round(ore.x + 4), Math.round(ore.y + 2), true);
  const v = g.foundVillage(site);
  assert.equal(v.kind, 'mine', 'founded beside ore it is a mining camp'); assert.ok(v.pop >= 8);
  const far = g.foundVillage(g.addBuilding('village', PLAYER, 3, 3, true));
  assert.ok(far.kind === 'mine' || g.depositsNear(far.x, far.y, 10).length === 0, 'away from ore it is an ordinary village');
  run(g, 3);
  assert.ok((mine._crew?.n || 0) >= 1, `the camp's folk dig at once (${mine._crew?.n})`);
});

test('ai: a rival lacking an ore that no village can dig founds a mining camp beside it', () => {
  const g = mk(); const t = 1, seat = g.seatOf(t), p = g.players[t];
  Object.assign(p, { food: 2000, wood: 2000, gold: 2000, stone: 300 });
  g.addBuilding('keep', t, Math.round(seat.x) + 6, Math.round(seat.y) + 6, true); g.recomputeWalk();
  const lone = g.resources.filter((n) => ['iron', 'coal', 'copper', 'silver'].includes(n.kind) && n.amount > 40 && !(g.minePower(t, n.x, n.y) > 0) && Math.hypot(n.x - seat.x, n.y - seat.y) < g.diff.reach);   // (how far a house goes for ore it lacks)
  assert.ok(lone.length, 'the test valley has out-of-reach ore');
  g.time = 400; p.campT = 0; p.foundT = 999;
  treasury(g, t, p, seat, []);
  const site = g.buildings.find((b) => b.team === t && b.kind === 'village');
  assert.ok(site, 'a village site is placed');
  assert.ok(g.depositsNear(site.x, site.y, 10).some((n) => lone.includes(n)), 'beside the ore it lacked');
  const v = g.foundVillage(site);
  assert.equal(v.kind, 'mine', 'and becomes a mining camp');
});

test('espionage: a spy inside a rival village reports their army, captains, far-landers and plans; a caught spy angers their lord', () => {
  const g = mk(); const v = g.villages.find((x) => x.owner === 1); assert.ok(v, 'house 1 holds its home village');
  g.known[PLAYER][1] = g.known[1][PLAYER] = true;
  assert.equal(intel(g, 1).secrets, null, 'no spy, no report');
  const c = g.addUnit('footman', 1, v.x + 3, v.y + 3); c.rank = 3; c.captain = true;
  const f = g.addUnit('footman', 1, v.x + 4, v.y + 3); f.far = 'norse'; f.name = 'Hallvard Wave-Reader';
  g.players[1].planWar = PLAYER;
  const spy = g.addUnit('spy', PLAYER, v.x + 1, v.y + 1);
  g.cmdInfiltrate([spy], v);
  g.roll = () => 0.99;   // the spy is not caught while he settles in (the sim's chance is the game's own seeded roll)
  run(g, 4); delete g.roll;
  const i = intel(g, 1);
  assert.ok(i.secrets, 'the spy reports'); assert.ok(i.moneyExact, 'and their purse is known exactly');
  assert.ok(i.secrets.mix.footman >= 2); assert.ok(i.secrets.captains.includes(c.name)); assert.ok(i.secrets.far.some((x) => /Hallvard/.test(x)));
  assert.equal(i.secrets.war, PLAYER, 'their plan of war is known');
  const op0 = g.opinion[1][PLAYER];
  g.roll = () => 0; g.doInfiltrate(spy, 0.5); delete g.roll;
  assert.equal(spy.hp, 0, 'caught'); assert.ok(g.opinion[1][PLAYER] < op0, 'their lord thinks less of us');
  g.time += 60; assert.equal(intel(g, 1).secrets, null, 'the report fades once the spy is gone');
});

test('villagers: serfs and armed villagers fight at 10-30% of a footman, and serfs fight back when struck', () => {
  const pw = (k) => (UNITS[k].hp * UNITS[k].dmg) / UNITS[k].cd, foot = pw('footman');
  for (const k of ['serf', 'recruit']) { const r = pw(k) / foot; assert.ok(r >= 0.1 && r <= 0.3, `${k} fights at ${Math.round(r * 100)}% of a footman`); }
  const g = mk(); g.rel[0][1] = g.rel[1][0] = 'war';
  const h = g.seatOf(PLAYER), s = g.addUnit('serf', PLAYER, h.x + 5, h.y + 5), by = g.addUnit('serf', PLAYER, h.x + 6, h.y + 5), far = g.addUnit('serf', PLAYER, h.x + 15, h.y + 5);
  const raider = g.addUnit('scout', 1, h.x + 5.8, h.y + 5);
  g.damage(s, 3, 1, raider);
  assert.equal(s.task.type, 'attack', 'the struck serf fights back'); assert.equal(by.task.type, 'attack', 'and the idle serf beside him');
  assert.equal(far.task.type, 'idle', 'serfs further off keep out of it');
});

test('the royal line: each fallen king is followed by an heir; when the last of the line dies the house falls, whatever else it holds', () => {
  const g = mk(); const t = 1, p = g.players[t];
  assert.equal(p.heirs ?? KING.heirs, KING.heirs);
  for (let i = 0; i < KING.heirs; i++) {
    const k = g.kingOf(t); assert.ok(k, `king ${i + 1} stands`); const by = g.addUnit('footman', PLAYER, k.x, k.y);
    g.damage(k, 99999, PLAYER, by); run(g, KING.heir + 1);
    assert.ok(p.alive, 'an heir takes the crown');
  }
  assert.equal(p.heirs, 0); assert.ok(g.seatOf(t), 'the house still has its seat');
  const last = g.kingOf(t), by = g.addUnit('footman', PLAYER, last.x, last.y);
  g.damage(last, 99999, PLAYER, by); run(g, 1);
  assert.equal(p.alive, false, 'the last of the line is dead: the house falls');
  assert.ok(!g.villages.some((v) => v.owner === t), 'its villages go free');
});

test('the royal line: a house that loses its seat lives on while its king lives, and its fugitive king is seen by all', () => {
  const g = mk(); const t = 1, home = g.seatOf(t);
  for (const v of g.villagesOf(t)) { v.owner = -1; v.lean = -1; v.loyalty = 0; } void home; for (const b of g.buildings) if (b.team === t && b.kind === 'keep') b.hp = 0;
  g.cleanup?.(); run(g, 1);
  assert.ok(g.players[t].alive, 'losing the seat no longer ends a house');
  const k = g.kingOf(t); g.fogOn = true; g.updateVisibility();
  assert.ok(g.canSee(PLAYER, k.x, k.y), 'the fugitive king can be hunted');
});

test('stance: a keep over a rival village, soldiers in its land and weakness make a neighbour mean war; distance and trade calm it', () => {
  const g = mk(); const a = 1, b = PLAYER; g.known[a][b] = g.known[b][a] = true; g.time = 600;
  const calm = stance(g, a, b);
  const v = g.villagesOf(a)[0];
  g.addBuilding('keep', b, Math.round(v.x) + 5, Math.round(v.y) - 2, true); g.recomputeWalk();
  for (let i = 0; i < 6; i++) g.addUnit('knight', b, v.x + 3 + i * 0.5, v.y + 4);
  g.time += 10; g._stance = {};
  const hot = stance(g, a, b);
  assert.ok(hot.threat > calm.threat + 0.3, `threat ${calm.threat.toFixed(2)} -> ${hot.threat.toFixed(2)}`);
  assert.ok(hot.reasons.some((r) => r.kind === 'threat' && /soldiers stand in our land/.test(r.text)), 'and it says why');
  g.rel[a][b] = g.rel[b][a] = 'trade'; g.relSince[a][b] = g.relSince[b][a] = g.time - 1000; g.time += 10; g._stance = {};
  assert.ok(stance(g, a, b).ties > hot.ties, 'trade is a tie');
  const st = stance(g, a, b); assert.ok(['means war', 'wary', 'friendly', 'at ease'].includes(st.mood));
});

test('ai: a war is won at the crown - exposed kings first, then the keep he hides in, and a fugitive king is run down', () => {
  const g = mk(); g.fogOn = false; g.rel[1][PLAYER] = g.rel[PLAYER][1] = 'war';
  const seat = g.seatOf(1), k = g.kingOf(PLAYER);
  const army = [0, 1, 2].map((i) => g.addUnit('footman', 1, k.x + 6 + i, k.y));
  assert.equal(huntGoal(g, 1, PLAYER, seat, army), k, 'the exposed king is the target');
  const keep = g.addBuilding('keep', PLAYER, Math.round(k.x) + 2, Math.round(k.y) + 2, true); g.recomputeWalk();
  k.inside = keep.id; keep.garrison.push(k.id);
  assert.equal(huntGoal(g, 1, PLAYER, seat, army), keep, 'a king behind walls makes his keep the target');
  k.inside = null; keep.garrison = []; keep.hp = 0; g.cleanup();
  for (const v of g.villagesOf(PLAYER)) { v.owner = -1; v.lean = -1; v.loyalty = 0; }
  for (const b of g.buildings) if (b.team === PLAYER) b.hp = 0; g.cleanup();
  k.x += 80;   // far from the army: still hunted, he has no seat
  assert.equal(huntGoal(g, 1, PLAYER, seat, army), k, 'a house without a seat is ended by running its king down');
});

test('ai: a king shelters in his keep when foes come near, always when he is the last of his line', () => {
  const g = new Game({ seed: 8, houses: 3, ai: true }); const t = 1, p = g.players[t], seat = g.seatOf(t), k = g.kingOf(t);
  g.rel[0][1] = g.rel[1][0] = 'war'; p.heirs = 0;
  const keep = g.addBuilding('keep', t, Math.round(k.x) + 3, Math.round(k.y) - 1, true); g.recomputeWalk();
  g.addUnit('scout', PLAYER, k.x + 4, k.y + 2);
  for (let i = 0; i < 40 && !k.inside; i++) g.tick(0.25);
  assert.equal(k.inside, keep.id, 'the last of the line is safe behind walls');
  void seat; void updateAI;
});

test('gaps: a new match forgets the last one\'s war losses and spy reports; a save keeps them', () => {
  const g = mk(); g.losses['0>1'] = 9; g.spyIntel['0>1'] = g.time;
  const data = JSON.parse(JSON.stringify(g.serialize()));
  g.reset({ seed: 9, houses: 3, ai: false });
  assert.deepEqual(g.losses, {}); assert.deepEqual(g.spyIntel, {});
  g.restore(data); assert.equal(g.losses['0>1'], 9, 'restored with the save');
});

test('gaps: an ultimatum is a letter - pay and the peace holds; refuse and it is war', () => {
  const fake = (g) => { g._stance['1>0'] = { at: g.time, war: 0.9, peace: 0, threat: 0.8, temptation: 0.5, ties: 0, reasons: [{ kind: 'threat', w: 0.8, text: 'x', you: '6 of your soldiers stand in our land' }] }; };
  const g = mk(); g.known[0][1] = g.known[1][0] = true; g.players[PLAYER].gold = 500;
  fake(g); assert.equal(pressWar(g, 1, PLAYER), false, 'no war yet: an ultimatum first');
  const o = g.offers.find((x) => x.from === 1 && x.to === PLAYER && x.kind === 'tribute');
  assert.ok(o && /Your|your/.test(o.text) && !/You sways/.test(o.text), 'a letter that speaks to you: ' + (o && o.text));
  assert.ok(g.respondOffer(PLAYER, 1, true, o.id), 'paid'); fake(g);
  assert.equal(pressWar(g, 1, PLAYER), false); assert.notEqual(g.rel[1][0], 'war', 'paying keeps the peace');
  g.time += 400; g.players[1].appeased = {}; g.players[1].ultimatum = null; fake(g);
  pressWar(g, 1, PLAYER); const o2 = g.offers.find((x) => x.from === 1 && x.kind === 'tribute');
  g.respondOffer(PLAYER, 1, false, o2.id); fake(g);
  assert.equal(pressWar(g, 1, PLAYER), true); assert.equal(g.rel[1][0], 'war', 'refusing is war');
  // T-161: an ultimatum the house let drop is old news; pressing again months later warns afresh, never war at once
  const h = mk(); h.known[0][1] = h.known[1][0] = true; h.players[PLAYER].gold = 500;
  fake(h); pressWar(h, 1, PLAYER); const first = h.players[1].ultimatum; assert.ok(first);
  h.time += STANCE_D.stale + 1; h.offers = h.offers.filter((x) => x.id !== first.id); fake(h);   // its letter long expired
  assert.equal(pressWar(h, 1, PLAYER), false, 'no war on a stale ultimatum'); assert.notEqual(h.rel[1][0], 'war');
  assert.equal(h.players[1].ultimatum.at, h.time, 'a fresh ultimatum'); assert.ok(h.offers.some((x) => x.from === 1 && x.kind === 'tribute' && x.id === h.players[1].ultimatum.id));
});

test('gaps: you can pull down a building of your own (a third back) or cancel a site (four fifths back)', () => {
  const g = mk(); const h = g.seatOf(PLAYER), p = g.players[PLAYER];
  const b = g.addBuilding('barracks', PLAYER, h.tx + 9, h.ty - 9, true), u = g.addUnit('footman', PLAYER, b.x, b.y);
  g.cmdEnter([u], b); u.inside = b.id; b.garrison.push(u.id);
  const w0 = p.wood; assert.ok(g.applyIntent({ team: PLAYER, type: 'demolish', buildingId: b.id }));
  assert.ok(!g.buildings.includes(b), 'gone'); assert.equal(p.wood - w0, Math.floor(140 * 0.3)); assert.equal(u.inside, null, 'those inside step out');
  const site = g.addBuilding('market', PLAYER, h.tx - 9, h.ty + 9, false); site.built = 0.2;
  const w1 = p.wood; g.demolish(PLAYER, site.id); assert.equal(p.wood - w1, Math.floor(120 * 0.8));
  const foe = g.buildings.find((x) => x.team === 1) || g.addBuilding('barracks', 1, 5, 5, true);
  assert.equal(g.demolish(PLAYER, foe.id), false, 'not someone else\'s');
});

test('science: academies make learning; research follows the tree, and silver pays for the deeper arts', () => {
  const g = mk(); const h = g.seatOf(PLAYER), p = g.players[PLAYER];
  assert.ok(g.researchBlock(PLAYER, 'husbandry'), 'no academy, no research');
  const ac = g.addBuilding('academy', PLAYER, h.tx + 9, h.ty - 9, true); g.recomputeWalk();
  assert.ok(/Masonry/.test(g.researchBlock(PLAYER, 'metallurgy')), 'Metallurgy needs Masonry first');
  assert.ok(g.applyIntent({ team: PLAYER, type: 'research', tech: 'masonry' }));
  run(g, 3); assert.ok(p.learning > 0 && p.learnRate >= 0.2, 'the academy makes learning');
  g.addUnit('scholar', PLAYER, ac.x + 1, ac.y + 2); g.addUnit('scholar', PLAYER, ac.x - 1, ac.y + 2); run(g, 3);
  assert.ok(p.learnRate > 0.35, 'scholars beside it study faster: ' + p.learnRate);
  p.learning = TECH.masonry.cost.learning - 0.1; run(g, 1); assert.ok(g.hasTech(PLAYER, 'masonry') && p.research === null && p.sci === 1);   // (prices from the rules: they change)
  p.silver = 0; assert.ok(/silver/.test(g.researchBlock(PLAYER, 'metallurgy')), 'the deeper arts cost silver');
  p.silver = 20; assert.ok(g.startResearch(PLAYER, 'metallurgy')); assert.equal(p.silver, 20 - TECH.metallurgy.cost.silver, 'paid up front');
  assert.ok(g.startResearch(PLAYER, 'husbandry')); assert.equal(p.silver, 20, 'refunded when changed');
});

test('weapons: the Armoury needs Metallurgy; it makes kit that soldiers take up, and the kit tells in a fight', () => {
  const g = mk(); g.rel[0][1] = g.rel[1][0] = 'war'; const h = g.seatOf(PLAYER), p = g.players[PLAYER];
  Object.assign(p, { food: 2000, wood: 2000, gold: 2000, stone: 300, iron: 50, steel: 50, silver: 50 });
  g.addBuilding('barracks', PLAYER, h.tx + 9, h.ty - 9, true); g.addBuilding('foundry', PLAYER, h.tx - 9, h.ty - 9, true); g.addBuilding('forge', PLAYER, h.tx + 9, h.ty + 6, true); g.recomputeWalk();
  assert.ok(g.missingFor(PLAYER, 'armoury').some((m) => /Metallurgy/.test(m)), 'locked behind research');
  p.tech.masonry = p.tech.metallurgy = true;
  assert.deepEqual(g.missingFor(PLAYER, 'armoury'), []);
  const arm = g.addBuilding('armoury', PLAYER, h.tx - 9, h.ty + 6, true); g.recomputeWalk();
  assert.ok(/Steelcraft/.test(g.craftBlock(PLAYER, arm, 'sword')), 'swords need Steelcraft');
  assert.ok(g.applyIntent({ team: PLAYER, type: 'craft', buildingId: arm.id, item: 'spear' })); g.craft(PLAYER, arm.id, 'mail');
  run(g, 20); assert.equal(p.gear.spear, 1); assert.equal(p.gear.mail, 1);
  const plain = g.addUnit('footman', PLAYER, arm.x + 30, arm.y), kit = g.addUnit('footman', PLAYER, arm.x + 2, arm.y + 3);
  run(g, 3); assert.equal(kit.gear?.weapon, 'spear', 'an idle soldier near the armoury takes up spears'); assert.equal(kit.gear?.armour, 'mail');
  assert.ok(kit.maxHp > plain.maxHp * 1.2, 'mail adds health'); assert.ok(g.shownDamage(kit) > g.shownDamage(plain) + 1.5, 'spears add damage');
  assert.equal(p.gear.spear, 0, 'taken from the store');
  p.tech.steelcraft = true; g.craft(PLAYER, arm.id, 'sword'); run(g, 12); run(g, 3);
  assert.equal(kit.gear.weapon, 'sword', 'swaps up to a sword'); assert.equal(p.gear.spear, 1, 'and hands the spears back');
  p.tech.fletching = true; g.craft(PLAYER, arm.id, 'longbow'); run(g, 10);
  const bow = g.addUnit('bowman', PLAYER, arm.x + 2, arm.y - 3), r0 = g.rangeOf(bow); run(g, 3);
  assert.ok(g.rangeOf(bow) > r0 + 1, 'longbows shoot further');
});

test('science: Medicine mends idle soldiers', () => {
  const g = mk(); const h = g.seatOf(PLAYER), p = g.players[PLAYER];
  const u = g.addUnit('footman', PLAYER, h.x + 6, h.y + 6); u.hp = 30; run(g, 5); const hp0 = u.hp;
  p.tech.husbandry = p.tech.medicine = true; run(g, 5);
  assert.ok(u.hp > hp0 + 2, `mends with Medicine ${hp0} -> ${u.hp}`);
});

test('gaps: pulling down an armoury gives back the goods for kit not yet made; spies learn a rival\'s research and kit', () => {
  const g = mk(); const h = g.seatOf(PLAYER), p = g.players[PLAYER];
  Object.assign(p, { wood: 500, iron: 20, gold: 500, stone: 100 }); p.tech.masonry = p.tech.metallurgy = true;
  const arm = g.addBuilding('armoury', PLAYER, h.tx - 9, h.ty + 6, true);
  g.craft(PLAYER, arm.id, 'mail'); g.craft(PLAYER, arm.id, 'mail');
  const iron = p.iron; g.demolish(PLAYER, arm.id);
  assert.equal(p.iron - iron, 8, 'both mail orders refunded');
  const q = g.players[1]; q.research = 'fletching'; q.gear = { spear: 3 };
  g.known[0][1] = g.known[1][0] = true; g.spyIntel[PLAYER + '>1'] = g.time;
  const s = intel(g, 1).secrets;
  assert.equal(s.research, 'Fletching'); assert.ok(s.kit.some((k) => /3 spears/.test(k)));
  assert.ok(intel(g, 1).techs, 'a spied house\'s techs are known');
});

test('gaps: with an armoury standing, the forge leaves steel for kit', () => {
  const g = mk(); const h = g.seatOf(PLAYER), p = g.players[PLAYER];
  g.addBuilding('forge', PLAYER, h.tx + 9, h.ty + 6, true); g.addBuilding('armoury', PLAYER, h.tx - 9, h.ty + 6, true);
  p.steel = 10; run(g, 20);
  assert.equal(p.arms, 0, 'the forge does not eat the armoury\'s steel'); assert.equal(p.steel, 10);
  p.steel = 14; run(g, 20); assert.equal(p.arms, 1, 'above the reserve it still makes arms'); assert.equal(p.steel, 8);
});

test('gaps: a rival house shows the doctrine its people play by', () => {
  const g = mk(); g.known[0][1] = g.known[1][0] = true;
  assert.ok(['granary', 'legion', 'hold', 'hearth', 'raid'].includes(intel(g, 1).doctrine), 'doctrine: ' + intel(g, 1).doctrine);
  assert.equal(intel(g, PLAYER).doctrine, null, 'not shown for your own house');
});

test('placement: a small building cannot sit flush against a big one, nor any building against a village', () => {
  const g = mk(); const h = g.seatOf(PLAYER); Object.assign(g.players[PLAYER], { food: 9999, wood: 9999, gold: 9999, stone: 999 }); g.fogOn = false;
  const keep = g.addBuilding('keep', PLAYER, h.tx + 10, h.ty - 12, true); g.recomputeWalk();
  assert.equal(g.canPlace(PLAYER, 'market', keep.tx + keep.size, keep.ty + 1).ok, false, 'flush against the keep\'s east side');
  assert.equal(g.canPlace(PLAYER, 'market', keep.tx + 1, keep.ty + keep.size).ok, false, 'flush against its south side');
  const v = g.villages.find((x) => x.owner < 0);
  const r = g.canPlace(PLAYER, 'market', v.tx + v.size, v.ty);
  assert.equal(r.ok, false); 
});

test('movement: nobody is left inside a footprint or pushed onto water; people leaving a building spread out', () => {
  const g = mk(); const h = g.seatOf(PLAYER); g.fogOn = false;
  const u = g.addUnit('footman', PLAYER, h.x + 12.5, h.y - 9.5);
  const b = g.addBuilding('barracks', PLAYER, Math.floor(u.x) - 1, Math.floor(u.y) - 1, true); g.recomputeWalk();
  run(g, 0.5); assert.equal(g.walk[Math.floor(u.y) * g.W + Math.floor(u.x)], 1, 'a building raised over him: he steps off');
  let wt = -1; for (let i = 0; i < g.W * g.H && wt < 0; i++) if (g.terrain[i] === 2 && g.walk[i + 1] && g.walk[i + 2]) wt = i;
  if (wt >= 0) {
    const wx = wt % g.W, wy = Math.floor(wt / g.W), crowd = [0, 1, 2, 3, 4, 5].map(() => g.addUnit('serf', PLAYER, wx + 1.15, wy + 0.5));
    run(g, 3); assert.ok(crowd.every((c) => g.walk[Math.floor(c.y) * g.W + Math.floor(c.x)] === 1), 'the crowd never shoves anyone into the water');
  }
  const k = g.addBuilding('keep', PLAYER, h.tx + 14, h.ty + 10, true); g.recomputeWalk();
  const men = [0, 1, 2, 3, 4, 5].map(() => g.addUnit('footman', PLAYER, k.x, k.y)); men.forEach((m) => { m.inside = k.id; k.garrison.push(m.id); });
  g.leave(PLAYER, k.id);
  let close = 0; for (let i = 0; i < men.length; i++) for (let j = i + 1; j < men.length; j++) if (Math.hypot(men[i].x - men[j].x, men[i].y - men[j].y) < 0.3) close++;
  assert.ok(close <= 1, `six step out of a keep without piling up (${close} pairs on top of each other)`); void b;
});

test('placement: bushes and deposits under a village are part of it, not gathered', () => {
  const g = mk(); const v = g.villages[0];
  const n = g.resources.find((r) => r.kind === 'berry') || g.resources[0]; const ox = n.x, oy = n.y; n.x = v.tx + 1; n.y = v.ty + 1; g.resAt[n.y * g.W + n.x] = g.resources.indexOf(n);
  g.recomputeWalk(); assert.equal(n.covered, true); assert.equal(g.cmdGather([g.addUnit('serf', PLAYER, v.x, v.y + 3)], n), false); void ox; void oy;
});

test('draw order: someone beside a building\'s east or south side is drawn in front of it, someone behind it behind', () => {
  const b = { tx: 10, ty: 10, size: 3 }, bz = b.tx + b.ty + b.size * 2 - 1;
  const east = { o: { x: 13.4, y: 10.4 }, k: 3, z: 13.4 + 10.4 + 0.2 }, behind = { o: { x: 11.5, y: 9.3 }, k: 3, z: 0 }, tree = { o: { x: 10, y: 13 }, k: 0, z: 10 + 13 + 1 };
  behind.z = bz + 3;   // even if its own key would put it in front
  const items = [{ o: b, k: 2, z: bz }, east, behind, tree];
  Renderer.prototype.orderAround.call({}, items);
  assert.ok(east.z > bz, 'east of the back corner: in front'); assert.ok(behind.z < bz, 'north of it: behind'); assert.ok(tree.z > bz, 'a tree off its south side: in front');
});

test('gaps: an ultimatum never asks more than you hold, so it can always be answered', () => {
  const fake = (g) => { g._stance['1>0'] = { at: g.time, war: 0.9, peace: 0, threat: 0.8, temptation: 0.5, ties: 0, reasons: [{ kind: 'threat', w: 0.8, text: 'x', you: 'your army gathers too close' }] }; };
  for (const purse of [0, 25, 1000]) {
    const g = mk(); g.known[0][1] = g.known[1][0] = true; g.players[PLAYER].gold = purse; fake(g);
    pressWar(g, 1, PLAYER); const o = g.offers.find((x) => x.from === 1 && x.kind === 'tribute');
    assert.ok(o.amount <= purse, `asks ${o.amount} of a purse of ${purse}`);
    assert.ok(g.respondOffer(PLAYER, 1, true, o.id), 'and paying it works'); fake(g);
    assert.equal(pressWar(g, 1, PLAYER), false); assert.notEqual(g.rel[1][0], 'war');
  }
});

test('gaps: a ranked recruit drilled into a soldier keeps the health his rank, deeds and the Drill research give', () => {
  const g = mk(); const h = g.seatOf(PLAYER), p = g.players[PLAYER];
  Object.assign(p, { food: 999, wood: 999, gold: 999 }); p.tech.drill = true;
  const k = g.addBuilding('keep', PLAYER, h.tx + 10, h.ty - 12, true); g.recomputeWalk();
  const u = g.addUnit('recruit', PLAYER, k.x, k.y + 3); u.rank = 2; g.earnDeed(u, 'survivor');
  const fresh = g.addUnit('footman', PLAYER, k.x + 3, k.y + 3);
  u.inside = k.id; k.garrison.push(u.id); g.drill(PLAYER, k.id, u.id, 'footman'); run(g, 20);
  assert.equal(u.kind, 'footman'); assert.ok(u.maxHp > fresh.maxHp * 1.25, `a veteran footman ${u.maxHp} vs a fresh one ${fresh.maxHp}`);
});

test('gaps: a rival king finds room in a keep full of recruits', () => {
  const g = new Game({ seed: 8, houses: 3, ai: true }); const t = 1, p = g.players[t], k = g.kingOf(t);
  g.rel[0][1] = g.rel[1][0] = 'war'; p.heirs = 0;
  const keep = g.addBuilding('keep', t, Math.round(k.x) + 3, Math.round(k.y) - 1, true); g.recomputeWalk();
  for (let i = 0; i < 8; i++) { const r = g.addUnit('recruit', t, keep.x, keep.y); r.inside = keep.id; keep.garrison.push(r.id); }
  g.addUnit('scout', PLAYER, k.x + 4, k.y + 2);
  for (let i = 0; i < 40 && !k.inside; i++) g.tick(0.25);
  assert.equal(k.inside, keep.id, 'a recruit steps out and the last of the line goes in');
});

test('gaps: panels count garrisoned soldiers; a march re-plans round a new site; rival barracks face the nearest rival seat', () => {
  const g = mk(); const h = g.seatOf(PLAYER); g.fogOn = false; Object.assign(g.players[PLAYER], { food: 9999, wood: 9999, gold: 9999, stone: 999 });
  const k = g.addBuilding('keep', PLAYER, h.tx + 12, h.ty - 12, true); g.recomputeWalk();
  const a = g.addUnit('footman', PLAYER, k.x, k.y + 4), b = g.addUnit('footman', PLAYER, k.x + 1, k.y + 4); b.inside = k.id; k.garrison.push(b.id);
  assert.equal(g.standings().find((s) => s.team === PLAYER).army, 2, 'the soldier in the keep is counted');
  const m = g.addUnit('footman', PLAYER, h.x + 20, h.y + 4); g.cmdMove([m], h.x + 34, h.y + 4); run(g, 0.2);
  const mid = m.path[Math.floor(m.path.length / 2)];
  g.place(PLAYER, 'cottage', mid[0] - 1, mid[1] - 1, null);
  assert.ok(!m.path.some(([px, py]) => g.block[Math.floor(py) * g.W + Math.floor(px)]), 'the march no longer runs through the site'); void a;
  const seat = g.seatOf(1), foe = g.seatOf(PLAYER), angs = [];
  for (let i = 0; i < 12; i++) { const sp = findSpot(g, 1, seat, 'barracks'); if (sp) angs.push(Math.cos(Math.atan2(sp[1] + 1.5 - seat.y, sp[0] + 1.5 - seat.x) - Math.atan2(foe.y - seat.y, foe.x - seat.x))); }
  assert.ok(angs.reduce((x, y) => x + y, 0) / angs.length > 0, 'barracks lean toward the nearest rival');
});

test('gaps: a rival does not leave a mine standing that nobody can dig', () => {
  const g = mk(); const t = 1, seat = g.seatOf(t), p = g.players[t];
  const ore = g.resources.filter((n) => ['iron', 'coal', 'copper', 'silver'].includes(n.kind) && !(g.minePower(t, n.x, n.y) > 0)).sort((a, b) => Math.hypot(a.x - seat.x, a.y - seat.y) - Math.hypot(b.x - seat.x, b.y - seat.y))[0];
  const m = g.addBuilding('mine', t, ore.x - 1, ore.y - 1, true); m.nodeIds = [ore.id]; m.ore = ore.kind; g.recomputeWalk();
  g.refreshCrews(); assert.equal(m._crew.n, 0, 'no village in reach');
  m.idleT = 200; p.campT = 999; g.time = 400; treasury(g, t, p, seat, []);
  assert.ok(!g.buildings.includes(m), 'pulled down');
});

test('T28: a mine counts only the hands the standing mines leave; a broke rival pulls an empty mine down after a minute', () => {
  const g = mk(); const t = 1, seat = g.seatOf(t), p = g.players[t];
  // a village whose spare hands all dig at one mine of ours: a second deposit beside it shows no power, the preview says why
  const v = g.villages.find((x) => x.owner < 0 && g.mineVillages(t, x.x, x.y).find((e) => e.v === x)?.spare > 0);
  v.pop = 20; const spare = g.mineVillages(t, v.x, v.y).find((e) => e.v === v).spare; assert.ok(spare > 0 && spare <= MINE_MAX_WORKERS, 'village has a few hands');
  const others = g.mineVillages(t, v.x + 3, v.y).filter((e) => e.v !== v); for (const e of others) e.v.pop = 0;
  assert.ok(g.minePower(t, v.x + 3, v.y) > 0, 'free hands before any mine');
  const m = g.addBuilding('mine', t, Math.floor(v.x) + 2, Math.floor(v.y) + 2, true); m.ore = 'iron'; m.nodeIds = []; g.refreshCrews();
  assert.ok(m._crew.n > 0, 'the first mine takes its crew');
  assert.equal(m._crew.n, spare, 'it takes every spare hand');
  assert.equal(g.minePower(t, v.x + 3, v.y), 0, 'nothing left for a second mine');
  const e = g.mineVillages(t, v.x + 3, v.y).find((x) => x.v === v); assert.ok(e.spare > 0 && e.free === 0, 'spare kept for the rings, free is what is left');
  // a second mine there anyway: no diggers, and the ledger knows villages are in reach (their hands dig elsewhere), not that there are none
  const m2 = g.addBuilding('mine', t, Math.floor(v.x) - 4, Math.floor(v.y) - 4, true); m2.ore = 'coal'; m2.nodeIds = []; g.refreshCrews();
  const row = labour(g, t).mines.find((x) => x.id === m2.id); assert.equal(row.n, 0, 'no hands left'); assert.ok(row.reach > 0, 'villages in reach');
  g.removeBuilding?.(m2); m2.hp = 0;
  // a mine with no crew and no means to found a camp: down after 60 s, not 180
  const ore = g.resources.filter((n) => ['iron', 'coal', 'copper', 'silver'].includes(n.kind) && !(g.minePower(t, n.x, n.y) > 0)).sort((a, b) => Math.hypot(a.x - seat.x, a.y - seat.y) - Math.hypot(b.x - seat.x, b.y - seat.y))[0];
  const d = g.addBuilding('mine', t, ore.x - 1, ore.y - 1, true); d.nodeIds = [ore.id]; d.ore = ore.kind; g.recomputeWalk(); g.refreshCrews();
  d.idleT = 70; p.campT = 999; g.time = 400; p.wood = 9999; p.gold = 9999; p.stone = 9999;
  treasury(g, t, p, seat, []); assert.ok(g.buildings.includes(d), 'a camp can still be founded: it waits');
  p.wood = 100; treasury(g, t, p, seat, []); assert.ok(!g.buildings.includes(d), 'no timber for a camp: pulled down');
});

// ---- T01: stances and attack-move -----------------------------------------------------------------------
// an open stretch of ground: a w x 3 band of walkable tiles near the player's seat
const openBand = (g, w) => {
  const h = g.seatOf(PLAYER);
  for (let r = 10; r < 60; r++) for (let a = 0; a < 16; a++) {
    const x0 = Math.round(h.x + Math.cos(a * Math.PI / 8) * r), y0 = Math.round(h.y + Math.sin(a * Math.PI / 8) * r);
    let ok = true;
    for (let dx = 0; dx < w && ok; dx++) for (let dy = -1; dy <= 1 && ok; dy++) { const x = x0 + dx, y = y0 + dy; if (x < 1 || y < 1 || x >= g.W - 1 || y >= g.H - 1 || !g.walk[y * g.W + x] || g.buildingAt(x + 0.5, y + 0.5) || g.villageAt(x + 0.5, y + 0.5)) ok = false; }
    if (ok) return [x0 + 0.5, y0 + 0.5];
  }
  throw new Error('no open ground');
};
const quiet = (g) => { for (const u of g.units) if (u.team !== PLAYER) u.stance = 'passive'; for (const u of g.units) if (u.team === PLAYER && u.kind !== 'serf') u.stance = 'passive'; };

test('stances: hold ground strikes only what is in reach; no attack never starts a fight; bad stances are refused', () => {
  const g = mk(); g.rel[0][1] = g.rel[1][0] = 'war'; quiet(g);
  const [x, y] = openBand(g, 12);
  const a = g.addUnit('footman', PLAYER, x, y), foe = g.addUnit('recruit', 1, x + 4, y); foe.stance = 'passive';
  assert.equal(g.applyIntent({ type: 'stance', team: PLAYER, ids: [a.id], stance: 'hold' }), true);
  assert.equal(g.applyIntent({ type: 'stance', team: PLAYER, ids: [a.id], stance: 'berserk' }), false);
  run(g, 3);
  assert.equal(a.task.type, 'idle', 'a foe four tiles off is left alone');
  assert.ok(Math.hypot(a.x - x, a.y - y) < 0.6, 'and he did not step off his spot');
  g.applyIntent({ type: 'stance', team: PLAYER, ids: [a.id], stance: 'passive' });
  foe.x = x + 0.9; run(g, 2);
  assert.notEqual(a.task.type, 'attack', 'no attack: even a foe at his elbow is not struck');
  g.applyIntent({ type: 'stance', team: PLAYER, ids: [a.id], stance: 'hold' }); run(g, 3);
  assert.ok(foe.hp < foe.maxHp, 'hold ground: a foe in reach is struck');
  const serf = g.units.find((u) => u.team === PLAYER && u.kind === 'serf');
  assert.equal(g.applyIntent({ type: 'stance', team: PLAYER, ids: [serf.id], stance: 'hold' }), false, 'serfs have no stance');
  assert.equal(g.applyIntent({ type: 'attack', team: PLAYER, ids: [a.id], targetId: foe.id }) !== false, true);
  assert.equal(a.task.type, 'attack', "the player's own order overrides the stance");
});

test('stances: a defensive soldier breaks off a long chase and comes back; an aggressive one keeps on', () => {
  const chase = (stance) => {
    const g = mk(); g.rel[0][1] = g.rel[1][0] = 'war'; quiet(g);
    const [x, y] = openBand(g, 30);
    const a = g.addUnit('footman', PLAYER, x, y); a.stance = stance;
    const foe = g.addUnit('knight', 1, x + 4, y); foe.stance = 'passive';
    g.cmdMove([foe], x + 28, y);   // the foe rides off before blows are traded, so nothing locks him in the fight
    run(g, 0.6);
    assert.equal(a.task.type, 'attack', `${stance}: he takes up the fight`);
    run(g, 14);
    return Math.hypot(a.x - x, a.y - y);
  };
  const def = chase('defensive'), agg = chase('aggressive');
  assert.ok(def <= STANCE.leash + 1.5, `defensive came back (${def.toFixed(1)} tiles out)`);
  assert.ok(agg > STANCE.leash + 4, `aggressive kept chasing (${agg.toFixed(1)} tiles out)`);
});

test('attack-move: fights every foe met on the way, then walks on to the spot; a plain march does not', () => {
  const go = (type) => {
    const g = mk(); g.rel[0][1] = g.rel[1][0] = 'war'; quiet(g);
    const [x, y] = openBand(g, 26);
    const us = [g.addUnit('footman', PLAYER, x, y), g.addUnit('footman', PLAYER, x, y + 0.9)];
    us.forEach((u) => { u.stance = 'passive'; });   // the order, not the stance, picks the fights
    const foe = g.addUnit('recruit', 1, x + 10, y + 1); foe.stance = 'passive';
    assert.equal(g.applyIntent({ type, team: PLAYER, ids: us.map((u) => u.id), x: x + 22, y }), true);
    if (type === 'amove') assert.equal(us[0].task.type, 'amove');
    run(g, 25);
    return { foe, us, g, x, y };
  };
  const am = go('amove');
  assert.ok(am.foe.hp <= 0, 'the foe on the way was cut down');
  assert.ok(am.us.every((u) => u.hp > 0 && Math.hypot(u.x - (am.x + 22), u.y - am.y) < 3), 'and they went on to the spot');
  assert.ok(am.us.every((u) => u.task.type === 'idle'));
  const mv = go('move');
  assert.ok(mv.foe.hp > 0, 'a plain march walks past');
  // the order and the stance survive a save
  const g = am.g, u = am.us[0]; u.stance = 'defensive'; u.task = { type: 'amove', x: am.x, y: am.y }; g.setPath(u, am.x, am.y);
  const g2 = new Game({ seed: 8, houses: 3, ai: false }).restore(JSON.parse(JSON.stringify(g.serialize())));
  const u2 = g2.byId.get(u.id);
  assert.equal(u2.stance, 'defensive'); assert.equal(u2.task.type, 'amove');
  assert.equal(g.applyIntent({ type: 'amove', team: PLAYER, ids: [u.id], x: NaN, y: 3 }), false, 'a bad spot is refused');
  // T-048: a minimap right-click once sent no spot at all and threw inside nodeAt
  assert.equal(g.applyIntent({ type: 'context', team: PLAYER, ids: [u.id], x: undefined, y: undefined }), false);
  assert.equal(g.applyIntent({ type: 'move', team: PLAYER, ids: [u.id], x: undefined, y: 4 }), false);
});

test('waypoints (T02): Shift-queued legs are walked in turn, attack-move legs fight on the way, and the queue survives a save', () => {
  const g = mk(); g.rel[0][1] = g.rel[1][0] = 'war'; quiet(g);
  const [x, y] = openBand(g, 26);
  const u = g.addUnit('footman', PLAYER, x, y); u.stance = 'passive';
  assert.equal(g.applyIntent({ type: 'context', team: PLAYER, ids: [u.id], x: x + 8, y }), true);
  assert.equal(g.applyIntent({ type: 'context', team: PLAYER, ids: [u.id], x: x + 20, y, queue: true }), true);
  assert.equal(g.applyIntent({ type: 'move', team: PLAYER, ids: [u.id], x: x + 4, y, queue: true }), true);
  assert.equal(u.task.type, 'move'); assert.equal(u.task.next.length, 2, 'two legs wait');
  // a save keeps the legs still to walk
  const g2 = new Game({ seed: 8, houses: 3, ai: false }).restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.equal(g2.byId.get(u.id).task.next.length, 2);
  let far = 0; for (let t = 0; t < 30; t += 0.1) { g.tick(0.1); far = Math.max(far, u.x - x); }
  assert.ok(far > 18, `he went out to the second leg (${far.toFixed(1)} tiles)`);
  assert.ok(Math.abs(u.x - (x + 4)) < 1.5 && u.task.type === 'idle', `and came back to the third (${(u.x - x).toFixed(1)})`);
  // a plain order (no Shift) clears the queue
  g.applyIntent({ type: 'move', team: PLAYER, ids: [u.id], x: x + 12, y }); g.applyIntent({ type: 'move', team: PLAYER, ids: [u.id], x: x + 20, y, queue: true });
  g.applyIntent({ type: 'move', team: PLAYER, ids: [u.id], x: x + 6, y }); assert.ok(!u.task.next?.length, 'a fresh order starts a fresh march');
  // an attack-move leg queued after a plain march fights the foe met on it, then walks on
  const h = mk(); h.rel[0][1] = h.rel[1][0] = 'war'; quiet(h);
  const a = h.addUnit('footman', PLAYER, x, y); a.stance = 'passive';
  const foe = h.addUnit('recruit', 1, x + 15, y); foe.stance = 'passive';
  h.applyIntent({ type: 'move', team: PLAYER, ids: [a.id], x: x + 8, y });
  h.applyIntent({ type: 'amove', team: PLAYER, ids: [a.id], x: x + 22, y, queue: true });
  for (let t = 0; t < 2; t += 0.1) h.tick(0.1);
  assert.ok(foe.hp > 0 && a.task.type === 'move', 'the first leg is a plain march');
  for (let t = 0; t < 30; t += 0.1) h.tick(0.1);
  assert.ok(foe.hp <= 0, 'the attack-move leg cut the foe down');
  assert.ok(Math.hypot(a.x - (x + 22), a.y - y) < 2.5, 'and he walked on to its end');
});

test('marching together (T02): a mixed group keeps to its slowest member; a lone rider or a group of one kind does not wait', () => {
  const g = mk(); quiet(g);
  const [x, y] = openBand(g, 26);
  const f = g.addUnit('footman', PLAYER, x, y), k = g.addUnit('knight', PLAYER, x, y + 0.9);
  g.applyIntent({ type: 'move', team: PLAYER, ids: [f.id, k.id], x: x + 22, y });
  assert.equal(k.task.pace, UNITS.footman.speed);
  for (let t = 0; t < 4; t += 0.1) g.tick(0.1);
  assert.ok(Math.abs((k.x - x) - (f.x - x)) < 1.2, `they keep together (footman ${(f.x - x).toFixed(1)}, knight ${(k.x - x).toFixed(1)})`);
  const lone = g.addUnit('knight', PLAYER, x, y - 0.9);
  g.applyIntent({ type: 'move', team: PLAYER, ids: [lone.id], x: x + 22, y: y - 1 });
  assert.ok(!lone.task.pace, 'a lone rider rides at his own speed');
  const two = [g.addUnit('knight', PLAYER, x, y), g.addUnit('knight', PLAYER, x, y)];
  g.applyIntent({ type: 'amove', team: PLAYER, ids: two.map((u) => u.id), x: x + 22, y });
  assert.ok(two.every((u) => !u.task.pace), 'riders together need no pace');
});

test('formations (T02): a line puts fighters in front across the march and faces it; a box rings the bowmen; loose spreads out; saved', () => {
  const g = mk(); quiet(g);
  const [x, y] = openBand(g, 26);
  const foot = [0, 1, 2, 3].map((i) => g.addUnit('footman', PLAYER, x, y + i * 0.9)), bows = [0, 1, 2, 3].map((i) => g.addUnit('bowman', PLAYER, x + 1, y + i * 0.9));
  const all = [...bows, ...foot], ids = all.map((u) => u.id);   // bowmen listed first: the formation still puts the footmen in front
  assert.equal(g.formOf(all), 'mass', 'a group starts in a mass');
  assert.equal(g.applyIntent({ type: 'formation', team: PLAYER, ids, form: 'line' }), true);
  assert.equal(g.applyIntent({ type: 'formation', team: PLAYER, ids, form: 'wedge' }), false, 'an unknown formation is refused');
  assert.ok(all.every((u) => u.form === 'line'));
  g.applyIntent({ type: 'move', team: PLAYER, ids, x: x + 18, y: y + 1 });
  run(g, 20);
  const fx = Math.min(...foot.map((u) => u.x)), bx = Math.max(...bows.map((u) => u.x));
  assert.ok(fx > bx + 0.5, `footmen stand ahead of the bowmen (front ${fx.toFixed(1)}, back ${bx.toFixed(1)})`);
  const ys = foot.map((u) => u.y); assert.ok(Math.max(...ys) - Math.min(...ys) > 2.5, 'the front rank stretches across the march');
  assert.ok(all.every((u) => u.task.type === 'idle' && u.task.face && u.task.face[0] > 0.9), 'and they face the way they marched');
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) assert.ok(Math.hypot(all[i].x - all[j].x, all[i].y - all[j].y) > 0.5, 'nobody stacks');
  // box: the bowmen inside, the footmen on the edge (nine: one cell in the middle)
  const box = [g.addUnit('bowman', PLAYER, x, y + 5), ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => g.addUnit('footman', PLAYER, x + (i % 4), y + 6 + Math.floor(i / 4)))];
  g.setFormation(box, 'box'); const s = g.formSlots(box, x + 10, y + 6), [cx, cy] = s.at.get(box[0]);
  assert.ok(Math.hypot(cx - (x + 10 - 1.1), cy - (y + 6)) < 0.2, `the bowman takes the middle cell (${cx.toFixed(2)}, ${cy.toFixed(2)})`);
  // loose spreads wider than mass
  const spread = (form) => { g.setFormation(foot, form); const at = [...g.formSlots(foot, x + 10, y).at.values()]; return Math.max(...at.map(([a, b]) => Math.hypot(a - x - 10, b - y))); };
  assert.ok(spread('loose') > spread('mass') * 1.8, 'loose stands wider apart');
  // kept by a save
  const g2 = new Game({ seed: 8, houses: 3, ai: false }).restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.equal(g2.byId.get(bows[0].id).form, 'line'); assert.ok(g2.byId.get(bows[0].id).task.face, 'the facing is saved');
  // idle soldiers form up where they stand when the formation is picked
  const h = mk(); quiet(h); const loose = [0, 1, 2].map((i) => h.addUnit('footman', PLAYER, x + i * 0.3, y + i * 3));
  h.applyIntent({ type: 'formation', team: PLAYER, ids: loose.map((u) => u.id), form: 'line' });
  assert.ok(loose.every((u) => u.task.type === 'move'), 'idle soldiers step into the line');
});

test('stances: rival houses stand their home guard defensive at peace and send their attacks aggressive', () => {
  const g = new Game({ seed: 8, houses: 3, ai: true }); const t = 1, seat = g.seatOf(t);
  const guard = [0, 1, 2].map((i) => g.addUnit('footman', t, seat.x + i, seat.y + 4));
  g.time = 30; g.players[t].think = 0; updateAI(g, 0.01);
  assert.ok(guard.every((u) => u.stance === 'defensive'), guard.map((u) => u.stance).join());
  const army = [0, 1, 2, 3, 4, 5, 6].map((i) => g.addUnit('footman', t, seat.x + i * 0.8, seat.y + 5));
  g.rel[1][0] = g.rel[0][1] = 'war'; g.known[t][0] = true; g.time = 900; g.players[t].think = 0; updateAI(g, 0.01);
  assert.ok(army.some((u) => u.stance === 'aggressive' && u.task.type === 'attack'), 'the war host goes out aggressive');
});

test('combat feedback (T06): a struck village warns its owner; alerts and damage numbers only with a UI; a load clears them', () => {
  const g = mk(); g.rel[0][1] = g.rel[1][0] = 'war';
  const home = g.seatOf(PLAYER); assert.equal(home.type, 'village', 'the player starts in a home village');
  const foe = g.addUnit('footman', 1, home.x + 2, home.y + 2); foe.hp = foe.maxHp = 9999;
  g.events.length = 0; g.hitVillage(foe, home, 5, UNITS.footman);
  assert.ok(g.events.some((e) => e.team === PLAYER && /village of .* is under attack/.test(e.text)), 'the owner hears the village is attacked');
  assert.equal(g.alerts.length, 0, 'no alert spots without a UI (headless sim)');
  const u = g.addUnit('footman', PLAYER, home.x + 4, home.y + 4);
  g.dmgNums = true; g.damage(u, 7, 1, foe);
  assert.equal(g.floaters.filter((f) => f.res === 'hurt').length, 0, 'no damage numbers without a UI');
  g.sfxOn = true; g.damage(u, 7, 1, foe); g.damage(u, 3, 1, foe);
  assert.equal(g.alerts.length, 1, 'blows near each other share one alert spot');
  assert.ok(g.floaters.some((f) => f.res === 'hurt' && f.text === '-7'), 'a damage number when chosen');
  g.dmgNums = false; const n = g.floaters.length; g.damage(u, 2, 1, foe); assert.equal(g.floaters.length, n, 'off by default');
  const far = g.addUnit('footman', PLAYER, home.x + 40, home.y + 40); g.damage(far, 1, 1, foe);
  assert.equal(g.alerts.length, 2, 'a blow far away is a second alert');
  g.damage(foe, 5, PLAYER, u); assert.equal(g.alerts.length, 2, 'our own blows raise no alert');
  g.rel[0][1] = g.rel[1][0] = 'peace'; run(g, 11); assert.equal(g.alerts.length, 0, 'alerts fade after ten seconds');
  g.damage(u, 1, 1, foe); const save = g.serialize(); assert.ok(!('alerts' in save));
  const h = new Game({ seed: 8, houses: 3, ai: false }).restore(JSON.parse(JSON.stringify(save))); assert.deepEqual(h.alerts, []);
});

test('gaps: the "Raise an army" step counts soldiers garrisoned in a keep (T-050)', () => {
  const g = mk(), step = OBJECTIVES.find((o) => o.id === 'army'), h = g.seatOf(PLAYER);
  const k = g.addBuilding('keep', PLAYER, Math.round(h.x - 9), Math.round(h.y), true);
  const us = Array.from({ length: 8 }, (_, i) => g.addUnit('footman', PLAYER, k.x + (i % 4), k.y + 3 + (i >> 2)));
  assert.equal(step.done(g), true);
  for (const u of us) u.inside = k.id;
  assert.equal(step.done(g), true, 'still an army when inside the keep');
});

test('the build stamp (T-055): index.html carries an import map that versions every module in js/', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), m = html.match(/<script type="importmap">([\s\S]*?)<\/script>/);
  assert.ok(m, 'index.html has an import map (run node tools/stamp.js)');
  const imports = JSON.parse(m[1]).imports, build = html.match(/window\.__BUILD = '([^']*)'/)?.[1];
  for (const f of readdirSync(new URL('../js/', import.meta.url)).filter((f) => f.endsWith('.js'))) assert.equal(imports[`./js/${f}`], `./js/${f}?v=${build}`, `js/${f} is stamped with the build`);
});

test('playtest 2026-10-14: "not enough goods" names what is missing', () => {
  const g = mk(), p = g.players[PLAYER]; Object.assign(p, { food: 999, wood: 300, gold: 100, stone: 35 });
  const r = g.canPlace(PLAYER, 'keep', g.seatOf(PLAYER).tx + 12, g.seatOf(PLAYER).ty + 12);
  assert.equal(r.ok, false); assert.match(r.reason, /50 coin and 5 stone/);
  assert.equal(g.lacking(PLAYER, { wood: 10 }), '', 'nothing lacking, nothing said');
});

test('playtest 2026-10-14: an order to serfs sheltering in a village brings them out to obey (they used to sit inside for ever)', () => {
  const g = mk(), v = g.seatOf(PLAYER), serfs = g.units.filter((u) => u.team === PLAYER && u.kind === 'serf');
  for (const u of serfs) { u.inside = v.id; v.garrison.push(u.id); u.task = { type: 'idle' }; }
  const tree = g.resources.filter((n) => n.kind === 'tree' && n.amount > 0).sort((a, b) => Math.hypot(a.x - v.x, a.y - v.y) - Math.hypot(b.x - v.x, b.y - v.y))[0];
  g.applyIntent({ team: PLAYER, type: 'gather', ids: [serfs[0].id], nodeId: tree.id });
  assert.equal(serfs[0].inside, null, 'out of the village'); assert.equal(serfs[0].task.type, 'gather'); assert.ok(!v.garrison.includes(serfs[0].id));
  g.applyIntent({ team: PLAYER, type: 'move', ids: [serfs[1].id], x: v.x + 6, y: v.y + 6 });
  assert.equal(serfs[1].inside, null); assert.equal(serfs[1].task.type, 'move');
  assert.equal(serfs[2].inside, v.id, 'those not ordered stay inside');
  g.cmdGather([serfs[2]], tree); assert.equal(serfs[2].task.type, 'idle', 'a direct gather call never gives someone inside a task he cannot do');
});

test('playtest 2026-10-14: an heir is crowned where no raider stands; with nowhere safe, at the seat as before', () => {
  const g = mk(); g.rel[0][1] = g.rel[1][0] = 'war';
  const seat = g.seatOf(PLAYER), far = g.villages.filter((v) => v.owner == null || v.owner < 0).sort((a, b) => Math.hypot(a.x - seat.x, a.y - seat.y) - Math.hypot(b.x - seat.x, b.y - seat.y))[0];
  far.owner = PLAYER;
  const at0 = g.thronePlace(PLAYER); assert.ok(Math.hypot(at0.x - seat.x, at0.y - seat.y) < 6, 'in peace, the seat');
  for (let i = 0; i < 3; i++) g.addUnit('footman', 1, seat.x + i, seat.y + 4);
  const at1 = g.thronePlace(PLAYER); assert.ok(Math.hypot(at1.x - far.x, at1.y - far.y) < 6, 'raiders at the seat: crowned at the other village');
  for (let i = 0; i < 3; i++) g.addUnit('footman', 1, far.x + i, far.y + 4);
  const at2 = g.thronePlace(PLAYER); assert.ok(Math.hypot(at2.x - seat.x, at2.y - seat.y) < 6, 'raiders everywhere: the seat');
});

test('playtest 2026-10-14: a struck king always raises his own alarm, saying how many heirs are left', () => {
  const g = mk(), k = g.kingOf(PLAYER), h = g.seatOf(PLAYER);
  g.alertPlayer(g.addBuilding('barracks', PLAYER, Math.round(h.x + 8), Math.round(h.y), true), 1);   // a building's alarm first...
  g.alertPlayer(k, 1);   // ...does not swallow the king's a moment later
  const last = g.events[g.events.length - 1].text; assert.match(last, /under attack!.*2 heirs left/);
  g.players[PLAYER].heirs = 0; g.time += 9; g.alertPlayer(k, 1);
  assert.match(g.events[g.events.length - 1].text, /last of your line/);
});


// ---- espionage: academy spies, rival spies on your villages, watchmen -------------------------------------
const spyIn = (g, team, v) => { const s = g.addUnit('spy', team, v.x + 0.2, v.y + 0.2); g.cmdInfiltrate([s], v); return s; };
// an outlying village of the house (far from its castle, where its pull is weak and a spy can make headway)
const ownVillage = (g, team) => { const h = g.seatOf(team); const v = g.villages.filter((x) => x.owner < 0 && !x.home).sort((a, b) => Math.hypot(b.x - h.x, b.y - h.y) - Math.hypot(a.x - h.x, a.y - h.y))[0]; v.owner = team; v.loyalty = 90; return v; };

test('spies: an academy trains spies as well as a tavern', () => {
  const g = mk(); const h = g.seatOf(PLAYER); g.players[PLAYER].gold = g.players[PLAYER].food = g.players[PLAYER].wood = 999;
  const ac = g.addBuilding('academy', PLAYER, h.tx + 12, h.ty + 2); ac.built = 1;
  assert.equal(g.train(PLAYER, ac.id, 'spy'), true, 'the academy takes the order');
});

test('spies: a rival spy in your village lowers its loyalty and warns you; a watchman of yours catches spies far sooner', () => {
  const caughtAfter = (watch, seed) => {
    const g = mk({ seed }); g.meet(0, 1); const v = ownVillage(g, PLAYER); v.protection = 0;
    if (watch) spyIn(g, PLAYER, v);
    const s = spyIn(g, 1, v); let t = 0;
    while (s.hp > 0 && t < 400) { g.tick(0.25); t += 0.25; }
    return { t, g, v };
  };
  const a = caughtAfter(false, 8);
  assert.ok(a.g.events.length >= 0 && a.t > 0);
  const plain = [8, 9, 10, 11].map((sd) => caughtAfter(false, sd).t), watched = [8, 9, 10, 11].map((sd) => caughtAfter(true, sd).t);
  const avg = (xs) => xs.reduce((p, x) => p + x, 0) / xs.length;
  assert.ok(avg(watched) * 3 < avg(plain), `watched ${avg(watched).toFixed(0)}s vs unwatched ${avg(plain).toFixed(0)}s`);
  // the warning and the falling loyalty
  const g = mk(); g.meet(0, 1); const v = ownVillage(g, PLAYER); v.protection = 0; const l0 = v.loyalty; const seen = [];
  let low = l0; spyIn(g, 1, v); for (let i = 0; i < 80; i++) { g.tick(0.25); low = Math.min(low, v.loyalty); seen.push(...g.events.splice(0).map((e) => e.text)); }
  assert.ok(low < l0 - 3, `loyalty fell while the spy worked (${l0} -> ${low.toFixed(1)})`);
  assert.ok(seen.some((x) => /turning the folk of .* against you/.test(x)), 'the player was warned: ' + seen.slice(-3).join(' | '));
});

test('spies: right-clicking your own village with a spy posts him there as a watchman', () => {
  const g = mk(); const v = ownVillage(g, PLAYER); const s = g.addUnit('spy', PLAYER, v.x + 3, v.y + 3);
  g.contextCommand(PLAYER, [s.id], v.x, v.y);
  assert.equal(s.task.type, 'infiltrate'); assert.equal(s.task.targetId, v.id);
  for (let i = 0; i < 60; i++) g.tick(0.25);
  assert.equal(g.watchmenIn(v), 1, 'he is on watch inside');
});

// ---- trade needs partners: metal is regional ------------------------------------------------------------------
test('ore: the land round each hall holds only its own two metals; the others lie in the open ground or with other houses', () => {
  const metals = ['copper', 'iron', 'coal', 'silver'];
  for (const seed of [3, 7]) {
    const g = new Game({ seed, houses: 4, ai: false }), home = g.W * 0.22;
    let ok = 0, n = 0;
    for (const r of g.resources) {
      if (!metals.includes(r.kind)) continue;
      let best = -1, bd = home; for (let i = 0; i < 4; i++) { const s = g.seatOf(i), d = Math.hypot(r.x - s.x, r.y - s.y); if (d < bd) { bd = d; best = i; } }
      if (best < 0) continue;   // open ground: anything goes
      n++; if ([metals[best % 4], metals[(best + 1) % 4]].includes(r.kind)) ok++;
    }
    assert.ok(n > 0 && ok / n >= 0.9, `seed ${seed}: ${ok} of ${n} metal deposits in a house's land are its own metals`);
    assert.ok(g.resources.some((r) => metals.includes(r.kind) && [0, 1, 2, 3].every((i) => Math.hypot(r.x - g.seatOf(i).x, r.y - g.seatOf(i).y) >= home)), 'and there is metal out in the open ground');
  }
});

// ---- T31 selection, T-058 reset ------------------------------------------------------------------
test('selection: idle soldiers are those standing with no order, queued leg or drill; serfs, spies and the garrisoned are not', () => {
  const g = mk(); const s = g.seatOf(PLAYER);
  const a = g.addUnit('footman', PLAYER, s.x, s.y + 6), b = g.addUnit('bowman', PLAYER, s.x + 2, s.y + 6), c = g.addUnit('knight', PLAYER, s.x + 4, s.y + 6);
  g.addUnit('serf', PLAYER, s.x, s.y + 8); g.addUnit('spy', PLAYER, s.x + 1, s.y + 8);
  b.task = { type: 'move' }; c.task = { type: 'idle', next: [{ x: 1, y: 1 }] };
  const ids = g.idleArmyOf(PLAYER).map((u) => u.id);
  assert.ok(ids.includes(a.id), 'a standing footman is idle');
  assert.ok(!ids.includes(b.id) && !ids.includes(c.id), 'a marching bowman and a knight with a queued leg are not');
  assert.ok(g.idleArmyOf(PLAYER).every((u) => g.militaryOf(PLAYER).includes(u)), 'only soldiers');
});

test('reset: a reused Game plays a seed exactly like a fresh one, and old timers do not silence the new match (T-058)', () => {
  const opts = { seed: 21, houses: 3, ai: true };
  const fresh = new Game(opts); run(fresh, 40, 0.2);
  const used = new Game({ seed: 5, houses: 4, ai: true }); run(used, 90, 0.2);
  used._spyWarn[999] = used.time; used._kingAlertT = used.time; used.log(PLAYER, 'old line');
  used.reset(opts);
  assert.deepEqual(used._spyWarn, {}); assert.equal(used._kingAlertT, -99);
  used.log(PLAYER, 'old line'); assert.ok(used.events.some((e) => e.text === 'old line'), 'a line logged last match is not muted in this one');
  used.events.length = 0; run(used, 40, 0.2);
  const strip = (d) => { delete d.saved; return JSON.stringify(d); };
  assert.equal(strip(used.serialize()), strip(fresh.serialize()), 'same seed, same play');
});

test('garrison: a soldier who dies inside (deserting for want of pay) leaves the keep\'s roll (T-058)', () => {
  const g = mk(); const s = g.seatOf(PLAYER);
  const k = g.addBuilding('keep', PLAYER, Math.round(s.x + 8), Math.round(s.y), true); g.recomputeWalk();
  const a = g.addUnit('footman', PLAYER, k.x, k.y + 2), b = g.addUnit('footman', PLAYER, k.x + 1, k.y + 2);
  g.cmdEnter([a, b], k); run(g, 8);
  assert.equal(k.garrison.length, 2, 'both went in');
  a.hp = 0; run(g, 0.2);
  assert.deepEqual(k.garrison, [b.id], 'only the living stay on the roll');
});

// ---- attack and retreat: a rout costs faith and invites war -------------------------------------------------------
const brawl = (g) => {   // three of ours trading blows with three of theirs, a little way out from our seat
  g.meet(0, 1); g.setRelation(0, 1, 'war'); const h = g.seatOf(PLAYER), x = h.x + 14, y = h.y + 10;
  const ours = [0, 1, 2].map((i) => g.addUnit('footman', PLAYER, x + i * 0.6, y)), theirs = [0, 1, 2].map((i) => g.addUnit('footman', 1, x + i * 0.6, y + 1.2));
  for (const u of [...ours, ...theirs]) { u.hp = u.maxHp = 900; }
  g.cmdAttack(ours, theirs[0]); for (const u of theirs) g.cmdAttack([u], ours[0]);
  for (let i = 0; i < 30; i++) g.tick(0.1);
  return { ours, theirs };
};

test('retreat: a band ordered off the field breaks out of a fight and heads for home', () => {
  const g = mk(); const { ours } = brawl(g);
  assert.ok(ours.some((u) => g.locked(u)), 'they are locked in combat');
  g.applyIntent({ type: 'retreat', team: PLAYER, ids: ours.map((u) => u.id) });
  assert.ok(ours.every((u) => u.task.type === 'move' && u.task.retreat), 'every one of them turns for home');
  for (let i = 0; i < 40; i++) g.tick(0.1);   // struck again as they go, they keep going (a retreat takes the blows)
  assert.ok(ours.filter((u) => u.hp > 0).every((u) => u.task.type === 'move' && u.task.retreat), 'nobody turned back: ' + ours.map((u) => u.task.type).join(','));
});

test('retreat: leaving a fight is a rout - villages lose a fifth of their loyalty, regain it slowly, and other kings smell weakness', () => {
  const g = mk(); const vs = g.villages.filter((v) => v.owner === PLAYER); vs.forEach((v) => { v.loyalty = 80; });
  const { ours } = brawl(g);
  const before = vs.map((v) => v.loyalty);
  g.applyIntent({ type: 'retreat', team: PLAYER, ids: ours.map((u) => u.id) });
  vs.forEach((v, i) => assert.ok(Math.abs(v.loyalty - before[i] * 0.8) < 0.01, `${v.name}: ${before[i].toFixed(1)} -> ${v.loyalty.toFixed(1)}`));
  assert.ok(g.events.some((e) => /fled the field/.test(e.text)), 'the player is told');
  g._stance = {}; const st = stance(g, 1, PLAYER);   // (readings are cached a few seconds; the next one sees the rout)
  assert.ok(st.reasons.some((r) => /fled the field/.test(r.text)), 'a rival counts it as weakness: ' + st.reasons.map((r) => r.text).join('; '));
  // a second retreat at once is the same rout, not another
  const l1 = vs[0].loyalty; g.applyIntent({ type: 'retreat', team: PLAYER, ids: ours.map((u) => u.id) }); assert.equal(vs[0].loyalty, l1);
});

test('retreat: walking home when nobody is fighting costs nothing; Attack falls on the nearest foe in sight', () => {
  const g = mk(); const v = g.villages.find((x) => x.owner === PLAYER), l0 = v.loyalty, h = g.seatOf(PLAYER);
  const band = [0, 1, 2].map((i) => g.addUnit('footman', PLAYER, h.x + 10 + i, h.y + 8));
  g.applyIntent({ type: 'retreat', team: PLAYER, ids: band.map((u) => u.id) });
  assert.equal(v.loyalty, l0, 'no rout without a fight'); assert.ok(!(g.players[PLAYER].routT > -1e9), 'no rout recorded');
  g.meet(0, 1); g.setRelation(0, 1, 'war'); const foe = g.addUnit('bowman', 1, h.x + 13, h.y + 9); g.updateVisibility(true);
  assert.equal(g.applyIntent({ type: 'charge', team: PLAYER, ids: band.map((u) => u.id) }), true);
  assert.ok(band.every((u) => u.task.type === 'attack' && u.task.targetId === foe.id), 'they go for him');
});

// ---- spies in disguise: a rival's colours, into its buildings -------------------------------------------------------
const rivalBuilding = (g, team, kind) => { const s = g.seatOf(team); const b = g.addBuilding(kind, team, Math.round(s.x) + 7, Math.round(s.y) - 2, true); g.recomputeWalk(); return b; };

test('disguise: a spy right-clicked onto a rival building never attacks it; without their colours he is refused, in them he goes in', () => {
  const g = mk({ fog: false });   // (a building must have been seen to be right-clicked) g.meet(0, 1); g.setRelation(0, 1, 'war');
  const m = rivalBuilding(g, 1, 'market'), s = g.addUnit('spy', PLAYER, m.x + 3, m.y + 3);
  g.contextCommand(PLAYER, [s.id], m.x, m.y);
  assert.notEqual(s.task.type, 'attack', 'a spy does not attack'); assert.notEqual(s.task.type, 'infiltrateB', 'and is not let in undisguised');
  assert.equal(g.applyIntent({ type: 'disguise', team: PLAYER, ids: [s.id], as: 1 }), true); assert.equal(s.disguise, 1);
  g.contextCommand(PLAYER, [s.id], m.x, m.y);
  assert.equal(s.task.type, 'infiltrateB'); assert.equal(s.task.targetId, m.id);
});

test('disguise: their soldiers let a spy in their colours be; inside their market he skims coin and they are warned', () => {
  const g = mk(); g.meet(0, 1); g.setRelation(0, 1, 'war');
  const m = rivalBuilding(g, 1, 'market'), s = g.addUnit('spy', PLAYER, m.x + 2, m.y + 2); s.disguise = 1;
  const guard = g.addUnit('footman', 1, m.x + 2.5, m.y + 2);
  assert.equal(g.closestEnemy(guard, 9, 1), null, 'the guard takes him for one of theirs');
  s.disguise = null; assert.equal(g.closestEnemy(guard, 9, 1), s, 'undisguised, he is a foe'); s.disguise = 1; guard.hp = 0;
  g.players[1].gold = 500; const mine0 = g.players[PLAYER].gold, theirs0 = g.players[1].gold;
  g.cmdInfiltrateB([s], m); for (let i = 0; i < 120 && s.hp > 0; i++) g.tick(0.25);
  if (s.hp > 0) { assert.ok(g.players[PLAYER].gold > mine0 && g.players[1].gold < theirs0, `coin moved: ours ${mine0} -> ${g.players[PLAYER].gold.toFixed(1)}`); assert.ok(g.spiedOn(PLAYER, 1), 'and a spy report came home'); }
  assert.ok(g.players[1].spied?.[m.id] != null, 'the owner noticed something wrong there');
});

test('disguise: a spy inside a rival barracks slows its training; a watchman of theirs catches spies far sooner', () => {
  const trainTime = (spy) => {
    const g = mk(); g.meet(0, 1); g.setRelation(0, 1, 'war'); const b = rivalBuilding(g, 1, 'barracks');
    Object.assign(g.players[1], { gold: 999, food: 999, wood: 999 }); g.train(1, b.id, 'footman');
    if (spy) { const s = g.addUnit('spy', PLAYER, b.x + 0.5, b.y + 0.5); s.disguise = 1; s.hp = s.maxHp = 1e6; g.cmdInfiltrateB([s], b); SPY_COVER.catch = 0; }
    let t = 0; while (b.queue.length && t < 200) { g.tick(0.25); t += 0.25; }
    SPY_COVER.catch = 0.006; return t;
  };
  assert.ok(trainTime(true) > trainTime(false) * 1.6, 'training took much longer with a spy inside');
  const caught = (watch, seed) => {
    const g = mk({ seed }); g.meet(0, 1); const b = rivalBuilding(g, 1, 'academy');
    if (watch) { const w = g.addUnit('spy', 1, b.x + 0.5, b.y + 0.5); g.cmdInfiltrateB([w], b); }
    const s = g.addUnit('spy', PLAYER, b.x + 0.5, b.y + 0.5); s.disguise = 1; g.cmdInfiltrateB([s], b); let t = 0;
    while (s.hp > 0 && t < 600) { g.tick(0.5); t += 0.5; } return t;
  };
  const avg = (w) => [8, 9, 10, 11].map((sd) => caught(w, sd)).reduce((a, b) => a + b, 0) / 4;
  assert.ok(avg(true) * 3 < avg(false), `watched ${avg(true).toFixed(0)}s vs unwatched ${avg(false).toFixed(0)}s`);
});

// ---- defence, pulling back, repair (owner, 2026-10-16) ----------------------------------------------------------------
test('defence: idle soldiers well beyond their own sight of the raiders turn out when a building of ours is hit', () => {
  const g = mk({ fog: false }); g.meet(0, 1); g.setRelation(0, 1, 'war'); const h = g.seatOf(PLAYER);
  const b = g.addBuilding('barracks', PLAYER, Math.round(h.x) + 8, Math.round(h.y) + 4, true); g.recomputeWalk();
  const ours = [0, 1, 2].map((i) => g.addUnit('footman', PLAYER, b.x - 11 + i * 0.5, b.y + 1));
  const foes = [0, 1].map((i) => g.addUnit('footman', 1, b.x + 3, b.y - 1 + i)); foes.forEach((f) => { f.hp = f.maxHp = 3000; }); g.cmdAttack(foes, b);
  for (let i = 0; i < 20; i++) g.tick(0.1);
  assert.ok(ours.every((u) => u.task.type === 'attack'), 'all three came: ' + ours.map((u) => u.task.type).join(','));
});

test('pulling back: when the foe turns away, our soldiers obey a move order (no lock, no rout)', () => {
  const g = mk(); const { ours, theirs } = brawl(g); const v = g.villages.find((x) => x.owner === PLAYER), l0 = v.loyalty;
  assert.ok(ours.some((u) => g.locked(u)), 'locked while they fight');
  g.cmdRetreat(theirs);   // they flee
  const h = g.seatOf(PLAYER); g.cmdMove(ours, h.x + 2, h.y + 2);
  assert.ok(ours.every((u) => u.task.type === 'move'), 'ours go where sent: ' + ours.map((u) => u.task.type).join(','));
  for (let i = 0; i < 20; i++) g.tick(0.1);
  assert.ok(ours.filter((u) => u.hp > 0).every((u) => u.task.type === 'move' || u.task.type === 'idle'), 'and keep going');
  assert.ok(!(g.players[PLAYER].routT > -1e9) && v.loyalty >= l0 - 2, 'it is no rout of ours');
});

test('repair: serfs mend a damaged building, paying half its price for the health they restore; the Repair button sends the nearest', () => {
  const g = mk(); const h = g.seatOf(PLAYER), p = g.players[PLAYER];
  const b = g.addBuilding('barracks', PLAYER, Math.round(h.x) + 8, Math.round(h.y) + 4, true); g.recomputeWalk();
  b.hp = b.maxHp * 0.3; Object.assign(p, { food: 999, wood: 999, gold: 999, stone: 999 }); const wood0 = p.wood;
  for (let i = 0; i < 3; i++) g.addUnit('serf', PLAYER, b.x - 3 + i * 0.5, b.y + 3);
  assert.equal(g.applyIntent({ type: 'repair', team: PLAYER, buildingId: b.id }), true);
  for (let i = 0; i < 1200 && b.hp < b.maxHp; i++) g.tick(0.25);
  assert.equal(b.hp, b.maxHp, 'mended to full');
  const paid = wood0 - p.wood, want = 0.7 * 0.5 * BUILDINGS.barracks.cost.wood;
  assert.ok(Math.abs(paid - want) < 2, `paid ${paid.toFixed(1)} timber for 70% of a barracks at half price (${want})`);
});

test('pack animals: not people (no population, never capped); each people names its own (donkey, Bactrian camel, camel)', () => {
  const g = mk({ people: 'romans' }); const h = g.seatOf(PLAYER), p = g.players[PLAYER];
  const m = g.addBuilding('market', PLAYER, Math.round(h.x) + 8, Math.round(h.y) + 4, true); Object.assign(p, { food: 999, wood: 999, gold: 999 });
  const before = g.popUsed(PLAYER); g.addUnit('camel', PLAYER, m.x + 2, m.y + 3);
  assert.equal(g.popUsed(PLAYER), before, 'a pack animal takes no room');
  while (g.popUsed(PLAYER) < g.popCap(PLAYER)) g.addUnit('serf', PLAYER, h.x + 2, h.y + 2);
  assert.equal(g.train(PLAYER, m.id, 'camel'), true, 'trained even at the population cap');
  assert.equal(packWords('Train a camel; two camels. Camel.', PLAYER), 'Train a donkey; two donkeys. Donkey.');
  assert.equal(packWords('<button data-act="train" data-kind="camel" data-tip="a camel">Camel</button>', PLAYER), '<button data-act="train" data-kind="camel" data-tip="a camel">Donkey</button>', 'only the words shown change: the button still trains the camel unit');
  const mg = new Game({ seed: 8, houses: 3, ai: false, people: 'mongols' }); assert.equal(packOf(PLAYER).one, 'Bactrian camel');
  const eg = new Game({ seed: 8, houses: 3, ai: false, people: 'egyptians' }); assert.equal(packWords('a camel', PLAYER), 'a camel');
});

test('villages: a village fights back with its folk, shared among its attackers - ten soldiers take a hillfort of ten, not of forty', () => {
  const attack = (pop) => {
    const g = mk({ seed: 5, fog: false }); const v = g.villages.find((x) => x.owner < 0 && x.kind === 'hillfort' && !x.home);
    v.pop = pop; v.protection = v.maxProtection;
    const us = Array.from({ length: 10 }, (_, i) => g.addUnit('footman', PLAYER, v.x + 3 + (i % 5) * 0.6, v.y + 3 + Math.floor(i / 5) * 0.6)); g.cmdAttack(us, v);
    let t = 0; while (t < 240 && v.owner !== PLAYER && us.some((u) => u.hp > 0)) { g.tick(0.25); t += 0.25; }
    return { taken: v.owner === PLAYER, alive: us.filter((u) => u.hp > 0).length };
  };
  const small = attack(10), big = attack(40);
  assert.ok(small.taken && small.alive === 10, `ten folk: taken ${small.taken}, ${small.alive} alive`);
  assert.ok(!big.taken, 'forty folk behind the walls of a hillfort hold against ten');
});

test('fighting: a soldier battering a building turns on the foe who strikes him, then goes back to the building', () => {
  const g = mk({ fog: false }); g.meet(0, 1); g.setRelation(0, 1, 'war'); const s = g.seatOf(1);
  const b = g.addBuilding('barracks', 1, Math.round(s.x) + 8, Math.round(s.y) + 4, true); g.recomputeWalk();
  const a = g.addUnit('footman', PLAYER, b.x + 2.5, b.y + 2.5); a.hp = a.maxHp = 400; g.cmdAttack([a], b);
  for (let i = 0; i < 20; i++) g.tick(0.1);
  const foe = g.addUnit('footman', 1, a.x + 0.8, a.y); foe.hp = foe.maxHp = 30; g.cmdAttack([foe], a);
  for (let i = 0; i < 15; i++) g.tick(0.1);
  assert.equal(a.task.targetId, foe.id, 'he turned on his attacker');
  for (let i = 0; i < 100 && foe.hp > 0; i++) g.tick(0.1); g.tick(0.1);
  assert.ok(foe.hp <= 0, 'and beat him'); assert.equal(a.task.type, 'attack'); assert.equal(a.task.targetId, b.id, 'then went back to the barracks');
});

test('keys (T03): every command has its own default key; rebinding swaps, refuses fixed keys, and is kept in the browser', () => {
  const d = defaultKeys(), keys = Object.values(d);
  assert.equal(new Set(keys).size, keys.length, 'no key does two things by default');
  assert.equal(d.amove, 'f'); assert.equal(d.panLeft, 'a'); assert.equal(actionOf(d, 'G'), 'charge'); assert.equal(actionOf(d, '+'), 'faster');
  const m = defaultKeys();
  let r = rebind(m, 'amove', 'A'); assert.ok(r.ok); assert.equal(r.swapped, 'panLeft');
  assert.equal(m.amove, 'a'); assert.equal(m.panLeft, 'f', 'the pan key takes attack-move\'s old key');
  for (const k of ['Escape', 'Tab', '3', 'F5', 'ArrowUp', 'Home', 'Shift']) assert.equal(rebind(m, 'stop', k).ok, false, `${k} is fixed`);
  const mem = new Map(), store = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) };
  assert.ok(saveKeys(store, m)); assert.deepEqual(JSON.parse(mem.get(KEY_STORE)), { amove: 'a', panLeft: 'f' }, 'only the changes are stored');
  assert.deepEqual(loadKeys(store), m, 'and come back on the next visit');
  saveKeys(store, defaultKeys()); assert.equal(mem.has(KEY_STORE), false, 'defaults leave nothing behind');
  mem.set(KEY_STORE, '{"amove":"g"}'); assert.deepEqual(loadKeys(store), defaultKeys(), 'a stored map with a key used twice falls back to the defaults');
  mem.set(KEY_STORE, 'not json'); assert.deepEqual(loadKeys(store), defaultKeys());
  assert.deepEqual(loadKeys({ getItem: () => { throw new Error('private window'); } }), defaultKeys(), 'no storage: defaults');
  assert.equal(keyName(' '), 'Space'); assert.equal(keyName('='), '+');
  // the HUD reads every key through the map: no command is left on a hard-wired letter
  const ui = readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8'), onKey = ui.slice(ui.indexOf('  onKey(e) {'), ui.indexOf('  applyKeys() {'));
  assert.ok(!/k === '[a-z.,=+-]'/.test(onKey), 'onKey compares no letter directly');
  for (const a of KEY_ACTIONS) assert.ok(onKey.includes(`'${a.id}'`) || a.id.startsWith('pan'), `onKey handles ${a.id}`);
});

test('grid keys (T03): the command card answers to Q W E R / A S D F / Z X C V by place, Shift for the next twelve; buildings keep their key', () => {
  assert.equal(GRID_SLOTS, 24);
  assert.equal(gridSlotOf('q', false), 0); assert.equal(gridSlotOf('V', false), 11); assert.equal(gridSlotOf('Q', true), 12); assert.equal(gridSlotOf('v', true), 23);
  assert.equal(gridSlotOf('t', false), -1, 'T is not on the grid'); assert.equal(gridSlotOf('1', false), -1);
  assert.equal(gridLabel(0), 'Q'); assert.equal(gridLabel(7), 'F'); assert.equal(gridLabel(13), '⇧W'); assert.equal(gridLabel(24), '');
  // a soldier's card: four orders, four stances, four formations fill the three rows
  assert.deepEqual(assignGrid(Array(12).fill(null)), [...Array(12).keys()]);
  // a builder's card: buildings keep their place and the locked ones' keys stay free; the rest fill after them; past 24 there is no key
  const reserved = [...Array(19).keys()], card = [0, 1, 3, 7, null, null, null, null, null, null];   // four unlocked buildings, then six more buttons
  assert.deepEqual(assignGrid(card, reserved), [0, 1, 3, 7, 19, 20, 21, 22, 23, -1]);
  assert.deepEqual(assignGrid([null, 2, null]), [0, 2, 1], 'a fixed place is never handed to another button');
  // remembered in the browser, off by default
  const mem = new Map(), store = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) };
  assert.equal(loadGrid(store), false); assert.ok(saveGrid(store, true)); assert.equal(mem.get(GRID_STORE), 'on'); assert.equal(loadGrid(store), true);
  saveGrid(store, false); assert.equal(mem.has(GRID_STORE), false); assert.equal(loadGrid({ getItem: () => { throw new Error('private'); } }), false);
  assert.ok(GRID_KEYS.every((k) => !reservedKeyLike(k)), 'every grid key is a plain letter');
  // hints name the key the player has, not a hard-wired letter (T-067)
  const m = defaultKeys(); rebind(m, 'hall', 'j');
  assert.equal(fillKeys('Press {key:hall} then {key:standings}.', m), 'Press J then T.');
  for (const o of OBJECTIVES) assert.ok(!/\bPress [A-Z]\b|\([A-Z]\)/.test(o.hint), `objective "${o.id}" names a key through the key map`);
  const ui = readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8');
  assert.ok(!/Press <b>[A-Z]<\/b>|<b>[A-Z]<\/b> (then|opens)/.test(ui), 'no HUD hint names a hard-wired letter');
});

test('pack animals: a rival raises one at the population cap, as the player can (T-063 asymmetry, T-065)', () => {
  const g = mk({ fog: false }), s = g.seatOf(1), p = g.players[1];
  const mkt = g.addBuilding('market', 1, Math.round(s.x) + 7, Math.round(s.y) + 3, true);
  g.addBuilding('mine', 1, Math.round(s.x) - 8, Math.round(s.y) + 6, true); g.recomputeWalk();
  g.units.filter((u) => u.team === 1 && u.kind === 'camel').forEach((u) => { u.hp = 0; });
  p.gold = 500; g.popUsed = () => 999;
  treasury(g, 1, p, s, g.units.filter((u) => u.team === 1 && u.kind === 'serf'));
  assert.ok(mkt.queue.some((x) => x.kind === 'camel'), 'the market is raising a pack animal although the house is full');
});

test('a new match forgets the last one\'s repair warning timer (T-058 class, T-065)', () => {
  const g = mk(); g._repairWarn = 1e9; g.reset({ seed: 8, houses: 3, ai: false });
  assert.ok(g._repairWarn < 0);
});

test('control groups (T36): the HUD row counts the living, names the main kind, flashes in a fight, and drops what is not ours', () => {
  const g = mk(); g.rel[0][1] = g.rel[1][0] = 'war';
  const h = g.seatOf(PLAYER);
  const a = g.addUnit('footman', PLAYER, h.x, h.y + 6), b = g.addUnit('footman', PLAYER, h.x + 1, h.y + 6), c = g.addUnit('bowman', PLAYER, h.x + 2, h.y + 6);
  const foe = g.addUnit('footman', 1, h.x + 20, h.y + 20);
  const groups = { 3: [c.id], 1: [a.id, b.id, c.id, foe.id, 99999] };
  let row = groupRow(g, groups);
  assert.deepEqual(row.map((r) => r.k), ['1', '3'], 'sorted by number');
  assert.equal(row[0].n, 3, 'a rival unit and a missing id are not counted'); assert.equal(row[0].kind, 'footman'); assert.equal(row[0].fighting, false);
  assert.deepEqual(groupUnits(g, groups[1]).map((u) => u.id), [a.id, b.id, c.id]);
  g.damage(c, 1, 1, foe);
  row = groupRow(g, groups);
  assert.ok(row[0].fighting && row[1].fighting, 'a member struck just now makes the chip flash');
  g.time += 7; assert.ok(!groupRow(g, groups)[0].fighting, 'quiet again once the fight is a few seconds past');
  a.hp = 0; b.hp = 0;
  row = groupRow(g, groups); assert.equal(row[0].n, 1); assert.equal(row[0].kind, 'bowman', 'the main kind follows the living');
  c.hp = 0; assert.equal(groupRow(g, groups).length, 0, 'a group with nobody left is not shown');
  assert.deepEqual(cleanGroups({ 1: [4, 'x', 5], 0: [1], a: [2], 2: 'no' }), { 1: [4, 5] }, 'a save only restores well-formed groups');
  assert.deepEqual(cleanGroups(undefined), {});
});

test('control groups and the autosave clock do not outlive a match (UI setGame clears them; a save carries the groups)', () => {
  const ui = readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8'), setGame = ui.slice(ui.indexOf('  setGame(game) {'), ui.indexOf('\n', ui.indexOf('  setGame(game) {')));
  assert.match(setGame, /this\.groups = \{\}/, 'a new or loaded match starts with no groups');
  assert.match(setGame, /this\.lastAuto = game\.time/, 'and with the autosave clock at the match time');
  assert.match(ui, /const data = \{ \.\.\.g\.serialize\(\), groups: this\.groups \};\s*\/\/[^\n]*\n\s*const r = writeSave\(slot, data\)/);
  assert.match(ui, /this\.groups = cleanGroups\(d\.groups\)/);
});

// ---- the siege line (owner, 2026-10-19) ---------------------------------------------------------------------------------
test('siege: each engine waits on its research at the academy, and each batters walls harder than the last; the trebuchet is poor against men', () => {
  const g = mk({ fog: false }); g.meet(0, 1); g.setRelation(0, 1, 'war'); const h = g.seatOf(PLAYER), p = g.players[PLAYER];
  Object.assign(p, { food: 9999, wood: 9999, gold: 9999, stone: 9999 });
  const ws = g.addBuilding('workshop', PLAYER, Math.round(h.x) + 8, Math.round(h.y) + 4, true); g.recomputeWalk();
  for (const k of ['ram', 'onager', 'trebuchet']) assert.equal(g.train(PLAYER, ws.id, k), null, k + ' needs its research');
  (p.tech ||= {}).siegecraft = true; assert.equal(g.train(PLAYER, ws.id, 'ram'), true, 'Siegecraft unlocks the ram');
  const wallDps = (kind) => { const s = UNITS[kind]; return (s.dmg * s.bld) / s.cd; };
  assert.ok(wallDps('ram') < wallDps('onager') && wallDps('onager') < wallDps('trebuchet'), `ram ${wallDps('ram').toFixed(0)} < onager ${wallDps('onager').toFixed(0)} < trebuchet ${wallDps('trebuchet').toFixed(0)} a second on walls`);
  assert.ok(UNITS.ram.range < UNITS.onager.range && UNITS.onager.range < UNITS.trebuchet.range, 'and each reaches further');
  // the trebuchet's boulder rarely finds a man: against troops it does far less than against a wall
  const e = g.seatOf(1), t = g.addUnit('trebuchet', PLAYER, e.x - 9, e.y), man = g.addUnit('footman', 1, e.x - 2, e.y); man.hp = man.maxHp = 5000;
  const b = g.addBuilding('barracks', 1, Math.round(e.x) - 3, Math.round(e.y) + 4, true); b.hp = b.maxHp = 50000; g.recomputeWalk();
  const hit = (target) => { const before = target.hp; t.cooldown = 0; t.task = { type: 'attack', targetId: target.id }; for (let i = 0; i < 400 && target.hp === before; i++) g.tick(0.05); return before - target.hp; };
  const onMan = hit(man), onWall = hit(b);
  assert.ok(onWall > onMan * 8, `a boulder does ${onWall.toFixed(0)} to a wall, ${onMan.toFixed(0)} to a man`);
});

test('siege: spears and the Rus bear-hunter count against every engine, not only the ram (T-073)', () => {
  const g = mk({ fog: false }); g.meet(0, 1); g.setRelation(0, 1, 'war'); const e = g.seatOf(1);
  const rus = g.addUnit('footman', PLAYER, e.x - 6, e.y); rus.far = 'rus';
  for (const k of ['ram', 'onager', 'trebuchet']) { const t = g.addUnit(k, 1, e.x - 5, e.y); assert.ok(g.charMul(rus, t) > 1.5, `the Rus is a horse-breaker against the ${k}`); t.hp = 0; }
  const hitOnce = (gear) => {
    const g2 = mk({ fog: false }); g2.meet(0, 1); g2.setRelation(0, 1, 'war'); const s = g2.seatOf(1);
    const t = g2.addUnit('onager', 1, s.x - 6, s.y); t.hp = t.maxHp = 50000;
    const u = g2.addUnit('footman', PLAYER, s.x - 6.8, s.y); if (gear) u.gear = { weapon: 'spear' };
    u.cooldown = 0; u.task = { type: 'attack', targetId: t.id }; const before = t.hp;
    for (let i = 0; i < 200 && t.hp === before; i++) g2.tick(0.05);
    return before - t.hp;
  };
  const plain = hitOnce(false), spear = hitOnce(true);
  assert.ok(plain > 0 && spear > plain * 1.6, `a spear strikes an onager for ${spear.toFixed(1)}, a plain footman for ${plain.toFixed(1)}`);
});

test('siege: a keep stores up to three engines in its sheds, apart from its garrison, mending them; Leave rolls them out', () => {
  const g = mk({ fog: false }); const h = g.seatOf(PLAYER);
  const k = g.addBuilding('keep', PLAYER, Math.round(h.x) + 8, Math.round(h.y) + 4, true); g.recomputeWalk();
  const engines = ['ram', 'onager', 'trebuchet', 'ram'].map((kind, i) => g.addUnit(kind, PLAYER, k.x + 2 + i * 0.7, k.y + 3));
  engines[0].hp = engines[0].maxHp / 2;
  g.contextCommand(PLAYER, engines.map((u) => u.id), k.x, k.y);
  for (let i = 0; i < 200; i++) g.tick(0.1);
  assert.equal((k.engines || []).length, 3, 'three in the sheds'); assert.equal(k.garrison.length, 0, 'none of them in the garrison');
  assert.ok(!engines[3].inside, 'the fourth is turned away');
  assert.ok(engines[0].hp > engines[0].maxHp / 2, 'a stored engine is kept in repair');
  const ft = g.addUnit('footman', PLAYER, k.x + 2, k.y + 3); g.cmdEnter([ft], k); for (let i = 0; i < 60; i++) g.tick(0.1);
  assert.equal(k.garrison.length, 1, 'soldiers still have the whole garrison');
  const bar = g.addBuilding('barracks', PLAYER, Math.round(h.x) - 10, Math.round(h.y) + 4, true); g.recomputeWalk(); assert.equal(g.cmdEnter([engines[3]], bar), false, 'a barracks has no sheds');
  g.applyIntent({ type: 'leave', team: PLAYER, buildingId: k.id });
  assert.equal((k.engines || []).length, 0); assert.ok(engines.slice(0, 3).every((u) => !u.inside), 'Leave rolls them out');
});

test('science: the learning bank holds enough for the dearest research, so every tier can be finished', () => {
  const dearest = Math.max(...Object.values(TECH).map((t) => t.cost.learning));
  const g = mk(); const h = g.seatOf(PLAYER), p = g.players[PLAYER]; g.addBuilding('academy', PLAYER, h.tx + 9, h.ty - 9, true); g.recomputeWalk();
  Object.assign(p.tech ||= {}, { masonry: true, metallurgy: true }); p.silver = 99; assert.ok(g.startResearch(PLAYER, 'steelcraft'));
  p.learning = 0; for (let i = 0; i < 3000 && !g.hasTech(PLAYER, 'steelcraft'); i++) { p.learning = Math.min(p.learning + 2, 9999); g.tick(0.1); }
  assert.ok(g.hasTech(PLAYER, 'steelcraft'), `a tier-3 research (${dearest} learning) completes`);
});

test('sites: a half-built building comes down easier than a finished one, and finishing it does not mend the damage (owner, 2026-10-20)', () => {
  const g = mk(), h = { tx: 30, ty: 30 }; meet(g); g.setRelation(PLAYER, 1, 'war');
  const hit = (built) => {
    const b = g.addBuilding('barracks', 1, h.tx + 8, h.ty + 8, built); if (!built) { b.built = 0.5; b.hp = b.maxHp * 0.56; }
    const u = g.addUnit('footman', PLAYER, b.x + b.size / 2 + 0.4, b.y); u.task = { type: 'attack', targetId: b.id }; u.cooldown = 0; u.cd = 0;
    const before = b.hp; for (let i = 0; i < 3 && b.hp === before; i++) g.doAttack(u, UNITS.footman, 0.05);
    const lost = before - b.hp; g.units = g.units.filter((x) => x !== u); g.buildings = g.buildings.filter((x) => x !== b); return lost;
  };
  const whole = hit(true), site = hit(false);
  assert.ok(whole > 0 && site > whole * 2, `a site takes the blow harder (${site} vs ${whole})`);
  const s = g.addBuilding('tavern', PLAYER, h.tx + 8, h.ty + 8, false); s.built = 0.99; s.hp = s.maxHp * 0.3;
  const serf = g.addUnit('serf', PLAYER, s.x + 1.2, s.y); serf.task = { type: 'build', targetId: s.id };
  for (let i = 0; i < 40 && s.built < 1; i++) g.doBuild(serf, 0.5);
  assert.equal(s.built, 1); assert.ok(s.hp < s.maxHp * 0.6, 'the damage stays for a repair');
});

test('sizes: a market, forge and armoury are no wider than a tavern (owner, 2026-10-20)', () => {
  for (const k of ['market', 'forge', 'armoury']) assert.ok(BUILDINGS[k].size <= BUILDINGS.tavern.size, k);
  assert.ok(BUILDINGS.keep.size > BUILDINGS.barracks.size);
});

test('peace for coin: the envoy carries a share of the treasury, paid only if they agree; a rival that sues offers coin too (owner, 2026-10-20)', () => {
  const g = mk(); meet(g); g.time = 2000; g.players[1].ai = true;
  g.setRelation(PLAYER, 1, 'war'); g.relSince[PLAYER][1] = g.relSince[1][PLAYER] = g.time - 100;
  for (let i = 0; i < 12; i++) g.addUnit('footman', 1, 30 + i * 0.3, 30);   // they are winning: plain peace is refused
  g.players[PLAYER].gold = 1000; g.players[1].gold = 200;
  assert.equal(g.proposeRelation(PLAYER, 1, 'peace', true), false, 'no peace for nothing'); assert.match(g.diploNote, /might take it for about \d+ coin/);
  const price = g.peacePrice(1, PLAYER);
  assert.equal(g.proposeRelation(PLAYER, 1, 'peace', true, 5), false, 'a pittance does not buy it');
  assert.equal(g.players[PLAYER].gold, 1000, 'refused: nothing is paid');
  assert.equal(g.applyIntent({ team: PLAYER, type: 'relation', other: 1, state: 'peace', coin: price }), true, 'the envoy rides with the coin');
  assert.equal(g.asks[0].coin, price);
  for (let i = 0; i < 100 && g.asks.length; i++) { g.time += 0.1; g.updateDiplomacy(0.1); }
  assert.equal(g.rel[PLAYER][1], 'peace'); assert.equal(g.players[PLAYER].gold, 1000 - price); assert.equal(g.players[1].gold, 200 + price);
  assert.match(g.letters.map((l) => l.text).join(' '), /coin is received/);
  // the other way: a losing rival sues the player for peace with coin, paid when accepted
  const h = mk(); meet(h); h.time = 2000; h.players[1].ai = true; h.players[1].gold = 500; h.players[PLAYER].gold = 0;
  h.setRelation(PLAYER, 1, 'war'); h.relSince[PLAYER][1] = h.relSince[1][PLAYER] = h.time - 400;
  for (let i = 0; i < 20; i++) h.addUnit('knight', PLAYER, 20 + i * 0.3, 20);
  const o = { id: h.nextLetter++, from: 1, to: PLAYER, kind: 'treaty', state: 'peace', amount: 100, t: h.time, expires: h.time + 60 }; h.offers.push(o);
  assert.equal(h.respondOffer(PLAYER, 1, true, o.id), true); assert.equal(h.rel[PLAYER][1], 'peace');
  assert.equal(h.players[PLAYER].gold, 100); assert.equal(h.players[1].gold, 400);
});

test('town bell (T38): one ring shelters the serfs in the nearest keep or village, the next sends them back to the work they left; saved; the AI rings it when raided', () => {
  const g = mk(), seat = g.seatOf(PLAYER);
  const keep = g.addBuilding('keep', PLAYER, Math.round(seat.x + 7), Math.round(seat.y - 2), true); g.recomputeWalk();
  const node = g.resources.filter((r) => r.kind === 'tree' && r.amount > 0 && !r.covered).sort((a, b) => Math.hypot(a.x - keep.x, a.y - keep.y) - Math.hypot(b.x - keep.x, b.y - keep.y))[0];
  const site = g.addBuilding('tavern', PLAYER, Math.round(keep.x - 1), Math.round(keep.y + 6), false); g.recomputeWalk();
  const cutter = g.addUnit('serf', PLAYER, keep.x + 3, keep.y + 4), builder = g.addUnit('serf', PLAYER, site.x + 1.5, site.y);
  assert.ok(g.cmdGather([cutter], node)); assert.ok(g.cmdBuild([builder], site));
  const far = g.addUnit('serf', PLAYER, Math.min(g.W - 5, keep.x + BELL.r + 40), keep.y);   // out of town: the bell does not reach him
  const farTask = far.task.type, wt = g.garrisonWeight(keep);
  assert.equal(g.applyIntent({ team: PLAYER, type: 'bell' }), true);
  assert.ok(g.players[PLAYER].bell != null, 'rung');
  run(g, 20);
  assert.ok(cutter.inside != null && builder.inside != null, 'both serfs shelter');
  assert.equal(far.inside, null); assert.equal(far.task.type, farTask);
  assert.equal(g.garrisonWeight(keep), wt, 'sheltering serfs are no garrison');
  // a save in the middle keeps the bell and the jobs
  const h = new Game({ seed: 8, houses: 3, ai: false }); h.restore(JSON.parse(JSON.stringify(g.serialize())));
  for (const x of [g, h]) {
    const c = x.byId.get(cutter.id), b = x.byId.get(builder.id);
    assert.equal(x.applyIntent({ team: PLAYER, type: 'bell' }), true, 'the all-clear');
    assert.equal(x.players[PLAYER].bell, null);
    assert.equal(c.inside, null); assert.equal(b.inside, null);
    assert.equal(c.task.type, 'gather'); assert.equal(c.task.nodeId, node.id, 'back to the same trees');
    assert.equal(b.task.type, 'build'); assert.equal(b.task.targetId, site.id, 'back to the same site');
  }
  // nobody to shelter: refused with a reason, nothing rung
  const e = mk(); e.units = e.units.filter((u) => u.team !== PLAYER || !BELL.kinds.includes(u.kind)); e.byId = new Map([...e.units, ...e.buildings, ...e.villages].map((x) => [x.id, x]));
  assert.equal(e.ringBell(PLAYER), false); assert.match(e.diploNote, /No serfs/); assert.equal(e.players[PLAYER].bell ?? null, null);
  // the AI: raiders at its seat who outnumber the guard ring the bell; quiet for BELL.quiet seconds sounds the all-clear
  const a = mk(); meet(a); a.players[1].ai = true; a.setRelation(PLAYER, 1, 'war');
  const s1 = a.seatOf(1), p1 = a.players[1];
  a.addUnit('serf', 1, s1.x + 2, s1.y + 3);
  for (const u of a.units) if (u.team === 1 && a.fighter(u)) u.hp = 0;   // no guard at home
  const raiders = [0, 1, 2].map((i) => a.addUnit('footman', PLAYER, s1.x + 4 + i * 0.6, s1.y + 4));
  townBell(a, 1, p1, s1, a.time);
  assert.ok(p1.bell != null, 'the rival rings its bell');
  raiders.forEach((u) => { u.hp = 0; });
  townBell(a, 1, p1, s1, a.time); assert.ok(p1.bell != null, 'not yet: the quiet has only begun');
  townBell(a, 1, p1, s1, a.time + BELL.quiet + 1); assert.equal(p1.bell, null, 'all clear');
  assert.equal(defaultKeys().bell, 'b');
});

test('keep arrows (T43): a garrisoned keep shoots one arrow per few folk inside at the nearest foes in range; an empty keep is silent; capped; saved', () => {
  const g = mk(); meet(g); g.setRelation(PLAYER, 1, 'war');
  const seat = g.seatOf(PLAYER);
  const keep = g.addBuilding('keep', PLAYER, Math.round(seat.x + 9), Math.round(seat.y - 3), true); g.recomputeWalk();
  const volley = () => { g.projectiles = []; keep.arrowT = 0; g.keepFire(keep, 0.1); return g.projectiles.filter((p) => p.dmg === KEEP_ARROWS.dmg && Math.abs(p.x - keep.x) < 0.01).length; };
  const foe = g.addUnit('footman', 1, keep.x + 4, keep.y + 1), far = g.addUnit('footman', 1, keep.x + KEEP_ARROWS.range + 6, keep.y);
  keep.garrison = [];
  assert.equal(g.keepArrows(keep), 0); assert.equal(volley(), 0, 'an empty keep is silent');
  const folk = [];
  const shelter = (k) => { for (let i = 0; i < k; i++) { const u = g.addUnit('serf', PLAYER, keep.x, keep.y); u.inside = keep.id; keep.garrison.push(u.id); folk.push(u); } };
  shelter(1); assert.equal(volley(), 0, 'one serf is not enough');
  shelter(3); assert.equal(g.keepArrows(keep), 2); assert.equal(volley(), 2, 'four inside: two arrows');
  assert.ok(g.projectiles.every((p) => p.targetId === foe.id), 'at the foe in range, not the one beyond it');
  shelter(10); assert.equal(g.keepArrows(keep), KEEP_ARROWS.cap, 'capped');
  // the arrows land: the foe loses health
  const hp0 = foe.hp; volley(); for (let i = 0; i < 20; i++) g.updateProjectiles(0.1);
  assert.ok(foe.hp < hp0, 'the foe is hit');
  // cooldown: no second volley at once
  g.projectiles = []; keep.arrowT = 0; g.keepFire(keep, 0.1); const n1 = g.projectiles.length; g.keepFire(keep, 0.1); assert.equal(g.projectiles.length, n1, 'one volley per cooldown');
  // nobody in range: nothing fired
  foe.x = keep.x + KEEP_ARROWS.range + 6; assert.equal(volley(), 0);
  // a friend is never shot; the cooldown is saved
  foe.x = keep.x + 4; g.setRelation(PLAYER, 1, 'peace'); assert.equal(volley(), 0, 'not at peace');
  g.setRelation(PLAYER, 1, 'war'); keep.arrowT = 1.3;
  const h = new Game({ seed: 8, houses: 3, ai: false }); h.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.equal(h.byId.get(keep.id).arrowT, 1.3);
  assert.match(BUILDINGS.keep.info, /arrows/);
});

test('fog memory (T44): a rival building raised in fog stays unseen, one seen is remembered as it was, one razed in fog is kept until its ground is seen; saved', () => {
  const g = mk(); meet(g); g.titleView = false; g.setFog(true);
  // an unwatched square: no house sees it
  let spot = null;
  for (let y = 20; y < g.H - 20 && !spot; y += 7) for (let x = 20; x < g.W - 20 && !spot; x += 7) {
    if (g.vis.some((v) => v[y * g.W + x])) continue;
    if (g.buildings.some((b) => Math.abs(b.x - x) < 14 && Math.abs(b.y - y) < 14) || g.villages.some((v) => Math.abs(v.x - x) < 14 && Math.abs(v.y - y) < 14)) continue;
    spot = [x, y];
  }
  assert.ok(spot, 'an unwatched square');
  const [sx, sy] = spot, known = () => g.knownBuildings(PLAYER).find((o) => o.id === tower.id);
  const look = () => { const u = g.addUnit('scout', PLAYER, sx + 1.5, sy + 1.5); g.updateVisibility(true); u.hp = 0; g.cleanup(); g.updateVisibility(true); };
  look();   // the ground is explored, then left
  assert.equal(g.wasSeen(PLAYER, sx, sy), true); assert.equal(g.canSee(PLAYER, sx, sy), false);
  const tower = g.addBuilding('tower', 1, sx, sy, true); g.updateVisibility(true);
  assert.equal(known(), undefined, 'raised in explored but unwatched ground: not known');
  look();
  const m = known(); assert.ok(m, 'seen once: remembered'); assert.equal(m.kind, 'tower'); assert.equal(m.team, 1);
  tower.hp = tower.maxHp / 2; g.updateVisibility(true);
  assert.equal(known().hp, m.hp, 'out of sight: the damage is not known');
  tower.hp = 0; g.cleanup(); g.updateVisibility(true);
  assert.ok(known(), 'razed out of sight: still remembered');
  const h = new Game({ seed: 8, houses: 3, ai: false }); h.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.ok(h.knownBuildings(PLAYER).some((o) => o.id === tower.id), 'the memory is saved');
  look();
  assert.equal(known(), undefined, 'seen gone: forgotten');
  // the player's own buildings are always known; fog off shows everything
  const own = g.addBuilding('tower', PLAYER, sx + 6, sy, true); g.updateVisibility(true);
  assert.ok(g.knownBuildings(PLAYER).includes(own), 'our own: as it is');
  g.setFog(false); assert.equal(g.knownBuildings(PLAYER), g.buildings);
});

test('villages remembered (T46): a village out of sight keeps the lord, folk and loyalty last seen; ours and fog off are live; saved', () => {
  const g = mk(); meet(g); g.titleView = false; g.setFog(true);
  const v = g.villages.find((x) => x.owner < 0 && !g.seesFoot(PLAYER, x) && !g.buildings.some((b) => b.team === PLAYER && Math.hypot(b.x - x.x, b.y - x.y) < 30));
  assert.ok(v, 'an unwatched independent village');
  const look = () => { const u = g.addUnit('scout', PLAYER, v.x + 1.5, v.y + 1.5); g.updateVisibility(true); u.hp = 0; g.cleanup(); g.updateVisibility(true); };
  look();
  assert.equal(g.seesFoot(PLAYER, v), false); assert.ok(g.villageMemo(PLAYER, v), 'seen once, then left: remembered');
  assert.equal(g.knownOwner(PLAYER, v), -1);
  const pop0 = g.villageMemo(PLAYER, v).pop;
  v.owner = 1; g._vOwn = null; v.loyalty = 7; v.pop += 5; g.updateVisibility(true);
  assert.equal(g.knownOwner(PLAYER, v), -1, 'taken out of sight: still shown as last seen');
  assert.equal(g.villageMemo(PLAYER, v).pop, pop0, 'the folk as last counted');
  assert.notEqual(g.villageMemo(PLAYER, v).loyalty, 7);
  const h = new Game({ seed: 8, houses: 3, ai: false }); h.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.equal(h.knownOwner(PLAYER, h.byId.get(v.id)), -1, 'the memory is saved');
  const u = g.addUnit('scout', PLAYER, v.x + 1.5, v.y + 1.5); g.updateVisibility(true);
  assert.equal(g.villageMemo(PLAYER, v), null, 'in sight: live'); u.hp = 0; g.cleanup(); g.updateVisibility(true);
  assert.equal(g.knownOwner(PLAYER, v), 1, 'seen again, then left: the new lord'); assert.equal(g.vmem[PLAYER][v.id].loyalty, 7);
  // news of it changing hands reaches us (a toast names the new lord): the lord is known, the rest stays as last seen (T-093)
  const loy = g.vmem[PLAYER][v.id].loyalty;
  g.submit(v, 2, 'castle'); g.updateVisibility(true);
  if (!g.seesFoot(PLAYER, v)) { assert.equal(g.knownOwner(PLAYER, v), 2, 'heard of: the new lord'); assert.equal(g.villageMemo(PLAYER, v).loyalty, loy, 'its loyalty as last seen'); }
  // ours is always live, and one we lose out of sight is known lost (we hear of it)
  v.owner = PLAYER; g._vOwn = null; g.updateVisibility(true);
  assert.equal(g.villageMemo(PLAYER, v), null, 'ours: as it is');
  v.owner = 2; g._vOwn = null; g.updateVisibility(true);
  if (!g.seesFoot(PLAYER, v)) assert.equal(g.knownOwner(PLAYER, v), 2, 'lost: known lost');
  g.setFog(false); assert.equal(g.villageMemo(PLAYER, v), null, 'fog off: live');
  g.setFog(true); assert.deepEqual(g.vmem[PLAYER][v.id], undefined, 'fog back on: forgotten with the explored ground');
});

test('a town changing hands takes its buildings empty: no training, kit or drills in hand carry over to the new lord (T-086)', () => {
  const g = mk(); meet(g);
  const v = g.villages.find((x) => x.owner < 0);
  v.owner = 1;
  const arm = g.addBuilding('armoury', 1, v.tx + VILLAGE_SIZE + 2, v.ty, true);
  assert.equal(g.townOf(arm), v, 'the armoury stands in the town');
  arm.craft = [{ item: Object.keys(GEAR)[0], t: 0 }]; arm.queue = [{ kind: 'footman', t: 0 }];
  const kp = g.addBuilding('keep', 1, v.tx - 6, v.ty, true);
  const inTown = g.townOf(kp) === v;
  kp.drills = [{ uid: 99999, kind: 'footman', t: 0 }]; kp.levy = v.id;
  v.owner = PLAYER; g.claimTown(v, PLAYER, 1);
  assert.equal(arm.team, PLAYER);
  assert.deepEqual(arm.craft, [], 'the old lord\'s kit is not finished for the new one');
  assert.deepEqual(arm.queue, []);
  if (inTown) { assert.deepEqual(kp.drills, []); assert.equal(kp.levy, null); }
  for (let t = 0; t < 80; t++) g.tick(0.5);
  assert.ok(!Object.values(g.players[PLAYER].gear || {}).some((n) => n > 0), 'no kit lands in the new lord\'s stores');
});

test('explore (T45): a scout rides from unseen ground to unseen ground on his own, keeps clear of known foes and of other explorers, stops and says so when nothing is left; seeded and saved; the AI keeps one exploring', () => {
  const g = mk(); meet(g); g.titleView = false; g.setFog(true); g.updateVisibility(true);
  const h = g.seatOf(PLAYER), seenN = () => g.seen[PLAYER].reduce((n, v) => n + v, 0);
  const sc = g.addUnit('scout', PLAYER, h.x + 2, h.y + 5), ft = g.addUnit('footman', PLAYER, h.x - 2, h.y + 5);
  g.updateVisibility(true);
  assert.equal(g.applyIntent({ type: 'explore', team: PLAYER, ids: [ft.id] }), false, 'only scouts explore');
  assert.equal(ft.task.type, 'idle');
  assert.ok(g.applyIntent({ type: 'explore', team: PLAYER, ids: [sc.id, ft.id] }));
  assert.equal(sc.task.type, 'explore'); assert.equal(ft.task.type, 'idle', 'the footman is left as he was');
  assert.equal(g.wasSeen(PLAYER, sc.task.x, sc.task.y), false, 'his goal is ground not yet seen'); assert.ok(sc.path.length);
  const n0 = seenN(), goals = new Set();
  for (let i = 0; i < 400; i++) { g.tick(0.1); goals.add(sc.task.x + ',' + sc.task.y); }
  assert.equal(sc.task.type, 'explore', 'still exploring'); assert.ok(goals.size >= 2, 'on to a new goal once one is seen');
  assert.ok(seenN() > n0 + 500, 'he maps new ground');
  // seeded: the same match and order give the same ride
  const a = mk(), b = mk();
  for (const x of [a, b]) { meet(x); x.titleView = false; x.setFog(true); const s = x.addUnit('scout', PLAYER, h.x + 2, h.y + 5); x.updateVisibility(true); x.cmdExplore([s]); run(x, 20); }
  const sa = a.units.find((u) => u.kind === 'scout'), sb = b.units.find((u) => u.kind === 'scout');
  assert.deepEqual([sa.x, sa.y, sa.task.x, sa.task.y], [sb.x, sb.y, sb.task.x, sb.task.y]);
  // saved
  const r = new Game({ seed: 8, houses: 3, ai: false }); r.restore(JSON.parse(JSON.stringify(g.serialize())));
  const rs = r.byId.get(sc.id); assert.equal(rs.task.type, 'explore'); r.tick(0.1); assert.equal(rs.task.type, 'explore', 'and rides on after a load');
  // a second explorer never rides for the first one's goal
  const sc2 = g.addUnit('scout', PLAYER, sc.x, sc.y); g.updateVisibility(true); g.cmdExplore([sc2]);
  assert.ok(Math.hypot(sc2.task.x - sc.task.x, sc2.task.y - sc.task.y) >= EXPLORE.apart, 'two explorers split up');
  // keeps clear of a foe at war he can see
  g.rel[0][1] = g.rel[1][0] = 'war';
  const foe = g.addUnit('footman', 1, sc.task.x, sc.task.y); foe.x = sc.x + 3; foe.y = sc.y; g.updateVisibility(true);
  g.exploreNext(sc);
  assert.ok(Math.hypot(sc.task.x - foe.x, sc.task.y - foe.y) >= EXPLORE.foe, 'his goal keeps clear of the foe');
  foe.hp = 0; g.cleanup();
  // any other order ends it
  g.cmdMove([sc2], h.x, h.y + 6); assert.equal(sc2.task.type, 'move');
  // nothing left: he stops, says so, and waits on the Idle button
  g.seen[PLAYER].fill(1);
  g.tick(0.1); g.tick(1.1);
  assert.equal(sc.task.type, 'idle', 'nothing left to see: he stands');
  assert.ok(g.events.some((e) => e.team === PLAYER && /has explored all the ground/.test(e.text)), 'and says so');
  assert.equal(g.cmdExplore([sc]), false, 'and a new order is refused');
  // fog off: nothing to explore
  const f = mk(); f.setFog(false); const s3 = f.addUnit('scout', PLAYER, h.x, h.y + 5); assert.equal(f.cmdExplore([s3]), false);
  // the AI trains a scout from its keep and keeps it exploring
  const ai = mk(); meet(ai); ai.titleView = false; ai.setFog(true); ai.updateVisibility(true);
  const s1 = ai.seatOf(1); const keep = s1.kind === 'keep' ? s1 : ai.addBuilding('keep', 1, Math.floor(s1.x) + 8, Math.floor(s1.y) - 2, true);
  ai.players[1].food = 999; ai.players[1].wood = 999; const p1 = ai.players[1];
  exploreAbroad(ai, 1, p1, EXPLORE.after - 1); assert.ok(!keep.queue.some((q) => q.kind === 'scout'), 'not before EXPLORE.after');
  exploreAbroad(ai, 1, p1, EXPLORE.after); assert.ok(keep.queue.some((q) => q.kind === 'scout'), 'one scout trained');
  exploreAbroad(ai, 1, p1, EXPLORE.after + 1); assert.equal(keep.queue.filter((q) => q.kind === 'scout').length, 1, 'only one');
  const as = ai.addUnit('scout', 1, keep.x, keep.y + 4); keep.queue = []; ai.updateVisibility(true);
  exploreAbroad(ai, 1, p1, EXPLORE.after + 2); assert.equal(as.task.type, 'explore', 'an idle scout of theirs is sent exploring');
});
test('patrol (T39): soldiers walk to a post and back for ever, Shift adds posts, a foe met is fought and the round goes on; saved; any other order ends it; the AI walks its home guard', () => {
  const g = mk(), seat = g.seatOf(PLAYER);
  g.units = g.units.filter((u) => u.team !== 1 && u.team !== 2 || u.kind !== 'footman'); g.byId = new Map([...g.units, ...g.buildings, ...g.villages].map((x) => [x.id, x]));
  const x0 = seat.x + 2, y0 = seat.y + 6;
  const a = g.addUnit('footman', PLAYER, x0, y0), b = g.addUnit('footman', PLAYER, x0 + 1, y0);
  g.recomputeWalk();
  // the far post: walkable ground about 9 tiles east
  const [wx, wy] = g.nearestWalkable(Math.floor(x0 + 9), Math.floor(y0)), px = wx + 0.5, py = wy + 0.5;
  assert.equal(g.applyIntent({ team: PLAYER, type: 'patrol', ids: [a.id, b.id], x: px, y: py }), true);
  assert.equal(a.task.type, 'amove'); assert.equal(a.task.patrol.pts.length, 2);
  assert.ok(Math.hypot(a.task.patrol.pts[0][0] - x0, a.task.patrol.pts[0][1] - y0) < 0.01, 'the round starts where he stood');
  // there and back, and out again: it never ends on its own
  let farSeen = false, backSeen = false;
  for (let s = 0; s < 40; s += 0.1) { g.tick(0.1); if (Math.hypot(a.x - a.task.patrol.pts[1][0], a.y - a.task.patrol.pts[1][1]) < 1) farSeen = true; else if (farSeen && Math.hypot(a.x - x0, a.y - y0) < 1) backSeen = true; }
  assert.ok(farSeen && backSeen, 'reached the far post and came back');
  assert.equal(a.task.type, 'amove'); assert.ok(a.task.patrol, 'still patrolling');
  // Shift adds a third post to the round of those already walking it
  assert.equal(g.applyIntent({ team: PLAYER, type: 'patrol', ids: [a.id, b.id], x: x0, y: y0 + 4, queue: true }), true);
  assert.equal(g.patrolOf(a).pts.length, 3);
  // saved and loaded, the round goes on the same
  const h = new Game({ seed: 8, houses: 3, ai: false }); h.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.deepEqual(h.patrolOf(h.byId.get(a.id)), g.patrolOf(a));
  run(g, 3); run(h, 3);
  assert.ok(Math.abs(h.byId.get(a.id).x - a.x) < 1e-9 && Math.abs(h.byId.get(a.id).y - a.y) < 1e-9, 'a load walks on exactly as before');
  // a foe met on the round is fought, then the round goes on
  g.rel[0][1] = g.rel[1][0] = 'war';
  const foe = g.addUnit('recruit', 1, a.x + 1.2, a.y); foe.hp = 4;
  run(g, 6);
  assert.ok(foe.hp <= 0, 'the foe met on patrol is cut down');
  assert.ok(g.patrolOf(a), 'and the round goes on');
  // any other order ends it
  g.applyIntent({ team: PLAYER, type: 'move', ids: [a.id], x: x0, y: y0 });
  assert.equal(g.patrolOf(a) ?? null, null);
  g.applyIntent({ team: PLAYER, type: 'stop', ids: [b.id] });
  assert.equal(g.patrolOf(b) ?? null, null);
  // serfs are not sent on patrol (they just walk there)
  const serf = g.units.find((u) => u.team === PLAYER && u.kind === 'serf');
  g.applyIntent({ team: PLAYER, type: 'patrol', ids: [serf.id], x: px, y: py });
  assert.notEqual(serf.task.type, 'amove');
  assert.equal(defaultKeys().patrol, 'z');
  // the AI: at peace, with a home guard to spare, a pair walk a round; no more than PATROL.pair
  const r = mk(), s1 = r.seatOf(1), p1 = r.players[1];
  for (let i = 0; i < PATROL.spare + 2; i++) r.addUnit('footman', 1, s1.x + 2 + (i % 3), s1.y + 5 + Math.floor(i / 3));
  const army = r.militaryOf(1);
  patrolBounds(r, 1, p1, s1, army, 100);
  assert.equal(army.filter((u) => r.patrolOf(u)).length, PATROL.pair, 'a pair on patrol');
  p1.patrolT = 0; patrolBounds(r, 1, p1, s1, army, 200);
  assert.equal(army.filter((u) => r.patrolOf(u)).length, PATROL.pair, 'never more than the pair');
});

test('training (T47): Shift trains five as far as coin and room allow, with one message; Repeat keeps one queued, waits with a reason, is saved', () => {
  const g = mk(); const h = g.seatOf(PLAYER), p = g.players[PLAYER], c = UNITS.footman.cost;
  const b = g.addBuilding('barracks', PLAYER, h.tx + 9, h.ty - 9, true);
  for (const k of Object.keys(p)) if (typeof p[k] === 'number' && k in c) p[k] = 0;
  Object.assign(p, Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v * 3])));   // coin for three
  const said = []; const log = g.log.bind(g); g.log = (team, m, k) => { said.push(m); return log(team, m, k); };
  assert.equal(g.applyIntent({ team: PLAYER, type: 'train', buildingId: b.id, kind: 'footman', n: TRAIN.shift }), 3, 'three of five fit the purse');
  assert.equal(b.queue.length, 3);
  assert.equal(said.length, 1, 'one message, not one per soldier'); assert.match(said[0], /3 of 5/);
  for (const k in c) assert.equal(p[k], 0, 'paid for exactly three');
  // a full queue stops at five
  Object.assign(p, Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v * 9])));
  assert.equal(g.trainMany(PLAYER, b.id, 'footman', 5), 2, 'only two more fit the queue');
  assert.equal(b.queue.length, TRAIN.queue);
  // repeat: one queued after another while the house can pay
  b.queue.length = 0; for (const k in c) p[k] = c[k] * 2;
  assert.equal(g.applyIntent({ team: PLAYER, type: 'repeat', buildingId: b.id, kind: 'footman' }), true);
  assert.equal(g.applyIntent({ team: PLAYER, type: 'repeat', buildingId: b.id, kind: 'serf' }), false, 'a barracks cannot repeat serfs');
  run(g, 0.2); assert.equal(b.queue.length, 1, 'repeat queues one at once');
  const was = g.units.filter((u) => u.from === b.id).length;
  run(g, UNITS.footman.time * 2 + 2);
  assert.equal(g.units.filter((u) => u.from === b.id).length - was, 2, 'two trained, one after the other');
  assert.equal(b.queue.length, 0, 'and none queued once the coin ran out');
  assert.ok(b.repeat === 'footman' && b.repeatWhy, 'still on, waiting with a reason: ' + b.repeatWhy);
  // saved
  const d = new Game({ seed: 8, houses: 3, ai: false }).restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.equal(d.byId.get(b.id).repeat, 'footman', 'repeat survives a save');
  // paying again resumes it
  for (const k in c) p[k] = c[k]; run(g, 0.2); assert.equal(b.queue.length, 1, 'resumes when the house can pay');
  // cancelling the repeated soldier turns it off (else it came straight back)
  g.applyIntent({ team: PLAYER, type: 'cancel', buildingId: b.id, index: 0 });
  assert.equal(b.repeat, null, 'cancel stops the repeat'); run(g, 0.2); assert.equal(b.queue.length, 0);
  // off
  g.setRepeat(PLAYER, b.id, 'footman');
  g.applyIntent({ team: PLAYER, type: 'repeat', buildingId: b.id, kind: null });
  assert.equal(b.repeat, null);
  // the AI's own training is unchanged (it never sets repeat)
  assert.ok(g.buildings.every((x) => x.team === PLAYER || !x.repeat));
});

test('several buildings (T49): a set trains at the least busy, stops on coin with one message, repeat and rally for all; plurals read right (T-096)', () => {
  const g = mk(); const h = g.seatOf(PLAYER), p = g.players[PLAYER], c = UNITS.footman.cost;
  const bs = [0, 1, 2].map((i) => g.addBuilding('barracks', PLAYER, h.tx + 9 + i * 4, h.ty - 9, true));
  const st = g.addBuilding('stable', PLAYER, h.tx + 9, h.ty - 14, true);
  for (let i = 0; i < 6; i++) g.addBuilding('cottage', PLAYER, h.tx - 12 + i * 3, h.ty + 12, true);
  Object.assign(p, Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v * 4])));
  bs[0].queue.push({ kind: 'footman', t: 0 });   // the first is already busy
  const ids = [...bs, st].map((b) => b.id);
  const said = []; const log = g.log.bind(g); g.log = (team, m, k) => { said.push(m); return log(team, m, k); };
  assert.equal(g.applyIntent({ team: PLAYER, type: 'train', buildingIds: ids, kind: 'footman', n: 1 }), 1);
  assert.deepEqual(bs.map((b) => b.queue.length), [1, 1, 0], 'one soldier: the first idle barracks, not the busy one');
  assert.equal(g.applyIntent({ team: PLAYER, type: 'train', buildingIds: ids, kind: 'footman', n: TRAIN.shift }), 3, 'three of five fit the purse');
  assert.deepEqual(bs.map((b) => b.queue.length), [2, 2, 1], 'spread to the shortest queues');
  assert.equal(st.queue.length, 0, 'a stable in the set takes no footmen');
  assert.equal(said.length, 1, 'one message'); assert.match(said[0], /3 of 5 Footmen/);
  // a tie goes to the one with less training left
  bs[0].queue = [{ kind: 'footman', t: 0 }]; bs[1].queue = [{ kind: 'footman', t: UNITS.footman.time - 1 }]; bs[2].queue = [{ kind: 'footman', t: 0 }, { kind: 'footman', t: 0 }];
  Object.assign(p, Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v])));
  g.applyIntent({ team: PLAYER, type: 'train', buildingIds: bs.map((b) => b.id), kind: 'footman' });
  assert.deepEqual(bs.map((b) => b.queue.length), [1, 2, 2], 'a tie: the one nearly done');
  // a rival's building or a gone id in the list is ignored
  const foe = g.addBuilding('barracks', 1, g.seatOf(1).tx + 9, g.seatOf(1).ty - 9, true);
  assert.equal(g.trainSet(PLAYER, [foe.id, 99999], 'footman', 1), 0);
  assert.equal(foe.queue.length, 0);
  // repeat and rally for every building in the set
  assert.equal(g.applyIntent({ team: PLAYER, type: 'repeat', buildingIds: bs.map((b) => b.id), kind: 'footman' }), 3);
  assert.ok(bs.every((b) => b.repeat === 'footman'));
  assert.equal(g.applyIntent({ team: PLAYER, type: 'repeat', buildingIds: bs.map((b) => b.id), kind: null }), 3);
  assert.ok(bs.every((b) => !b.repeat));
  assert.equal(g.applyIntent({ team: PLAYER, type: 'rally', buildingIds: [...bs.map((b) => b.id), foe.id], x: h.x + 3, y: h.y + 3 }), 3, 'not the rival barracks');
  assert.ok(bs.every((b) => b.rally && b.rally.x === h.x + 3) && !foe.rally);
  // plurals (T-096: 'Spys', 'footmans')
  assert.equal(unitPlural('spy'), 'Spies'); assert.equal(unitPlural('footman'), 'Footmen'); assert.equal(unitPlural('knight'), 'Knights');
  assert.equal(plural('Barracks'), 'Barracks'); assert.equal(plural('Academy'), 'Academies');
});

test('production overview (T40) and idle production (T50): rows, idle count, Repeat waiting is not idle, research progress, the keys', () => {
  const g = mk(); const h = g.seatOf(PLAYER), p = g.players[PLAYER];
  const base = idleProduction(g, PLAYER).map((r) => r.id);   // (the seat's keep, if it is one, stands idle at the start)
  const [b1, b2] = [0, 1].map((i) => g.addBuilding('barracks', PLAYER, h.tx + 9 + i * 4, h.ty - 9, true));
  const st = g.addBuilding('stable', PLAYER, h.tx + 9, h.ty - 14, true);
  const site = g.addBuilding('archery', PLAYER, h.tx + 13, h.ty - 14, false);   // a site trains nothing yet: not idle
  const tav = g.addBuilding('tavern', PLAYER, h.tx - 12, h.ty - 9, true);       // a quiet tavern is not production standing idle
  const foe = g.addBuilding('barracks', 1, g.seatOf(1).tx + 9, g.seatOf(1).ty - 9, true);
  const ids = (rs) => rs.map((r) => r.id);
  assert.deepEqual(ids(idleProduction(g, PLAYER)).filter((id) => !base.includes(id)).sort((a, c) => a - c), [b1.id, b2.id, st.id].sort((a, c) => a - c), 'the two barracks and the stable stand idle');
  assert.ok(!ids(productionRows(g, PLAYER)).some((id) => [site.id, tav.id, foe.id].includes(id)), 'no site, quiet tavern or rival building listed');
  b1.queue.push({ kind: 'footman', t: UNITS.footman.time / 2 });
  st.repeat = 'knight'; st.repeatWhy = 'Needs 40 more coin.';
  tav.queue.push({ kind: 'spy', t: 0 });
  const rows = productionRows(g, PLAYER), row = (b) => rows.find((r) => r.id === b.id);
  assert.ok(!row(b1).idle && row(b1).queue.length === 1 && Math.abs(row(b1).queue[0].p - 0.5) < 1e-9, 'a busy barracks shows its soldier half done');
  assert.ok(!row(st).idle && row(st).waiting === 'Needs 40 more coin.', 'Repeat waiting on coin is shown as waiting, not idle');
  assert.ok(row(tav) && !row(tav).idle, 'a tavern training a spy is listed while busy');
  assert.ok(row(b2).idle && rows.indexOf(row(b2)) < rows.indexOf(row(b1)), 'idle buildings come first');
  assert.deepEqual(ids(idleProduction(g, PLAYER)).filter((id) => !base.includes(id)), [b2.id]);
  assert.deepEqual(IDLE_KINDS, ['keep', 'barracks', 'archery', 'stable', 'workshop']);
  // an armoury lists the kit in hand
  const arm = g.addBuilding('armoury', PLAYER, h.tx - 12, h.ty - 14, true); arm.craft = [{ item: 'spear', t: GEAR.spear.time / 4 }];
  const ar = productionRows(g, PLAYER).find((r) => r.id === arm.id);
  assert.ok(ar && ar.queue[0].gear && ar.queue[0].label === 'Spears' && Math.abs(ar.queue[0].p - 0.25) < 1e-9 && !ar.idle);
  // research: nothing, then a tech under way with its share and time left at the present rate
  assert.equal(researchRow(g, PLAYER), null);
  const key = Object.keys(TECH).find((k) => !TECH[k].needs.length);
  p.research = key; p.learning = TECH[key].cost.learning / 4; p.learnRate = 2;
  const rr = researchRow(g, PLAYER);
  assert.equal(rr.key, key); assert.ok(Math.abs(rr.p - 0.25) < 1e-9); assert.equal(rr.left, Math.ceil(TECH[key].cost.learning * 0.75 / 2));
  p.learnRate = 0; assert.equal(researchRow(g, PLAYER).left, null, 'no learning: no time given');
  // the keys: both rebindable, on free defaults
  const km = defaultKeys(); assert.equal(km.production, 'u'); assert.equal(km.idleProd, 'y');
  assert.equal(actionOf(km, 'u'), 'production'); assert.equal(actionOf(km, 'y'), 'idleProd');
  assert.equal(new Set(Object.values(km)).size, KEY_ACTIONS.length, 'no key does two things');
  // the read never changes the match
  const snap = JSON.stringify(g.buildings.map((b) => [b.id, b.queue, b.repeat]));
  productionRows(g, PLAYER); idleProduction(g, PLAYER); researchRow(g, PLAYER);
  assert.equal(JSON.stringify(g.buildings.map((b) => [b.id, b.queue, b.repeat])), snap);
});

test('idle serf count and chime (T52): one rule with the ledger, first look silent, rate-limited, not for the selected', () => {
  const g = mk(); const h = g.seatOf(PLAYER);
  for (const u of g.units) if (u.team === PLAYER && u.kind === 'serf') u.hp = 0;
  const serf = (dx) => g.addUnit('serf', PLAYER, h.x + dx, h.y + 6);
  const [a, b, c, d] = [0, 1, 2, 3].map(serf);
  const tree = g.resources.find((n) => n.kind === 'tree' && n.amount > 0);
  a.task = { type: 'idle' }; b.task = { type: 'gather', nodeId: tree.id }; c.inside = 1; c.task = { type: 'idle' }; d.task = { type: 'idle' }; d.hp = 0;
  g.addUnit('serf', 1, h.x, h.y + 8).task = { type: 'idle' };
  g.addUnit('scout', PLAYER, h.x, h.y + 9).task = { type: 'idle' };
  const ids = () => idleSerfs(g, PLAYER).map((u) => u.id);
  assert.deepEqual(ids(), [a.id], 'only our living serfs standing idle: not one at work, sheltering, dead, a rival\'s or a scout');
  assert.deepEqual(ids(), labour(g, PLAYER).jobs.idle, 'the same serfs as the ledger\'s Idle row');
  // the chime
  assert.deepEqual(idleChime(null, ids(), { time: 0 }), { ids: [], chime: false }, 'the first look of a match is silent');
  let seen = new Set(ids());
  b.task = { type: 'idle' };   // the tree is felled
  let r = idleChime(seen, ids(), { time: 30, every: IDLE_ALERT.chimeEvery });
  assert.deepEqual(r, { ids: [b.id], chime: true }, 'a serf out of work chimes');
  seen = new Set(ids()); const e = serf(4); e.task = { type: 'idle' };
  r = idleChime(seen, ids(), { time: 30 + IDLE_ALERT.chimeEvery - 1, last: 30, every: IDLE_ALERT.chimeEvery });
  assert.equal(r.chime, false, 'not again within the rate limit'); assert.deepEqual(r.ids, [e.id]);
  r = idleChime(seen, ids(), { time: 30 + IDLE_ALERT.chimeEvery, last: 30, every: IDLE_ALERT.chimeEvery });
  assert.equal(r.chime, true, 'again once the limit has passed');
  r = idleChime(seen, ids(), { selected: [e.id], time: 99, every: IDLE_ALERT.chimeEvery });
  assert.equal(r.chime, false, 'a serf the player has selected (and stopped) does not chime');
  r = idleChime(new Set(ids()), ids(), { time: 200 });
  assert.equal(r.chime, false, 'serfs still idle do not chime again');
  const snap = () => JSON.stringify(g.units), before = snap(); idleSerfs(g, PLAYER); idleChime(seen, ids(), { time: 300 });
  assert.equal(snap(), before, 'reading changes nothing');
});

test('README trade text matches the camel rules (T-167): camels trade with markets only, no Select route or Bring home', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  for (const stale of ['treaty partner\'s market or any village', 'Select route', 'Bring home', 'independent villages pay a little less', 'Village purses refill']) assert.ok(!readme.includes(stale), `README no longer says "${stale}"`);
  assert.ok(/camels trade with markets only, never with villages/.test(readme), 'README says camels trade with markets only');
  assert.ok(/\*\*Routes\*\* section/.test(readme) && readme.includes('marked **dry**'), 'README names the route book and the dry mark (T80)');
});

test('README layout names every module in js/ and every test file (T-104)', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  const lay = readme.slice(readme.indexOf('## Layout'), readme.indexOf('## Multiplayer note'));
  for (const f of readdirSync(new URL('../js/', import.meta.url)).filter((f) => f.endsWith('.js'))) assert.ok(new RegExp(`\\b${f.replace('.', '\\.')}\\b`).test(lay), `README Layout lists js/${f}`);
  for (const f of readdirSync(new URL('../test/', import.meta.url)).filter((f) => f.endsWith('.test.js'))) assert.ok(lay.includes(`test/${f}`), `README Layout lists test/${f}`);
  assert.ok(readme.includes(`at most every ${IDLE_ALERT.chimeEvery} s`), 'README gives the idle chime\'s rate limit from config (T52)');
});

test('economy ledger (T51): serfs by work, mine crews, farms, stores, net rates a minute, the key', () => {
  const g = mk(); const h = g.seatOf(PLAYER), p = g.players[PLAYER];
  for (const u of g.units) if (u.team === PLAYER && u.kind === 'serf') u.hp = 0;   // start from no serfs
  const serf = (dx) => g.addUnit('serf', PLAYER, h.x + dx, h.y + 6);
  const node = (k) => g.resources.find((n) => n.kind === k && n.amount > 0);
  const tree = node('tree'), [a, b, c, d, e, f] = [0, 1, 2, 3, 4, 5].map(serf);
  a.task = { type: 'gather', nodeId: tree.id };
  b.task = { type: 'return', resume: tree.id }; b.carry = { kind: 'wood', n: 3 };
  c.task = { type: 'build', targetId: 0 };
  d.task = { type: 'idle' };
  e.task = { type: 'move' };
  f.inside = 1; f.task = { type: 'idle' };
  const rival = g.addUnit('serf', 1, h.x, h.y + 8); rival.task = { type: 'idle' };
  const lab = labour(g, PLAYER), n = (j) => lab.jobs[j].length;
  assert.equal(lab.serfs, 6, 'only our living serfs');
  assert.deepEqual([n('wood'), n('build'), n('idle'), n('walking'), n('shelter')], [2, 1, 1, 1, 1], 'a walker home with timber still counts as timber');
  assert.equal(JOBS.reduce((s, j) => s + n(j), 0), 6, 'every serf in exactly one row');
  if (node('berry')) { a.task = { type: 'gather', nodeId: node('berry').id }; assert.equal(jobOf(g, a), 'food'); }
  // mines: the crew the game counts, emptiest first; a farm
  const ore = g.resources.find((r) => r.kind === 'iron' || r.kind === 'stone');
  const m = g.addBuilding('mine', PLAYER, ore.x - 1, ore.y - 1, true); m.nodeIds = [ore.id]; m.ore = ore.kind; m._crew = { n: 3, list: [], power: 1, villages: 1 };
  const m2 = g.addBuilding('mine', PLAYER, ore.x - 1, ore.y + 30, true); m2.nodeIds = [ore.id]; m2._crew = null;
  const farm = g.addBuilding('farm', PLAYER, h.tx - 9, h.ty + 9, true);
  const l2 = labour(g, PLAYER);
  assert.deepEqual(l2.mines.map((x) => [x.id, x.n, x.mineral]), [[m2.id, 0, ore.kind], [m.id, 3, ore.kind]], 'a mine nobody digs first');
  assert.ok(l2.farms.includes(farm.id));
  // stores: markets then warehouses, goods most first, a rival's left out
  const mk1 = g.addBuilding('market', PLAYER, h.tx + 7, h.ty + 7, true); mk1.stock = { food: 12.7, iron: 30, wood: 0 };
  const wh = g.addBuilding('warehouse', PLAYER, h.tx + 7, h.ty + 12, true); wh.stock = { stone: 5 };
  g.addBuilding('market', 1, g.seatOf(1).tx + 7, g.seatOf(1).ty + 7, true).stock = { food: 99 };
  const st = stores(g, PLAYER).filter((x) => x.id === mk1.id || x.id === wh.id);
  assert.deepEqual(st.map((x) => [x.kind, x.goods]), [['market', [['iron', 30], ['food', 12]]], ['warehouse', [['stone', 5]]]]);
  assert.ok(stores(g, PLAYER).every((x) => g.byId.get(x.id).team === PLAYER));
  // net rates: none before 20 s; then the change a minute; a new match starts the notes again
  const hist = []; p.food = 100; p.gold = 50;
  noteStock(hist, g, PLAYER); assert.equal(netRates(hist, g, PLAYER), null);
  g.time += 3; noteStock(hist, g, PLAYER); assert.equal(hist.length, 1, 'notes no more often than every few seconds');
  g.time += 27; p.food = 130; p.gold = 35; noteStock(hist, g, PLAYER);
  const r = netRates(hist, g, PLAYER);
  assert.ok(Math.abs(r.food - 60) < 1e-9 && Math.abs(r.gold + 30) < 1e-9, 'grain +60 and coin -30 a minute over 30 s');
  for (let i = 0; i < 40; i++) { g.time += 5; noteStock(hist, g, PLAYER); }
  assert.ok(g.time - hist[0].t <= 125, 'only the last two minutes are kept');
  const g2 = mk({ seed: 9 }); noteStock(hist, g2, PLAYER); assert.equal(hist.length, 1, 'another match: notes start again');
  p.inc = { tax: 0.5, trade: 0.001 }; assert.deepEqual(coinBySource(g, PLAYER), [['tax', 30]], 'coin a minute by source, trifles left out');
  // the key: rebindable, free, in the README (the README test checks that)
  const km = defaultKeys(); assert.equal(km.ledger, 'l'); assert.equal(actionOf(km, 'l'), 'ledger');
  assert.equal(new Set(Object.values(km)).size, KEY_ACTIONS.length, 'no key does two things');
  // reading changes nothing
  const snap = JSON.stringify([g.units.map((u) => [u.id, u.task]), p.food, p.gold]);
  labour(g, PLAYER); stores(g, PLAYER); netRates(hist, g, PLAYER);
  assert.equal(JSON.stringify([g.units.map((u) => [u.id, u.task]), p.food, p.gold]), snap);
});

test('README economy numbers match the rules (T-100): consumers, haul, shelves and warehouses', () => {
  const md = readFileSync(new URL('../README.md', import.meta.url), 'utf8'), line = (k) => md.split('\n').find((l) => l.includes(k)) || '';
  assert.ok(line('**Consumers**').includes(`within ${MARKET_RADIUS} tiles`), 'the Consumers row names the market radius');
  assert.ok(line('**Haul**').includes(`full within ${HAUL.free} tiles, ${Math.round(HAUL.min * 100)}% at ${HAUL.far}+`), 'the Haul row matches HAUL');
  const shelf = line('A market shelf holds');
  assert.ok(shelf.includes(`holds ${SHELF_CAP} of each`) && shelf.includes(`(${SHELF_CAP + 40} with a warehouse`) && shelf.includes(`within ${MARKET_RADIUS} tiles`) && shelf.includes(`up to ${WAREHOUSE_CAP} of each`), 'the shelf note matches SHELF_CAP, MARKET_RADIUS and WAREHOUSE_CAP');
});

test('README controls list every command of the key map with its default key (T-098)', () => {
  const md = readFileSync(new URL('../README.md', import.meta.url), 'utf8'), ctl = md.slice(md.indexOf('### Controls'), md.indexOf('\n## ', md.indexOf('### Controls')));
  const missing = KEY_ACTIONS.filter((a) => !/^pan/.test(a.id) && !ctl.includes(`**${keyName(a.def)}**`)).map((a) => `${a.label} (${keyName(a.def)})`);
  assert.deepEqual(missing, [], 'commands missing from the README controls table');
});

console.log(`${passed} passed`);

test('feed a village (T53): grain carted from the stockpile into a held village, refused with reasons, capped, listed as hungry; rivals feed theirs', () => {
  const g = mk(), p = g.players[PLAYER], seat = g.seatOf(PLAYER);
  const v = seat; v.stores.food = 0; v.hunger = 1; v.pop = 20;
  assert.ok(g.villageHungry(v)); assert.equal(g.foodLeft(v), 0);
  assert.ok(g.hungryVillages(PLAYER).some((h) => h.id === v.id), 'listed as hungry');
  assert.equal(g.feedFrom(PLAYER, v)?.id, v.id, 'the seat carts to itself');
  // no grain: refused with the reason, nothing changes
  p.food = 0;
  assert.equal(g.applyIntent({ team: PLAYER, type: 'feed', villageId: v.id, amount: FEED.amount }), false);
  assert.match(g.diploNote, /no grain/); assert.equal(v.stores.food, 0);
  p.food = 500;
  assert.equal(g.applyIntent({ team: PLAYER, type: 'feed', villageId: v.id, amount: FEED.amount }), true);
  assert.equal(p.food, 500 - FEED.amount); assert.equal(v.stores.food, FEED.amount); assert.equal(v.hunger, 0);
  assert.ok(Math.abs(g.foodLeft(v) - FEED.amount / (20 * POP_FOOD)) < 1e-6);
  // capped at the store's room, and a full store is refused
  v.stores.food = FEED.cap - 15; const f0 = p.food;
  assert.equal(g.feedVillage(PLAYER, v.id, FEED.amount), 15); assert.equal(p.food, f0 - 15); assert.equal(v.stores.food, FEED.cap);
  assert.equal(g.feedVillage(PLAYER, v.id, FEED.amount), 0); assert.match(g.diploNote, /full/);
  assert.ok(!g.hungryVillages(PLAYER).some((h) => h.id === v.id), 'a fed village is not hungry');
  // a rival's village cannot be fed, nor a free one
  const rv = g.seatOf(1); assert.equal(g.feedVillage(PLAYER, rv.id), 0); assert.match(g.diploNote, /village of yours/);
  const free = g.villages.find((x) => x.owner < 0); assert.equal(g.feedVillage(PLAYER, free.id), 0);
  // a held village far from any seat, keep, market or warehouse cannot be reached
  free.owner = PLAYER; free.stores.food = 0; free.x = seat.x + FEED.r + 30; free.y = seat.y;
  if (!g.feedFrom(PLAYER, free)) { assert.equal(g.feedVillage(PLAYER, free.id), 0); assert.match(g.diploNote, /within \d+ tiles/); }
  free.owner = -1;
  // saved: the store holds after a load
  const h = new Game({ seed: 8, houses: 3, ai: false }); h.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.equal(h.byId.get(v.id).stores.food, FEED.cap);
  // a rival feeds its hungriest village by the same rule, only with grain to spare
  const rp = g.players[1]; rv.stores.food = 0; rv.hunger = 1; rv.pop = 20;
  rp.food = FEED.amount + FEED.aiSpare - 1; feedVillages(g, 1, rp, g.time);
  assert.equal(rv.stores.food, 0, 'not without coin to spare (the temple dearer still, the wall wants stone)');
  rp.food += 1; rp.feedLook = 0; feedVillages(g, 1, rp, g.time);
  assert.equal(rv.stores.food, FEED.amount); assert.equal(rp.food, FEED.aiSpare);
  rv.stores.food = 0; feedVillages(g, 1, rp, g.time + 1);
  assert.equal(rv.stores.food, 0, 'once a look');
});
test('README village text matches the rules (T-106): tribute shares, drafting serfs, sending grain', () => {
  const md = readFileSync(new URL('../README.md', import.meta.url), 'utf8'), line = md.split('\n').find((l) => l.startsWith('Every village has folk')) || '';
  assert.ok(!/Call settler/.test(md), 'no button is called Call settler');
  const g = mk(), v = g.seatOf(PLAYER); v.joyT = 0;
  const at = (loyalty, pop) => { v.loyalty = loyalty; v.pop = pop; const t = g.tributeShare(v, null); return [Math.round(t.loy * 100), Math.round(t.size * 100)]; };
  assert.deepEqual(at(0, 0), [40, 50]); assert.deepEqual(at(100, v.popMax), [120, 120]);
  assert.ok(line.includes('40% at none to 120% at full') && line.includes('50% empty to 120% full'), 'README gives both tribute shares');
  assert.ok(line.includes(`**Serf**, ${SETTLE_FOOD} grain`), 'README gives the serf draft price');
  for (const n of [FEED.amount, FEED.cap, FEED.r]) assert.ok(line.includes(`${n}`), `README gives the grain send number ${n}`);
});
test('feast (T33): grain at a keep lifts the villages near it, refused with a reason, once per cooldown, saved; rivals feast with grain to spare', () => {
  const g = mk(), p = g.players[PLAYER], seat = g.seatOf(PLAYER);
  const keep = g.addBuilding('keep', PLAYER, Math.round(seat.x + 7), Math.round(seat.y - 2), true); g.recomputeWalk();
  const held = g.feastHeld(PLAYER, keep);
  assert.ok(held.length >= 1, 'the home village is within reach');
  const v = held[0]; v.loyalty = 50; v.joyT = 0; v.stores.food = 0; v.hunger = 1;
  const free = g.villages.find((x) => x.owner < 0 && x.lean < 0);
  if (free) { free.x = keep.x + 6; free.y = keep.y + 6; }
  const cost = g.feastCost(PLAYER, keep);
  assert.equal(cost, FEAST.food + FEAST.perVillage * held.length);
  // too little grain: refused with the reason, nothing spent
  p.food = cost - 1;
  assert.equal(g.applyIntent({ team: PLAYER, type: 'feast', buildingId: keep.id }), false);
  assert.match(g.diploNote, /needs \d+ grain/); assert.equal(p.food, cost - 1);
  // a barracks is no hall
  const bar = g.addBuilding('barracks', PLAYER, Math.round(seat.x - 9), Math.round(seat.y + 4), true);
  assert.equal(g.feast(PLAYER, bar.id), false); assert.match(g.diploNote, /finished keep/);
  p.food = cost + 500;
  const loy0 = free?.loyalty;
  assert.equal(g.applyIntent({ team: PLAYER, type: 'feast', buildingId: keep.id }), true);
  assert.equal(p.food, 500, 'the cost is paid');
  assert.equal(v.loyalty, 50 + FEAST.loyalty); assert.equal(v.joyT, FEAST.secs); assert.equal(v.joyBy, 'feast', 'the card says a feast lifts it (T-134)'); assert.equal(v.stores.food, FEAST.stock); assert.equal(v.hunger, 0);
  if (free) { assert.equal(free.lean, PLAYER); assert.equal(free.loyalty, Math.min(100, loy0 + FEAST.sway)); }
  // the panel's tribute share counts the rejoicing (T-102)
  const ts = g.tributeShare(v);
  assert.equal(ts.glad, WARE_JOY.tribute); assert.ok(Math.abs(ts.total - ts.loy * ts.size * ts.glad * ts.dist) < 1e-9);
  // once per cooldown, and the wait is told
  p.food = 5000;
  assert.equal(g.feast(PLAYER, keep.id), false); assert.match(g.diploNote, /sweeping up/);
  assert.ok(g.feastReady(PLAYER) > FEAST.cool - 1);
  // saved: a load keeps the cooldown and the rejoicing
  const h = new Game({ seed: 8, houses: 3, ai: false }); h.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.equal(h.feastReady(PLAYER), g.feastReady(PLAYER)); assert.equal(h.byId.get(v.id).joyT, v.joyT); assert.equal(h.byId.get(v.id).joyBy, 'feast');
  run(g, 10);
  assert.ok(v.loyalty > 50 + FEAST.loyalty, 'loyalty climbs while the village rejoices');
  g.time += FEAST.cool; assert.equal(g.feastReady(PLAYER), 0);
  // a rival feasts by the same rule when it has grain to spare and a village that needs it
  const r = 1, rs = g.seatOf(r), rk = g.addBuilding('keep', r, Math.round(rs.x + 7), Math.round(rs.y - 2), true), rp = g.players[r];
  const rv = g.feastHeld(r, rk)[0]; assert.ok(rv, 'the rival home village is in reach'); rv.loyalty = 40;
  rp.food = g.feastCost(r, rk) + FEAST.aiSpare - 1; holdFeast(g, r, rp, g.time);
  assert.equal(rp.feastT ?? null, null, 'not without coin to spare (the temple dearer still, the wall wants stone)');
  rp.food += 1; rp.feastLook = 0; holdFeast(g, r, rp, g.time);
  assert.equal(rp.feastT, g.time); assert.equal(rv.loyalty, 40 + FEAST.loyalty);
});

test('tutorial (T04): lessons checked from play, saved and only forward, Show me targets; the rivals keep a truce until the lessons end', () => {
  const g = new Game({ seed: TUTORIAL.seed, houses: TUTORIAL.houses, diff: TUTORIAL.diff, ai: false, tutorial: true, size: TUTORIAL.size });
  const foe = g.tutorial.foe; assert.ok(foe === 1 || foe === 2, 'a scripted weak rival (T57)');
  assert.deepEqual(g.tutorial, { step: 0, done: false, foe });
  assert.equal(lessonAt(g, {}).step.id, 'look');
  assert.equal(lessonAt(g, { panned: true }).step.id, 'select');
  const serf = g.units.find((u) => u.team === PLAYER && u.kind === 'serf');
  const ctx = (sel) => ({ panned: true, serfs0: 3, ...lessonContext(g, sel) });
  assert.equal(lessonAt(g, ctx({ type: 'units', ids: [serf.id] })).step.id, 'timber', 'selecting a serf passes the select lesson');
  // Show me points at a serf, the nearest tree, the home village, the king and a free village
  for (const id of ['select', 'timber', 'draft', 'king', 'village']) assert.ok(lessonTarget(g, LESSONS.find((l) => l.id === id)), `Show me for ${id}`);
  assert.equal(lessonTarget(g, LESSONS.find((l) => l.id === 'look')), null);
  const tree = lessonTarget(g, LESSONS.find((l) => l.id === 'timber'));
  g.applyIntent({ team: PLAYER, type: 'context', ids: [serf.id], x: tree.x, y: tree.y });
  run(g, 2);
  assert.equal(lessonAt(g, ctx({ type: 'units', ids: [serf.id] })).step.id, 'draft', 'a serf cutting a tree passes the timber lesson');
  // the place is saved through the intent, forward only, and a load keeps it
  assert.equal(g.applyIntent({ team: PLAYER, type: 'tutor', step: 3 }), true); assert.equal(g.tutorial.step, 3);
  g.applyIntent({ team: PLAYER, type: 'tutor', step: 1 }); assert.equal(g.tutorial.step, 3, 'never back');
  assert.equal(g.applyIntent({ team: 1, type: 'tutor', step: 9 }), false, 'a rival cannot move the lessons');
  assert.equal(lessonAt(g, {}).index, 3, 'a lesson saved as passed stays passed with an empty context (after a load)');
  const h = new Game({ seed: TUTORIAL.seed, houses: TUTORIAL.houses, ai: false }); h.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.deepEqual(h.tutorial, { step: 3, done: false, foe });
  // the king and a free village are seen from the selection
  assert.ok(lessonContext(g, { type: 'units', ids: [g.players[PLAYER].kingId] }).sel.king);
  const free = g.villages.find((v) => v.owner < 0); assert.ok(lessonContext(g, { type: 'village', id: free.id }).sel.freeVillage);
  assert.ok(!lessonContext(g, { type: 'village', id: g.seatOf(PLAYER).id }).sel.freeVillage, 'your own village is not a free one');
  // the truce: rivals neither press war on the learner nor write to him; between rivals it covers only the scripted weak one (T57)
  assert.equal(g.truce(1, PLAYER), true); assert.equal(g.truce(PLAYER, 2), true); assert.equal(g.truce(1, 2), true, 'nobody wars on the scripted rival');
  g.time = 900; g.opinion[1][PLAYER] = -60; g.known[1][PLAYER] = g.known[PLAYER][1] = true;
  assert.equal(pressWar(g, 1, PLAYER), false); assert.notEqual(g.rel[1][PLAYER], 'war');
  for (let i = 0; i < 5; i++) { g.time += 60; dip_deliberate(g, 1); }
  assert.equal(g.offers.filter((o) => o.to === PLAYER).length, 0, 'no demands or letters to the learner');
  assert.equal(pressWar(g, 1, 2), false, 'not even on the scripted rival');
  const g4 = new Game({ seed: TUTORIAL.seed, houses: 4, ai: false, tutorial: true, size: TUTORIAL.size }), [r1, r2] = [1, 2, 3].filter((t) => t !== g4.tutorial.foe);
  g4.time = 900; g4.known[r1][r2] = g4.known[r2][r1] = 1; assert.equal(pressWar(g4, r1, r2), true, 'other rivals may still war on each other');
  // a war the learner starts ends the truce with that house only (T57: the war lesson); the last lesson or Leave tutorial ends it all
  const k = new Game({ seed: TUTORIAL.seed, houses: 3, ai: false, tutorial: true, size: TUTORIAL.size });
  k.setRelation(PLAYER, 2, 'war'); assert.equal(k.truce(2, PLAYER), false); assert.equal(k.truce(1, PLAYER), true, 'the other house still keeps the peace');
  k.setRelation(1, PLAYER, 'war'); assert.notEqual(k.rel[1][PLAYER], 'war', 'a rival cannot break the truce itself');
  assert.equal(g.applyIntent({ team: PLAYER, type: 'tutor', done: true }), true);
  assert.equal(g.truce(1, PLAYER), false); assert.ok(lessonAt(g, {}).done);
  assert.equal(g.applyIntent({ team: PLAYER, type: 'tutor', step: 9 }), false, 'nothing moves after the end');
  // every other match has no lessons and no truce, and a reset clears a tutorial
  g.reset({ seed: 8, houses: 3, ai: false }); assert.equal(g.tutorial, null); assert.equal(g.truce(1, PLAYER), false); assert.equal(lessonAt(g, {}), null);
  assert.equal(mk().serialize().tutorial, null);
  // every lesson's hint names only keys that exist
  for (const l of LESSONS) { const ids = [...lessonHint(g, l).matchAll(/\{key:(\w+)\}/g)].map((m) => m[1]); for (const id of ids) assert.ok(KEY_ACTIONS.some((a) => a.id === id), `${l.id} names key ${id}`); }
});

test('tutorial war lessons (T57): a scripted weak rival, a truce kept house by house, declare war, attack-move, fall back, end his line', () => {
  const g = new Game({ seed: TUTORIAL.seed, houses: 3, diff: 'easy', ai: true, tutorial: true, size: TUTORIAL.size });
  const ids = LESSONS.map((l) => l.id), foe = tutorFoe(g), other = 3 - foe, h = g.seatOf(PLAYER);
  assert.deepEqual(ids.slice(-5), ['council', 'war', 'fight', 'retreat', 'line'], 'the war lessons close the tutorial');
  // the foe is the rival seat nearest the learner, met from the start, with no heir and a small army
  const d = (t) => Math.hypot(g.seatOf(t).x - h.x, g.seatOf(t).y - h.y); assert.ok(d(foe) <= d(other));
  assert.equal(g.known[PLAYER][foe], 1); assert.equal(g.players[foe].heirs, TUTOR_FOE.heirs); assert.equal(g.players[foe].meek, TUTOR_FOE.army);
  assert.equal(g.players[other].meek, undefined); assert.ok(g.players[other].heirs == null || g.players[other].heirs === 2);
  assert.ok(/MacAlpin|Aurelius|Khemet|Wessex|Borjigin|Ynglings|Komnenos|Sassan/.test(lessonHint(g, LESSONS[ids.indexOf('war')])), 'the hint names him');
  run(g, 600);
  assert.ok(g.alive(foe), 'nobody else ends him while the lessons last');
  assert.ok(g.soldiersOf(foe).length < g.soldiersOf(other).length / 2, `a small army (${g.soldiersOf(foe).length} against ${g.soldiersOf(other).length})`);
  assert.notEqual(g.rel[other][foe], 'war');
  g.applyIntent({ team: PLAYER, type: 'tutor', step: ids.indexOf('war') });
  assert.equal(lessonAt(g, {}).step.id, 'war');
  assert.equal(g.applyIntent({ team: PLAYER, type: 'relation', other: foe, state: 'war' }), true);
  assert.equal(lessonAt(g, {}).step.id, 'fight', 'declaring war passes the lesson');
  assert.equal(g.truce(other, PLAYER), true, 'the other house still keeps the peace'); assert.equal(g.truce(foe, PLAYER), false);
  const s = g.seatOf(foe), band = Array.from({ length: 8 }, (_, i) => g.addUnit('footman', PLAYER, h.x + 4 + i * 0.8, h.y + 5).id);
  g.applyIntent({ team: PLAYER, type: 'amove', ids: band, x: s.x, y: s.y + 6 });
  for (let t = 0; t < 120 && foeFelled(g) < 1; t += 1) run(g, 1);
  assert.ok(foeFelled(g) >= 1, 'an attack-move into his land fells one of his men'); assert.equal(lessonAt(g, {}).step.id, 'retreat');
  const live = () => band.filter((id) => g.byId.get(id)?.hp > 0);
  assert.ok(live().length, 'some of the band live'); assert.equal(g.applyIntent({ team: PLAYER, type: 'retreat', ids: live() }), true); assert.ok(g.tutorial.retreated);
  assert.equal(lessonAt(g, {}).step.id, 'line', 'Retreat passes the fall-back lesson');
  const sv = new Game({ seed: 1, houses: 3, ai: false }); sv.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.equal(sv.tutorial.foe, foe); assert.equal(sv.tutorial.retreated, true); assert.equal(sv.players[foe].meek, TUTOR_FOE.army);
  run(g, 5);
  for (let t = 0; t < 400 && g.alive(foe); t += 5) { const k = g.kingOf(foe); if (k && live().length) g.applyIntent({ team: PLAYER, type: 'attack', ids: live(), targetId: k.id }); run(g, 5); }
  assert.equal(g.alive(foe), false, 'a band of eight ends a line with no heir');
  assert.ok(lessonAt(g, {}).done, 'the last lesson passes'); assert.ok(g.alive(other));
  // Show me never points at a rival unseen: the war lessons give null under fog until his town was seen
  const f = new Game({ seed: TUTORIAL.seed, houses: 3, ai: false, tutorial: true, size: TUTORIAL.size });
  if (!f.wasSeen(PLAYER, f.seatOf(f.tutorial.foe).x, f.seatOf(f.tutorial.foe).y)) assert.equal(lessonTarget(f, LESSONS[ids.indexOf('line')]), null);
  // a tutorial saved before the war lessons gets its rival on load; a plain match never has one
  const old = new Game({ seed: TUTORIAL.seed, houses: 3, ai: false, tutorial: true, size: TUTORIAL.size }), data = JSON.parse(JSON.stringify(old.serialize()));
  delete data.tutorial.foe; for (const p of data.players) { delete p.meek; delete p.heirs; }
  const o2 = new Game({ seed: 1, houses: 3, ai: false }); o2.restore(data); assert.equal(o2.tutorial.foe, old.tutorial.foe); assert.equal(o2.players[o2.tutorial.foe].heirs, 0);
  assert.equal(tutorFoe(mk()), -1); assert.equal(mk().players.some((p) => p.meek), false);
});

test('heir counts come from KING.heirs (T-113): no panel falls back to a hard-coded number', () => {
  for (const f of readdirSync('js').filter((x) => x.endsWith('.js'))) assert.ok(!/heirs \?\? \d/.test(readFileSync('js/' + f, 'utf8')), `${f} has a hard-coded heir fallback`);
  const g = mk(); assert.equal(intel(g, 1).heirs, KING.heirs, 'a rival with no fallen king shows the full line');
  // T-114: the hints that name the line's length follow KING.heirs too
  for (const f of ['objectives.js', 'tutorial.js', 'tips.js']) assert.ok(!/\b(two|2) heirs\b/.test(readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8')), `${f} names the heirs from KING.heirs`);
  assert.ok(OBJECTIVES.find((o) => o.id === 'conquer').hint.includes(`a king and ${KING.heirs === 2 ? 'two heirs' : ''}`));
  assert.ok(LESSONS.find((l) => l.id === 'king').hint.includes('his two heirs'), 'the default line still reads two heirs');
});

test('a board size per match (T57): the tutorial always plays the small board, a save brings its own size, a new match goes back to the default', () => {
  assert.equal(TUTORIAL.size, MAP_SIZES.small);
  const g = new Game({ seed: TUTORIAL.seed, houses: 3, diff: 'easy', ai: false, tutorial: true, size: TUTORIAL.size });
  assert.equal(g.W, MAP_SIZES.small); assert.equal(g.H, MAP_SIZES.small);
  assert.equal(g.seen[PLAYER].length, g.W * g.H); assert.equal(g.walk.length, g.W * g.H);
  assert.ok(g.map.starts.slice(0, 3).every(([x, y]) => x > 0 && y > 0 && x < g.W && y < g.H), 'every seat on the board');
  assert.ok(g.villages.filter((v) => v.owner < 0).length >= 20, 'free villages to win on the small board');
  for (let i = 0; i < 100; i++) g.tick(0.1);
  const d = JSON.parse(JSON.stringify(g.serialize())); assert.equal(d.size, MAP_SIZES.small);
  const h = new Game({ seed: 5, houses: 3, ai: false });   // a game at the default size loads a save of another size (it used to refuse)
  assert.equal(h.W, MAP_W);
  h.restore(d); assert.equal(h.W, MAP_SIZES.small); assert.equal(h.serialize().size, MAP_SIZES.small);
  assert.deepEqual(h.tutorial, g.tutorial);
  assert.equal(h.units.length, g.units.length);
  h.reset({ seed: 5, houses: 3, ai: false }); assert.equal(h.W, MAP_W, 'a new match is on the Options size again');
  assert.equal(new Game({ seed: TUTORIAL.seed, houses: 3, ai: false, size: TUTORIAL.size }).map.villages.length, g.map.villages.length, 'the same seed and size make the same valley');
});

test('tutorial lesson: win a village (T57): passed by holding a village not started in nor founded; Show me finds one a small band can take', () => {
  const g = new Game({ seed: TUTORIAL.seed, houses: 3, diff: 'easy', ai: false, tutorial: true, size: TUTORIAL.size });
  const ids = LESSONS.map((l) => l.id);
  assert.ok(ids.indexOf('win') === ids.indexOf('village') + 1 && ids.indexOf('win') < ids.indexOf('council'), 'after the free-village look, before the Council');
  assert.equal(wonVillage(g), false, 'the home village does not count');
  const win = LESSONS.find((l) => l.id === 'win'), v = lessonTarget(g, win);
  assert.ok(v && v.owner < 0 && v.kind !== 'hillfort', 'Show me points at a free village that is not a hillfort');
  assert.ok(g.wasSeen(PLAYER, v.x, v.y), 'one already seen: Show me does not lift the fog');
  g.applyIntent({ team: PLAYER, type: 'tutor', step: ids.indexOf('win') });
  assert.equal(lessonAt(g, {}).step.id, 'win');
  const band = [0, 1, 2].map((i) => g.addUnit('footman', PLAYER, v.x + 3 + i * 0.8, v.y + 3).id);
  g.applyIntent({ team: PLAYER, type: 'attack', ids: band, targetId: v.id });
  for (let t = 0; t < 60 && v.owner !== PLAYER; t += 0.05) g.tick(0.05);
  assert.equal(v.owner, PLAYER, 'three footmen sack the village Show me picks within a minute');
  assert.ok(wonVillage(g)); assert.equal(lessonAt(g, {}).step.id, 'council', 'the lesson passes');
  // a village he founded himself is not a won one
  const k = new Game({ seed: TUTORIAL.seed, houses: 3, ai: false, tutorial: true, size: TUTORIAL.size });
  const f = k.villages.find((x) => x.owner < 0); f.owner = PLAYER; f.founded = true; assert.equal(wonVillage(k), false);
  f.founded = false; assert.equal(wonVillage(k), true);
});

test('tips on first sight (T58): each tip on its own rule, once, never in the tutorial\'s lessons, spaced out, remembered', () => {
  const g = new Game({ seed: 58, houses: 3, ai: false, size: MAP_SIZES.small });
  const mem = tipMemory(), seen = new Set();
  assert.equal(dueTip(g, seen, mem), null, 'nothing to say at the start of a match');
  for (const t of TIPS) for (const [, id] of t.text.matchAll(/\{key:(\w+)\}/g)) assert.ok(KEY_ACTIONS.some((a) => a.id === id), `tip ${t.id}: key ${id} exists`);
  assert.equal(new Set(TIP_IDS).size, TIPS.length); assert.ok(TIPS.length >= 10, 'ten tips or more');
  const p = g.players[PLAYER], rival = 1;
  // each rule, met one at a time, gives its own tip
  const check = (id, set, unset) => { set(); const t = dueTip(g, new Set(TIP_IDS.filter((x) => x !== id)), mem); assert.equal(t?.id, id, `the ${id} tip shows on its rule`); unset(); assert.equal(dueTip(g, new Set(TIP_IDS.filter((x) => x !== id)), mem), null, `no ${id} tip without its rule`); };
  check('demand', () => g.offers.push({ id: 999, from: rival, to: PLAYER, kind: 'tribute', amount: 40, t: g.time, expires: g.time + 60 }), () => { g.offers.length = 0; });
  check('war', () => { g.rel[PLAYER][rival] = g.rel[rival][PLAYER] = 'war'; }, () => { g.rel[PLAYER][rival] = g.rel[rival][PLAYER] = 'peace'; });
  const v = g.villages.find((x) => x.owner === PLAYER);
  check('waver', () => { v.loyalty = 20; v.lean = rival; }, () => { v.loyalty = 80; v.lean = PLAYER; });
  check('hungry', () => { v.stores.food = 0; }, () => { v.stores.food = 5000; });
  check('rout', () => { p.routs = 1; }, () => { p.routs = 0; });
  check('king', () => { p.heirAt = g.time + 20; }, () => { p.heirAt = null; });
  check('broke', () => { p.brokeT = 3; }, () => { p.brokeT = 0; });
  const seat = g.seatOf(PLAYER); check('seat', () => { seat.owner = -1; g._vOwn = null; }, () => { seat.owner = PLAYER; g._vOwn = null; });
  const t0 = g.time; check('popcap', () => { g.popCap = () => 0; g.time = 100; }, () => { delete g.popCap; g.time = t0; });
  const far = g.addBuilding('mine', PLAYER, 5, 5, 1); check('idlemine', () => { far._crew = null; }, () => { g.buildings.splice(g.buildings.indexOf(far), 1); g._bIdx = null; });
  // a village lost since the last look
  const m2 = tipMemory(); noteTips(g, m2); assert.equal(m2.lost, 0);
  const prev = v.owner; v.owner = -1; g._vOwn = null; noteTips(g, m2); assert.equal(m2.lost, 1, 'a held village that left is counted');
  assert.equal(dueTip(g, new Set(TIP_IDS.filter((x) => x !== 'lostvillage')), m2)?.id, 'lostvillage'); v.owner = prev; g._vOwn = null;
  // once seen, never again; spaced TIP_GAP apart; none in the tutorial's lessons, none once the match is over
  g.rel[PLAYER][rival] = g.rel[rival][PLAYER] = 'war';
  assert.equal(dueTip(g, new Set(['war']), tipMemory()), null, 'a tip seen does not come back');
  assert.equal(dueTip(g, seen, tipMemory(), g.time - 1), null, 'not within TIP_GAP of the last tip');
  assert.equal(dueTip(g, seen, tipMemory(), g.time - TIP_GAP)?.id, 'war');
  g.tutorial = { step: 3, done: false }; assert.equal(dueTip(g, seen, tipMemory()), null, 'no tips during the lessons');
  g.tutorial.done = true; assert.equal(dueTip(g, seen, tipMemory())?.id, 'war', 'tips come once the lessons are done');
  g.tutorial = null; g.outcome = { win: false }; assert.equal(dueTip(g, seen, tipMemory()), null); g.outcome = null;
  // kept in the browser; a blocked store is no error
  const box = new Map(), store = { getItem: (k) => box.get(k) ?? null, setItem: (k, s) => box.set(k, s) };
  assert.ok(saveSeen(store, new Set(['war', 'demand']))); assert.deepEqual([...loadSeen(store)].sort(), ['demand', 'war']);
  box.set(TIP_STORE, '["war","nonsense"]'); assert.deepEqual([...loadSeen(store)], ['war'], 'unknown ids are dropped');
  const bad = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('full'); } };
  assert.equal(loadSeen(bad).size, 0); assert.equal(saveSeen(bad, seen), false);
  // tips are UI only: the rules never read them (a match plays the same with or without)
  assert.ok(!readFileSync(new URL('../js/game.js', import.meta.url), 'utf8').includes('tips.js'));
});

test('signal your allies (T54): an ally at war with the foe at the mark sends what it can spare; refusals say why; rivals signal too', () => {
  const g = mk(), foe = 2, ally = 1, mark = g.seatOf(foe);
  g.known[PLAYER][ally] = g.known[ally][PLAYER] = g.known[ally][foe] = g.known[foe][ally] = g.known[PLAYER][foe] = g.known[foe][PLAYER] = 1;
  // no ally: refused with a reason, no mark
  assert.equal(g.applyIntent({ team: PLAYER, type: 'flare', x: mark.x, y: mark.y }), false);
  assert.match(g.diploNote, /no allies/i); assert.equal(g.players[PLAYER].flare, undefined);
  g.setRelation(PLAYER, ally, 'alliance'); g.setRelation(PLAYER, foe, 'war');
  const a = g.seatOf(ally), men = Array.from({ length: 9 }, (_, i) => g.addUnit('footman', ally, a.x + (i % 3) * 1.2, a.y + 5 + Math.floor(i / 3) * 1.2));
  const fog = g.fogOn; g.fogOn = false;   // the foe's seat in sight (the fog rule is checked below)
  // the ally is not at war with the foe: it says so, and nobody marches
  assert.equal(g.flare(PLAYER, mark.x, mark.y), true, 'the mark is made whatever the answers');
  assert.equal(g.players[PLAYER].flare.answers.length, 0);
  assert.match(g.letters[0].text, /not at war with/); assert.equal(g.letters[0].state, 'declined');
  assert.ok(men.every((u) => u.task.type === 'idle'));
  // too soon for another signal
  assert.equal(g.flare(PLAYER, mark.x, mark.y), false); assert.match(g.diploNote, /signal again in/);
  // at war with the foe: sends all but its home guard, attack-moving to the mark, and thinks better of us for asking
  g.setRelation(ally, foe, 'war'); g.time += SIGNAL.cool; const op0 = g.opinion[PLAYER][ally];
  assert.equal(g.flare(PLAYER, mark.x, mark.y), true);
  const f = g.players[PLAYER].flare, keep = Math.max(SIGNAL.keep, Math.ceil(9 * SIGNAL.keepShare));
  assert.equal(f.answers.length, 1); assert.equal(f.answers[0].team, ally); assert.equal(f.answers[0].foe, foe);
  assert.equal(f.answers[0].ids.length, 9 - keep, 'a home guard stays');
  for (const id of f.answers[0].ids) { const u = g.byId.get(id); assert.equal(u.task.type, 'amove'); assert.equal(u.team, ally); }
  assert.equal(g.letters[0].state, 'accepted'); assert.match(g.letters[0].text, new RegExp(`sends ${9 - keep} soldiers against ${HOUSES[foe].short}`));
  assert.ok(g.opinion[PLAYER][ally] >= op0, 'opinion of an ally that answered does not fall');
  // those already marching are not free: a second call finds too few to spare
  g.time += SIGNAL.cool; g.flare(PLAYER, mark.x, mark.y);
  assert.match(g.letters[0].text, /no soldiers to spare/);
  // nothing of the foe's at an empty spot; and under fog, what neither house can see does not count
  g.time += SIGNAL.cool; g.flare(PLAYER, 2, 2); assert.match(g.letters[0].text, /sees no foe/);
  g.fogOn = true; g.vis[PLAYER].fill(0); g.vis[ally].fill(0);
  assert.equal(g.flareFoe(PLAYER, mark.x, mark.y, [PLAYER, ally], ally), -1, 'the fog hides the foe from the answer');
  g.vis[PLAYER].fill(1); assert.equal(g.flareFoe(PLAYER, mark.x, mark.y, [PLAYER, ally], ally), foe);
  g.fogOn = fog;
  // bad spots and a fallen house are refused
  g.time += SIGNAL.cool; assert.equal(g.flare(PLAYER, -5, 3), false); assert.match(g.diploNote, /Mark a spot/);
  // saved and loaded with the house
  const h = new Game({ seed: 8, houses: 3, ai: false }).restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.deepEqual(h.players[PLAYER].flare, g.players[PLAYER].flare); assert.equal(h.players[PLAYER].flareT, g.players[PLAYER].flareT);
  // a rival's war host calls its allies the same way; the player, called, gets a letter
  const r = new Game({ seed: 8, houses: 3, ai: false }); r.known[1][PLAYER] = r.known[PLAYER][1] = 1;
  r.setRelation(1, PLAYER, 'alliance'); r.setRelation(1, 2, 'war'); r.fogOn = false;
  assert.equal(r.flare(1, r.seatOf(2).x, r.seatOf(2).y), true);
  assert.equal(r.letters[0].to, PLAYER); assert.match(r.letters[0].text, /calls you to the mark/);
  // the rule reads only the seeded state: no Math.random in it
  const src = readFileSync(new URL('../js/game.js', import.meta.url), 'utf8'), body = src.slice(src.indexOf('  flareFoe('), src.indexOf('// ---- science: learning'));
  assert.ok(body.length > 100 && !body.includes('Math.random'));
});

test('the king\'s war cry (T61): refused with reasons; steadies the soldiers round him, harder blows, no rout; rivals cry when a fight is close', () => {
  const g = mk(), k = g.kingOf(PLAYER), p = g.players[PLAYER];
  g.fogOn = false;
  // nobody near to hear him
  for (const u of g.units) if (u.team === PLAYER && u !== k && g.fighter(u) && Math.hypot(u.x - k.x, u.y - k.y) <= WARCRY.r) u.x += 40;
  assert.equal(g.applyIntent({ team: PLAYER, type: 'warcry' }), false); assert.match(g.diploNote, /No soldier of yours within/);
  // inside walls: refused
  const men = Array.from({ length: 4 }, (_, i) => g.addUnit('footman', PLAYER, k.x + 1 + i, k.y + 1));
  const far = g.addUnit('footman', PLAYER, k.x + WARCRY.r + 4, k.y);
  k.inside = g.seatOf(PLAYER).id; assert.equal(g.warCry(PLAYER), false); assert.match(g.diploNote, /on the field/); k.inside = null;
  // the cry: those in reach are steadied, the one beyond is not; the king too
  const d0 = g.shownDamage(men[0]);
  assert.equal(g.applyIntent({ team: PLAYER, type: 'warcry' }), true);
  assert.ok(men.every((u) => g.steadied(u)) && g.steadied(k) && !g.steadied(far));
  assert.ok(g.shownDamage(men[0]) > d0, 'they strike harder');
  assert.equal(p.cries, 1);
  // the voice is spent
  assert.equal(g.warCry(PLAYER), false); assert.match(g.diploNote, /voice is spent: \d+ s/);
  // a retreat from the fight while steadied is no rout
  g.addUnit('footman', 1, k.x + 2, k.y + 2); g.setRelation(PLAYER, 1, 'war');
  for (const u of men) u.engagedT = g.time;
  const v = g.villages.find((x) => x.owner === PLAYER); const loy = v?.loyalty;
  g.cmdRetreat(men); assert.equal(p.routs || 0, 0, 'steadied men leave in order');
  if (v) assert.equal(v.loyalty, loy);
  // saved and loaded
  const h = new Game({ seed: 8, houses: 3, ai: false }).restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.equal(h.players[PLAYER].cryT, p.cryT); assert.ok(h.steadied(h.byId.get(men[0].id)));
  // it wears off: the same retreat is then a rout
  g.time += WARCRY.secs + 0.1; assert.ok(!g.steadied(men[0]));
  for (const u of men) u.engagedT = g.time;
  g.cmdRetreat(men); assert.equal(p.routs, 1, 'without the cry, a band leaving a fight routs');
  // cooled down, he may cry again
  g.time = p.cryT + WARCRY.cool; for (const u of men) { u.x = k.x + 1; u.y = k.y + 1; }
  assert.equal(g.warCryWhy(PLAYER), null);
  // no king crowned: refused
  const k2 = g.kingOf(PLAYER); g.players[PLAYER].kingId = -1; g.players[PLAYER].leaderless = true;
  assert.match(g.warCryWhy(PLAYER), /not yet crowned/); g.players[PLAYER].kingId = k2.id; g.players[PLAYER].leaderless = false;
  // a rival's king cries by the same rule, only when a fight is close; a steadied band does not regroup
  const r = mk(), rk = r.kingOf(1); r.fogOn = false; r.setRelation(1, PLAYER, 'war');
  for (const u of r.units) if (u.team !== 1 && Math.hypot(u.x - rk.x, u.y - rk.y) <= WARCRY.r + 2) u.x += 60;
  const ours = Array.from({ length: WARCRY.aiOwn }, (_, i) => r.addUnit('footman', 1, rk.x + 1 + i, rk.y + 1));
  assert.equal(aiWarCry(r, 1), false, 'no foe near: no cry');
  const theirs = Array.from({ length: WARCRY.aiFoes }, (_, i) => r.addUnit('knight', PLAYER, rk.x + 1 + i, rk.y + 3));
  r._ug = null;
  assert.equal(aiWarCry(r, 1), true); assert.ok(ours.every((u) => r.steadied(u)));
  for (const u of ours) { u.x += 30; u.task = { type: 'attack' }; }
  for (const [i, u] of theirs.entries()) { u.x = ours[0].x + i; u.y = ours[0].y + 1; }
  r._ug = null; r.diff = { ...r.diff, regroup: 0.5 };
  const rp = r.players[1]; regroup(r, 1, rp, r.seatOf(1), ours, r.time);
  assert.ok(ours.every((u) => u.task.type === 'attack') && !(rp.routs > 0), 'a steadied band holds');
  r.time += WARCRY.secs + 0.1; r._ug = null; regroup(r, 1, rp, r.seatOf(1), ours, r.time);
  assert.ok(ours.some((u) => u.task.type === 'move'), 'once it wears off, a beaten band falls back as before');
  // the rule reads only the seeded state
  const src = readFileSync(new URL('../js/game.js', import.meta.url), 'utf8'), body = src.slice(src.indexOf('  steadied(u)'), src.indexOf('  kingOf(team)'));
  assert.ok(body.length > 100 && !body.includes('Math.random'));
});

test('the rout\'s numbers are read from RETREAT on the Retreat tooltip, the rout message, the tutorial and the README (T-118)', () => {
  assert.equal(countWord(3), 'three'); assert.equal(shareWord(0.2), 'a fifth'); assert.equal(shareWord(0.3), '30%');
  const w = routWords(); assert.equal(w.min, `${countWord(RETREAT.min)} or more`); assert.equal(w.share, shareWord(RETREAT.loyalty));
  const ui = readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8'), game = readFileSync(new URL('../js/game.js', import.meta.url), 'utf8');
  assert.ok(!/If three or more of them/.test(ui) && !/a fifth of its loyalty/.test(ui), 'the Retreat tooltip reads RETREAT');
  assert.ok(!/a fifth of their loyalty/.test(game), 'the rout message reads RETREAT');
  const lesson = LESSONS.find((l) => l.id === 'retreat'), hint = typeof lesson.hint === 'function' ? lesson.hint(mk()) : lesson.hint;
  assert.ok(hint.includes(w.min) && hint.includes(w.share));
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8').split('\n');
  const ret = readme.find((l) => l.startsWith('| Retreat |')), cry = readme.find((l) => l.startsWith('| War cry |'));
  assert.ok(ret.includes(`If ${w.min}`) && ret.includes(`${w.share} of its loyalty`) && ret.includes(`for ${w.mins}`), 'README retreat row matches RETREAT');
  for (const s of [`within ${WARCRY.r} tiles`, `for ${WARCRY.secs} s`, `${Math.round(WARCRY.dmg * 100)}% harder`, `every ${WARCRY.cool / 60} minutes`]) assert.ok(cry.includes(s), `README war cry row: ${s}`);
});

test('tips and README name the rules\' own numbers (T-116): defence reach, mine reach, the rout, cottages, the signal', () => {
  const t = Object.fromEntries(TIPS.map((x) => [x.id, x.text]));
  assert.ok(t.war.includes(`within ${DEFEND_R} tiles`)); assert.ok(t.idlemine.includes(`within ${MINE_JOBS.r} tiles`));
  assert.ok(t.rout.includes(`${Math.round(RETREAT.loyalty * 100)}%`) && t.rout.includes(`${Math.round(RETREAT.shame / 60)} minutes`));
  assert.ok(t.popcap.includes(`+${BUILDINGS.cottage.pop} each`) && !/beside a market/.test(t.popcap), 'a cottage needs a market, not to stand beside one');
  assert.deepEqual(BUILDINGS.cottage.requires, ['market']);
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8'), row = readme.split('\n').find((l) => l.startsWith('| Signal your allies |'));
  assert.ok(row, 'README controls has the signal row');
  for (const s of [`for ${SIGNAL.show} s`, `within ${SIGNAL.r} tiles`, `home guard of ${SIGNAL.keep} or ${Math.round(SIGNAL.keepShare * 100)}%`, `at most ${SIGNAL.max}`, `every ${SIGNAL.cool} s`, 'than the board is wide']) assert.ok(row.includes(s), s);
  assert.equal(SIGNAL.reach, 1);
});

// T-120: Trade partners took only markets within a fixed 160 tiles of the camel's home, so on the full board a three-house match
// had no partner in reach and the refusal blamed the treaty. The reach now grows with the board, and an out-of-reach partner is named as such.
test('routes: Trade partners reaches across the full board, and says so when every partner is too far', () => {
  const place = (g, team, kind) => { const h = g.seatOf(team); for (let r = 5; r < 20; r++) for (let a = 0; a < 90; a++) { const tx = Math.round(h.x + Math.cos(a / 14.3) * r - 1.5), ty = Math.round(h.y + Math.sin(a / 14.3) * r - 1.5); if (g.canPlace(team, kind, tx, ty).ok) return g.addBuilding(kind, team, tx, ty, true); } };
  const small = new Game({ seed: 9, houses: 3, ai: false, size: 160 }); assert.equal(small.routeReach(), ROUTE.reach, 'the small board keeps 160');
  const g = new Game({ seed: 9, houses: 3, ai: false, size: 320 }); assert.equal(g.routeReach(), 320 * ROUTE.reachBoard);
  const mk = place(g, 0, 'market'), T = 1, mb = place(g, T, 'market');
  const d = Math.hypot(mk.x - mb.x, mk.y - mb.y); assert.ok(d > ROUTE.reach && d < g.routeReach(), 'house 1 sits beyond the old reach: ' + d.toFixed(0));
  g.meet(0, T); g.proposeRelation(0, T, 'trade', true);
  const camel = g.addUnit('camel', 0, mk.x + 2.5, mk.y + 2.5);
  assert.equal(g.applyIntent({ type: 'routeauto', team: 0, ids: [camel.id], mode: 'partners' }), true, 'a partner across the board is in reach');
  assert.deepEqual(camel.route.stops, [mb.id]);
  // move the partner's market out of reach (house 2 is farther still): refused, and the reason is the distance, not the treaty
  const far = place(g, 2, 'market'); g.meet(0, 2); g.proposeRelation(0, 2, 'trade', true); mb.hp = 0;
  if (Math.hypot(far.x - mk.x, far.y - mk.y) >= g.routeReach()) {
    const c2 = g.addUnit('camel', 0, mk.x + 2.5, mk.y + 3.5);
    assert.equal(g.applyIntent({ type: 'routeauto', team: 0, ids: [c2.id], mode: 'partners' }), false);
    assert.match(g.diploNote, /too far for a camel/);
  }
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  assert.ok(readme.includes(`reach: ${ROUTE.reach} tiles, or ${ROUTE.reachBoard} of the board's side`), 'README gives the reach');
});

// T59: unit counters. Spears stop horse, horse rides down bowmen, arrows shoot down foot; cards say so; rivals answer what they have seen.
test('unit counters (T59): a light triangle in one table, on the cards, each counter wins at equal cost; rivals answer the foe they see', () => {
  assert.ok(counterOf('footman', 'knight') > 0 && counterOf('knight', 'bowman') > 0 && counterOf('bowman', 'footman') > 0, 'the triangle');
  assert.equal(counterOf('knight', 'footman'), 0); assert.equal(counterOf('footman', 'footman'), 0); assert.equal(counterOf('bowman', 'serf'), 0, 'serfs are not in it');
  assert.ok(counterOf('footman', 'king') > 0, 'the king rides: spears find him too');
  assert.equal(counterWords('footman'), `Strong against horse (+${Math.round(COUNTER.footman.horse * 100)}%) · weak against bowmen`);
  assert.match(counterWords('knight'), /^Strong against bowmen .*siege engines .* · weak against footmen$/); assert.equal(counterWords('serf'), '');
  // one blow: a footman hits a knight harder than a footman, by exactly the table's share
  const blow = (kind) => {
    const g = mk(); g.rel[0][1] = g.rel[1][0] = 'war'; const h = g.seatOf(0), x = h.x + 9, y = h.y + 9;
    const u = g.addUnit('footman', 0, x, y), t = g.addUnit(kind, 1, x + 0.9, y); t.hp = t.maxHp = 9999; t.stance = 'passive';
    g.cmdAttack([u], t); for (let i = 0; i < 60 && t.hp === 9999; i++) g.tick(0.05);
    return 9999 - t.hp;
  };
  const plain = blow('footman'), horse = blow('knight');
  assert.ok(plain > 0, 'a blow landed'); assert.ok(Math.abs(horse / plain - (1 + COUNTER.footman.horse)) < 0.02, `spear on horse x${(horse / plain).toFixed(2)}`);
  // equal cost on open ground: each counter wins its match-up (the same fight as tools/duel.js)
  const duel = (a, b) => {
    const g = new Game({ seed: 2, houses: 3, fog: false, ai: false, size: 160 }); g.rel[0][1] = g.rel[1][0] = 'war'; g.players.forEach((p) => { p.gold = 1e6; });
    const cost = (k) => Object.values(UNITS[k].cost).reduce((s, v) => s + v, 0), h = g.seatOf(0);
    let spot = null; for (let r = 14; r < 60 && !spot; r += 2) for (let an = 0; an < 24 && !spot; an++) { const x = Math.round(h.x + Math.cos(an / 3.82) * r), y = Math.round(h.y + Math.sin(an / 3.82) * r); let ok = true; for (let dy = -4; dy <= 4 && ok; dy++) for (let dx = -2; dx <= 16 && ok; dx++) if (!g.walk[(y + dy) * g.W + x + dx]) ok = false; if (ok) spot = [x, y]; }
    const [x, y] = spot, band = (k, team, x0) => Array.from({ length: Math.floor(800 / cost(k)) }, (_, i) => g.addUnit(k, team, x0 + (i % 3) * 1.1, y - 3 + Math.floor(i / 3) * 1.1));
    const A = band(a, 0, x), B = band(b, 1, x + 13); g.cmdAttackMove(A, x + 14, y); g.cmdAttackMove(B, x, y);
    for (let t = 0; t < 150 && A.some((u) => u.hp > 0) && B.some((u) => u.hp > 0); t += 0.1) g.tick(0.1);
    return A.filter((u) => u.hp > 0).length > 0 && !B.some((u) => u.hp > 0);
  };
  assert.ok(duel('footman', 'knight'), 'footmen beat knights at equal cost'); assert.ok(duel('knight', 'bowman'), 'knights beat bowmen'); assert.ok(duel('bowman', 'footman'), 'bowmen beat footmen');
  // the rivals: a house that has seen a host of footmen turns half its picks to bowmen; the memory fades
  const g = mk(), p = g.players[1]; g.rel[0][1] = g.rel[1][0] = 'war'; const s1 = g.seatOf(1);
  const foes = Array.from({ length: 6 }, (_, i) => g.addUnit('footman', 0, s1.x + 4 + (i % 3), s1.y + 4 + Math.floor(i / 3)));
  noteFoes(g, 1, p); assert.equal(p.foeSeen.foot, 6);
  const base = { footman: 0.6, bowman: 0.25, knight: 0.15 }, m = answerMix(g, 1, p, base);
  assert.ok(Math.abs(m.bowman - (0.25 * (1 - COUNTER_AI.share) + COUNTER_AI.share)) < 1e-9 && m.bowman > m.footman, 'leans to bowmen: ' + JSON.stringify(m));
  for (const u of foes) u.hp = 0; g.time += COUNTER_AI.fade * 2; noteFoes(g, 1, p);
  assert.ok(p.foeSeen.foot < COUNTER_AI.min, 'the memory fades'); assert.deepEqual(answerMix(g, 1, p, base), base, 'and the house goes back to its habit');
  const q = mk(); q.restore(JSON.parse(JSON.stringify(g.serialize()))); assert.deepEqual(q.players[1].foeSeen, p.foeSeen, 'saved');
  const row = readFileSync(new URL('../README.md', import.meta.url), 'utf8').split('\n').find((l) => l.startsWith('| **Unit counters** |'));
  assert.ok(row, 'README rules table has the counters');
  for (const v of [COUNTER.footman.horse, COUNTER.knight.bow, COUNTER.knight.siege, COUNTER.bowman.foot]) assert.ok(row.includes(`${Math.round(v * 100)}% harder`), 'README gives ' + v);
});

test('what your scouts saw of a rival\'s army (T64): per house, by class, only what was in sight, fading, saved, reset, with its counter', () => {
  const g = new Game({ seed: 64, houses: 3, ai: false, size: MAP_SIZES.small }), s1 = g.seatOf(1), s0 = g.seatOf(PLAYER);
  assert.equal(g.armySeen(PLAYER, 1), null, 'nothing seen at the start');
  const far = Array.from({ length: 5 }, (_, i) => g.addUnit('knight', 1, s1.x + 3 + i, s1.y + 3));
  g.updateVisibility(true);
  assert.ok(!far.some((u) => g.canSee(PLAYER, u.x, u.y)), 'fixture: his knights stand in fog');
  assert.equal(g.armySeen(PLAYER, 1), null, 'soldiers in the fog are not seen (fog rules hold)');
  // a band in sight beside our seat: 5 footmen, 2 bowmen, a ram; his king, a scout and a camel are not the army
  const near = (k, i) => g.addUnit(k, 1, s0.x + 4 + (i % 4), s0.y + 4 + Math.floor(i / 4));
  const band = [...Array.from({ length: 5 }, (_, i) => near('footman', i)), near('bowman', 5), near('bowman', 6), near('ram', 7), near('scout', 8), near('camel', 9)];
  const inside = near('footman', 10); inside.inside = s0.id;
  g.updateVisibility(true);
  let a = g.armySeen(PLAYER, 1);
  assert.deepEqual([a.foot, a.bow, a.horse, a.siege], [5, 2, 0, 1], 'by class: ' + JSON.stringify(a));
  assert.equal(a.top, 'foot', 'four or more of one kind names it'); assert.ok(a.ago < 1);
  assert.equal(g.armySeen(PLAYER, 2), null, 'per house: the other rival is unseen');
  assert.deepEqual(answerTo('foot'), ['Bowmen']); assert.deepEqual(answerTo('horse'), ['Footmen']);
  // the band leaves sight: still remembered, then fading over ARMY_SEEN.fade
  for (const u of band) { u.x = s1.x + 2; u.y = s1.y + 2; }
  g.time += 60; g.updateVisibility(true); a = g.armySeen(PLAYER, 1);
  assert.equal(a.foot, Math.round(5 * Math.exp(-60 / ARMY_SEEN.fade)), 'kept out of sight, fading'); assert.ok(a.ago >= 60, 'with how long ago');
  // saved and loaded as it was
  const q = new Game({ seed: 64, houses: 3, ai: false, size: MAP_SIZES.small }); q.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.deepEqual(q.armySeen(PLAYER, 1), a, 'saved');
  // forgotten in time, and a new match starts blank
  g.time += ARMY_SEEN.fade * 3; g.updateVisibility(true);
  assert.equal(g.armySeen(PLAYER, 1), null, 'forgotten'); assert.deepEqual(g.amem[PLAYER], {}, 'and dropped');
  q.reset({ seed: 5, houses: 3, ai: false, size: MAP_SIZES.small }); assert.deepEqual(q.amem[PLAYER], {}, 'reset clears it');
  // the tip on first sight: at war with a house whose army you have seen enough of
  const w = new Game({ seed: 64, houses: 3, ai: false, size: MAP_SIZES.small }), all = new Set(TIP_IDS.filter((x) => x !== 'counter'));
  Array.from({ length: 4 }, (_, i) => w.addUnit('knight', 1, s0.x + 4 + i, s0.y + 4)); w.updateVisibility(true);
  assert.equal(dueTip(w, all, tipMemory()), null, 'not at peace');
  w.rel[PLAYER][1] = w.rel[1][PLAYER] = 'war'; assert.equal(dueTip(w, all, tipMemory())?.id, 'counter', 'the counter tip at war');
  assert.match(TIPS.find((t) => t.id === 'counter').text, /footmen beat horse/);
  // T-122: the rivals answer siege engines too (knights ride down their crews); a save from before keeps working
  const r = mk(), rp = r.players[1], rs = r.seatOf(1); r.rel[0][1] = r.rel[1][0] = 'war';
  Array.from({ length: 4 }, (_, i) => r.addUnit('ram', 0, rs.x + 4 + i * 1.5, rs.y + 4));
  rp.foeSeen = { foot: 1, bow: 0, horse: 0 }; noteFoes(r, 1, rp);
  assert.equal(rp.foeSeen.siege, 4, 'rams seen'); assert.equal(rp.foeSeen.foot, 1, 'an old memory without siege still fades in');
  const mix = answerMix(r, 1, rp, { footman: 0.6, bowman: 0.25, knight: 0.15 }); assert.ok(mix.knight > mix.footman, 'leans to knights: ' + JSON.stringify(mix));
});

test('T62: rivals ally against a house far stronger than both, by the same judge the player faces, and the news says why', () => {
  const g = new Game({ seed: 62, houses: 4, ai: false, size: MAP_SIZES.small });
  for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) g.known[a][b] = 1;
  g.time = 600; for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) if (a !== b) { g.rel[a][b] = 'peace'; g.relSince[a][b] = 0; }
  assert.equal(dread(g, 1, 2), -1, 'no house far ahead, no dread');
  const base = allianceNeed(g, 1, 2);
  const s3 = g.seatOf(3); for (let i = 0; i < 30; i++) g.addUnit('knight', 3, s3.x + 2 + (i % 6), s3.y + 2 + Math.floor(i / 6));
  assert.ok(dip_strength(g, 3) >= COALITION.lead * Math.max(dip_strength(g, 1), dip_strength(g, 2)), 'house 3 is far ahead');
  assert.equal(dread(g, 1, 2), 3, 'the common dread is the strongest house');
  assert.equal(allianceNeed(g, 1, 2), base - COALITION.ease, 'an alliance needs less goodwill');
  // drift warms the two toward each other by COALITION.warm more than it would without the dread
  const h = new Game({ seed: 62, houses: 4, ai: false, size: MAP_SIZES.small }); h.known = g.known; h.time = 600; h.rel = JSON.parse(JSON.stringify(g.rel)); h.relSince = g.relSince;
  dip_drift(g); dip_drift(h);
  assert.ok(Math.abs((g.opinion[1][2] - h.opinion[1][2]) - COALITION.warm) < 0.2, `warmer by about ${COALITION.warm}: ${g.opinion[1][2]} vs ${h.opinion[1][2]}`);
  // the same judge the player faces: short of the usual need, yes for fear of house 3; and the player gets the same ease
  g.opinion[1][2] = allianceNeed(g, 1, 2); g.opinion[2][1] = allianceNeed(g, 2, 1);
  assert.ok(g.opinion[1][2] < base, 'below the old bar');
  assert.ok(dip_judge(g, 'alliance', 2, 1).ok && dip_judge(g, 'alliance', 1, 2).ok, 'both swear');
  g.opinion[1][PLAYER] = allianceNeed(g, 1, PLAYER) - 1; const no = dip_judge(g, 'alliance', PLAYER, 1);
  assert.ok(!no.ok && /less for fear of/.test(no.why), 'a refusal names the dread: ' + no.why);
  g.opinion[1][PLAYER] += 1; const yes = dip_judge(g, 'alliance', PLAYER, 1); assert.ok(yes.ok, 'the player gets the same ease: ' + yes.why);
  g.opinion[1][PLAYER] = 0;
  // a rival proposes of its own accord, and the news reaches the player with the reason
  dip_deliberate(g, 1);
  assert.equal(g.rel[1][2], 'alliance', 'sworn: ' + g.rel[1][2]);
  const l = g.letters.find((x) => /swear an alliance/.test(x.text));
  assert.ok(l && /for fear of/.test(l.text), 'the news says why: ' + l?.text);
  assert.match(pactWhy(g, 1, 2), /for fear of/, 'the Council reason');
  const news = g.events.filter((e) => /swear an alliance/.test(e.text));
  assert.equal(news.length, 1, 'one line of news, not two'); assert.ok(news[0].team === -1 && /for fear of/.test(news[0].text), 'quiet, with the reason: ' + news[0].text);
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  assert.ok(readme.includes(`${COALITION.lead} times either`) && readme.includes(`(${COALITION.ease} less`), 'README gives COALITION\'s numbers');
  g.rel[1][PLAYER] = g.rel[PLAYER][1] = g.rel[2][PLAYER] = g.rel[PLAYER][2] = 'war';
  assert.match(pactWhy(g, 1, 2), /^against you/, 'a shared war comes first');
  // no dread between allies of the strong house
  g.rel[1][3] = g.rel[3][1] = 'alliance'; assert.equal(dread(g, 1, 2), -1, 'allied to the strong house: no dread of it');
});

test('T66: coalition wars: three houses that dread a wronging house declare war on it together, make no peace of their own, and make peace with their leader', () => {
  const setup = () => {
    const g = new Game({ seed: 66, houses: 5, ai: false, size: MAP_SIZES.small });
    for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) g.known[a][b] = 1;
    g.time = COALITION.from + 100; for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) if (a !== b) { g.rel[a][b] = 'peace'; g.relSince[a][b] = 0; }
    return g;
  };
  // an AI runaway (house 4), far stronger than 1, 2 and 3
  const g = setup(), s4 = g.seatOf(4);
  for (let i = 0; i < 40; i++) g.addUnit('knight', 4, s4.x + 2 + (i % 8), s4.y + 2 + Math.floor(i / 8));
  updateCoalitions(g);
  assert.equal(g.coalitions.length, 0, 'dread alone is not enough: nobody was wronged');
  g.time += 1; wronged(g, 2, 4, 'took Glenmore');
  const P = g.players[PLAYER]; P.gold = 0;   // (too poor to be strong: the player dreads house 4 too, and is invited)
  updateCoalitions(g);
  const c = coalitionAgainst(g, 4);
  assert.ok(c, 'a coalition forms against the wronging house');
  assert.equal(c.leader, 2, 'the wronged house leads'); assert.equal(c.state, 'war');
  for (const m of [1, 2, 3]) { assert.equal(g.rel[m][4], 'war', `house ${m} at war with 4`); assert.equal(coalitionOf(g, m), c); }
  assert.ok(!c.members.includes(PLAYER), 'the player is never drafted');
  assert.match(coalitionWords(g, c), /\(leading\) .*against .*took Glenmore/, 'the Council words: ' + coalitionWords(g, c));
  assert.ok(g.letters.some((l) => /A coalition under .* declares war on/.test(l.text)), 'the news');
  assert.ok(g.offers.some((o) => o.kind === 'joinwar' && o.from === 2 && o.to === PLAYER && o.target === 4), 'the player is asked to march with them');
  // members make no peace of their own; the leader's peace is theirs
  assert.ok(boundTo(g, 1, 4) && !boundTo(g, 2, 4), 'members are bound, the leader is not');
  const j = dip_judge(g, 'peace', 4, 1, { coin: 5000 });
  assert.ok(!j.ok && /sworn to the coalition/.test(j.why), 'a member refuses a peace of its own: ' + j.why);
  dip_deliberate(g, 1); assert.equal(g.rel[1][4], 'war', 'and does not sue for one');
  g.time += 1000; g.setRelation(2, 4, 'peace'); updateCoalitions(g);
  for (const m of [1, 3]) assert.equal(g.rel[m][4], 'peace', `house ${m} makes peace with its leader`);
  assert.equal(coalitionAgainst(g, 4), null, 'the coalition ends');
  wronged(g, 1, 4, 'slew our king'); updateCoalitions(g);
  assert.equal(coalitionAgainst(g, 4), null, `none again for ${COALITION.again} s`);
  // saved, restored and reset
  const h = setup(); for (let i = 0; i < 40; i++) h.addUnit('knight', 4, s4.x + 2 + (i % 8), s4.y + 2 + Math.floor(i / 8)); wronged(h, 3, 4, 'declared war on us'); updateCoalitions(h);
  const r = new Game({ seed: 1, houses: 3, ai: false, size: MAP_SIZES.small }).restore(JSON.parse(JSON.stringify(h.serialize())));
  assert.deepEqual(r.coalitions, h.coalitions, 'coalitions saved'); assert.deepEqual(r.wrongs, h.wrongs, 'wrongs saved');
  r.reset({ seed: 2, houses: 3, size: MAP_SIZES.small }); assert.equal(r.coalitions.length, 0); assert.deepEqual(r.wrongs, {}, 'reset clears');
  // against the player: the leader's ultimatum first; paying it stands the coalition down, ignoring it brings war from all
  const u = setup(); u.players[PLAYER].gold = 500; const sp = u.seatOf(PLAYER);
  for (let i = 0; i < 40; i++) u.addUnit('knight', PLAYER, sp.x + 2 + (i % 8), sp.y + 2 + Math.floor(i / 8));
  wronged(u, 3, PLAYER, 'sacked Kilbride'); updateCoalitions(u);
  const cu = coalitionAgainst(u, PLAYER); assert.ok(cu && cu.state === 'ultimatum' && cu.leader === 3, 'an ultimatum, from the wronged house');
  assert.ok([1, 2, 3, 4].every((m) => u.rel[m][PLAYER] === 'peace'), 'no war yet');
  const lt = u.offers.find((o) => o.id === cu.letter); assert.ok(lt && lt.kind === 'tribute' && lt.amount === 200 && /stand together against you/.test(lt.text), 'the letter: ' + lt?.text);
  const v = (() => { const w = setup(); w.players[PLAYER].gold = 500; for (let i = 0; i < 40; i++) w.addUnit('knight', PLAYER, sp.x + 2 + (i % 8), sp.y + 2 + Math.floor(i / 8)); wronged(w, 3, PLAYER, 'sacked Kilbride'); updateCoalitions(w); return w; })();
  assert.ok(u.respondOffer(PLAYER, 3, true, cu.letter), 'paid'); u.time += 1; updateCoalitions(u);
  assert.equal(coalitionAgainst(u, PLAYER), null, 'paid: the coalition stands down'); assert.ok([1, 2, 3, 4].every((m) => u.rel[m][PLAYER] === 'peace'));
  v.time += STANCE.ultimatum + 1; updateCoalitions(v);
  const cv = coalitionAgainst(v, PLAYER); assert.ok(cv && cv.state === 'war', 'ignored: war');
  assert.ok(cv.members.length >= COALITION.min && cv.members.every((m) => v.rel[m][PLAYER] === 'war'), 'every member at war with you');
  // the AI's war host prefers the coalition's foe
  assert.ok(readFileSync(new URL('../js/ai.js', import.meta.url), 'utf8').includes('COALITION.focus'), 'the war host leans to the coalition\'s foe');
});

test('T68: the player calls a coalition: houses that fear a wronging house answer by the same judge, and the player leads them to war and to peace', () => {
  const setup = () => {
    const g = new Game({ seed: 68, houses: 5, ai: false, size: MAP_SIZES.small });
    for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) g.known[a][b] = 1;
    g.time = COALITION.from + 100; for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) if (a !== b) { g.rel[a][b] = 'peace'; g.relSince[a][b] = 0; }
    for (const m of [1, 2, 3, 4]) { g.players[m].ai = true; g.players[m].persona = { aggr: 0.5, greed: 0.5, honor: 0.5, wary: 0.5, temper: 'cunning' }; }
    g.players[PLAYER].gold = 0;
    const s4 = g.seatOf(4); for (let i = 0; i < 40; i++) g.addUnit('knight', 4, s4.x + 2 + (i % 8), s4.y + 2 + Math.floor(i / 8));
    return g;
  };
  const g = setup();
  assert.match(coalitionCall(g, PLAYER, 4).why, /no wrong/, 'a coalition needs a grievance');
  assert.equal(g.applyIntent({ type: 'coalition', other: 4, team: PLAYER }), false, 'refused without one');
  wronged(g, PLAYER, 4, 'took Kilbride');
  const cc = coalitionCall(g, PLAYER, 4); assert.ok(cc.ok, 'now it can be called: ' + cc.why); assert.deepEqual(cc.asked, [1, 2, 3]);
  // too few like the player: refused with every house's reason, and the call cools
  for (const m of [1, 2, 3]) g.opinion[m][PLAYER] = 0;
  assert.equal(g.applyIntent({ type: 'coalition', other: 4, team: PLAYER }), false);
  assert.match(g.diploNote, /Too few answer your call/); assert.match(g.diploNote, /not close enough/);
  assert.ok(g.letters.filter((l) => /will not join your coalition/.test(l.text)).length === 3, 'each refusal is in the Correspondence');
  assert.match(coalitionCall(g, PLAYER, 4).why, /heard your last call/, 'a call cools');
  // warmer houses answer; one that does not fear house 4 stays out
  g.time += 121; for (const m of [1, 2, 3]) g.opinion[m][PLAYER] = 20;
  const s3 = g.seatOf(3); for (let i = 0; i < 40; i++) g.addUnit('knight', 3, s3.x + 2 + (i % 8), s3.y + 2 + Math.floor(i / 8));
  assert.equal(g.applyIntent({ type: 'coalition', other: 4, team: PLAYER }), true, g.diploNote);
  const c = coalitionAgainst(g, 4);
  assert.ok(c && c.leader === PLAYER && c.state === 'war', 'the player leads');
  assert.deepEqual(c.members, [PLAYER, 1, 2], 'house 3 does not fear house 4 and stays out');
  for (const m of [PLAYER, 1, 2]) assert.equal(g.rel[m][4], 'war', `house ${m} at war with 4`);
  assert.equal(g.rel[3][4], 'peace');
  assert.ok(g.letters.some((l) => l.from === 3 && /does not fear/.test(l.text)), 'house 3 says why');
  assert.match(coalitionWords(g, c), /^you \(leading\)/, coalitionWords(g, c));
  assert.ok(boundTo(g, 1, 4) && !boundTo(g, PLAYER, 4), 'members are bound, the player is not');
  assert.ok(!dip_judge(g, 'peace', 4, 2, { coin: 5000 }).ok, 'a member makes no peace of its own');
  assert.match(coalitionCall(g, PLAYER, 4).why, /already sworn/, 'one coalition at a time');
  // no coalition from AI houses against the player's foe while his stands, and the player's peace is everyone's
  updateCoalitions(g); assert.equal(g.coalitions.length, 1);
  g.time += 1000; g.setRelation(PLAYER, 4, 'peace'); updateCoalitions(g);
  for (const m of [1, 2]) assert.equal(g.rel[m][4], 'peace', `house ${m} makes peace with its leader`);
  assert.equal(coalitionAgainst(g, 4), null);
  // a strong player fears nobody: no call
  const h = setup(); wronged(h, PLAYER, 4, 'took Kilbride'); const sp = h.seatOf(PLAYER);
  for (let i = 0; i < 40; i++) h.addUnit('knight', PLAYER, sp.x + 2 + (i % 8), sp.y + 2 + Math.floor(i / 8));
  assert.match(coalitionCall(h, PLAYER, 4).why, /not mighty enough/);
  // the Council button and the README
  const ui = readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8'), readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  assert.ok(ui.includes("data-act=\"callcoal\"") && ui.includes("this.ask('coalition'"), 'a Call a coalition button');
  assert.ok(/Call a coalition/.test(readme), 'README tells it');
});

test('T-132: answering a coalition leader\'s call makes the player a sworn member: shown on the Council, no peace of his own, the leader\'s peace is his', () => {
  const g = new Game({ seed: 66, houses: 5, ai: false, size: MAP_SIZES.small });
  for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) g.known[a][b] = 1;
  g.time = COALITION.from + 100; for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) if (a !== b) { g.rel[a][b] = 'peace'; g.relSince[a][b] = 0; }
  const s4 = g.seatOf(4); for (let i = 0; i < 40; i++) g.addUnit('knight', 4, s4.x + 2 + (i % 8), s4.y + 2 + Math.floor(i / 8));
  g.players[PLAYER].gold = 0; wronged(g, 2, 4, 'took Glenmore'); updateCoalitions(g);
  const c = coalitionAgainst(g, 4), o = g.offers.find((x) => x.kind === 'joinwar' && x.from === 2 && x.to === PLAYER);
  assert.ok(c && o, 'the call came');
  assert.ok(g.respondOffer(PLAYER, 2, true, o.id)); assert.equal(g.rel[PLAYER][4], 'war');
  assert.ok(c.members.includes(PLAYER), 'the player is a member now'); assert.match(coalitionWords(g, c), /, you|you,|and you/, coalitionWords(g, c));
  assert.ok(boundTo(g, PLAYER, 4), 'and bound');
  g.time += 1000;
  assert.equal(g.proposeRelation(PLAYER, 4, 'peace', true), false); assert.match(g.diploNote, /sworn to the coalition/, 'no separate peace: ' + g.diploNote);
  g.offers.push({ id: 999, from: 4, to: PLAYER, kind: 'treaty', state: 'peace', t: g.time, expires: g.time + 60 });
  assert.equal(g.respondOffer(PLAYER, 4, true, 999), false); assert.ok(g.offers.some((x) => x.id === 999), 'the foe\'s offer waits'); assert.equal(g.rel[PLAYER][4], 'war');
  g.setRelation(2, 4, 'peace'); updateCoalitions(g);
  assert.equal(g.rel[PLAYER][4], 'peace', 'the leader\'s peace is the player\'s'); assert.equal(coalitionAgainst(g, 4), null);
});

test('T70: a coalition leader\'s signal is answered by its members on the coalition\'s foe; elsewhere they say why; rival leaders signal theirs', () => {
  const setup = () => {
    const g = new Game({ seed: 70, houses: 5, ai: false, size: MAP_SIZES.small });
    for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) g.known[a][b] = 1;
    g.time = COALITION.from + 100; for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) if (a !== b) { g.rel[a][b] = 'peace'; g.relSince[a][b] = 0; }
    for (const m of [1, 2, 3, 4]) { g.players[m].ai = true; g.players[m].persona = { aggr: 0.5, greed: 0.5, honor: 0.5, wary: 0.5, temper: 'cunning' }; }
    g.fogOn = false; return g;
  };
  const g = setup(), D = 4;
  // without a coalition or an ally there is nobody to signal
  assert.equal(g.flare(PLAYER, 5, 5), false); assert.match(g.diploNote, /lead no coalition/);
  const c = { id: 1, against: D, leader: PLAYER, members: [PLAYER, 1, 2], since: g.time, state: 'war', what: 'took Kilbride', at: g.time, letter: null };
  g.coalitions.push(c); for (const m of [PLAYER, 1, 2]) g.setRelation(m, D, 'war');
  g.setRelation(1, 3, 'war'); g.setRelation(PLAYER, 3, 'war');   // a war of house 1's own, outside the coalition
  assert.deepEqual(g.flareTo(PLAYER), [1, 2], 'the members are called; house 3 is not');
  const men = {};
  for (const m of [1, 2]) { const s = g.seatOf(m); men[m] = Array.from({ length: 9 }, (_, i) => g.addUnit('footman', m, s.x + (i % 3) * 1.2, s.y + 5 + Math.floor(i / 3) * 1.2)); }
  const mark = g.seatOf(D), keep = Math.max(SIGNAL.keep, Math.ceil(9 * SIGNAL.keepShare));
  assert.equal(g.flare(PLAYER, mark.x, mark.y), true, g.diploNote);
  const f = g.players[PLAYER].flare;
  assert.deepEqual(f.to, [1, 2]); assert.equal(f.answers.length, 2, 'both members march');
  for (const a of f.answers) { assert.equal(a.foe, D); assert.equal(a.ids.length, 9 - keep, 'each keeps a home guard'); }
  // a mark on house 3 (house 1's own war, not the coalition's): members are sworn against house 4 only
  g.time += SIGNAL.cool; const m3 = g.seatOf(3);
  for (const u of [...men[1], ...men[2]]) u.task = { type: 'idle' };
  assert.equal(g.flare(PLAYER, m3.x, m3.y), true);
  assert.equal(g.players[PLAYER].flare.answers.length, 0);
  assert.ok(g.letters.filter((l) => l.kind === 'flare' && l.state === 'declined' && /sworn to your coalition against/.test(l.text)).length === 2, 'each member says why');
  // a member's own signal does not reach the leader by coalition (only allies) and a member who is the player is not judged
  assert.deepEqual(g.flareTo(1), []);
  // a rival leading a coalition calls its members to its war host's goal; a player member is told by letter
  const r = setup(); const rc = { id: 1, against: D, leader: 1, members: [1, PLAYER, 2], since: r.time, state: 'war', what: 'slew our king', at: r.time, letter: null };
  r.coalitions.push(rc); for (const m of [1, PLAYER, 2]) r.setRelation(m, D, 'war');
  const s2 = r.seatOf(2); for (let i = 0; i < 9; i++) r.addUnit('footman', 2, s2.x + (i % 3) * 1.2, s2.y + 5 + Math.floor(i / 3) * 1.2);
  assert.equal(r.flare(1, r.seatOf(D).x, r.seatOf(D).y), true);
  assert.ok(r.letters.some((l) => l.to === PLAYER && /calls you to the mark|Join us at the mark/.test(l.text)), 'the player member is called (T99: a foe of both, so a call to join the attack)');
  assert.equal(r.players[1].flare.answers.length, 1); assert.equal(r.players[1].flare.answers[0].team, 2);
  // the rival AI signals with flareTo, so a coalition with no allies still hears it
  assert.ok(readFileSync(new URL('../js/ai.js', import.meta.url), 'utf8').includes('game.flareTo(team).length) game.flare('));
  // an ultimatum is not a war: no signal reaches its members yet
  rc.state = 'ultimatum'; assert.deepEqual(r.flareTo(1), []);
});

test('T-134: the village card says what keeps it content (a feast or fine ware) and the tribute it adds, and pulling down gives back what its button says', () => {
  const ui = readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8'), gsrc = readFileSync(new URL('../js/game.js', import.meta.url), 'utf8');
  assert.ok(!ui.includes('Content (fine ware): +30% tribute'), 'the Mood line no longer says fine ware after a feast, nor hard-codes the share');
  assert.ok(ui.includes("v.joyBy === 'feast'") && ui.includes('WARE_JOY.tribute'));
  for (const t of ["'80% back'", "'30% back'", 'a third of its cost', 'Four fifths of the cost']) assert.ok(!ui.includes(t), `no hand-written ${t}`);
  assert.ok(gsrc.includes('glad = v.joyT > 0 ? WARE_JOY.tribute : 1') && gsrc.includes('DEMOLISH.built : DEMOLISH.site'));
  // a ware sets the cause too, and a ware does not cut short a longer feast
  const g = mk(), p = g.players[PLAYER], seat = g.seatOf(PLAYER);
  const keep = g.addBuilding('keep', PLAYER, Math.round(seat.x + 7), Math.round(seat.y - 2), true); g.recomputeWalk();
  const v = g.feastHeld(PLAYER, keep)[0]; v.joyT = 0; v.joyBy = undefined;
  p.food = 5000; assert.ok(g.feast(PLAYER, keep.id), g.diploNote); assert.equal(v.joyBy, 'feast');
  v.joyBy = 'ware'; v.joyT = FEAST.secs + 5; p.feastT = -1e9; assert.ok(g.feast(PLAYER, keep.id));
  assert.equal(v.joyT, FEAST.secs + 5, 'a feast never shortens a longer joy'); assert.equal(v.joyBy, 'ware', 'and does not take its name');
  // pulling down: a site gives back DEMOLISH.site of its price, a finished building DEMOLISH.built
  const cost = BUILDINGS.barracks.cost;
  for (const [built, share] of [[false, DEMOLISH.site], [true, DEMOLISH.built]]) {
    const b = g.addBuilding('barracks', PLAYER, Math.round(seat.x - 9), Math.round(seat.y + 6 + (built ? 6 : 0)), built);
    const before = { ...p }; assert.ok(g.demolish(PLAYER, b.id));
    for (const k in cost) if (cost[k]) assert.equal(p[k] - (before[k] || 0), Math.floor(cost[k] * share), `${k} back for a ${built ? 'finished building' : 'site'}`);
  }
});

test('the panels read their reaches and times from config (T-128): a mining camp, the Armoury swap, the spy report', () => {
  const ui = readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8');
  assert.ok(ui.includes('within ${MINE_JOBS.r} tiles at camp rates') && ui.includes('within ${REFIT.r} tiles of an Armoury') && ui.includes('It fades ${SPY_INTEL.fresh} s after'), 'read from config');
  assert.ok(!/within (16|7) tiles|fades 45 s/.test(ui), 'no hand-written copy left');
  // and inside template strings, so they are filled in
  for (const k of ['MINE_JOBS.r} tiles at camp', 'REFIT.r} tiles of an Armoury', 'SPY_INTEL.fresh} s after']) { const line = ui.split('\n').find((l) => l.includes(k)); const pre = line.slice(0, line.indexOf(k)); assert.ok(pre.lastIndexOf('`') > pre.lastIndexOf("'"), 'a template string: ' + k); }
});

test('battle reports (T63): blows group into one fight by place, file when quiet, count men, dead and worth, saved, reset, never on a scratch', () => {
  const g = mk({ size: MAP_SIZES.small }); g.rel[0][1] = g.rel[1][0] = 'war';
  const h = g.seatOf(PLAYER), x = h.x + 20, y = h.y + 6;
  const us = [0, 1, 2].map((i) => g.addUnit('footman', PLAYER, x + i, y)), them = [0, 1].map((i) => g.addUnit('bowman', 1, x + i, y + 1));
  // a scratch is no battle: two blows then quiet
  g.damage(them[0], 1, PLAYER, us[0]); g.damage(us[0], 1, 1, them[0]);
  assert.equal(g.battles.length, 1, 'one fight under way'); assert.equal(g.battleAt(x, y), g.battles[0]);
  g.time += BATTLE.quiet + 1; g.updateBattles(1);
  assert.equal(g.battles.length, 0, 'over'); assert.equal(g.battleLog.length, 0, 'a scratch is not filed');
  // a real fight: blows near each other are one battle; a blow far away is another
  for (let i = 0; i < BATTLE.minBlows; i++) g.damage(us[i % 3], 2, 1, them[i % 2]);
  const far = g.addUnit('footman', PLAYER, x + BATTLE.r + 30, y), farFoe = g.addUnit('footman', 1, x + BATTLE.r + 31, y);
  g.damage(far, 1, 1, farFoe);
  assert.equal(g.battles.length, 2, 'a blow beyond BATTLE.r starts another fight');
  g.damage(them[1], 999, PLAYER, us[1]);   // a bowman dies
  const f = g.battleWith(us[1]); assert.ok(f && f.sides[1].dead.bow === 1, 'the dead are counted by class');
  assert.equal(f.sides[1].worth, Object.values(UNITS.bowman.cost).reduce((a, n) => a + n, 0), 'and their worth');
  assert.equal(BATTLE_CLASS('king'), 'king'); assert.equal(BATTLE_CLASS('serf'), 'folk'); assert.equal(BATTLE_CLASS('camel'), 'folk'); assert.equal(BATTLE_CLASS('knight'), 'horse');
  // saved and restored mid-fight
  const q = new Game({ seed: 1, houses: 3, ai: false }).restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.deepEqual(q.battles, g.battles, 'fights under way are saved'); assert.equal(q.nextBattle, g.nextBattle);
  g.time += BATTLE.quiet + 1; g.updateBattles(1);
  const r = g.battleLog.find((b) => b.id === f.id); assert.ok(r, 'filed');
  const mine = r.sides.find((s) => s.team === PLAYER), theirs = r.sides.find((s) => s.team === 1);
  assert.equal(mine.n, 3, 'three of ours fought'); assert.deepEqual(mine.men, { foot: 3 }); assert.equal(theirs.n, 2); assert.equal(mine.hurt, 3, 'all three wounded');
  assert.equal(g.battleLog.length, 1, 'the far scratch was not filed');
  assert.equal(newBattle(g, 0), r, 'the newest for the player'); assert.equal(newBattle(g, r.id), null, 'and no more once seen');
  const w = battleWords(g, r);
  assert.match(w.title, /^Battle (at|near|in)/); assert.match(w.lines[0].text, /^You \(3: 3 foot\) against .+ \(2: 2 bowmen\)\.$/);
  assert.ok(w.lines.some((l) => /losses: 1 dead \(1 bowman\)/.test(l.text)), 'their dead: ' + JSON.stringify(w.lines));
  assert.equal(w.verdict.cls, 'good', 'they lost a bowman, we lost nobody');
  assert.match(battleRow(g, r), /you lost 0, they lost 1/);
  assert.equal(menWords({ foot: 2, bow: 1, king: 1 }), '1 king, 2 foot and 1 bowman');
  // the battle log is panels only: the rules never read it
  const src = readFileSync(new URL('../js/ai.js', import.meta.url), 'utf8') + readFileSync(new URL('../js/diplomacy.js', import.meta.url), 'utf8');
  assert.ok(!/battleLog|battles\b/.test(src), 'no rule reads the reports');
  // reset forgets
  g.reset({ seed: 5, houses: 3, ai: false, size: MAP_SIZES.small }); assert.deepEqual(g.battleLog, []); assert.deepEqual(g.battles, []); assert.equal(g.nextBattle, 1);
});

test('battle reports (T63): the king\'s war cry, a fallen king, deeds, a rout and a village taken are told', () => {
  const g = mk({ size: MAP_SIZES.small }); g.rel[0][1] = g.rel[1][0] = 'war';
  const k = g.kingOf(PLAYER), x = k.x, y = k.y;
  const men = [0, 1, 2, 3].map((i) => g.addUnit('footman', PLAYER, x + 1 + (i % 2), y + Math.floor(i / 2)));
  const foes = [0, 1, 2].map((i) => g.addUnit('footman', 1, x + 3, y + i));
  for (const u of men) u.cryT = g.time + 10; k.cryT = g.time + 10;   // steadied by the cry
  for (let i = 0; i < BATTLE.minBlows; i++) g.damage(foes[i % 3], 1, PLAYER, men[i % 4]);
  g.damage(foes[0], 1, PLAYER, k);
  const f = g.battleWith(k); assert.ok(f, 'the king joined'); assert.ok(f.cries.includes(PLAYER), 'his cry is noted');
  g.earnDeed(men[0], 'slayer'); assert.equal(f.deeds.length, 1, 'a deed in the fight'); g.earnDeed(men[1], 'blooded'); assert.equal(f.deeds.length, 1, 'not the first-blood deed');
  for (const u of men) u.engagedT = g.time;
  g.rout(PLAYER); assert.deepEqual(f.routs, [PLAYER], 'the rout');
  const fk = g.kingOf(1); fk.x = x + 3; fk.y = y + 3; g.damage(fk, 1e6, PLAYER, men[2]);
  assert.equal(f.kings.length, 1, 'their king fell here');
  const v = g.villages.find((x) => x.owner !== PLAYER); f.x = v.x; f.y = v.y; g.submit(v, PLAYER, 'sack');
  assert.deepEqual(f.villages.map((o) => o.name), [v.name], 'the village taken in the fight');
  g.time += BATTLE.quiet + 1; g.updateBattles(1);
  const r = battlesOf(g)[0], w = battleWords(g, r), text = w.lines.map((l) => l.text).join(' | ');
  assert.match(text, /fought in it and cried his men on/); assert.match(text, /Deeds: .+Slayer|Deeds: .+, /); assert.match(text, /Your army fled the field: every village of yours lost 20%/);
  assert.match(text, /'s .+ fell/, 'the fallen king: ' + text); assert.ok(text.includes(`You took ${v.name}.`), 'the village: ' + text);
});

test('battle reports (T-136): an ally fighting beside you is on your side, not the foe\'s; its dead do not make a good trade', () => {
  const g = mk({ size: MAP_SIZES.small }); g.meet(0, 1); g.meet(0, 2); g.setRelation(PLAYER, 2, 'alliance'); g.setRelation(PLAYER, 1, 'war'); g.setRelation(2, 1, 'war');
  const h = g.seatOf(PLAYER), x = h.x + 20, y = h.y + 6;
  const me = g.addUnit('footman', PLAYER, x, y), al = [0, 1, 2].map((i) => g.addUnit('footman', 2, x + i, y + 1)), fo = g.addUnit('knight', 1, x + 1, y + 2);
  for (let i = 0; i < BATTLE.minBlows; i++) g.damage(fo, 1, PLAYER, me);
  for (const a of al) g.damage(a, 999, 1, fo);   // the foe's knight cuts down three of our ally's men
  g.time += BATTLE.quiet + 1; g.updateBattles(1);
  const r = battlesOf(g)[0]; assert.deepEqual(r.wars, ['0>1', '1>2'], 'who was at war, kept with the report');
  const S = battleSides(g, r); assert.deepEqual(S.friends.map((s) => s.team), [2]); assert.deepEqual(S.foes.map((s) => s.team), [1]);
  const w = battleWords(g, r), text = w.lines.map((l) => l.text).join(' | ');
  assert.match(w.lines[0].text, /^You \(1: 1 foot\) with .+ \(3: 3 foot\) against .+ \(1: 1 horseman\)\.$/, text);
  assert.match(text, /'s losses, at your side: 3 dead/);
  assert.equal(w.verdict.cls, 'bad', 'our side lost three men, they lost none: ' + w.verdict.text); assert.match(w.verdict.text, /your side lost/);
  assert.match(battleRow(g, r), /with .+ against .+; you lost 0, they lost 0/);
  // a later peace does not turn the report around; an old report without the field reads the standing now
  g.setRelation(PLAYER, 1, 'peace'); assert.deepEqual(battleSides(g, r).foes.map((s) => s.team), [1]);
  delete r.wars; assert.deepEqual(battleSides(g, r).foes.map((s) => s.team), [1, 2], 'nobody at war now: everyone else stands against you');
});

test('war overview (T71): a war is booked from its declaration; battles, villages and kings counted for each side; ended by peace; saved, reset, read by the rules only through warLoss (T72)', () => {
  const g = mk({ size: MAP_SIZES.small }); g.meet(0, 1); g.meet(0, 2);
  assert.equal(g.warOf(0, 1), null, 'no war, no record');
  g.time = 60; g.setRelation(PLAYER, 1, 'war');
  const w = g.warOf(1, PLAYER); assert.ok(w && w.t0 === 60 && w.by === PLAYER, 'opened on the declaration, either order');
  assert.deepEqual(warSides(g), [{ ours: [PLAYER], theirs: [1], coalition: null }]);
  // a battle: we kill two bowmen, they kill one footman
  const h = g.seatOf(PLAYER), x = h.x + 20, y = h.y + 6;
  const us = [0, 1, 2].map((i) => g.addUnit('footman', PLAYER, x + i, y)), them = [0, 1, 2].map((i) => g.addUnit('bowman', 1, x + i, y + 1));
  for (let i = 0; i < BATTLE.minBlows; i++) g.damage(us[i % 3], 1, 1, them[i % 3]);
  g.damage(them[0], 999, PLAYER, us[0]); g.damage(them[1], 999, PLAYER, us[1]); g.damage(us[2], 999, 1, them[2]);
  g.time += BATTLE.quiet + 1; g.updateBattles(1);
  assert.equal(w.bat.length, 1, 'the battle is booked'); assert.deepEqual(w.bat[0].d, { 0: 1, 1: 2 });
  // a village taken from them, their king slain by us
  const v = g.villages.find((o) => o.owner === -1); v.owner = 1; g.submit(v, PLAYER, 'sack');
  const fk = g.kingOf(1); g.damage(fk, 1e6, PLAYER, us[0]);
  assert.equal(w.vil[PLAYER], 1, 'the village'); assert.equal(w.kings[1], 1, 'their king');
  const T = warTally(g, [PLAYER], [1]);
  assert.equal(T.battles, 1); assert.equal(T.won, 1, 'they lost twice the worth: won'); assert.deepEqual(T.dead, [1, 2]);
  assert.deepEqual(T.vil, [1, 0]); assert.deepEqual(T.kings, [0, 1]); assert.equal(T.spots.length, 1);
  const W = warWords(g, warSides(g)[0]), text = W.lines.join(' | ');
  assert.match(W.title, /^War with House /); assert.match(W.since, /^since 1:00/); assert.equal(W.verdict.cls, 'good');
  assert.match(text, /1 battle: 1 won, 0 lost, 0 even/); assert.match(text, /Villages: we took 1, they took 0/); assert.match(text, /Kings slain: 1 of theirs, 0 of ours/);
  // an ally at war with the same foe is on our side, and a battle it shared with us is counted once
  g.setRelation(PLAYER, 2, 'alliance'); g.setRelation(2, 1, 'war');
  assert.deepEqual(warSides(g)[0].ours, [PLAYER, 2]);
  const a2 = g.addUnit('footman', 2, x, y + 2), f2 = g.addUnit('footman', 1, x + 1, y + 3), u2 = g.addUnit('footman', PLAYER, x + 2, y + 2);
  for (let i = 0; i < BATTLE.minBlows; i++) { g.damage(f2, 1, 2, a2); g.damage(f2, 1, PLAYER, u2); }
  g.damage(f2, 999, 2, a2);
  g.time += BATTLE.quiet + 1; g.updateBattles(1);
  const T2 = warTally(g, [PLAYER, 2], [1]), b01 = g.warOf(PLAYER, 1).bat;
  assert.equal(g.warOf(2, 1).bat.length, 1, 'the ally booked the shared battle'); assert.ok(b01.some((e) => e.id === g.warOf(2, 1).bat[0].id), 'and so did we');
  assert.equal(T2.battles, b01.length, 'the shared battle once'); assert.equal(T2.dead[1], b01.reduce((a, e) => a + e.d[1], 0), 'their dead once');
  // saved and restored; an older save gets a record for each war under way
  const d = JSON.parse(JSON.stringify(g.serialize())), q = new Game({ seed: 1, houses: 3, ai: false }).restore(d);
  assert.deepEqual(q.warBook, g.warBook); assert.deepEqual(q.warsPast, g.warsPast);
  delete d.warBook; delete d.warsPast; const o = new Game({ seed: 1, houses: 3, ai: false }).restore(d);
  assert.ok(o.warOf(0, 1) && o.warOf(1, 2), 'an older save: its wars under way are booked from when they began');
  // peace ends it, among the wars past
  g.parley = null; g.setRelation(PLAYER, 1, 'peace');
  assert.equal(g.warOf(PLAYER, 1), null); assert.equal(g.warsPast.length, 1); assert.equal(g.warsPast[0].how, 'peace');
  assert.match(pastWars(g)[0].text, /ended in peace; 2 won, 0 lost/);
  assert.equal(warSides(g).length, 0);
  // a house whose line ends closes its wars
  g.setRelation(PLAYER, 1, 'war'); g.players[1].lineEndedBy = PLAYER; g.eliminate(1);
  assert.equal(g.warsPast.findLast((o) => o.a === PLAYER).how, 'ended'); assert.equal(g.warsPast.at(-1).how, 'fell', 'its war with our ally closes too'); assert.match(pastWars(g)[0].text, /you ended their line/);
  assert.ok(g.warsPast.length <= WAR_BOOK.keep);
  assert.equal(warVerdict({ worth: [0, 0], razed: [0, 0], vil: [0, 0], kings: [0, 0] }).text, 'No blood yet');
  // the war book is panels only
  const src = readFileSync(new URL('../js/ai.js', import.meta.url), 'utf8') + readFileSync(new URL('../js/diplomacy.js', import.meta.url), 'utf8');
  assert.ok(!/warBook|warsPast|warOf\(/.test(src), 'no rule reads the war book');
  g.reset({ seed: 5, houses: 3, ai: false, size: MAP_SIZES.small }); assert.deepEqual(g.warBook, {}); assert.deepEqual(g.warsPast, []);
});

test('the objectives guide reads its reaches from config (T-127): the mine\'s villages and the market\'s district', () => {
  const hint = (id) => OBJECTIVES.find((o) => o.id === id).hint;
  assert.ok(hint('mine').includes(`within ${MINE_JOBS.r} tiles`), hint('mine'));
  assert.ok(hint('community').includes(`within ${DISTRICT.r} tiles`), hint('community'));
  assert.ok(!/\b\d+ tiles\b/.test(readFileSync(new URL('../js/objectives.js', import.meta.url), 'utf8')), 'no tile count written out by hand');
});

// T65: heirs as characters
import { HEIR, HEIR_TRAITS } from '../js/config.js';
import { chooseHeir, heirWanted } from '../js/ai.js';
test('heirs as characters (T65): named heirs with an age and a trait, the same for a seed, kept to the line\'s count', () => {
  const g = mk(), h = mk(); run(g, 0.2); run(h, 0.2);
  for (const p of g.players) {
    const line = g.lineOf(p.team); assert.equal(line.length, KING.heirs);
    for (const x of line) {
      assert.ok(x.name && x.name.includes(' '), 'a name and a byname');
      assert.ok(x.age >= HEIR.age[0] && x.age <= HEIR.age[1]); assert.ok(HEIR_TRAITS.includes(x.trait));
    }
    assert.deepEqual(line, h.lineOf(p.team), 'the same seed gives the same heirs');
  }
  assert.notDeepEqual(g.lineOf(0), g.lineOf(1), 'each house has its own');
  for (const p of g.players) { const f = [p.kingName, ...g.lineOf(p.team).map((x) => x.name)].map((n) => n.split(' ')[0]); assert.equal(new Set(f).size, f.length, 'no two of the line share a given name'); }
  // reading the line never touches the seeded streams
  const a = g.rndA, b = g.rollA; g.players[2].line = null; g.players[2].heirSeq = 0; g.lineOf(2); assert.equal(g.rndA, a); assert.equal(g.rollA, b);
  g.players[1].heirs = 0; assert.equal(g.lineOf(1).length, 0, 'a cut line drops its heirs');
});
test('heirs (T65): the player names the heir-apparent by intent, refused with reasons; the heir-apparent is the one crowned', () => {
  const g = mk(); run(g, 0.2); const p = g.players[PLAYER], line = g.lineOf(PLAYER), second = line[1];
  assert.equal(g.nameHeirWhy(PLAYER, 0), `${second === line[0] ? '' : line[0].name.split(' ')[0]} is already the heir-apparent.`.trimStart());
  assert.match(g.nameHeirWhy(PLAYER, 5), /no such heir/);
  assert.ok(g.applyIntent({ team: PLAYER, type: 'heir', index: 1 })); assert.equal(g.lineOf(PLAYER)[0], second, 'named heir-apparent');
  const k = g.kingOf(PLAYER), by = g.addUnit('footman', 1, k.x, k.y);
  g.damage(k, 1e6, 1, by); assert.equal(p.nextHeir.name, second.name, 'the heir-apparent waits to be crowned'); assert.equal(g.lineOf(PLAYER).length, KING.heirs - 1);
  by.hp = 0; run(g, KING.heir + 1);
  const nk = g.kingOf(PLAYER); assert.ok(nk); assert.equal(nk.name, second.name); assert.equal(nk.reign, second.trait); assert.equal(nk.age, second.age);
  assert.equal(p.kingName, second.name); assert.equal(p.nextHeir, null);
  // the line saves and loads
  const d = JSON.parse(JSON.stringify(g.serialize())), o = mk(); o.restore(d); assert.deepEqual(o.lineOf(PLAYER), g.lineOf(PLAYER)); assert.equal(o.kingOf(PLAYER).reign, second.trait);
  g.players[PLAYER].heirs = 0; assert.match(g.nameHeirWhy(PLAYER, 1), /last of his line/);
});
test('heirs (T65): each trait tells once crowned: a soldier is hardier, a steward taxes more, a diplomat is welcomed and sways further', () => {
  const crownAs = (trait) => {
    const g = mk(); run(g, 0.2); const p = g.players[1]; g.known[PLAYER][1] = g.known[1][PLAYER] = 1;
    g.lineOf(1)[0].trait = trait; const k = g.kingOf(1), hp0 = k.maxHp, op0 = g.opinion?.[PLAYER]?.[1];
    g.damage(k, 1e6, -1, null); run(g, KING.heir + 1); return { g, k: g.kingOf(1), hp0, p };
  };
  { const { k, hp0 } = crownAs('soldier'); assert.ok(k.maxHp >= Math.round(hp0 * HEIR.traits.soldier.hp) - 1, `${k.maxHp} vs ${hp0}`); assert.equal(k.hp, k.maxHp); assert.equal(k.dmgAdd, HEIR.traits.soldier.dmg); }
  { const { g } = crownAs('steward'); const v = g.villagesOf(1)[0]; assert.ok(v); assert.equal(g.tributeShare(v).crown, 1 + HEIR.traits.steward.tribute);
    const u = mk(); run(u, 0.2); assert.equal(u.tributeShare(u.villagesOf(1)[0]).crown, 1, 'the founding king has no trait'); }
  { const g = mk(); run(g, 0.2); g.known[PLAYER][1] = g.known[1][PLAYER] = 1; g.lineOf(1)[0].trait = 'diplomat';
    const before = (g.whyOp['1>0'] || []).length; g.damage(g.kingOf(1), 1e6, -1, null); run(g, KING.heir + 1);
    assert.equal(g.kingOf(1).reign, 'diplomat'); assert.ok((g.whyOp['1>0'] || []).some((w) => /gracious/.test(JSON.stringify(w))) || JSON.stringify(g.whyOp).includes('gracious'), 'the houses that know him hear of a gracious king'); }
});
test('heirs (T65): rivals name their heir by need: a soldier at war, a steward with four villages, else a diplomat', () => {
  const g = mk(); run(g, 0.2); const p = g.players[1];
  p.line = [{ name: 'Aulus Ironhand', age: 20, trait: 'diplomat' }, { name: 'Gaius the Stoic', age: 22, trait: 'soldier' }]; p.heirs = 2;
  assert.equal(heirWanted(g, 1), g.villagesOf(1).length >= 4 ? 'steward' : 'diplomat');
  g.rel[0][1] = g.rel[1][0] = 'war'; assert.equal(heirWanted(g, 1), 'soldier');
  assert.ok(chooseHeir(g, 1, p, g.time)); assert.equal(g.lineOf(1)[0].trait, 'soldier');
  assert.equal(chooseHeir(g, 1, p, g.time + 1), false, 'not again before HEIR.aiEvery');
  const i = intel(g, 1, PLAYER); assert.equal(i.line.length, 2); assert.equal(i.line[0].trait, 'soldier');
});
test('the tutorial\'s barracks lesson reads the barracks\' price from BUILDINGS (T-131); the king texts name the heirs (T65)', () => {
  const b = LESSONS.find((l) => l.id === 'barracks'); assert.ok(b.hint.includes(`${BUILDINGS.barracks.cost.wood} timber, ${BUILDINGS.barracks.cost.gold} coin`));
  assert.ok(!/\b140 timber\b/.test(readFileSync(new URL('../js/tutorial.js', import.meta.url), 'utf8')), 'no price written by hand');
  assert.match(LESSONS.find((l) => l.id === 'king').hint, /names them/); assert.match(TIPS.find((t) => t.id === 'king').text, /heir-apparent/);
});
test('peace terms (T72): a village ceded with the peace, asked and offered both ways, judged by the war book; refused with reasons; letters, saves', () => {
  const g = mk(); run(g, 0.2); g.meet(PLAYER, 1); g.meet(PLAYER, 2); g.meet(1, 2);
  const free = g.villages.filter((v) => v.owner < 0), give = (v, t) => { v.owner = t; v.lean = t; g._vOwn = null; };
  const near = (t) => { const k = g.seatOf(t); return free.filter((v) => v.owner < 0).sort((a, b) => Math.hypot(a.x - k.x, a.y - k.y) - Math.hypot(b.x - k.x, b.y - k.y)); };
  const [a1] = near(1); give(a1, 1);   // (with its seat, house 1 holds two)
  const war = (a, b) => { g.setRelation(a, b, 'war'); g.relSince[a][b] = g.relSince[b][a] = g.time - WAR_MIN - 1; };
  war(PLAYER, 1);
  // they give land only when the war has gone against them
  assert.equal(g.proposeRelation(PLAYER, 1, 'peace', true, 0, 1), false); assert.match(g.diploNote, /will not give up .* lost 0, you 0/);
  g.warOf(PLAYER, 1).bat.push({ id: 1, t: g.time, x: 0, y: 0, d: {}, w: { [PLAYER]: 100, 1: 700 }, r: {} });
  assert.deepEqual(g.warLoss(PLAYER, 1), { [PLAYER]: 100, 1: 700 });
  const want = g.cedeable(1, PLAYER); assert.equal(want, a1, 'never the seat');
  const op0 = g.opinion[1][PLAYER];
  assert.equal(g.proposeRelation(PLAYER, 1, 'peace', true, 0, 1), true);
  assert.equal(g.rel[PLAYER][1], 'peace'); assert.equal(want.owner, PLAYER, 'the village is ours'); assert.ok(g.opinion[1][PLAYER] >= op0, 'no grudge for a village agreed'); assert.ok(!JSON.stringify(g.whyOp).includes(`swayed ${want.name}`) && !JSON.stringify(g.wrongs || {}).includes(want.name));
  assert.equal(g.cedeable(1, PLAYER), null, 'never their last village: ');
  // we cede one: weighed like coin; never our seat nor our last village
  const [b1, b2] = near(PLAYER).filter((v) => v.owner < 0); give(b1, PLAYER); g.relSince[PLAYER][1] = g.relSince[1][PLAYER] = g.time - 300; war(PLAYER, 1);
  assert.ok(g.cedeable(PLAYER, 1));
  const ours = g.cedeable(PLAYER, 1); assert.ok(g.cedeWorth(ours) >= CEDE.worth);
  g.relSince[PLAYER][1] = g.relSince[1][PLAYER] = g.time - 700;   // a long war: they take it
  assert.equal(g.proposeRelation(PLAYER, 1, 'peace', true, 0, PLAYER), true); assert.equal(ours.owner, 1);
  // the envoy rides with the terms; a refusal comes by letter, the offer named in the log
  war(PLAYER, 1); assert.equal(g.proposeRelation(PLAYER, 1, 'peace', false, 0, 1), true); assert.equal(g.asks.at(-1).cede, 1);
  assert.match(g.events?.at?.(-1)?.text || JSON.stringify(g.serialize().log || ''), /peace and|envoy/i);
  run(g, 15); assert.equal(g.asks.length, 0); assert.match(g.letters[0].text, /declines your offer of peace/);
  // a letter that comes with a village: accepted, the named village changes hands
  give(b2, PLAYER); war(PLAYER, 1); g.warOf(PLAYER, 1).bat.push({ id: 2, t: g.time, x: 0, y: 0, d: {}, w: { [PLAYER]: 900, 1: 50 }, r: {} });
  const named = g.cedeable(PLAYER, 1);
  assert.equal(g.proposeRelation(1, PLAYER, 'peace', false, 0, PLAYER), 'pending');
  const o = g.offers.at(-1); assert.equal(o.cede, PLAYER); assert.equal(o.cedeV, named.id);
  const d = JSON.parse(JSON.stringify(g.serialize())), q = mk(); q.restore(d); assert.equal(q.offers.at(-1).cedeV, named.id, 'the terms are saved');
  assert.equal(g.respondOffer(PLAYER, 1, true, o.id), true); assert.equal(named.owner, 1); assert.equal(g.rel[PLAYER][1], 'peace');
  // the rules read the war book only through warLoss; panels as before
  assert.ok(!/warBook|warsPast|warOf\(/.test(readFileSync(new URL('../js/diplomacy.js', import.meta.url), 'utf8')));
});
test('peace terms (T72): rivals use them on each other: a winner tiring of the war asks a village, a loser that has lost enough yields it', () => {
  const g = mk(); run(g, 0.2); g.meet(1, 2); g.time = 2000;
  const k = g.seatOf(2), vs = g.villages.filter((v) => v.owner < 0).sort((a, b) => Math.hypot(a.x - k.x, a.y - k.y) - Math.hypot(b.x - k.x, b.y - k.y));
  for (const v of vs.slice(0, 3)) { v.owner = 2; v.lean = 2; } g._vOwn = null;
  g.setRelation(1, 2, 'war'); g.relSince[1][2] = g.relSince[2][1] = g.time - 900;
  g.warOf(1, 2).bat.push({ id: 1, t: g.time, x: 0, y: 0, d: {}, w: { 1: 50, 2: 900 }, r: {} });
  assert.equal(g.cedeRefusal(2, 1), '');
  const held = g.villagesOf(2).length, want = g.cedeable(2, 1);
  assert.ok(g.warWonBy(1, 2) && !g.warWonBy(2, 1)); assert.ok(stance(g, 1, 2).peace >= CEDE.ask && stance(g, 2, 1).peace >= CEDE.yield);
  dip_deliberate(g, 1);   // the winner asks, the loser yields
  assert.equal(g.rel[1][2], 'peace'); assert.equal(g.villagesOf(2).length, held - 1); assert.equal(want.owner, 1);
  assert.ok(g.letters.some((l) => l.text.includes(`gives ${want.name}`)));
  // the loser that sues offers the village with its coin
  const h = mk(); run(h, 0.2); h.meet(1, 2); h.time = 2000; for (const v of h.villages.filter((v) => v.owner < 0).slice(0, 2)) { v.owner = 2; v.lean = 2; } h._vOwn = null;
  h.setRelation(1, 2, 'war'); h.relSince[1][2] = h.relSince[2][1] = h.time - 900; h.warOf(1, 2).bat.push({ id: 1, t: h.time, x: 0, y: 0, d: {}, w: { 1: 50, 2: 900 }, r: {} });
  const n2 = h.villagesOf(2).length; dip_deliberate(h, 2); assert.equal(h.rel[1][2], 'peace'); assert.equal(h.villagesOf(2).length, n2 - 1, 'sued with land');
});
test('peace terms (T72): a rival winning its war on the player asks a village by letter; accepting gives the named village', () => {
  const g = mk(); run(g, 0.2); g.meet(PLAYER, 1); g.time = 2000;
  const k = g.seatOf(PLAYER), v = g.villages.filter((x) => x.owner < 0).sort((a, b) => Math.hypot(a.x - k.x, a.y - k.y) - Math.hypot(b.x - k.x, b.y - k.y))[0];
  v.owner = PLAYER; v.lean = PLAYER; g._vOwn = null;
  g.setRelation(PLAYER, 1, 'war'); g.relSince[PLAYER][1] = g.relSince[1][PLAYER] = g.time - 900;
  g.warOf(PLAYER, 1).bat.push({ id: 1, t: g.time, x: 0, y: 0, d: {}, w: { [PLAYER]: 900, 1: 60 }, r: {} });
  dip_deliberate(g, 1);
  const o = g.offers.find((x) => x.from === 1 && x.to === PLAYER); assert.ok(o, 'a letter'); assert.equal(o.cede, PLAYER); assert.equal(o.cedeV, v.id); assert.match(o.text, new RegExp(`Give us ${v.name}`));
  assert.equal(g.respondOffer(PLAYER, 1, true, o.id), true); assert.equal(v.owner, 1); assert.equal(g.rel[PLAYER][1], 'peace');
});
test('the war overview\'s verdict weighs losses with the peace terms\' weights from config (T-138)', () => {
  const T = { worth: [0, 0], razed: [0, 0], vil: [0, 0], kings: [0, CEDE.king ? 1 : 0] };
  T.worth[0] = Math.ceil(CEDE.king / WAR_BOOK.won) + 1; assert.equal(warVerdict(T).text, 'In the balance');
  T.worth[0] = Math.floor(CEDE.king / WAR_BOOK.won) - 1; assert.equal(warVerdict(T).text, 'Going your way');
  assert.ok(!/\* (100|300|400)\b/.test(readFileSync(new URL('../js/wars.js', import.meta.url), 'utf8')), 'no weight written by hand');
});
test('per-house difficulty and the player\'s handicap (T60): set in setup, read by the AI per house, saved, ignored by the tutorial', () => {
  const g = mk({ ai: true, diff: 'mid', levels: [null, 'easy', 'hard'], handicap: 'rich' });
  assert.equal(g.levelOf(1), 'easy'); assert.equal(g.levelOf(2), 'hard'); assert.equal(g.diffOf(1), DIFFICULTY.easy); assert.equal(g.diffOf(2).armyCap, DIFFICULTY.hard.armyCap);
  assert.equal(g.players[PLAYER].level, undefined, 'the player has no tier'); assert.equal(g.players[PLAYER].handicap, 'rich');
  const k = Object.keys(START_RES).find((x) => START_RES[x] > 0); assert.equal(g.players[PLAYER][k], Math.round(START_RES[k] * HANDICAP.rich.start), 'a rich start');
  assert.equal(g.startMul, HANDICAP.rich.start);
  // coin: each AI house by its own tier, the player by his handicap
  for (const t of [0, 1, 2]) g.players[t].gold = 0;
  for (const t of [0, 1, 2]) g.earn(t, 'sales', 100);
  assert.equal(Math.round(g.players[1].gold), Math.round(100 * DIFFICULTY.easy.aiMul)); assert.equal(Math.round(g.players[2].gold), Math.round(100 * DIFFICULTY.hard.aiMul));
  assert.equal(Math.round(g.players[0].gold), Math.round(100 * HANDICAP.rich.earn));
  // think rate per house
  for (const t of [1, 2]) g.players[t].think = 0;
  updateAI(g, 0.01);
  assert.ok(Math.abs(g.players[1].think - 1.5 * DIFFICULTY.easy.think) < 1e-9 && Math.abs(g.players[2].think - 1.5 * DIFFICULTY.hard.think) < 1e-9, 'each thinks at its own pace');
  // saved and restored
  const h = new Game({ seed: 1, houses: 3, ai: false }); h.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.equal(h.levelOf(2), 'hard'); assert.equal(h.levelOf(1), 'easy'); assert.equal(h.players[PLAYER].handicap, 'rich'); assert.equal(h.startMul, HANDICAP.rich.start);
  // a house left at Match plays the match difficulty; a fresh reset clears the levels; the tutorial ignores them
  const m = mk({ diff: 'hard', levels: [null, null, 'easy'] }); assert.equal(m.levelOf(1), 'hard'); assert.equal(m.diffOf(1), m.diff);
  m.reset({ seed: 8, houses: 3, ai: false }); assert.equal(m.players[2].level, undefined); assert.equal(m.players[PLAYER].handicap, undefined);
  const lean = mk({ handicap: 'lean' }); assert.equal(lean.players[PLAYER][k], Math.round(START_RES[k] * HANDICAP.lean.start));
  const fair = mk({ diff: 'easy' }); assert.equal(fair.players[PLAYER][k], Math.round(START_RES[k] * DIFFICULTY.easy.playerMul), 'Fair keeps the difficulty\'s start');
  const tut = mk({ levels: [null, 'hard', 'hard'], handicap: 'rich', tutorial: true }); assert.equal(tut.players[1].level, undefined); assert.equal(tut.players[PLAYER].handicap, undefined);
  // no rule reads the match difficulty directly where a house's own tier applies
  assert.ok(!/game\.diff\./.test(readFileSync(new URL('../js/ai.js', import.meta.url), 'utf8')), 'ai.js reads game.diffOf(team)');
});
test('the README names every people\'s doctrine and ruler\'s title (T-140)', () => {
  const md = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  for (const [k, d] of Object.entries(DOCTRINE)) assert.match(md, new RegExp(`\\| ${FACTIONS[k].label.slice(0, 4)}[^|]*\\| ${d.label} \\|`, 'i'), `the doctrine table lists ${k}`);
  for (const t of Object.values(KING.titles)) assert.ok(md.includes(t), `the README names the ${t}`);
  for (const [k, d] of Object.entries(DOCTRINE)) assert.ok(d.tip?.length > 10, `the Council has a doctrine tip for ${k}`);
  assert.ok(!/DOC_TIP = \{/.test(readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8')), 'no doctrine tips typed into ui.js');
});

test('the battle on the minimap and the field afterwards (T67): where men fell is filed; a mark by the trade fades; spears, shields and a king\'s banner lie a while', () => {
  const g = mk({ size: MAP_SIZES.small }); g.rel[0][1] = g.rel[1][0] = 'war';
  const h = g.seatOf(PLAYER), x = h.x + 20, y = h.y + 6;
  const us = [0, 1, 2].map((i) => g.addUnit('footman', PLAYER, x + i, y)), them = [0, 1, 2].map((i) => g.addUnit('bowman', 1, x + i, y + 1));
  for (let i = 0; i < BATTLE.minBlows; i++) g.damage(them[i % 3], 1, PLAYER, us[i % 3]);
  g.damage(them[0], 999, PLAYER, us[0]); g.damage(them[1], 999, PLAYER, us[1]);
  const fk = g.kingOf(1); fk.x = x + 2; fk.y = y + 2; g.damage(fk, 1e6, PLAYER, us[2]);
  const f = g.battleWith(us[0]); assert.equal(f.falls.length, 3, 'two bowmen and a king fell here');
  assert.deepEqual(f.falls.map((o) => o.c), ['bow', 'bow', 'king']); assert.equal(f.falls[0].x, Math.round(them[0].x * 10) / 10);
  // saved mid-fight with the spots
  const q = new Game({ seed: 1, houses: 3, ai: false }).restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.deepEqual(q.battles[0].falls, f.falls, 'the spots are saved');
  assert.deepEqual(battleMarks(g), [], 'no mark while the fight goes on');
  g.time += BATTLE.quiet + 1; g.updateBattles(1);
  const r = battlesOf(g)[0]; assert.equal(r.falls.length, 3, 'filed with the report');
  assert.equal(battleTrade(g, r).trade, 'good'); assert.equal(battleWords(g, r).verdict.cls, 'good', 'the report and the mark agree');
  let m = battleMarks(g); assert.equal(m.length, 1); assert.equal(m[0].trade, 'good'); assert.equal(m[0].x, r.x);
  assert.deepEqual(battleMarks(g, 2), [], 'a house that was not there has no mark');
  const lit = battleLitter(g); assert.equal(lit.length, 3); assert.equal(lit.filter((o) => o.kind === 'banner').length, 1, 'the king leaves his banner');
  assert.ok(lit.every((o) => ['spear', 'shield', 'banner'].includes(o.kind) && o.mine && o.fade === 1), JSON.stringify(lit));
  assert.deepEqual(battleLitter(g).map((o) => o.kind), lit.map((o) => o.kind), 'the same pieces every frame');
  assert.ok(battleLitter(g, 2).every((o) => !o.mine), 'a house not in it sees the field only where it looks now');
  // the mark fades out after AFTERMATH.mark s, the field after AFTERMATH.field s, fading over the last AFTERMATH.fade
  g.time = r.t1 + AFTERMATH.mark + 1; assert.deepEqual(battleMarks(g), []); assert.equal(battleLitter(g).length, 3, 'the field outlasts the mark');
  g.time = r.t1 + AFTERMATH.field - AFTERMATH.fade / 2; assert.ok(Math.abs(battleLitter(g)[0].fade - 0.5) < 1e-9, 'half faded');
  g.time = r.t1 + AFTERMATH.field + 1; assert.deepEqual(battleLitter(g), []);
  // a costly fight is marked as one; the spots are capped
  g.time = r.t1 + 1000;
  const a = [0, 1, 2, 3].map((i) => g.addUnit('knight', PLAYER, x + i, y + 30)), b = g.addUnit('footman', 1, x, y + 31);
  for (let i = 0; i < BATTLE.minBlows; i++) g.damage(b, 1, PLAYER, a[i % 4]);
  for (const u of a) g.damage(u, 1e6, 1, b);
  for (let i = 0; i < AFTERMATH.falls + 5; i++) g.damage(g.addUnit('serf', PLAYER, x + (i % 5), y + 30), 1e6, 1, b);
  g.time += BATTLE.quiet + 1; g.updateBattles(1);
  m = battleMarks(g); assert.equal(m.length, 1); assert.equal(m[0].trade, 'bad', 'four knights lost to one footman');
  assert.equal(battlesOf(g)[0].falls.length, AFTERMATH.falls, 'no more than AFTERMATH.falls spots a battle');
  // drawing only: no rule reads where men fell
  const src = readFileSync(new URL('../js/ai.js', import.meta.url), 'utf8') + readFileSync(new URL('../js/diplomacy.js', import.meta.url), 'utf8') + readFileSync(new URL('../js/wars.js', import.meta.url), 'utf8');
  assert.ok(!/\.falls\b|battleLitter|battleMarks/.test(src), 'no rule reads the aftermath');
});

test('no land or wealth win lingers in config (T-143): conquest is the only win', () => {
  for (const k of ['VILLAGE_WIN_SHARE', 'VILLAGE_WIN_HOLD', 'LAND_LOYALTY', 'WEALTH_HOLD', 'FORFEIT_AFTER']) assert.equal(CONFIG[k], undefined, `${k} is gone`);
  for (const [k, d] of Object.entries(DIFFICULTY)) assert.equal(d.wealth, undefined, `${k} has no wealth threshold`);
});

test('villages that ask (T56): grain, a guard, a feast after a victory; met by the existing actions, lapsed, saved, cleared; rivals answer theirs', () => {
  const g = mk(), p = g.players[PLAYER], seat = g.seatOf(PLAYER);
  const step = () => { for (let i = 0; i < NEED.look; i++) { g._needT = 0; g.updateNeeds(1); } };
  // grain: a bare store asks once, nothing else asks while it is open
  const v = seat; v.pop = 20; v.stores.food = 1; const l0 = v.loyalty = 50;
  step(); assert.equal(v.need?.kind, 'grain', 'a bare store asks for grain'); assert.equal(v.need.until - v.need.t, NEED.grain.secs);
  assert.ok(g.needsOf(PLAYER).some((x) => x.id === v.id)); assert.match(g.needWords(v), /asks for grain/); assert.match(g.needHow(v), /Send grain/);
  assert.ok(TIPS.find((x) => x.id === 'need').when(g), 'the first-sight tip');
  const t0 = v.need.t; step(); assert.equal(v.need.t, t0, 'one request at a time');
  // met by Send grain: loyalty up, closed, and no new request for NEED.gap
  p.food = 500; assert.ok(g.feedVillage(PLAYER, v.id, FEED.amount) > 0);
  assert.equal(v.need, null); assert.equal(v.loyalty, l0 + NEED.gain); assert.equal(p.needsMet, 1);
  v.stores.food = 1; step(); assert.equal(v.need, null, 'not again within NEED.gap');
  // left unanswered it lapses: loyalty down
  g.time += NEED.gap + 1; step(); assert.equal(v.need?.kind, 'grain');
  const l1 = v.loyalty; g.time = v.need.until + 0.5; step(); assert.equal(v.need, null); assert.equal(v.loyalty, l1 - NEED.loss); assert.equal(p.needsLapsed, 1);
  // guard: a foe soldier near and nobody on watch; met once a soldier is billeted (checked by the rules)
  g.time += NEED.gap + 1; v.stores.food = 150;
  g.rel[0][1] = g.rel[1][0] = 'war'; const k0 = g.kingOf(PLAYER); if (k0) { k0.x = v.x + 30; k0.y = v.y + 30; }   // (a king at home stands watch)
  assert.ok(g.guardNear(v) < 1, 'nobody on watch');
  const foe = g.addUnit('footman', 1, v.x + 6, v.y + 2);
  step(); assert.equal(v.need?.kind, 'guard', 'foe soldiers near ask for a guard'); assert.match(g.needHow(v), /Billet a soldier/);
  const l2 = v.loyalty, mine = g.addUnit('footman', PLAYER, v.x + 1, v.y + 1); (v.garrison ||= []).push(mine.id); mine.inside = v.id;
  step(); assert.equal(v.need, null, 'a soldier billeted meets it'); assert.equal(v.loyalty, Math.min(100, l2 + NEED.gain));
  foe.hp = 0;
  // the house's open requests are capped at NEED.max
  const others = g.villages.filter((x) => x.owner < 0).slice(0, NEED.max + 1);
  for (const x of others) { x.owner = PLAYER; x.pop = 20; x.stores.food = 1; x.x = seat.x + 3; x.y = seat.y + 3; }
  step(); assert.ok(g.needsOf(PLAYER).length <= NEED.max, `at most ${NEED.max} open`); assert.ok(g.needsOf(PLAYER).length >= 1);
  // a village that changes hands drops its request, with no loss to either lord
  const asked = g.needsOf(PLAYER)[0], la = asked.loyalty; asked.owner = 1; step(); assert.equal(asked.need, null); assert.equal(asked.loyalty, la);
  for (const x of others) { x.owner = -1; x.need = null; }
  // feast: a clear victory near a village with a keep asks for a feast, met by a feast there
  g.time += NEED.gap + 1; v.needEnd = -1e9;
  const keep = g.addBuilding('keep', PLAYER, seat.x + 6, seat.y + 6, true);
  g.victoryNeeds({ x: seat.x + 2, y: seat.y + 2, sides: [{ team: PLAYER, worth: 50 }, { team: 1, worth: NEED.feast.worth }] });
  assert.equal(v.need?.kind, 'feast'); assert.equal(g.feastKeepFor(PLAYER, v)?.id, keep.id);
  g.victoryNeeds({ x: seat.x + 2, y: seat.y + 2, sides: [{ team: PLAYER, worth: 100 }, { team: 1, worth: 150 }] });
  // saved: the request survives a load
  const h = new Game({ seed: 8, houses: 3, ai: false }); h.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.equal(h.byId.get(v.id).need?.kind, 'feast'); assert.equal(h._needN, g._needN);
  p.food = 5000; p.feastT = -1e9; assert.ok(g.feast(PLAYER, keep.id)); assert.equal(v.need, null, 'the feast meets it');
  // an even fight asks for nothing
  g.time += NEED.gap + 1;
  g.victoryNeeds({ x: seat.x + 2, y: seat.y + 2, sides: [{ team: PLAYER, worth: 100 }, { team: 1, worth: 150 }] });
  assert.equal(v.need, null, 'not a clear victory');
  // a new match clears them
  g.reset({ seed: 8, houses: 3 }); assert.ok(g.villages.every((x) => !x.need)); assert.equal(g._needN, 0);
  // rivals answer theirs: grain carted, a soldier sent in
  const r = mk(), rp = r.players[1], rv = r.seatOf(1);
  rv.pop = 20; rv.stores.food = 1; rp.food = FEED.amount + NEED.aiSpare;
  for (let i = 0; i < NEED.look; i++) { r._needT = 0; r.updateNeeds(1); }
  assert.equal(rv.need?.kind, 'grain'); answerNeeds(r, 1, rp, r.time); assert.equal(rv.need, null, 'the rival carts grain'); assert.equal(rp.needsMet, 1);
  r.time += NEED.gap + 1; r.rel[0][1] = r.rel[1][0] = 'war'; rv.stores.food = 150;
  { const k1 = r.kingOf(1); if (k1) { k1.x = rv.x + 30; k1.y = rv.y + 30; } }
  r.addUnit('footman', PLAYER, rv.x + 6, rv.y + 2); const guard = r.addUnit('knight', 1, rv.x + 10, rv.y);
  for (let i = 0; i < NEED.look; i++) { r._needT = 0; r.updateNeeds(1); }
  assert.equal(rv.need?.kind, 'guard'); rp.needLook = 0; answerNeeds(r, 1, rp, r.time);
  assert.equal(guard.task.type, 'enter'); assert.equal(guard.task.targetId, rv.id, 'its nearest idle soldier goes in');
  // T-163: one answer can meet several requests (a feast feeds every held village near its keep): the next one, met already, is passed by
  { const vs = [rv, r.villages.find((x) => x !== rv)]; vs[1].owner = 1; r.needsOf = () => vs;
    for (const x of vs) x.need = { kind: 'grain', team: 1, until: r.time + 60, at: r.time };
    let fed = 0; r.feedWhy = () => null; r.feedVillage = () => { fed++; for (const x of vs) x.need = null; return true; };
    rp.food = 5000; rp.needLook = 0; assert.doesNotThrow(() => answerNeeds(r, 1, rp, r.time)); assert.equal(fed, 1, 'answered once'); }
  // the rules make requests without a roll: the seeded streams are untouched
  const src = readFileSync(new URL('../js/game.js', import.meta.url), 'utf8'), body = src.slice(src.indexOf('  // ---- villages that ask (T56)'), src.indexOf('  // ---- feeding a village (T53)'));
  assert.ok(body.length > 100 && !/roll\(|rnd\(|Math\.random/.test(body), 'no roll in the request rules');
  const md = readFileSync(new URL('../README.md', import.meta.url), 'utf8').split('\n').find((l) => l.startsWith('- **Villages that ask**')) || '';
  for (const n of [`${NEED.grain.below} s`, `${NEED.guard.r} tiles`, `${NEED.feast.r} tiles`, `${NEED.grain.secs}, ${NEED.guard.secs} or ${NEED.feast.secs} s`, `+${NEED.gain} loyalty`, `loses ${NEED.loss}`, `${NEED.gap / 60} minutes`]) assert.ok(md.includes(n), `README gives ${n}`);
  assert.ok(md.includes(['no', 'one', 'two', 'three', 'four'][NEED.max] + ' open'), 'README gives NEED.max');
});

test('a unit name label never prints over a village name or folk count (T-145)', () => {
  const on = (x, y, hw, lab) => Renderer.prototype.onVillageLabel.call({ _vlab: lab }, x, y, hw);
  const lab = [[100, 200, 200, 230]];
  assert.ok(on(150, 215, 20, lab), 'a name over the village label');
  assert.ok(on(95, 205, 10, lab), 'one overlapping its edge');
  assert.ok(!on(150, 180, 20, lab), 'one above it is drawn');
  assert.ok(!on(260, 215, 20, lab), 'one beside it is drawn');
  assert.ok(!on(150, 215, 20, []), 'no village, no clash');
  const src = readFileSync(new URL('../js/render.js', import.meta.url), 'utf8');
  assert.match(src, /isSelected\(u\) \|\| \(z >= 1\.15 && !this\.onVillageLabel\(/, 'the name label asks (a selected unit keeps its name)');
});

test('laptop screens: one letter open, the rest one line each; a serf\'s card and a king\'s card fit (T34)', () => {
  const L = [{ id: 4, kind: 'tribute' }, { id: 9, kind: 'treaty', state: 'alliance' }, { id: 6, kind: 'joinwar' }];
  assert.equal(openLetter([], null), null, 'no letters, none open');
  assert.equal(openLetter(L, null), 9, 'the newest is open');
  assert.equal(openLetter(L, 4), 4, 'the one clicked open stays open');
  assert.equal(openLetter(L, 77), 9, 'one answered or lapsed gives way to the newest');
  assert.deepEqual(L.map(letterKind), ['Demand', 'Alliance', 'Call to arms']);
  assert.equal(letterKind({ kind: 'aid' }), 'Plea for aid'); assert.equal(letterKind({ state: 'trade' }), 'Trade treaty'); assert.equal(letterKind({ state: 'peace' }), 'Peace');
  const ui = readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8'), css = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  assert.match(ui, /openLetter\(mine, this\.letterOpen\)/, 'the letters read openLetter');
  assert.match(ui, /this\.heard\.add\(o\.id\); this\.letterOpen = null;/, 'a new letter opens over the one chosen');
  assert.match(ui, /case 'openletter':/, 'a one-line letter opens on a click');
  assert.match(ui, /class="hint lockline"/, 'the locked buildings take one line');
  assert.match(ui, /if \(!serfsOnly\) html \+= `<div class="cgrid c4"/, 'serfs alone get Stop in their jobs row, not a grid of its own');
  assert.match(ui, /if \(!gridFirst && us\.some/, 'soldiers who can build get the grid under their orders');
  const last = (sel) => { const all = [...css.matchAll(new RegExp(sel.replace(/[#.]/g, '\\$&') + ' \\{([^}]*)\\}', 'g'))]; return all.length ? all[all.length - 1][1] : ''; };
  assert.match(last('#selPanel'), /overflow-y: auto/, 'a long card scrolls');
  assert.match(last('#offers'), /max-height/, 'the letters never run past the field');
});
test('crown works (T12): a great work at a keep costs the hoard, takes time, one of each, lost with its keep; hall, temple and wall do what they say; saved; rivals raise them from surplus', async () => {
  const { WORKS } = await import('../js/config.js');
  const { raiseWorks } = await import('../js/ai.js');
  const g = mk(), p = g.players[PLAYER], seat = g.seatOf(PLAYER);
  const keep = g.addBuilding('keep', PLAYER, Math.round(seat.x + 7), Math.round(seat.y - 2), true); g.recomputeWalk();
  // too poor: refused with what is lacking, nothing spent
  p.food = 10; p.wood = 10; p.gold = 10;
  assert.equal(g.applyIntent({ team: PLAYER, type: 'work', buildingId: keep.id, work: 'hall' }), false);
  assert.match(g.diploNote, /Not enough goods for the Great Hall/);
  const bar = g.addBuilding('barracks', PLAYER, Math.round(seat.x - 9), Math.round(seat.y + 4), true);
  Object.assign(p, { food: 9000, wood: 9000, gold: 9000, stone: 900 });
  assert.equal(g.raiseWork(PLAYER, bar.id, 'hall'), false); assert.match(g.diploNote, /finished keep/);
  assert.equal(g.raiseWork(PLAYER, keep.id, 'nonsense'), false);
  // the hall: paid at once, raised after its time
  const pull0 = g.pullsFor(g.villages.find((v) => v.owner !== PLAYER && Math.hypot(v.x - keep.x, v.y - keep.y) < 20) || seat)[PLAYER];
  const feast0 = g.feastCost(PLAYER, keep);
  assert.equal(g.applyIntent({ team: PLAYER, type: 'work', buildingId: keep.id, work: 'hall' }), true);
  assert.equal(p.food, 9000 - WORKS.hall.cost.food); assert.equal(p.gold, 9000 - WORKS.hall.cost.gold);
  assert.equal(g.raiseWork(PLAYER, keep.id, 'temple'), false); assert.match(g.diploNote, /masons are busy/, 'one at a time');
  assert.ok(!g.hasWork(PLAYER, 'hall'));
  // saved mid-raise: a load finishes it at the same moment
  const h = new Game({ seed: 8, houses: 3, ai: false }); h.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.deepEqual(h.players[PLAYER].raising, p.raising);
  run(g, WORKS.hall.secs + 0.5); run(h, WORKS.hall.secs + 0.5);
  assert.ok(g.hasWork(PLAYER, 'hall') && h.hasWork(PLAYER, 'hall')); assert.equal(p.raising, null);
  assert.equal(g.raiseWork(PLAYER, keep.id, 'hall'), false); assert.match(g.diploNote, /already has a Great Hall/);
  assert.equal(g.feastCost(PLAYER, keep), Math.round(feast0 * WORKS.hall.feast), 'a hall halves the feast');
  const near = g.villages.find((v) => v.owner !== PLAYER && Math.hypot(v.x - keep.x, v.y - keep.y) < 20);
  if (near) assert.ok(g.pullsFor(near)[PLAYER] > pull0, 'the hall sways harder');
  // the wall: more health and arrows with nobody inside
  assert.equal(g.keepArrows(keep), 0);
  const hp0 = keep.maxHp;
  assert.ok(g.raiseWork(PLAYER, keep.id, 'wall'), g.diploNote); run(g, WORKS.wall.secs + 0.5);
  assert.equal(keep.maxHp, Math.round(hp0 * WORKS.wall.hp)); assert.equal(g.keepArrows(keep), WORKS.wall.arrows);
  // the temple: rivals that know the house warm to it
  g.known[1][PLAYER] = true; g.known[PLAYER][1] = true; g.opinion[1][PLAYER] = 0;
  dip_drift(g); const plain = g.opinion[1][PLAYER];
  g.opinion[1][PLAYER] = 0;
  assert.ok(g.raiseWork(PLAYER, keep.id, 'temple'), g.diploNote); run(g, WORKS.temple.secs + 0.5);
  g.opinion[1][PLAYER] = 0; dip_drift(g);
  assert.ok(Math.abs(g.opinion[1][PLAYER] - plain - WORKS.temple.opinion) < 0.2, 'a temple adds its warmth to each drift');
  // a work under way is lost with its keep; the works stand on the keep and fall with it
  const k2 = g.addBuilding('keep', PLAYER, Math.round(seat.x - 6), Math.round(seat.y + 9), true);
  keep.hp = 0; g.cleanup?.();
  assert.ok(!g.hasWork(PLAYER, 'hall'), 'razed with the keep');
  assert.ok(g.raiseWork(PLAYER, k2.id, 'hall'), g.diploNote);
  k2.hp = 0; run(g, 0.2);
  assert.equal(p.raising, null, 'abandoned');
  // a rival raises the first it lacks only with surplus to spare
  const r = g.players[1], rk = g.kindB(1, 'keep').find((b) => b.built >= 1) || g.addBuilding('keep', 1, Math.round(g.seatOf(1).x + 7), Math.round(g.seatOf(1).y - 2), true);
  Object.assign(r, { food: 5000, wood: 5000, gold: WORKS.hall.cost.gold + WORKS.aiSpare - 1, stone: 0 });
  raiseWorks(g, 1, r, g.time); assert.ok(!r.raising, 'not without coin to spare (the temple dearer still, the wall wants stone)');
  r.gold += 2; r.worksLook = 0; raiseWorks(g, 1, r, g.time);
  assert.equal(r.raising?.k, 'hall'); assert.equal(r.raising?.id, rk.id);
  // the UI wires it
  const ui = readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8');
  assert.ok(ui.includes("this.workBtn(b, k)") && ui.includes("case 'work':") && ui.includes('this.worksLine(t)'));
  const line = readFileSync(new URL('../README.md', import.meta.url), 'utf8').split('\n').find((l) => l.startsWith('- **Great works**')) || '';
  for (const k of WORKS.order) { const w = WORKS[k]; assert.ok(line.includes(`**${w.label}** (${Object.entries(w.cost).map(([r, n]) => `${n} ${({ food: 'grain', wood: 'timber', gold: 'coin' })[r] || r}`).join(', ')}, ${w.secs} s)`), `README gives the ${w.label}'s price`); }
});
test('Engineering says what it does (T-149): the rule lengthens a garrisoned keep\'s volleys too', () => {
  const g = mk(), seat = g.seatOf(PLAYER), keep = g.addBuilding('keep', PLAYER, Math.round(seat.x + 7), Math.round(seat.y - 2), true);
  const r0 = g.keepRange(keep); g.players[PLAYER].tech = { ...(g.players[PLAYER].tech || {}), engineering: true };
  assert.equal(g.keepRange(keep), r0 + 2);
  assert.match(TECH.engineering.info, /keeps shoot 2 tiles further/);
  assert.match(readFileSync(new URL('../README.md', import.meta.url), 'utf8'), /\| Engineering \| Masonry, Medicine \| towers and keeps \+2 range/);
});
test('tips (T12): a hoard past the soak\'s line gets its tip, naming the feast and the great works', () => {
  const g = mk(), t = TIPS.find((x) => x.id === 'hoard');
  assert.ok(t && !t.when(g, tipMemory()));
  g.players[PLAYER].gold = 3001; assert.ok(t.when(g, tipMemory()));
  assert.match(t.text, /Great Hall, Great Temple, Curtain Wall/);
});
test('mercenary companies (T78): hired whole at a tavern for coin, Trained, no cottage room, paid dear, one a house and one house a company; unpaid they leave or turn to a foe; saved; rivals hire at war or with a hoard', async () => {
  const { MERC, WAGE, WAGE_FREE } = await import('../js/config.js');
  const { hireMercs } = await import('../js/ai.js');
  const g = mk(), p = g.players[PLAYER], seat = g.seatOf(PLAYER);
  const tav = g.addBuilding('tavern', PLAYER, Math.round(seat.x + 7), Math.round(seat.y - 3), true); g.recomputeWalk();
  const bar = g.addBuilding('barracks', PLAYER, Math.round(seat.x - 9), Math.round(seat.y + 4), true); g.recomputeWalk();
  p.gold = 10;
  assert.equal(g.applyIntent({ team: PLAYER, type: 'company', buildingId: tav.id, company: 'lances' }), false);
  assert.match(g.diploNote, /Not enough goods for the Free Lances/);
  p.gold = 5000;
  assert.equal(g.hireCompany(PLAYER, bar.id, 'lances'), false); assert.match(g.diploNote, /finished tavern/);
  assert.equal(g.hireCompany(PLAYER, tav.id, 'nonsense'), false);
  const pop0 = g.popUsed(PLAYER), n0 = g.units.length;
  assert.equal(g.applyIntent({ team: PLAYER, type: 'company', buildingId: tav.id, company: 'lances' }), true);
  const men = g.mercsOf(PLAYER, 'lances'), size = Object.values(MERC.lances.mix).reduce((a, b) => a + b, 0);
  assert.equal(men.length, size); assert.equal(g.units.length, n0 + size);
  assert.equal(p.gold, 5000 - MERC.lances.cost);
  assert.equal(men.filter((u) => u.kind === 'knight').length, MERC.lances.mix.knight);
  assert.ok(men.every((u) => u.rank === 1 && u.merc === 'lances' && /of the Free Lances$/.test(u.name)), 'Trained, named for the company');
  assert.ok(men.every((u) => g.walk[Math.floor(u.y) * g.W + Math.floor(u.x)] === 1), 'every man on open ground');
  assert.equal(g.popUsed(PLAYER), pop0, 'they camp in their own tents');
  assert.deepEqual(g.companiesOf(PLAYER), ['lances']); assert.equal(g.companyHeldBy('lances'), PLAYER);
  assert.equal(g.hireCompany(PLAYER, tav.id, 'bows'), false); assert.match(g.diploNote, /one company at a time/);
  // the wage: every man paid MERC.wage times a soldier's pay, never among the free men
  const ownPaid = g.units.filter((u) => u.team === PLAYER && u.hp > 0 && WAGE[u.kind] && !u.merc).length;
  run(g, 1.1);
  const expect = men.reduce((s, u) => s + WAGE[u.kind] * MERC.wage, 0);
  assert.ok(Math.abs(p.wageRate - expect) < 1e-9 || ownPaid > WAGE_FREE, `wage ${p.wageRate} vs ${expect}`);
  assert.ok(Math.abs(g.mercWage(PLAYER) - expect) < 1e-9);
  // a rival cannot hire the same company; another it may
  const r = g.players[1], rs = g.seatOf(1), rtav = g.addBuilding('tavern', 1, Math.round(rs.x + 7), Math.round(rs.y - 3), true); g.recomputeWalk();
  r.gold = 5000;
  assert.match(g.mercWhy(1, rtav, 'lances'), /in the pay of/); assert.equal(g.hireCompany(1, rtav.id, 'lances'), false);
  // saved: a load keeps the company, its wage and the wait
  const h = new Game({ seed: 8, houses: 3, ai: false }); h.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.deepEqual(h.companiesOf(PLAYER), ['lances']); assert.equal(h.players[PLAYER].mercT, p.mercT);
  // unpaid with no foe at war: they march off; the wait still holds
  p.gold = 0; p.brokeT = 99; p.broke = true; g.updateMercs(); g.cleanup();
  assert.equal(g.mercsOf(PLAYER).length, 0, 'gone down the road');
  assert.match(g.hireCompany(PLAYER, tav.id, 'bows') ? '' : g.diploNote, /cannot pay|treat with you/);
  // a rival's company, unpaid while at war with the player, comes over to him
  p.broke = false; p.brokeT = 0; p.wageDebt = 0; p.gold = 100;
  r.mercT = 0; r.mercLook = 0; r.gold = MERC.aiHoard + 10;
  hireMercs(g, 1, r, g.time);
  const theirs = g.companiesOf(1); assert.equal(theirs.length, 1, 'a hoard hires a company at peace');
  g.rel[1][PLAYER] = g.rel[PLAYER][1] = 'war';
  r.gold = 0; r.broke = true; g.updateMercs();
  assert.equal(g.mercsOf(1).length, 0); assert.ok(g.mercsOf(PLAYER, theirs[0]).length > 0, 'sold their swords to the foe');
  assert.ok(g.units.filter((u) => u.merc).every((u) => u.team === PLAYER));
  // rivals keep their spare: not at peace without a hoard, not without MERC.aiSpare over the price
  const q = g.players[2], qs = g.seatOf(2); g.addBuilding('tavern', 2, Math.round(qs.x + 7), Math.round(qs.y - 3), true); g.recomputeWalk();
  q.gold = MERC.aiHoard - 1; q.mercLook = 0; hireMercs(g, 2, q, g.time); assert.equal(g.companiesOf(2).length, 0);
  g.rel[2][1] = g.rel[1][2] = 'war'; q.gold = MERC.bows.cost + MERC.aiSpare - 1; q.mercLook = 0; hireMercs(g, 2, q, g.time); assert.equal(g.companiesOf(2).length, 0);
  q.gold += 2; q.mercLook = 0; hireMercs(g, 2, q, g.time); assert.deepEqual(g.companiesOf(2), ['bows'], 'at war with coin to spare: the one it can afford');
  // the UI wires it, the tip names it
  const ui = readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8');
  assert.ok(ui.includes("case 'company':") && ui.includes('this.companyPanel(') && ui.includes('this.mercLine('));
  assert.match(TIPS.find((x) => x.id === 'hoard').text, /Free Lances, Marcher Bows, Black Band/);
  const line = readFileSync(new URL('../README.md', import.meta.url), 'utf8').split('\n').find((l) => l.startsWith('- **Mercenary companies**')) || '';
  for (const k of MERC.order) assert.ok(line.includes(`**${MERC[k].label}** (${MERC[k].cost} coin`), `README gives the ${MERC[k].label}' price`);
});
test('buy a foe\'s company (T79): at war, seen, priced at MERC.buy x the hire; refused while its paymaster pays well and is near; it turns; saved; rivals try it', async () => {
  const { MERC } = await import('../js/config.js');
  const { hireMercs } = await import('../js/ai.js');
  const g = mk(), p = g.players[PLAYER], r = g.players[1], rs = g.seatOf(1);
  const rtav = g.addBuilding('tavern', 1, Math.round(rs.x + 7), Math.round(rs.y - 3), true); g.recomputeWalk();
  r.gold = 5000; assert.equal(g.hireCompany(1, rtav.id, 'black'), true);
  const men = g.mercsOf(1, 'black'), price = g.buyPrice('black');
  assert.equal(price, Math.round(MERC.black.cost * MERC.buy / 10) * 10);
  p.gold = 5000; p.mercT = 0;
  assert.match(g.buyWhy(PLAYER, 'bows'), /serve nobody/);
  assert.match(g.buyWhy(PLAYER, 'black'), /not at war/);
  g.rel[1][PLAYER] = g.rel[PLAYER][1] = 'war';
  g.mercSeen = {};
  assert.match(g.buyWhy(PLAYER, 'black'), /eyes have not found/, 'fog-honest: never seen');
  // seen: noted by the tick from the player's sight
  const was = g.fogOn; g.fogOn = false; g._mercSeenT = 0; g.noteCompanies(); g.fogOn = was;
  assert.ok(g.companySeen(PLAYER, 'black'));
  assert.equal(g.companySeen(2, 'black'), true, 'every house that saw them notes them');
  // paid well and near its paymaster's lands: refused
  r.gold = 5000;
  assert.ok(g.companyNear('black'));
  assert.equal(g.applyIntent({ team: PLAYER, type: 'buycompany', company: 'black' }), false);
  assert.match(g.diploNote, /stand by/);
  // a thin purse at home: they listen
  r.gold = Math.floor(g.mercWage(1) * MERC.loyal) - 1;
  assert.equal(g.buyWhy(PLAYER, 'black'), null);
  // or a full purse, far afield
  r.gold = 5000; for (const u of men) { u.x = 2.5; u.y = g.H - 2.5; }
  assert.ok(!g.companyNear('black') || g.buildings.some((b) => b.team === 1 && Math.hypot(b.x - 2.5, b.y - g.H + 2.5) <= MERC.near));
  if (!g.companyNear('black')) assert.equal(g.buyWhy(PLAYER, 'black'), null, 'far from his lands: they listen');
  // the price in hand
  p.gold = price - 1; assert.match(g.buyWhy(PLAYER, 'black'), /Not enough goods to buy the Black Band/);
  p.gold = price + 100; r.gold = 0;
  assert.equal(g.applyIntent({ team: PLAYER, type: 'buycompany', company: 'black' }), true);
  assert.equal(p.gold, 100); assert.equal(g.companyHeldBy('black'), PLAYER);
  assert.ok(men.every((u) => u.team === PLAYER && u.merc === 'black' && u.task.type === 'idle'));
  assert.ok(p.mercT > g.time, 'the buyer waits before the next'); assert.equal(p.mercsBought, 1);
  assert.ok(g.events.some((m) => /Black Band take your/.test(m.text)));
  assert.match(g.buyWhy(PLAYER, 'black'), /already serve you/);
  // saved
  const h = new Game({ seed: 8, houses: 3, ai: false }); h.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.deepEqual(h.companiesOf(PLAYER), ['black']); assert.deepEqual(h.mercSeen, g.mercSeen);
  // reset clears what was seen
  const k = new Game({ seed: 8, houses: 3, ai: false }); k.mercSeen = { 0: { black: 1 } }; k.reset({ seed: 9, houses: 3, ai: false }); assert.deepEqual(k.mercSeen, {});
  // a rival at war tries it on the player's company, away from his lands, keeping MERC.aiSpare
  for (const u of men) { u.x = rs.x + 2; u.y = rs.y + 2; }   // (marched into the rival's own ground)
  rtav.hp = 0;   // (no tavern of its own: buying needs none)
  g.mercSeen[1] = { black: g.time }; r.gold = price + MERC.aiSpare - 1; r.mercT = 0; r.mercLook = 0; r.broke = false;
  hireMercs(g, 1, r, g.time); assert.equal(g.companyHeldBy('black'), PLAYER, 'not without the spare');
  r.gold += 2; r.mercLook = 0;
  const pg = p.gold; p.gold = 0;   // (a bare purse: no loyalty to hold them)
  assert.equal(g.buyWhy(1, 'black'), null);
  hireMercs(g, 1, r, g.time);
  assert.equal(g.companyHeldBy('black'), 1, 'bought back'); assert.ok(g.events.some((m) => /bought the Black Band from under you/.test(m.text)));
  p.gold = pg;
  // the UI wires it
  const ui = readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8');
  assert.ok(ui.includes("case 'buycompany':") && ui.includes('this.buyRow(t)') && ui.includes('this.buyRow(u.team)'));
});
test('pay off your own company (T-159): a last MERC.payoff seconds of wage and they march off; refused without the coin; rivals at peace with a thin purse pay theirs off', async () => {
  const { MERC, WAGE } = await import('../js/config.js');
  const { hireMercs } = await import('../js/ai.js');
  const g = mk(), p = g.players[PLAYER], seat = g.seatOf(PLAYER);
  const tav = g.addBuilding('tavern', PLAYER, Math.round(seat.x + 7), Math.round(seat.y - 3), true); g.recomputeWalk();
  p.gold = 5000; assert.equal(g.hireCompany(PLAYER, tav.id, 'bows'), true);
  assert.match(g.payoffWhy(PLAYER, 'lances'), /do not serve you/);
  const due = g.payoffDue(PLAYER, 'bows'), wage = g.mercsOf(PLAYER, 'bows').reduce((a, u) => a + WAGE[u.kind] * MERC.wage, 0);
  assert.equal(due, Math.ceil(wage * MERC.payoff));
  p.gold = due - 1; assert.equal(g.applyIntent({ team: PLAYER, type: 'payoff', company: 'bows' }), false); assert.match(g.diploNote, /to pay off the Marcher Bows/);
  p.gold = due + 5; assert.equal(g.applyIntent({ team: PLAYER, type: 'payoff', company: 'bows' }), true);
  assert.equal(p.gold, 5); g.cleanup(); assert.equal(g.mercsOf(PLAYER).length, 0); assert.equal(g.companyHeldBy('bows'), -1, 'free for hire again');
  assert.ok(g.events.some((m) => /Marcher Bows take their last/.test(m.text)));
  // a rival at peace with everyone and its purse under MERC.aiSpare pays its company off; at war it keeps it
  const r = g.players[1], rs = g.seatOf(1), rt = g.addBuilding('tavern', 1, Math.round(rs.x + 7), Math.round(rs.y - 3), true); g.recomputeWalk();
  r.gold = 5000; g.hireCompany(1, rt.id, 'black');
  g.rel[1][2] = g.rel[2][1] = 'war'; r.gold = MERC.aiSpare - 1; r.mercLook = 0; hireMercs(g, 1, r, g.time); assert.deepEqual(g.companiesOf(1), ['black'], 'kept at war');
  g.rel[1][2] = g.rel[2][1] = 'peace'; r.mercLook = 0; hireMercs(g, 1, r, g.time); g.cleanup(); assert.deepEqual(g.companiesOf(1), [], 'paid off at peace');
  const ui = readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8');
  assert.ok(ui.includes("case 'payoff':") && ui.includes('this.payoffRow(u.merc)'));
});
test('the README counts the tips (T-158): the Layout line gives their number and the first-sight list names each one', () => {
  const md = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  const words = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
  assert.ok(md.includes(`tips on first sight: ${words[TIPS.length]} tips`), `README Layout says ${words[TIPS.length]} tips`);
  const line = md.split('\n').find((l) => l.startsWith('**Tips on first sight.**')) || '';
  for (const [id, w] of Object.entries({ need: 'asking', hoard: 'overflowing', winter: 'winter', outlaws: 'outlaw camp' })) assert.ok(line.includes(w), `the first-sight list names the ${id} tip`);
});
test('the tavern says what it does (T-151): its text names the wanderers and companies, and the roster title reads TAVERN_REFRESH', () => {
  assert.match(BUILDINGS.tavern.info, /wanderers and mercenary companies/);
  const ui = readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8');
  assert.ok(!ui.includes('Math.round(120 / 60)'), 'no refresh time typed into ui.js');
  assert.ok(ui.includes('Math.round(TAVERN_REFRESH / 60)'));
});
test('seasons (T07): the year turns from spring, farms follow the season, winter eats the stockpile, a bare one goes hungry, rivals lay grain by', () => {
  const S = CONFIG.SEASON, g = new Game({ seed: 8, houses: 3, ai: false, size: MAP_SIZES.small }), p = g.players[PLAYER];
  assert.equal(g.seasonT, 0); assert.equal(g.seasonKey(), 'spring'); assert.equal(g.seasonYear(), 1);
  assert.deepEqual([0, 1, 2, 3, 4].map((i) => g.seasonKey(i * S.len + 1)), ['spring', 'summer', 'autumn', 'winter', 'spring']);
  // the clock turns in the tick, and says so
  g.seasonT = S.len - 0.5; g.updateSeason(1); assert.equal(g.seasonKey(), 'summer'); assert.ok(g.events.some((m) => /^Summer/.test(m.text)));
  // farms: autumn the harvest, winter none (the climate's winter value)
  const seat = g.seatOf(PLAYER), farm = g.addBuilding('farm', PLAYER, Math.round(seat.x + 8), Math.round(seat.y + 6), true);
  const yieldIn = (t) => { g.seasonT = t; g.updateSeason(0); const f0 = p.food; for (const b of [...g.buildings]) if (b !== farm && b.kind === 'farm') b.hp = 0; g.updateBuildings(1); return p.food - f0; };
  const spring = yieldIn(1), autumn = yieldIn(2 * S.len + 1), winter = yieldIn(3 * S.len + 1);
  assert.ok(spring > 0); assert.ok(Math.abs(autumn / spring - S.autumn.farm / S.spring.farm) < 1e-6, 'the harvest');
  assert.ok(g.climate().farm === 0 ? winter < 1e-9 : winter > 0, 'winter by the climate');
  // winter: every soul (not camels or engines) eats from the stockpile; a warning in late autumn names the need
  g.seasonT = 3 * S.len - S.warn - 0.5; p.food = 5000; g.updateSeason(1);
  assert.ok(g.events.some((m) => /^Winter in \d+ s: it will eat about \d+ grain; your stores will hold/.test(m.text)), 'warned');
  assert.ok(g.winterNeed(PLAYER) > 0 && g.grainReserve(1) > 0);
  g.seasonT = 3 * S.len + 1; g.updateSeason(0);
  const mouths = g.mouthsOf(PLAYER); assert.ok(mouths > 0);
  assert.equal(g.mouthsOf(PLAYER), g.units.filter((u) => u.team === PLAYER && u.hp > 0 && u.kind !== 'camel' && !CONFIG.SIEGE.has(u.kind)).length);
  const f0 = p.food; g.updateSeason(1);
  assert.ok(Math.abs((f0 - p.food) - mouths * S.winter.eat * g.climate().eat) < 1e-6, 'eaten from the stockpile');
  assert.ok(Math.abs(g.winterRate(PLAYER) - mouths * S.winter.eat * g.climate().eat) < 1e-9);
  assert.equal(g.villageEat(), S.winter.village); assert.equal(g.seasonWalk, g.climate().walk);
  // a bare stockpile: hungry, villages grumble, serfs gather slower; spring ends it
  p.food = 0; g.updateSeason(0.1); assert.equal(p.hungry, true); assert.ok(g.events.some((m) => /go hungry/.test(m.text)));
  const v = g.villages.find((x) => x.owner === PLAYER); p.hungry = false; v.loyalty = 50; g.updateVillage(v, 10); const fed = v.loyalty; p.hungry = true; v.loyalty = 50; g.updateVillage(v, 10);
  assert.ok(v.loyalty < fed - S.hungry.loyalty * 10 * 0.9, `a hungry lord's village grumbles (${fed} -> ${v.loyalty})`);
  assert.equal(seasonText(g, p).cls, 'hungry'); assert.match(seasonText(g, p).label, /^Winter \d:\d\d · hungry$/);
  const hs = new Game({ seed: 8, houses: 3, ai: false, size: MAP_SIZES.small }); hs.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.equal(hs.seasonT, g.seasonT); assert.equal(hs.players[PLAYER].hungry, true); assert.equal(hs.seasonWarned, g.seasonWarned);
  g.seasonT = 4 * S.len - 0.5; g.updateSeason(1); assert.equal(g.seasonKey(), 'spring'); assert.equal(p.hungry, false); assert.equal(g.seasonYear(), 2);
  assert.equal(g.villageEat(), 1); assert.equal(g.seasonWalk, 1); assert.equal(g.winterNeed(PLAYER), 0); assert.equal(g.grainReserve(1), 0);
  // rivals keep the winter's grain back from a feast
  g.seasonT = 2 * S.len + 5; g.updateSeason(0);
  const r = 1, rs = g.seatOf(r), rk = g.addBuilding('keep', r, Math.round(rs.x + 7), Math.round(rs.y - 2), true), rp = g.players[r];
  const rv = g.feastHeld(r, rk)[0]; rv.loyalty = 40; const res = g.grainReserve(r); assert.ok(res > 0);
  rp.food = g.feastCost(r, rk) + FEAST.aiSpare + res - 1; rp.feastLook = 0; holdFeast(g, r, rp, g.time); assert.equal(rp.feastT ?? null, null, 'keeps grain for winter');
  rp.food += 2; rp.feastLook = 0; holdFeast(g, r, rp, g.time); assert.equal(rp.feastT, g.time);
  // the tutorial holds the year until its lessons end; a new match starts in spring
  const t = new Game({ seed: 4, houses: 3, ai: false, tutorial: true }); t.updateSeason(50); assert.equal(t.seasonT, 0); assert.equal(t.seasonMul('farm'), 1); assert.equal(seasonText(t, t.players[PLAYER]).cls, 'held');
  t.tutorial.done = true; t.updateSeason(50); assert.equal(t.seasonT, 50);
  g.reset({ seed: 5, houses: 3, ai: false, size: MAP_SIZES.small }); assert.equal(g.seasonT, 0); assert.equal(g.seasonWarned, -1); assert.equal(g.seasonWalk, 1);
  // every climate has a winter, the strip and the tip are wired
  for (const k of Object.keys(CONFIG.BIOMES)) assert.ok(S.climate[k], `a winter for ${k}`);
  const ui = readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(ui.includes('this.renderSeason()') && html.includes('id="season"') && html.includes('./js/seasons.js'));
  assert.ok(TIP_IDS.includes('winter'));
  assert.match(seasonText(g, g.players[PLAYER]).tip, /Spring, year 1/);
  const rd = readFileSync(new URL('../README.md', import.meta.url), 'utf8'), sec = rd.slice(rd.indexOf('## Seasons'), rd.indexOf('## Rules in one page'));
  for (const w of [`${S.len} s each`, `${Math.round(S.autumn.farm * 100)}% at the autumn harvest`, `eats ${S.winter.eat} grain a second`, `${S.climate.winter.eat} in the Winter lands`, `${S.warn} s before winter`, `${Math.round(S.hungry.work * 100)}%`, `${S.hungry.loyalty} loyalty a second`, `${S.winter.village} times`]) assert.ok(sec.includes(w), `README Seasons says ${w}`);
  assert.match(CONFIG.BUILDINGS.farm.info, /autumn harvest, none in winter/);
});
test('spring floods (T81): from year 2 the fords close for the climate\'s first seconds of spring; whoever stands on one wades to a bank, whoever meant to cross halts; saved, reset, warned, worded', () => {
  const S = CONFIG.SEASON, g = new Game({ seed: 1, houses: 3, ai: false, size: MAP_SIZES.small }), Y = S.len * S.order.length;
  g.biome = 'temperate'; const L = g.floodLen(); assert.equal(L, S.climate.temperate.flood);
  const { W, terrain, walk } = g, fords = []; for (let i = 0; i < terrain.length; i++) if (terrain[i] === CONFIG.T_FORD) fords.push(i);
  assert.ok(fords.length && g.hasFords(), 'seed 1 has fords');
  const f = fords.find((i) => walk[i]); assert.ok(f != null, 'a ford is walkable in summer');
  assert.equal(g.floodOn(5), false, 'no flood in the first spring: the opening is never cut');
  assert.equal(g.floodOn(Y + 1), true); assert.equal(g.floodOn(Y + L + 1), false); assert.equal(g.floodOn(Y + S.len + 1), false);
  assert.equal(g.floodIn(), Y); g.seasonT = Y + L + 5; assert.equal(g.floodIn(), 2 * Y - g.seasonT);
  // the thaw is warned in winter's last SEASON.flood.warn seconds
  g.seasonT = Y - S.flood.warn - 0.5; g.updateSeason(1);
  assert.ok(g.events.some((m) => /^The thaw comes/.test(m.text)), 'the thaw is warned');
  const fx = f % W, fy = (f / W) | 0, on = g.addUnit('footman', PLAYER, fx + 0.5, fy + 0.5);
  on.pathGoal = [fx + 6.5, fy + 0.5]; on.path = [[fx + 6.5, fy + 0.5]];
  const by = g.addUnit('footman', PLAYER, fx + 0.5, fy + 0.5); by.x = fx + 0.5; by.y = fy + 0.5;
  // (the second man is placed off the river with a planned way over the ford)
  const land = g.nearestWalkable(fx, fy, 12); const dry = (() => { for (let r = 1; r < 12; r++) for (let y = fy - r; y <= fy + r; y++) for (let x = fx - r; x <= fx + r; x++) { const i = y * W + x; if (x >= 0 && y >= 0 && x < W && y < g.H && walk[i] && terrain[i] !== CONFIG.T_FORD) return [x, y]; } })();
  assert.ok(land && dry); by.x = dry[0] + 0.5; by.y = dry[1] + 0.5; by.path = [[dry[0] + 0.5, dry[1] + 0.5], [fx + 0.5, fy + 0.5], [fx + 5.5, fy + 0.5]]; by.task = { type: 'move', x: fx + 5.5, y: fy + 0.5 };
  g.seasonT = Y - 0.5; g.updateSeason(1);
  assert.equal(g.fordShut, true); assert.equal(g.seasonKey(), 'spring'); assert.equal(g.seasonYear(), 2);
  assert.ok(fords.every((i) => !walk[i]), 'every ford is water while the flood lasts');
  assert.notEqual(terrain[Math.floor(on.y) * W + Math.floor(on.x)], CONFIG.T_FORD, 'the man on the ford waded to a bank');
  assert.ok(walk[Math.floor(on.y) * W + Math.floor(on.x)], 'onto walkable ground'); assert.deepEqual(on.path, []);
  assert.equal(by.path.length, 1, 'the man meaning to cross halts before the ford');
  assert.ok(g.events.some((m) => /^Spring floods: the river is over the fords for 60 s/.test(m.text) && /2 of yours halt/.test(m.text)));
  assert.ok(g.findPath(fx, fy, fx, fy) === null || !walk[f], 'a flooded ford is no goal one can stand on');
  assert.match(seasonText(g, g.players[PLAYER]).tip, /fords are flooded/);
  { const w = { id: g.nid(), from: -1, to: -1, n: 1, team: -1, x: dry[0] + 0.5, y: dry[1] + 0.5, path: [[fx + 0.5, fy + 0.5], [fx + 5.5, fy + 0.5]], face: 1 }; g.wanderers.push(w);
    g.updateWanderers(1); assert.deepEqual([w.x, w.y, w.path.length], [dry[0] + 0.5, dry[1] + 0.5, 2], 'folk on the road wait at the bank'); g.wanderers = g.wanderers.filter((o) => o !== w); }
  // saved: a load lays the fords as water again from the saved clock
  const hs = new Game({ seed: 1, houses: 3, ai: false, size: MAP_SIZES.small }); hs.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.equal(hs.fordShut, true); assert.ok(fords.every((i) => !hs.walk[i]));
  // the waters fall
  g.seasonT = Y + L - 0.5; g.updateSeason(1);
  assert.equal(g.fordShut, false); assert.ok(walk[f], 'the ford opens again'); assert.ok(g.events.some((m) => /^The spring waters fall/.test(m.text)));
  // climates: a desert flood is short, the north's long
  g.biome = 'desert'; assert.equal(g.floodLen(), S.climate.desert.flood); g.biome = 'winter'; assert.equal(g.floodLen(), S.climate.winter.flood);
  // reset: a new match starts dry
  hs.reset({ seed: 1, houses: 3, ai: false, size: MAP_SIZES.small }); assert.equal(hs.fordShut, false); assert.ok(hs.walk[f]);
  // the tutorial's year waits: no flood
  const t = new Game({ seed: 1, houses: 3, ai: false, tutorial: true }); t.seasonT = Y + 1; assert.equal(t.floodOn(), false);
});
test('winter in the field (T81): a host far from home wears down to the floor, home, inside or hired it does not; rivals read the season for war and peace', () => {
  const S = CONFIG.SEASON, F = S.field, g = new Game({ seed: 8, houses: 3, ai: false, size: MAP_SIZES.small });
  g.biome = 'temperate';
  const seat = g.seatOf(PLAYER);
  // find a spot far from every place of the house
  let spot = null;
  for (let y = 5; y < g.H - 5 && !spot; y += 3) for (let x = 5; x < g.W - 5 && !spot; x += 3) if (!g.homeOf(PLAYER).some((h) => Math.hypot(h.x - x, h.y - y) < F.r + 10)) spot = [x, y];
  assert.ok(spot, 'a spot far from home');
  const out = g.addUnit('footman', PLAYER, spot[0], spot[1]), home = g.addUnit('footman', PLAYER, seat.x + 3, seat.y + 4);
  const hired = g.addUnit('footman', PLAYER, spot[0] + 1, spot[1]); hired.merc = 'lances';
  const serf = g.addUnit('serf', PLAYER, spot[0], spot[1] + 1);
  // not in summer
  g.seasonT = S.len + 1; g.updateSeason(1); assert.equal(out.hp, out.maxHp); assert.ok(!out.cold);
  // winter: once a second, chill times hurt of full health
  g.seasonT = 3 * S.len + 1.5; g.updateSeason(1);
  assert.equal(out.cold, true); assert.ok(Math.abs(out.hp - out.maxHp * (1 - F.hurt * g.climate().chill)) < 1e-6, `worn: ${out.hp}`);
  assert.ok(!home.cold && home.hp === home.maxHp, 'at home he is warm'); assert.ok(!hired.cold && hired.hp === hired.maxHp, 'a company has its tents');
  assert.ok(!serf.cold && serf.hp === serf.maxHp, 'serfs are not a host');
  // a half-second step that crosses no whole second does nothing; it never goes below the floor
  const h1 = out.hp; g.seasonT = 3 * S.len + 2.1; g.updateSeason(0.3); assert.equal(out.hp, h1);
  out.hp = out.maxHp * (F.floor + 0.001); for (let i = 0; i < 10; i++) g.updateSeason(1);
  assert.equal(g.seasonKey(), 'winter'); assert.ok(Math.abs(out.hp - out.maxHp * F.floor) < 1e-6, `never below the floor: ${out.hp}`);
  // spring clears the mark; a building raised beside him shelters him next winter
  g.seasonT = 4 * S.len - 0.5; g.updateSeason(1); assert.equal(g.seasonKey(), 'spring'); assert.ok(!out.cold);
  g.seasonT = 7 * S.len + 1.5; g.updateSeason(1); assert.equal(out.cold, true);
  g.addBuilding('tower', PLAYER, Math.round(out.x) + 4, Math.round(out.y), true); g.seasonT += 1; g.updateSeason(1); assert.ok(!out.cold, 'a tower of his house beside him');
  // inside a building he is warm
  out.inside = 1; g.seasonT += 1; g.updateSeason(1); assert.ok(!out.cold); out.inside = 0;
  // a desert winter is mild: no cold
  g.biome = 'desert'; const d = g.addUnit('footman', PLAYER, spot[0], spot[1] + 2); g.seasonT += 1; g.updateSeason(1); assert.ok(!d.cold && d.hp === d.maxHp);
  g.biome = 'temperate';
  // the mark is saved with the unit; reset starts warm
  const hs = new Game({ seed: 8, houses: 3, ai: false, size: MAP_SIZES.small }); hs.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.equal(hs.byId.get(d.id).cold, d.cold);
  // rivals: a war opened from late autumn to winter asks SEASON.war.damp more, unless far stronger; at war winter tires them
  const r = 1, b = 2; g._stance = {};
  g.seasonT = S.len + 5; const sum = stance(g, r, b); g._stance = {};
  g.seasonT = 3 * S.len - S.war.lead + 1; const lateAut = stance(g, r, b); g._stance = {};
  const strong = dip_strength(g, r) >= dip_strength(g, b) * S.war.strong;
  assert.ok(strong ? lateAut.war === sum.war : Math.abs(sum.war - lateAut.war - S.war.damp) < 1e-9, `late autumn damps war (${sum.war} -> ${lateAut.war})`);
  if (!strong) assert.ok(lateAut.reasons.some((x) => /winter is no time to march/.test(x.text)));
  g.seasonT = 2 * S.len + 5; g._stance = {}; assert.equal(stance(g, r, b).war, sum.war, 'early autumn: no damp');
  g.setRelation(r, b, 'war'); g.seasonT = S.len + 5; g._stance = {}; const ws = stance(g, r, b);
  g.seasonT = 3 * S.len + 5; g._stance = {}; const ww = stance(g, r, b);
  assert.ok(ww.weariness >= Math.min(1, ws.weariness + S.war.tire) - 1e-9 && ww.reasons.some((x) => /drags into winter/.test(x.text)));
  g.players[r].hungry = true; g._stance = {}; const wh = stance(g, r, b);
  assert.ok(wh.weariness >= Math.min(1, ws.weariness + S.war.hungry) - 1e-9 && wh.reasons.some((x) => /stores are bare/.test(x.text)));
  // the card and the season tip say so
  const uis = readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8');
  assert.ok(uis.includes('this.coldLine(u)'));
  out.cold = true; g.seasonT = 3 * S.len + 5; assert.match(seasonText(g, g.players[PLAYER]).tip, /wear down in the cold/);
  const rd = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  assert.ok(rd.includes(`more than ${F.r} tiles`) && rd.includes(`${Math.round(F.floor * 100)}%`), 'README names the cold');
});
test('a retreat to a keep on the board\'s edge stays on the board (T-157): a slot past the edge is the edge, and nobody freezes off the map', () => {
  const g = new Game({ seed: 8, houses: 3, ai: false, size: MAP_SIZES.small }), H = g.H, W = g.W;
  const keep = g.addBuilding('keep', PLAYER, 40, H - 5, true); g.recomputeWalk();
  const us = [0, 1, 2, 3, 4, 5].map((i) => g.addUnit('footman', PLAYER, 38 + i, H - 20));
  g.cmdRetreat(us);
  for (const u of us) assert.ok(u.pathGoal[1] <= H - 0.5 && u.pathGoal[0] <= W - 0.5, `goal on the board: ${u.pathGoal}`);
  for (let i = 0; i < 400; i++) g.tick(0.1);
  for (const u of us) { assert.ok(u.y < H && u.x < W && u.y >= 0, `on the board: ${u.x.toFixed(1)},${u.y.toFixed(1)}`); assert.ok(Number.isFinite(u.x) && Number.isFinite(u.y)); }
  assert.ok(us.every((u) => Math.hypot(u.x - keep.x, u.y - keep.y) < 9), 'they reached the keep');
  // the walk never turns NaN off the terrain grid
  const lost = g.addUnit('footman', PLAYER, 30, 30); lost.y = H + 0.4; lost.path = [[30.5, H - 1.5]]; lost.task = { type: 'move' }; g.follow(lost, 0.1);
  assert.ok(Number.isFinite(lost.y) && lost.y < H + 0.4, 'walks back onto the board');
});
test('field camps (T83): a band makes camp in the field; it rises, shelters from the cold, mends the idle, is struck when left and burnt by a foe; saved; rivals camp a cold host', () => {
  const C = CONFIG.CAMP, S = CONFIG.SEASON, F = S.field, g = new Game({ seed: 8, houses: 3, ai: false, size: MAP_SIZES.small });
  g.biome = 'temperate';
  let spot = null;
  for (let y = 8; y < g.H - 8 && !spot; y += 3) for (let x = 8; x < g.W - 8 && !spot; x += 3) {
    if (g.homeOf(PLAYER).some((h) => Math.hypot(h.x - x, h.y - y) < F.r + 12)) continue;
    if (g.players.some((p) => p.team !== PLAYER && g.homeOf(p.team).some((h) => Math.hypot(h.x - x, h.y - y) < 25))) continue;
    if ([0, 1, 2, 3].every((i) => g.walk[(y) * g.W + x + i])) spot = [x + 0.5, y + 0.5];
  }
  assert.ok(spot, 'a spot far from every house');
  const p = g.players[PLAYER]; p.wood = 500;
  const two = [0, 1].map((i) => g.addUnit('footman', PLAYER, spot[0] + i, spot[1]));
  assert.match(g.campWhy(PLAYER, two), /needs 3 fighters/);
  const serf = g.addUnit('serf', PLAYER, spot[0], spot[1] + 1);
  assert.match(g.campWhy(PLAYER, [serf]), /Only soldiers/);
  const band = [...two, g.addUnit('bowman', PLAYER, spot[0] + 2, spot[1])];
  const seat = g.seatOf(PLAYER), homeBand = [0, 1, 2].map((i) => g.addUnit('footman', PLAYER, seat.x + 4 + i, seat.y + 4));
  assert.match(g.campWhy(PLAYER, homeBand), /Too near your own/);
  p.wood = 10; assert.match(g.campWhy(PLAYER, band), /Not enough/); p.wood = 500;
  assert.equal(g.campWhy(PLAYER, band), null);
  // made by intent, paid for
  assert.ok(g.applyIntent({ team: PLAYER, type: 'camp', ids: band.map((u) => u.id) }));
  assert.equal(g.camps.length, 1); assert.equal(p.wood, 500 - C.cost.wood);
  const c = g.camps[0]; assert.equal(c.team, PLAYER); assert.equal(c.built, 0);
  assert.match(g.campWhy(PLAYER, band), new RegExp(`within ${C.gap} tiles`), 'one camp a spot');
  // it rises while they stand by it, and shelters nobody until it stands
  g.seasonT = 3 * S.len + 1.5; g.updateSeason(1); assert.ok(band[0].cold, 'cold while the tents rise');
  for (let i = 0; i < C.raise * 10 + 2; i++) g.updateCamps(0.1);
  assert.equal(c.built, 1);
  g.seasonT = 3 * S.len + 3.5; const hp0 = band[0].hp; g.updateSeason(1);
  assert.ok(!band[0].cold, 'sheltered in camp'); assert.equal(band[0].hp, hp0, 'no wear in camp');
  assert.equal(g.campOf(band[0]), c);
  // a soldier out of reach of it still freezes
  const far = g.addUnit('footman', PLAYER, spot[0] + C.r + 3, spot[1]); g.seasonT = 3 * S.len + 4.5; g.updateSeason(1); assert.ok(far.cold);
  // idle mend once quiet
  band[1].hp = band[1].maxHp / 2; band[1].engagedT = null; band[1].task = { type: 'idle' };
  g.updateCamps(1); assert.ok(Math.abs(band[1].hp - (band[1].maxHp / 2 + C.heal)) < 1e-9, 'mends in camp');
  band[1].engagedT = g.time; const h2 = band[1].hp; g.updateCamps(1); assert.equal(band[1].hp, h2, 'not fresh from a fight');
  // saved and restored with the game
  const g2 = new Game({ seed: 8, houses: 3, ai: false, size: MAP_SIZES.small }).restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.equal(g2.camps.length, 1); assert.equal(g2.camps[0].built, 1); assert.equal(g2.nextCamp, g.nextCamp);
  g2.reset({ seed: 3, houses: 3, ai: false }); assert.equal(g2.camps.length, 0, 'a new match has no camps');
  // a foe burns it once it stands empty
  const r = 1; g.setRelation(PLAYER, r, 'war');
  for (const u of [...band, far]) { u.x = spot[0] + 30; u.y = spot[1]; g.ugMove(u); }
  const foe = g.addUnit('footman', r, c.x + 1, c.y);
  g.updateCamps(0.1); assert.equal(g.camps.length, 0, 'burnt');
  assert.ok(g.letters !== undefined);
  // struck when left alone
  for (const u of band) { u.x = spot[0] + (band.indexOf(u)); u.y = spot[1]; g.ugMove(u); }
  foe.hp = 0; g.cleanup(); band[1].engagedT = null;
  assert.ok(g.makeCamp(PLAYER, band)); for (const u of band) { u.x += 30; g.ugMove(u); }
  for (let i = 0; i < C.keep - 1; i++) g.updateCamps(1); assert.equal(g.camps.length, 1);
  g.updateCamps(1.5); assert.equal(g.camps.length, 0, 'struck');
  // rivals camp a cold host in winter
  const rb = [0, 1, 2].map((i) => g.addUnit('footman', 2, spot[0] + i, spot[1] + 4));
  g.players[2].wood = 300; g.seasonT = 3 * S.len + 6.5; g.updateSeason(1);
  assert.ok(rb.every((u) => u.cold));
  aiMakeCamps(g, 2); assert.equal(g.camps.filter((x) => x.team === 2).length, 1, 'a rival makes camp');
  g.seasonT = S.len + 5; g.camps = []; aiMakeCamps(g, 2); assert.equal(g.camps.length, 0, 'not outside winter');
  // the card and the button are wired
  const uis = readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8');
  assert.ok(uis.includes('this.campBtn(us)') && uis.includes('this.campLine(u)'));
  const art = readFileSync(new URL('../ARTREQUIREMENTS.md', import.meta.url), 'utf8'); assert.ok(art.includes('Priority 45'), 'the camp art is requested');
});
test('a house whose ground is gathered bare reaches for timber (T-164): with nothing left to gather on its ground it raises a drop-off by the nearest stand off it, with every idle hand', () => {
  const g = new Game({ seed: 8, houses: 3, ai: false, size: MAP_SIZES.small }), team = 1, p = g.players[team], seat = g.seatOf(team);
  const serfs = g.units.filter((u) => u.team === team && u.kind === 'serf');
  for (const u of serfs) u.task = { type: 'idle' };
  p.wood = 400; p.gold = 200; p.food = 0;
  assert.equal(reachForWork(g, team, p, seat, serfs, 100), false, 'work on its ground: nothing to do');
  for (const n of g.resources) if (['wood', 'food', 'gold'].includes(CONFIG.NODE_RES[n.kind]) && g.ruled(team, n.x + 0.5, n.y + 0.5)) n.amount = 0;
  assert.equal(g.nearestNode(seat.x, seat.y, 'wood', 1e9, team), null, 'its ground is bare');
  const n0 = g.buildings.length;
  assert.ok(reachForWork(g, team, p, seat, serfs, 100), 'reaches out');
  const site = g.buildings[n0]; assert.ok(['mill', 'warehouse', 'market'].includes(site.kind) && site.built < 1 && site.team === team);
  const tree = g.nearestNode(seat.x, seat.y, 'wood', 60);
  assert.ok(Math.hypot(site.x - tree.x, site.y - tree.y) < 10, 'beside the nearest stand');
  assert.ok(serfs.every((u) => u.task.type === 'build' && u.task.targetId === site.id), 'every idle hand raises it');
  for (const u of serfs) u.task = { type: 'idle' };
  assert.equal(reachForWork(g, team, p, seat, serfs, 110), false, 'once every 30 s, and not while a site rises');
  site.built = 1; site.hp = site.maxHp; g.recomputeWalk();
  assert.ok(g.nearestNode(seat.x, seat.y, 'wood', 1e9, team), 'the stand is now its ground');
});

test('the message log (T88): every message of the house is kept, the last MSG_KEEP, newest first, by kind; an alarm points where it happened; news only where the house sees; unread counts the loud ones', () => {
  const g = new Game({ seed: 8, houses: 3, ai: false, size: MAP_SIZES.small });
  const log = [];
  for (const ev of g.events.splice(0)) noteMsg(log, g, PLAYER, ev);
  assert.equal(log.length, 1, 'the opening line is kept'); assert.equal(log[0].kind, 'info');
  // an attack on the home village: the game gives the spot, the log keeps it
  const home = g.villages.find((v) => v.owner === PLAYER), foe = g.units.find((u) => u.team === 1);
  g.time = 30; g.alertPlayer(home, 1);
  const ev = g.events.find((e) => /under attack/.test(e.text)); assert.ok(ev && ev.at, 'the alarm carries its spot');
  for (const e of g.events.splice(0)) noteMsg(log, g, PLAYER, e);
  const m = log.find((x) => /under attack/.test(x.text));
  assert.equal(m.kind, 'bad'); assert.deepEqual(m.at, { x: home.x, y: home.y });
  // a line that names a village the house knows points there; one it has never seen does not
  const far = g.villages.filter((v) => v.owner !== PLAYER && !g.wasSeen(PLAYER, v.x, v.y))[0];
  assert.ok(far, 'an unseen village');
  assert.deepEqual(msgSpot(g, PLAYER, { team: PLAYER, text: `Folk of ${home.name} grumble.` }), { x: home.x, y: home.y });
  assert.equal(msgSpot(g, PLAYER, { team: -1, text: `${far.name} is taken.` }), null, 'fog-honest: an unseen village gives no spot');
  assert.equal(msgSpot(g, PLAYER, { team: -1, text: 'A king falls.', at: { x: far.x, y: far.y } }), null, 'nor news where the house cannot see');
  assert.equal(msgSpot(g, PLAYER, { team: PLAYER, text: `${home.name}x is a different name.` }), null, 'whole names only');
  // news of the valley is kept in full as news
  noteMsg(log, g, PLAYER, { t: 40, team: -1, text: 'Wessex and Sassan swear an alliance. The valley watches.', kind: 'info' });
  assert.equal(log[log.length - 1].kind, 'news'); assert.match(log[log.length - 1].text, /The valley watches/);
  // a repeat at once is counted on its line
  noteMsg(log, g, PLAYER, { t: 41, team: PLAYER, text: 'Your Barracks is under attack!', kind: 'bad' });
  noteMsg(log, g, PLAYER, { t: 43, team: PLAYER, text: 'Your Barracks is under attack!', kind: 'bad' });
  assert.equal(log[log.length - 1].n, 2);
  // filters and order
  assert.deepEqual(msgRows(log, 'alarm').map((x) => x.kind), ['bad', 'bad']);
  assert.equal(msgRows(log, 'news').length, 1); assert.equal(msgRows(log, 'all')[0], log[log.length - 1], 'newest first');
  assert.equal(MSG_FILTERS[0].id, 'all');
  // unread counts alarms and warnings after the last read
  assert.equal(unreadMsgs(log, 0), 2); assert.equal(unreadMsgs(log, log[log.length - 1].id), 0);
  noteMsg(log, g, PLAYER, { t: 50, team: PLAYER, text: 'Winter comes.', kind: 'warn' });
  assert.equal(unreadMsgs(log, log[log.length - 2].id), 1);
  // at most MSG_KEEP
  for (let i = 0; i < MSG_KEEP + 10; i++) noteMsg(log, g, PLAYER, { t: 100 + i * 10, team: PLAYER, text: `Line ${i}.`, kind: 'info' });
  assert.equal(log.length, MSG_KEEP); assert.equal(log[log.length - 1].text, `Line ${MSG_KEEP + 9}.`);
  assert.equal(msgClock(125.7), '2:05');
  // the sim is untouched: the spot is only added to the event, nothing is saved
  assert.ok(!('msgLog' in g));
});

test('save slots and save to file (T89): five named slots and the autosave, a note per slot, a full store refused with the slot kept, a file round-trip, other versions and damaged saves refused before restore (T-173)', () => {
  const mem = new Map(); let quota = Infinity;
  const ls = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { if (String(v).length > quota) { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; } mem.set(k, String(v)); }, removeItem: (k) => mem.delete(k) };
  const had = Object.getOwnPropertyDescriptor(globalThis, 'localStorage'); Object.defineProperty(globalThis, 'localStorage', { value: ls, configurable: true });
  try {
    assert.equal(SAVE.MANUAL.length, 5); assert.equal(SAVE.MANUAL[0], 'manual', 'slot 1 keeps the old key: a save made before T89 still loads');
    assert.deepEqual(SAVE.SLOTS, ['auto', ...SAVE.MANUAL]); assert.equal(SAVE.slotLabel('slot3'), 'Slot 3'); assert.equal(SAVE.slotLabel('auto'), 'Autosave');
    const g = new Game({ seed: 8, houses: 3, ai: false, size: MAP_SIZES.small, people: 'scottish' }); g.time = 23 * 60 + 5;
    const data = JSON.parse(JSON.stringify(g.serialize()));
    assert.equal(SAVE.checkSave(data), null, 'a save of this game passes');
    // a slot keeps the save and a note the menu reads without parsing the match
    assert.equal(SAVE.freeSlot(), 'manual');
    assert.ok(SAVE.writeSave('slot2', data).ok);
    const info = SAVE.saveInfo('slot2'); assert.equal(info.minutes, 23); assert.equal(info.house, 'Clan MacAlpin'); assert.equal(info.people, 'Scottish'); assert.equal(info.houses, 3);
    assert.ok(mem.has('auld-world.savemeta.slot2'));
    assert.equal(SAVE.readSave('slot2').seed, 8);
    // a save made before T89 (no note) still shows: the note is written on first look
    mem.set('auld-world.save.manual', JSON.stringify(data)); assert.equal(SAVE.saveInfo('manual').house, 'Clan MacAlpin'); assert.ok(mem.has('auld-world.savemeta.manual'));
    assert.equal(SAVE.freeSlot(), 'slot3', 'the first empty slot');
    // the last slot used is remembered for F5/F9; anything else falls back to slot 1
    assert.equal(SAVE.lastSlot(), 'manual'); SAVE.setLastSlot('slot2'); assert.equal(SAVE.lastSlot(), 'slot2'); SAVE.setLastSlot('auto'); assert.equal(SAVE.lastSlot(), 'slot2', 'the autosave is never the F5 slot');
    // a full store is refused with a reason, and the slot keeps its earlier save
    quota = 1000; const r = SAVE.writeSave('slot2', { ...data, time: 99 }); quota = Infinity;
    assert.equal(r.ok, false); assert.ok(r.full); assert.match(r.why, /full/); assert.equal(SAVE.readSave('slot2').time, data.time);
    // deleting empties the slot and its note
    SAVE.clearSave('slot2'); assert.equal(SAVE.saveInfo('slot2'), null); assert.ok(!mem.has('auld-world.savemeta.slot2'));
    // a file: marked as ours, named after the house and minute, read back whole
    const text = SAVE.fileText(data); assert.match(text, /"kind":"auld-world-save"/);
    assert.equal(SAVE.fileName(data, Date.UTC(2026, 11, 15)), 'auld-world-macalpin-23min-2026-12-15.json');
    const back = SAVE.parseFile(text); assert.ok(back.data && !back.why); assert.ok(!('kind' in back.data));
    const h = new Game({ seed: 1, houses: 4, ai: false }); h.restore(back.data); assert.equal(h.seed, 8); assert.equal(h.houses, 3); assert.equal(Math.floor(h.time), 23 * 60 + 5);
    // refusals, each with a reason, before Game.restore is reached
    assert.match(SAVE.parseFile('not json').why, /not JSON/);
    assert.match(SAVE.parseFile(JSON.stringify({ kind: 'other-game', v: 1 })).why, /not an Auld World save/);
    assert.match(SAVE.checkSave({ ...data, v: 2 }), /different version.*v2/);
    assert.match(SAVE.checkSave([]), /not an Auld World save/);
    const noSeen = { ...data }; delete noSeen.seen; assert.match(SAVE.checkSave(noSeen), /damaged \(no seen\)/);
    assert.match(SAVE.checkSave({ ...data, houses: 5 }), /houses do not add up/);
    // T-173: without the check, restore() throws after reset() and the match in progress is wiped
    const live = new Game({ seed: 4, houses: 3, ai: false }); assert.throws(() => live.restore(noSeen)); assert.notEqual(live.seed, 4, 'what restore alone does to a damaged save: the check must come first');
  } finally { if (had) Object.defineProperty(globalThis, 'localStorage', had); else delete globalThis.localStorage; }
});
test('field camps, slice 2 (T83): rivals pitch a siege camp before a foe at war in any season and strike camp out of winter with no foe before it; the player strikes by order for half the timber', () => {
  const C = CONFIG.CAMP, S = CONFIG.SEASON, g = new Game({ seed: 8, houses: 3, ai: false, size: MAP_SIZES.small });
  const foeSeat = g.seatOf(1), p2 = g.players[2]; p2.wood = 300;
  const band = [0, 1, 2].map((i) => g.addUnit('footman', 2, foeSeat.x + 9 + i * 0.8, foeSeat.y + 9));
  g.seasonT = S.len + 5;   // summer: no cold
  aiMakeCamps(g, 2); assert.equal(g.camps.length, 0, 'at peace: no siege camp');
  g.setRelation(2, 1, 'war');
  assert.ok(g.siegeOf(2, band[0].x, band[0].y), 'a foe building within reach');
  assert.equal(g.campWhy(2, band), null, g.campWhy(2, band));
  aiMakeCamps(g, 2); assert.equal(g.camps.length, 1, 'a siege camp in summer'); assert.equal(p2.wood, 300 - C.cost.wood);
  const c = g.camps[0]; for (let i = 0; i < C.raise * 10 + 2; i++) g.updateCamps(0.1); assert.equal(c.built, 1);
  aiMakeCamps(g, 2); assert.equal(g.camps.length, 1, 'kept while the siege lasts');
  // peace: no foe before it, out of winter: struck, half the timber back
  g.setRelation(2, 1, 'peace'); const w = p2.wood;
  aiMakeCamps(g, 2); assert.equal(g.camps.length, 0, 'struck: nothing to besiege'); assert.equal(p2.wood, w + Math.floor(C.cost.wood * C.refund));
  // winter quarters stay through winter, and go in spring
  assert.ok(g.makeCamp(2, band)); g.camps[0].built = 1;
  g.seasonT = 3 * S.len + 5; aiMakeCamps(g, 2); assert.equal(g.camps.length, 1, 'kept in winter');
  g.seasonT = 4 * S.len + 5; aiMakeCamps(g, 2); assert.equal(g.camps.length, 0, 'struck in spring');
  // the player's order: only his own camp, refund only when finished
  const pb = [0, 1, 2].map((i) => g.addUnit('footman', PLAYER, foeSeat.x - 9 + i * 0.8, foeSeat.y - 9)); g.players[PLAYER].wood = 100;
  const pc = g.makeCamp(PLAYER, pb); assert.ok(pc);
  assert.equal(g.applyIntent({ team: 2, type: 'strikecamp', id: pc.id }), false, 'not another house\'s camp');
  assert.equal(g.applyIntent({ team: PLAYER, type: 'strikecamp', id: pc.id }), true); assert.equal(g.players[PLAYER].wood, 100 - C.cost.wood, 'still rising: nothing back');
  assert.equal(g.applyIntent({ team: PLAYER, type: 'strikecamp', id: 'x' }), false);
  const uis = readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8'), rs = readFileSync(new URL('../js/render.js', import.meta.url), 'utf8');
  assert.ok(uis.includes("'strikecamp'") && rs.includes('field camps (T83 slice 2)'), 'the button and the minimap mark are wired');
});
test('word of a siege camp (T91): a foe camp first seen before your town is an alarm with a ping, once; the Council war names it; kept as last seen and saved; gone when the ground is seen empty or at peace', () => {
  const C = CONFIG.CAMP, g = new Game({ seed: 8, houses: 3, ai: false, size: MAP_SIZES.small });
  const seat = g.seatOf(PLAYER); g.players[2].wood = 300; g.setRelation(2, PLAYER, 'war');
  const band = [0, 1, 2].map((i) => g.addUnit('footman', 2, seat.x + 10 + i * 0.8, seat.y + 10));
  const c = g.makeCamp(2, band); assert.ok(c, 'the foe makes camp 14 tiles off');
  g.events.length = 0;
  g.vis[PLAYER].fill(0); g.campWord(); assert.equal(Object.keys(g.cmem[PLAYER]).length, 0, 'unseen: no word (fog-honest)');
  g.updateVisibility(true); assert.ok(g.canSee(PLAYER, c.x, c.y), 'the seat sees it');
  g.updateCamps(0.1);
  const n = g.cmem[PLAYER][c.id]; assert.ok(n && n.team === 2 && n.d <= C.siege, 'noted');
  const ev = g.events.filter((e) => e.team === PLAYER && /pitch/.test(e.text));
  assert.equal(ev.length, 1); assert.equal(ev[0].kind, 'bad'); assert.ok(ev[0].ping && ev[0].at, 'an alarm with the spot and a ping');
  assert.match(ev[0].text, /camp before/);
  for (let i = 0; i < 20; i++) g.updateCamps(0.1);
  assert.equal(g.events.filter((e) => /pitch/.test(e.text)).length, 1, 'told once');
  // the Council's war line
  const W = warWords(g, warSides(g).find((w) => w.theirs.includes(2)));
  assert.equal(W.camps.length, 1); assert.ok(W.lines.some((l) => /^Siege camps before /.test(l)), W.lines.join(' | '));
  // saved
  const r = new Game({ seed: 1, houses: 3, ai: false, size: MAP_SIZES.small }).restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.deepEqual(r.cmem[PLAYER], g.cmem[PLAYER]);
  // struck out of sight: still noted; seen empty: gone
  g.camps.length = 0; g.vis[PLAYER].fill(0); g.campWord(); assert.ok(g.cmem[PLAYER][c.id], 'struck unseen: kept as last seen');
  g.updateVisibility(true); g.campWord(); assert.equal(g.cmem[PLAYER][c.id], undefined, 'the ground seen empty');
  // a camp far from any town of yours is no word; peace forgets
  const far = [0, 1, 2].map((i) => g.addUnit('footman', 2, seat.x + 10 + i * 0.8, seat.y + 10)); const c2 = g.makeCamp(2, far); g.updateVisibility(true); g.campWord();
  assert.ok(g.cmem[PLAYER][c2.id]); g.setRelation(2, PLAYER, 'peace'); g.campWord(); assert.equal(Object.keys(g.cmem[PLAYER]).length, 0, 'peace forgets');
  assert.equal(g.campBefore(PLAYER, seat.x + 200, seat.y + 200), null, 'nothing of yours within reach');
  const uis = readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8');
  assert.ok(uis.includes('cmem?.[PLAYER]?.[c.id]') && uis.includes('g.mem?.[PLAYER]?.[at.id]') && !/campLine[\s\S]{0,900}siegeOf\(c\.team, c\.x, c\.y\)\.name/.test(uis), 'T-177: a camp row names only what your eyes saw');
  assert.ok(uis.includes('ev.ping') && readFileSync(new URL('../js/wars.js', import.meta.url), 'utf8').includes('siegeCamps'), 'the ping and the Council line are wired');
  assert.equal(new Game({ seed: 8, houses: 3, ai: false, size: MAP_SIZES.small }).cmem[PLAYER] && Object.keys(new Game({ seed: 8, houses: 3, ai: false, size: MAP_SIZES.small }).cmem[PLAYER]).length, 0, 'reset clears it');
});
test('T-178: a fallen house takes its camps with it and every house forgets them; a strong camp unseen for RELIEF.fresh s holds no rival inside', () => {
  const R = CONFIG.RELIEF, g = new Game({ seed: 8, houses: 3, ai: false, size: MAP_SIZES.small });
  const seat = g.seatOf(PLAYER); g.players[2].wood = 300; g.setRelation(2, PLAYER, 'war');
  const band = [0, 1, 2].map((i) => g.addUnit('footman', 2, seat.x + 10 + i * 0.8, seat.y + 10));
  const c = g.makeCamp(2, band); g.updateVisibility(true); g.campWord(); assert.ok(g.cmem[PLAYER][c.id]); assert.equal(g.cmem[PLAYER][c.id].seen, g.time);
  g.eliminate(2); assert.equal(g.camps.length, 0, 'its camps go with it');
  g.vis[PLAYER].fill(0); g.campWord(); assert.equal(Object.keys(g.cmem[PLAYER]).length, 0, 'forgotten even under fog');
  // staleness: a rival's note of a strong camp last seen long ago keeps nobody in
  const h = new Game({ seed: 8, houses: 3, ai: false, size: MAP_SIZES.small }), s1 = h.seatOf(1), p1 = h.players[1]; h.setRelation(PLAYER, 1, 'war');
  h.cmem[1][7] = { team: PLAYER, x: s1.x + 10, y: s1.y + 10, t: 0, seen: 0, before: 'x', d: 10, built: true, men: 9, pow: 900 };
  h.time = R.fresh + 1; breakSiege(h, 1, p1, s1, h.time); assert.equal(p1.siegeHold ?? null, null, 'stale');
  h.cmem[1][7].seen = h.time; p1.reliefLook = 0; breakSiege(h, 1, p1, s1, h.time); assert.equal(p1.siegeHold, 7, 'fresh');
});
test('T-180: a rival at war with a seatless house hunts its fugitive king instead of standing idle for ever', () => {
  const g = new Game({ seed: 8, houses: 3, ai: true }); const t = 1, seat = g.seatOf(t);
  g.players[0].ai = false; g.players[2].ai = false;
  for (const v of g.villages) if (v.owner === 2) { v.owner = -1; g._vOwn = null; }
  assert.ok(!g.seatOf(2), 'house 2 has lost its seat'); const k = g.kingOf(2); assert.ok(k && !k.inside, 'its king is a fugitive');
  const army = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => g.addUnit('footman', t, seat.x + i * 0.8, seat.y + 5));
  g.setRelation(1, 2, 'war'); g.known[t][2] = true; g.time = 900; g.relSince[1][2] = 0; g.players[t].think = 0; updateAI(g, 0.01);
  assert.equal(g.players[t].planWar, 2, 'the seatless foe is still the target of the war (before T-180: null, and the host stood idle)');
  assert.equal(huntGoal(g, t, 2, seat, army), k, 'the hunt goes to the fugitive king');
  for (const u of army) { u.task = { type: 'idle' }; u.path = []; } for (const v of g.villages) if (v.owner < 0) { v.owner = 0; g._vOwn = null; }
  g.players[t].think = 0; g.time += 5; updateAI(g, 0.01);
  assert.ok(army.some((u) => u.task.type === 'attack' && u.task.targetId === k.id), army.map((u) => u.task.type).join());
});
test('rivals break a siege (T93): a foe camp a rival has seen before its towns is burnt by a sortie when its guard is strong enough, else its men shelter in the keep and the bell rings until it is gone; fog-honest, saved', () => {
  const R = CONFIG.RELIEF, C = CONFIG.CAMP, g = new Game({ seed: 8, houses: 3, ai: false, size: MAP_SIZES.small });
  const seat = g.seatOf(1), p1 = g.players[1]; g.players[PLAYER].wood = 300; g.setRelation(PLAYER, 1, 'war');
  const keep = g.addBuilding('keep', 1, Math.round(seat.x) - 8, Math.round(seat.y) - 2, true); g.recomputeWalk(); assert.ok(keep, 'the rival holds a keep');
  const band = [0, 1, 2].map((i) => g.addUnit('footman', PLAYER, seat.x + 8 + i * 0.8, seat.y + 8));
  const c = g.makeCamp(PLAYER, band); assert.ok(c, 'the player camps before the rival seat');
  // unseen: the rival knows nothing and does nothing
  g.vis[1].fill(0); g.campWord(); assert.equal(Object.keys(g.cmem[1]).length, 0);
  const guard = [0, 1, 2, 3, 4, 5].map((i) => g.addUnit('footman', 1, seat.x - 3 + i * 0.9, seat.y + 4));
  breakSiege(g, 1, p1, seat, g.time); assert.ok(guard.every((u) => u.task.type === 'idle'), 'no word, no sortie');
  g.updateVisibility(true); g.campWord();
  const n = g.cmem[1][c.id]; assert.ok(n, 'seen'); assert.equal(n.men, 3, 'the men last seen by it'); assert.ok(n.pow > 0);
  // six against three: a sortie with attack-move, once a camp each RELIEF.again
  p1.reliefLook = 0; breakSiege(g, 1, p1, seat, g.time);
  assert.ok(guard.every((u) => u.task.type === 'amove' && g.stanceOf(u) === 'aggressive'), guard.map((u) => u.task.type).join());
  assert.equal(p1.sortie[c.id], g.time);
  for (const u of guard) { u.task = { type: 'idle' }; u.path = []; }
  p1.reliefLook = 0; breakSiege(g, 1, p1, seat, g.time); assert.ok(guard.every((u) => u.task.type === 'idle'), 'not again so soon');
  // the sortie burns the camp once its men have gone
  for (const u of band) { u.x += 40; u.y += 40; }
  guard[0].x = c.x + 1; guard[0].y = c.y; g._ug = null; g.updateCamps(0.1); assert.equal(g.camps.length, 0, 'burnt');
  for (const u of band) { u.x -= 40; u.y -= 40; }
  guard[0].x = seat.x - 3; guard[0].y = seat.y + 4; g._ug = null;
  // a strong camp: two guards against six; they shelter in the keep, the bell rings and stays rung while it stands
  for (const u of guard.slice(2)) u.hp = 0;
  for (const u of guard.slice(2)) g.byId.delete(u.id); g.units = g.units.filter((u) => u.hp > 0); g._ug = null; g.cmem[1] = {};
  const more = [0, 1, 2].map((i) => g.addUnit('footman', PLAYER, seat.x + 8 + i * 0.8, seat.y + 9));
  const c2 = g.makeCamp(PLAYER, [...band, ...more]); assert.ok(c2); c2.built = 1;
  g.updateVisibility(true); g.campWord(); assert.equal(g.cmem[1][c2.id].men, 6);
  const serf = g.units.find((u) => u.team === 1 && u.kind === 'serf');
  p1.reliefLook = 0; breakSiege(g, 1, p1, seat, g.time);
  assert.equal(p1.siegeHold, c2.id);
  assert.ok(guard.slice(0, 2).every((u) => u.reliefIn != null && u.task.type === 'enter'), guard.slice(0, 2).map((u) => u.task.type).join());
  assert.ok(Math.hypot(c2.x - seat.x, c2.y - seat.y) <= R.bell && p1.siegeNear, 'at the walls'); assert.ok(p1.bell != null, 'the bell rings for a camp at the walls'); assert.ok(!serf || serf.bellJob || serf.inside || serf.task.type === 'enter');
  townBell(g, 1, p1, seat, g.time + 100); townBell(g, 1, p1, seat, g.time + 200); assert.ok(p1.bell != null, 'kept rung while the camp stands');
  for (let i = 0; i < 40 && !guard.slice(0, 2).every((u) => u.inside); i++) g.tick(0.25);
  assert.ok(guard.slice(0, 2).every((u) => u.inside), "inside the keep " + JSON.stringify(guard.slice(0, 2).map((u) => [u.task, u.x.toFixed(1), u.y.toFixed(1), u.hp, u.inside, g.time.toFixed(1)])) + JSON.stringify([keep.x, keep.y]));
  const r = new Game({ seed: 1, houses: 3, ai: false, size: MAP_SIZES.small }).restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.equal(r.players[1].siegeHold, c2.id); assert.equal(r.byId.get(guard[0].id).reliefIn, guard[0].reliefIn, 'saved');
  // the camp goes and the ground is seen empty: they come out and the bell may fall quiet
  g.camps.length = 0; g.updateVisibility(true); g.campWord(); assert.equal(Object.keys(g.cmem[1]).length, 0, JSON.stringify(g.cmem[1]));
  p1.reliefLook = 0; breakSiege(g, 1, p1, seat, g.time);
  assert.equal(p1.siegeHold, null); assert.ok(guard.slice(0, 2).every((u) => !u.inside && u.reliefIn == null), 'out again');
  assert.ok(R.odds > 1 && R.pull > C.siege, 'a sortie needs the odds; it reaches a camp at siege range');
  // a strong camp further off holds the men in but rings no bell
  for (const u of [...band, ...more]) { u.x += 60; u.y += 60; } g._ug = null;
  const far = { team: PLAYER, x: seat.x + 16, y: seat.y + 12, t: g.time, seen: g.time, before: 'x', d: 16, built: true, men: 9, pow: 900 }; g.cmem[1] = { 99: far };
  p1.reliefLook = 0; townBell(g, 1, p1, seat, g.time); breakSiege(g, 1, p1, seat, g.time); assert.equal(p1.siegeHold, 99); assert.equal(p1.siegeNear, false);
  if (p1.bell != null) { for (let k = 0; k < 4; k++) townBell(g, 1, p1, seat, g.time + 20 * k); } assert.equal(p1.bell, null, 'no bell kept rung for a camp off the walls');
  // a hold lasts RELIEF.hold s at most: the house musters again
  const T0 = g.time; p1.reliefLook = 0; breakSiege(g, 1, p1, seat, T0 + 1); assert.equal(p1.siegeHold, 99);
  far.seen = T0 + R.hold + 6; p1.reliefLook = 0; breakSiege(g, 1, p1, seat, T0 + R.hold + 6); assert.equal(p1.siegeHold, null, 'not for ever');
  // the sheltered count toward a sortie and go out with the rest
  const P = g.powerOf(guard[1]), inK = guard[1];
  if (!inK.inside) { inK.task = { type: 'idle' }; inK.path = []; inK.inside = keep.id; keep.garrison.push(inK.id); } inK.reliefIn = keep.id;
  const out = [0, 1, 2].map((i) => g.addUnit('footman', 1, seat.x - 2 + i, seat.y + 3)); g._ug = null;
  g.cmem[1] = { 97: { team: PLAYER, x: seat.x + 9, y: seat.y + 9, t: g.time, seen: g.time, before: 'x', d: 9, built: true, men: 3, pow: Math.round(3.5 * P / R.odds) } };
  p1.sortie = {}; p1.holdT = {}; p1.reliefLook = 0; breakSiege(g, 1, p1, seat, g.time);
  assert.ok(!inK.inside && inK.reliefIn == null && inK.task.type === 'amove', 'out of the keep and on the sortie'); assert.ok(out.every((u) => u.task.type === 'amove'));
  assert.ok(readFileSync(new URL('../js/ai.js', import.meta.url), 'utf8').includes('breakSiege(game, team, p, seat, t);'), 'the rivals answer each turn');
});
test('a besieged house calls its allies (T94): a rival shut in by a camp too strong to break writes once a camp to each ally; an AI ally at war with the besiegers sends its spare host, the player gets a letter with Go there; saved', () => {
  const g = new Game({ seed: 8, houses: 4, ai: false, size: MAP_SIZES.small }), s1 = g.seatOf(1), s2 = g.seatOf(2), p1 = g.players[1];
  for (const a of [0, 1, 2, 3]) for (const b of [0, 1, 2, 3]) if (a !== b) g.known[a][b] = true;
  g.setRelation(1, 2, 'alliance'); g.setRelation(1, PLAYER, 'alliance'); g.setRelation(3, 1, 'war'); g.setRelation(3, 2, 'war'); g.players[3].wood = 300;
  const band = [0, 1, 2, 3, 4, 5].map((i) => g.addUnit('footman', 3, s1.x + 8 + (i % 3) * 0.8, s1.y + 8 + Math.floor(i / 3)));
  const c = g.makeCamp(3, band); assert.ok(c, 'the besiegers camp'); c.built = 1;
  const guard = [0, 1].map((i) => g.addUnit('footman', 1, s1.x - 3 + i, s1.y + 4));
  const host = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => g.addUnit('footman', 2, s2.x - 4 + i, s2.y + 5)); g._ug = null;
  g.updateVisibility(true); g.campWord(); assert.equal(g.cmem[1][c.id].men, 6);
  const before = g.letters.length;
  p1.reliefLook = 0; breakSiege(g, 1, p1, s1, g.time); assert.equal(p1.siegeHold, c.id, 'too strong: shut in');
  const sent = host.filter((u) => u.task.type === 'amove');
  assert.ok(sent.length >= CONFIG.SIGNAL.min && sent.every((u) => Math.hypot(u.task.x - c.x, u.task.y - c.y) < CONFIG.SIGNAL.r), 'the ally marches on the camp: ' + host.map((u) => u.task.type).join());
  assert.ok(host.length - sent.length >= CONFIG.SIGNAL.keep, 'a home guard kept');
  const mine = g.letters.find((l) => l.kind === 'siege' && l.to === PLAYER);
  assert.ok(mine && mine.at && Math.abs(mine.at.x - c.x) < 0.01 && /siege/.test(mine.text), 'the player is called with the spot');
  assert.ok(g.events.some((e) => e.team === PLAYER && e.at && e.ping && /relief/.test(e.text)), 'in the log with a ping');
  assert.ok(g.shownFlares(PLAYER).some((f) => f.team === 1), 'marked on the player\'s map as an ally\'s signal');
  assert.ok(g.letters.some((l) => l.kind === 'flare' && l.from === 2 && l.state === 'accepted'));
  // once a camp
  const n = g.letters.length; assert.ok(n > before);
  for (const u of host) { u.task = { type: 'idle' }; u.path = []; }
  p1.reliefLook = 0; breakSiege(g, 1, p1, s1, g.time + 6); assert.equal(g.letters.length, n, 'not called again: ' + JSON.stringify(g.letters.slice(0, 3))); assert.ok(host.every((u) => u.task.type === 'idle'));
  const r = new Game({ seed: 1, houses: 4, ai: false, size: MAP_SIZES.small }).restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.ok(r.players[1].siegeCall[c.id] != null && r.letters.find((l) => l.kind === 'siege').at, 'saved');
  // an ally not at war with the besiegers will not come, and says why
  const h = new Game({ seed: 8, houses: 4, ai: false, size: MAP_SIZES.small });
  for (const a of [0, 1, 2, 3]) for (const b of [0, 1, 2, 3]) if (a !== b) h.known[a][b] = true;
  h.setRelation(1, 2, 'alliance'); h.setRelation(3, 1, 'war');
  const hh = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => h.addUnit('footman', 2, h.seatOf(2).x - 4 + i, h.seatOf(2).y + 5)); h._ug = null;
  const ans = h.callRelief(1, { team: 3, x: s1.x + 8, y: s1.y + 8, before: 'your keep' });
  assert.equal(ans.length, 0); assert.ok(hh.every((u) => u.task.type === 'idle'));
  assert.ok(h.letters.some((l) => l.kind === 'flare' && l.from === 2 && l.state === 'declined' && /not at war/.test(l.text)), JSON.stringify(h.letters));
  assert.ok(readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8').includes('l.at ? `<button class="lgo" data-act="bgo"') && readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8').includes('data-act="campcall"'), 'Go there on the letter; T-181 Call allies on the player\'s siege camp row');
});

test('allies that come unbidden (T95): an AI ally whose own eyes see a foe camp before a friend\'s town sends its spare host unasked, once a camp; an ally called to a siege who could come and did not is remembered; saved', () => {
  const setup = () => {
    const g = new Game({ seed: 8, houses: 4, ai: false, size: MAP_SIZES.small });
    for (const a of [0, 1, 2, 3]) for (const b of [0, 1, 2, 3]) if (a !== b) g.known[a][b] = true;
    g.setRelation(1, 2, 'alliance'); g.setRelation(1, PLAYER, 'alliance'); g.setRelation(2, PLAYER, 'alliance'); g.setRelation(3, 1, 'war'); g.setRelation(3, 2, 'war'); g.players[3].wood = 300;
    return g;
  };
  const g = setup(), s1 = g.seatOf(1), s2 = g.seatOf(2), p2 = g.players[2];
  const band = [0, 1, 2, 3, 4, 5].map((i) => g.addUnit('footman', 3, s1.x + 8 + (i % 3) * 0.8, s1.y + 8 + Math.floor(i / 3)));
  const c = g.makeCamp(3, band); assert.ok(c); c.built = 1;
  const host = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => g.addUnit('footman', 2, s2.x - 4 + i, s2.y + 5)); g._ug = null;
  g.updateVisibility(true);
  assert.ok(g.canSee(2, c.x, c.y) && !g._ownVis[2][Math.floor(c.y) * g.W + Math.floor(c.x)], 'T98: house 2 sees the camp through its ally 1\'s eyes, not its own');
  { g.setRelation(1, 2, 'peace'); g.setRelation(2, PLAYER, 'peace'); g.updateVisibility(true); assert.equal(g.canSee(2, c.x, c.y), false, 'unallied, house 2 has not seen it');
    g.setRelation(2, PLAYER, 'alliance'); g.setRelation(1, 2, 'alliance'); p2.unbidLook = g.time + 1; }
  const eye = g.addUnit('scout', 2, c.x - 3, c.y - 3); g._ug = null; g.updateVisibility(true); assert.ok(g.canSee(2, c.x, c.y));
  const op = g.opinion[1][2], n0 = g.letters.length;
  assert.equal(comeUnbidden(g, 2, p2, s2, g.time), null, 'not before its next look');
  p2.unbidLook = 0; assert.equal(comeUnbidden(g, 2, p2, s2, g.time), c.id, 'it comes');
  const sent = host.filter((u) => u.task.type === 'amove');
  assert.ok(sent.length >= SIGNAL.min && sent.every((u) => Math.hypot(u.task.x - c.x, u.task.y - c.y) < SIGNAL.r), 'marches on the camp');
  assert.ok(host.length - sent.length >= SIGNAL.keep, 'a home guard kept');
  assert.ok(g.opinion[1][2] > op && g.whyOp['1>2'][0].why === 'came unbidden to break a siege', 'the friend is grateful');
  const l = g.letters.find((x) => x.kind === 'flare' && x.from === 2 && x.to === 1); assert.ok(l && l.at && /unasked/.test(l.text) && g.letters.length > n0, 'and written to');
  for (const u of host) { u.task = { type: 'idle' }; u.path = []; }
  p2.unbidLook = 0; assert.equal(comeUnbidden(g, 2, p2, s2, g.time + 20), null, 'once a camp'); assert.ok(host.every((u) => u.task.type === 'idle'));
  const r = new Game({ seed: 1, houses: 4, ai: false, size: MAP_SIZES.small }).restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.ok(r.players[2].unbid[c.id] != null, 'saved');
  // a siege it was already called to is the call's to answer (T94), not again unasked; one shut in itself does not come
  const h = setup(), hs1 = h.seatOf(1), hs2 = h.seatOf(2), hp2 = h.players[2];
  const hb = [0, 1, 2, 3, 4, 5].map((i) => h.addUnit('footman', 3, hs1.x + 8 + (i % 3) * 0.8, hs1.y + 8 + Math.floor(i / 3)));
  const hc = h.makeCamp(3, hb); hc.built = 1;
  const hh = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => h.addUnit('footman', 2, hs2.x - 4 + i, hs2.y + 5)); h.addUnit('scout', 2, hc.x - 3, hc.y - 3); h._ug = null; h.updateVisibility(true);
  h.players[1].siegeCall = { [hc.id]: 0 }; assert.equal(comeUnbidden(h, 2, hp2, hs2, h.time), null, 'already called');
  h.players[1].siegeCall = {}; hp2.siegeHold = 99; hp2.unbidLook = 0; assert.equal(comeUnbidden(h, 2, hp2, hs2, h.time), null, 'shut in itself');
  hp2.siegeHold = null; hp2.unbidLook = 0; assert.equal(comeUnbidden(h, 2, hp2, hs2, h.time), hc.id); assert.ok(hh.some((u) => u.task.type === 'amove'));
  // a camp before the player's own town: the player hears it in the log with the spot
  const k = setup(), k0 = k.seatOf(PLAYER), ks2 = k.seatOf(2), kp2 = k.players[2]; k.setRelation(3, PLAYER, 'war');
  const kb = [0, 1, 2, 3, 4, 5].map((i) => k.addUnit('footman', 3, k0.x + 8 + (i % 3) * 0.8, k0.y + 8 + Math.floor(i / 3)));
  const kc = k.makeCamp(3, kb); kc.built = 1;
  [0, 1, 2, 3, 4, 5, 6, 7].forEach((i) => k.addUnit('footman', 2, ks2.x - 4 + i, ks2.y + 5)); k.addUnit('scout', 2, kc.x - 3, kc.y - 3); k._ug = null; k.updateVisibility(true);
  assert.ok(Math.hypot(kc.x - ks2.x, kc.y - ks2.y) <= CONFIG.RELIEF.call * k.W, 'within reach');
  assert.equal(comeUnbidden(k, 2, kp2, ks2, k.time), kc.id);
  assert.ok(k.events.some((e) => e.team === PLAYER && e.ping && e.at && /unasked/.test(e.text)), 'the player is told where');
  // left to the siege: the player called and able, with no man at the camp after RELIEF.late s, is remembered; one who came is thanked
  const R = CONFIG.RELIEF, m = setup(), ms1 = m.seatOf(1), m0 = m.seatOf(PLAYER);
  const mb = [0, 1, 2, 3, 4, 5].map((i) => m.addUnit('footman', 3, ms1.x + 8 + (i % 3) * 0.8, ms1.y + 8 + Math.floor(i / 3)));
  const mc = m.makeCamp(3, mb); mc.built = 1;
  const mine = [0, 1, 2, 3, 4, 5].map((i) => m.addUnit('footman', PLAYER, m0.x - 3 + i, m0.y + 4)); m._ug = null;
  m.callRelief(1, { id: mc.id, team: 3, x: mc.x, y: mc.y, before: 'your keep' });
  assert.equal(m.players[1].relief.length, 1, 'the call is remembered');
  assert.ok(m.letters.find((x) => x.kind === 'siege' && x.to === PLAYER && /remembered/.test(x.text)), 'the letter names the time to come');
  const saved = new Game({ seed: 1, houses: 4, ai: false, size: MAP_SIZES.small }).restore(JSON.parse(JSON.stringify(m.serialize())));
  assert.equal(saved.players[1].relief.length, 1, 'saved');
  const before = m.opinion[1][PLAYER];
  m.time += R.late - 1; m.reliefDue(); assert.equal(m.players[1].relief.length, 1, 'still time'); assert.equal(m.opinion[1][PLAYER], before);
  m.time += 2; m.reliefDue(); assert.equal(m.players[1].relief.length, 0);
  assert.equal(m.opinion[1][PLAYER], before - R.left, 'left us to the siege'); assert.equal(m.whyOp['1>0'][0].why, 'left us to the siege');
  assert.ok(m.letters.some((x) => x.kind === 'siege' && x.from === 1 && x.to === PLAYER && /sent no one/.test(x.text)) && m.events.some((e) => e.team === PLAYER && /sent no one/.test(e.text)), 'and says so');
  // came: thanked, nothing held against him
  const op2 = m.opinion[1][PLAYER];
  m.callRelief(1, { id: mc.id, team: 3, x: mc.x, y: mc.y, before: 'your keep' });
  mine[0].x = mc.x - 4; mine[0].y = mc.y; m._ug = null; m.reliefDue();
  assert.equal(m.players[1].relief.length, 0); assert.equal(m.opinion[1][PLAYER], op2 + SIGNAL.thanks, 'came to break a siege');
  // not able (no host to send) or the camp gone: no grudge
  for (const u of mine) u.hp = 0; m.units = m.units.filter((u) => u.hp > 0); m._ug = null;
  m.callRelief(1, { id: mc.id, team: 3, x: mc.x, y: mc.y, before: 'your keep' });
  const op3 = m.opinion[1][PLAYER]; m.time += R.late + 1; m.reliefDue(); assert.equal(m.opinion[1][PLAYER], op3, 'could not come: no grudge');
  m.players[1].relief = [{ to: PLAYER, camp: 9999, x: 1, y: 1, t: 0, before: 'x', able: true }]; m.reliefDue(); assert.equal(m.players[1].relief.length, 0); assert.equal(m.opinion[1][PLAYER], op3, 'camp gone: no grudge');
});

test('allies call you to their attacks (T99): an AI ally whose war host marches on a foe of you both says where, with the spot and a ping; the mark stays while its host marches; a fighter of yours there in time is thanked once; saved', () => {
  const setup = () => {
    const g = new Game({ seed: 8, houses: 3, ai: false }); g.known[1][PLAYER] = g.known[PLAYER][1] = 1; g.known[1][2] = g.known[2][1] = 1;
    g.setRelation(1, PLAYER, 'alliance'); g.setRelation(1, 2, 'war'); g.setRelation(PLAYER, 2, 'war'); g.fogOn = false; return g;
  };
  const g = setup(), s2 = g.seatOf(2), s1 = g.seatOf(1), m0 = g.seatOf(PLAYER);
  const host = [0, 1, 2, 3, 4, 5, 6].map((i) => g.addUnit('footman', 1, s1.x - 3 + i, s1.y + 5)); g._ug = null;
  for (const u of host) u.task = { type: 'amove', x: s2.x, y: s2.y };
  assert.equal(g.flare(1, s2.x, s2.y, host.map((u) => u.id)), true);
  const l = g.letters[0]; assert.equal(l.to, PLAYER); assert.match(l.text, /marches on/); assert.ok(l.at, 'a Go there on the letter');
  const ev = g.events.find((e) => e.team === PLAYER && /Join us/.test(e.text)); assert.ok(ev && ev.ping && ev.at, 'a log line with the spot, pinged');
  assert.equal(g.players[1].joins.length, 1, 'the call is remembered');
  // the mark is drawn past SIGNAL.show while the caller's own host marches on it
  g.time += SIGNAL.show + 1; const sf = g.shownFlares(PLAYER).find((f) => f.team === 1);
  assert.ok(sf && sf.bands.some((b) => b.team === 1 && b.n === host.length), 'the host is drawn as the call\'s band');
  // saved
  const r = new Game({ seed: 8, houses: 3, ai: false }).restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.deepEqual(r.players[1].joins, g.players[1].joins); assert.deepEqual(r.players[1].flare.host, host.map((u) => u.id));
  // not there yet: nothing; a fighter at the mark: thanked once
  const mine = [0, 1, 2].map((i) => g.addUnit('footman', PLAYER, m0.x + i, m0.y + 4)); g._ug = null;
  const op = g.opinion[1][PLAYER]; g.joinsDue(); assert.equal(g.opinion[1][PLAYER], op); assert.equal(g.players[1].joins.length, 1);
  mine[0].x = s2.x + 4; mine[0].y = s2.y + 4; g._ug = null; g.joinsDue();
  assert.equal(g.opinion[1][PLAYER], op + SIGNAL.thanks); assert.equal(g.whyOp['1>0'][0].why, 'joined our attack');
  assert.ok(g.events.some((e) => e.team === PLAYER && e.kind === 'good' && /thanks you for joining/.test(e.text)));
  assert.equal(g.players[1].joins.length, 0); g.joinsDue(); assert.equal(g.opinion[1][PLAYER], op + SIGNAL.thanks, 'once');
  // too late, or peace with the foe: no thanks and no grudge
  const h = setup(), h2 = h.seatOf(2); h.flare(1, h2.x, h2.y);
  h.time += SIGNAL.march + 1; h.addUnit('footman', PLAYER, h2.x + 4, h2.y + 4); h._ug = null; const hop = h.opinion[1][PLAYER];
  h.joinsDue(); assert.equal(h.players[1].joins.length, 0); assert.equal(h.opinion[1][PLAYER], hop, 'too late');
  const k = setup(), k2 = k.seatOf(2); k.flare(1, k2.x, k2.y); k.setRelation(PLAYER, 2, 'peace'); k.joinsDue(); assert.equal(k.players[1].joins.length, 0, 'at peace with the foe');
  // the player not at war with the foe there: the old note, no call to answer
  const n = setup(); n.setRelation(PLAYER, 2, 'peace'); const n2 = n.seatOf(2); n.flare(1, n2.x, n2.y);
  assert.match(n.letters[0].text, /calls you to the mark/); assert.ok(!n.players[1].joins?.length);
});

test('sacred sites (T82): placed from the map alone between the houses, clear of villages, ore and water; held by presence, contested, freed then taken; coin and loyalty to the holder; saved; a fallen house lets go; rivals send a guard', () => {
  const S = CONFIG.SHRINE;
  for (const [size, houses] of [[160, 3], [320, 6]]) {
    const g = new Game({ seed: 5, houses, ai: false, size }), want = Object.entries(S.count).find(([w]) => size <= +w)[1];
    assert.equal(g.shrines.length, want, `${want} sites on a ${size} board`);
    const again = new Game({ seed: 5, houses, ai: false, size });
    assert.deepEqual(again.shrines.map((s) => [s.tx, s.ty]), g.shrines.map((s) => [s.tx, s.ty]), 'the same seed, the same sites');
    assert.equal(again.rndA, g.rndA); assert.equal(again.rollA, g.rollA);
    for (const s of g.shrines) {
      for (let y = s.ty; y < s.ty + s.size; y++) for (let x = s.tx; x < s.tx + s.size; x++) { assert.equal(g.walk[y * g.W + x], 0, 'its stones block the ground'); assert.notEqual(g.terrain[y * g.W + x], CONFIG.T_WATER); }
      for (const v of g.villages) assert.ok(Math.max(s.tx - (v.tx + v.size), v.tx - (s.tx + s.size), s.ty - (v.ty + v.size), v.ty - (s.ty + s.size)) >= S.vil, 'clear of villages');
      for (const st of g.map.starts.slice(0, houses)) assert.ok(Math.hypot(st[0] - s.x, st[1] - s.y) >= size * S.start - 2, 'far from every home');
      let open = 0; for (let y = s.ty - 1; y <= s.ty + s.size; y++) for (let x = s.tx - 1; x <= s.tx + s.size; x++) if (g.walk[y * g.W + x]) open++;
      assert.equal(open, (s.size + 2) ** 2 - s.size ** 2, 'open ground all round it');
    }
    for (const a of g.shrines) for (const b of g.shrines) if (a !== b) assert.ok(Math.hypot(a.tx - b.tx, a.ty - b.ty) >= size * S.gap);
  }
  assert.equal(new Game({ seed: 5, houses: 3, ai: false, size: 160, tutorial: true }).shrines.length, 0, 'none in the tutorial');
  const g = new Game({ seed: 5, houses: 3, ai: false, size: 160 }), s = g.shrines[0], p = g.players[PLAYER];
  // nothing may be raised on or flush against it
  const nearT = g.canPlace(PLAYER, 'market', s.tx + s.size, s.ty);
  assert.ok(!nearT.ok);
  // taken by one house alone in S.take seconds; serfs do not count
  const serf = g.addUnit('serf', PLAYER, s.x, s.y + s.size); for (let i = 0; i < 60; i++) g.updateShrines(0.5);
  assert.equal(s.holder, -1, 'a serf takes nothing');
  serf.hp = 0;
  const mine = [0, 1].map((i) => g.addUnit('footman', PLAYER, s.x - 1 + i * 2, s.y + s.size));
  for (let i = 0; i < S.take * 2 - 1; i++) g.updateShrines(0.5);
  assert.equal(s.holder, -1); assert.equal(s.who, PLAYER); assert.ok(s.prog > 0.9);
  g.updateVisibility(true); assert.match(shrineWords(g, s).state, /you are taking it/);
  g.updateShrines(0.5); g.updateShrines(0.5);
  assert.equal(s.holder, PLAYER, 'taken');
  assert.ok(g.events.some((e) => /Your men hold the/.test(e.text)));
  // the holder's coin and his villages' loyalty
  const gold0 = p.gold, home = g.villagesOf(PLAYER)[0]; home.loyalty = 50;
  const homeNear = Math.hypot(home.x - s.x, home.y - s.y) <= S.near;
  g.updateShrines(0.5); g.updateShrines(0.5);
  assert.ok(Math.abs(p.gold - gold0 - S.coin) < 1e-6, 'pilgrims pay the holder');
  assert.equal(home.loyalty > 50, homeNear);
  // a foe there too: contested, nothing moves
  const foe = g.addUnit('footman', 1, s.x + 1, s.y - 1); g.updateShrines(0.5);
  assert.ok(s.contest); assert.equal(s.holder, PLAYER); assert.equal(s.prog, 1);
  // the foe alone: frees it, then takes it
  for (const u of mine) u.hp = 0;
  for (let i = 0; i < S.take * 2 + 1; i++) g.updateShrines(0.5);
  assert.equal(s.holder, -1, 'freed first'); assert.equal(s.who, 1);
  assert.ok(g.whyOp && JSON.stringify(g.whyOp).includes('drove us from'), 'at peace, a wrong the holder remembers');
  assert.ok(g.events.some((e) => /driven your men from/.test(e.text)));
  for (let i = 0; i < S.take * 2 + 1; i++) g.updateShrines(0.5);
  assert.equal(s.holder, 1, 'then taken');
  assert.equal(shrineRows(g, PLAYER).length >= 0, true); assert.match(shrineTip(g, s), /Sacred site/);
  { const r = g.addUnit('recruit', PLAYER, 1, 1); assert.ok(g.ranked(r) && /recruits/.test(shrineTip(g, s)), 'T-185: recruits take a site, and the tooltip says so'); g.units = g.units.filter((u) => u !== r); g._ug = null; }
  // saved and restored, stones and all
  const g2 = new Game({ seed: 5, houses: 3, ai: false, size: 160 }).restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.deepEqual(g2.shrines, g.shrines); assert.equal(g2.walk[s.ty * g.W + s.tx], 0);
  // an older save with no sites keeps none (its buildings may stand where they would be)
  const d = JSON.parse(JSON.stringify(g.serialize())); delete d.shrines;
  const g3 = new Game({ seed: 5, houses: 3, ai: false, size: 160 }).restore(d);
  assert.equal(g3.shrines.length, 0); assert.equal(g3.walk[s.ty * g.W + s.tx], g.terrain[s.ty * g.W + s.tx] === CONFIG.T_ROCK ? 0 : 1);
  // a fallen house lets go
  foe.hp = 0; g.eliminate(1); assert.equal(s.holder, -1); assert.equal(s.who, -1); assert.equal(s.prog, 0);
  // a rival sends a guard of SHRINE.ai.guard to the nearest site in reach once it keeps SHRINE.ai.spare idle besides
  const h = new Game({ seed: 5, houses: 3, ai: false, size: 160 }), team = 2, hp = h.players[team], seat = h.seatOf(team);
  const site = h.shrines.slice().sort((a, b) => Math.hypot(a.x - seat.x, a.y - seat.y) - Math.hypot(b.x - seat.x, b.y - seat.y))[0];
  assert.ok(Math.hypot(site.x - seat.x, site.y - seat.y) <= S.ai.reach, 'a site within reach of the seat');
  const men = Array.from({ length: S.ai.guard + S.ai.spare - 1 }, (_, i) => h.addUnit('footman', team, seat.x + 3 + (i % 4), seat.y + 4 + Math.floor(i / 4)));
  guardShrines(h, team, hp, seat, S.ai.after - 1); assert.ok(men.every((u) => u.task.type === 'idle'), 'not before SHRINE.ai.after');
  guardShrines(h, team, hp, seat, S.ai.after); assert.ok(men.every((u) => u.task.type === 'idle'), 'too few to spare');
  men.push(h.addUnit('footman', team, seat.x + 3, seat.y + 7)); hp.shrineLook = 0;
  guardShrines(h, team, hp, seat, S.ai.after + 1);
  const sent = men.filter((u) => u.task.type !== 'idle');
  assert.equal(sent.length, S.ai.guard); assert.equal(hp.shrineGo[site.id], S.ai.after + 1);
  // never to a site a house at peace holds
  const k = new Game({ seed: 5, houses: 3, ai: false, size: 160 }), kp = k.players[team], ks = k.seatOf(team);
  for (const x of k.shrines) x.holder = x.who = PLAYER, x.prog = 1;
  const km = Array.from({ length: S.ai.guard + S.ai.spare }, (_, i) => k.addUnit('footman', team, ks.x + 3 + (i % 4), ks.y + 4 + Math.floor(i / 4)));
  guardShrines(k, team, kp, ks, S.ai.after + 1); assert.ok(km.every((u) => u.task.type === 'idle'), 'at peace with the holder');
  assert.ok(readFileSync(new URL('../js/render.js', import.meta.url), 'utf8').includes('this.shrine(ctx, e, g'), 'drawn on the field');
  assert.ok(readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8').includes('Sacred sites'), 'listed on the Council');
});

test('T-194: a rival sends no shrine guard to a site a house not at war with it is taking or stands on (allies held each other in contest for good)', () => {
  const S = CONFIG.SHRINE, h = new Game({ seed: 5, houses: 3, ai: false, size: 160 }), team = 2, hp = h.players[team], seat = h.seatOf(team);
  const site = h.shrines.slice().sort((a, b) => Math.hypot(a.x - seat.x, a.y - seat.y) - Math.hypot(b.x - seat.x, b.y - seat.y))[0];
  h.rel[1][2] = h.rel[2][1] = 'alliance';
  const ally = [0, 1].map((i) => h.addUnit('footman', 1, site.x - 1 + i * 2, site.y + site.size));
  for (let i = 0; i < 10; i++) h.updateShrines(0.5);
  assert.equal(site.who, 1); assert.ok(site.prog > 0);
  Array.from({ length: S.ai.guard + S.ai.spare }, (_, i) => h.addUnit('footman', team, seat.x + 3 + (i % 4), seat.y + 4 + Math.floor(i / 4)));
  guardShrines(h, team, hp, seat, S.ai.after + 1);
  assert.equal(hp.shrineGo?.[site.id], undefined, 'not to the site its ally is taking');
  for (let i = 0; i < 2 * S.take; i++) h.updateShrines(0.5);
  assert.equal(site.holder, 1, 'the ally takes it, unhindered');
  // at war with the house taking it, the guard goes
  for (const u of ally) u.hp = 0; h.cleanup(); site.holder = -1; site.who = 1; site.prog = 0.3;
  h.rel[1][2] = h.rel[2][1] = 'war'; hp.shrineLook = 0;
  guardShrines(h, team, hp, seat, S.ai.after + 2);
  assert.equal(hp.shrineGo?.[site.id], S.ai.after + 2, 'a foe\'s taking is no bar');
});

test('relics (T96): placed from the map alone, far from the homes; taken up by a fighter (never a serf), borne slowly, walked home when idle, housed at a keep or temple for coin; dropped by a slain bearer, spilled from a razed hall, kept by a hall taken; saved; rivals fetch them', () => {
  const R = CONFIG.RELIC;
  for (const size of [160, 320, 400]) {
    const g = new Game({ seed: 5, houses: 4, ai: false, size }), want = Object.entries(R.count).find(([w]) => size <= +w)[1];
    assert.equal(g.relics.length, want, `${want} relics on a ${size} board`);
    assert.deepEqual(new Game({ seed: 5, houses: 4, ai: false, size }).relics, g.relics, 'the same seed, the same relics');
    for (const r of g.relics) {
      assert.equal(g.walk[Math.floor(r.y) * g.W + Math.floor(r.x)], 1, 'on ground a man can stand on');
      for (let t = 0; t < 4; t++) { const st = g.seatOf(t); assert.ok(Math.hypot(st.x - r.x, st.y - r.y) >= size * R.start - 3, 'far from every home'); }
      assert.equal(r.carrier, -1); assert.equal(r.home, -1);
    }
    for (const a of g.relics) for (const b of g.relics) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= size * R.gap);
  }
  assert.equal(new Game({ seed: 5, houses: 3, ai: false, size: 160, tutorial: true }).relics.length, 0, 'none in the tutorial');
  const g = new Game({ seed: 5, houses: 3, ai: false, size: 160 }), r = g.relics[0], p = g.players[PLAYER];
  assert.ok(!g.relicHall(PLAYER, r.x, r.y), 'no keep or temple at the start');
  // a serf takes nothing; a footman does, and walks slower with it
  const serf = g.addUnit('serf', PLAYER, r.x, r.y); for (let i = 0; i < 4; i++) g.updateRelics(0.5);
  assert.equal(r.carrier, -1, 'a serf takes nothing'); serf.hp = 0; g.cleanup();
  const man = g.addUnit('footman', PLAYER, r.x + 0.5, r.y); g.updateRelics(0.5);
  assert.equal(r.carrier, man.id); assert.equal(man.relic, r.id); assert.equal(g.relicOf(man), r);
  assert.ok(g.events.some((e) => /has found the/.test(e.text) && /raise a keep or a temple/.test(e.text)));
  assert.match(relicLine(g, man), /no keep or temple/);
  { const a = g.addUnit('footman', PLAYER, 10, 10), b = g.addUnit('footman', PLAYER, 10, 12); b.relic = 99;
    g.setPath(a, 30, 10); g.setPath(b, 30, 12); a.task = b.task = { type: 'move' }; g.follow(a, 1); g.follow(b, 1);
    assert.ok(Math.abs((b.x - 10) / (a.x - 10) - R.slow) < 0.05, 'a bearer walks at RELIC.slow of his pace'); a.hp = b.hp = 0; b.relic = null; g.cleanup(); }
  // a second relic is not taken by a man already bearing one
  const r2 = g.relics[1]; man.x = r2.x; man.y = r2.y; g.ugMove(man); g.updateRelics(0.5);
  assert.equal(r2.carrier, -1, 'one relic a man'); assert.equal(r.x, man.x, 'the relic goes with its bearer');
  // slain: dropped where he fell
  man.hp = 0; g.cleanup();
  assert.equal(r.carrier, -1); assert.equal(r.home, -1); assert.ok(Math.hypot(r.x - r2.x, r.y - r2.y) < 2, 'dropped where he fell');
  assert.ok(g.events.some((e) => /Your bearer is slain/.test(e.text)));
  // a keep: an idle bearer walks it home by himself and it is housed there, paying the keep's house
  const seat = g.seatOf(PLAYER), keep = g.addBuilding('keep', PLAYER, Math.round(seat.x) + 6, Math.round(seat.y) + 6, true); g.recomputeWalk();
  const bearer = g.addUnit('scout', PLAYER, r.x, r.y); g.updateRelics(0.5);
  assert.equal(r.carrier, bearer.id); assert.match(relicLine(g, bearer), /to the keep/);
  g.updateRelics(0.5); assert.equal(bearer.task.type, 'move', 'an idle bearer walks home'); assert.ok(bearer.path.length > 0);
  for (let i = 0; i < 4000 && r.home < 0; i++) g.tick(0.1);
  assert.equal(r.home, keep.id, 'housed at the keep'); assert.equal(bearer.relic, null);
  assert.ok(g.events.some((e) => /is housed in your keep/.test(e.text)));
  assert.deepEqual(g.relicsOf(PLAYER), [r]); assert.deepEqual(g.relicsAt(keep), [r]);
  const gold0 = p.gold; g._relT = 0; g.updateRelics(0.5); g.updateRelics(0.5);
  assert.ok(Math.abs(p.gold - gold0 - R.coin) < 1e-6, 'pilgrims pay the house that holds it');
  assert.equal(relicWords(g, r).state, 'housed'); assert.match(relicTip(g, r), /Relic/); assert.ok(relicRows(g)[0].mine, 'your own first');
  assert.ok(relicRows(g).every((x) => x.r.home >= 0 || x.r.carrier >= 0 || g.wasSeen(PLAYER, x.r.x, x.r.y)), 'only relics you know of');
  // saved and restored
  const g2 = new Game({ seed: 5, houses: 3, ai: false, size: 160 }).restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.deepEqual(g2.relics, g.relics); assert.equal(g2.relicsAt(g2.byId.get(keep.id)).length, 1);
  { const d = JSON.parse(JSON.stringify(g.serialize())); delete d.relics; assert.equal(new Game({ seed: 5, houses: 3, ai: false, size: 160 }).restore(d).relics.length, 0, 'an older save keeps none'); }
  // a hall taken keeps the relic for its new house; razed, it spills it
  keep.team = 1; g._bIdx = null; const g1 = g.players[1].gold; g.updateRelics(0.5); g.updateRelics(0.5);
  assert.ok(g.players[1].gold > g1, 'the hall\'s new house draws it'); assert.deepEqual(g.relicsOf(1), [r]);
  keep.team = PLAYER; g._bIdx = null; keep.hp = 0; g.cleanup();
  assert.equal(r.home, -1); assert.equal(r.carrier, -1); assert.equal(g.walk[Math.floor(r.y) * g.W + Math.floor(r.x)], 1, 'spilled on open ground');
  assert.ok(g.events.some((e) => /lies spilled in the ruins/.test(e.text)));
  // a fallen house's bearer drops it too
  const foeMan = g.addUnit('footman', 1, r.x, r.y); g.updateRelics(0.5); assert.equal(r.carrier, foeMan.id);
  assert.equal(relicWords(g, r).state, 'borne', 'a relic borne is seen by all'); g.eliminate(1); assert.equal(r.carrier, -1);
  // a rival fetches the nearest relic its eyes have seen, once it has a hall and spare fighters
  const h = new Game({ seed: 5, houses: 3, ai: false, size: 160 }), team = 2, hp = h.players[team], hs = h.seatOf(team);
  const near = h.relics.slice().sort((a, b) => Math.hypot(a.x - hs.x, a.y - hs.y) - Math.hypot(b.x - hs.x, b.y - hs.y))[0];
  const men = Array.from({ length: R.ai.spare + 1 }, (_, i) => h.addUnit('footman', team, hs.x + 3 + i, hs.y + 5));
  h.seen[team].fill(1);
  assert.equal(fetchRelics(h, team, hp, hs, R.ai.after + 1), false, 'no hall: it does not go');
  h.addBuilding('keep', team, Math.round(hs.x) + 6, Math.round(hs.y) + 6, true); h.recomputeWalk(); hp.relicLook = 0;
  assert.equal(fetchRelics(h, team, hp, hs, R.ai.after - 1), false, 'not before RELIC.ai.after');
  assert.ok(Math.hypot(near.x - hs.x, near.y - hs.y) <= R.ai.reach, 'a relic within reach of the seat');
  assert.equal(fetchRelics(h, team, hp, hs, R.ai.after + 1), true);
  assert.equal(men.filter((u) => u.task.type === 'move').length, 1, 'one man sent'); assert.equal(hp.relicGo[near.id], R.ai.after + 1);
  hp.relicLook = 0; assert.equal(fetchRelics(h, team, hp, hs, R.ai.after + 2), false, 'too few left to spare, and that relic is called for');
  h.seen[team].fill(0); const k = new Game({ seed: 5, houses: 3, ai: false, size: 160 }), kp = k.players[team], ks = k.seatOf(team);
  Array.from({ length: R.ai.spare + 1 }, (_, i) => k.addUnit('footman', team, ks.x + 3 + i, ks.y + 5)); k.addBuilding('keep', team, Math.round(ks.x) + 6, Math.round(ks.y) + 6, true); k.recomputeWalk();
  if (k.fogOn) { k.seen[team].fill(0); assert.equal(fetchRelics(k, team, kp, ks, R.ai.after + 1), false, 'unseen: not fetched'); }
  assert.ok(CONFIG.INCOME_SOURCES.includes('relics')); assert.match(relicRule(), /wins nothing/);
  assert.ok(readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8').includes('>Relics</div>'), 'listed on the Council');
});

test('allied sight (T98): allies see what each other sees now; not what an ally once saw, not an ally\'s ally; explored ground; meeting still needs your own eyes; ends with the alliance', () => {
  const g = new Game({ seed: 8, houses: 4, ai: false }), W = g.W;
  for (const a of [0, 1, 2, 3]) for (const b of [0, 1, 2, 3]) if (a !== b) g.known[a][b] = a < 3 && b < 3;   // 3 is met by nobody
  const spot = (x, y) => Math.floor(y) * W + Math.floor(x);
  // a lone scout of house 1 far out on open ground none of the others can see
  const s1 = g.seatOf(1), s3 = g.seatOf(3);
  const u = g.addUnit('scout', 1, s1.x, s1.y); g.updateVisibility(true);
  const far = (t, x, y) => !g.vis[t][spot(x, y)];
  assert.ok(far(PLAYER, s1.x, s1.y) && far(2, s1.x, s1.y), 'nobody else sees house 1\'s seat');
  // allied: the player sees it (and it is explored); house 2 (an ally of the ally only) does not
  g.setRelation(PLAYER, 1, 'alliance'); g.setRelation(1, 2, 'alliance');
  assert.ok(g.sharesSight(PLAYER, 1) && !g.sharesSight(PLAYER, 2));
  g.updateVisibility(true);
  assert.ok(g.canSee(PLAYER, s1.x, s1.y) && g.seen[PLAYER][spot(s1.x, s1.y)] === 1, 'the ally\'s sight is the player\'s');
  assert.ok(g.canSee(1, g.seatOf(PLAYER).x, g.seatOf(PLAYER).y), 'and the other way');
  assert.ok(g.canSee(2, s1.x, s1.y), '2 sees what its ally 1 sees');
  assert.ok(!g.canSee(2, g.seatOf(PLAYER).x, g.seatOf(PLAYER).y), 'but not what 1\'s ally (the player) shows 1');
  // meeting needs your own eyes: house 3 seen only through the ally is not met
  const s3u = g.addUnit('scout', 1, s3.x + 2, s3.y + 2); g.updateVisibility(true);
  assert.ok(g.canSee(PLAYER, s3.x, s3.y), 'the player sees house 3 through the ally');
  assert.ok(!g.known[PLAYER][3], 'not met through an ally\'s eyes'); assert.ok(g.known[1][3], 'the ally itself has met them');
  g.units = g.units.filter((x) => x !== s3u); g._ug = null;
  // the alliance ends: sight goes, explored ground stays
  g.setRelation(PLAYER, 1, 'peace'); g.updateVisibility(true);
  assert.ok(!g.canSee(PLAYER, s1.x, s1.y) && g.seen[PLAYER][spot(s1.x, s1.y)] === 1);
  // never what the ally once saw: re-ally after its scout has gone home; the old ground is not lit
  const at = { x: u.x, y: u.y };
  g.setRelation(PLAYER, 1, 'alliance'); g.updateVisibility(true);
  assert.ok(g.canSee(PLAYER, at.x, at.y));
  // deterministic and saved: the fog round-trips
  const g2 = new Game({ seed: 8, houses: 4, ai: false }).restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.ok(g2.canSee(PLAYER, s1.x, s1.y)); g2.updateVisibility(true); assert.ok(g2.canSee(PLAYER, s1.x, s1.y));
  assert.ok(readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8').includes('Allies share sight'), 'the Council says so');
});

test('skirmish setup (T74): houses, difficulty, tiers, handicap and fog are kept in the browser, cleaned on load, and Reset forgets them', () => {
  const mem = new Map(), store = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) };
  assert.equal(loadSetup(store), null, 'nothing kept yet: the menu keeps its defaults');
  const cfg = { houses: 5, diff: 'hard', levels: [null, 'hard', undefined, 'easy'], handicap: 'lean', fog: false, people: 'romans' };
  assert.ok(saveSetup(store, cfg));
  const kept = JSON.parse(mem.get(SETUP_KEY));
  assert.ok(!('people' in kept), 'your people keeps its own older key');
  const back = loadSetup(store);
  assert.deepEqual(back, { houses: 5, diff: 'hard', levels: [null, 'hard', null, 'easy'], handicap: 'lean', fog: false });
  const menu = applySetup({ houses: 8, diff: 'mid', levels: [], handicap: 'fair', fog: true, people: 'random' }, back);
  assert.equal(menu.houses, 5); assert.equal(menu.levels[1], 'hard'); assert.equal(menu.people, 'random', 'apply leaves the people alone');
  menu.levels[1] = 'mid'; assert.equal(back.levels[1], 'hard', 'levels are copied, not shared');
  // rubbish in the store gives the defaults field by field, never a throw
  mem.set(SETUP_KEY, '{"houses":42,"diff":"insane","levels":["hard","x","mid"],"handicap":"toString","fog":"yes"}');
  assert.deepEqual(loadSetup(store), { houses: SETUP_DEFAULTS.houses, diff: 'mid', levels: [null, null, 'mid'], handicap: 'fair', fog: true }, 'seat 0 is the player: never a tier');
  mem.set(SETUP_KEY, 'not json'); assert.equal(loadSetup(store), null);
  assert.deepEqual(cleanSetup(null), { ...SETUP_DEFAULTS, levels: [] });
  // a blocked or refusing store: false, never thrown
  const refuse = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('full'); }, removeItem: () => { throw new Error('blocked'); } };
  assert.equal(loadSetup(refuse), null); assert.equal(saveSetup(refuse, cfg), false); assert.equal(saveSetup(null, cfg), false); assert.equal(clearSetup(refuse), false);
  // Reset forgets the setup and the people
  saveSetup(store, cfg); mem.set('auld.people', 'romans');
  assert.ok(clearSetup(store)); assert.equal(mem.has(SETUP_KEY), false); assert.equal(mem.has('auld.people'), false);
  // a kept setup deals the same match as one set by hand
  const a = new Game({ seed: 5, houses: 5, diff: 'hard', levels: back.levels, handicap: 'lean', ai: false });
  assert.equal(a.players[1].level, 'hard'); assert.equal(a.players[3].level, 'easy');
  // the menu wires it: boot reads it, every change keeps it, and a Reset setup button exists
  const ui = readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8'), main = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(main.includes('applySetup(cfg, loadSetup('), 'boot restores the setup');
  assert.ok((ui.match(/this\.keepSetup\(\)/g) || []).length >= 4, 'houses, difficulty, tiers/handicap and fog changes are kept');
  assert.ok(html.includes('id="mReset"'), 'a Reset setup button');
});

test('daily valley (T08): the date deals one valley for everyone, the best time to conquest is kept per day, a lifted fog does not count', () => {
  // the day is UTC, so one moment is one day everywhere; the same day always deals the same valley
  assert.equal(dayKey(new Date('2026-12-27T23:59:00Z')), '2026-12-27'); assert.equal(dayKey(new Date('2026-12-28T00:00:01Z')), '2026-12-28');
  assert.equal(dayLabel('2026-12-27'), '27 Dec 2026');
  const a = dailySetup('2026-12-27'), b = dailySetup('2026-12-27'), c = dailySetup('2026-12-28');
  assert.deepEqual(a, b); assert.notEqual(a.seed, c.seed, 'another day, another valley');
  assert.ok(a.seed >= 1 && a.seed <= 1e9 && a.houses >= 3 && a.houses <= 5);
  assert.deepEqual({ size: a.size, diff: a.diff, fog: a.fog, handicap: a.handicap, levels: a.levels }, { size: MAP_SIZES.small, diff: 'mid', fog: true, handicap: 'fair', levels: [] }, 'nothing of the player\'s own setup');
  const strip = (s) => { const d = { ...s }; delete d.saved; return JSON.stringify(d); };
  const g1 = new Game(a), g2 = new Game(b);
  assert.equal(strip(g1.serialize()), strip(g2.serialize()), 'two players dealt the day open on the same ground, houses and peoples');
  assert.deepEqual(g1.daily, { day: '2026-12-27', booked: false, fogLifted: false });
  assert.equal(new Game({ seed: 5, size: 160, houses: 3 }).daily, null, 'a Skirmish is no daily');
  assert.equal(new Game({ seed: 5, size: 160, houses: 3, daily: 'yesterday' }).daily, null, 'only a real day');
  // the day goes with the match: saved, loaded, rematched; a reset to a skirmish forgets it
  for (let i = 0; i < 40; i++) g1.tick(0.05);
  g1.daily.booked = true;
  const l = new Game({ seed: 1, houses: 3, size: 160 }); l.restore(g1.serialize());
  assert.deepEqual(l.daily, { day: '2026-12-27', booked: true, fogLifted: false }, 'a booked result is not booked again after a load');
  assert.equal(l.matchSetup().daily, '2026-12-27');
  l.reset(l.matchSetup()); assert.deepEqual(l.daily, { day: '2026-12-27', booked: false, fogLifted: false }, 'a rematch is a fresh try at the day');
  assert.equal(strip(l.serialize()), strip(g2.serialize()), 'the rematch opens as the day did');
  l.reset({ seed: 9, houses: 3, size: 160 }); assert.equal(l.daily, null);
  // lifting the fog takes the match off the day's board; putting it back does not return it
  g2.setFog(false); assert.equal(g2.daily.fogLifted, true); g2.setFog(true); assert.equal(g2.daily.fogLifted, true);
  // T-191: setting the fog that is already on (Reset setup in a match) keeps the explored ground and every memory; turning it back on wipes them
  const f = new Game({ seed: 7, houses: 3, size: 160 }); for (let i = 0; i < 40; i++) f.tick(0.05);
  f.seen[0][0] = 1; f.mem[0].x = { kind: 'keep' };
  f.setFog(true); assert.equal(f.seen[0][0], 1, 'explored ground kept'); assert.ok(f.mem[0].x, 'memory of rival buildings kept');
  f.setFog(false); f.setFog(true); assert.equal(f.seen[0][0], 0, 'fog put back over a lifted view starts afresh'); assert.ok(!f.mem[0].x);
  // the kept results: a win with a time, a fall; the best is the fastest win; rubbish cleaned; a refusing store never throws
  const mem = new Map(), store = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) };
  assert.deepEqual(loadDaily(store), {});
  assert.ok(dailyNote({}, '2026-12-27').endsWith('Not yet tried.'));
  assert.equal(recordDaily(store, '2026-12-27', 'defeat', 600).newBest, false);
  let r = recordDaily(store, '2026-12-27', 'victory', 1900.4); assert.ok(r.newBest && r.kept); assert.equal(r.rec.best, 1900);
  r = recordDaily(store, '2026-12-27', 'victory', 2400); assert.equal(r.newBest, false); assert.equal(r.rec.best, 1900);
  r = recordDaily(store, '2026-12-27', 'victory', 1500); assert.equal(r.newBest, true);
  assert.deepEqual(loadDaily(store)['2026-12-27'], { wins: 3, falls: 1, best: 1500 });
  assert.match(dailyNote(loadDaily(store), '2026-12-27'), /Your best: conquered in 25 min 00 s \(4 tries\)/);
  recordDaily(store, '2026-12-26', 'victory', 3000); recordDaily(store, '2026-12-24', 'victory', 3000);
  assert.equal(dailyStreak(loadDaily(store), '2026-12-27'), 2, 'a missed day breaks the run');
  mem.set(DAILY_KEY, '{"2026-12-27":{"wins":"x","falls":-3,"best":"fast"},"later":{"wins":1},"2026-12-20":null}');
  assert.deepEqual(loadDaily(store), { '2026-12-20': { wins: 0, falls: 0, best: null }, '2026-12-27': { wins: 0, falls: 0, best: null } });
  mem.set(DAILY_KEY, 'not json'); assert.deepEqual(loadDaily(store), {});
  const many = {}; for (let d = 1; d <= 40; d++) many[`2026-01-${String(d).padStart(2, '0')}`] = { wins: 1, falls: 0, best: 100 };
  assert.equal(Object.keys(cleanDaily(many)).length, DAILY_KEEP, 'only the newest days are kept');
  const refuse = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('full'); } };
  assert.deepEqual(loadDaily(refuse), {}); assert.equal(recordDaily(refuse, '2026-12-27', 'victory', 100).kept, false);
  // the menu wires it
  const ui = readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8'), main = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('id="mDaily"') && html.includes('id="mDailyNote"') && ui.includes('this.startDaily()') && main.includes('ui.onDaily') && main.includes('dailySetup(dayKey())'));
  assert.ok(ui.includes('this.dailyEnd()'), 'the end card books and shows the day\'s result');
});

test('rematch (T101): the end card deals the match just ended again, from the match itself, identical to the first deal', () => {
  const opts = { seed: 4242, houses: 4, diff: 'hard', people: 'romans', levels: [null, 'easy', 'hard'], handicap: 'rich', fog: false, size: 160 };
  const g = new Game(opts);
  const strip = (s) => { const d = { ...s }; delete d.saved; return JSON.stringify(d); };
  const first = strip(g.serialize());
  for (let i = 0; i < 200; i++) g.tick(0.05);   // ten seconds of play: the match moves on
  const m = g.matchSetup();
  assert.deepEqual({ seed: m.seed, houses: m.houses, diff: m.diff, size: m.size, fog: m.fog, handicap: m.handicap, tutorial: m.tutorial }, { seed: 4242, houses: 4, diff: 'hard', size: 160, fog: false, handicap: 'rich', tutorial: false });
  assert.equal(m.levels[1], 'easy'); assert.equal(m.levels[2], 'hard'); assert.equal(m.levels[0], undefined, 'the player has no tier');
  assert.equal(HOUSES[0].faction, 'romans', 'the player keeps his people');
  g.reset(m);
  assert.equal(strip(g.serialize()), first, 'the rematch opens exactly as the first deal did');
  // a random people is dealt the same seating again, and a loaded match rematches by its own setup
  const r = new Game({ seed: 99, houses: 3, people: 'random', size: 160 }); const seat = [...r.peopleOrder], start = strip(r.serialize());
  for (let i = 0; i < 60; i++) r.tick(0.05);
  const saved = r.serialize(); const l = new Game({ seed: 1, houses: 5, size: 160 }); l.restore(saved);
  assert.deepEqual(l.matchSetup().order, seat);
  l.reset(l.matchSetup()); assert.equal(strip(l.serialize()), start, 'a loaded match rematches as dealt');
  // the tutorial's rematch is the tutorial; the end card offers it
  const t = new Game({ seed: TUTORIAL.seed, houses: TUTORIAL.houses, diff: TUTORIAL.diff, tutorial: true, size: TUTORIAL.size });
  assert.equal(t.matchSetup().tutorial, true);
  const ui = readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8'), main = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('id="eRematch"') && ui.includes("$('eRematch').onclick") && main.includes('ui.onRematch'), 'the end card has Rematch, wired');
  assert.ok(/if \(m\.tutorial\) return ui\.onTutorial\(\)/.test(main), 'a tutorial rematch is the tutorial');
});

test('royal marriages (T69): an heir given in marriage leaves the line, judged by the other house; kin warm, ally easier, mourn a fallen king; rivals wed among themselves; saved', () => {
  const g = new Game({ seed: 69, houses: 4, ai: false, size: MAP_SIZES.small });
  for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) g.known[a][b] = 1;
  g.time = 400; for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) if (a !== b) { g.rel[a][b] = 'peace'; g.relSince[a][b] = 0; }
  for (const m of [1, 2, 3]) { g.players[m].ai = true; g.players[m].persona = { aggr: 0.5, greed: 0.5, honor: 0.5, wary: 0.5, temper: 'honourable' }; }
  const heirs0 = g.players[PLAYER].heirs ?? KING.heirs, line0 = g.lineOf(PLAYER).map((h) => h.name);
  assert.ok(line0.length >= 2, 'the line starts with two heirs or more');
  // too little goodwill: refused with the reason, in the Correspondence, the line untouched, and the ask cools
  g.opinion[1][PLAYER] = 0;
  assert.equal(g.applyIntent({ team: PLAYER, type: 'marry', other: 1, heir: -1 }), false);
  assert.match(g.diploNote, /will not join his line/);
  assert.ok(g.letters.some((l) => /refuses the match/.test(l.text)));
  assert.equal(g.players[PLAYER].heirs ?? KING.heirs, heirs0); assert.deepEqual(g.lineOf(PLAYER).map((h) => h.name), line0);
  assert.match(g.marryWhy(PLAYER, 1), /heard a match/, 'a refused match cools');
  // at war: no; with a friend: yes, and the youngest heir leaves the line
  g.rel[PLAYER][2] = g.rel[2][PLAYER] = 'war'; assert.match(g.marryWhy(PLAYER, 2), /End the war/);
  g.rel[PLAYER][2] = g.rel[2][PLAYER] = 'peace';
  g.opinion[3][PLAYER] = 20; g.opinion[PLAYER][3] = 0;
  const needBefore = allianceNeed(g, 3, PLAYER), tiesBefore = stance(g, 3, PLAYER).ties;
  assert.ok(g.applyIntent({ team: PLAYER, type: 'marry', other: 3, heir: -1 }), g.diploNote);
  assert.equal(g.players[PLAYER].heirs, heirs0 - 1, 'one life fewer');
  assert.deepEqual(g.lineOf(PLAYER).map((h) => h.name), line0.slice(0, -1), 'the youngest left the line; the heir-apparent stays');
  assert.equal(g.weds.length, 1); assert.equal(g.weds[0].heir.name, line0[line0.length - 1]);
  assert.equal(Math.round(g.opinion[3][PLAYER]), 20 + CONFIG.MARRY.lift, 'they warm to you');
  assert.equal(allianceNeed(g, 3, PLAYER), needBefore - CONFIG.MARRY.ease, 'an alliance needs less goodwill');
  g._stance = {}; g.time += 10; assert.ok(stance(g, 3, PLAYER).ties > tiesBefore, 'kinship is a tie');
  assert.ok(stance(g, 3, PLAYER).reasons.some((r) => /joined by marriage/.test(r.text)));
  assert.match(g.marryWhy(PLAYER, 3), /already joined/, 'one marriage a pair');
  assert.ok(!TIPS.find((t) => t.id === 'king').when(g), 'T-196: an heir given in marriage is no fallen king');
  // the line must keep one heir
  while (g.lineOf(PLAYER).length > CONFIG.MARRY.keep) { const p = g.players[PLAYER]; p.heirs -= 1; g.lineOf(PLAYER); }
  assert.match(g.marryWhy(PLAYER, 2), /last heir/);
  // the kin are warmed when the player's king falls to a third house
  const o3 = g.opinion[PLAYER][3], k = g.kingOf(PLAYER); g.kingFalls(k, 2, null);
  assert.equal(Math.round(g.opinion[PLAYER][3] - o3), CONFIG.MARRY.mourn, 'kin grieve with you');
  assert.ok(TIPS.find((t) => t.id === 'king').when(g), 'a fallen king brings the tip');
  // saved and restored
  const l = new Game({ seed: 1, houses: 4, size: MAP_SIZES.small }); l.restore(g.serialize());
  assert.equal(l.weds.length, 1); assert.equal(l.weds[0].to, 3);
  l.reset({ seed: 2, houses: 4, size: MAP_SIZES.small }); assert.equal(l.weds.length, 0, 'a new match has no marriages');
  // two friendly rivals wed among themselves when they deliberate
  const h = new Game({ seed: 70, houses: 4, ai: false, size: MAP_SIZES.small });
  for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) { h.known[a][b] = 1; if (a !== b) { h.rel[a][b] = 'peace'; h.relSince[a][b] = 0; } }
  h.time = 400; for (const m of [1, 2, 3]) { h.players[m].ai = true; h.players[m].persona = { aggr: 0.2, greed: 0.5, honor: 0.5, wary: 0.5, temper: 'honourable' }; }
  h.opinion[1][2] = h.opinion[2][1] = 40;
  const before = h.players[1].heirs ?? KING.heirs;
  dip_deliberate(h, 1);
  assert.equal(h.weds.length, 1, 'they wed'); assert.deepEqual([h.weds[0].from, h.weds[0].to], [1, 2]);
  assert.equal(h.players[1].heirs, before - 1);
  assert.ok(h.letters.some((l) => /weds into the line/.test(l.text)), 'the news is written');
  // UI: the Wed button is on the card
  const ui = readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8');
  assert.ok(ui.includes('data-act="marry"') && ui.includes("case 'marry': this.ask('marry'"));
});

test('royal marriages, slice 2 (T69): a rival offers the player a match by letter; accepted, its heir weds into your line; declined or lapsed, it is spurned; kin do not band against kin', () => {
  const mk = () => {
    const g = new Game({ seed: 71, houses: 4, ai: false, size: MAP_SIZES.small });
    for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) { g.known[a][b] = 1; if (a !== b) { g.rel[a][b] = 'peace'; g.relSince[a][b] = 0; } }
    g.time = 400; for (const m of [1, 2, 3]) { g.players[m].ai = true; g.players[m].persona = { aggr: 0.2, greed: 0.5, honor: 0.5, wary: 0.5, temper: 'honourable' }; }
    for (const m of [1, 2, 3]) for (const n of [0, 1, 2, 3]) if (m !== n) g.opinion[m][n] = 0;
    return g;
  };
  // a friendly rival writes: its own youngest heir offered into your line
  const g = mk(); g.opinion[1][PLAYER] = 40;
  const mine0 = g.lineOf(PLAYER).map((h) => h.name), theirs = g.lineOf(1).map((h) => h.name), heirs1 = g.players[1].heirs ?? KING.heirs;
  dip_deliberate(g, 1);
  const o = g.offers.find((x) => x.from === 1 && x.to === PLAYER && x.kind === 'marry');
  assert.ok(o, 'a match comes by letter');
  assert.equal(o.heir, theirs[theirs.length - 1]); assert.ok(o.text.includes(o.heir), 'the letter names the heir');
  assert.equal(letterKind(o), 'A match');
  assert.match(g.marryWhy(PLAYER, 1), /offered you a match/, 'T-198: no heir of yours given away while their own offer waits');
  assert.equal(g.weds.length, 0, 'nothing is done before you answer');
  dip_deliberate(g, 1); assert.equal(g.offers.filter((x) => x.kind === 'marry').length, 1, 'one letter, not one a deliberation');
  const o1 = g.opinion[1][PLAYER];
  assert.ok(g.applyIntent({ team: PLAYER, type: 'respond', from: 1, accept: true, id: o.id }), g.diploNote);
  assert.equal(g.weds.length, 1); assert.deepEqual([g.weds[0].from, g.weds[0].to], [1, PLAYER]); assert.equal(g.weds[0].heir.name, o.heir);
  assert.deepEqual(g.lineOf(PLAYER).map((h) => h.name), mine0, 'your line is untouched');
  assert.equal(g.players[1].heirs, heirs1 - 1, 'theirs is one fewer');
  assert.equal(Math.round(g.opinion[1][PLAYER] - o1), CONFIG.MARRY.lift);
  assert.equal(g.letters.find((l) => l.id === o.id).state, 'accepted');
  dip_deliberate(g, 1); assert.ok(!g.offers.some((x) => x.kind === 'marry'), 'kin write no second match');
  // declined: they are spurned; ignored until it lapses: the same
  const d = mk(); d.opinion[2][PLAYER] = 40; dip_deliberate(d, 2);
  const od = d.offers.find((x) => x.kind === 'marry'); assert.ok(od);
  const before = d.opinion[2][PLAYER];
  assert.equal(d.applyIntent({ team: PLAYER, type: 'respond', from: 2, accept: false, id: od.id }), false);
  assert.equal(Math.round(before - d.opinion[2][PLAYER]), CONFIG.MARRY.snub, 'a spurned match costs goodwill');
  assert.equal(d.weds.length, 0);
  const z = mk(); z.opinion[3][PLAYER] = 40; dip_deliberate(z, 3);
  const oz = z.offers.find((x) => x.kind === 'marry'); assert.ok(oz); assert.equal(oz.expires - oz.t, 120);
  const bz = z.opinion[3][PLAYER]; z.time = oz.expires + 1; z.updateDiplomacy(0.1);
  assert.ok(!z.offers.includes(oz)); assert.equal(z.letters.find((l) => l.id === oz.id).state, 'ignored');
  assert.ok(z.opinion[3][PLAYER] < bz, 'a match left to lapse is spurned');
  // the heir offered is gone before the answer (wed elsewhere): the match lapses with the reason
  const x = mk(); x.opinion[1][PLAYER] = 40; dip_deliberate(x, 1);
  const ox = x.offers.find((q) => q.kind === 'marry'); x.lineOf(1).pop(); x.players[1].heirs -= 1;
  assert.equal(x.applyIntent({ team: PLAYER, type: 'respond', from: 1, accept: true, id: ox.id }), false);
  assert.match(x.diploNote, /no longer of the line|no heir left/); assert.equal(x.weds.length, 0);
  // at war by the answer: off
  const w = mk(); w.opinion[1][PLAYER] = 40; dip_deliberate(w, 1);
  const ow = w.offers.find((q) => q.kind === 'marry'); w.rel[1][PLAYER] = w.rel[PLAYER][1] = 'war';
  assert.equal(w.applyIntent({ team: PLAYER, type: 'respond', from: 1, accept: true, id: ow.id }), false); assert.match(w.diploNote, /at war/);
  // the letter survives a save
  const s = mk(); s.opinion[1][PLAYER] = 40; dip_deliberate(s, 1);
  const r = new Game({ seed: 1, houses: 4, size: MAP_SIZES.small }); r.restore(s.serialize());
  assert.ok(r.offers.some((q) => q.kind === 'marry' && q.heir));
  // kin do not band against kin: judge('coalition') refuses, and the AI's own coalitions leave kin out
  const c = mk(); c.weds.push({ from: 2, to: 3, heir: { name: 'X', age: 20, trait: 'soldier' }, t: 0 });
  c.opinion[2][1] = 60;
  const j = dip_judge(c, 'coalition', 1, 2, { target: 3 });
  assert.equal(j.ok, false); assert.match(j.why, /kin to/);
  const ui = readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8');
  assert.ok(ui.includes("marry: `${uiImg('marks', 'wedding'") && ui.includes("marry: 'Decline'"), 'the letter card has Accept the match and Decline');
});

test('outlaw raiders on the road (T84 slice 2): a party walks out, is met by soldiers, cut down for its plunder; a party out scatters when its fire is taken; a guarded mark sends it home; saved', () => {
  const O = CONFIG.OUTLAW;
  const g = new Game({ seed: 5, houses: 3, ai: false, size: 160, fog: false }), o = g.outlaws[1], p = g.players[PLAYER];
  const tick = (n) => { for (let i = 0; i < n * 4; i++) { g.time += 0.25; g.updateOutlaws(0.25); } };
  for (const v of g.villages) if (Math.hypot(v.x - o.x, v.y - o.y) < O.leash + 2) v.stores.food = 0;   // (only the camel to rob)
  const camel = g.addUnit('camel', PLAYER, o.x + 8, o.y); camel.task = { type: 'idle' }; p.gold = 500;
  if (!g.walk[Math.floor(camel.y) * g.W + Math.floor(camel.x)]) { camel.x = o.x; camel.y = o.y + 8; }
  o.raidT = g.time; g.updateOutlaws(1); const r = o.raid;
  assert.ok(r && r.n === 2, 'a party of two goes out'); assert.equal(o.men + r.n, o.max, 'the band is the fire and the party');
  assert.ok(Math.abs(o.hp + r.hp - o.max * O.hp) < 1e-6, 'health split with the party');
  let i = 0; while (o.raid && !o.raid.back && i++ < 200) { g.time += 0.25; g.updateOutlaws(0.25); }
  assert.equal(p.gold, 500 - O.steal, 'robbed'); assert.equal(o.raid.loot, O.steal);
  // saved with the party on the road
  { const g2 = new Game({ seed: 5, houses: 3, ai: false, size: 160, fog: false }).restore(JSON.parse(JSON.stringify(g.serialize()))); assert.deepEqual(g2.outlaws[1].raid, o.raid, 'the party is saved'); }
  // three footmen in its way home cut it down and take the coin back
  const rx = o.raid.x, ry = o.raid.y, men = [0, 1, 2].map((k) => g.addUnit('footman', PLAYER, rx + 0.5, ry - 1 + k));
  const gold0 = p.gold; let s = 0; while (o.raid && s++ < 120) { for (const u of men) { u.x = o.raid.x + 0.5; u.y = o.raid.y; } g.time += 0.25; g.updateOutlaws(0.25); }
  assert.equal(o.raid, null, 'the party was cut down'); assert.equal(o.men, o.max - 2, 'two fewer at the fire');
  assert.equal(p.gold, gold0 + O.steal, 'the stolen coin taken back'); assert.ok(g.events.some((e) => /cut down raiders of .* and took back 18 coin/.test(e.text)));
  for (const u of men) u.hp = 0; g.cleanup();
  // a guarded mark: the party turns back empty-handed and rejoins the band
  const o0 = g.outlaws[0], camel2 = g.addUnit('camel', PLAYER, o0.x + 7, o0.y); camel2.task = { type: 'idle' };
  if (!g.walk[Math.floor(camel2.y) * g.W + Math.floor(camel2.x)]) { camel2.x = o0.x; camel2.y = o0.y + 7; }
  for (const v of g.villages) if (Math.hypot(v.x - o0.x, v.y - o0.y) < O.leash + 2) v.stores.food = 0;
  o0.raidT = g.time; g.updateOutlaws(1); assert.ok(o0.raid, 'out');
  const guard = g.addUnit('footman', PLAYER, camel2.x + 1, camel2.y); const gold1 = p.gold;
  tick(30); assert.equal(o0.raid, null, 'home again'); assert.equal(o0.men, o0.max, 'all back'); assert.equal(p.gold, gold1, 'nothing robbed');
  guard.hp = 0; g.cleanup();
  // a party out scatters when its fire is taken; what it carried is the band's, in the purse
  o0.raidT = g.time; g.updateOutlaws(1); assert.ok(o0.raid, 'out again'); o0.raid.loot = 10;
  const army = [0, 1, 2, 3].map((k) => g.addUnit('footman', PLAYER, o0.x + 1, o0.y - 1.5 + k)), gold2 = p.gold;
  for (let k = 0; k < 80 && o0.men > 0; k++) { g.time += 0.25; g.updateOutlaws(0.25); }
  assert.equal(o0.men, 0); assert.equal(o0.raid, null, 'the party scattered');
  assert.ok(p.gold - gold2 >= O.purse + 10 - 1e-6, 'its plunder in the purse');
  for (const u of army) u.hp = 0; g.cleanup();
  // a rival weighs the whole band, raiders out included (T-201)
  { const h = new Game({ seed: 5, houses: 3, ai: false, size: 160, fog: false }), R = 2, seat = h.seatOf(R), rp = h.players[R];
    const c = h.outlaws.slice().sort((a, b) => Math.hypot(a.x - seat.x, a.y - seat.y) - Math.hypot(b.x - seat.x, b.y - seat.y))[0];
    assert.ok(Math.hypot(c.x - seat.x, c.y - seat.y) <= Math.max(O.ai.near, h.W * O.ai.reach), 'a camp within reach of house 2 on this seed');
    {
      h.time = O.ai.after; c.raid = { n: 2, hp: 2 * O.hp, x: c.x + 5, y: c.y, path: [], back: false, loot: 0, grain: 0, dealt: {}, t0: 0 }; c.men = c.max - 2;
      const idle = Array.from({ length: 10 }, (_, k) => h.addUnit('footman', R, seat.x + 2 + (k % 5), seat.y + 4 + Math.floor(k / 5)));
      aiClearOutlaws(h, R, rp, seat, h.time);
      const sent = idle.filter((u) => u.task.type === 'amove');
      assert.ok(sent.reduce((a, u) => a + u.hp * h.blowRate(u), 0) >= c.max * O.hp * O.dmg * O.ai.odds, `enough for the whole band (${sent.length} sent)`);
    } }
  // a lone outlaw does not raid
  const o3 = g.outlaws[2]; o3.hp = O.hp * 0.9; o3.men = 1; o3.raidT = g.time; g.updateOutlaws(1); assert.equal(o3.raid, undefined, 'a lone man keeps his fire');
});
test('outlaw camps (T84): placed from the map alone, far from the homes; the band fights men at its fire and raids the unguarded near it; broken for a purse, the hoard and warmer villages; comes back to empty ground; saved; rivals clear the near ones', () => {
  const O = CONFIG.OUTLAW;
  for (const size of [160, 320, 400]) {
    const g = new Game({ seed: 5, houses: 4, ai: false, size }), want = Object.entries(O.count).find(([w]) => size <= +w)[1];
    assert.equal(g.outlaws.length, want, `${want} camps on a ${size} board`);
    assert.deepEqual(new Game({ seed: 5, houses: 4, ai: false, size }).outlaws, g.outlaws, 'the same seed, the same camps');
    for (const o of g.outlaws) {
      assert.equal(g.walk[Math.floor(o.y) * g.W + Math.floor(o.x)], 1, 'on ground a man can stand on');
      for (let t = 0; t < 4; t++) { const st = g.seatOf(t); assert.ok(Math.hypot(st.x - o.x, st.y - o.y) >= size * O.start - 3, 'far from every home'); }
      assert.ok(o.men >= O.min && o.men <= O.max && o.men === o.max && o.hp === o.max * O.hp);
      assert.ok(g.villages.every((v) => Math.hypot(v.x - o.x, v.y - o.y) > 5), 'clear of villages');
    }
    for (const a of g.outlaws) for (const b of g.outlaws) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= size * O.gap - 2);
  }
  assert.equal(new Game({ seed: 5, houses: 3, ai: false, size: 160, tutorial: true }).outlaws.length, 0, 'none in the tutorial');
  const g = new Game({ seed: 5, houses: 3, ai: false, size: 160, fog: false }), o = g.outlaws[0], p = g.players[PLAYER];
  // nothing may be built beside a live camp
  { const r = g.canPlace(PLAYER, 'market', Math.floor(o.x) - 1, Math.floor(o.y) - 1); assert.equal(r.ok, false); assert.match(r.reason, /Outlaws camp here/); }
  // a lone serf at the fire is struck; four footmen break the band
  const raid = (c, max = 60) => { for (let i = 0; i < max * 4 && c.raid; i++) { g.time += 0.25; g.updateOutlaws(0.25); } };   // (slice 2: a raid is walked out and home)
  const serf = g.addUnit('serf', PLAYER, o.x + 1, o.y); const s0 = serf.hp; g.updateOutlaws(1);
  assert.equal(serf.hp, s0, 'a serf at the fire is not cut down between raids'); o.raidT = g.time; g.updateOutlaws(1);
  assert.ok(o.raid && o.raid.n === 2 && o.men === o.max - 2, 'two men go out to rob him, the rest keep the fire'); raid(o);
  assert.equal(serf.hp, s0 - O.hurt, 'he is robbed at the raid'); assert.equal(o.men, o.max, 'the party came home'); serf.hp = 0; g.cleanup();
  const men = [0, 1, 2, 3].map((i) => g.addUnit('footman', PLAYER, o.x + 1.5, o.y - 1.5 + i));
  const gold0 = p.gold, band = o.men; o.loot = 30;
  let steps = 0; while (o.men > 0 && steps++ < 60) g.updateOutlaws(1);
  assert.equal(o.men, 0, 'broken'); assert.ok(steps < 40, `in ${steps} s`);
  assert.ok(men.some((u) => u.hp < u.maxHp), 'the band struck back');
  assert.ok(Math.abs(p.gold - gold0 - (O.purse + 30)) < 1e-6, 'the purse and the hoard');
  assert.ok(g.events.some((e) => /have broken the outlaws of/.test(e.text)));
  assert.ok(o.back > g.time, 'empty for a while'); assert.ok(band >= O.min);
  assert.ok(g.canPlace(PLAYER, 'market', Math.floor(o.x) - 1, Math.floor(o.y) - 1).reason !== undefined ? !/Outlaws/.test(g.canPlace(PLAYER, 'market', Math.floor(o.x) - 1, Math.floor(o.y) - 1).reason || '') : true, 'an empty camp may be built over');
  { const t0 = g.time; g.time = Math.max(60, t0); assert.equal(dueTip(g, new Set(TIP_IDS.filter((x) => x !== 'outlaws')), tipMemory())?.id, 'outlaws', 'a live camp in sight brings the outlaws tip'); g.time = t0; }
  assert.match(outlawWords(g, o).band, /broken/); assert.match(outlawTip(g, o), /Outlaw camp/); assert.match(outlawRule(), /strikes hardest/);
  // it comes back only to empty ground
  g.time = o.back + 1; g.updateOutlaws(1); assert.equal(o.men, 0, 'men still stand near: no band yet');
  for (const u of men) u.hp = 0; g.cleanup(); g.updateOutlaws(1);
  assert.equal(o.men, o.max, 'a new band on empty ground'); assert.ok(g.events.some((e) => /Outlaws have come back/.test(e.text)));
  // a raid: an unguarded camel near the camp loses coin; a guarded one is left alone
  const o2 = g.outlaws[1], camel = g.addUnit('camel', PLAYER, o2.x + O.r + 2, o2.y); p.gold = 500;
  o2.raid = null; o2.men = o2.max; o2.hp = o2.max * O.hp;   // (the long wait above sent a party out at a village: start this camp afresh)
  for (const v of g.villages) if (Math.hypot(v.x - o2.x, v.y - o2.y) < O.leash + 2) v.stores.food = 0;   // (nothing else to rob)
  const guard = g.addUnit('footman', PLAYER, camel.x + 1, camel.y); o2.raidT = g.time; o2.loot = 0; g.updateOutlaws(1);
  assert.equal(p.gold, 500, 'a guarded camel is not robbed'); guard.hp = 0; g.cleanup();
  assert.ok(!o2.raid, 'no party goes out for a guarded camel');
  o2.raidT = g.time; o2.loot = 0; const c0 = camel.hp; g.updateOutlaws(1);
  assert.ok(o2.raid, 'a party walks out'); assert.equal(p.gold, 500, 'nothing taken before it gets there');
  let walked = 0; while (o2.raid && !o2.raid.back && walked++ < 200) { g.time += 0.25; g.updateOutlaws(0.25); }
  assert.ok(walked > 4, `it walks to the camel (${walked} quarter-seconds)`);
  assert.equal(p.gold, 500 - O.steal, 'an unguarded camel is robbed'); assert.ok(camel.hp < c0); assert.equal(o2.raid.loot, O.steal, 'the party carries it');
  raid(o2); assert.equal(o2.loot, O.steal, 'home, it joins the hoard');
  assert.ok(g.events.some((e) => /Outlaws from .* fell on your camel and took 18 coin/.test(e.text)));
  // a raided village of the player loses grain and loyalty; breaking the band warms it again
  camel.hp = 0; g.cleanup();
  const v = g.villages.find((x) => x.owner === PLAYER); const vx = v.x, vy = v.y; v.x = o2.x + O.r + 3; v.y = o2.y; v.stores.food = 100; v.loyalty = 50;
  o2.raidT = g.time; g.updateOutlaws(1); raid(o2);
  assert.equal(v.stores.food, 100 - O.grain); assert.equal(v.loyalty, 50 - O.sour); assert.ok(o2.troubled.includes(v.id));
  const army = [0, 1, 2, 3, 4].map((i) => g.addUnit('footman', PLAYER, o2.x + 1, o2.y - 2 + i));
  for (let i = 0; i < 60 && o2.men > 0; i++) g.updateOutlaws(1);
  assert.equal(o2.men, 0); assert.equal(v.loyalty, 50 - O.sour + O.loyal, 'a troubled village warms to the house that broke the band');
  v.x = vx; v.y = vy; for (const u of army) u.hp = 0; g.cleanup();
  // saved and restored
  const g2 = new Game({ seed: 5, houses: 3, ai: false, size: 160 }).restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.deepEqual(g2.outlaws, g.outlaws);
  { const d = JSON.parse(JSON.stringify(g.serialize())); delete d.outlaws; assert.equal(new Game({ seed: 5, houses: 3, ai: false, size: 160 }).restore(d).outlaws.length, 0, 'an older save keeps none'); }
  // a rival with idle fighters to spare sends enough to the nearest camp it has seen, once a camp each OUTLAW.ai.again s
  const h = new Game({ seed: 5, houses: 3, ai: false, size: 160, fog: false }), near = (t) => h.outlaws.slice().sort((a, b) => Math.hypot(a.x - h.seatOf(t).x, a.y - h.seatOf(t).y) - Math.hypot(b.x - h.seatOf(t).x, b.y - h.seatOf(t).y))[0];
  const R = [1, 2].find((t) => Math.hypot(near(t).x - h.seatOf(t).x, near(t).y - h.seatOf(t).y) <= Math.max(O.ai.near, h.W * O.ai.reach)), seat = h.seatOf(R), c = near(R);
  assert.ok(R != null, 'a rival with a camp within reach on this seed');
  const rp = h.players[R]; h.time = O.ai.after;
  assert.equal(aiClearOutlaws(h, R, rp, seat, h.time), false, 'no fighters: nobody sent');
  const idle = Array.from({ length: 8 }, (_, i) => h.addUnit('footman', R, seat.x + 2 + (i % 4), seat.y + 4 + Math.floor(i / 4)));
  rp.outlawLook = 0; assert.ok(aiClearOutlaws(h, R, rp, seat, h.time), 'sent');
  const sent = idle.filter((u) => u.task.type === 'amove'); assert.ok(sent.length >= 3 && sent.length <= 6, `${sent.length} sent`);
  assert.ok(sent.reduce((a, u) => a + u.hp * h.blowRate(u), 0) >= c.men * O.hp * O.dmg * O.ai.odds, 'strong enough');
  rp.outlawLook = 0; for (const u of sent) u.task = { type: 'idle' };
  const sentAt = rp.outlawGo[c.id]; aiClearOutlaws(h, R, rp, seat, h.time + 1);
  assert.equal(rp.outlawGo[c.id], sentAt, 'not to the same camp again so soon');
});
