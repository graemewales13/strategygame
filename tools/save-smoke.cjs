// Save slots click-through (T89): serve the repo on :8123, then `node tools/save-smoke.cjs [shot.png]`. Starts a skirmish at 1366x768,
// opens Menu > All saves (fits the screen), saves to Slot 3 (its row names the house, people and minute), F5 then saves to Slot 3 again;
// Save to file hands over a .json; a damaged file and one of another version are refused with a reason and the match goes on; the real file
// loads back; a full browser store makes F5 say so and hand over the file instead; Delete empties a slot; Esc closes the panel; no page errors.
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path'); const os = require('os');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1366, height: 768 }, acceptDownloads: true }); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push('PAGE ' + e));
  p.on('dialog', (d) => d.accept());
  const want = (ok, what) => { console.log(ok ? 'ok  ' : 'FAIL', what); if (!ok) errs.push(what); };
  const toasts = () => p.evaluate(() => [...document.querySelectorAll('#toasts .toast')].map((x) => x.textContent).join(' | '));
  await p.goto('http://localhost:8123/'); await p.waitForTimeout(2500); await p.waitForFunction(() => window.__seven, null, { timeout: 30000 });
  await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('auld-world.save')) localStorage.removeItem(k); });
  await p.mouse.click(683, 384); await p.waitForTimeout(900);
  const r = await p.locator('#hSkirmish').boundingBox(); await p.mouse.click(r.x + r.width / 2, r.y + r.height / 2); await p.waitForTimeout(700);
  await p.click('#mBegin'); await p.waitForTimeout(1500);
  const seed = await p.evaluate(() => { const g = window.__seven.game; g.time = 12 * 60 + 30; return g.seed; });
  await p.click('#btnMenu'); await p.waitForTimeout(400);
  await p.click('#sbSlots'); await p.waitForTimeout(300);
  const box = await p.locator('#savepanel').boundingBox(); want(!!box && box.y >= 0 && box.x + box.width <= 1366 && box.y + box.height <= 768, 'the saves panel fits 1366x768');
  want(await p.evaluate(() => document.querySelectorAll('#svRows .svrow').length === 6), 'five slots and the autosave');
  await p.click('#svRows button[data-sv="save"][data-slot="slot3"]'); await p.waitForTimeout(400);
  const row = await p.evaluate(() => document.querySelector('#svRows .svrow[data-slot="slot3"]')?.textContent || '');
  console.log('row', row);
  want(/minute 12/.test(row) && /\(.+\)/.test(row) && /houses/.test(row), 'Slot 3 names the house, people and minute');
  want(/Saved to Slot 3|saved to Slot 3/i.test(await toasts()), 'the save says which slot');
  if (process.argv[2]) await p.screenshot({ path: process.argv[2] });
  want(/Slot 3/.test(await p.textContent('#sbSave')), 'the bar now saves to Slot 3');
  // Save to file
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 5000 }), p.click('#svExport')]);
  const file = path.join(os.tmpdir(), 'aw-save-smoke.json'); await dl.saveAs(file);
  want(/^auld-world-.+-12min-\d{4}-\d\d-\d\d\.json$/.test(dl.suggestedFilename()), 'the file is named after the house and minute: ' + dl.suggestedFilename());
  const text = fs.readFileSync(file, 'utf8'); want(JSON.parse(text).kind === 'auld-world-save', 'the file is marked as an Auld World save');
  // refusals: damaged, another version; the match goes on
  const bad = path.join(os.tmpdir(), 'aw-bad.json'); const d = JSON.parse(text); delete d.seen; fs.writeFileSync(bad, JSON.stringify(d));
  await p.setInputFiles('#svFile', bad); await p.waitForTimeout(500);
  want(/damaged/.test(await toasts()) && await p.evaluate((s) => window.__seven.game.seed === s, seed), 'a damaged file is refused and the match goes on');
  const v2 = path.join(os.tmpdir(), 'aw-v2.json'); fs.writeFileSync(v2, JSON.stringify({ ...JSON.parse(text), v: 2 }));
  await p.setInputFiles('#svFile', v2); await p.waitForTimeout(500);
  want(/different version/.test(await toasts()), 'a save of another version is refused with a reason');
  // the real file loads back (play on a little, then load: the clock goes back)
  await p.evaluate(() => { window.__seven.game.time += 300; });
  await p.setInputFiles('#svFile', file); await p.waitForTimeout(1200);
  const back = await p.evaluate(() => ({ t: Math.floor(window.__seven.game.time / 60), menu: !document.getElementById('mainmenu').classList.contains('hidden') }));
  want(back.t === 12 && !back.menu, 'the file loads the match back and closes the menu');
  // a full store: F5 says so and hands over the file
  await p.evaluate(() => { window.__realSet = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k.startsWith('auld-world.save.slot')) { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; } return window.__realSet.call(this, k, v); }; });
  await p.mouse.move(683, 300);
  const [dl2] = await Promise.all([p.waitForEvent('download', { timeout: 5000 }).catch(() => null), p.keyboard.press('F5')]);
  await p.waitForTimeout(300);
  const t2 = await toasts(); console.log('full', t2.slice(-220));
  want(!!dl2 && /storage is full/.test(t2) && /saved to a file instead/.test(t2), 'a full store: F5 says so and saves to a file instead');
  await p.evaluate(() => { Storage.prototype.setItem = window.__realSet; });
  // delete, Esc
  await p.click('#btnMenu'); await p.waitForTimeout(300); await p.click('#sbSlots'); await p.waitForTimeout(200);
  await p.click('#svRows button[data-sv="del"][data-slot="slot3"]'); await p.waitForTimeout(300);
  want(await p.evaluate(() => /empty/.test(document.querySelector('#svRows .svrow[data-slot="slot3"]').textContent)), 'Delete empties the slot');
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  want(await p.evaluate(() => document.getElementById('savepanel').classList.contains('hidden')), 'Esc closes the panel');
  const ov = await p.evaluate(() => [...document.querySelectorAll('#savepanel button, #savebar button')].filter((x) => x.offsetParent && x.scrollWidth > x.clientWidth + 1).map((x) => x.id || x.textContent));
  want(!ov.length, 'no save button is cut short ' + ov.join(', '));
  for (const f of [file, bad, v2]) try { fs.unlinkSync(f); } catch { /* gone */ }
  await b.close();
  if (errs.length) { console.log('ERRORS', errs); process.exit(1); }
  console.log('save-smoke: all ok');
})();
