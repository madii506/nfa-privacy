// the nfa home page: the live hero, the receipts, a day in the agent's life, the rules simulator, the kit, the lookup, the live ring
import { $, $$, RM, esc, short, num, usd, ago, solscan, B58, api, toast, copy, boot, countTo, ledSVG, clamp, scrollToEl } from './core.js';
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
  // the copy lifts away as you scroll past
  let tick = false; const onS = () => { if (tick) return; tick = true; requestAnimationFrame(() => { tick = false; h.style.setProperty('--hs', clamp(scrollY / (h.offsetHeight || innerHeight)).toFixed(3)); }); };
  addEventListener('scroll', onS, { passive: true }); onS();
}

// one read of the ring, shared by the hero chip and section 09
const ringRead = fresh => (!fresh && ringRead.p) || (ringRead.p = api('ring').catch(e => { ringRead.p = null; throw e; }));
ringRead().then(r => { const c = $('#hLive'); if (c && r.hour != null) { c.innerHTML = `<i></i>${num(r.hour, 0)} ring transactions in the last hour`; c.classList.remove('hide'); } }).catch(() => { });

// ---------------------------------------------------------------- the section rail
{
  const rail = $('#srail');
  if (rail) {
    const links = $$('a', rail), byId = new Map(links.map(a => [a.getAttribute('href').slice(1), a]));
    const o = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) links.forEach(a => a.classList.toggle('on', a === byId.get(e.target.id))); }), { rootMargin: '-46% 0px -50% 0px' });
    byId.forEach((a, id) => { const s = document.getElementById(id); if (s) o.observe(s); });
    const end = $('#end'); const onS = () => rail.classList.toggle('on', scrollY > innerHeight * 0.75 && (!end || end.getBoundingClientRect().top > innerHeight * 0.5));
    addEventListener('scroll', onS, { passive: true }); onS();
  }
}

// ---------------------------------------------------------------- the nav follows the section you're reading
{
  const nav = $('.nav'), MAP = { day: '/#day', what: '/#day', talk: '/#talk', rules: '/#rules', kit: '/#kit', hood: '/#kit', ask: '/#ask', ring: '/#ring', faq: '/#faq' };
  if (nav && nav._set) {
    const o = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { const h = MAP[e.target.id]; const a = h && $(`a[href="${h}"]`, nav); nav._set(a && a.offsetParent ? a : null); } }), { rootMargin: '-45% 0px -54% 0px' });
    $$('main > section').forEach(s => o.observe(s));
  }
}

// ---------------------------------------------------------------- the big line: drifts on its own, leans into your scroll
{
  const tr = $('#bigmq');
  if (tr && !RM) {
    let x = 0, v = 0, vis = false, last = 0, period = 0;
    const measure = () => { period = tr.scrollWidth / 4; };
    const step = now => {
      if (!vis) return; const dt = Math.min(48, now - (last || now)); last = now;
      const lv = window.__lenis ? window.__lenis.velocity || 0 : 0; v += (lv - v) * 0.08;
      x -= (0.045 + v * 0.028) * dt; if (period) { if (x <= -period) x += period; if (x > 0) x -= period; }
      tr.style.transform = `translate3d(${x.toFixed(1)}px,0,0) skewX(${clamp(-v * 0.35, -9, 9).toFixed(2)}deg)`;
      requestAnimationFrame(step);
    };
    new IntersectionObserver(es => { vis = es[0].isIntersecting; if (vis) { measure(); last = 0; requestAnimationFrame(step); } }).observe(tr);
    addEventListener('resize', measure);
  }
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

// ---------------------------------------------------------------- 04: ask it anything (a scripted character; the privacy is the real part)
{
  const log = $('#tkLog'), form = $('#tkForm'), inp = $('#tkIn'), cv = $('#talkAgent canvas.face');
  const RULES = [
    [/\b(gm|good morning|gmgm)\b/i, 'gm', 'gm. balance still [nfa].'],
    [/\b(gn|good night)\b/i, 'zzz', 'gn. the ring never sleeps.'],
    [/^\s*(hi|hey|hello|yo|sup|hola|heya)\b/i, 'hi', 'hi. ask me anything. except that.'],
    [/\b(how are you|how's it going|how r u|wyd|you good)\b/i, 'ok', 'sealed and doing well. you?'],
    [/\b(who|anyone|everyone|people|they)\b.*\b(see|read|know|watch|track)/i, 'shh', 'they see my wallet and the wallets i pay. the coin and the amount: [nfa].'],
    [/(balance|holding|\bhold\b|worth|rich|\bbag\b|stack|portfolio|net ?worth|funds|treasury|runway|how much (do|have)|money|\bsol\b|usdc)/i, 'nfa', null],
    [/(pay|paid|spend|spent|cost|price|charge|fee|bought|buy)/i, 'nfa', 'how much? [nfa]. the chain saw two wallets and a proof.'],
    [/(private|privacy|hidden|anonymous|\banon\b|secret)/i, 'yes', "the coin and the amount, yes. who i pay, not yet: anonymous rings aren't live."],
    [/(moon|pump|\bwen\b|lambo|100x|\bape\b|nfa\?|financial advice)/i, '?', '[nfa]. not financial advice either.'],
    [/\b(ca|contract|ticker|token|coin)\b/i, '!', "if there's ever a coin, its address shows up on this site and in the pinned post at the same moment. anyone posting one before that isn't us."],
    [/(helius|who (made|built)|\bteam\b|\bdev\b)/i, '?', "built on helius privacy rings. helius doesn't run me."],
    [/\b(key|seed|password|phrase)\b/i, 'no', 'never leaves my process. nice try.'],
    [/\b(ai|real|alive|sentient|human|bot|robot|model)\b/i, '...', "i'm a scripted face. the agent you plug nfa into is the real one."],
    [/\b(name|who are you|what are you|nfa)\b/i, 'nfa', "nfa. not for anyone. it's also what my numbers say."],
    [/\b(thanks|thank you|ty|thx)\b/i, 'ok', 'anytime.'],
    [/\b(wagmi|lfg)\b/i, 'yes', "we're all gonna make it. by how much? [nfa]."],
    [/\b(love|marry|cute|hot)\b/i, 'shh', 'flattering. still [nfa].'],
    [/\bhow\b/i, 'key', 'my key makes a private address. rules first, then a proof, then one transaction. the amount never lands on chain.'],
  ];
  const DEF = [['?', "i could answer that. i'd rather you asked what i hold."], ['...', 'not my department. my department is [nfa].'], ['?', 'good question. ask my owner, they have the viewing key.']];
  const BAL = ['my balance? [nfa].', 'still [nfa].', "that's three times. the answer is a name: [nfa].", "it hasn't changed. well, it might have. [nfa].", 'ask it another way. same answer.'];
  let asked = 0, busy = false, hello = false, d = 0;
  const fmt = t => esc(t).replace(/\[nfa\]/g, ledSVG('nfa', { pitch: 1.6 }));
  const add = (who, html) => { const m = document.createElement('div'); m.className = 'tk-m ' + who; m.innerHTML = (who === 'it' ? '<small>agent</small>' : '') + html; log.append(m); requestAnimationFrame(() => requestAnimationFrame(() => m.classList.add('show'))); while (log.children.length > 12) log.firstElementChild.remove(); return m; };
  const answer = q => { for (const [re, f, a] of RULES) if (re.test(q)) return a ? [f, a] : [f, BAL[Math.min(asked++, BAL.length - 1)]]; return DEF[d++ % DEF.length]; };
  async function ask(q) {
    q = String(q || '').trim().slice(0, 80); if (!q || busy) return; busy = true;
    add('me', esc(q)); inp.value = '';
    const f = cv && cv._face; f && f.think();
    const m = add('it', '<span class="scanning"><i></i><i></i><i></i></span>');
    await wait(650 + Math.random() * 450);
    const [face, text] = answer(q); f && f.say(face);
    // type the answer out; every [nfa] lands as the dot-matrix word
    m.innerHTML = '<small>agent</small><span></span>'; const tt = m.lastChild, parts = text.split('[nfa]');
    for (let i = 0; i < parts.length; i++) {
      const node = document.createTextNode(''); tt.append(node);
      if (RM) node.textContent = parts[i]; else for (let j = 0; j <= parts[i].length; j += 2) { node.textContent = parts[i].slice(0, j); await new Promise(r => setTimeout(r, 13)); }
      node.textContent = parts[i]; if (i < parts.length - 1) tt.insertAdjacentHTML('beforeend', ledSVG('nfa', { pitch: 1.6 }));
    }
    busy = false;
  }
  form.addEventListener('submit', e => { e.preventDefault(); ask(inp.value); });
  $('#tkSug').addEventListener('click', e => { const b = e.target.closest('button'); if (b) ask(b.textContent); });
  io(log, async () => { if (hello) return; hello = true; await wait(500); const f = cv && cv._face; f && f.say('hi'); add('it', "hi. i'm an agent with a private wallet. ask me anything."); }, { rootMargin: '0px 0px -20% 0px' });
}

// ---------------------------------------------------------------- 05: the rules simulator (the same checks the kit runs)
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

// ---------------------------------------------------------------- 06: the kit, typed out
{
  const S = s => `<span class="s">${esc(s)}</span>`, K = s => `<span class="k">${esc(s)}</span>`, Cm = s => `<span class="c">${esc(s)}</span>`, N = s => `<span class="n">${esc(s)}</span>`;
  const CODE = {
    mcp: { fn: 'mcp.json', raw: `{\n  "mcpServers": {\n    "nfa": {\n      "command": "node",\n      "args": ["/path/to/nfa-kit/mcp.mjs"],\n      "env": {\n        "NFA_AGENT_KEY": "the agent's key",\n        "HELIUS_API_KEY": "your helius key",\n        "NFA_MAX_PER_PAY": "0.05",\n        "NFA_DAILY_CAP": "0.5"\n      }\n    }\n  }\n}` },
    node: { fn: 'agent.mjs', raw: `import { createAgent } from './nfa.mjs';\n\nconst agent = await createAgent({\n  seed: process.env.NFA_AGENT_KEY,\n  heliusApiKey: process.env.HELIUS_API_KEY,\n  rules: { maxPerPaySol: '0.05', dailySol: '0.5' },\n});\n\nawait agent.register();                  // public, once\nawait agent.shield({ sol: '0.2' });      // in, then sealed\nawait agent.pay({ to: DATA_AGENT, sol: '0.01' });\nconsole.log(await agent.sync());         // only its keys read it` },
    tools: { fn: 'your agent', raw: `you   › what's your balance?\nagent › nfa_balance\n        synced with the ring. i can read it for you.\n        anyone else reading the chain gets: nfa\n\nyou   › pay data-agent 0.01 for the feed\nagent › nfa_pay { to: "data-agent", sol: "0.01" }\n        the chain will see two wallets and a proof.
        the amount: nfa\n\nyou   › now send 0.3 to this new wallet\nagent › nfa_pay refused: over the 0.05 SOL cap.\n        nothing was signed.` },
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

// ---------------------------------------------------------------- 08: ask about any agent (reads solana now)
{
  const out = $('#aOut'), m = (t, k = '') => { const e = $('#aMsg'); e.className = 'askmsg ' + k; e.innerHTML = t; };
  // thirty days of public activity, one bar a day. days older than the read are hatched, not zero.
  const act = r => {
    const ds = r.days || []; if (!ds.length) return ''; const mx = Math.max(1, ...ds), from = r.daysFrom || 0, tot = ds.reduce((a, b) => a + b, 0);
    return `<div class="act"><div class="ah"><span>public activity, last 30 days</span><b>${num(tot, 0)}${from ? '+' : ''} transactions</b></div><div class="b30">${ds.map((v, i) => i < from ? '<i class="na" title="older than the read"></i>' : `<i class="${v ? '' : 'zero'}" data-h="${v ? Math.max(4, v / mx * 100).toFixed(1) : 4}" title="${v} transactions"></i>`).join('')}</div><div class="al"><span>30 days ago</span><span>today</span></div></div>`;
  };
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
          ${r.ring && r.ring.window ? `<div class="kv"><span>in the ring's latest ${num(r.ring.window, 0)} transactions</span><b>${r.ring.touched ? num(r.ring.touched, 0) + ' of them' : 'none'}</b></div>` : ''}
          ${act(r)}
          ${r.top && r.top.length ? r.top.slice(0, 4).map(t => `<div class="kv"><span>${esc(t.sym)}</span><b>${num(t.amount, 2)} · ${usd(t.usd)}</b></div>`).join('') : ''}
        </div>
        <div class="card dk rv d1"><h3>not for anyone</h3><p class="addr">inside the ring, this is the only answer it gives.</p>
          <div class="kv"><span>its private balance</span><b>${priv}</b></div>
          <div class="kv"><span>what it paid privately</span><b>${reg ? NFA(2) : '—'}</b></div>
          <div class="kv"><span>which coins it moves inside</span><b>${reg ? NFA(2) : '—'}</b></div>
          <div class="kv"><span>who can read it</span><b>its keys, or a viewing key it shares</b></div>
          <div style="margin-top:18px;display:flex;gap:10px;flex-wrap:wrap"><a class="btn btn-w btn-s" href="/console">give an agent one</a></div>
        </div></div>`;
      requestAnimationFrame(() => { $$('.rv', out).forEach(e => e.classList.add('in')); setTimeout(() => $$('.b30 i[data-h]', out).forEach(b => { b.style.height = b.dataset.h + '%'; }), 250); });
    } catch (e) { m("the chain isn't answering right now: " + esc(e.message), 'err'); } finally { $('#aGo').classList.remove('busy'); }
  }
  $('#aGo').addEventListener('click', () => run($('#aIn').value.trim()));
  $('#aIn').addEventListener('keydown', e => { if (e.key === 'Enter') run($('#aIn').value.trim()); });
  const pre = new URLSearchParams(location.search).get('addr'); if (pre) { $('#aIn').value = pre; run(pre); }
}

// ---------------------------------------------------------------- 09: the ring, live
{
  const SEEN = new Set(), set = (id, v, html) => { const el = document.getElementById(id); if (el) el[html ? 'innerHTML' : 'textContent'] = v; };
  let RINGP = null;
  // the clock: every ring transaction in the last hour, placed by how long ago it landed. now is at the top.
  const clk = { times: [], t0: 0, vis: false, last: 0 }, cv = $('#clk'), g = cv && cv.getContext('2d'), TAU = Math.PI * 2;
  function drawClock(now) {
    if (!g) return; const S = cv.width, C = S / 2, R = S * 0.355;
    g.clearRect(0, 0, S, S);
    for (let m = 0; m < 60; m++) { const a = m / 60 * TAU - TAU / 4, L = m % 5 === 0, r1 = R + 22, r2 = R + (L ? 40 : 31); g.strokeStyle = L ? 'rgba(255,255,255,.45)' : 'rgba(255,255,255,.14)'; g.lineWidth = L ? 3.2 : 2; g.beginPath(); g.moveTo(C + Math.cos(a) * r1, C + Math.sin(a) * r1); g.lineTo(C + Math.cos(a) * r2, C + Math.sin(a) * r2); g.stroke(); }
    g.fillStyle = 'rgba(255,255,255,.42)'; g.font = '500 19px JB, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    [['15m', 1], ['30m', 2], ['45m', 3]].forEach(([t, q]) => { const a = q / 4 * TAU - TAU / 4; g.fillText(t, C + Math.cos(a) * (R + 66), C + Math.sin(a) * (R + 66)); });
    g.fillStyle = 'rgba(160,175,255,.2)'; for (let i = 0; i < 96; i++) { const a = i / 96 * TAU; g.beginPath(); g.arc(C + Math.cos(a) * R * 0.44, C + Math.sin(a) * R * 0.44, 1.7, 0, TAU); g.fill(); }
    const nowS = Date.now() / 1000, p = RM ? 1 : clamp((now - clk.t0) / 1500), per = new Map();
    for (const bt of clk.times) {
      const age = nowS - bt; if (age < 0 || age >= 3600 || age / 3600 > p) continue;
      const m = Math.floor(age / 60), k = per.get(m) || 0; per.set(m, k + 1); if (k > 9) continue;
      const a = age / 3600 * TAU - TAU / 4, r = R - k * 11.5, x = C + Math.cos(a) * r, y = C + Math.sin(a) * r, fresh = age < 120;
      if (fresh) { g.fillStyle = 'rgba(138,255,193,.16)'; g.beginPath(); g.arc(x, y, 13 + Math.sin(now / 280) * 3, 0, TAU); g.fill(); }
      g.fillStyle = fresh ? '#8affc1' : `rgba(255,255,255,${(1 - age / 3600 * 0.62).toFixed(3)})`; g.beginPath(); g.arc(x, y, fresh ? 5.4 : 4.4, 0, TAU); g.fill();
    }
    g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 3; g.beginPath(); g.moveTo(C, C - R * 0.56); g.lineTo(C, C - R - 42); g.stroke();
    g.fillStyle = '#ff3b2f'; g.beginPath(); g.arc(C, C - R - 50, 6.5 + (Math.sin(now / 260) + 1) * 1.6, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,.8)'; g.fillText('now', C + 44, C - R - 50);
  }
  const loop = now => { if (!clk.vis) return; if (now - clk.last > 33) { clk.last = now; drawClock(now); } requestAnimationFrame(loop); };
  if (cv) new IntersectionObserver(es => { clk.vis = es[0].isIntersecting; if (clk.vis && !RM) requestAnimationFrame(loop); else drawClock(performance.now()); }).observe(cv);

  async function live(fresh) {
    try {
      const r = await ringRead(fresh); RINGP = r.program;
      countTo($('#lH'), r.hour); countTo($('#lD'), r.day); set('lDs', r.capped ? 'at least: the read was capped' : 'ring transactions');
      countTo($('#clkN'), r.hour);
      if (Array.isArray(r.times)) { if (!clk.times.length) clk.t0 = performance.now(); clk.times = r.times; if (RM) drawClock(0); }
      const max = Math.max(1, ...r.perHour.filter(v => v != null));
      $('#ch').innerHTML = r.perHour.map((v, i) => v == null ? `<i class="na" data-n="not read" style="height:30%"></i>` : `<i data-n="${v} tx · ${i === 23 ? 'the last hour' : (23 - i) + '–' + (24 - i) + 'h ago'}" style="transition-delay:${i * 28}ms"></i>`).join('');
      requestAnimationFrame(() => $$('#ch i').forEach((b, i) => { const v = r.perHour[i]; if (v != null) b.style.height = Math.max(2, v / max * 100).toFixed(1) + '%'; }));
      const vals = r.perHour.filter(v => v != null);
      if (vals.length) {
        const mx = Math.max(...vals), at = r.perHour.lastIndexOf(mx), avg = vals.reduce((a, b) => a + b, 0) / vals.length, pct = avg ? (r.hour / avg - 1) * 100 : null;
        set('dsB', `${num(mx, 0)}<em>${at === 23 ? 'the last hour' : (23 - at) + '–' + (24 - at) + 'h ago'}</em>`, 1);
        set('dsA', `${num(avg, 0)}<em>tx an hour</em>`, 1);
        set('dsR', pct == null ? '—' : Math.abs(pct) < 3 ? 'about average' : `${pct > 0 ? '+' : '−'}${num(Math.abs(pct), 0)}%<em>${pct > 0 ? 'busier' : 'quieter'}</em>`, 1);
      }
      $('#sigs').innerHTML = r.last.length ? r.last.map(x => `<div class="r"><button type="button" class="sg${SEEN.size && !SEEN.has(x.sig) ? ' new' : ''}" data-sig="${esc(x.sig)}" title="${esc(x.sig)}"><span>${esc(short(x.sig, 12))}</span><span class="sl fa">${x.slot ? 'slot ' + num(x.slot, 0) : ''}</span><span class="fa">${ago(x.t)}</span><span class="go">›</span></button><a class="ss" href="${solscan(x.sig)}" target="_blank" rel="noopener" aria-label="open on solscan">↗</a></div>`).join('') : '<div class="r"><a><span class="fa">no ring transactions in the window read</span></a></div>';
      r.last.forEach(x => SEEN.add(x.sig));
      set('prog', short(r.program, 6)); $('#progL').href = solscan(r.program, 'account');
    } catch (e) { set('lH', '—'); set('lD', '—'); set('clkN', '—'); $('#sigs').innerHTML = `<div class="r"><a><span class="fa">the chain isn't answering right now. it retries on its own.</span></a></div>`; }
    try { const n = await api('net'); set('lS', num(n.slot, 0)); set('lT', n.tps ? num(n.tps, 0) + ' transactions / s' : 'live'); set('lP', n.sol ? '$' + num(n.sol, 2) : '—'); } catch (e) { set('lS', '—'); set('lT', 'not answering'); set('lP', '—'); }
  }
  io($('#ring'), () => { live(); setInterval(() => !document.hidden && live(true), 30000); }, { rootMargin: '0px 0px 30% 0px' });

  // the inspector: what one ring transaction shows anyone
  const PROG = { '11111111111111111111111111111111': 'system', 'ComputeBudget111111111111111111111111111111': 'compute budget', 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA': 'token', 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PE6TbtDAy3ByQSm': 'token-2022', 'ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL': 'token accounts', 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr': 'memo', 'AddressLookupTab1e1111111111111111111111111': 'lookup tables', 'Ed25519SigVerify111111111111111111111111111': 'ed25519 check' };
  const box = $('#insp'), SOL = l => (l / 1e9).toLocaleString('en-US', { maximumFractionDigits: 9 }), acct = a => `<a href="${solscan(a, 'account')}" target="_blank" rel="noopener">${esc(short(a, 6))}</a>`;
  const close = () => { box.classList.add('hide'); box.innerHTML = ''; $$('#sigs .sg').forEach(b => b.classList.remove('on')); };
  function render(t) {
    const feeOnly = !t.tokens.length && t.sol.every(x => x.account === t.signers[0] && -x.lamports === t.fee);
    const when = t.blockTime ? `${ago(t.blockTime)} · ${new Date(t.blockTime * 1000).toISOString().slice(0, 19).replace('T', ' ')} UTC · ` : '';
    return `<div class="ih"><div><small>what this transaction shows anyone</small><h3>${esc(short(t.sig, 12))}</h3><p>${when}slot ${num(t.slot, 0)}</p></div><div class="ib"><span class="st ${t.ok ? 'ok' : 'bad'}">${t.ok ? 'confirmed' : 'failed'}</span><button class="ix" type="button" aria-label="close">×</button></div></div>
      <div class="ig"><div><small>network fee</small><b>${SOL(t.fee)} SOL</b></div><div><small>compute used</small><b>${t.cu != null ? num(t.cu, 0) : '—'}</b></div><div><small>accounts</small><b>${num(t.accounts, 0)}</b></div><div><small>version</small><b>${esc(String(t.version))}</b></div></div>
      <div class="cols"><div><h4>who signed</h4>${t.signers.map((s, i) => `<div class="li"><span>${acct(s)}</span><span class="fa">${i === 0 ? 'paid the fee' : 'signed'}</span></div>`).join('')}
        <h4>programs it called</h4>${t.programs.map(p => `<div class="li"><span>${acct(p)}</span><span class="fa">${p === RINGP ? '<b class="rg">privacy rings</b>' : esc(PROG[p] || 'a program')}</span></div>`).join('')}</div>
        <div><h4>public balance changes</h4>${t.sol.length ? t.sol.map(x => `<div class="li"><span>${acct(x.account)}</span><span class="${x.lamports > 0 ? 'p' : 'm'}">${x.lamports > 0 ? '+' : '−'}${SOL(Math.abs(x.lamports))} SOL</span></div>`).join('') : '<div class="li"><span class="fa">no SOL moved in public</span></div>'}
        ${t.tokens.map(x => `<div class="li"><span>${x.owner ? acct(x.owner) : '—'}</span><span class="${x.amount > 0 ? 'p' : 'm'}">${x.amount > 0 ? '+' : '−'}${num(Math.abs(x.amount), 6)} · ${acct(x.mint)}</span></div>`).join('')}
        <p class="inote">${feeOnly ? 'the only SOL that moved in public was the network fee.' : 'these are public account balances, readable by anyone. private balances inside the ring never show up here.'}</p></div></div>
      <div class="sealed"><div><b>inside the ring</b><span>whatever moved between private balances, and every balance after</span></div>${NFA(2.2)}</div>
      <div class="ia"><a class="btn btn-o btn-s" href="${solscan(t.sig)}" target="_blank" rel="noopener">open on solscan ↗</a></div>`;
  }
  let reqN = 0;
  async function inspect(sig, btn) {
    const me = ++reqN; $$('#sigs .sg').forEach(b => b.classList.toggle('on', b === btn));
    box.classList.remove('hide'); box.innerHTML = `<div class="ih"><div><small>reading the transaction from solana</small><h3>${esc(short(sig, 12))}</h3></div><span class="scanning"><i></i><i></i><i></i></span></div>`;
    scrollToEl(box, -110);
    try { const t = await api('tx?sig=' + encodeURIComponent(sig), 20000); if (me === reqN) box.innerHTML = render(t); }
    catch (e) { if (me === reqN) box.innerHTML = `<div class="ih"><div><small>this one didn't read</small><h3>${esc(short(sig, 12))}</h3><p>${esc(e.message)}</p></div><div class="ib"><button class="ix" type="button" aria-label="close">×</button></div></div><p class="inote">the RPC reads some transaction versions and not others yet. solscan shows it either way.</p><div class="ia"><a class="btn btn-w btn-s" href="${solscan(sig)}" target="_blank" rel="noopener">open on solscan ↗</a></div>`; }
  }
  $('#sigs').addEventListener('click', e => { const b = e.target.closest('button.sg'); if (b) inspect(b.dataset.sig, b); });
  box.addEventListener('click', e => { if (e.target.closest('.ix')) close(); });
}

// ---------------------------------------------------------------- the agents lean toward your pointer
if (!RM && matchMedia('(hover: hover)').matches) for (const box of $$('#talkAgent,#dayAgent')) {
  const sec = box.closest('section'); let raf = 0, tx = 0, ty = 0;
  sec.addEventListener('pointermove', e => { const r = box.getBoundingClientRect(); tx = clamp((e.clientX - r.left) / r.width - 0.5, -1, 1); ty = clamp((e.clientY - r.top) / r.height - 0.5, -1, 1); if (!raf) raf = requestAnimationFrame(() => { raf = 0; box.style.transform = `perspective(900px) rotateY(${(tx * 9).toFixed(2)}deg) rotateX(${(-ty * 6).toFixed(2)}deg)`; }); });
  sec.addEventListener('pointerleave', () => { box.style.transform = ''; });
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
