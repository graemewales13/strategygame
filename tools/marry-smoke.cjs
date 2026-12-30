// Royal marriages click-through (T69): serve the repo on :8123, then `node tools/marry-smoke.cjs [shot.png]`. At 1366x768 starts a Skirmish,
// meets a rival, warms him, opens the Council and clicks the real *Wed <heir> to their line* button on his card: the heir leaves the line,
// the houses are kin and the card says so. Then a second match is shut: the line keeps its last heir. Then a rival's match by letter
// (slice 2) is accepted with the letter card's own button. Nothing may throw. `[shot.png] [shot2.png]`.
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
  // T69 slice 2: a rival's match by letter; the letter card's real Accept button weds its heir into your line, yours untouched
  const v = await p.evaluate(() => {
    const { game: g, ui } = window.__seven; if (ui.councilOpen) ui.toggleCouncil(); const v = g.players.findIndex((q, i) => i > 0 && q.alive && q.ai && !g.weds.some((w) => w.from === i || w.to === i) && g.lineOf(i).length > 1);
    if (v < 0) return -1; g.known[0][v] = g.known[v][0] = true; g.rel[0][v] = g.rel[v][0] = 'peace';
    const h = g.lineOf(v)[g.lineOf(v).length - 1].name; window.__mine = g.lineOf(0).map((x) => x.name);
    g.offers.push({ id: g.nextLetter++, from: v, to: 0, kind: 'marry', heir: h, text: `A ruler: "${h} of my line would wed into yours."`, t: g.time, expires: g.time + 120 });
    return v;
  });
  if (v >= 0) {
    await p.waitForTimeout(900);
    if (process.argv[3]) await p.screenshot({ path: process.argv[3] });   // (the letter card, before it is answered)
    const card = await p.evaluate((v) => { const bt = document.querySelector(`#offers button[data-act="respond"][data-accept="1"][data-team="${v}"]`); if (!bt) return 'none'; const head = bt.closest('.offer')?.textContent || ''; bt.click(); return /A match/.test(head) && /Accept the match/.test(bt.textContent) ? 'clicked' : 'wrong: ' + head; }, v);
    ok.push(['a rival\'s match letter stands with Accept the match, clicked', card === 'clicked', card]);
    await p.waitForTimeout(800);
    const r2 = await p.evaluate((v) => { const { game: g } = window.__seven; return { kin: g.weds.some((w) => w.from === v && w.to === 0), same: JSON.stringify(g.lineOf(0).map((x) => x.name)) === JSON.stringify(window.__mine), left: g.offers.some((o) => o.kind === 'marry') }; }, v);
    ok.push(['accepted: their heir weds into your line, yours untouched, the letter gone', r2.kin && r2.same && !r2.left, JSON.stringify(r2)]);
  }
  ok.push(['nothing threw', !errs.length, errs.join(' | ')]);
  let bad = 0; for (const [n, v, d] of ok) { console.log(v ? '  ok  ' : '  FAIL', n, v ? '' : d); if (!v) bad++; }
  await b.close(); process.exit(bad ? 1 : 0);
})();
