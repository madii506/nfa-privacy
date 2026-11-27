const { chromium } = require('playwright');
(async () => {
  const [w = '1440', h = '900', out = 'dev/shots/fly'] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: +w, height: +h } });
  await p.goto('http://localhost:8971/', { waitUntil: 'load' }); await p.waitForTimeout(3800);
  for (const f of [0.2, 0.45, 0.65, 0.8]) { await p.evaluate(f => { const pin = document.getElementById('heroPin'); window.scrollTo({ top: (pin.offsetHeight - innerHeight) * f, behavior: 'instant' }); }, f); await p.waitForTimeout(2600); await p.screenshot({ path: `${out}-${Math.round(f * 100)}.jpg`, type: 'jpeg', quality: 70 }); }
  await b.close();
})();
