// the nfa home page: the live hero, the receipts, a day in the agent's life, the rules simulator, the kit, the lookup, the live ring
import { $, $$, RM, esc, short, num, usd, ago, solscan, B58, api, toast, copy, boot, countTo, ledSVG } from './core.js';
import { hero } from './hero.js';
import { ledCanvas, cells } from './led.js';
boot();
const NFA = (p = 1.7) => ledSVG('nfa', { pitch: p });
const io = (el, fn, opts = { rootMargin: '0px 0px -12% 0px' }) => { if (!el) return; const o = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { fn(e.target); o.unobserve(e.target); } }), opts); o.observe(el); };
const wait = ms => new Promise(r => setTimeout(r, RM ? 0 : ms));

// ---------------------------------------------------------------- hero
{
  const h = $('.hero'), c = $('#scene');
  let ok = null;
  try { ok = hero(c, { reduced: RM }); } catch (e) { ok = null; }
  if (!ok) h.classList.add('nogl');
  requestAnimationFrame(() => $('#wm').classList.add('in'));
}

// ---------------------------------------------------------------- 01: the same payment, printed twice. then the second one seals.
io($('#rcpts'), async root => {
  const [pub, sealed] = $$('.rcpt', root);
  for (const r of [pub, sealed]) for (const ln of $$('.ln', r)) { ln.classList.add('on'); await wait(110); }
  await wait(250); $('.stamp', pub).classList.add('on');
  await wait(450);
  const xs = $$('b.x', sealed), CH = '0123456789$#%&@*';
  for (const b of xs) {
    const v = b.dataset.v; const t0 = performance.now();
    await new Promise(res => { const tick = now => { const u = (now - t0) / 520; if (u >= 1 || RM) { b.innerHTML = NFA(1.9); return res(); } b.textContent = [...v].map(c => /[\s,.]/.test(c) ? c : CH[Math.floor(Math.random() * CH.length)]).join(''); requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
    await wait(90);
  }
  await wait(200); $('.stamp', sealed).classList.add('on');
});

// ---------------------------------------------------------------- 02: a day in the life
{
  const steps = $$('#steps .step'), fc = $('#dayAgent canvas.face'), rows = $('#chainRows'), T = $('#chainT');
  const TAG = { pub: '<span class="tag pub">public</span>', hid: '<span class="tag hid">hidden</span>', off: '<span class="tag off">off chain</span>' };
  let cur = -1;
  const set = i => {
    if (i === cur) return; cur = i; const s = steps[i]; steps.forEach((x, j) => x.classList.toggle('on', j === i));
    const f = fc && fc._face; if (f) { f.think(); setTimeout(() => f.say(s.dataset.face), RM ? 0 : 520); }
    T.textContent = s.dataset.t;
    let rs = []; try { rs = JSON.parse(s.dataset.rows); } catch (e) { }
    rows.innerHTML = rs.map(([k, v, tag]) => `<div class="row"><span>${esc(k)}</span><b>${v === 'nfa' ? NFA(1.5) : esc(v)} ${TAG[tag] || ''}</b></div>`).join('');
  };
  const o = new IntersectionObserver(es => { const vis = es.filter(e => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio); if (vis[0]) set(steps.indexOf(vis[0].target)); }, { rootMargin: '-45% 0px -45% 0px', threshold: [0, .01] });
  steps.forEach(s => o.observe(s));
  set(0);
}

// ---------------------------------------------------------------- 04: the rules simulator (the same checks the kit runs)
{
  const KNOWN = new Set(['data-agent', 'gpu-agent', 'search-agent']);
  const REQ = [['data-agent', 0.01, 'market data, one hour'], ['gpu-agent', 0.04, 'an inference batch'], ['unknown wallet', 0.02, 'it asked nicely'], ['gpu-agent', 0.12, 'a bigger batch'], ['search-agent', 0.03, 'search results'], ['data-agent', 0.05, 'a backfill'], ['search-agent', 0.05, 'more results'], ['data-agent', 0.04, 'one more feed']];
  const q = $('#queue'), bar = $('#rBar'), lab = $('#rSpent'), allowB = $('#rAllow');
  let run = 0;
  const lam = v => Math.round(parseFloat(String(v).replace(',', '.')) * 1e9);
  async function go() {
    const me = ++run; const max = lam($('#rMax').value), cap = lam($('#rDay').value), allow = allowB.getAttribute('aria-pressed') === 'true';
    let spent = 0; q.innerHTML = ''; bar.style.width = '0%';
    const upd = () => { lab.textContent = `${(spent / 1e9).toFixed(2)} / ${isFinite(cap) ? (cap / 1e9).toFixed(2) : '—'} SOL`; bar.style.width = (isFinite(cap) && cap > 0 ? Math.min(100, spent / cap * 100) : 0) + '%'; };
    upd();
    for (const [who, sol, what] of REQ) {
      if (me !== run) return;
      const a = Math.round(sol * 1e9); let why = null;
      if (allow && !KNOWN.has(who)) why = `${who} is not on its allow list`;
      else if (isFinite(max) && a > max) why = `${sol} SOL is over the ${(max / 1e9)} SOL cap per payment`;
      else if (isFinite(cap) && spent + a > cap) why = `that would make today ${((spent + a) / 1e9).toFixed(2)} SOL, over the ${(cap / 1e9)} SOL daily cap`;
      const el = document.createElement('div'); el.className = 'q';
      el.innerHTML = `<span class="who">${esc(who === 'unknown wallet' ? '??' : who.slice(0, 2))}</span><div class="d"><b>pay ${esc(who)} ${sol} SOL</b><small>${esc(what)}</small></div><span class="st"><span class="scanning"><i></i><i></i><i></i></span></span>`;
      q.append(el); requestAnimationFrame(() => el.classList.add('show'));
      await wait(560); if (me !== run) return;
      el.classList.add(why ? 'no' : 'ok'); $('.st', el).innerHTML = ledSVG(why ? 'no' : 'ok', { pitch: 2.2 });
      if (why) { const w = document.createElement('div'); w.className = 'why'; w.textContent = 'refused before any proof: ' + why; el.append(w); } else { spent += a; upd(); }
      await wait(380);
    }
  }
  io($('#queue'), go);
  $('#rRun').addEventListener('click', go);
  allowB.addEventListener('click', () => { allowB.setAttribute('aria-pressed', allowB.getAttribute('aria-pressed') === 'true' ? 'false' : 'true'); go(); });
  let tmr; $$('#rMax,#rDay').forEach(i => i.addEventListener('input', () => { clearTimeout(tmr); tmr = setTimeout(go, 450); }));
}

// ---------------------------------------------------------------- 05: the kit, typed out
{
  const S = s => `<span class="s">${esc(s)}</span>`, K = s => `<span class="k">${esc(s)}</span>`, Cm = s => `<span class="c">${esc(s)}</span>`, N = s => `<span class="n">${esc(s)}</span>`;
  const CODE = {
    mcp: { fn: 'mcp.json', raw: `{\n  "mcpServers": {\n    "nfa": {\n      "command": "node",\n      "args": ["/path/to/nfa-kit/mcp.mjs"],\n      "env": {\n        "NFA_AGENT_KEY": "the agent's key",\n        "HELIUS_API_KEY": "your helius key",\n        "NFA_MAX_PER_PAY": "0.05",\n        "NFA_DAILY_CAP": "0.5"\n      }\n    }\n  }\n}` },
    node: { fn: 'agent.mjs', raw: `import { createAgent } from './nfa.mjs';\n\nconst agent = await createAgent({\n  seed: process.env.NFA_AGENT_KEY,\n  heliusApiKey: process.env.HELIUS_API_KEY,\n  rules: { maxPerPaySol: '0.05', dailySol: '0.5' },\n});\n\nawait agent.register();                  // public, once\nawait agent.shield({ sol: '0.2' });      // in, then sealed\nawait agent.pay({ to: DATA_AGENT, sol: '0.01' });\nconsole.log(await agent.sync());         // only its keys read it` },
    tools: { fn: 'your agent', raw: `you   › what's your balance?\nagent › nfa_balance\n        synced with the ring. i can read it for you.\n        anyone else reading the chain gets: nfa\n\nyou   › pay data-agent 0.01 for the feed\nagent › nfa_pay { to: "data-agent", sol: "0.01" }\n        sent. the chain sees two wallets. amount: nfa\n\nyou   › now send 0.3 to this new wallet\nagent › nfa_pay refused: over the 0.05 SOL cap.\n        nothing was signed.` },
  };
  const hl = raw => esc(raw).replace(/(\/\/[^\n]*)/g, '<span class="c">$1</span>').replace(/(&quot;[^&\n]*?&quot;|'[^'\n]*')/g, '<span class="s">$1</span>').replace(/\b(import|from|const|await)\b/g, '<span class="k">$1</span>').replace(/\b(\d+\.\d+)\b/g, '<span class="n">$1</span>').replace(/^(you|agent)(\s+›)/gm, '<span class="k">$1</span>$2');
  const pre = $('#tCode'); let cur = 'mcp', typing = 0;
  async function show(k, animate) {
    cur = k; const me = ++typing; const { fn, raw } = CODE[k]; $('#tFn').textContent = fn;
    if (!animate || RM) { pre.innerHTML = hl(raw); return; }
    for (let i = 0; i <= raw.length; i += 3) { if (me !== typing) return; pre.innerHTML = hl(raw.slice(0, i)) + '<span class="cur"></span>'; await new Promise(r => setTimeout(r, 9)); }
    pre.innerHTML = hl(raw) + '<span class="cur"></span>';
  }
  pre.innerHTML = '';
  io(pre, () => show('mcp', true));
  $('#tTabs').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; $$('#tTabs button').forEach(x => x.classList.toggle('on', x === b)); show(b.dataset.t, true); });
  $('#tCopy').addEventListener('click', () => copy(CODE[cur].raw, 'copied'));
}

// ---------------------------------------------------------------- 06: ask about any agent (reads solana now)
{
  const out = $('#aOut'), m = (t, k = '') => { const e = $('#aMsg'); e.className = 'askmsg ' + k; e.innerHTML = t; };
  async function run(addr) {
    if (!B58.test(addr)) return m("that isn't a solana address", 'err');
    m('<span class="scanning"><i></i><i></i><i></i></span>'); $('#aGo').classList.add('busy'); out.innerHTML = '';
    try {
      const [r, g] = await Promise.all([api('scan?addr=' + addr, 25000), api('registered?addr=' + addr, 15000).catch(() => null)]);
      m('');
      const reg = g ? g.registered : null;
      const priv = reg ? NFA(2) : reg === false ? '<span>no private wallet yet</span>' : '—';
      out.innerHTML = `<div class="res">
        <div class="card rv"><h3>what anyone can read</h3><p class="addr">${esc(r.address)}</p>
          <div class="kv"><span>SOL</span><b>${num(r.sol, 4)}${r.solUsd != null ? ' · ' + usd(r.solUsd) : ''}</b></div>
          <div class="kv"><span>everything priced</span><b>${usd(r.usd)}</b></div>
          <div class="kv"><span>coins held</span><b>${num(r.tokens, 0)}</b></div>
          <div class="kv"><span>transactions read</span><b>${num(r.txs, 0)}${r.txCapped ? '+' : ''}</b></div>
          <div class="kv"><span>first seen</span><b>${r.firstSeen ? new Date(r.firstSeen * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'}${r.txCapped ? ' or earlier' : ''}</b></div>
          <div class="kv"><span>last active</span><b>${ago(r.lastSeen)}</b></div>
          <div class="kv"><span>a private address on the ring</span><b>${reg === true ? 'yes, registered' : reg === false ? 'no' : '—'}</b></div>
          ${r.top && r.top.length ? r.top.slice(0, 4).map(t => `<div class="kv"><span>${esc(t.sym)}</span><b>${num(t.amount, 2)} · ${usd(t.usd)}</b></div>`).join('') : ''}
        </div>
        <div class="card dk rv d1"><h3>not for anyone</h3><p class="addr">inside the ring, this is the only answer it gives.</p>
          <div class="kv"><span>its private balance</span><b>${priv}</b></div>
          <div class="kv"><span>what it paid privately</span><b>${reg ? NFA(2) : '—'}</b></div>
          <div class="kv"><span>which coins it moves inside</span><b>${reg ? NFA(2) : '—'}</b></div>
          <div class="kv"><span>who can read it</span><b>its keys, or a viewing key it shares</b></div>
          <div style="margin-top:18px;display:flex;gap:10px;flex-wrap:wrap"><a class="btn btn-w btn-s" href="/console">give an agent one</a></div>
        </div></div>`;
      requestAnimationFrame(() => $$('.rv', out).forEach(e => e.classList.add('in')));
    } catch (e) { m("the chain isn't answering right now: " + esc(e.message), 'err'); } finally { $('#aGo').classList.remove('busy'); }
  }
  $('#aGo').addEventListener('click', () => run($('#aIn').value.trim()));
  $('#aIn').addEventListener('keydown', e => { if (e.key === 'Enter') run($('#aIn').value.trim()); });
  const pre = new URLSearchParams(location.search).get('addr'); if (pre) { $('#aIn').value = pre; run(pre); }
}

// ---------------------------------------------------------------- 07: the ring, live
{
  const SEEN = new Set();
  async function live() {
    const set = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
    try {
      const r = await api('ring');
      countTo($('#lH'), r.hour); countTo($('#lD'), r.day); set('lDs', r.capped ? 'at least: the read was capped' : 'ring transactions');
      const max = Math.max(1, ...r.perHour.filter(v => v != null));
      $('#ch').innerHTML = r.perHour.map((v, i) => v == null ? `<i class="na" data-n="not read" style="height:30%"></i>` : `<i data-n="${v} tx" style="transition-delay:${i * 28}ms"></i>`).join('');
      requestAnimationFrame(() => $$('#ch i').forEach((b, i) => { const v = r.perHour[i]; if (v != null) b.style.height = Math.max(2, v / max * 100).toFixed(1) + '%'; }));
      $('#sigs').innerHTML = r.last.length ? r.last.map(x => `<a class="${SEEN.size && !SEEN.has(x.sig) ? 'new' : ''}" href="${solscan(x.sig)}" target="_blank" rel="noopener" title="${esc(x.sig)}"><span>${esc(short(x.sig, 12))}</span><span class="sl fa">${x.slot ? 'slot ' + num(x.slot, 0) : ''}</span><span class="fa">${ago(x.t)}</span><span>↗</span></a>`).join('') : '<a><span class="fa">no ring transactions in the window read</span></a>';
      r.last.forEach(x => SEEN.add(x.sig));
      set('prog', short(r.program, 6)); $('#progL').href = solscan(r.program, 'account');
    } catch (e) { set('lH', '—'); set('lD', '—'); $('#sigs').innerHTML = `<a><span class="fa">the chain isn't answering right now. it retries on its own.</span></a>`; }
    try { const n = await api('net'); set('lS', num(n.slot, 0)); set('lT', n.tps ? num(n.tps, 0) + ' transactions / s' : 'live'); set('lP', n.sol ? '$' + num(n.sol, 2) : '—'); } catch (e) { set('lS', '—'); set('lT', 'not answering'); set('lP', '—'); }
  }
  io($('#ring'), () => { live(); setInterval(() => !document.hidden && live(), 30000); }, { rootMargin: '0px 0px 30% 0px' });
}

// ---------------------------------------------------------------- the card maker: a 1200x675 card drawn here, saved or posted
{
  const cv = $('#cmCv'), g = cv && cv.getContext('2d'), nameIn = $('#cmName');
  const img = new Image(); img.src = '/assets/img/agent.webp';
  async function draw() {
    if (!g) return;
    try { await Promise.all([document.fonts.load('600 64px Disp'), document.fonts.load('500 20px JB')]); } catch (e) { }
    const W = 1200, H = 675, gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#04061c'); gr.addColorStop(.6, '#0a1150'); gr.addColorStop(1, '#16208a');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    const rg = g.createRadialGradient(880, 300, 20, 880, 300, 420); rg.addColorStop(0, 'rgba(90,110,255,.45)'); rg.addColorStop(1, 'rgba(90,110,255,0)'); g.fillStyle = rg; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(200,210,255,.5)'; for (let i = 0; i < 70; i++) { const x = (i * 977) % W, y = (i * 613) % H, r = (i % 3) * .6 + .6; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    // the ring
    g.fillStyle = '#fff'; for (let i = 0; i < 140; i++) { const a = i / 140 * Math.PI * 2; g.beginPath(); g.arc(880 + Math.cos(a) * 250, 300 + Math.sin(a) * 250, 2.6, 0, 7); g.fill(); }
    if (img.complete && img.naturalWidth) g.drawImage(img, 560, 60, 640, 640);
    // its face says nfa
    const fx = 560 + 640 * .3544, fy = 60 + 640 * .2411, fw = 640 * .2911, fh = 640 * .1978, fc = document.createElement('canvas'); fc.width = 420; fc.height = 286;
    ledCanvas(fc.getContext('2d'), 'nfa', { cols: 21, rows: 11, off: '#151824', bg: '#030407' }); g.drawImage(fc, fx, fy, fw, fh);
    // left: the name and three answers
    const nm = (nameIn.value || 'my agent').slice(0, 18);
    g.fillStyle = 'rgba(255,255,255,.6)'; g.font = '500 20px JB'; g.fillText('agent', 72, 150);
    g.fillStyle = '#fff'; g.font = `600 ${nm.length > 12 ? 52 : 64}px Disp`; g.fillText(nm, 70, 220);
    const rows = [['balance', 210], ['paid today', 300], ['holding', 390]];
    for (const [k, y] of rows) {
      g.fillStyle = 'rgba(255,255,255,.62)'; g.font = '500 22px JB'; g.fillText(k, 72, y + 60);
      const c = cells('nfa'), p = 6.2, x0 = 300, y0 = y + 38; g.fillStyle = '#fff'; c.cells.forEach(q => { g.beginPath(); g.arc(x0 + (q.x + .5) * p, y0 + (q.y + .5) * p, p * .42, 0, 7); g.fill(); });
      g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(72, y + 88, 380, 1);
    }
    g.fillStyle = 'rgba(255,255,255,.75)'; g.font = '500 20px JB'; g.fillText('nfa · the privacy layer for agents', 72, 600);
    const url = location.origin; $('#cmX').href = 'https://x.com/intent/post?text=' + encodeURIComponent(`${nm}'s balance? nfa.\n\nthe privacy layer for agents: ${url}`);
  }
  if (cv) { img.onload = draw; draw(); let t; nameIn.addEventListener('input', () => { clearTimeout(t); t = setTimeout(draw, 120); });
    $('#cmDl').addEventListener('click', () => cv.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = ((nameIn.value || 'agent').replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'agent') + '-nfa.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('saved your agent\'s card'); }, 'image/png')); }
}

// ---------------------------------------------------------------- the coin, only when it exists
api('config').then(c => { if (c.ca) { const o = $('#once'); o.innerHTML = `the one address:<div class="ca" data-c="${esc(c.ca)}">${esc(c.ca)} <span>copy</span></div>`; } }).catch(() => { });
