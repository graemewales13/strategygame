// Outlaw camps click-through (T84): serve the repo on :8123, then `node tools/outlaw-smoke.cjs [dir]`. At 1366x768 starts a Skirmish, checks
// the valley has its camps, hovers the nearest (the tooltip names it and its band), selects five footmen beside it and right-clicks the camp
// (they go to fight it), lets the fight run (the band is broken, the log says so, the purse is paid) and hovers again (broken). With a dir,
// shoots the camp with its band at zoom 2 and the broken camp (no pink). Slice 2: raiders walk from a second camp to an unguarded camel,
// the hover over them names them, and the Council's Outlaws section lists the camps found (shot too with a dir).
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
  const n = await p.evaluate(() => window.__seven.game.outlaws.length);
  ok.push(['the valley has its outlaw camps', n >= 3, n]);
  await p.evaluate(() => { const { game: g, ui } = window.__seven, seat = g.seatOf(0);
    const o = g.outlaws.slice().sort((a, c) => Math.hypot(a.x - seat.x, a.y - seat.y) - Math.hypot(c.x - seat.x, c.y - seat.y))[0]; window.__camp = o.id;
    window.__men = [0, 1, 2, 3, 4].map((i) => { const u = g.addUnit('footman', 0, o.x - 9 + (i % 3), o.y + 6 + Math.floor(i / 3)); u.task = { type: 'idle' }; return u.id; });
    g.updateVisibility(true); ui.r.cam.zoom = 2; ui.r.centerOn(o.x, o.y); });
  await p.waitForTimeout(600);
  const pos = () => p.evaluate(() => { const { game: g, ui } = window.__seven, o = g.outlaws.find((x) => x.id === window.__camp), [x, y] = ui.r.toScreen(o.x, o.y); const c = ui.r.canvas.getBoundingClientRect(); return [c.left + x, c.top + y - 6]; });
  const tipNow = () => p.evaluate(() => { const t = document.getElementById('tip'); return { shown: !t.classList.contains('hidden'), text: t.textContent }; });
  let at = await pos(); await p.mouse.move(at[0], at[1]); await p.waitForTimeout(400); await p.mouse.move(at[0] + 1, at[1]); await p.waitForTimeout(400);
  let tip = await tipNow();
  ok.push(['a hover over a camp gives the tooltip with its band', tip.shown && /Outlaw camp:/.test(tip.text) && /\d outlaws/.test(tip.text), JSON.stringify(tip)]);
  if (dir) { await p.mouse.move(683, 740); await p.waitForTimeout(300); await p.screenshot({ path: `${dir}/outlaw-camp.png` }); }
  await p.evaluate(() => { const { game: g, ui } = window.__seven; ui.setUnits(window.__men.map((id) => g.byId.get(id))); });
  at = await pos(); await p.mouse.click(at[0], at[1], { button: 'right' }); await p.waitForTimeout(300);
  const sent = await p.evaluate(() => window.__men.map((id) => window.__seven.game.byId.get(id)?.task.type));
  ok.push(['a right-click on the camp sends the footmen to it', sent.every((t) => t !== 'idle'), JSON.stringify(sent)]);
  const fight = await p.evaluate(() => { const { game: g } = window.__seven, o = g.outlaws.find((x) => x.id === window.__camp), gold0 = g.players[0].gold;
    for (let i = 0; i < 1200 && o.men > 0; i++) g.tick(0.1);
    return { men: o.men, paid: Math.round(g.players[0].gold - gold0), logged: g.events.some((e) => /Your men have broken the outlaws of/.test(e.text)) }; });
  ok.push(['the band is broken, the purse paid and the log says so', fight.men === 0 && fight.paid >= 100 && fight.logged, JSON.stringify(fight)]);
  await p.evaluate(() => { const { game: g, ui } = window.__seven, o = g.outlaws.find((x) => x.id === window.__camp); ui.setUnits([]); for (const id of window.__men) { const u = g.byId.get(id); if (u) u.hp = 0; } g.cleanup(); ui.r.centerOn(o.x, o.y); });   // (the victors stand on the camp: off the board, so the hover finds it)
  await p.waitForTimeout(500);
  at = await pos(); await p.mouse.move(at[0], at[1]); await p.waitForTimeout(400); await p.mouse.move(at[0] + 1, at[1]); await p.waitForTimeout(400);
  tip = await tipNow();
  ok.push(['the hover then says it is broken', tip.shown && /broken/.test(tip.text), JSON.stringify(tip)]);
  if (dir) { await p.mouse.move(683, 740); await p.waitForTimeout(300); await p.screenshot({ path: `${dir}/outlaw-broken.png` }); }
  // slice 2: raiders walk out from another camp toward an unguarded camel; a hover over them names them; the Council lists the camps
  await p.evaluate(() => { const { game: g, ui } = window.__seven, seat = g.seatOf(0);
    const o = g.outlaws.filter((x) => x.id !== window.__camp && x.men > 1)[0]; window.__camp2 = o.id;
    for (const v of g.villages) if (Math.hypot(v.x - o.x, v.y - o.y) < 14) v.stores.food = 0;
    let cx = o.x + 7, cy = o.y; if (!g.walk[Math.floor(cy) * g.W + Math.floor(cx)]) { cx = o.x; cy = o.y + 7; }
    const c = g.addUnit('camel', 0, cx, cy); c.task = { type: 'idle' }; g.players[0].gold = 400;
    o.raidT = g.time; for (let i = 0; i < 20 && !(o.raid && Math.hypot(o.raid.x - o.x, o.raid.y - o.y) > 2.5); i++) g.tick(0.1);
    g.updateVisibility(true); ui.r.cam.zoom = 2; ui.r.centerOn(o.raid.x, o.raid.y); ui.paused = true; });
  await p.waitForTimeout(600);
  const rpos = await p.evaluate(() => { const { game: g, ui } = window.__seven, o = g.outlaws.find((x) => x.id === window.__camp2), [x, y] = ui.r.toScreen(o.raid.x, o.raid.y); const c = ui.r.canvas.getBoundingClientRect(); return [c.left + x, c.top + y - 12]; });
  await p.mouse.move(rpos[0], rpos[1]); await p.waitForTimeout(400); await p.mouse.move(rpos[0] + 1, rpos[1]); await p.waitForTimeout(400);
  tip = await tipNow();
  ok.push(['a hover over raiders on the road names them', tip.shown && /Outlaws of/.test(tip.text) && /raiders? out to rob|going home/.test(tip.text), JSON.stringify(tip)]);
  if (dir) { await p.mouse.move(683, 740); await p.waitForTimeout(300); await p.screenshot({ path: `${dir}/outlaw-raiders.png` }); }
  await p.evaluate(() => { window.__seven.ui.paused = false; });
  await p.keyboard.press('c'); await p.waitForTimeout(500);
  const council = await p.evaluate(() => { const el = document.querySelector('.letters.outlaws'); return el ? { rows: el.querySelectorAll('.lrow').length, text: el.textContent } : null; });
  ok.push(['the Council lists the outlaw camps found', !!council && council.rows >= 2 && /tiles from your seat/.test(council.text), JSON.stringify(council)]);
  if (dir) { await p.evaluate(() => document.querySelector('.letters.outlaws')?.scrollIntoView({ block: 'center' })); await p.waitForTimeout(200); await p.screenshot({ path: `${dir}/outlaw-council.png` }); }
  for (const [name, pass, info] of ok) console.log(pass ? 'ok  ' : 'FAIL', name, pass ? '' : info);
  console.log('errors', JSON.stringify(errs));
  await b.close();
  if (ok.some((x) => !x[1]) || errs.length) process.exit(1);
})();
