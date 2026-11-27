// the nfa console: an agent whose key lives in this tab gets a private wallet and pays in private under rules.
import { $, $$, esc, short, num, solscan, B58, api, rpc, toast, copy, boot, b58, unb58, W, onWallet, openPicker, signTx, ledSVG } from './core.js';
boot();
const KEY = 'nfa:agent', NFA = p => ledSVG('nfa', { pitch: p });
const faceOf = () => $('#conAgent canvas.face')._face;
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
const lam = v => { const [a, b = ''] = String(v || '').trim().replace(',', '.').split('.'); if (!/^\d*$/.test(a) || !/^\d*$/.test(b) || (a + b) === '') return null; return BigInt(a || '0') * 1_000_000_000n + BigInt((b + '000000000').slice(0, 9)); };
const sol = l => (Number(l) / 1e9).toLocaleString('en-US', { maximumFractionDigits: 6 });
const human = e => { const m = String((e && e.message) || e || ''); if (/reject|denied|cancel|declin/i.test(m)) return 'you cancelled it in your wallet. nothing was sent.'; if (/RECIPIENT_NOT_REGISTERED/i.test(m)) return "that wallet has no private address yet, so a private payment can't reach it. withdraw to it instead (that one is public)."; if (/insufficient|0x1\b|lamports/i.test(m)) return 'not enough SOL: the agent pays its own fees. fund it a little more.'; if (/503|HELIUS_API_KEY|needs this site/i.test(m)) return "the ring's services need this site's Helius key, and it isn't set yet."; if (/fetch|network|502|timeout|abort/i.test(m)) return "couldn't reach the ring right now. try again in a moment."; return m.replace(/\.$/, '') + '.'; };

let R = null, seed = null, me = null, priv = null, pubLam = null, bals = [], shown = false, act = 'shield', registered = null;
const rings = () => R || (R = (async () => { const m = await import('/assets/js/rings.js'); const c = await api('config'); m.setup(c); return m; })());
const S = (id, ok, txt) => { $('#' + id).classList.toggle('ok', !!ok); if (txt != null) $('#' + id + 'p').innerHTML = txt; };
const sys = (id, cls, txt) => { const e = $('#' + id); e.className = cls; if (txt) e.lastChild.textContent = txt; };
const msg = (t, k = '') => { const m = $('#fMsg'); m.className = 'msg ' + k; m.innerHTML = t; };
function log(what, sig) {
  const L = $('#log'); if (L.dataset.empty !== '0') { L.innerHTML = ''; L.dataset.empty = '0'; }
  const d = document.createElement('div'); d.className = 'l';
  d.innerHTML = `<span>${new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })} · ${esc(what)}</span>${sig ? `<a href="${solscan(sig)}" target="_blank" rel="noopener">${esc(short(sig, 6))} ↗</a>` : ''}`;
  L.prepend(d);
}
async function send(wire, step) {
  step && msg(step);
  const sig = await rpc('sendTransaction', [wire, { encoding: 'base64', preflightCommitment: 'confirmed', maxRetries: 3 }]);
  for (let k = 0; k < 45; k++) { const s = (await rpc('getSignatureStatuses', [[sig], { searchTransactionHistory: true }])).value[0]; if (s && s.err) throw new Error('it failed onchain: ' + JSON.stringify(s.err)); if (s && /confirmed|finalized/.test(s.confirmationStatus || '')) return { sig, slot: s.slot }; await new Promise(r => setTimeout(r, 900)); }
  throw new Error('not confirmed yet. check it on solscan: ' + sig);
}

// ---------------------------------------------------------------- the systems this page needs, checked live
async function systems() {
  rpc('getSlot', []).then(s => sys('sRpc', 'ok', 'solana rpc · slot ' + num(s, 0))).catch(() => sys('sRpc', 'bad', 'solana rpc · not answering'));
  let keyed = null;
  try { const c = await api('config'); keyed = !!c.keyed; sys('sKey', keyed ? 'ok' : 'bad', keyed ? 'helius key · set' : 'helius key · not set on this site yet'); } catch (e) { sys('sKey', 'bad', 'helius key · unknown'); }
  try {
    const m = await rings(); sys('sSdk', 'ok', 'privacy rings SDK · loaded');
    if (keyed === false) sys('sPv', 'bad', 'prover attestation · waits for the helius key');
    else m.checkProver().then(ms => sys('sPv', 'ok', `prover attested · ${ms} ms`)).catch(() => sys('sPv', 'bad', 'prover attestation · not answering'));
  } catch (e) { sys('sSdk', 'bad', 'privacy rings SDK · failed to load'); sys('sPv', 'bad', 'prover attestation · —'); }
}

// ---------------------------------------------------------------- 1, 2: the agent and its private address
async function useSeed(s, fresh) {
  const m = await rings(); seed = s;
  const out = await m.load(seed); me = out.address; priv = out.privateAddress;
  try { localStorage.setItem(KEY, b58(seed)); } catch (e) { }
  S('c1', true, `its wallet: <span class="mono" data-c="${esc(me)}" title="copy">${esc(short(me, 6))}</span>`);
  S('c2', true, `<span class="mono" data-c="${esc(priv)}" title="copy">${esc(short(priv, 8))}</span> · derived here in your browser`);
  $('#bNew').textContent = 'new agent'; faceOf().say('hi'); setTimeout(() => faceOf().say('nfa'), 1400);
  log(fresh ? 'a new agent got its key' : 'agent loaded', null);
  pollPub(); checkReg(); applyRules(); summary();
}
async function pollPub() { if (!me) return; try { const r = await rpc('getBalance', [me, { commitment: 'confirmed' }]); pubLam = BigInt(r.value); $('#pubSol').textContent = sol(pubLam) + ' SOL'; S('c3', pubLam > 0n, pubLam > 0n ? `it holds <b class="mono">${sol(pubLam)} SOL</b> in public to pay its fees.` : 'it pays its own fees. send it a little SOL.'); } catch (e) { $('#pubSol').textContent = '—'; } }
setInterval(() => !document.hidden && pollPub(), 12000);
async function checkReg() { if (!me) return; try { const g = await api('registered?addr=' + me); registered = g.registered; if (registered) { S('c4', true, 'registered. other wallets can pay it privately.'); $('#bReg').textContent = 'done'; } } catch (e) { } }

$('#bNew').addEventListener('click', async () => {
  const b = $('#bNew'); b.classList.add('busy');
  try { await useSeed(crypto.getRandomValues(new Uint8Array(32)), true); toast('a new agent. its key lives in this browser: export it before you fund it much.'); } catch (e) { toast(esc(human(e))); } finally { b.classList.remove('busy'); }
});
$('#bImp').addEventListener('click', () => {
  const p = $('#c1p'); if (p.querySelector('input')) return;
  p.innerHTML = `<span class="inp" style="height:42px;margin-top:8px"><input id="impIn" placeholder="its key: base58, hex or a JSON array" autocomplete="off" spellcheck="false"></span><button class="btn btn-w btn-s" id="impGo" type="button" style="margin-top:8px">use this key</button>`;
  $('#impGo').addEventListener('click', async () => {
    try {
      let s = $('#impIn').value.trim(), bytes;
      if (s.startsWith('[')) bytes = Uint8Array.from(JSON.parse(s)); else if (/^[0-9a-fA-F]{64}$|^[0-9a-fA-F]{128}$/.test(s)) bytes = Uint8Array.from(s.match(/../g).map(h => parseInt(h, 16))); else bytes = unb58(s);
      if (bytes.length === 64) bytes = bytes.slice(0, 32); if (bytes.length !== 32) throw new Error('that key is not 32 or 64 bytes');
      await useSeed(bytes, false); toast('agent imported');
    } catch (e) { toast(esc(e.message || 'not a key')); }
  });
});
let forgetArmed = 0;
$('#bForget').addEventListener('click', async () => {
  if (!seed) return toast('there is no agent here yet');
  if (Date.now() - forgetArmed > 3000) { forgetArmed = Date.now(); return toast('tap again to forget this agent. export its key first if it holds anything.'); }
  try { localStorage.removeItem(KEY); } catch (e) { } (await rings()).forget(); seed = me = priv = null; pubLam = null; bals = []; registered = null;
  ['c1', 'c2', 'c3', 'c4'].forEach(id => $('#' + id).classList.remove('ok'));
  $('#c1p').textContent = 'make a new key for it, or bring one.'; $('#c2p').textContent = 'derived from its key, right here.'; $('#c3p').textContent = 'it pays its own fees. send it a little SOL.'; $('#c4p').textContent = 'one public transaction, so others can pay it privately.';
  $('#bReg').textContent = 'register'; $('#pubSol').textContent = '—'; $('#keyBox').classList.add('hide'); renderBal(); toast('forgotten');
});
$('#bExp').addEventListener('click', () => { if (!seed) return toast('make an agent first'); const k = $('#keyBox'); const on = k.classList.toggle('hide'); $('#bExp').textContent = on ? 'show key' : 'hide key'; if (!on) k.innerHTML = `anyone with this can spend what the agent holds. keep it like a password.<br><br><span data-c="${b58(seed)}" title="copy">${b58(seed)}</span>`; });
$('#bMcp').addEventListener('click', () => {
  if (!seed) return toast('make an agent first');
  const max = $('#cMax').value.trim(), day = $('#cDay').value.trim();
  copy(JSON.stringify({ mcpServers: { nfa: { command: 'node', args: ['/absolute/path/to/nfa-kit/mcp.mjs'], env: { NFA_AGENT_KEY: b58(seed), HELIUS_API_KEY: 'your helius key', ...(max ? { NFA_MAX_PER_PAY: max } : {}), ...(day ? { NFA_DAILY_CAP: day } : {}) } } } }, null, 2), 'MCP config copied, with this agent\'s key in it. treat it like a password.');
});

// ---------------------------------------------------------------- 3: fund it from your wallet (a plain SOL transfer)
const cu16 = n => { const o = []; do { let b = n & 0x7f; n >>= 7; if (n) b |= 0x80; o.push(b); } while (n); return o; };
async function fundTx(from, to, lamports) {
  const { value: { blockhash } } = await rpc('getLatestBlockhash', [{ commitment: 'confirmed' }]);
  const pk = s => { const b = unb58(s); if (b.length !== 32) throw new Error('bad address'); return [...b]; };
  const data = new Uint8Array(12), dv = new DataView(data.buffer); dv.setUint32(0, 2, true); dv.setBigUint64(4, BigInt(lamports), true);
  const message = [1, 0, 1, ...cu16(3), ...pk(from), ...pk(to), ...new Array(32).fill(0), ...pk(blockhash), ...cu16(1), 2, ...cu16(2), 0, 1, ...cu16(12), ...data];
  return new Uint8Array([...cu16(1), ...new Array(64).fill(0), ...message]);
}
$('#bFund').addEventListener('click', async () => {
  if (!me) return toast('make an agent first (step 1)');
  if (!W.addr) { openPicker(); return toast('connect the wallet you fund it from'); }
  const b = $('#bFund'); b.classList.add('busy');
  try { const tx = await fundTx(W.addr, me, 20_000_000n); const signed = await signTx(tx); const { sig } = await send(b64(signed), 'sending 0.02 SOL to the agent…'); msg(`funded. <a href="${solscan(sig)}" target="_blank" rel="noopener">see it ↗</a>`, 'ok'); log('funded with 0.02 SOL (public)', sig); faceOf().say('ok'); pollPub(); }
  catch (e) { msg(esc(human(e)), 'err'); faceOf().say('no'); } finally { b.classList.remove('busy'); }
});
onWallet(a => { $('#bFund').textContent = a ? 'fund 0.02' : 'connect & fund'; });

// ---------------------------------------------------------------- 4: register (the agent signs)
$('#bReg').addEventListener('click', async () => {
  if (!me) return toast('make an agent first (step 1)'); if (registered) return toast('already registered');
  const b = $('#bReg'); b.classList.add('busy'); faceOf().think();
  try { const m = await rings(); msg('building the registration…'); const wire = await m.register(); if (!wire) { registered = true; S('c4', true, 'already registered.'); b.textContent = 'done'; faceOf().say('ok'); return; }
    const { sig } = await send(wire, 'the agent signed it. sending…'); registered = true; S('c4', true, `registered. <a class="mono" href="${solscan(sig)}" target="_blank" rel="noopener">see it ↗</a>`); b.textContent = 'done'; msg('registered: its wallet and private address are now public. no balance is.', 'ok'); log('registered (public)', sig); faceOf().say('ok'); pollPub(); }
  catch (e) { msg(esc(human(e)), 'err'); faceOf().say('no'); } finally { b.classList.remove('busy'); }
});

// ---------------------------------------------------------------- the private balance
function renderBal() {
  const el = $('#pBal');
  if (!shown || !priv) { el.innerHTML = NFA(4); return; }
  const s = bals.find(b => b.mint === '11111111111111111111111111111111');
  el.innerHTML = bals.length ? `${esc(sol(s ? s.amount : 0))} <span style="font-size:.5em;color:var(--mut)">SOL${bals.length > 1 ? ' +' + (bals.length - 1) + ' more' : ''}</span>` : '0 <span style="font-size:.5em;color:var(--mut)">SOL, nothing shielded yet</span>';
}
async function doSync(slot) { const m = await rings(); const b = $('#bSync'); b.classList.add('busy'); try { bals = await m.sync(slot); renderBal(); $('#pMsg').innerHTML = `public SOL: <b id="pubSol">${pubLam != null ? sol(pubLam) + ' SOL' : '—'}</b> · synced`; } catch (e) { toast('sync failed: ' + esc(human(e))); } finally { b.classList.remove('busy'); } }
$('#bSync').addEventListener('click', () => priv ? doSync() : toast('make an agent first'));
$('#bRead').addEventListener('click', () => { if (!priv) return toast('make an agent first'); shown = !shown; $('#bRead').textContent = shown ? 'seal it again' : 'read with its key'; renderBal(); if (shown && !bals.length) doSync(); });

// ---------------------------------------------------------------- shield, pay, withdraw, rules
const SAY = { shield: 'public SOL from the agent\'s wallet into its private balance. <b>public:</b> the amount going in.', pay: 'a private payment to a registered wallet. <b>hidden:</b> the coin and the amount. both wallets show.', withdraw: 'private back to any wallet. <b>public:</b> the amount coming out and where it goes.', rules: 'checked before anything is proved: up front, then in the SDK\'s approval hook.' };
function summary() {
  const v = $('#fAmt').value || '0', to = $('#fTo').value.trim();
  const L = { shield: [[`the agent sends ${esc(v)} SOL into the ring`, 'public'], ['what it holds afterwards', 'nfa']], pay: [[`${esc(v)} SOL to ${to ? esc(short(to)) : 'them'}`, 'nfa'], ['the two wallets', 'public']], withdraw: [[`${esc(v)} SOL out to ${to ? esc(short(to)) : 'a wallet'}`, 'public'], ['what stays inside', 'nfa']] }[act] || [];
  $('#fSum').innerHTML = L.map(([a, b]) => `<div><span>${a}</span><b>${b === 'nfa' ? NFA(1.5) : b}</b></div>`).join('');
}
function applyRules() {
  const max = lam($('#cMax').value), day = lam($('#cDay').value), allow = $('#cAllow').value.split(/\s+/).filter(s => B58.test(s));
  if (R) R.then(m => m.setRules({ max, day, allow }));
  $('#cMsg').textContent = `now: ${max != null ? sol(max) + ' SOL per payment' : 'no cap per payment'}, ${day != null ? sol(day) + ' SOL a day' : 'no daily cap'}, ${allow.length ? allow.length + ' allowed wallet' + (allow.length > 1 ? 's' : '') : 'any registered wallet'}.`;
}
$$('#cMax,#cDay,#cAllow').forEach(i => i.addEventListener('input', applyRules));
$('#aTabs').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; act = b.dataset.a; $$('#aTabs button').forEach(x => x.classList.toggle('on', x === b));
  $('#formMove').classList.toggle('hide', act === 'rules'); $('#formRules').classList.toggle('hide', act !== 'rules');
  $('#fToW').classList.toggle('hide', act === 'shield'); $('#fGo').textContent = act; $('#aSay').innerHTML = SAY[act]; msg(''); summary();
});
$('#fAmt').addEventListener('input', summary); $('#fTo').addEventListener('input', summary);
$('#fGo').addEventListener('click', async () => {
  if (!me) return msg('make an agent first (step 1)', 'err');
  const amt = lam($('#fAmt').value), to = $('#fTo').value.trim();
  if (!amt || amt <= 0n) return msg('enter an amount', 'err');
  if (act !== 'shield' && !B58.test(to)) return msg('paste the wallet it goes to', 'err');
  if (act === 'shield' && pubLam != null && pubLam - amt < 6_000_000n) return msg('keep at least 0.006 SOL outside the ring: the agent pays its own fees.', 'err');
  const go = $('#fGo'); go.classList.add('busy'); go.disabled = true; faceOf().think();
  try {
    const m = await rings();
    if (act !== 'shield') m.precheck(to, amt);
    msg('building and proving…');
    const wire = act === 'shield' ? await m.shield(amt) : act === 'pay' ? await m.pay(to, amt) : await m.withdraw(to, amt);
    const { sig, slot } = await send(wire, 'the agent signed it. sending…');
    if (act !== 'shield') m.spentNow(amt);
    msg(`done. <a href="${solscan(sig)}" target="_blank" rel="noopener">see it on solscan ↗</a> ${act === 'pay' ? '(the amount isn\'t there, as it should be)' : '(the amount is there, as it should be)'}`, 'ok');
    log(`${act} ${sol(amt)} SOL${act === 'shield' ? ' (public in)' : act === 'pay' ? ' to ' + short(to) + ' (private)' : ' to ' + short(to) + ' (public out)'}`, sig);
    faceOf().say('ok'); $('#fAmt').value = ''; summary(); pollPub(); doSync(slot);
  } catch (e) { const t = String(e && e.message || ''); msg(esc(/^rule:/.test(t) ? 'refused before any proof. ' + t.replace(/^rule:\s*/, '') : human(e)), 'err'); faceOf().say('no'); }
  finally { go.classList.remove('busy'); go.disabled = false; }
});

// ---------------------------------------------------------------- start
$('#aSay').innerHTML = SAY.shield; $('#fToW').classList.add('hide'); summary(); renderBal(); applyRules();
systems();
(async () => { let s = null; try { s = localStorage.getItem(KEY); } catch (e) { } if (s) { try { const bytes = unb58(s); if (bytes.length === 32) await useSeed(bytes, false); } catch (e) { } } })();
