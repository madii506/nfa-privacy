// round 3 flow: talk to the agent, open a ring transaction, look up a wallet, and shoot each state
const { chromium } = require('playwright');
(async () => {
  const [w = '1440', h = '900', out = 'dev/shots/f3'] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push('pageerror: ' + e.message)); p.on('console', m => { if (m.type() === 'error' || /Content Security Policy/i.test(m.text())) errs.push(m.type() + ': ' + m.text()); });
  await p.goto('http://localhost:8971/?addr=8u8LCMQvMKrFxHbn326Ltcqv72HDPEC5FPMgPC3mXvxV', { waitUntil: 'load' });
  await p.waitForTimeout(3500);
  const go = async (id, dy = 0) => { await p.evaluate(([id, dy]) => { const e = document.getElementById(id); window.scrollTo({ top: e.getBoundingClientRect().top + scrollY + dy, behavior: 'instant' }); }, [id, dy]); await p.waitForTimeout(2200); };
  // talk
  await go('talk', 40);
  for (const q of ["what's your balance?", 'gm', 'who can see your payments?']) { await p.click(`#tkSug button:has-text("${q}")`); await p.waitForTimeout(1500); }
  await p.fill('#tkIn', 'how much is in your bag?'); await p.press('#tkIn', 'Enter'); await p.waitForTimeout(1600);
  await go('talk', 40); await p.screenshot({ path: `${out}-talk.jpg`, type: 'jpeg', quality: 84 });
  // ring + inspector
  await go('ring', 60); await p.screenshot({ path: `${out}-ring.jpg`, type: 'jpeg', quality: 84 });
  await p.click('#sigs .sg >> nth=1'); await p.waitForTimeout(2400);
  await p.screenshot({ path: `${out}-insp.jpg`, type: 'jpeg', quality: 84 });
  // lookup with the 30-day strip
  await go('ask', 80); await p.waitForTimeout(800); await p.screenshot({ path: `${out}-ask.jpg`, type: 'jpeg', quality: 84 });
  // leak, what, faq, bigmq
  await go('leak', 0); await p.waitForTimeout(1500); await p.screenshot({ path: `${out}-leak.jpg`, type: 'jpeg', quality: 84 });
  await go('what', 0); await p.screenshot({ path: `${out}-what.jpg`, type: 'jpeg', quality: 84 });
  await go('faq', -60); await p.click('#faq details >> nth=0'); await p.waitForTimeout(900); await p.screenshot({ path: `${out}-faq.jpg`, type: 'jpeg', quality: 84 });
  const chk = await p.evaluate(() => ({ split: document.querySelectorAll('.split .w').length, lenis: !!window.__lenis, rail: document.querySelector('#srail a.on') && document.querySelector('#srail a.on').textContent, talk: document.querySelectorAll('.tk-m').length, insp: !document.getElementById('insp').classList.contains('hide') }));
  console.log(JSON.stringify({ w, errs: errs.slice(0, 12), chk }));
  await b.close();
})();
