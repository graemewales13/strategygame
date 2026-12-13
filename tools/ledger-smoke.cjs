// Economy ledger click-through (T51): serve the repo on :8123, then `node tools/ledger-smoke.cjs [shot.png]`. Raises a market by the seat with
// goods on its shelf, opens the ledger with the L key (the serf rows, the goods, the market row), clicks the idle serfs' row (they are
// selected), clicks the market row (it is selected), opens Prod (the ledger closes), L again, Esc closes it without opening the menu; no
// page errors and the panel and the Ledger button fit a 1366x768 screen. Also (T52): the red count on the Idle button matches the idle serfs,
// hides when none stand idle, a serf going idle sounds the chime once (counted by stubbing it), and Options has the chime's switch.
// And (T53): a starving village is listed under Hungry villages, a click selects it, its Send grain button fills its store. A second
// screenshot path takes the field with the village card. And (T80): a looping camel's Routes row (dry), a click selects it, its card
// shows the last laps and why it is dry, and (T87) Try the best loop on both; a third screenshot path takes that.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
  const errs = []; p.on('pageerror', (e) => errs.push('PAGE ' + e));
  const want = (ok, what) => { console.log(ok ? 'ok  ' : 'FAIL', what); if (!ok) errs.push(what); };
  await p.goto('http://localhost:8123/'); await p.waitForTimeout(2500); await p.waitForFunction(() => window.__seven, null, { timeout: 30000 });
  await p.mouse.click(683, 384); await p.waitForTimeout(900);
  const r = await p.locator('#hSkirmish').boundingBox(); await p.mouse.click(r.x + r.width / 2, r.y + r.height / 2); await p.waitForTimeout(700);
  await p.click('#mBegin'); await p.waitForTimeout(1200);
  const ids = await p.evaluate(() => { const { game: g } = window.__seven; const s = g.seatOf(0);
    const m = g.addBuilding('market', 0, Math.round(s.x + 8), Math.round(s.y + 6), true); m.stock = { food: 20, iron: 7 }; g.recomputeWalk();
    for (const u of g.units) if (u.team === 0 && u.kind === 'serf') { u.task = { type: 'idle' }; u.path = []; }
    return { m: m.id }; });
  await p.waitForTimeout(600);
  const badge = () => p.evaluate(() => { const el = document.getElementById('serfIdle'), g = window.__seven.game;
    return { shown: !el.classList.contains('hidden'), n: el.textContent, want: String(g.units.filter((u) => u.team === 0 && u.kind === 'serf' && u.hp > 0 && !u.inside && u.task.type === 'idle').length), title: document.getElementById('btnIdle').title }; });
  let bd = await badge(); console.log('badge', JSON.stringify(bd));
  want(bd.shown && bd.n === bd.want && bd.n !== '0' && /idle serf/.test(bd.title), 'the Idle button shows the idle serf count (T52)');
  const ib = await p.locator('#serfIdle').boundingBox(); want(!!ib && ib.width > 0 && ib.y >= 0, 'the count is drawn on screen');
  await p.evaluate(() => { const { game: g, ui } = window.__seven; ui.clearSel(); ui.idleSound = true; window.__chimes = 0; 
    for (const u of g.units) if (u.team === 0 && u.kind === 'serf') { const t = g.resources.find((n) => n.kind === 'tree' && n.amount > 0); g.cmdGather([u], t); } });
  await p.waitForTimeout(500);
  bd = await badge(); want(!bd.shown, 'the count hides when no serf stands idle');
  await p.evaluate(() => { const { game: g, ui } = window.__seven; ui.idleChimeT = -1e9; const s = g.units.find((u) => u.team === 0 && u.kind === 'serf' && u.hp > 0); s.task = { type: 'idle' }; s.path = []; });
  await p.waitForTimeout(500);
  want(await p.evaluate(() => window.__seven.ui.idleChimeT > -1e9), 'a serf going idle sounds the chime');
  bd = await badge(); want(bd.shown && bd.n === '1', 'and the count is 1');
  want(await p.evaluate(() => { const c = document.getElementById('sIdle'); return !!c && c.checked; }), 'Options has the idle chime switch, on by default');
  const lb = await p.locator('#btnLedger').boundingBox(); want(!!lb && lb.x + lb.width <= 1366 && lb.y + lb.height <= 768, 'Ledger button fits 1366x768');
  const clipped = await p.evaluate(() => [...document.querySelectorAll('#miniBtns button')].filter((x) => x.scrollWidth > x.clientWidth).map((x) => x.id));
  want(!clipped.length, `no button under the minimap is cut short (${clipped.join(', ')})`);
  await p.mouse.move(683, 300); await p.keyboard.press('l'); await p.waitForTimeout(500);
  const panel = await p.evaluate((t) => { const el = document.getElementById('ledgerPanel');
    return { open: !el.classList.contains('hidden'), idle: !!el.querySelector('.prow[data-job="idle"]'), grain: /Grain/.test(el.textContent), market: !!el.querySelector(`.prow[data-id="${t.m}"]`), text: el.textContent.replace(/\s+/g, ' ').slice(0, 200) }; }, ids);
  console.log('panel', JSON.stringify(panel));
  want(panel.open && panel.idle && panel.grain && panel.market, 'L opens the ledger: idle serfs, goods, the market');
  const box = await p.locator('#ledgerPanel').boundingBox(); want(!!box && box.x + box.width <= 1366 && box.y + box.height <= 768, 'panel fits 1366x768');
  if (process.argv[2]) await p.screenshot({ path: process.argv[2] });
  await p.locator('#ledgerPanel .prow[data-job="idle"]').click(); await p.waitForTimeout(400);
  want(await p.evaluate(() => { const { game: g, ui } = window.__seven; const us = ui.selUnits(); return us.length > 0 && us.every((u) => u.kind === 'serf' && u.task.type === 'idle'); }), 'a click on Idle selects the idle serfs');
  await p.locator(`#ledgerPanel .prow[data-id="${ids.m}"]`).click(); await p.waitForTimeout(400);
  want(await p.evaluate((t) => window.__seven.ui.sel.id === t.m, ids), 'a click on the market row selects it');
  await p.mouse.move(683, 300); await p.keyboard.press('u'); await p.waitForTimeout(300);
  want(await p.evaluate(() => document.getElementById('ledgerPanel').classList.contains('hidden') && !document.getElementById('prodPanel').classList.contains('hidden')), 'opening Prod closes the ledger');
  await p.keyboard.press('l'); await p.waitForTimeout(300);
  want(await p.evaluate(() => !document.getElementById('ledgerPanel').classList.contains('hidden') && document.getElementById('prodPanel').classList.contains('hidden')), 'and the ledger closes Prod');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  want(await p.evaluate(() => document.getElementById('ledgerPanel').classList.contains('hidden')), 'Esc closes the ledger');
  want(await p.evaluate(() => document.getElementById('mainmenu').classList.contains('hidden')), 'that Esc did not open the menu');
  // T53: a hungry village is listed; a click selects it; Send grain carts grain into its store
  const hv = await p.evaluate(() => { const { game: g } = window.__seven; const v = g.seatOf(0); v.stores.food = 0; v.hunger = 1; g.players[0].food = 400; return v.id; });
  await p.mouse.move(683, 300); await p.keyboard.press('l'); await p.waitForTimeout(1300);
  want(await p.evaluate((id) => /Hungry villages/.test(document.getElementById('ledgerPanel').textContent) && !!document.querySelector(`#ledgerPanel .prow[data-act="ledvil"][data-id="${id}"]`), hv), 'the ledger lists the hungry village (T53)');
  await p.locator(`#ledgerPanel .prow[data-act="ledvil"][data-id="${hv}"]`).click(); await p.waitForTimeout(500);
  want(await p.evaluate((id) => window.__seven.ui.sel.type === 'village' && window.__seven.ui.sel.id === id, hv), 'a click on it selects the village');
  const fb = p.locator('#cmdPanel .cbtn[data-act="feed"]');
  want(await fb.count() === 1, 'the village card has Send grain');
  if (await fb.count()) { await fb.click(); await p.waitForTimeout(400); }
  const fed = await p.evaluate((id) => { const g = window.__seven.game, v = g.byId.get(id); return { food: v.stores.food, hunger: v.hunger, have: g.players[0].food }; }, hv);
  console.log('fed', JSON.stringify(fed));
  want(fed.food >= 59 && !fed.hunger && fed.have < 355, 'Send grain carts 60 grain into its store');
  const cb = await p.locator('#cmdPanel').boundingBox(); want(!!cb && cb.y + cb.height <= 768, 'the village card fits 1366x768');
  if (process.argv[3]) await p.screenshot({ path: process.argv[3] });
  // T80: a looping camel has a Routes row in the ledger (dry when its book says so); a click selects it; its card shows the last laps
  const cid = await p.evaluate((t) => { const { game: g, ui } = window.__seven; ui.clearSel(); const m = g.byId.get(t.m), s = g.seatOf(0);
    const m2 = g.addBuilding('market', 0, Math.round(s.x - 10), Math.round(s.y + 6), true); g.recomputeWalk();
    const c = g.addUnit('camel', 0, m.x + 2.5, m.y + 2.5); g.cmdRoute([c], m2, 'gold');
    Object.assign(c.route, { laps: 3, hist: [0, 1, 2].map((i) => ({ coin: 0, goods: 0, mix: {}, drop: 0, t: i })), dry: 'your markets have nothing to send' });
    return c.id; }, ids);
  await p.keyboard.press('Escape'); await p.mouse.move(683, 300); await p.keyboard.press('l'); await p.waitForTimeout(1300);
  const row = p.locator(`#ledgerPanel .prow[data-act="ledcamel"][data-id="${cid}"]`);
  want(await row.count() === 1 && /Routes/.test(await p.locator('#ledgerPanel').textContent()) && /dry/.test(await row.textContent()), 'the ledger lists the camel\'s route, marked dry (T80)');
  want(await row.locator('button[data-act="routebest"]').count() === 1, 'a dry route row offers Try the best loop (T87)');
  if (await row.count()) { await row.click({ position: { x: 12, y: 6 } }); await p.waitForTimeout(600); }
  want(await p.evaluate((id) => { const u = window.__seven.ui.selUnits(); return u.length === 1 && u[0].id === id; }, cid), 'a click on the route row selects the camel');
  const card = (await p.locator('#cmdPanel').textContent()).replace(/\s+/g, ' ');
  want(/Last laps: \+0 · \+0 · \+0 coin/.test(card) && /Dry: your markets have nothing to send/.test(card), 'the camel card shows its last laps and why it is dry: ' + card.slice(0, 160));
  const face = await p.evaluate(() => { const i = document.querySelector('#selPanel img.portrait'); return { src: i ? i.getAttribute('src') : '', text: document.getElementById('selPanel').textContent }; });
  const pk = /Donkey/.test(face.text) ? 'donkey' : /Bactrian/.test(face.text) ? 'bactrian' : 'dromedary';
  want(face.src.includes(pk), `the card shows the house's own pack animal (${pk}), as the field does (T-170): ${face.src}`);
  const tb = p.locator('#cmdPanel .cbtn[data-act="routebest"]');
  want(await tb.count() === 1 && /\+\d+ coin a lap today/.test(decodeURIComponent(await tb.getAttribute('data-tip'))), 'the dry camel\'s card has Try the best loop with today\'s quote (T87)');
  const cbx = await p.locator('#cmdPanel').boundingBox(); want(!!cbx && cbx.y + cbx.height <= 768, 'the dry camel card fits 1366x768');
  if (await tb.count()) { await tb.click(); await p.waitForTimeout(500); }
  want(await p.evaluate((id) => window.__seven.game.byId.get(id).rerouteAt !== undefined, cid), 'a click weighs the loop (the try is spent, as a rival\'s)');
  const lb2 = await p.locator('#ledgerPanel').boundingBox(); want(!!lb2 && lb2.y + lb2.height <= 768, 'the ledger with Routes fits 1366x768');
  if (process.argv[4]) await p.screenshot({ path: process.argv[4] });
  console.log('errors', JSON.stringify(errs)); await b.close(); process.exit(errs.length ? 1 : 0);
})();
