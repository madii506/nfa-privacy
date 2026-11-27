// nfa core: helpers, the nav, reveals, toasts, the agent's live face, and Wallet Standard (connect, sign).
import { ledCanvas, ledSVG, cells } from './led.js';
import Lenis from 'lenis';
export { ledSVG };
export const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
export const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const short = (a, n = 4) => a ? a.slice(0, n) + '…' + a.slice(-n) : '';
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const num = (x, d = 2) => x == null || !isFinite(x) ? '—' : (+x).toLocaleString('en-US', { maximumFractionDigits: d });
export const usd = x => x == null || !isFinite(x) ? '—' : '$' + (+x).toLocaleString('en-US', { maximumFractionDigits: x >= 100 ? 0 : 2 });
export const ago = t => { if (!t) return '—'; const s = Date.now() / 1000 - t; return s < 60 ? Math.max(1, Math.floor(s)) + 's ago' : s < 3600 ? Math.floor(s / 60) + 'm ago' : s < 86400 ? Math.floor(s / 3600) + 'h ago' : Math.floor(s / 86400) + 'd ago'; };
export const solscan = (x, kind = 'tx') => `https://solscan.io/${kind}/${x}`;
export const B58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
export async function api(path, ms = 15000) { const r = await fetch('/api/' + path, { signal: AbortSignal.timeout(ms) }); const j = await r.json().catch(() => ({ error: 'the server sent something unreadable' })); if (!r.ok || j.error) throw new Error(j.error || r.statusText); return j; }
export async function rpc(method, params) { const r = await fetch('/api/rpc', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) }); const j = await r.json(); if (j.error) throw new Error(j.error.message || 'rpc error'); return j.result; }
export function toast(m) { let t = $('#toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); } t.innerHTML = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 4600); }
export function copy(text, what = 'copied') { navigator.clipboard.writeText(text).then(() => toast(what)).catch(() => toast('copy failed')); }
const A = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
export function b58(bytes) { let n = 0n; for (const b of bytes) n = n * 256n + BigInt(b); let s = ''; while (n > 0n) { s = A[Number(n % 58n)] + s; n /= 58n; } for (const b of bytes) { if (b === 0) s = '1' + s; else break; } return s; }
export function unb58(str) { let n = 0n; for (const c of str) { const i = A.indexOf(c); if (i < 0) throw new Error('not base58'); n = n * 58n + BigInt(i); } const out = []; while (n > 0n) { out.unshift(Number(n % 256n)); n /= 256n; } for (const c of str) { if (c === '1') out.unshift(0); else break; } return new Uint8Array(out); }

// ---------------------------------------------------------------- the agent's face: a canvas over the screen in the picture
// say(text) shows up to three characters; think() runs a scan; every face idles with a slow shimmer of its dim dots
export function face(canvas, first = 'nfa') {
  const g = canvas.getContext('2d'); const COLS = 21, ROWS = 11; let text = first, mode = 'text', t0 = performance.now(), raf = 0, visible = true;
  const base = () => { const { cells: c, w } = cells(text), x0 = Math.floor((COLS - w) / 2), y0 = Math.floor((ROWS - 7) / 2); return new Set(c.map(q => (q.x + x0) + ',' + (q.y + y0))); };
  let lit = base(), from = new Set();
  const draw = now => {
    const u = (now - t0) / 1000; let L;
    if (mode === 'think') { L = new Set(); const col = Math.floor(u * 22) % (COLS + 6) - 3; for (let y = 0; y < ROWS; y++) for (let d = 0; d < 3; d++) if (col - d >= 0 && col - d < COLS && ((y + d + Math.floor(u * 9)) % 3 !== 0)) L.add((col - d) + ',' + y); }
    else if (u < 0.5) { L = new Set(); const k = u / 0.5; for (const p of lit) if (hash(p) < k) L.add(p); for (const p of from) if (hash(p) > k * 1.4) L.add(p); }
    else L = lit;
    ledCanvas(g, '', { cols: COLS, rows: ROWS, lit: L, off: '#151824', bg: '#030407' });
    if (!RM && visible) raf = requestAnimationFrame(draw);
  };
  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return ((h >>> 0) % 1000) / 1000; };
  const io = new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible && !RM) { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); } }); io.observe(canvas);
  draw(performance.now());
  return {
    say(t) { from = lit; text = String(t); lit = base(); mode = 'text'; t0 = performance.now(); if (RM) draw(t0 + 1000); },
    think() { mode = 'think'; t0 = performance.now(); if (RM) draw(t0); },
  };
}

// ---------------------------------------------------------------- Wallet Standard: connect, sign raw transaction bytes, sign and send
const wallets = new Map(), subs = new Set();
const reg = { register(...ws) { for (const w of ws) { if (w && w.features && w.features['standard:connect'] && (w.chains || []).some(c => String(c).startsWith('solana:'))) wallets.set(w.name, w); } subs.forEach(f => f()); return () => { }; } };
try { addEventListener('wallet-standard:register-wallet', ({ detail: cb }) => { try { cb(reg); } catch (e) { } }); dispatchEvent(new CustomEvent('wallet-standard:app-ready', { detail: reg })); } catch (e) { }
export const W = { w: null, acc: null, get addr() { return this.acc ? this.acc.address : null; } };
const wsubs = new Set(); export const onWallet = f => { wsubs.add(f); f(W.addr); };
const emit = () => { wsubs.forEach(f => { try { f(W.addr); } catch (e) { } }); paintW(); };
export async function connectTo(name, silent) {
  const w = wallets.get(name); if (!w) throw new Error(name + ' is not installed');
  const r = await w.features['standard:connect'].connect(silent ? { silent: true } : undefined);
  const acc = (r && r.accounts && r.accounts[0]) || (w.accounts && w.accounts[0]); if (!acc) throw new Error('the wallet returned no account');
  W.w = w; W.acc = acc; try { localStorage.setItem('nfa:w', name); } catch (e) { }
  const ev = w.features['standard:events']; if (ev) ev.on('change', ({ accounts }) => { if (accounts) { W.acc = accounts[0] || null; if (!W.acc) W.w = null; emit(); } });
  emit(); return acc.address;
}
export async function disconnect() { try { const f = W.w && W.w.features['standard:disconnect']; if (f) await f.disconnect(); } catch (e) { } W.w = null; W.acc = null; try { localStorage.removeItem('nfa:w'); } catch (e) { } emit(); }
export async function signTx(bytes) {
  if (!W.w) throw new Error('connect a wallet first'); const f = W.w.features['solana:signTransaction'];
  if (!f) throw new Error(W.w.name + " can't sign transactions here");
  const [o] = await f.signTransaction({ account: W.acc, transaction: bytes, chain: 'solana:mainnet' }); return o.signedTransaction;
}
const KNOWN = [['Phantom', 'https://phantom.app/download'], ['Solflare', 'https://solflare.com/download'], ['Backpack', 'https://backpack.app/download']];
export function openPicker() {
  let m = $('#wmodal'); if (!m) { m = document.createElement('div'); m.className = 'modal'; m.id = 'wmodal'; document.body.append(m); m.addEventListener('click', async e => { if (e.target === m || e.target.closest('[data-close]')) return m.classList.remove('on'); const b = e.target.closest('button[data-w],button[data-url]'); if (!b) return; if (b.dataset.url) return open(b.dataset.url, '_blank', 'noopener'); try { await connectTo(b.dataset.w); m.classList.remove('on'); toast('connected ' + short(W.addr)); } catch (er) { toast('not connected: ' + esc(er.message || 'refused')); } }); }
  const have = [...wallets.values()], names = new Set(have.map(w => w.name));
  m.innerHTML = `<div class="box"><h3>connect a wallet</h3><p style="margin-top:6px;font-size:14px;color:var(--mut)">it only funds your agent. the agent signs everything else itself.</p><div class="wl">${have.map(w => `<button type="button" data-w="${esc(w.name)}">${w.icon ? `<img src="${esc(w.icon)}" alt="">` : `<b>${esc(w.name[0])}</b>`}${esc(w.name)}<small>detected</small></button>`).join('')}${KNOWN.filter(([n]) => !names.has(n)).map(([n, u]) => `<button type="button" data-url="${u}"><b>${n[0]}</b>${n}<small>install</small></button>`).join('')}</div><button class="btn btn-o btn-s" style="margin-top:16px;width:100%" type="button" data-close>not now</button></div>`;
  m.classList.add('on');
}
function paintW() { const b = $('#wbtn'); if (!b) return; b.classList.toggle('on', !!W.addr); $('.t', b).textContent = W.addr ? short(W.addr) : 'connect'; }
function walletInit() {
  const b = $('#wbtn'); let armed = 0;
  if (b) b.addEventListener('click', () => { if (!W.addr) return openPicker(); if (Date.now() - armed < 3000) { disconnect(); toast('disconnected'); return; } armed = Date.now(); toast('tap again to disconnect ' + short(W.addr)); });
  let pref = null; try { pref = localStorage.getItem('nfa:w'); } catch (e) { }
  if (pref) (async () => { for (let i = 0; i < 12 && !wallets.has(pref); i++) await new Promise(r => setTimeout(r, 200)); if (wallets.has(pref)) connectTo(pref, true).catch(() => { }); })();
  paintW();
}

// ---------------------------------------------------------------- motion helpers
export function reveals(root = document) {
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); if (e.target.classList.contains('eb')) decode($('.ebt', e.target)); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
  $$('.rv,.stag,.ledin,.split,.eb', root).forEach(el => io.observe(el));
}
// a label resolves letter by letter out of noise
const NOISE = 'abcdefghijklmnopqrstuvwxyz0123456789$#';
export function decode(el, ms = 700) {
  if (!el || RM) return; const txt = el.dataset.txt || (el.dataset.txt = el.textContent), t0 = performance.now(), n = txt.length;
  const st = now => { const u = (now - t0) / ms; let s = ''; for (let i = 0; i < n; i++) { const c = txt[i]; s += c === ' ' || u * n * 1.3 > i + 2 ? c : NOISE[(Math.random() * NOISE.length) | 0]; } el.textContent = s; if (u < 1) requestAnimationFrame(st); else el.textContent = txt; };
  requestAnimationFrame(st);
}
// a soft light that follows the pointer across cards, and a small tilt on the big ones
function cardLight() {
  if (RM || !matchMedia('(hover: hover)').matches) return;
  $$('.leakgrid>div,.tool,.pvc,.hoodk>div,.term').forEach(e => e.classList.add('spot'));
  document.addEventListener('pointermove', e => { const c = e.target.closest && e.target.closest('.spot'); if (!c) return; const r = c.getBoundingClientRect(); c.style.setProperty('--mx', (e.clientX - r.left) + 'px'); c.style.setProperty('--my', (e.clientY - r.top) + 'px');
    if (c.classList.contains('pvc')) c.style.transform = `perspective(1000px) rotateY(${((e.clientX - r.left) / r.width - 0.5) * 5}deg) rotateX(${-((e.clientY - r.top) / r.height - 0.5) * 4}deg)`; }, { passive: true });
  $$('.pvc').forEach(c => c.addEventListener('pointerleave', () => { c.style.transform = ''; }));
}
// headings arrive word by word: each word sits in a clipping box and rises into place
export function splitWords(root = document) {
  $$('.split', root).forEach(el => {
    if (el.dataset.split) return; el.dataset.split = '1'; let i = 0;
    const walk = node => [...node.childNodes].forEach(n => {
      if (n.nodeType === 3) {
        const f = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach(p => { if (!p) return; if (/^\s+$/.test(p)) return f.append(' '); const w = document.createElement('span'), s = document.createElement('span'); w.className = 'w'; s.textContent = p; s.style.setProperty('--i', i++); w.append(s); f.append(w); });
        n.replaceWith(f);
      } else if (n.nodeType === 1 && n.tagName !== 'svg') walk(n);
    });
    walk(el);
  });
}
// smooth scrolling (skipped when the visitor asks for less motion), and in-page links that glide
export let lenis = null;
function smooth() {
  if (RM) return;
  try { lenis = new Lenis({ lerp: 0.09, autoRaf: true }); window.__lenis = lenis; } catch (e) { lenis = null; return; }
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href*="#"]'); if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const u = new URL(a.href, location.href); if (u.host !== location.host || u.pathname !== location.pathname || u.hash.length < 2) return;
    const t = document.getElementById(decodeURIComponent(u.hash.slice(1))); if (!t) return;
    e.preventDefault(); lenis.scrollTo(t, { offset: t.id === 'top' ? 0 : -60, duration: 1.5 }); history.replaceState(null, '', u.hash);
  });
  if (location.hash.length > 1) { const t = document.getElementById(decodeURIComponent(location.hash.slice(1))); if (t) setTimeout(() => lenis.scrollTo(t, { offset: -60, immediate: true }), 60); }
}
// ---------------------------------------------------------------- the moving background, on every page
// a field of LED dots behind everything: falling trails, twinkles, a light under the pointer,
// streaks when you scroll fast, and now and then the word nfa forming and dissolving
function field() {
  if (RM) return;
  const cv = document.createElement('canvas'); cv.id = 'bgfx'; cv.setAttribute('aria-hidden', 'true'); document.body.prepend(cv);
  const g = cv.getContext('2d'); if (!g) return;
  const SP = 18, TAU = Math.PI * 2, hover = matchMedia('(hover: hover)').matches, NFA = cells('nfa');
  let W = 0, H = 0, dpr = 1, cols = 0, rows = 0, pat = null, px = -1e4, py = -1e4, last = 0, t = 0, raf = 0, nextWord = 2.2, blue = false, cleared = false;
  const trails = [], tw = [], words = [], tile = document.createElement('canvas');
  const spawn = any => ({ c: (Math.random() * cols) | 0, y: any ? Math.random() * rows : -2 - Math.random() * 14, v: 4 + Math.random() * 11, len: 4 + ((Math.random() * 10) | 0), mint: Math.random() < 0.07 });
  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 1.5); W = innerWidth; H = innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px';
    cols = Math.ceil(W / SP) + 1; rows = Math.ceil(H / SP) + 2;
    tile.width = tile.height = Math.round(SP * dpr); const tg = tile.getContext('2d'); tg.clearRect(0, 0, tile.width, tile.height);
    tg.fillStyle = 'rgba(170,185,255,0.16)'; tg.beginPath(); tg.arc(tile.width / 2, tile.height / 2, 1.25 * dpr, 0, TAU); tg.fill(); pat = g.createPattern(tile, 'repeat');
    const want = Math.max(6, Math.round(cols * (W < 760 ? 0.22 : 0.17))); while (trails.length < want) trails.push(spawn(true)); trails.length = want;
  }
  const pin = document.getElementById('heroPin');
  function draw(now) {
    raf = requestAnimationFrame(draw);
    if (now - last < 33) return; const dt = Math.min(0.08, (now - last) / 1000 || 0.033); last = now; t += dt;
    if (pin && pin.getBoundingClientRect().bottom > innerHeight + 4) { if (!cleared) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); cleared = true; } return; }
    cleared = false;
    const vel = lenis ? Math.abs(lenis.velocity || 0) : 0, off = (scrollY * 0.12) % SP, X = c => c * SP + SP / 2, Y = r => r * SP + SP / 2 - off;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
    g.setTransform(1, 0, 0, 1, 0, -Math.round(off * dpr)); g.fillStyle = pat; g.fillRect(0, 0, cv.width, cv.height + tile.height * 2);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const dot = (x, y, a, r, col) => { if (a < 0.02) return; g.globalAlpha = a > 1 ? 1 : a; g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
    const W1 = blue ? '#ffffff' : '#c9d2ff';
    // falling trails, faster when you scroll fast
    for (let i = 0; i < trails.length; i++) {
      const s = trails[i]; s.y += s.v * dt * (1 + Math.min(vel, 60) * 0.06);
      const head = Math.floor(s.y);
      for (let k = 0; k <= s.len; k++) { const r = head - k; if (r < 0 || r >= rows) continue; const a = k === 0 ? 0.75 : Math.pow(1 - k / (s.len + 1), 1.7) * 0.5; dot(X(s.c), Y(r), a, k === 0 ? 2.1 : 1.55, s.mint && k < 2 ? '#8affc1' : W1); }
      if (head - s.len > rows) trails[i] = spawn(false);
    }
    // twinkles
    const born = dt * (W < 760 ? 10 : 22); for (let n = born + Math.random(); n >= 1; n--) tw.push({ c: (Math.random() * cols) | 0, r: (Math.random() * rows) | 0, t0: t, d: 0.5 + Math.random() * 1.1 });
    for (let i = tw.length - 1; i >= 0; i--) { const w = tw[i], u = (t - w.t0) / w.d; if (u >= 1) { tw.splice(i, 1); continue; } dot(X(w.c), Y(w.r), Math.sin(u * Math.PI) * 0.55, 1.6, W1); }
    // now and then the word forms out of the field, then dissolves
    if (t > nextWord && cols > 26) { words.push({ c: 2 + ((Math.random() * (cols - 22)) | 0), r: 3 + ((Math.random() * Math.max(1, rows - 14)) | 0), t0: t, d: 3.4, seed: Math.random() }); nextWord = t + 5 + Math.random() * 5; }
    for (let i = words.length - 1; i >= 0; i--) {
      const w = words[i], u = (t - w.t0) / w.d; if (u >= 1) { words.splice(i, 1); continue; }
      NFA.cells.forEach((q, j) => { const h = ((j * 9301 + 49297 * w.seed) % 233280) / 233280, inn = u < 0.25 ? (u / 0.25 > h ? 1 : 0) : u > 0.7 ? ((1 - u) / 0.3 > h ? 1 : 0) : 1; if (inn) dot(X(w.c + q.x * 1), Y(w.r + q.y), 0.55, 2.2, W1); });
    }
    // a light under the pointer
    if (hover && px > -1e3) {
      const R = 140, c0 = Math.max(0, Math.floor((px - R) / SP)), c1 = Math.min(cols, Math.ceil((px + R) / SP)), r0 = Math.max(0, Math.floor((py + off - R) / SP)), r1 = Math.min(rows, Math.ceil((py + off + R) / SP));
      for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++) { const dx = X(c) - px, dy = Y(r) - py, d = Math.sqrt(dx * dx + dy * dy); if (d < R) dot(X(c), Y(r), Math.pow(1 - d / R, 2) * 0.6, 1.8, W1); }
    }
    g.globalAlpha = 1;
  }
  resize(); addEventListener('resize', resize);
  if (hover) { addEventListener('pointermove', e => { px = e.clientX; py = e.clientY; }, { passive: true }); document.addEventListener('pointerleave', () => { px = py = -1e4; }); }
  const go = () => { cancelAnimationFrame(raf); last = performance.now(); if (!document.hidden) raf = requestAnimationFrame(draw); };
  document.addEventListener('visibilitychange', go); go();
  field.tint = b => { blue = b; };
}
// the page colour follows the section you're in, so the field shows everywhere and every move is a fade
function tones() {
  const COL = { 'b-blue': '#1f2bd0', 'b-ink': '#0b0c10', 'b-deep': '#060821', 'b-night': '#070a2e' };
  const bands = $$('.band,.bigmq'); if (!bands.length) return;
  const o = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; const k = Object.keys(COL).find(c => e.target.classList.contains(c)) || 'b-ink'; document.body.style.backgroundColor = COL[k]; if (field.tint) field.tint(k === 'b-blue'); }), { rootMargin: '-50% 0px -50% 0px' });
  bands.forEach(b => o.observe(b));
}
// the nav's white pill slides to whichever link is current
function navInd() {
  const nav = $('.nav'); if (!nav) return; const ind = document.createElement('i'); ind.className = 'ind'; ind.setAttribute('aria-hidden', 'true'); nav.prepend(ind); nav.classList.add('js');
  let cur = null;
  const place = () => { if (!cur || !cur.offsetParent) { ind.style.opacity = '0'; return; } ind.style.opacity = '1'; ind.style.width = cur.offsetWidth + 'px'; ind.style.transform = `translateX(${cur.offsetLeft}px)`; };
  nav._set = a => { if (a === cur) return; cur = a; $$('a', nav).forEach(x => x.classList.toggle('on', x === a)); place(); };
  nav._set($('a.on', nav)); requestAnimationFrame(() => ind.classList.add('ready'));
  addEventListener('resize', place); document.fonts && document.fonts.ready.then(place);
}
export function scrollToEl(el, offset = -90) { if (!el) return; if (lenis) lenis.scrollTo(el, { offset, duration: 1.1 }); else el.scrollIntoView({ block: 'start' }); }
export function countTo(el, to, fmt = v => num(v, 0), ms = 1300) { if (!el) return; if (to == null || !isFinite(to)) { el.textContent = '—'; return; } if (RM) { el.textContent = fmt(to); return; } const from = +(el.dataset.v || 0), t0 = performance.now(); el.dataset.v = to; const st = now => { const u = clamp((now - t0) / ms), e = 1 - Math.pow(1 - u, 3); el.textContent = fmt(from + (to - from) * e); if (u < 1) requestAnimationFrame(st); }; requestAnimationFrame(st); }
export function boot() {
  $$('.doc>h2,.doc>h3,.doc>p,.doc>pre,.doc>ul,.doc>table,.doc>.callout,.stepc,.agentcard,.acts,.log,.nf>*').forEach(e => { if (!e.classList.contains('rv')) e.classList.add('rv'); });
  splitWords(); walletInit(); reveals(); smooth(); cardLight(); field(); tones();
  const top = $('.top'), prog = $('.prog'); const onS = () => { top && top.classList.toggle('solid', scrollY > 30); prog && prog.style.setProperty('--p', clamp(scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)).toFixed(4)); };
  addEventListener('scroll', onS, { passive: true }); onS();
  const path = location.pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/'; $$('.nav a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === path));
  $$('.cbtn').forEach(a => a.classList.toggle('on', path === '/console'));
  navInd();
  api('config').then(cf => { const x = $('#xbtn'); if (x && cf.x && /^https:\/\/(x|twitter)\.com\//.test(cf.x)) { x.href = cf.x; x.classList.remove('hide'); } }).catch(() => { });
  const sh = $('.sheet'), mb = $('.menu'); if (mb && sh) { mb.addEventListener('click', () => sh.classList.add('on')); $('.x', sh).addEventListener('click', () => sh.classList.remove('on')); $$('a', sh).forEach(a => a.addEventListener('click', () => sh.classList.remove('on'))); }
  document.addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (b) copy(b.dataset.c, 'copied'); const c = e.target.closest('[data-copy]'); if (c) copy(c.parentElement.querySelector('code').textContent, 'copied'); });
  $$('canvas.face').forEach(c => { c._face = face(c, c.dataset.say || 'nfa'); });
}
