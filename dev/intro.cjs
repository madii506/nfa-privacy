const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8971/', { waitUntil: 'load' });
  for (const [i, ms] of [[0, 700], [1, 900], [2, 1200], [3, 3000]]) { await p.waitForTimeout(ms); await p.screenshot({ path: `dev/shots/intro-${i}.jpg`, type: 'jpeg', quality: 70 }); }
  console.log(JSON.stringify(errs)); await b.close();
})();
