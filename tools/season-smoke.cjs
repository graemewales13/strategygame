// Seasons click-through (T07): serve the repo on :8123, then `node tools/season-smoke.cjs [shot.png]`. At 1366x768 starts a Skirmish, checks
// the season strip beside the clock reads Spring with the time to summer, moves the year to late autumn (the strip and its tip name what winter
// will eat), then into winter with a bare stockpile (the strip turns red and says hungry), checks the strip fits the top bar and the ledger has
// a Winter row, and that nothing threw. A screenshot of the HUD in winter if a path is given.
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
  if (process.argv[2]) await p.screenshot({ path: process.argv[2] });
  for (const [k, v, why] of ok) console.log(v ? 'ok  ' : 'FAIL', k, v ? '' : why || '');
  console.log('errors', JSON.stringify(errs)); await b.close(); process.exit(errs.length || ok.some(([, v]) => !v) ? 1 : 0);
})();
