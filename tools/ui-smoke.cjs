// UI smoke test: serve the repo (python3 -m http.server 8123) then `node tools/ui-smoke.cjs` (needs playwright). Clicks every menu path with real mouse events; must print no errors.
const { chromium } = require('playwright');
(async()=>{ const b = await chromium.launch(); const p = await b.newPage({viewport:{width:1400,height:850}});
 const errs=[]; p.on('pageerror',e=>errs.push('PAGE '+e)); p.on('console',m=>{if(/auld-world/.test(m.text()))errs.push(m.text())});
 await p.goto('http://localhost:8123/'); await p.waitForTimeout(2500); await p.waitForFunction(()=>window.__seven,null,{timeout:30000});   // (a slow machine takes about 7 s to load the game: wait for it, not a fixed time)
 const vis=()=>p.evaluate(()=>[...document.querySelectorAll('.screen')].filter(s=>!s.classList.contains('hidden')).map(s=>s.id).join(','));
 const clickHot=async(id)=>{const r=await p.locator('#'+id).boundingBox(); await p.mouse.click(r.x+r.width/2,r.y+r.height/2); await p.waitForTimeout(700);};
 const step=async(n)=>console.log(n.padEnd(34), '->', await vis(), '| paused:', await p.evaluate(()=>!!window.__seven.game.paused));
 await step('load'); await p.mouse.click(700,425); await p.waitForTimeout(900); await step('after splash click');
 await clickHot('hSkirmish'); await step('Skirmish'); 
 await p.click('#mBegin'); await p.waitForTimeout(900); await step('Begin the Valley');
 await p.keyboard.press('Escape'); await p.waitForTimeout(500); await step('Esc');
 await clickHot('hOptions'); await step('Options'); await p.click('#mBack'); await p.waitForTimeout(500); await step('Back');
 await clickHot('hMap'); await step('Campaign'); await p.keyboard.press('Escape'); await p.waitForTimeout(500); await step('Esc from campaign');
 const vis2=await vis(); 
 if(vis2.includes('mainmenu')) {await clickHot('hNew'); await step('New game'); }
 console.log('menu btn visible?', await p.locator('#btnMenu, button:has-text("Menu")').first().isVisible());
 await p.locator('button:has-text("Menu")').first().click().catch(e=>console.log('Menu btn',e.message.slice(0,80))); await p.waitForTimeout(500); await step('HUD Menu');
 const cont = await vis(); if(cont.includes('mainmenu')){ await clickHot('hContinue'); await step('Continue'); }
 await p.locator('#btnSpeed').click(); console.log('speed', await p.locator('#btnSpeed').innerText());
 await p.locator('#houses > *').nth(1).click(); await p.waitForTimeout(400); console.log('diplo open', await p.evaluate(()=>!document.getElementById('diplo').classList.contains('hidden')));
 await p.click('#btnCouncil'); await p.waitForTimeout(400); console.log('council open', await p.evaluate(()=>!document.getElementById('council').classList.contains('hidden') && document.querySelectorAll('#council .hcard').length));
 await p.keyboard.press('Escape'); await p.waitForTimeout(200); console.log('council closed by Esc', await p.evaluate(()=>document.getElementById('council').classList.contains('hidden')));
 await p.keyboard.press('c'); await p.waitForTimeout(200); await p.keyboard.press('c'); await p.waitForTimeout(200); console.log('council toggles with C', await p.evaluate(()=>document.getElementById('council').classList.contains('hidden')));
 await p.locator('button:has-text("Map")').first().click(); await p.waitForTimeout(600); await step('HUD Map'); await p.keyboard.press('Escape'); await p.waitForTimeout(400);
 // T101: the end card's Rematch deals the same valley again (fits 1366x768)
 await p.setViewportSize({width:1366,height:768});
 const seed0=await p.evaluate(()=>{const g=window.__seven.game; g.outcome={result:'defeat',reason:'Smoke test: the line has ended.'}; return g.seed;}); await p.waitForTimeout(800);
 const rb=await p.locator('#eRematch').boundingBox(); console.log('end card Rematch fits 1366x768', !!rb && rb.x>=0 && rb.y>=0 && rb.x+rb.width<=1366 && rb.y+rb.height<=768);
 await p.click('#eRematch'); await p.waitForTimeout(900);
 console.log('rematch', await p.evaluate((s0)=>{const g=window.__seven.game; return g.seed===s0 && !g.outcome && g.time<5 && document.getElementById('end').classList.contains('hidden');}, seed0));
 // after Keep looking the Skirmish panel's Restart this valley is the way back (T-190)
 await p.evaluate(()=>{const g=window.__seven.game; g.outcome={result:'defeat',reason:'Smoke test again.'};}); await p.waitForTimeout(800); await p.click('#eStay'); await p.waitForTimeout(300);
 await p.locator('button:has-text("Menu")').first().click(); await p.waitForTimeout(500); await clickHot('hSkirmish');
 const mr=await p.locator('#mRestart').boundingBox(); console.log('Restart this valley shown and fits', !!mr && mr.y+mr.height<=768);
 await p.click('#mRestart'); await p.waitForTimeout(900);
 console.log('restart', await p.evaluate((s0)=>{const g=window.__seven.game; return g.seed===s0 && !g.outcome && g.time<5;}, seed0));
 // T08: the daily valley: the button deals today's valley (asking first mid-match), the end card books a win once with its time
 await p.locator('button:has-text("Menu")').first().click(); await p.waitForTimeout(500); await clickHot('hSkirmish');
 console.log('daily note', await p.locator('#mDailyNote').innerText());
 p.once('dialog', d=>d.accept()); await p.locator('#mDaily').scrollIntoViewIfNeeded(); await p.click('#mDaily'); await p.waitForTimeout(1200);
 const day=await p.evaluate(()=>new Date().toISOString().slice(0,10));
 console.log('daily dealt', await p.evaluate((d)=>{const g=window.__seven.game; return !!g.daily && g.daily.day===d && g.W===160 && g.houses>=3 && g.houses<=5 && !g.outcome && document.getElementById('menu').classList.contains('hidden');}, day));
 const dseed=await p.evaluate(()=>{const g=window.__seven.game; g.time=1234; g.outcome={result:'victory',reason:'Smoke test: the valley is yours.'}; return g.seed;}); await p.waitForTimeout(800);
 console.log('daily booked', await p.evaluate((d)=>{const r=JSON.parse(localStorage.getItem('auld-world.daily')||'{}')[d]; return !!r && r.wins>=1 && r.best<=1234 && /Daily valley/.test(document.getElementById('endChron').textContent);}, day));
 await p.click('#eRematch'); await p.waitForTimeout(900);
 console.log('daily rematch', await p.evaluate((s)=>{const g=window.__seven.game; return g.seed===s && !!g.daily && !g.daily.booked && !g.outcome;}, dseed));
 await p.screenshot({path:'/tmp/ui-smoke.png'});
 await p.screenshot({path:'/tmp/ui-smoke.png'});
 console.log('errors', errs); await b.close();})();
