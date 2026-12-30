// Auld World - how the houses regard one another.
// Every house keeps an OPINION of every other (-100 hateful .. +100 devoted). It drifts with trade, common enemies, envy of the strongest house,
// and jumps with gifts, broken oaths, sacked villages and slain kings. Leaders judge requests (alliance, trade, peace, "join my war", tribute, aid)
// from opinion, relative strength and their own temper (see KING / TEMPERS in config.js). Rival leaders also write to the player and to each other:
// the same judging code answers a human's request, an AI's request of a human (as a letter with Accept / Decline) and an AI's request of an AI.
import { PLAYER, HOUSES, WAR_MIN, UNITS, FARLANDS, TECH, GEAR, DOCTRINE, RETREAT, PEACE_COIN, KING, SIGNAL, COALITION, CEDE, WORKS, SEASON, MARRY } from './config.js';
import { shortName } from './names.js';

export const DIPLO = {
  every: 6,                     // seconds between a leader's deliberations
  opinionEvery: 5,              // seconds between opinion drifts
  letterGap: 25,                // an AI writes to the player at most this often (overall)
  expire: { treaty: 120, joinwar: 90, tribute: 90, aid: 90, marry: 120 },
  cool: { gift: 45, demand: 150, askwar: 120, askaid: 120, alliance: 90, letter: 240, coalition: 120, marry: MARRY.cool },
  need: { trade: -10, alliance: 30, joinwar: 25, aid: 25, marry: MARRY.need },
  maxLetters: 3,                // unanswered letters waiting on the player
  minGiftGold: 10,
};

// ---- how one house sees another ---------------------------------------------------------------------------
// Four readings, each 0..1 and each with the reasons behind it, all fading with distance (neighbours matter, far houses hardly do):
//   threat     - they endanger us: their keeps and temples sway OUR villages, their soldiers stand in our land, their army outmatches ours nearby
//   temptation - they are a prize: weaker than us, busy with another war, leaderless, broke, a village of theirs close and poorly guarded
//   ties       - reasons to keep the peace: trade, alliance, a common enemy, goodwill, distance, a peace just made
//   weariness  - at war: how long it has lasted, men lost to them, an empty purse, other fronts
// war = what pushes toward war, weighed by the ruler's temper, less the ties; peace = what pushes a house at war to end it.
export const STANCE = { every: 4, near: 28, far: 105, guardR: 14, ultimatum: 45, stale: 180 };   // an ultimatum older than `stale` s is forgotten (T-161)
const clamp01 = (x) => Math.max(0, Math.min(1, x));
// where a house lives: its villages, keeps, towers and barracks
const placesOf = (g, t) => [...g.villagesOf(t), ...g.buildings.filter((b) => b.team === t && b.hp > 0 && b.built >= 1 && (b.kind === 'keep' || b.kind === 'tower' || b.kind === 'barracks'))];
// late autumn (its last SEASON.war.lead seconds) or winter, while the year turns (T81)
export function winterNear(g) { if (!g.seasonOn()) return false; const k = g.seasonKey(); return k === 'winter' || (k === 'autumn' && g.seasonLeft() <= SEASON.war.lead); }
export function stance(g, a, b) {
  const c = (g._stance ||= {}), key = a + '>' + b, hit = c[key];
  if (hit && g.time - hit.at < STANCE.every) return hit;
  const s = readStance(g, a, b); s.at = g.time; c[key] = s; return s;
}
function readStance(g, a, b) {
  const pr = pers(g, a), rel = g.rel[a][b], o = op(g, a, b), sa = strength(g, a), sb = strength(g, b), R = [];
  const why = (kind, w, text, you = text) => { if (w >= 0.12) R.push({ kind, w, text, you }); };   // `you`: the same reason said to their face
  const A = placesOf(g, a), B = placesOf(g, b);
  let d = 1e9, nearB = null;
  for (const x of A) for (const y of B) { const dd = Math.hypot(x.x - y.x, x.y - y.y); if (dd < d) { d = dd; nearB = y; } }
  const prox = clamp01((STANCE.far - d) / (STANCE.far - STANCE.near));
  // threat
  let enc = 0, encV = null;
  for (const v of g.villagesOf(a)) { const pl = (v._pulls || g.pullsFor(v))[b] || 0; /* (Speed, T18: the village's own latest reckoning, at most 0.72 s old) */ if (pl > 0) { enc += pl; if (!encV || pl > encV.pl) encV = { v, pl }; } }
  enc = clamp01(enc / 0.6);
  let foePow = 0, foeN = 0;
  const mine = [...g.villagesOf(a), ...g.buildings.filter((x) => x.team === a && x.hp > 0)];
  const close = new Set();   // (Speed, T18: only units near one of our places can count; the grid finds them, the order below is unchanged)
  for (const m of mine) for (const u of g.unitsNear(m.x, m.y, STANCE.guardR)) if (u.team === b) close.add(u);
  for (const u of g.units) {
    if (u.team !== b || u.hp <= 0 || u.inside || !close.has(u) || !(g.powerOf(u) > 0)) continue;
    if (mine.some((m) => Math.hypot(m.x - u.x, m.y - u.y) < STANCE.guardR)) { foePow += g.powerOf(u); foeN++; }
  }
  const army = clamp01(foePow / Math.max(2, g.powerOfTeam(a) * 0.6));
  const over = clamp01((sb / sa - 1) / 1.5) * prox;
  why('threat', enc, `${nameOf(g, b)} sways ${encV ? encV.v.name : 'our villages'} with buildings at its door`, `your buildings at its door sway our village of ${encV ? encV.v.name : 'ours'}`);
  why('threat', army, `${foeN} of ${nameOf(g, b)}'s soldiers stand in our land`, `${foeN} of your soldiers stand in our land`);
  why('threat', over, `${nameOf(g, b)}'s army outmatches ours, and close by`, 'your army gathers too close to our borders');
  const threat = clamp01(0.45 * enc + 0.45 * army + 0.3 * over);
  // temptation
  const weak = clamp01((sa / sb - 1.1) / 1.4), busy = enemiesOf(g, b).some((x) => x !== a) ? 0.3 : 0, headless = g.kingOf(b) ? 0 : 0.2, broke = g.players[b].broke ? 0.15 : 0;
  let prize = 0, prizeV = null;
  for (const v of g.villagesOf(b)) {
    if (!A.some((x) => Math.hypot(x.x - v.x, x.y - v.y) < STANCE.near + 12)) continue;
    const guard = g.garrisonWeight(v); if (guard < 2) { prize += 0.18; if (!prizeV) prizeV = v; }
  }
  prize = Math.min(0.45, prize);
  why('temptation', weak * prox, `${nameOf(g, b)} is weaker than us`, 'you are weak, and the weak pay for their peace');
  why('temptation', busy * prox, `${nameOf(g, b)} is already at war with ${enemiesOf(g, b).filter((x) => x !== a).map((x) => nameOf(g, x)).join(' and ')}`, 'your wars leave your borders bare');
  why('temptation', headless * prox, `${nameOf(g, b)}'s throne is empty`, 'your throne stands empty');
  why('temptation', broke * prox, `${nameOf(g, b)}'s treasury is empty`, 'your treasury is empty and your soldiers unpaid');
  const routed = g.time - (g.players[b].routT ?? -1e9) < RETREAT.shame ? RETREAT.tempt : 0, rp = Math.max(prox, 0.5);   // their army fled the field lately (news of a rout travels: far houses hear it too)
  why('temptation', routed * rp, `${nameOf(g, b)}'s army fled the field`, 'your army fled the field');
  why('temptation', prize * prox, `${prizeV ? prizeV.name : 'a village of theirs'} lies close and poorly guarded`, `${prizeV ? prizeV.name : 'your village'} lies close to us and poorly guarded`);
  const temptation = clamp01((0.6 * weak + busy + headless + broke + prize) * prox + routed * rp);
  // ties
  const shared = sharedEnemies(g, a, b), settledNow = g.time - g.relSince[a][b] < 240 && rel !== 'war';
  const paid = g.players[a].appeased?.[b], appeased = paid != null && g.time - paid < 300 ? 0.6 : 0;
  const tie = { appeased, trade: rel === 'trade' ? 0.35 : 0, ally: rel === 'alliance' ? 0.8 : 0, common: 0.25 * shared.length, good: o > 0 ? (o / 100) * 0.6 : 0, far: (1 - prox) * 0.6, fresh: settledNow ? 0.5 : 0, dread: 0, kin: wed(g, a, b) ? MARRY.tie : 0 };
  const D = dread(g, a, b); if (D >= 0 && rel !== 'war') tie.dread = 0.3;   // a common dread (T62)
  why('ties', tie.appeased, 'they paid us to keep the peace');
  why('ties', tie.ally, 'we are sworn allies');
  why('ties', tie.trade, 'our caravans trade');
  why('ties', tie.common, `we share an enemy in ${shared.map((x) => nameOf(g, x)).join(' and ')}`);
  why('ties', tie.kin, 'our houses are joined by marriage');
  why('ties', tie.good, 'there is goodwill between us');
  why('ties', tie.far, `${nameOf(g, b)} lies far away`);
  why('ties', tie.fresh, 'a peace newly made');
  why('ties', tie.dread, `we both fear ${D >= 0 ? nameOf(g, D) : ''}`);   // (D is never b, so never 'you' to b's face)
  const ties = Math.min(1.5, Object.values(tie).reduce((x, y) => x + y, 0));
  const grudge = clamp01(-o / 100);
  { const w = (g.whyOp[a + '>' + b] || []).find((x) => x.d < 0)?.why; why('grudge', grudge, w ? `they ${w}` : 'old grievances', w ? `you ${w}` : 'you have wronged us'); }
  // weariness
  let weariness = 0, peace = 0;
  if (rel === 'war') {
    const mins = (g.time - g.relSince[a][b]) / 60, lost = g.losses?.[a + '>' + b] || 0, fronts = enemiesOf(g, a).length - 1;
    weariness = clamp01(mins * 0.07 + lost * 0.035 + (g.players[a].broke ? 0.2 : 0) + 0.2 * fronts);
    why('weariness', clamp01(mins * 0.07), `the war has dragged on ${Math.round(mins)} minutes`);
    why('weariness', clamp01(lost * 0.035), `we have lost ${lost} men to them`);
    why('weariness', 0.2 * fronts, 'we fight on other fronts');
    // the season (T81): a war dragged into winter tires a house, a hungry winter more so
    const cold = g.seasonOn() && g.seasonKey() === 'winter' ? (g.players[a].hungry ? SEASON.war.hungry : SEASON.war.tire) : 0;
    if (cold) { weariness = clamp01(weariness + cold); why('weariness', cold, g.players[a].hungry ? 'our stores are bare and winter bites' : 'the war drags into winter'); }
    peace = clamp01(weariness + clamp01((sb / sa - 1) * 0.5) * 0.6 - temptation * (0.3 + 0.5 * pr.aggr));
  }
  // no time to march (T81): from late autumn to the end of winter a house opens a war only if it is far the stronger
  const late = rel !== 'war' && winterNear(g) && sa < sb * SEASON.war.strong ? SEASON.war.damp : 0;
  why('ties', late, 'winter is no time to march', 'winter is no time to march');
  const war = temptation * (0.45 + 0.65 * pr.aggr) + threat * (0.35 + 0.4 * pr.wary) + grudge * 0.45 - ties * (0.5 + 0.4 * pr.honor) - late;
  R.sort((x, y) => y.w - x.w);
  const mood = rel === 'war' ? (peace >= 0.55 ? 'wants peace' : 'fighting on') : war >= 0.5 ? 'means war' : war >= 0.25 ? 'wary' : ties >= 0.6 ? 'friendly' : 'at ease';
  return { prox, dist: Math.round(d), threat, temptation, ties, grudge, weariness, war, peace, mood, reasons: R, near: nearB };
}

export const ATTITUDES = [[60, 'Devoted'], [30, 'Friendly'], [10, 'Warm'], [-10, 'Neutral'], [-30, 'Cool'], [-60, 'Hostile'], [-101, 'Hateful']];
export const attitudeLabel = (o) => ATTITUDES.find(([min]) => o >= min)[1];

const pers = (g, t) => g.players[t]?.persona || { aggr: 0.5, greed: 0.5, honor: 0.5, wary: 0.5, temper: 'cunning' };
export const nameOf = (g, t) => HOUSES[t].short;
export const leaderName = (g, t) => { const k = g.kingOf(t), p = g.players[t]; return k ? `${k.title} ${shortName(k.name)}` : p.kingName ? `${shortName(p.kingName)}'s regent` : `The regent of ${nameOf(g, t)}`; };
export const op = (g, a, b) => g.opinion[a][b];
export const strength = (g, t) => Math.max(1, g.powerOfTeam(t) + 0.8 * g.villagesOf(t).length);
export const alive = (g, t) => !!g.players[t]?.alive;
export const alliesOf = (g, t) => g.players.filter((q) => q.team !== t && q.alive && g.rel[t][q.team] === 'alliance').map((q) => q.team);
export const enemiesOf = (g, t) => g.players.filter((q) => q.team !== t && q.alive && g.rel[t][q.team] === 'war').map((q) => q.team);
const sharedEnemies = (g, a, b) => enemiesOf(g, a).filter((c) => g.rel[b][c] === 'war');
// the house a and b both dread (T62): the strongest living house other than them, known to both, allied to neither, at least COALITION.lead
// times as strong as each of them; -1 when there is none. `S` (optional) is a strength per team, so a loop over every pair reckons each once.
export function dread(g, a, b, S = null) {
  const st = (t) => (S ? S[t] : strength(g, t));
  let T = -1, sT = 0;
  for (const q of g.players) {
    const c = q.team;
    if (c === a || c === b || !q.alive || !g.known[a][c] || !g.known[b][c] || g.rel[a][c] === 'alliance' || g.rel[b][c] === 'alliance') continue;
    const s = st(c); if (s > sT) { sT = s; T = c; }
  }
  return T >= 0 && sT >= COALITION.lead * Math.max(st(a), st(b)) ? T : -1;
}
// the opinion `to` needs of `from` before it swears an alliance (judge and the AI's own proposals use the same number)
export function allianceNeed(g, to, from) {
  const pr = pers(g, to), base = pr.temper === 'honourable' ? DIPLO.need.alliance - 8 : pr.temper === 'cunning' ? DIPLO.need.alliance - 3 : DIPLO.need.alliance;
  return (dread(g, to, from) >= 0 ? base - COALITION.ease : base) - (wed(g, to, from) ? MARRY.ease : 0);   // (kin by marriage, T69)
}
// T69: the marriage that joins houses a and b (either gave the heir), or null; a fallen house's marriages are history, not ties
export const wed = (g, a, b) => (alive(g, a) && alive(g, b) && (g.weds || []).find((w) => (w.from === a && w.to === b) || (w.from === b && w.to === a))) || null;
export const kinOf = (g, t) => (g.weds || []).filter((w) => (w.from === t || w.to === t)).map((w) => (w.from === t ? w.to : w.from)).filter((c) => alive(g, c));
export const cooled = (g, a, b, kind) => g.time - (g.cool[a + '>' + b + ':' + kind] ?? -1e9) >= DIPLO.cool[kind];
export const stamp = (g, a, b, kind) => { g.cool[a + '>' + b + ':' + kind] = g.time; };

// ---- opinions -----------------------------------------------------------------------------------------
export function shift(g, a, b, d, why) {
  if (a === b || !alive(g, a) || !g.opinion) return;
  const was = g.opinion[a][b];
  g.opinion[a][b] = Math.max(-100, Math.min(100, was + d));
  if (why && Math.abs(d) >= 3) { const l = (g.whyOp[a + '>' + b] ||= []); l.unshift({ t: g.time, d: Math.round(d), why }); if (l.length > 5) l.length = 5; }
}
// slow drift, every opinionEvery seconds: what makes friends and enemies without anyone writing a letter
export function drift(g) {
  const S = g.players.map((p) => (p.alive ? strength(g, p.team) : 0));
  const top = g.players.filter((p) => p.alive).sort((x, y) => S[y.team] - S[x.team])[0]?.team;
  const temple = g.players.map((p) => p.alive && g.hasWork(p.team, 'temple'));   // a Great Temple is spoken of far and wide (T12)
  for (const A of g.players) {
    if (!A.alive || A.team === PLAYER) continue;
    const a = A.team, pr = pers(g, a);
    for (const B of g.players) {
      if (!B.alive || B.team === a || !g.known[a][B.team]) continue;
      const b = B.team, rel = g.rel[a][b]; let d = -g.opinion[a][b] * 0.012;                  // feelings fade toward indifference
      if (rel === 'trade') d += 0.3 + pr.greed * 0.3;
      if (rel === 'alliance') d += 0.45 + pr.honor * 0.25;
      if (rel === 'war') d -= 0.8;
      d += 0.5 * sharedEnemies(g, a, b).length;
      for (const c of alliesOf(g, a)) if (c !== b && g.rel[b][c] === 'war') d -= 1.0;          // you are fighting my friend
      for (const c of enemiesOf(g, a)) if (c !== b && g.rel[b][c] === 'alliance') d -= 0.5;   // you befriend my enemy
      if (temple[b]) d += WORKS.temple.opinion;
      const st = stance(g, a, b); d -= 0.6 * st.threat;   // their keeps over our villages and their soldiers in our land are resented
      const sa = S[a], sb = S[b];
      if (rel !== 'war' && dread(g, a, b, S) >= 0) d += COALITION.warm;                       // a common dread: a house far stronger than both (T62)
      if (rel !== 'alliance') {
        if (sb > sa * 1.8) d -= 0.25 + pr.greed * 0.3;                                         // envy of the stronger
        if (b === top && rel !== 'trade') d -= 0.25;                                           // balance of power: the strongest is watched by all
        if (sb < sa * 0.5 && pr.aggr > 0.55) d -= 0.3;                                         // contempt for the weak, from the warlike
      }
      g.opinion[a][b] = Math.max(-100, Math.min(100, g.opinion[a][b] + d));
    }
  }
}

// ---- judging requests ---------------------------------------------------------------------------------
const settled = (g, a, b) => g.time - g.relSince[a][b] < 240;   // a peace just made is not broken at once
const yes = (extra = {}) => ({ ok: true, ...extra });
const no = (why) => ({ ok: false, why });
// `to` (an AI house) answers a request from `from`. kind: trade | peace | alliance | joinwar {target} | coalition {target} | tribute {amount} | aid {amount} | flare {foe, x, y}
export function judge(g, kind, from, to, ctx = {}) {
  const pr = pers(g, to), o = op(g, to, from), N = nameOf(g, from), me = leaderName(g, to);
  const sTo = strength(g, to), sFrom = strength(g, from), rel = g.rel[to][from];
  switch (kind) {
    case 'trade': {
      if (o < (pr.greed > 0.6 ? DIPLO.need.trade - 15 : DIPLO.need.trade)) return no(`${me} does not trust ${N} enough to trade (${attitudeLabel(o).toLowerCase()}).`);
      return yes();
    }
    case 'peace': {
      const bound = boundTo(g, to, from);   // a coalition member makes no peace of its own (T66)
      if (bound) return no(`${me} is sworn to the coalition under ${leaderName(g, bound.leader)} of ${nameOf(g, bound.leader)}: treat with ${leaderName(g, bound.leader)}.`);
      if (o < -60 - Math.min(25, (ctx.coin || 0) / 20)) return no(`${me} will hear nothing from ${N} (${attitudeLabel(o).toLowerCase()}).`);   // (coin softens even a bitter enemy, a little)
      return yes();
    }
    case 'alliance': {
      if (rel === 'war') return no('End the war first.');
      const need = allianceNeed(g, to, from), D = dread(g, to, from);
      if (o < need) return no(`${me} does not yet count ${N} a friend (${attitudeLabel(o)}, ${o >= 0 ? '+' : ''}${Math.round(o)}; needs ${need}${D >= 0 ? `, less for fear of ${nameOf(g, D)}` : ''}). Trade, gifts and common enemies warm him.`);
      if (rel !== 'alliance' && alliesOf(g, to).length >= 2) return no(`${me} is already bound by two oaths.`);
      for (const c of alliesOf(g, to)) if (c !== from && g.rel[from][c] === 'war') return no(`${me} is bound to ${nameOf(g, c)}, whom you are fighting.`);
      if (pr.temper === 'cunning' && sFrom < sTo * 0.7) return no(`${me} sees no use in an alliance with the weak.`);
      if (pr.temper === 'warlike' && !enemiesOf(g, to).length && !sharedEnemies(g, to, from).length && D < 0) return no(`${me}: "Give me a common enemy and we will talk."`);
      return yes();
    }
    case 'marry': {   // T69: `from` offers an heir of its line in marriage to `to`'s house
      if (rel === 'war') return no('End the war first.');
      if (wed(g, to, from)) return no(`${me}'s house and ${N} are already joined by marriage.`);
      { const c = coalitionOf(g, to); if (c && c.against === from) return no(`${me} is sworn to a coalition against ${N}.`); }
      if (o < DIPLO.need.marry) return no(`${me} will not join his line to ${N}'s (${attitudeLabel(o).toLowerCase()}, ${o >= 0 ? '+' : ''}${Math.round(o)}; needs ${DIPLO.need.marry}). Trade, gifts and common enemies warm him.`);
      if (pr.temper === 'cunning' && sFrom < sTo * 0.5) return no(`${me} sees nothing to gain in kinship with so small a house.`);
      return yes();
    }
    case 'joinwar': {
      const T = ctx.target;
      if (T === to || T === from || !alive(g, T)) return no('There is no such foe.');
      if (g.truce?.(to, T)) return no(`${me} keeps the peace with ${nameOf(g, T)} for now.`);   // (the tutorial's truce, T57)
      if (rel !== 'alliance' && o < DIPLO.need.joinwar) return no(`${me} is not close enough to ${N} to take up their quarrels.`);
      if (g.rel[to][T] === 'war') return yes({ already: true });
      if (g.rel[to][T] === 'alliance') return no(`${nameOf(g, T)} is ${me}'s ally.`);
      if (!g.known[to][T]) return no(`${me} has not even met ${nameOf(g, T)}.`);
      if (settled(g, to, T)) return no(`${me} has only just made peace with ${nameOf(g, T)}.`);
      if (pr.honor > 0.65 && g.rel[to][T] === 'trade') return no(`${me} trades with ${nameOf(g, T)} and will not betray a treaty.`);
      const sT = strength(g, T), bar = sT * (0.8 + pr.wary * 0.7) * (op(g, to, T) < -20 ? 0.7 : 1);
      if (sTo + sFrom < bar) return no(`${me}: "${nameOf(g, T)} is too strong for the two of us."`);
      return yes();
    }
    case 'tribute': {
      const amount = ctx.amount || 0, bar = 1.7 - pr.wary * 0.5 + (pr.honor > 0.7 ? 0.5 : 0);
      if (g.players[to].gold < amount) return no(`${me} has not that much coin.`);
      if (sFrom / sTo < bar) return no(`${me} laughs: "Come and take it, ${N}."`);
      return yes();
    }
    case 'coalition': {   // join `from`'s coalition against ctx.target (T68): the same grievance the AI's coalitions need is checked by the caller
      const T = ctx.target, sT = strength(g, T);
      if (g.truce?.(to, T)) return no(`${me} keeps the peace with ${nameOf(g, T)} for now.`);
      if (rel === 'war') return no(`${me} is at war with ${N}.`);
      if (coalitionOf(g, to)) return no(`${me} is already sworn to a coalition.`);
      if (g.rel[to][T] === 'alliance') return no(`${nameOf(g, T)} is ${me}'s ally.`);
      if (wed(g, to, T)) return no(`${me}'s house is kin to ${nameOf(g, T)} by marriage.`);   // T69 slice 2
      if (!g.known[to][T]) return no(`${me} has not even met ${nameOf(g, T)}.`);
      if (g.rel[to][T] !== 'war' && settled(g, to, T)) return no(`${me} has only just made peace with ${nameOf(g, T)}.`);
      if (sT < COALITION.lead * sTo) return no(`${me} does not fear ${nameOf(g, T)} enough.`);
      const need = DIPLO.need.joinwar - COALITION.ease;
      if (rel !== 'alliance' && o < need) return no(`${me} is not close enough to ${N} to follow them (${attitudeLabel(o).toLowerCase()}, ${o >= 0 ? '+' : ''}${Math.round(o)}; needs ${need}).`);
      if (pr.honor > 0.65 && g.rel[to][T] === 'trade') return no(`${me} trades with ${nameOf(g, T)} and will not betray a treaty.`);
      return yes();
    }
    case 'flare': {   // an ally's signal (T54), or a coalition leader's on its foe (T70): ctx { foe, x, y }; whether `to` has soldiers to spare is the AI's to say (answerFlare in ai.js)
      const F = ctx.foe, c = rel === 'alliance' ? null : coalitionOf(g, to);
      const led = c && c.state === 'war' && c.leader === from && c.leader !== to;   // a coalition `from` leads at war (T70)
      if (rel !== 'alliance' && !led) return no(`${me} is not ${N}'s ally${c ? ' and is sworn to another coalition' : ''}.`);
      if (led && F !== c.against) return no(`${me} is sworn to your coalition against ${nameOf(g, c.against)} only, and sees none of theirs at the mark.`);
      if (F == null || F < 0) return no(`${me} sees no foe of ${N} at the mark.`);
      if (g.truce?.(to, F)) return no(`${me} keeps the peace with ${nameOf(g, F)} for now.`);
      if (g.rel[to][F] !== 'war') return no(`${me} is not at war with ${nameOf(g, F)}; ask him on the Council to join your war first.`);
      const seat = g.seatOf(to);
      if (!seat) return no(`${me} has lost his seat and has no host to send.`);
      if (Math.hypot(seat.x - ctx.x, seat.y - ctx.y) > SIGNAL.reach * g.W) return no(`${me}: "That is too far from my halls, ${N}."`);
      return yes();
    }
    case 'aid': {
      const amount = ctx.amount || 0;
      if (o < DIPLO.need.aid) return no(`${me} owes ${N} nothing yet.`);
      if (g.players[to].gold < amount * 2.5) return no(`${me} cannot spare the coin.`);
      return yes();
    }
  }
  return no('Unknown request.');
}

// why two houses are sworn to each other, as the Council says it (T62): the foes they share, the house they both dread, else old friendship
export function pactWhy(g, a, b) {
  const shared = sharedEnemies(g, a, b), D = dread(g, a, b), r = [];
  if (shared.length) r.push(`against ${shared.map((c) => (c === PLAYER ? 'you' : nameOf(g, c))).join(' and ')}`);
  if (D >= 0 && !shared.includes(D)) r.push(`for fear of ${D === PLAYER ? 'you' : nameOf(g, D)}`);
  return r.join(', ') || 'in friendship';
}
// two rival houses swear an alliance (T62): the news reaches the player when he has met either of them, with the reason
function swore(g, a, b) {
  const text = `${nameOf(g, a)} and ${nameOf(g, b)} swear an alliance, ${pactWhy(g, a, b)}.`;
  record(g, a, b, 'alliance', text, 'note');
  // setRelation has just written the bare line of news; it becomes this one, with the reason (a coalition against you is your news, with a warning)
  const A = g.players[a].name, B = g.players[b].name, ev = g.events.findLast((e) => e.team === -1 && e.text === `${A} and ${B} swear an alliance.`);
  if (ev) { ev.text = text; if (aimedAtPlayer(g, a, b)) { ev.team = PLAYER; ev.kind = 'warn'; } }
  else g.log(aimedAtPlayer(g, a, b) ? PLAYER : -1, text, aimedAtPlayer(g, a, b) ? 'warn' : 'info');
}
const aimedAtPlayer = (g, a, b) => sharedEnemies(g, a, b).includes(PLAYER) || dread(g, a, b) === PLAYER;

// ---- coalition wars (T66): houses that dread the same runaway house, and were wronged by it, go to war on it together ------------------------
// g.coalitions: [{ id, against, leader, members, since, state: 'ultimatum' | 'war', what, at, letter }]. Members are AI houses; one coalition
// per house, one against a house. The leader speaks for all: the leader's ultimatum, war and peace are the coalition's.
export const coalitionOf = (g, t) => (g.coalitions || []).find((c) => c.members.includes(t)) || null;
export const coalitionAgainst = (g, D) => (g.coalitions || []).find((c) => c.against === D) || null;
// a house bound by its coalition: a member, not the leader, at war with the coalition's foe (it makes no peace of its own)
export const boundTo = (g, t, foe) => { const c = coalitionOf(g, t); return c && c.state === 'war' && c.against === foe && c.leader !== t ? c : null; };
// a wrong done to `victim` by `by` (a village taken, a king slain, a war declared), remembered for COALITION.wrongFor seconds
export function wronged(g, victim, by, what) {
  if (victim == null || by == null || victim < 0 || by < 0 || victim === by) return;
  (g.wrongs ||= {})[victim + '>' + by] = { t: g.time, what };
}
export const wrongOf = (g, m, D) => { const w = g.wrongs?.[m + '>' + D]; return w && g.time - w.t <= COALITION.wrongFor ? w : null; };
const andList = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
const who = (g, t, viewer) => (t === viewer ? 'you' : nameOf(g, t));
// how the Council says a coalition: "the coalition of Wessex, Ynglings and Sassan under King Harald of Ynglings, against you (they took Glenmore)"
export function coalitionWords(g, c, viewer = PLAYER) {
  const names = c.members.map((m) => (m === c.leader ? `${who(g, m, viewer)} (leading)` : who(g, m, viewer)));
  return `${andList(names)} against ${who(g, c.against, viewer)}${c.state === 'ultimatum' ? ', an ultimatum waiting' : ''}: ${nameOf(g, c.leader)} says ${who(g, c.against, viewer)} ${c.what}`;
}
function endCoalition(g, c, text) {
  g.coalitions = g.coalitions.filter((x) => x !== c);
  (g.coalEnd ||= {})[c.against] = g.time;
  if (text) { const mine = c.against === PLAYER || g.known[PLAYER][c.against] || c.members.some((m) => g.known[PLAYER][m]); record(g, c.leader, c.against, 'note', text, 'note'); g.log(mine ? PLAYER : -1, text, 'info'); }
}
function declareCoalition(g, c) {
  c.state = 'war';
  for (const m of c.members) if (g.rel[m][c.against] !== 'war' && !(settled(g, m, c.against) && g.rel[m][c.against] !== 'war')) g.setRelation(m, c.against, 'war');
  c.members = c.members.filter((m) => g.rel[m][c.against] === 'war');
  if (!c.members.includes(c.leader) || c.members.length < 2) { endCoalition(g, c, null); return; }
  const text = `A coalition under ${leaderName(g, c.leader)} of ${nameOf(g, c.leader)} (${andList(c.members.map((m) => nameOf(g, m)))}) declares war on ${nameOf(g, c.against)}, who ${c.what}.`;
  record(g, c.leader, c.against, 'warning', text, 'note');
  const mine = c.against === PLAYER || g.known[PLAYER][c.against] || c.members.some((m) => g.known[PLAYER][m]);
  g.log(mine ? PLAYER : -1, text, c.against === PLAYER ? 'war' : 'warn');
  // the player, if he too dreads the foe and is free of it, is asked to march with them (an ordinary call to arms: Accept declares his war)
  const P = g.players[PLAYER], D = c.against;
  if (D !== PLAYER && P?.alive && g.known[PLAYER][D] && g.known[PLAYER][c.leader] && g.rel[PLAYER][D] !== 'war' && g.rel[PLAYER][D] !== 'alliance' && g.rel[PLAYER][c.leader] !== 'war'
    && strength(g, D) >= COALITION.lead * strength(g, PLAYER) && !g.truce?.(PLAYER, D) && !g.offers.some((o) => o.kind === 'joinwar' && o.from === c.leader && o.to === PLAYER)) {
    writeLetter(g, c.leader, PLAYER, 'joinwar', { target: D, text: `${leaderName(g, c.leader)} of ${nameOf(g, c.leader)}: "${nameOf(g, D)} grows too mighty for any of us alone, and ${andList(c.members.map((m) => nameOf(g, m)))} have taken up arms against it. March with us."` });
  }
}
// every COALITION.every seconds (updateDiplomacy): tend the coalitions there are, then let new ones form
export function updateCoalitions(g) {
  g.coalitions ||= [];
  for (const c of [...g.coalitions]) {
    const D = c.against, L = () => `${leaderName(g, c.leader)} of ${nameOf(g, c.leader)}`;
    if (!alive(g, D)) { endCoalition(g, c, `The coalition against ${nameOf(g, D)} disbands: its work is done.`); continue; }
    c.members = c.members.filter((m) => alive(g, m) && g.rel[m][D] !== 'alliance');
    if (c.state === 'ultimatum') {
      if (!c.members.includes(c.leader)) { g.offers = g.offers.filter((o) => o.id !== c.letter); endCoalition(g, c, null); continue; }
      const paid = g.players[c.leader].appeased?.[D];
      if (paid != null && paid >= c.at) { endCoalition(g, c, `${L()}: "Wisely done. The coalition stands down."`); continue; }
      if (g.offers.some((o) => o.id === c.letter) && g.time - c.at < STANCE.ultimatum) continue;
      g.offers = g.offers.filter((o) => o.id !== c.letter);
      declareCoalition(g, c); continue;
    }
    if (!c.members.includes(c.leader)) {   // the leader's house fell or turned: the strongest member at war leads
      const next = c.members.filter((m) => g.rel[m][D] === 'war').sort((x, y) => strength(g, y) - strength(g, x) || x - y)[0];
      if (next == null) { endCoalition(g, c, null); continue; }
      c.leader = next;
    }
    if (g.rel[c.leader][D] !== 'war') {   // the leader made peace: the members make it with him
      for (const m of c.members) if (m !== c.leader && g.rel[m][D] === 'war') g.setRelation(m, D, 'peace');
      endCoalition(g, c, `The coalition under ${L()} makes peace with ${nameOf(g, D)}, and every house in it makes peace too.`); continue;
    }
    c.members = c.members.filter((m) => g.rel[m][D] === 'war');
    if (c.members.length < 2) endCoalition(g, c, `The coalition against ${nameOf(g, D)} breaks up.`);
  }
  if (g.time < COALITION.from) return;
  const S = g.players.map((p) => (p.alive ? strength(g, p.team) : 0));
  for (const Q of g.players) {
    const D = Q.team;
    if (!Q.alive || coalitionAgainst(g, D) || g.time - (g.coalEnd?.[D] ?? -1e9) < COALITION.again) continue;
    const members = g.players.filter((p) => {
      const m = p.team;
      return p.alive && p.ai && m !== D && g.known[m][D] && g.rel[m][D] !== 'alliance' && !wed(g, m, D) && !g.truce?.(m, D) && !coalitionOf(g, m)
        && S[D] >= COALITION.lead * S[m] && (g.rel[m][D] === 'war' || !settled(g, m, D));
    }).map((p) => p.team);
    const hurt = members.filter((m) => wrongOf(g, m, D));
    if (members.length < COALITION.min || !hurt.length) continue;
    const leader = hurt.sort((x, y) => S[y] - S[x] || x - y)[0];
    const c = { id: g.nextCoalition = (g.nextCoalition || 0) + 1, against: D, leader, members, since: g.time, state: 'war', what: wrongOf(g, leader, D).what, at: g.time, letter: null };
    g.coalitions.push(c);
    if (D !== PLAYER) { declareCoalition(g, c); continue; }
    // against the player: the leader's ultimatum, for all of them, first (DEMANDS: warn the player before declaring war)
    c.state = 'ultimatum';
    const purse = Math.floor(g.players[PLAYER].gold || 0), amount = Math.min(Math.floor(purse / 10) * 10, Math.max(60, Math.round((purse * COALITION.purse) / 10) * 10));
    const others = andList(members.filter((m) => m !== leader).map((m) => nameOf(g, m)));
    const o = writeLetter(g, leader, PLAYER, 'tribute', { amount, text: `${leaderName(g, leader)} of ${nameOf(g, leader)}, speaking also for ${others}: "You ${c.what}. ${andList(members.map((m) => nameOf(g, m)))} stand together against you. ${amount ? `Send ${amount} coin and we stand down` : 'You have nothing to give: bend the knee and we stand down'}, or we all march."` });
    c.letter = o.id;
  }
}

// ---- a house calls a coalition itself (T68; CK3's coalition pacts): the player could only ask rivals one by one to join a war, while the AI ----
// banded together by the rule above. callCoalition(g, a, D): `a` (any house) has been wronged by D lately and fears it (D is COALITION.lead
// times as strong); every AI house `a` has met is asked at once, each answering by judge('coalition'); with at least COALITION.min - 1 willing,
// `a` leads them against D under the same rules (no separate peace; the leader's peace is everyone's). Refused with reasons.
// coalitionCall: whether a call can be made at all, and who would be asked (the Council's button and its tip)
export function coalitionCall(g, a, D) {
  const N = alive(g, D) ? nameOf(g, D) : 'that house';
  if (D === a || !alive(g, D) || !g.known[a][D]) return no('There is no such foe.');
  if (g.truce?.(a, D)) return no(`You keep the peace with ${N} for now.`);
  if (g.time < COALITION.from) return no(`Too early: no house binds itself to a coalition before minute ${Math.ceil(COALITION.from / 60)}.`);
  if (g.rel[a][D] === 'alliance') return no(`${N} is your ally.`);
  if (coalitionOf(g, a)) return no('You are already sworn to a coalition.');
  if (coalitionOf(g, D) || coalitionAgainst(g, D)) return no(`${N} is already in a coalition war.`);
  const since = g.time - (g.coalEnd?.[D] ?? -1e9);
  if (since < COALITION.again) return no(`The last coalition against ${N} ended only ${Math.floor(since)} s ago (none again for ${COALITION.again} s).`);
  if (g.rel[a][D] !== 'war' && settled(g, a, D)) return no(`You made peace with ${N} only just.`);
  const w = wrongOf(g, a, D);
  if (!w) return no(`${N} has done you no wrong in the last ${Math.round(COALITION.wrongFor / 60)} minutes: a coalition needs a grievance (a village taken, a king slain, a war declared on you).`);
  const sD = strength(g, D), sA = strength(g, a);
  if (sD < COALITION.lead * sA) return no(`${N} is not mighty enough to fear: a coalition stands against a house ${COALITION.lead} times as strong as each of its members.`);
  if (!cooled(g, a, D, 'coalition')) return no('The houses heard your last call only lately.');
  const asked = g.players.filter((p) => p.alive && p.ai && p.team !== a && p.team !== D && g.known[a][p.team]).map((p) => p.team);
  if (asked.length < COALITION.min - 1) return no(`You know too few houses to call (${asked.length}; you need ${COALITION.min - 1} to answer).`);
  return yes({ asked, what: w.what });
}
export function callCoalition(g, a, D) {
  const can = coalitionCall(g, a, D);
  if (!can.ok) return can;
  stamp(g, a, D, 'coalition');
  const willing = [], refused = [];
  for (const m of can.asked) { const j = judge(g, 'coalition', a, m, { target: D }); if (j.ok) willing.push(m); else refused.push({ t: m, why: j.why }); }
  for (const r of refused) record(g, r.t, a, 'askwar', `${leaderName(g, r.t)} of ${nameOf(g, r.t)} will not join your coalition: ${r.why}`, 'declined');
  if (willing.length < COALITION.min - 1) {
    const why = `Too few answer your call against ${nameOf(g, D)} (${willing.length ? andList(willing.map((m) => nameOf(g, m))) + ' would; ' : ''}${COALITION.min - 1} are needed). ${refused.map((r) => r.why).join(' ')}`;
    return no(why);
  }
  const c = { id: g.nextCoalition = (g.nextCoalition || 0) + 1, against: D, leader: a, members: [a, ...willing], since: g.time, state: 'war', what: can.what, at: g.time, letter: null };
  (g.coalitions ||= []).push(c);
  for (const m of willing) { shift(g, m, a, 4, `leads us against ${nameOf(g, D)}`); shift(g, a, m, 4, 'answered our call'); }
  declareCoalition(g, c);
  if (!g.coalitions.includes(c)) return no(`The coalition against ${nameOf(g, D)} came to nothing.`);
  return yes({ coalition: c, willing, refused });
}

// ---- effects of an accepted request (shared by every route) ------------------------------------------------
export function exec(g, kind, from, to, ctx = {}) {   // `from` asked, `to` agreed
  switch (kind) {
    case 'alliance': g.setRelation(from, to, 'alliance'); shift(g, to, from, 6, 'sealed our alliance'); shift(g, from, to, 6, 'sealed our alliance'); break;
    case 'joinwar': { const T = ctx.target; if (g.rel[to][T] !== 'war') g.setRelation(to, T, 'war'); shift(g, from, to, 12, `joined our war on ${nameOf(g, T)}`); shift(g, to, from, 6, 'asked and was heard'); break; }
    case 'tribute': g.players[to].gold -= ctx.amount; g.earn(from, 'tribute', ctx.amount); (g.players[from].appeased ||= {})[to] = g.time; g._stance = {}; shift(g, to, from, -6, 'took tribute'); shift(g, from, to, 5, 'paid tribute'); break;
    case 'aid': g.players[to].gold -= ctx.amount; g.earn(from, 'tribute', ctx.amount); shift(g, from, to, 15, 'sent aid'); shift(g, to, from, 4, 'a friend in need'); break;
  }
}
// the answer to a request that was declined or ignored
export function snubbed(g, kind, from, to, ctx = {}) {
  const pr = pers(g, from);
  switch (kind) {
    case 'alliance': shift(g, from, to, -4, 'refused our alliance'); break;
    case 'joinwar': shift(g, from, to, g.rel[from][to] === 'alliance' ? -15 : -8, `would not join our war on ${nameOf(g, ctx.target)}`); break;
    case 'tribute': shift(g, from, to, -15 - pr.aggr * 8, 'defied our demand'); g.players[from].defied = g.players[from].defied || {}; g.players[from].defied[to] = g.time; break;
    case 'aid': shift(g, from, to, -3, 'refused help'); break;
    case 'marry': shift(g, from, to, -MARRY.snub, 'spurned our match'); break;   // T69 slice 2
  }
}

// ---- speech -------------------------------------------------------------------------------------------------
const LINES = {
  alliance: {
    warlike: (a, b) => `Stand with me, ${b}. Together our spears will be a wall no house can break. Let us swear an alliance.`,
    mercantile: (a, b) => `Our coffers and our caravans prosper side by side, ${b}. Let us bind it with an alliance.`,
    honourable: (a, b) => `I have found you true, ${b}. I offer my hand and my word in an alliance of our houses.`,
    cunning: (a, b) => `The valley grows crowded, ${b}. Two crowns stand firmer than one: shall we ally?`,
  },
  joinwar: {
    warlike: (a, b, t) => `${t} has wronged me and must burn. Declare war on them beside me, ${b}!`,
    mercantile: (a, b, t) => `${t} hoards what should be traded freely. Join me against them and share the spoils.`,
    honourable: (a, b, t) => `${t} has broken faith with me. I ask my friend ${b} to stand against them.`,
    cunning: (a, b, t) => `${t} grows too strong, ${b}. Better we fall on them now, together, than one by one later.`,
  },
  tribute: {
    warlike: (a, b, amt) => `My armies stand at your gates, ${b}. Send ${amt} coin and I may call them home.`,
    mercantile: (a, b, amt) => `Protection is a service, ${b}, and services are paid for. ${amt} coin will do.`,
    honourable: (a, b, amt) => `I do not ask lightly, ${b}: ${amt} coin, as the weaker house owes the stronger.`,
    cunning: (a, b, amt) => `A small gift of ${amt} coin, ${b}, would keep our friendship cheap and your borders quiet.`,
  },
  aid: {
    warlike: (a, b, amt) => `My war chest runs low, ${b}. Lend me ${amt} coin and I will remember it.`,
    mercantile: (a, b, amt) => `A loan of ${amt} coin, ${b}, and I will see it repaid in goodwill many times over.`,
    honourable: (a, b, amt) => `I am hard pressed, ${b}. I ask my friend for ${amt} coin and will not forget it.`,
    cunning: (a, b, amt) => `A friend would lend ${amt} coin in a lean season, ${b}. I do not forget who did.`,
  },
  marry: {   // T69 slice 2: ctx.heir, the rival's own heir offered into the player's line
    warlike: (a, b, h) => `Our spears have stood near each other long enough, ${b}. Take ${h} of my line into yours, and let our blood stand together too.`,
    mercantile: (a, b, h) => `A match is the surest contract, ${b}. I offer ${h} of my line in marriage to yours.`,
    honourable: (a, b, h) => `I would join our houses in honour, ${b}. ${h} of my line is yours in marriage, if you will have the match.`,
    cunning: (a, b, h) => `Kin do not knife kin, ${b}, or not often. ${h} of my line would wed into yours: what say you?`,
  },
  peace: {
    warlike: () => 'Enough blood for now. I will take peace, until I am ready again.',
    mercantile: () => 'War is bad for trade. Let us make peace and open the roads.',
    honourable: () => 'Too many have died. I offer peace, with honour on both sides.',
    cunning: () => 'Our quarrel serves only our rivals. Let us make peace.',
  },
};
export function voice(g, kind, from, to, ctx = {}) {
  const t = pers(g, from).temper, f = LINES[kind]?.[t] || LINES[kind]?.cunning;
  const body = f ? f(nameOf(g, from), leaderName(g, to).replace(/^.* /, ''), ctx.target != null ? nameOf(g, ctx.target) : ctx.heir ?? ctx.amount) : '';
  return `${leaderName(g, from)} of ${nameOf(g, from)}: "${body}"`;
}

// ---- letters ------------------------------------------------------------------------------------------------
// A letter to the human is an entry in g.offers (it waits for Accept / Decline) and in g.letters (the history shown on the Council screen).
export function writeLetter(g, from, to, kind, ctx = {}) {
  const text = ctx.text || voice(g, kind, from, to, ctx);
  const o = { id: g.nextLetter++, from, to, kind: kind === 'peace' || kind === 'alliance' || kind === 'trade' ? 'treaty' : kind, state: ctx.state || (kind === 'peace' || kind === 'alliance' || kind === 'trade' ? kind : undefined), target: ctx.target, amount: ctx.amount, cede: ctx.cede, cedeV: ctx.cedeV, heir: ctx.heir, text, t: g.time, expires: g.time + (DIPLO.expire[kind === 'peace' || kind === 'alliance' || kind === 'trade' ? 'treaty' : kind] || 90) };
  g.offers.push(o);
  record(g, from, to, o.kind === 'treaty' ? o.state : kind, text, 'open', o.id);
  g.log(PLAYER, text, 'info');
  return o;
}
export function notice(g, from, to, kind, text) {   // a letter that needs no answer
  record(g, from, to, kind, text, 'note');
  if (to === PLAYER || from === PLAYER) g.log(PLAYER, text, kind === 'warning' ? 'warn' : 'info');
}
export function record(g, from, to, kind, text, state, id = null) {
  g.letters.unshift({ id: id ?? g.nextLetter++, t: g.time, from, to, kind, text, state });
  if (g.letters.length > 60) g.letters.length = 60;
}
export function settleLetter(g, id, state) { const l = g.letters.find((x) => x.id === id); if (l) l.state = state; }

// ---- going to war: a house that means war on another names its grievance first; against the human it waits STANCE.ultimatum seconds
// for things to change (a keep pulled down, soldiers withdrawn, a gift) before it declares. Called from ai.js. Returns true once at war.
export function pressWar(g, team, b) {
  if (g.rel[team][b] === 'war') return true;
  if (g.truce?.(team, b)) return false;   // the tutorial's truce (T04)
  const p = g.players[team], s = stance(g, team, b), top = s.reasons.find((r) => r.kind !== 'ties' && r.kind !== 'weariness');
  const text = top ? top.text : `${nameOf(g, b)} stands in our way`;
  if (b !== PLAYER) {
    g.setRelation(team, b, 'war');
    record(g, team, b, 'warning', `${leaderName(g, team)} of ${nameOf(g, team)} declares war on ${nameOf(g, b)}: ${text}.`, 'note');
    return true;
  }
  let u = p.ultimatum; const said = top ? top.you : 'you stand in our way';
  // an ultimatum the house let drop (it turned elsewhere, or winter came) is old news: a war months later is warned afresh (T-161)
  if (u && u.to === b && g.time - u.at > STANCE.stale) { g.offers = g.offers.filter((o) => o.id !== u.id); p.ultimatum = u = null; }
  if (!u || u.to !== b) {
    if (p.appeased?.[b] != null && g.time - p.appeased[b] < 300) return false;   // they paid: the peace is kept a while
    const purse = Math.floor(g.players[b].gold || 0), amount = Math.min(Math.floor(purse / 10) * 10, Math.max(40, Math.min(300, Math.round((purse * 0.25) / 10) * 10)));   // never more than they hold, so Accept always works
    const o = writeLetter(g, team, b, 'tribute', { amount, text: `${leaderName(g, team)} of ${nameOf(g, team)}: "${said[0].toUpperCase() + said.slice(1)}. ${amount ? `Send ${amount} coin to keep the peace` : 'You have nothing to give: bend the knee and swear to keep the peace'}, or it is war."` });
    p.ultimatum = { to: b, at: g.time, id: o.id };
    return false;
  }
  const answered = !g.offers.some((o) => o.id === u.id);
  if (p.appeased?.[b] != null && p.appeased[b] >= u.at) { p.ultimatum = null; notice(g, team, b, 'note', `${leaderName(g, team)} of ${nameOf(g, team)}: "Wisely done. The peace holds."`); return false; }
  if (!answered && g.time - u.at < STANCE.ultimatum) return false;
  g.offers = g.offers.filter((o) => o.id !== u.id);
  p.ultimatum = null;
  if (s.war < 0.4) { notice(g, team, b, 'note', `${leaderName(g, team)} of ${nameOf(g, team)}: "So be it. For now we keep the peace."`); return false; }
  notice(g, team, b, 'warning', `${leaderName(g, team)} of ${nameOf(g, team)}: "${answered ? 'You refuse me' : 'You did nothing'}. This is war."`);
  g.setRelation(team, b, 'war');
  return true;
}

// ---- what a leader does of his own accord ----------------------------------------------------------------------
export function deliberate(g, team) {
  const p = g.players[team], pr = pers(g, team);
  if (!p.alive || g.time < 90) return;
  const myS = strength(g, team);
  const waiting = g.offers.filter((o) => o.to === PLAYER).length;
  const canWrite = () => g.offers.filter((o) => o.to === PLAYER).length < DIPLO.maxLetters && g.time - (p.lastLetter ?? -1e9) >= DIPLO.letterGap;
  const wrote = () => { p.lastLetter = g.time; };
  for (const q of g.players) {
    if (!q.alive || q.team === team || !g.known[team][q.team]) continue;
    const b = q.team, rel = g.rel[team][b], o = op(g, team, b), human = b === PLAYER;
    if (g.truce?.(team, b)) continue;   // the tutorial's truce (T04): no demands, threats or offers while the learner reads
    // allies take up each other's wars
    if (rel === 'alliance') {
      for (const c of enemiesOf(g, b)) {
        if (c === team || g.rel[team][c] === 'war' || !g.known[team][c] || settled(g, team, c) || g.truce?.(team, c)) continue;   // (the tutorial's truce holds even for an ally of the foe, T57)
        const j = judge(g, 'joinwar', b, team, { target: c });
        if (j.ok) {
          g.setRelation(team, c, 'war'); shift(g, b, team, 8, 'came to our aid');
          notice(g, team, b, 'note', `${leaderName(g, team)} of ${nameOf(g, team)}: "${nameOf(g, b)} is my ally. Their enemy ${nameOf(g, c)} is mine."`);
          break;
        }
      }
    }
    // a house that is losing sues for peace
    if (rel === 'war' && (boundTo(g, team, b) || boundTo(g, b, team))) continue;   // sworn to a coalition (T66): its leader makes the peace (and a foe does not sue a sworn member, T-132)
    if (rel === 'war' && g.parleyIn(team, b) <= 0) {
      const mine = stance(g, team, b).peace, sue = mine >= 0.55, won = g.warWonBy(team, b);
      if (won && mine >= CEDE.ask && cooled(g, team, b, 'alliance')) {   // T72: a house winning a war it is tiring of asks a village of the loser as the price of peace
        const want = g.cedeable(b, team);
        if (want && human) { if (canWrite() && !g.offers.some((x) => x.from === team && x.to === PLAYER)) { stamp(g, team, b, 'alliance'); writeLetter(g, team, b, 'peace', { state: 'peace', cede: b, cedeV: want.id, text: `${leaderName(g, team)} of ${nameOf(g, team)}: "This war has gone our way. Give us ${want.name}, and there will be peace between us."` }); wrote(); } }
        else if (want && judge(g, 'peace', team, b).ok && stance(g, b, team).peace >= CEDE.yield) { stamp(g, team, b, 'alliance'); g.setRelation(team, b, 'peace'); g.cedeVillage(b, team, want.id); notice(g, b, team, 'note', `${nameOf(g, b)} gives ${want.name} to ${nameOf(g, team)} for peace.`); }
        if (want) continue;
      }
      if (sue && cooled(g, team, b, 'alliance')) {
        // it offers coin with the peace, more the worse it is going: a tenth of its treasury up to a third (owner, 2026-10-20)
        const share = PEACE_COIN.sue.min + (PEACE_COIN.sue.max - PEACE_COIN.sue.min) * Math.min(1, (stance(g, team, b).peace - 0.55) / 0.45);
        const amount = Math.floor((g.players[team].gold * share) / 10) * 10;
        const gives = !g.cedeRefusal(team, b) ? g.cedeable(team, b) : null;   // T72: a war gone badly enough costs a village too
        const take = [amount ? `${amount} coin from our treasury` : '', gives ? gives.name : ''].filter(Boolean).join(' and ');
        if (human) { if (canWrite() && !g.offers.some((x) => x.from === team && x.to === PLAYER)) { stamp(g, team, b, 'alliance'); writeLetter(g, team, b, 'peace', { state: 'peace', amount: amount || undefined, cede: gives ? team : undefined, cedeV: gives?.id, text: take ? voice(g, 'peace', team, b).replace(/"$/, ` Take ${take}, and let it end."`) : undefined }); wrote(); } }
        else if (judge(g, 'peace', team, b, { coin: amount + g.cedeWorth(gives) }).ok && g.willMakePeace(b, team, amount + g.cedeWorth(gives))) { stamp(g, team, b, 'alliance'); g.setRelation(team, b, 'peace'); g.payPeace(team, b, amount); if (gives) g.cedeVillage(team, b, gives.id); }
      }
      continue;
    }
    // T69: two friendly rival houses join their lines by marriage; to the player the match comes by letter (slice 2), the rival's own
    // youngest heir offered into the player's line, Accept or Decline (declined or left to lapse, it is spurned)
    const match = () => rel !== 'war' && !wed(g, team, b) && o >= DIPLO.need.marry + MARRY.ai && cooled(g, team, b, 'marry') && g.marryWhy(team, b, true) == null;
    if (!human && match()) { if (judge(g, 'marry', team, b).ok) g.marry(team, b); else stamp(g, team, b, 'marry'); }   // (marry stamps it too)
    // proposals among friends
    if ((rel === 'peace' || rel === 'trade') && cooled(g, team, b, 'alliance') && o >= allianceNeed(g, team, b)) {
      const commonThreat = g.players.some((c) => c.alive && c.team !== team && c.team !== b && g.known[team][c.team] && stance(g, team, c.team).threat >= 0.35 && stance(g, b, c.team).threat >= 0.25);
      const D = dread(g, team, b);   // a coalition against a house far stronger than both (T62)
      const useful = sharedEnemies(g, team, b).length || commonThreat || D >= 0 || (enemiesOf(g, team).length && strength(g, b) > myS * 0.5) || (human && pr.honor > 0.6);
      if (!human && alliesOf(g, team).length >= (D >= 0 ? 2 : 1)) continue;
      if (useful) {
        if (human) { if (canWrite() && !g.offers.some((x) => x.from === team && x.to === PLAYER && x.state === 'alliance')) { stamp(g, team, b, 'alliance'); writeLetter(g, team, b, 'alliance', { state: 'alliance', text: D >= 0 ? voice(g, 'alliance', team, b).replace(/"$/, ` ${nameOf(g, D)} grows too mighty for either of us alone."`) : undefined }); wrote(); } }
        else { stamp(g, team, b, 'alliance'); if (judge(g, 'alliance', team, b).ok && judge(g, 'alliance', b, team).ok) { exec(g, 'alliance', team, b); swore(g, team, b); } }
      }
    }
    // ask a friend to join a war
    if ((rel === 'alliance' || (o >= DIPLO.need.joinwar && rel !== 'war')) && cooled(g, team, b, 'askwar')) {
      const foes = enemiesOf(g, team).filter((c) => c !== b && g.rel[b][c] !== 'war' && g.rel[b][c] !== 'alliance' && g.known[b][c]);
      if (foes.length) {
        const T = foes.sort((x, y) => strength(g, y) - strength(g, x))[0];
        if (human) { if (canWrite() && !g.offers.some((x) => x.kind === 'joinwar' && x.from === team)) { stamp(g, team, b, 'askwar'); writeLetter(g, team, b, 'joinwar', { target: T }); wrote(); } }
        else { stamp(g, team, b, 'askwar'); const j = judge(g, 'joinwar', team, b, { target: T }); if (j.ok) exec(g, 'joinwar', team, b, { target: T }); else snubbed(g, 'joinwar', team, b, { target: T }); }
      }
    }
    if (!human) continue;
    // T69 slice 2: the match by letter comes after an alliance or a call to arms, never in their place (one letter at a time)
    if (match()) {
      const line = g.lineOf(team), h = line[line.length - 1];
      if (h && canWrite() && !g.offers.some((x) => x.from === team && x.to === PLAYER)) { stamp(g, team, b, 'marry'); writeLetter(g, team, b, 'marry', { heir: h.name }); wrote(); continue; }
    }
    // demands on a weaker neighbour, and the price of defying them
    if (rel !== 'alliance' && rel !== 'war' && g.time > 420 && cooled(g, team, b, 'demand') && myS >= strength(g, b) * 1.8 && (pr.aggr > 0.5 || pr.greed > 0.6) && o <= 20 && canWrite() && !g.offers.some((x) => x.kind === 'tribute' && x.from === team)) {
      const amount = Math.max(40, Math.min(300, Math.round(g.players[b].gold * 0.15 / 10) * 10));
      stamp(g, team, b, 'demand'); writeLetter(g, team, b, 'tribute', { amount }); wrote(); continue;
    }
    const def = p.defied?.[b];
    if (def != null && !settled(g, team, b) && g.time - def > 20 && g.time - def < 120 && rel !== 'war' && rel !== 'alliance' && pr.aggr > 0.45 && myS > strength(g, b) * 1.1 && g.time > 480) {
      p.defied[b] = null;
      notice(g, team, b, 'warning', `${leaderName(g, team)} of ${nameOf(g, team)}: "You have defied me for the last time. This is war."`);
      g.setRelation(team, b, 'war'); continue;
    }
    // a friend in need
    if (rel !== 'war' && o >= DIPLO.need.aid && p.gold < 50 && g.players[b].gold > 250 && cooled(g, team, b, 'askaid') && canWrite()) {
      stamp(g, team, b, 'askaid'); writeLetter(g, team, b, 'aid', { amount: 80 }); wrote(); continue;
    }
    // generosity from a rich friend; a stern word to a house that has made itself hated
    if (o >= 40 && p.gold > 400 && rel !== 'war' && cooled(g, team, b, 'gift') && g.time - (p.lastGift ?? -1e9) > 360) {
      p.lastGift = g.time; stamp(g, team, b, 'gift'); const amt = 50;
      p.gold -= amt; g.earn(b, 'tribute', amt); shift(g, team, b, 2, 'received our gift');
      notice(g, team, b, 'note', `${leaderName(g, team)} of ${nameOf(g, team)} sends you ${amt} coin: "A token of friendship between our houses."`);
    } else if (rel !== 'war' && rel !== 'alliance' && cooled(g, team, b, 'letter') && stance(g, team, b).war >= 0.3) {
      const s = stance(g, team, b), r = s.reasons.find((x) => x.kind === 'threat' || x.kind === 'grudge');
      if (r) { stamp(g, team, b, 'letter'); notice(g, team, b, 'warning', `${leaderName(g, team)} of ${nameOf(g, team)}: "${r.you[0].toUpperCase() + r.you.slice(1)}. Mend it, or answer to my spears."`); }
    }
  }
  void waiting;
}

// every house's standing, for the Council screen: rank by a composite of land, people, arms, wealth and learning
export function ranking(g) {
  const rows = g.standings().filter((s) => s.alive);
  for (const s of rows) {
    s.power = +g.powerOfTeam(s.team).toFixed(1);
    s.score = Math.round(s.wealth * 0.1 + s.land * 12 + s.landPop * 0.3 + s.power * 6 + s.sci * 10 + s.arms * 5);
  }
  rows.sort((a, b) => b.score - a.score);
  rows.forEach((s, i) => { s.rank = i + 1; });
  return rows;
}

// everything the interface may show about one house: leader, size, wealth, power, influence, and how it regards you
export function intel(g, t, viewer = PLAYER) {
  const p = g.players[t], st = g.standings().find((s) => s.team === t), k = g.kingOf(t), pr = p.persona || {};
  const rank = ranking(g).find((r) => r.team === t);
  const infl = g.influenceMap();
  const spied = t !== viewer && !!g.spiedOn?.(viewer, t);
  const partner = t === viewer || g.rel[viewer][t] === 'trade' || g.rel[viewer][t] === 'alliance' || spied;
  const fuzz = (n) => (n < 100 ? Math.round(n / 10) * 10 : Math.round(n / 50) * 50);
  const o = t === viewer ? 0 : op(g, t, viewer);
  return {
    team: t, name: p.name, short: nameOf(g, t), alive: p.alive, known: !!g.known[viewer][t], rel: t === viewer ? null : g.rel[viewer][t],
    leader: { alive: !!k, title: k?.title || (HOUSES[t] && g.kingOf(t) === null ? 'Regent' : 'King'), name: k?.name || p.kingName || '', rank: k?.rank || 0, hp: k ? k.hp / k.maxHp : 0, temper: pr.temper, heirIn: !k && p.heirAt != null ? Math.max(0, Math.ceil(p.heirAt - g.time)) : null, kingsLost: p.kingsLost || 0 },
    rank: rank?.rank, score: rank?.score, land: st.land, landPop: st.landPop, pop: st.pop, army: st.army, power: rank?.power ?? +g.powerOfTeam(t).toFixed(1),
    money: st.money, moneyShown: partner ? st.money : fuzz(st.money), moneyExact: partner, wealth: st.wealth, sci: st.sci, arms: st.arms, loyalty: st.loyalty,
    influence: Math.round(infl.pull[t] * 10), leaning: infl.leaning[t],
    opinion: Math.round(o), attitude: attitudeLabel(o), why: (g.whyOp[t + '>' + viewer] || []).slice(0, 3),
    allies: alliesOf(g, t), enemies: enemiesOf(g, t),
    secrets: spied ? secretsOf(g, t) : null,
    line: (g.lineOf ? g.lineOf(t) : []).map((h) => ({ ...h })), nextHeir: p.nextHeir ? { ...p.nextHeir } : null, reign: k?.reign || null,   // the heirs as people (T65)
    heirs: p.heirs ?? KING.heirs, fugitive: !g.seatOf(t), doctrine: t === viewer ? null : DOCTRINE[HOUSES[t]?.faction]?.label || null, techs: partner ? Object.keys(p.tech || {}).map((k) => TECH[k]?.label).filter(Boolean) : null,
    stance: t === viewer ? null : stance(g, t, viewer),
  };
}
// what a spy inside one of their villages learns of a house: its army by kind, its captains and far-landers by name, and its plans
export function secretsOf(g, t) {
  const p = g.players[t], mix = {}, captains = [], far = [];
  for (const u of g.units) {
    if (u.team !== t || u.hp <= 0) continue;
    if (g.powerOf(u) > 0 && u.kind !== 'king') mix[u.kind] = (mix[u.kind] || 0) + 1;
    if (u.captain) captains.push(u.name || UNITS[u.kind].label);
    if (u.far && FARLANDS[u.far]) far.push(`${u.name} (${FARLANDS[u.far].label})`);
  }
  const pv = p.planVillage != null ? g.byId.get(p.planVillage) : null;
  return {
    mix, captains, far,
    war: p.planWar != null && g.players[p.planWar]?.alive ? p.planWar : null,
    warIn: p.warIn ?? null,
    village: pv && pv.owner !== t ? pv.name : null,
    research: p.research ? TECH[p.research]?.label : null,
    kit: Object.entries(p.gear || {}).filter(([, n]) => n > 0).map(([k, n]) => `${n} ${GEAR[k].label.toLowerCase()}`),
  };
}
