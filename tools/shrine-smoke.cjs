// Sacred sites click-through (T82): serve the repo on :8123, then `node tools/shrine-smoke.cjs [shot.png]`. At 1366x768 starts a Skirmish,
// checks the valley has its sites, walks two footmen onto the nearest and lets them take it (the log says so), checks the Council's Sacred
// sites section lists it as held by you with a click to it, that a hover over the stones gives the tooltip, and shoots the site (no pink).
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
  const errs = []; p.on('pageerror', (e) => errs.push('PAGE ' + e));
  await p.goto('http://localhost:8123/'); await p.waitForTimeout(2500); await p.waitForFunction(() => window.__seven, null, { timeout: 30000 });
  await p.mouse.click(683, 384); await p.waitForTimeout(900);
  const r = await p.locator('#hSkirmish').boundingBox(); await p.mouse.click(r.x + r.width / 2, r.y + r.height / 2); await p.waitForTimeout(700);
  await p.click('#mBegin'); await p.waitForTimeout(1500);
  const ok = [];
  const n = await p.evaluate(() => window.__seven.game.shrines.length);
  ok.push(['the valley has its sacred sites', n >= 3, n]);
  await p.evaluate(() => { const { game: g, ui } = window.__seven, seat = g.seatOf(0);
    const s = g.shrines.slice().sort((a, c) => Math.hypot(a.x - seat.x, a.y - seat.y) - Math.hypot(c.x - seat.x, c.y - seat.y))[0]; window.__site = s.id;
    for (const [dx, dy] of [[-1, 2.5], [1, 2.5], [2.5, 0]]) { const u = g.addUnit('footman', 0, s.x + dx, s.y + dy); u.task = { type: 'idle' }; }
    g.updateVisibility(true); ui.r.centerOn(s.x, s.y); });
  await p.waitForTimeout(400);
  await p.evaluate(() => { const g = window.__seven.game; for (let i = 0; i < 40 * 10; i++) g.tick(0.1); });   // (the match runs on; 40 s more is plenty)
  await p.waitForTimeout(900);
  const held = await p.evaluate(() => { const g = window.__seven.game, s = g.shrines.find((x) => x.id === window.__site); return { holder: s.holder, log: g.events.length, logged: (window.__seven.ui.msgLog || []).some((m) => /Your men hold the/.test(m.text)) }; });
  ok.push(['two footmen standing on it take it, and the log says so', held.holder === 0 && held.logged, JSON.stringify(held)]);
  // a hover over the stones names the site
  const at = await p.evaluate(() => { const { game: g, ui } = window.__seven, s = g.shrines.find((x) => x.id === window.__site), [x, y] = ui.r.toScreen(s.x, s.y); const c = ui.r.canvas.getBoundingClientRect(); return [c.left + x, c.top + y - 20]; });
  await p.mouse.move(at[0], at[1]); await p.waitForTimeout(400); await p.mouse.move(at[0] + 1, at[1]); await p.waitForTimeout(400);
  const tip = await p.evaluate(() => { const t = document.getElementById('tip'); return { shown: !t.classList.contains('hidden'), text: t.textContent }; });
  ok.push(['a hover over the stones gives the tooltip', tip.shown && /Sacred site/.test(tip.text) && /held by you/.test(tip.text), JSON.stringify(tip)]);
  if (process.argv[2]) await p.screenshot({ path: process.argv[2] });
  await p.keyboard.press('c'); await p.waitForTimeout(700);
  const council = await p.evaluate(() => { const t = [...document.querySelectorAll('#council .ctitle')].find((e) => /Sacred sites/.test(e.textContent)); const rows = [...document.querySelectorAll('#council .letters.sites .lrow')].map((e) => e.textContent); return { title: !!t, rows, act: document.querySelector('#council .letters.sites .lrow')?.dataset.act }; });
  ok.push(['the Council lists it as held by you, a click to it', council.title && council.rows.some((x) => /held by you/.test(x)) && council.act === 'bgo', JSON.stringify(council)]);
  for (const [name, pass, info] of ok) console.log(pass ? 'ok  ' : 'FAIL', name, pass ? '' : info);
  console.log('errors', JSON.stringify(errs));
  await b.close();
  if (ok.some((x) => !x[1]) || errs.length) process.exit(1);
})();
