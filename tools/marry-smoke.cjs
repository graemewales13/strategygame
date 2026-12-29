// Royal marriages click-through (T69): serve the repo on :8123, then `node tools/marry-smoke.cjs [shot.png]`. At 1366x768 starts a Skirmish,
// meets a rival, warms him, opens the Council and clicks the real *Wed <heir> to their line* button on his card: the heir leaves the line,
// the houses are kin and the card says so. Then a second match is shut: the line keeps its last heir. Nothing may throw.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8123/'); await p.waitForTimeout(2500); await p.waitForFunction(() => window.__seven, null, { timeout: 30000 });
  await p.mouse.click(683, 384); await p.waitForTimeout(900);
  const r = await p.locator('#hSkirmish').boundingBox(); await p.mouse.click(r.x + r.width / 2, r.y + r.height / 2); await p.waitForTimeout(700);
  await p.click('#mBegin'); await p.waitForTimeout(1500);
  const ok = [];
  const t = await p.evaluate(() => {
    const { game: g, ui } = window.__seven, t = g.players.findIndex((q, i) => i > 0 && q.alive && q.ai);
    g.known[0][t] = g.known[t][0] = true; g.opinion[t][0] = 40; g.time = Math.max(g.time, 200);
    window.__heirs = g.lineOf(0).map((h) => h.name); ui.toggleCouncil(); return t;
  });
  await p.waitForTimeout(800);
  // (the Council redraws as the match runs, so the button is clicked in the page, as the other Council smokes do)
  const found = await p.evaluate((t) => { const bt = document.querySelector(`#council .hcard button[data-act="marry"][data-team="${t}"]`); if (!bt) return 'none'; if (bt.disabled) return 'disabled'; bt.click(); return 'clicked'; }, t);
  ok.push(['the Wed button is on the rival\'s Council card, open', found === 'clicked', found]);
  await p.waitForTimeout(800);
  const st = await p.evaluate((t) => { const { game: g } = window.__seven; return { weds: g.weds.length, line: g.lineOf(0).map((h) => h.name), kin: [...document.querySelectorAll('.hcard')].some((c) => /Kin by marriage/.test(c.textContent)) }; }, t);
  const before = await p.evaluate(() => window.__heirs);
  ok.push(['the youngest heir left the line', st.weds === 1 && st.line.length === before.length - 1 && !st.line.includes(before[before.length - 1]), JSON.stringify(st)]);
  ok.push(['the card says Kin by marriage', st.kin, '']);
  if (process.argv[2]) await p.screenshot({ path: process.argv[2] });
  // the line must keep one heir: with two at the start, a second match is shut, and its tip says why
  const u = await p.evaluate(() => { const { game: g, ui } = window.__seven, u = g.players.findIndex((q, i) => i > 0 && q.alive && q.ai && !g.weds.some((w) => w.to === i)); if (u < 0) return -1; g.known[0][u] = g.known[u][0] = true; g.opinion[u][0] = 40; ui.toggleCouncil(); ui.toggleCouncil(); return u; });
  if (u >= 0) {
    await p.waitForTimeout(800);
    const shut = await p.evaluate((u) => { const bt = document.querySelector(`#council .hcard button[data-act="marry"][data-team="${u}"]`); return !!bt && bt.disabled && /last heir/.test(decodeURIComponent(bt.dataset.tip || '')); }, u);
    ok.push(['the last heir is kept: a second match is shut, saying why', shut, '']);
  }
  ok.push(['nothing threw', !errs.length, errs.join(' | ')]);
  let bad = 0; for (const [n, v, d] of ok) { console.log(v ? '  ok  ' : '  FAIL', n, v ? '' : d); if (!v) bad++; }
  await b.close(); process.exit(bad ? 1 : 0);
})();
