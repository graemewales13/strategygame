// Relics click-through (T96): serve the repo on :8123, then `node tools/relic-smoke.cjs [dir]`. At 1366x768 starts a Skirmish, checks the
// valley has its relics, hovers the nearest (the tooltip names it), sends a footman to it by the move order (he takes it up, the log says so,
// his card has a Relic row), raises a keep by the seat and lets him walk it home (housed; the Council's Relics section lists it as yours, a
// click to it; the keep's card names it). With a dir, shoots the relic lying free and the bearer (no pink).
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
  const errs = []; p.on('pageerror', (e) => errs.push('PAGE ' + e));
  const dir = process.argv[2];
  await p.goto('http://localhost:8123/'); await p.waitForTimeout(2500); await p.waitForFunction(() => window.__seven, null, { timeout: 30000 });
  await p.mouse.click(683, 384); await p.waitForTimeout(900);
  const r = await p.locator('#hSkirmish').boundingBox(); await p.mouse.click(r.x + r.width / 2, r.y + r.height / 2); await p.waitForTimeout(700);
  await p.click('#mBegin'); await p.waitForTimeout(1500);
  const ok = [];
  const n = await p.evaluate(() => window.__seven.game.relics.length);
  ok.push(['the valley has its relics', n >= 3, n]);
  await p.evaluate(() => { const { game: g, ui } = window.__seven, seat = g.seatOf(0);
    const rl = g.relics.slice().sort((a, c) => Math.hypot(a.x - seat.x, a.y - seat.y) - Math.hypot(c.x - seat.x, c.y - seat.y))[0]; window.__relic = rl.id;
    const u = g.addUnit('footman', 0, rl.x - 4, rl.y + 1); u.task = { type: 'idle' }; window.__man = u.id;
    g.updateVisibility(true); ui.r.centerOn(rl.x, rl.y); });
  await p.waitForTimeout(600);
  const at = await p.evaluate(() => { const { game: g, ui } = window.__seven, rl = g.relics.find((x) => x.id === window.__relic), [x, y] = ui.r.toScreen(rl.x, rl.y); const c = ui.r.canvas.getBoundingClientRect(); return [c.left + x, c.top + y - 10]; });
  await p.mouse.move(at[0], at[1]); await p.waitForTimeout(400); await p.mouse.move(at[0] + 1, at[1]); await p.waitForTimeout(400);
  const tip = await p.evaluate(() => { const t = document.getElementById('tip'); return { shown: !t.classList.contains('hidden'), text: t.textContent }; });
  ok.push(['a hover over a relic lying free gives the tooltip', tip.shown && /Relic:/.test(tip.text) && /lying free/.test(tip.text), JSON.stringify(tip)]);
  if (dir) await p.screenshot({ path: `${dir}/relic-free.png` });
  const took = await p.evaluate(() => { const { game: g, ui } = window.__seven, rl = g.relics.find((x) => x.id === window.__relic);
    ui.host.send({ type: 'move', ids: [window.__man], x: rl.x, y: rl.y }); for (let i = 0; i < 80 && rl.carrier < 0; i++) g.tick(0.1);
    const u = g.byId.get(window.__man); ui.setUnits([u]); ui.r.centerOn(u.x, u.y); return { carrier: rl.carrier, man: window.__man, logged: g.events.some((e) => /has found the/.test(e.text)) }; });
  ok.push(['a footman sent to it takes it up, and the log says so', took.carrier === took.man && took.logged, JSON.stringify(took)]);
  await p.waitForTimeout(700);
  const card = await p.evaluate(() => document.getElementById('sel')?.textContent || document.body.textContent);
  ok.push(['the bearer\'s card has a Relic row', /Relic/.test(card) && /keep or temple/.test(card), card.slice(0, 200)]);
  if (dir) { await p.mouse.move(683, 700); await p.evaluate(() => { const { game: g, ui } = window.__seven, u = g.byId.get(window.__man); ui.r.cam.zoom = 2; ui.r.centerOn(u.x, u.y); }); await p.waitForTimeout(400); const c = await p.evaluate(() => { const { game: g, ui } = window.__seven, u = g.byId.get(window.__man), [x, y] = ui.r.toScreen(u.x, u.y), r = ui.r.canvas.getBoundingClientRect(); return [r.left + x, r.top + y]; }); await p.screenshot({ path: `${dir}/relic-borne.png`, clip: { x: Math.max(0, c[0] - 120), y: Math.max(0, c[1] - 110), width: 240, height: 160 } }); }
  const housed = await p.evaluate(() => { const { game: g } = window.__seven, seat = g.seatOf(0), rl = g.relics.find((x) => x.id === window.__relic);
    let k = null; for (let d = 6; d < 20 && !k; d++) for (const [dx, dy] of [[d, 0], [0, d], [-d, 0], [0, -d]]) { const tx = Math.round(seat.x) + dx, ty = Math.round(seat.y) + dy; if (g.canPlace(0, 'keep', tx, ty).ok) { k = g.addBuilding('keep', 0, tx, ty, true); g.recomputeWalk(); break; } }
    for (let i = 0; i < 3000 && rl.home < 0; i++) g.tick(0.1);
    return { home: rl.home, keep: k?.id, logged: g.events.some((e) => /is housed in your keep/.test(e.text)) }; });
  ok.push(['an idle bearer walks it home to a new keep, where it is housed', housed.home === housed.keep && housed.logged, JSON.stringify(housed)]);
  await p.keyboard.press('c'); await p.waitForTimeout(700);
  const council = await p.evaluate(() => { const t = [...document.querySelectorAll('#council .ctitle')].find((e) => e.textContent === 'Relics'); const rows = [...document.querySelectorAll('#council .letters.relics .lrow')]; return { title: !!t, rows: rows.map((x) => x.textContent), act: rows[0]?.dataset.act }; });
  ok.push(['the Council lists it as housed in your keep, a click to it', council.title && council.rows.some((x) => /housed in your keep/.test(x)) && council.act === 'bgo', JSON.stringify(council)]);
  for (const [name, pass, info] of ok) console.log(pass ? 'ok  ' : 'FAIL', name, pass ? '' : info);
  console.log('errors', JSON.stringify(errs));
  await b.close();
  if (ok.some((x) => !x[1]) || errs.length) process.exit(1);
})();
