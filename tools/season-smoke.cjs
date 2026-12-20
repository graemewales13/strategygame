// Seasons click-through (T07): serve the repo on :8123, then `node tools/season-smoke.cjs [shot.png]`. At 1366x768 starts a Skirmish, checks
// the season strip beside the clock reads Spring with the time to summer, moves the year to late autumn (the strip and its tip name what winter
// will eat), then into winter with a bare stockpile (the strip turns red and says hungry), checks the strip fits the top bar and the ledger has
// a Winter row, that a footman far from home in winter is cold with a Cold row on his card (T81), that he and two more make camp from the card's button and are sheltered (T83), that a foe's siege camp before the seat is an alarm and a Council war line (T91), and that nothing threw. A screenshot of the HUD in winter if a path is given.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
  const errs = []; p.on('pageerror', (e) => errs.push('PAGE ' + e));
  await p.goto('http://localhost:8123/'); await p.waitForTimeout(2500); await p.waitForFunction(() => window.__seven, null, { timeout: 30000 });
  await p.mouse.click(683, 384); await p.waitForTimeout(900);
  const r = await p.locator('#hSkirmish').boundingBox(); await p.mouse.click(r.x + r.width / 2, r.y + r.height / 2); await p.waitForTimeout(700);
  await p.click('#mBegin'); await p.waitForTimeout(1500);
  const strip = () => p.evaluate(() => { const e = document.getElementById('season'), a = e.getBoundingClientRect(), bar = document.getElementById('topbar').getBoundingClientRect();
    return { text: e.textContent, cls: e.className, tip: decodeURIComponent(e.dataset.tip || ''), shown: a.width > 0 && a.height > 0, inBar: a.right <= bar.right + 1 && a.bottom <= bar.bottom + 1 && a.left >= bar.left }; });
  const ok = [];
  let s = await strip(); ok.push(['the strip reads Spring with the time to summer', /^Spring \d:\d\d$/.test(s.text) && s.shown && /Summer in/.test(s.tip), JSON.stringify(s)]);
  await p.evaluate(() => { const g = window.__seven.game; g.seasonT = 3 * 150 - 30; g.players[0].food = 5; });
  await p.waitForTimeout(700);
  s = await strip(); ok.push(['late autumn: the tip names what winter will eat', s.cls.includes('autumn') && /Winter will eat about \d+ grain/.test(s.tip), JSON.stringify(s)]);
  await p.evaluate(() => { const g = window.__seven.game; g.seasonT = 3 * 150 + 2; g.players[0].food = 0; });
  await p.waitForTimeout(1200);
  s = await strip(); ok.push(['winter with a bare stockpile: red, hungry', s.cls.includes('hungry') && /^Winter \d:\d\d · hungry$/.test(s.text) && /go hungry/.test(s.tip), JSON.stringify(s)]);
  ok.push(['the strip fits the top bar at 1366x768', s.inBar, JSON.stringify(s)]);
  await p.keyboard.press('l'); await p.waitForTimeout(700);
  ok.push(['the ledger has a Winter row', await p.evaluate(() => [...document.querySelectorAll('.prow')].some((e) => /Winter/.test(e.textContent) && /needs \d+/.test(e.textContent)))]);
  ok.push(['farms lying still reads in the ledger when you have one', await p.evaluate(() => { const g = window.__seven.game, s = g.seatOf(0); g.addBuilding('farm', 0, Math.round(s.x + 8), Math.round(s.y + 6), true); return true; })]);
  await p.waitForTimeout(700);
  ok.push(['ledger farms say lying still for winter', await p.evaluate(() => [...document.querySelectorAll('.prow')].some((e) => /lying still for winter/.test(e.textContent)))]);
  // winter in the field (T81): a footman far from every place of the house is cold, and his card says so
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  await p.evaluate(() => { const { game: g, ui } = window.__seven; const h = g.homeOf(0); let spot = null;
    for (let y = 6; y < g.H - 6 && !spot; y += 4) for (let x = 6; x < g.W - 6 && !spot; x += 4) if (!h.some((q) => Math.hypot(q.x - x, q.y - y) < 30) && g.walkable?.(x, y) !== false) spot = [x, y];
    const u = g.addUnit('footman', 0, spot[0], spot[1]); u.task = { type: 'idle' }; window.__cold = u.id; g.seasonT = 3 * 150 + 10.5; if (!(g.climate().chill > 0)) g.biome = 'temperate';   // (a desert winter has no cold)
    ui.sel = { type: 'units', ids: [u.id] }; ui.sigCmd = ui.sigSel = ''; });
  await p.waitForTimeout(1800);
  const cold = await p.evaluate(() => { const g = window.__seven.game, u = g.byId.get(window.__cold), row = [...document.querySelectorAll('#selPanel .stat')].find((e) => /Cold/.test(e.textContent));
    return { cold: u.cold, hp: u.hp, max: u.maxHp, row: row ? row.textContent : null, fits: row ? row.getBoundingClientRect().right <= document.getElementById('selPanel').getBoundingClientRect().right + 1 : false }; });
  ok.push(['a footman far from home in winter is cold, wears down, and his card has a Cold row that fits', cold.cold && cold.hp < cold.max && /Far from home in winter/.test(cold.row || '') && cold.fits, JSON.stringify(cold)]);
  // field camps (T83): two more beside him, the band selected, Make camp clicked on the card; the tents rise and his card says Camp
  await p.evaluate(() => { const { game: g, ui } = window.__seven, u = g.byId.get(window.__cold); g.players[0].wood = 300;
    const band = [u, g.addUnit('footman', 0, u.x + 1, u.y), g.addUnit('bowman', 0, u.x, u.y + 1)]; for (const o of band) o.task = { type: 'idle' };
    ui.sel = { type: 'units', ids: band.map((o) => o.id) }; ui.sigCmd = ui.sigSel = ''; });
  await p.waitForTimeout(900);
  const btn = await p.evaluate(() => { const e = document.querySelector('#cmdPanel .cbtn[data-act="camp"]'); return e ? { off: e.classList.contains('off'), text: e.textContent } : null; });
  ok.push(['a band far from home has a Make camp button', btn && !btn.off, JSON.stringify(btn)]);
  if (btn) await p.click('#cmdPanel .cbtn[data-act="camp"]');
  await p.waitForTimeout(300);
  await p.evaluate(() => { const { game: g, renderer, ui } = window.__seven, c = g.camps[0]; if (c) { c.built = 1; renderer.cam.zoom = 1.6; renderer.centerOn(c.x, c.y); g.units.filter((o) => o.team === 0 && Math.hypot(o.x - c.x, o.y - c.y) < 3).forEach((o, i) => { o.x = c.x + 2.5 + i; o.y = c.y + 1.5; g.ugMove(o); }); } g.seasonT = 3 * 150 + 20.5; ui.sel = { type: 'units', ids: [window.__cold] }; ui.sigCmd = ui.sigSel = ''; });
  await p.waitForTimeout(1800);
  const camp = await p.evaluate(() => { const g = window.__seven.game, u = g.byId.get(window.__cold), row = [...document.querySelectorAll('#selPanel .stat')].find((e) => /Camp/.test(e.textContent));
    return { camps: g.camps.length, wood: g.players[0].wood, cold: u.cold, row: row ? row.textContent : null }; });
  ok.push(['the camp is made, paid for, and shelters him: no Cold, a Camp row', camp.camps === 1 && Math.floor(camp.wood) <= 261 && !camp.cold && /Sheltered in camp/.test(camp.row || ''), JSON.stringify(camp)]);
  if (process.argv[2]) await p.screenshot({ path: process.argv[2] });
  // strike camp (T83 slice 2): his card now offers Strike camp in place of Make camp; clicked, the camp is gone and half the timber is back
  await p.evaluate(() => { const ui = window.__seven.ui; ui.sigCmd = ui.sigSel = ''; }); await p.waitForTimeout(500);
  const sb = await p.evaluate(() => { const e = document.querySelector('#cmdPanel .cbtn[data-act="strikecamp"]'); return e ? { text: e.textContent, make: !!document.querySelector('#cmdPanel .cbtn[data-act="camp"]'), wood: window.__seven.game.players[0].wood } : null; });
  ok.push(['a man in camp has Strike camp (with the refund) and no Make camp', sb && /Strike camp/.test(sb.text) && /\+20t/.test(sb.text) && !sb.make, JSON.stringify(sb)]);
  if (sb) { await p.click('#cmdPanel .cbtn[data-act="strikecamp"]'); await p.waitForTimeout(600); }
  const st = await p.evaluate(() => { const g = window.__seven.game; return { camps: g.camps.length, wood: g.players[0].wood }; });
  ok.push(['struck: the camp is gone and 20 timber came back', sb && st.camps === 0 && Math.floor(st.wood) >= Math.floor(sb.wood) + 20, JSON.stringify(st)]);
  // spring floods (T81): the year moved to the thaw of year 2; the strip says floods and fits, its tip how long; a ford is drawn flooded (argv[3]: a shot of it)
  const ford = await p.evaluate(() => { const { game: g, renderer } = window.__seven; let f = -1; for (let i = 0; i < g.terrain.length; i++) if (g.terrain[i] === 3) { f = i; break; }
    g.seasonT = 4 * 150 - 0.3; g.players[0].food = 500; if (f < 0) return null; const x = f % g.W, y = (f / g.W) | 0; g.seen[0].fill(1); renderer.cam.zoom = 1.6; renderer.centerOn(x, y); return [x, y]; });
  await p.waitForTimeout(1500);
  if (ford) {
    s = await strip(); const shut = await p.evaluate(() => { const g = window.__seven.game; return g.fordShut && !g.walk[g.terrain.indexOf(3)]; });
    ok.push(['spring floods: the fords are water, the strip says floods, fits the bar, its tip how long', shut && /^Spring \d:\d\d · floods$/.test(s.text) && s.inBar && /fords are flooded for \d+ s more/.test(s.tip), JSON.stringify(s)]);
    if (process.argv[3]) await p.screenshot({ path: process.argv[3] });
  } else console.log('note: this valley has no ford; the flood check is skipped');
  // word of a siege camp (T91): a rival at war camps 14 tiles from the seat; the alarm is toasted and logged, and the Council's war row names it with a button (argv[4]: a shot)
  await p.evaluate(() => { const { game: g, ui } = window.__seven, s = g.seatOf(0), foe = g.players.findIndex((q, i) => i > 0 && q.alive); window.__foe = foe;
    g.setRelation(foe, 0, 'war'); g.players[foe].wood += 100; const band = [0, 1, 2].map((i) => g.addUnit('footman', foe, s.x + 10 + i * 0.8, s.y + 10)); g.makeCamp(foe, band); g.updateVisibility(true); });
  await p.waitForTimeout(1200);
  const word = await p.evaluate(() => ({ toast: [...document.querySelectorAll('#toasts .toast')].some((e) => /camp before/.test(e.textContent)), noted: Object.keys(window.__seven.game.cmem[0]).length, log: (window.__seven.ui.msgLog || []).some((m) => /camp before/.test(m.text)) }));
  ok.push(['a foe siege camp before your town: alarm toasted, noted, in the message log', word.toast && word.noted === 1 && word.log, JSON.stringify(word)]);
  await p.evaluate(() => window.__seven.ui.toggleCouncil()); await p.waitForTimeout(800);
  const cw = await p.evaluate(() => { const e = [...document.querySelectorAll('#council .wrow')].find((r) => /Siege camps before/.test(r.textContent)); const bt = e && [...e.querySelectorAll('button')].find((x) => /Camp before/.test(x.textContent));
    if (bt) bt.scrollIntoView(); return { row: !!e, btn: bt ? bt.textContent : null }; });
  ok.push(['the Council war row names the siege camp with a Camp before button', cw.row && !!cw.btn, JSON.stringify(cw)]);
  if (process.argv[4]) { await p.waitForTimeout(300); await p.screenshot({ path: process.argv[4] }); }
  // T-181: with an ally, the row has Call allies, and a click signals them to the camp
  await p.evaluate(() => { const { game: g, ui } = window.__seven; const a = g.players.findIndex((q, i) => i > 0 && q.alive && i !== window.__foe); g.known[0][a] = g.known[a][0] = true; g.setRelation(0, a, 'alliance'); ui.toggleCouncil(); ui.toggleCouncil(); });
  await p.waitForTimeout(800);
  const call = await p.evaluate(() => { const g = window.__seven.game, bt = [...document.querySelectorAll('#council .wrow button')].find((x) => /Call allies/.test(x.textContent)); if (!bt) return { btn: false }; bt.click(); const c = g.camps.find((x) => x.team === window.__foe), f = g.players[0].flare; return { btn: true, flare: !!f && !!c && Math.hypot(f.x - c.x, f.y - c.y) < 0.5 }; });
  ok.push(['with an ally, the siege camp row has Call allies and it signals the camp (T-181)', call.btn && call.flare, JSON.stringify(call)]);
  for (const [k, v, why] of ok) console.log(v ? 'ok  ' : 'FAIL', k, v ? '' : why || '');
  console.log('errors', JSON.stringify(errs)); await b.close(); process.exit(errs.length || ok.some(([, v]) => !v) ? 1 : 0);
})();
