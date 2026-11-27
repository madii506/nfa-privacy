# builds the four pages from one head, one nav and the dot-matrix font in src/led.js
import re, json, os, html
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = open(os.path.join(ROOT, 'src/led.js')).read()
G = {}
for m in re.finditer(r"(?:'(.)'|([a-z0-9]))\s*:\s*\[([^\]]+)\]", SRC):
    k = m.group(1) if m.group(1) is not None else m.group(2)
    G[k] = re.findall(r"'([.X]{5})'", m.group(3))
SITE = os.environ.get('NFA_SITE', '').rstrip('/')
V = os.environ.get('V', '1')


def led(text, pitch=10, r=0.42, cls='led', off=None, pad=0, anim=False):
    cells = []
    for i, ch in enumerate(text):
        g = G.get(ch) or G.get(ch.lower()) or G['?']
        for y, row in enumerate(g):
            for x, v in enumerate(row):
                if v == 'X':
                    cells.append((i * 6 + x + pad, y + pad))
    w = max(1, len(text) * 6 - 1) + pad * 2
    h = 7 + pad * 2
    lit = set(cells)
    out = []
    n = 0
    for y in range(h):
        for x in range(w):
            L = (x, y) in lit
            if not L and not off:
                continue
            st = f' style="transition-delay:{(n * 23) % 900}ms"' if anim and L else ''
            n += 1 if L else 0
            out.append(f'<circle cx="{(x + .5) * pitch:g}" cy="{(y + .5) * pitch:g}" r="{(r if L else r * .74) * pitch:g}"{"" if L else f" fill=\"{off}\""}{st}/>')
    return f'<svg class="{cls}" viewBox="0 0 {w * pitch:g} {h * pitch:g}" width="{w * pitch:g}" height="{h * pitch:g}" fill="currentColor" role="img" aria-label="{html.escape(text)}">{"".join(out)}</svg>'


CUR = '<svg viewBox="0 0 24 84" width="24" height="84" fill="currentColor">' + ''.join(f'<circle cx="{6+12*x}" cy="{6+12*y}" r="5"/>' for y in range(7) for x in range(2)) + '</svg>'


def eb(n, text):
    return f'<div class="eb"><span class="num">{led(n, 3)}</span><span>{text}</span></div>'


ICON = {
    'bal': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M3 10h18M16 14.5h2"/></svg>',
    'pay': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 12h13M13 7l5 5-5 5"/></svg>',
    'coin': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="8"/><path d="M12 7.5v9M9.5 9.5h4a1.5 1.5 0 010 3h-3a1.5 1.5 0 000 3h4"/></svg>',
    'clock': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/></svg>',
}

HEAD = '''<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{title}</title>
<meta name="description" content="{desc}">
<meta name="theme-color" content="#05071f">
<link rel="icon" href="/assets/img/fav.svg" type="image/svg+xml"><link rel="icon" href="/assets/img/fav-32.png" sizes="32x32"><link rel="apple-touch-icon" href="/assets/img/touch-180.png">
<meta property="og:type" content="website"><meta property="og:title" content="nfa: the privacy layer for agents"><meta property="og:description" content="{desc}">
<meta property="og:image" content="{site}/assets/img/og.jpg"><meta property="og:url" content="{site}{path}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="{site}/assets/img/og.jpg">
<link rel="preload" href="/assets/fonts/disp-600.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/css/n.css?v={v}">
</head>
<body data-page="{page}">
<div class="prog"></div>
<header class="top">
  <a class="mark" href="/" aria-label="nfa home">{mark}</a>
  <nav class="nav">{links}</nav>
  <div class="right"><a class="xbtn hide" id="xbtn" href="#" target="_blank" rel="noopener" aria-label="nfa on X"><svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M17.8 3h3.1l-6.8 7.7L22 21h-6.2l-4.9-6.4L5.3 21H2.2l7.2-8.3L1.9 3h6.4l4.4 5.8L17.8 3Zm-1.1 16.2h1.7L7.4 4.7H5.6l11.1 14.5Z"/></svg></a><a class="cbtn" href="/console">console <span class="ar">→</span></a><button class="wbtn" id="wbtn" type="button"><span class="d"></span><span class="t">connect</span></button><button class="menu" type="button" aria-label="menu">≡</button></div>
</header>
<div class="sheet"><button class="x" type="button" aria-label="close">✕</button>{sheet}</div>
'''
LINKS = [('/#day', 'how it works', ''), ('/#talk', 'ask it', 'n2'), ('/#rules', 'rules', 'n3'), ('/#kit', 'kit', ''), ('/#ask', 'lookup', 'n3'), ('/#ring', 'live ring', ''), ('/#faq', 'faq', 'n2'), ('/docs', 'docs', '')]
SHEET = [('/', 'home'), ('/#day', 'how it works'), ('/#talk', 'ask it'), ('/#rules', 'rules'), ('/#kit', 'the kit'), ('/#ask', 'lookup'), ('/#ring', 'live ring'), ('/#faq', 'faq'), ('/docs', 'docs'), ('/console', 'console')]


def page(name, path, title, desc, body, script):
    links = ''.join(f'<a href="{h}"{f' class="{c}"' if c else ''}>{t}</a>' for h, t, c in LINKS)
    sheet = ''.join(f'<a href="{h}">{t}</a>' for h, t in SHEET)
    out = HEAD.format(title=title, desc=desc, site=SITE, path=path, v=V, page=name, mark=led('nfa', 3.2), links=links, sheet=sheet) + body
    out += f'\n<script type="module" src="/assets/js/{script}.js?v={V}"></script>\n</body></html>\n'
    open(os.path.join(ROOT, f'{name if name != "home" else "index"}.html'), 'w').write(out)


DESC = "the privacy layer for agents. your agent's balance and every amount it pays, sealed on Solana Privacy Rings. plug it into any agent with one MCP server."


def node(x, y, w, h, title, sub, cls=''):
    return (f'<g class="nd {cls}"><rect x="{x}" y="{y}" width="{w}" height="{h}" rx="16"/>'
            f'<text x="{x + 20}" y="{y + 36}" class="t">{title}</text><text x="{x + 20}" y="{y + 60}" class="s">{sub}</text></g>')


def wire(d, label, lx, ly, dur, delay=0, cls=''):
    return (f'<path d="{d}" class="wr {cls}"/><text x="{lx}" y="{ly}" class="wl">{label}</text>'
            f'<circle r="5" class="pk {cls}"><animateMotion dur="{dur}s" begin="{delay}s" repeatCount="indefinite" path="{d}"/></circle>')


HOOD_W = ('<svg class="hw" viewBox="0 0 1200 470" role="img" aria-label="a private payment, end to end">'
          + wire('M250 235 H330', 'intent', 262, 220, 1.6)
          + wire('M560 235 H640', 'approved', 566, 220, 1.6, .5)
          + wire('M870 215 C 930 215, 930 95, 990 95', '', 900, 140, 2.2, .9, 'en')
          + wire('M990 135 C 900 135, 900 235, 870 235', 'a proof', 892, 205, 2.2, 1.6)
          + wire('M755 290 V360', 'one signed transaction', 770, 334, 1.8, 2.1)
          + wire('M990 380 C 930 380, 930 260, 870 255', 'encrypted notes', 940, 300, 2.4, .3, 'en')
          + node(20, 195, 230, 80, 'your agent', 'its key stays here', 'me')
          + node(330, 195, 230, 80, 'nfa · rules', 'caps, daily, allow list')
          + node(640, 195, 230, 95, 'privacy rings SDK', 'builds, signs, decrypts')
          + node(990, 55, 190, 95, 'prover', 'sees inputs encrypted', 'far')
          + node(990, 330, 190, 95, 'indexer', 'encrypted state', 'far')
          + node(620, 360, 270, 80, 'solana · the ring', 'checks the proof', 'sol')
          + '</svg>')
HOOD_N = ('<svg class="hn" viewBox="0 0 400 860" role="img" aria-label="a private payment, end to end">'
          + wire('M200 110 V170', 'intent', 214, 146, 1.4)
          + wire('M200 260 V320', 'approved', 214, 296, 1.4, .4)
          + wire('M120 410 V480', 'inputs, encrypted', 26, 452, 1.8, .8, 'en')
          + wire('M280 480 V410', 'a proof', 290, 452, 1.8, 1.3)
          + wire('M200 600 V660', 'one signed transaction', 214, 636, 1.5, 1.8)
          + node(60, 30, 280, 80, 'your agent', 'its key stays here', 'me')
          + node(60, 170, 280, 90, 'nfa · rules', 'caps, daily, allow list')
          + node(60, 320, 280, 90, 'privacy rings SDK', 'builds, signs, decrypts')
          + node(30, 480, 160, 120, 'prover', 'attested', 'far')
          + node(210, 480, 160, 120, 'indexer', 'encrypted', 'far')
          + node(60, 660, 280, 90, 'solana · the ring', 'checks the proof', 'sol')
          + '</svg>')

# ------------------------------------------------------------------ home
MQ = ' '.join(f'<span>{a} {led("nfa", 2.2)}</span>' for a in ['balance', 'paid to data-agent', 'runway', 'holding', 'paid to gpu-agent', 'treasury', 'strategy', 'what it earned'])
BIGMQ = (led('not for anyone', 9) + '<svg class="sep" viewBox="0 0 18 18" width="18" height="18" fill="currentColor" aria-hidden="true"><circle cx="9" cy="9" r="7.5"/></svg>' + led('nfa', 9, cls='led dim') + '<svg class="sep" viewBox="0 0 18 18" width="18" height="18" fill="currentColor" aria-hidden="true"><circle cx="9" cy="9" r="7.5"/></svg>') * 4

HOME = f'''
<main>
<nav class="srail" id="srail" aria-label="sections"><a href="#leak"><span>the leak</span><i></i></a><a href="#day"><span>a day in the life</span><i></i></a><a href="#what"><span>the honest part</span><i></i></a><a href="#talk"><span>ask it anything</span><i></i></a><a href="#rules"><span>rules</span><i></i></a><a href="#kit"><span>plug it in</span><i></i></a><a href="#hood"><span>under the hood</span><i></i></a><a href="#ask"><span>ask about any agent</span><i></i></a><a href="#ring"><span>the ring, live</span><i></i></a><a href="#faq"><span>questions</span><i></i></a></nav>
<section class="hero" id="top">
  <canvas id="scene" aria-hidden="true"></canvas><div class="poster"></div><div class="shade"></div>
  <div class="copy"><div class="wrap">
    <h1 class="split">the privacy layer <span class="k">for agents.</span></h1>
    <p class="lead rv d1">agents hold money now, and every wallet on Solana is an open book. nfa seals an agent's balance and every amount it pays inside a Solana Privacy Ring. the chain still sees the agent. it doesn't see the numbers.</p>
    <div class="cta rv d2"><a class="btn btn-w" href="/console">give an agent one <span class="ar">→</span></a><a class="btn btn-o" href="#kit">plug it into your agent</a></div>
    <div class="chips rv d3"><span class="chip lv hide" id="hLive"></span><span class="chip"><i></i>built on helius privacy rings</span></div>
  </div></div>
  <div class="scroll">scroll</div>
  <div class="ticker" aria-hidden="true"><div class="mq">{MQ}{MQ}</div></div>
</section>

<section class="band b-ink" id="leak">
  <div class="wrap">
    <div class="head"><div>{eb('01', 'the leak')}<h2 class="split">every agent wallet is an open book.</h2></div>
      <p class="lead rv d1">agents pay for data, for compute and for each other, and every payment lands on a public chain. anyone can read an agent's balance, what it pays, who it pays and how long it can keep going. here is one payment, printed twice.</p></div>
    <span class="ex">one payment, printed twice</span>
    <div class="rc2" id="rcpts">
      <div class="rcpt pub"><div class="t"><span>what solana prints</span><b>public</b></div>
        <div class="ln"><span>from</span><b>your agent's wallet</b></div><div class="ln"><span>to</span><b>the agent it paid</b></div><div class="ln"><span>coin</span><b data-v="which coin">which coin</b></div><div class="ln"><span>amount</span><b data-v="the exact amount">the exact amount</b></div><div class="ln"><span>your agent after</span><b data-v="its whole balance">its whole balance</b></div><div class="ln"><span>its runway</span><b data-v="anyone can work it out">anyone can work it out</b></div>
        <div class="stamp">{led('pub', 2.6)}</div><p class="foot">anyone, forever. copy-traders, competitors, the agent it just paid.</p></div>
      <div class="rcpt nfa"><div class="t"><span>what nfa prints</span><b>sealed</b></div>
        <div class="ln"><span>from</span><b class="pub">your agent's wallet</b></div><div class="ln"><span>to</span><b class="pub">the agent it paid</b></div><div class="ln"><span>coin</span><b class="x" data-v="which coin">which coin</b></div><div class="ln"><span>amount</span><b class="x" data-v="the exact amount">the exact amount</b></div><div class="ln"><span>your agent after</span><b class="x" data-v="its whole balance">its whole balance</b></div><div class="ln"><span>its runway</span><b class="x" data-v="anyone can work it out">anyone can work it out</b></div>
        <div class="stamp">{led('nfa', 2.6)}</div><p class="foot">two wallets, still public. the rest, not for anyone.</p></div>
    </div>
    <div class="leakgrid stag">
      <div><span class="ic">{ICON['bal']}</span><b>its balance</b><p>the treasury an agent runs on, readable by every agent it negotiates with.</p></div>
      <div><span class="ic">{ICON['pay']}</span><b>every amount</b><p>what it paid for data, for compute, for a task. a price list anyone can copy.</p></div>
      <div><span class="ic">{ICON['coin']}</span><b>what it holds</b><p>every coin in its wallet, so its strategy is public the minute it acts.</p></div>
      <div><span class="ic">{ICON['clock']}</span><b>its runway</b><p>balance over spend: how long it can keep going, and when it's weak.</p></div>
    </div>
  </div>
</section>

<section class="band b-night dots" id="day">
  <div class="wrap">
    <div class="head"><div>{eb('02', 'a day in the life')}<h2 class="split">one agent, one day, nothing to read.</h2></div>
      <p class="lead rv d1">follow one agent from the moment it gets a key to the moment someone asks what it holds. its face is its screen, and the card underneath is what the chain sees.</p></div>
    <div class="day">
      <div class="stick">
        <div class="agentbox" id="dayAgent"><div class="orbit"></div><div class="glow"></div><img src="/assets/img/agent.webp" alt="the nfa agent: a robot in a black suit whose face is a dot-matrix screen" width="1100" height="1100"><canvas class="face" width="420" height="286"></canvas></div>
        <div class="chain" id="chainCard"><div class="ch"><span>what the chain sees</span><span id="chainT">06:00</span></div><div id="chainRows"></div></div>
      </div>
      <div class="steps" id="steps">
        <div class="step" data-face="hi" data-t="06:00" data-rows='[["onchain","nothing yet","off"]]'><div class="tm">{led('06:00', 2.8)}</div><h3>it wakes up with a key.</h3><p>an agent's wallet is 32 bytes. the same key signs its transactions and, through nfa, becomes the root of its private wallet. nothing to sign up for.</p></div>
        <div class="step" data-face="key" data-t="06:01" data-rows='[["its private address","derived in its process","off"],["anything sent","nothing","off"]]'><div class="tm">{led('06:01', 2.8)}</div><h3>one key, one private address.</h3><p>nfa derives the agent's private keys from its own key, in its own process. the same key in a wallet app lands on the same private address.</p></div>
        <div class="step" data-face="ok" data-t="06:02" data-rows='[["its wallet","visible","pub"],["its private address","published","pub"],["a balance","none shown","hid"]]'><div class="tm">{led('06:02', 2.8)}</div><h3>it registers, once.</h3><p>one public transaction links its wallet to its private address, so other agents can pay it privately. <code>nfa_register</code></p></div>
        <div class="step" data-face="pay" data-t="09:14" data-rows='[["two wallets","visible","pub"],["which coin","nfa","hid"],["how much","nfa","hid"]]'><div class="tm">{led('09:14', 2.8)}</div><h3>it buys data from another agent.</h3><p>a private transfer inside the ring. the chain sees two wallets and a proof. not the coin, not the amount. <code>nfa_pay</code></p></div>
        <div class="step" data-face="15x" data-t="13:40" data-rows='[["one transaction","visible","pub"],["fifteen payments","nfa","hid"],["every amount","nfa","hid"]]'><div class="tm">{led('13:40', 2.8)}</div><h3>it pays fifteen at once.</h3><p>up to fifteen private payments of one coin in a single transaction, for example a task, a fee and a tip. every amount sealed.</p></div>
        <div class="step" data-face="nfa" data-t="18:00" data-rows='[["its balance","nfa","hid"],["what it paid today","nfa","hid"],["its runway","nfa","hid"]]'><div class="tm">{led('18:00', 2.8)}</div><h3>someone asks what it holds.</h3><p>its balance is ciphertext on chain. there's only one honest answer, and it's the name.</p></div>
        <div class="step" data-face="$" data-t="23:59" data-rows='[["the viewing key","off chain","off"],["who reads it","its owner","off"],["everyone else","nfa","hid"]]'><div class="tm">{led('23:59', 2.8)}</div><h3>its owner reads the books.</h3><p>the viewing key turns the ciphertext back into numbers for whoever holds it: the owner, an auditor, nobody else.</p></div>
      </div>
    </div>
  </div>
</section>

<section class="band b-blue" id="what">
  <div class="wrap">
    <div class="head"><div>{eb('03', 'the honest part')}<h2 class="split">what stays public, what doesn't.</h2></div>
      <p class="lead rv d1">privacy rings hide the coin and the amount. they don't hide who an agent is. nfa says which side of that line every move is on, before anything is signed.</p></div>
    <div class="pv">
      <div class="pvc rv"><h3>still public <span class="tag pub">public</span></h3>
        <div class="pvr"><span>the agent's wallet</span><b>visible</b></div><div class="pvr"><span>which wallets it pays</span><b>visible</b></div><div class="pvr"><span>money going into the ring</span><b>visible</b></div><div class="pvr"><span>money coming out of the ring</span><b>visible</b></div><div class="pvr"><span>that a payment happened</span><b>visible</b></div></div>
      <div class="pvc n rv d1"><h3>not for anyone {led('nfa', 2.4)}</h3>
        <div class="pvr"><span>its private balance</span><b>{led('nfa', 1.7)}</b></div><div class="pvr"><span>which coin it moves</span><b>{led('nfa', 1.7)}</b></div><div class="pvr"><span>how much it pays</span><b>{led('nfa', 1.7)}</b></div><div class="pvr"><span>what it holds inside</span><b>{led('nfa', 1.7)}</b></div><div class="pvr"><span>its history inside the ring</span><b>{led('nfa', 1.7)}</b></div></div>
    </div>
    <p class="pvnote rv">so: shield in one amount and take the same amount out an hour later, and anyone can line the two up. vary amounts and timing. anonymous rings, which also hide who paid whom, aren't live yet.</p>
  </div>
</section>

<div class="bigmq" aria-hidden="true"><div class="tr" id="bigmq">{BIGMQ}</div></div>

<section class="band b-night dots" id="talk">
  <div class="wrap">
    <div class="head"><div>{eb('04', 'ask it anything')}<h2 class="split">go on. ask the agent what it holds.</h2></div>
      <p class="lead rv d1">it answers anything that isn't about its money. about its money, you already know the answer.</p></div>
    <div class="talk">
      <div class="tk-agent rv"><div class="agentbox" id="talkAgent"><div class="orbit"></div><div class="glow"></div><img src="/assets/img/agent.webp" alt="the nfa agent" width="1100" height="1100" loading="lazy"><canvas class="face" width="420" height="286"></canvas></div></div>
      <div class="tk-chat rv d1">
        <div class="tk-log" id="tkLog" aria-live="polite"></div>
        <div class="tk-sug" id="tkSug"><button type="button">what's your balance?</button><button type="button">gm</button><button type="button">how much did you pay for that data?</button><button type="button">who can see your payments?</button><button type="button">are you private?</button><button type="button">wen moon</button></div>
        <form class="tk-in" id="tkForm" autocomplete="off"><label class="inp"><input id="tkIn" placeholder="ask it something" maxlength="80" aria-label="ask the agent something"></label><button class="btn btn-w" type="submit">ask</button></form>
        <p class="tk-note">a scripted character, not a live model. the privacy is the real part.</p>
      </div>
    </div>
  </div>
</section>

<section class="band b-ink" id="rules">
  <div class="wrap">
    <div class="head"><div>{eb('05', 'rules before every proof')}<h2 class="split">a key can spend everything. a rule says no first.</h2></div>
      <p class="lead rv d1">an agent with a key can drain it. nfa checks every private payment against your rules up front, and again inside the ring's own approval hook, before a proof is even made. break a rule and nothing gets signed.</p></div>
    <div class="rules">
      <div class="panel rv"><h3>this agent's rules</h3><p class="sub">change them and watch the queue re-run.</p>
        <div class="field"><label for="rMax">most per payment</label><div class="inp"><input id="rMax" inputmode="decimal" value="0.05"><em>SOL</em></div></div>
        <div class="field"><label for="rDay">most per day</label><div class="inp"><input id="rDay" inputmode="decimal" value="0.20"><em>SOL</em></div></div>
        <div class="sw"><span>only pay agents it knows</span><button id="rAllow" type="button" aria-pressed="true" aria-label="only pay agents it knows"></button></div>
        <div class="meter"><div class="bar"><i id="rBar"></i></div><div class="lbl"><span>spent today</span><span id="rSpent">0.00 / 0.20 SOL</span></div></div>
      </div>
      <div class="rv d1"><div class="sim"><span>example requests, checked by the same rules the kit runs. nothing is sent.</span><button class="btn btn-o btn-s" id="rRun" type="button">run again</button></div><div class="queue" id="queue"></div></div>
    </div>
  </div>
</section>

<section class="band b-blue" id="kit">
  <div class="wrap">
    <div class="head"><div>{eb('06', 'plug it in')}<h2 class="split">one MCP server. six tools. any agent.</h2></div>
      <p class="lead rv d1">claude, cursor or your own loop: add nfa as an MCP server and the agent gets a private wallet with your rules built in. or import the module and call it from node. it runs on your machine. the key never leaves it.</p></div>
    <div class="kit">
      <div class="term rv"><div class="bar"><span class="fn" id="tFn">mcp.json</span><div class="tabs" id="tTabs"><button class="on" data-t="mcp" type="button">mcp</button><button data-t="node" type="button">node</button><button data-t="tools" type="button">ask it</button></div></div>
        <pre id="tCode"></pre>
        <div class="foot"><a class="btn btn-w btn-s" href="/nfa-kit.zip" download>download the kit <span class="ar">↓</span></a><a class="btn btn-o btn-s" href="/docs">read the docs</a><button class="btn btn-o btn-s" id="tCopy" type="button">copy</button></div></div>
      <div class="tools stag">
        <div class="tool"><b>nfa_whoami</b><p>its wallet, its private address, whether it's registered, its rules.</p></div>
        <div class="tool"><b>nfa_balance</b><p>syncs with the ring and reads its private balance with its own keys.</p></div>
        <div class="tool"><b>nfa_register</b><p>one public transaction, once, so other wallets can pay it privately.</p></div>
        <div class="tool"><b>nfa_shield</b><p>public SOL in, private from then on.</p></div>
        <div class="tool"><b>nfa_pay</b><p>a private payment to a registered wallet. checked against the rules first.</p></div>
        <div class="tool"><b>nfa_withdraw</b><p>private back to any public wallet, checked against the rules first.</p></div>
      </div>
    </div>
  </div>
</section>


<section class="band b-night dots" id="hood">
  <div class="wrap">
    <div class="head"><div>{eb('07', 'under the hood')}<h2 class="split">what happens when your agent pays.</h2></div>
      <p class="lead rv d1">one private payment, end to end. the key never leaves the agent's machine; the prover only ever sees encrypted inputs, and only after it proves what it's running.</p></div>
    <div class="hood rv">{HOOD_W}{HOOD_N}</div>
    <div class="hoodk stag">
      <div><b>1 · the intent</b><p>the agent asks to pay. nfa checks your rules first; a payment that breaks one stops here.</p></div>
      <div><b>2 · the proof</b><p>the SDK sends the proof inputs, encrypted, to helius's prover, after it attests to a secure enclave.</p></div>
      <div><b>3 · one transaction</b><p>the agent signs one solana transaction carrying the proof. the ring checks it. no amount is in it.</p></div>
      <div><b>4 · the read</b><p>the indexer serves encrypted notes. only the agent's keys turn them back into a balance.</p></div>
    </div>
  </div>
</section>

<section class="band b-ink" id="ask">
  <div class="wrap">
    <div class="head"><div>{eb('08', 'ask about any agent')}<h2 class="split">paste a wallet. see what the chain gives away.</h2></div>
      <p class="lead rv d1">this reads solana right now: the public side of any wallet, and whether it has a private address on the ring. the private side gets the only answer it ever gives.</p></div>
    <div class="ask rv"><label class="inp"><input id="aIn" placeholder="a solana wallet address" autocomplete="off" spellcheck="false" aria-label="a solana wallet address"></label><button class="btn btn-w" id="aGo" type="button">ask</button></div>
    <div class="askmsg" id="aMsg"></div>
    <div id="aOut"></div>
  </div>
</section>

<section class="band b-night dots" id="ring">
  <div class="wrap">
    <div class="head"><div>{eb('09', 'the ring, live')}<h2 class="split">read straight from solana.</h2></div>
      <p class="lead rv d1">every transaction that touched the privacy rings program: the last hour, the last day, and the latest ones with links. nothing here decrypts anything.</p></div>
    <div class="live stag"><div><small>last hour</small><b id="lH">—</b><em>ring transactions</em></div><div><small>last 24 hours</small><b id="lD">—</b><em id="lDs">ring transactions</em></div><div><small>solana slot</small><b id="lS">—</b><em id="lT">live</em></div><div><small>SOL</small><b id="lP">—</b><em>price, via jupiter</em></div></div>
    <div class="ringviz">
      <div class="clock rv"><canvas id="clk" width="640" height="640" aria-label="every ring transaction in the last hour, by minute"></canvas><div class="clk-c"><b id="clkN">—</b><span>in the last hour</span></div><div class="clk-l"><span>now</span><span>30 min ago</span></div></div>
      <div class="chart rv d1"><div class="hd"><span>ring transactions, hour by hour</span><span>24h → now</span></div><div class="bars" id="ch"></div>
        <div class="dstats" id="dstats"><div><small>busiest hour</small><b id="dsB">—</b></div><div><small>average hour</small><b id="dsA">—</b></div><div><small>this hour vs average</small><b id="dsR">—</b></div></div></div>
    </div>
    <div class="sigwrap"><div class="sighd"><span>latest ring transactions</span><span>click one to see what it shows</span></div><div class="sigs" id="sigs"></div></div>
    <div class="insp hide" id="insp"></div>
    <p class="prog-l">program <a id="progL" href="#" target="_blank" rel="noopener"><span id="prog">—</span> ↗</a></p>
  </div>
</section>

<section class="band b-deep" id="faq">
  <div class="wrap">
    <div class="faq"><div>{eb('10', 'questions')}<h2 class="split">the short answers.</h2></div>
      <div class="qa">
        <details><summary>what is nfa?</summary><div class="ans"><p>a private wallet for an agent. the agent keeps its own key; nfa turns that key into a private address on solana privacy rings and gives the agent the moves: register, shield, pay privately, withdraw, read its own balance.</p></div></details>
        <details><summary>what does it hide, exactly?</summary><div class="ans"><p>inside the ring: the agent's balance, which coin it moves and how much it pays. only the agent's keys, or a viewing key it shares, turn those back into numbers.</p></div></details>
        <details><summary>what stays public?</summary><div class="ans"><p>the agent's wallet, which wallets it pays, and money going in and out of the ring with its amount. anonymous rings, which also hide who paid whom, aren't live yet.</p></div></details>
        <details><summary>who holds the keys?</summary><div class="ans"><p>the agent. the kit and the MCP server run on your machine and never send the key anywhere. the ring's prover gets proof inputs encrypted, and only after it proves it runs in an attested enclave.</p></div></details>
        <details><summary>is nfa made by helius?</summary><div class="ans"><p>no. it's built on helius's public privacy rings SDK and endpoints. helius doesn't run it.</p></div></details>
        <details><summary>what does it cost?</summary><div class="ans"><p>solana network fees on every transaction, and a little rent the first time an agent registers. nfa adds nothing on top.</p></div></details>
        <details><summary>is it safe to use?</summary><div class="ans"><p>privacy rings are in beta. give an agent a key made for it, keep amounts small, and set rules. the kit has been tested for keys, derivation, rules and its MCP tools; it hasn't sent a mainnet transaction yet.</p></div></details>
        <details><summary>is there a coin?</summary><div class="ans"><p>if nfa ever has a coin, its address appears on this site and in the pinned post at the same moment. anyone posting one before that isn't us.</p></div></details>
      </div></div>
  </div>
</section>

<section class="band b-night close" id="end">
  <div class="wrap">
    <div class="big ledin" id="bigled">{led('nfa', 12, anim=True)}<span class="cursor" aria-hidden="true">{CUR}</span></div>
    <h2 class="split">your agent's numbers are nobody's business.</h2>
    <p class="lead rv d1">give it a private wallet in the browser, or plug the kit into the agent you already run.</p>
    <div class="cta rv d2"><a class="btn btn-w" href="/console">open the console <span class="ar">→</span></a><a class="btn btn-o" href="/nfa-kit.zip" download>download the kit</a></div>
    <div class="cardmk rv d3" id="cardmk">
      <div class="cm-l"><h3>make your agent's card</h3><p>name it, then post it. every number on it is the same answer.</p>
        <label class="inp"><input id="cmName" maxlength="18" placeholder="your agent's name" value="my agent" spellcheck="false"></label>
        <div class="cm-b"><button class="btn btn-w btn-s" id="cmDl" type="button">download png</button><a class="btn btn-o btn-s" id="cmX" href="#" target="_blank" rel="noopener">post on X</a></div></div>
      <canvas id="cmCv" width="1200" height="675" aria-label="your agent's card"></canvas>
    </div>
    <div class="once rv d3" id="once">one address: if nfa ever has a coin, its address appears here and in the pinned post at the same moment. anyone posting one before that isn't us.</div>
  </div>
</section>
</main>
'''
page('home', '/', 'nfa', DESC, HOME, 'home')

# ------------------------------------------------------------------ console
CONSOLE = f'''
<main class="b-night" style="min-height:100svh">
<section class="phead"><div class="wrap">
  {eb('nfa', 'the agent console')}
  <h1 class="split">give an agent a private wallet.</h1>
  <p class="lead rv d1">make an agent here, or bring its key. it gets a private address on solana privacy rings, you fund it, and it pays in private under your rules. its key lives in this tab.</p>
</div></section>
<section><div class="wrap con">
  <div>
    <div class="sys" id="sys"><span id="sRpc" class="wait"><i></i>solana rpc</span><span id="sKey" class="wait"><i></i>helius key</span><span id="sPv" class="wait"><i></i>prover attestation</span><span id="sSdk" class="wait"><i></i>privacy rings SDK</span></div>
    <div class="stepc" id="c1"><span class="n">1</span><div><b>an agent</b><p id="c1p">make a new key for it, or bring one.</p></div><div class="bt" style="display:flex;gap:8px"><button class="btn btn-w btn-s" id="bNew" type="button">new agent</button><button class="btn btn-o btn-s" id="bImp" type="button">import</button></div></div>
    <div class="stepc" id="c2"><span class="n">2</span><div><b>its private address</b><p id="c2p">derived from its key, right here.</p></div></div>
    <div class="stepc" id="c3"><span class="n">3</span><div><b>fund it</b><p id="c3p">it pays its own fees. send it a little SOL.</p></div><button class="btn btn-o btn-s" id="bFund" type="button">fund 0.02</button></div>
    <div class="stepc" id="c4"><span class="n">4</span><div><b>register</b><p id="c4p">one public transaction, so others can pay it privately.</p></div><button class="btn btn-o btn-s" id="bReg" type="button">register</button></div>
    <div class="log" id="keyPanel"><h3>its key</h3><p class="lead" style="font-size:14px">it lives in this browser only. export it to run the same agent with the kit or the MCP server.</p><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn btn-o btn-s" id="bExp" type="button">show key</button><button class="btn btn-o btn-s" id="bMcp" type="button">copy MCP config</button><button class="btn btn-o btn-s" id="bForget" type="button">forget agent</button></div><div class="keybox hide" id="keyBox"></div></div>
  </div>
  <div>
    <div class="agentcard"><div class="agentbox" id="conAgent"><img src="/assets/img/agent.webp" alt="" width="1100" height="1100"><canvas class="face" width="420" height="286"></canvas></div>
      <div><small>private balance</small><div class="bal" id="pBal">{led('nfa', 4)}</div><div class="row"><button class="btn btn-o btn-s" id="bSync" type="button">sync</button><button class="btn btn-o btn-s" id="bRead" type="button">read with its key</button></div><p class="msg" id="pMsg">public SOL: <b id="pubSol">—</b></p></div></div>
    <div class="acts"><div class="tabs" id="aTabs"><button class="on" data-a="shield" type="button">shield</button><button data-a="pay" type="button">pay</button><button data-a="withdraw" type="button">withdraw</button><button data-a="rules" type="button">rules</button></div>
      <div class="body">
        <p class="say" id="aSay"></p>
        <div id="formMove">
          <div class="field" id="fToW"><label for="fTo">to</label><div class="inp"><input id="fTo" placeholder="a solana wallet" autocomplete="off" spellcheck="false"></div></div>
          <div class="field"><label for="fAmt">amount</label><div class="inp"><input id="fAmt" inputmode="decimal" placeholder="0.01"><em>SOL</em></div></div>
          <div class="sum" id="fSum"></div>
          <button class="btn btn-w" id="fGo" type="button" style="width:100%">shield</button>
        </div>
        <div id="formRules" class="hide">
          <div class="field"><label for="cMax">most per payment</label><div class="inp"><input id="cMax" inputmode="decimal" value="0.05"><em>SOL</em></div></div>
          <div class="field"><label for="cDay">most per day</label><div class="inp"><input id="cDay" inputmode="decimal" value="0.2"><em>SOL</em></div></div>
          <div class="field"><label for="cAllow">only these wallets (one per line, empty = anyone)</label><div class="inp" style="height:auto;padding:10px 14px"><textarea id="cAllow" rows="3" style="width:100%;background:none;border:0;outline:0;resize:vertical;font:500 13px/1.5 JB"></textarea></div></div>
          <p class="msg" id="cMsg">checked before anything is proved, like the kit.</p>
        </div>
        <p class="msg" id="fMsg"></p>
      </div></div>
    <div class="log"><h3>what it did</h3><div id="log"><div class="l"><span>nothing yet</span></div></div></div>
  </div>
</div></section>
</main>
'''
page('console', '/console', 'nfa · console', 'give an agent a private wallet on Solana Privacy Rings: its key lives in this tab, and it pays in private under your rules.', CONSOLE, 'console')

# ------------------------------------------------------------------ docs
def pre(code):
    return f'<pre><button type="button" data-copy>copy</button><code>{html.escape(code)}</code></pre>'


MCPJ = '''{
  "mcpServers": {
    "nfa": {
      "command": "node",
      "args": ["/absolute/path/to/nfa-kit/mcp.mjs"],
      "env": {
        "NFA_AGENT_KEY": "the agent's key",
        "HELIUS_API_KEY": "your helius key",
        "NFA_MAX_PER_PAY": "0.05",
        "NFA_DAILY_CAP": "0.5"
      }
    }
  }
}'''
NODE = '''import { createAgent } from './nfa.mjs';

const agent = await createAgent({
  seed: process.env.NFA_AGENT_KEY,
  heliusApiKey: process.env.HELIUS_API_KEY,
  rules: { maxPerPaySol: '0.05', dailySol: '0.5', allow: [DATA_AGENT] },
});

console.log(agent.address, agent.privateAddress);
await agent.register();                         // public, once
await agent.shield({ sol: '0.2' });             // public in, private from here on
await agent.pay({ to: DATA_AGENT, sol: '0.01' }); // hidden: the coin and the amount
await agent.payMany({ payments: [{ to: A, sol: '0.01' }, { to: B, sol: '0.002' }] });
await agent.withdraw({ to: OWNER, sol: '0.05' }); // public out
console.log(await agent.sync());                // [{ mint, amount }], only its keys read it'''
DOCS = f'''
<main class="b-night" style="min-height:100svh">
<section class="phead"><div class="wrap">
  {eb('nfa', 'docs')}
  <h1 class="split">give your agent a private wallet.</h1>
  <p class="lead rv d1">the kit is two files: a node module and an MCP server, on helius's privacy rings SDK. everything here runs on your machine.</p>
  <div class="cta" style="display:flex;gap:12px;flex-wrap:wrap;margin-top:26px"><a class="btn btn-w" href="/nfa-kit.zip" download>download the kit <span class="ar">↓</span></a><a class="btn btn-o" href="/kit/nfa.mjs" target="_blank">read nfa.mjs</a><a class="btn btn-o" href="/kit/mcp.mjs" target="_blank">read mcp.mjs</a></div>
</div></section>
<section><div class="wrap docs">
  <nav class="toc" id="toc"><a href="#how">how it works</a><a href="#install">install</a><a href="#keys">keys</a><a href="#mcp">MCP</a><a href="#tools">tools</a><a href="#node">node</a><a href="#rules">rules</a><a href="#seen">what's public</a><a href="#console">the console</a><a href="#limits">limits</a></nav>
  <article class="doc">
    <h2 id="how">how it works</h2>
    <p>solana privacy rings is a shielded pool on solana, by helius. inside it, balances are encrypted notes and transfers carry zero-knowledge proofs instead of amounts. the default ring hides the coin and the amount; wallets stay visible.</p>
    <p>nfa takes the agent's own ed25519 key and derives its private keys from it, the same way a wallet app does from a signature, so the same key always lands on the same private address. the agent pays its own fees with that key, and every private payment is checked against your rules before the SDK proves it.</p>
    <h2 id="install">install</h2>
    <p>node 24 or newer. unzip the kit, then:</p>{pre('cd nfa-kit\nnpm install')}
    <h2 id="keys">keys</h2>
    <table><tr><th>variable</th><th>what it is</th></tr>
      <tr><td><b>NFA_AGENT_KEY</b></td><td>the agent's key: a 32-byte seed or a 64-byte secret key, as base58, hex or a solana CLI JSON array. make one for the agent; don't reuse your main wallet.</td></tr>
      <tr><td><b>HELIUS_API_KEY</b></td><td>from dashboard.helius.dev. helius serves the solana RPC, and the ring's indexer and prover at <code>/v1/spr</code>; the SDK routes both from the keyed RPC URL by itself.</td></tr>
      <tr><td><b>NFA_RPC_URL</b> <b>NFA_INDEXER_URL</b> <b>NFA_PROVER_URL</b></td><td>optional overrides for other endpoints on the same network.</td></tr></table>
    <h2 id="mcp">MCP</h2>
    <p>add this to your MCP host's config (claude desktop, claude code, cursor and others), with the absolute path to <code>mcp.mjs</code>:</p>{pre(MCPJ)}
    <h2 id="tools">tools</h2>
    <table><tr><th>tool</th><th>what it does</th><th>public</th></tr>
      <tr><td><b>nfa_whoami</b></td><td>its wallet, its private address, whether it's registered, its public SOL and its rules.</td><td>reads only</td></tr>
      <tr><td><b>nfa_balance</b></td><td>syncs with the ring and returns its private balance per mint, in base units.</td><td>reads only</td></tr>
      <tr><td><b>nfa_register</b></td><td>publishes its private address once, so others can pay it privately.</td><td>yes</td></tr>
      <tr><td><b>nfa_shield</b> <code>sol</code></td><td>moves SOL from its public wallet into its private balance.</td><td>the amount in</td></tr>
      <tr><td><b>nfa_pay</b> <code>to</code> <code>sol</code></td><td>a private payment to a registered wallet.</td><td>both wallets</td></tr>
      <tr><td><b>nfa_withdraw</b> <code>to</code> <code>sol</code></td><td>private back to any public wallet.</td><td>the amount out</td></tr></table>
    <h2 id="node">node</h2>{pre(NODE)}
    <p><code>shield</code> also takes a token: <code>{{ mint, amount, tokenAccount, token2022 }}</code>, with <code>amount</code> in base units. <code>pay</code>, <code>payMany</code> and <code>withdraw</code> take <code>mint</code> and <code>amount</code> the same way.</p>
    <h2 id="rules">rules</h2>
    <p>every payment and withdrawal is checked twice: up front, before any network call, and again in the SDK's approval hook, which sees the exact intent before anything is proved. a payment that breaks a rule is never signed.</p>
    <table><tr><th>rule</th><th>env</th><th>node</th></tr>
      <tr><td>most per payment</td><td><b>NFA_MAX_PER_PAY</b></td><td><code>maxPerPaySol</code></td></tr>
      <tr><td>most per UTC day</td><td><b>NFA_DAILY_CAP</b></td><td><code>dailySol</code></td></tr>
      <tr><td>only these wallets</td><td><b>NFA_ALLOW</b> (comma-separated)</td><td><code>allow</code></td></tr></table>
    <div class="callout"><p>the daily cap is kept in the process's memory. a restarted server starts the day at zero, so pair it with a per-payment cap.</p></div>
    <h2 id="seen">what's public</h2>
    <table><tr><th></th><th>public</th><th>not for anyone</th></tr>
      <tr><td>register</td><td>the wallet and its private address</td><td>any balance</td></tr>
      <tr><td>shield</td><td>the wallet, the coin and the amount going in</td><td>what it holds afterwards</td></tr>
      <tr><td>pay</td><td>both wallets, and that a payment happened</td><td>the coin and the amount</td></tr>
      <tr><td>withdraw</td><td>the recipient and the amount coming out</td><td>what stays inside</td></tr></table>
    <h2 id="console">the console</h2>
    <p>the <a href="/console">console</a> does the same in a browser tab: it makes or imports an agent key, derives its private address with the real SDK, lets you fund it from your wallet, and then the agent signs its own register, shield, pay and withdraw. the key lives in that browser; export it to move the agent to the kit.</p>
    <h2 id="limits">limits</h2>
    <ul><li>privacy rings are in beta. start small.</li><li>wallets stay public, and so do the edges: amounts going in and out. vary amounts and timing.</li><li>the ring's services need a helius API key. this site relays them with its own; your kit uses yours.</li><li>the kit has been tested for keys, derivation, rules and its MCP tools. it hasn't sent a mainnet transaction yet.</li><li>nfa is not made by helius and is not a helius product.</li></ul>
  </article>
</div></section>
</main>
'''
page('docs', '/docs', 'nfa · docs', 'the nfa kit: a node module and an MCP server that give any agent a private wallet on Solana Privacy Rings.', DOCS, 'docs')

# ------------------------------------------------------------------ 404
NF = f'''
<main class="b-night"><section class="nf"><div>
  <div class="agentbox" id="nfAgent" style="margin:0 auto"><img src="/assets/img/agent.webp" alt="" width="1100" height="1100"><canvas class="face" width="420" height="286" data-say="404"></canvas></div>
  <h1 class="split">this page is not for anyone.</h1>
  <p class="lead" style="margin:16px auto 0;text-align:center">or it never existed. either way, the agent won't say.</p>
  <div style="display:flex;justify-content:center;gap:12px;margin-top:28px;flex-wrap:wrap"><a class="btn btn-w" href="/">home</a><a class="btn btn-o" href="/console">console</a></div>
</div></section></main>
'''
page('404', '/404', 'nfa · not found', DESC, NF, 'docs')
print('built', len(G), 'glyphs')
