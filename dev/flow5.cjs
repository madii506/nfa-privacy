// round 5 flow: hero fly-through, receipts, how it works, rules tester, inspector, closing dots
const { chromium } = require('playwright');
(async () => {
  const [w = '1440', h = '900', out = 'dev/shots/f5'] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: +w, height: +h } });
  const errs = []; p.on('pageerror', e => errs.push('pageerror: ' + e.message)); p.on('console', m => { if (m.type() === 'error' || /Content Security Policy/i.test(m.text())) errs.push(m.type() + ': ' + m.text()); });
  await p.goto('http://localhost:8971/', { waitUntil: 'load' }); await p.waitForTimeout(4200);
  const shot = n => p.screenshot({ path: `${out}-${n}.jpg`, type: 'jpeg', quality: 82 });
  await shot('top');
  const pinTo = async f => { await p.evaluate(f => { const pin = document.getElementById('heroPin'); window.scrollTo({ top: (pin.offsetHeight - innerHeight) * f, behavior: 'instant' }); }, f); await p.waitForTimeout(2600); };
  await pinTo(0.35); await shot('fly35'); await pinTo(0.7); await shot('fly70'); await pinTo(0.95); await shot('fly95');
  const go = async (id, dy = 0, ms = 2400) => { await p.evaluate(([id, dy]) => { const e = document.getElementById(id); window.scrollTo({ top: e.getBoundingClientRect().top + scrollY + dy, behavior: 'instant' }); }, [id, dy]); await p.waitForTimeout(ms); };
  await go('rcpts', -140, 6500); await shot('leak');
  await go('day', +h * 0.9, 2600); await shot('day');
  await go('rules', 40); await p.fill('#tAmt', '0.03'); await p.click('#tGo'); await p.waitForTimeout(700); await p.fill('#tAmt', '0.5'); await p.click('#tGo'); await p.waitForTimeout(900); await shot('rules');
  await go('ring', 60, 3500); await p.click('#sigs .sg >> nth=0'); await p.waitForTimeout(2500); await p.evaluate(() => document.getElementById('insp').scrollIntoView({ block: 'start' })); await p.evaluate(() => scrollBy(0, -90)); await p.waitForTimeout(900); await shot('insp');
  await go('end', 0, 3200); const bb = await p.$eval('#bigled', e => { const r = e.getBoundingClientRect(); return [r.left + r.width * 0.3, r.top + r.height * 0.5]; }); await p.mouse.move(bb[0] - 80, bb[1]); await p.mouse.move(bb[0], bb[1], { steps: 8 }); await p.waitForTimeout(250); await shot('end');
  const chk = await p.evaluate(() => ({ talk: !!document.getElementById('talk'), fake: /data-agent|gpu-agent|scripted|SampLe/i.test(document.body.innerText), bigcv: !!document.querySelector('.bigcv'), navOn: (document.querySelector('.nav a.on') || {}).textContent || null, rail: !!document.querySelector('#srail.on') }));
  const over = await p.evaluate(() => { const vw = document.documentElement.clientWidth; const bad = []; document.querySelectorAll('body *').forEach(e => { const r = e.getBoundingClientRect(); if (r.width && (r.right > vw + 1 || r.left < -1) && getComputedStyle(e).position !== 'fixed' && !e.closest('.mq,.ticker,.hero canvas,.sheet,.glow,.orbit,.bigmq,pre,.bigcv')) bad.push((e.className && e.className.baseVal === undefined ? e.className : e.tagName) + ' ' + Math.round(r.left) + '→' + Math.round(r.right)); }); return { docW: document.documentElement.scrollWidth, vw, bad: bad.slice(0, 6) }; });
  console.log(JSON.stringify({ w, errs: errs.slice(0, 10), chk, over }));
  await b.close();
})();
