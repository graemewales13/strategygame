// Message log click-through (T88): serve the repo on :8123, then `node tools/log-smoke.cjs [shot.png]`. Starts a skirmish at 1366x768,
// strikes the home village (an alarm with its spot), adds news of the valley; the Log button counts the unread alarm; J opens the log,
// newest first, the count clears; the Alarms filter shows only alarms; a click on the alarm takes the camera to the village; Ledger
// closes the log and J closes the ledger; Esc closes the log without opening the menu; the panel and buttons fit; no page errors.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
  const errs = []; p.on('pageerror', (e) => errs.push('PAGE ' + e));
  const want = (ok, what) => { console.log(ok ? 'ok  ' : 'FAIL', what); if (!ok) errs.push(what); };
  await p.goto('http://localhost:8123/'); await p.waitForTimeout(2500); await p.waitForFunction(() => window.__seven, null, { timeout: 30000 });
  await p.mouse.click(683, 384); await p.waitForTimeout(900);
  const r = await p.locator('#hSkirmish').boundingBox(); await p.mouse.click(r.x + r.width / 2, r.y + r.height / 2); await p.waitForTimeout(700);
  await p.click('#mBegin'); await p.waitForTimeout(1500);
  const lb = await p.locator('#btnLog').boundingBox(); want(!!lb && lb.x + lb.width <= 1366 && lb.y + lb.height <= 768, 'Log button fits 1366x768');
  const clipped = await p.evaluate(() => [...document.querySelectorAll('#miniBtns button')].filter((x) => x.scrollWidth > x.clientWidth).map((x) => x.id));
  want(!clipped.length, `no button under the minimap is cut short (${clipped.join(', ')})`);
  const home = await p.evaluate(() => { const { game: g } = window.__seven; const v = g.villages.find((x) => x.owner === 0);
    g.alertT[0] = -99; g.alertPlayer(v, 1); g.log(-1, 'Two far houses swear an alliance. The valley watches.', 'info'); return { x: v.x, y: v.y, name: v.name }; });
  await p.waitForTimeout(600);
  const bd = await p.evaluate(() => { const el = document.getElementById('logUnread'); return { shown: !el.classList.contains('hidden'), n: el.textContent, title: document.getElementById('btnLog').title }; });
  console.log('badge', JSON.stringify(bd));
  want(bd.shown && +bd.n >= 1 && /unread/.test(bd.title), 'the Log button counts the unread alarm');
  // move the camera away, then open the log with J
  await p.evaluate(() => window.__seven.ui.r.centerOn(5, 5));
  await p.mouse.move(683, 300); await p.keyboard.press('j'); await p.waitForTimeout(500);
  const panel = await p.evaluate(() => { const el = document.getElementById('logPanel'), rows = [...el.querySelectorAll('.lrow')];
    return { open: !el.classList.contains('hidden'), n: rows.length, first: rows[0]?.textContent || '', alarm: rows.some((x) => x.classList.contains('bad') && x.classList.contains('go')), news: /valley watches/.test(el.textContent), badge: document.getElementById('logUnread').classList.contains('hidden') }; });
  console.log('panel', JSON.stringify(panel));
  want(panel.open && panel.n >= 3 && panel.alarm && panel.news, 'J opens the log: the opening line, the alarm (with a spot) and the news in full');
  want(/valley watches/.test(panel.first), 'newest first');
  want(panel.badge, 'opening the log clears the count');
  const box = await p.locator('#logPanel').boundingBox(); want(!!box && box.x + box.width <= 1366 && box.y + box.height <= 768, 'panel fits 1366x768');
  if (process.argv[2]) await p.screenshot({ path: process.argv[2] });
  await p.locator('#logPanel .lfil button[data-f="alarm"]').click(); await p.waitForTimeout(300);
  want(await p.evaluate(() => { const rows = [...document.querySelectorAll('#logPanel .lrow')]; return rows.length >= 1 && rows.every((x) => x.classList.contains('bad') || x.classList.contains('war')); }), 'the Alarms filter shows only alarms');
  await p.locator('#logPanel .lrow.go').first().click(); await p.waitForTimeout(400);
  const near = await p.evaluate((h) => { const r = window.__seven.ui.r, [x, y] = r.toScreen(h.x, h.y); return { x, y, w: r.w, h: r.h }; }, home);
  console.log('near', JSON.stringify(near));
  want(Math.abs(near.x - near.w / 2) < 80 && Math.abs(near.y - near.h / 2) < 80, 'a click on the alarm takes the camera to the village');
  await p.mouse.move(683, 300); await p.keyboard.press('l'); await p.waitForTimeout(300);
  want(await p.evaluate(() => document.getElementById('logPanel').classList.contains('hidden') && !document.getElementById('ledgerPanel').classList.contains('hidden')), 'opening the ledger closes the log');
  await p.keyboard.press('j'); await p.waitForTimeout(300);
  want(await p.evaluate(() => !document.getElementById('logPanel').classList.contains('hidden') && document.getElementById('ledgerPanel').classList.contains('hidden')), 'and the log closes the ledger');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  want(await p.evaluate(() => document.getElementById('logPanel').classList.contains('hidden')), 'Esc closes the log');
  want(await p.evaluate(() => document.getElementById('mainmenu').classList.contains('hidden')), 'that Esc did not open the menu');
  await b.close();
  if (errs.length) { console.log('ERRORS', errs); process.exit(1); }
  console.log('log smoke passed');
})();
