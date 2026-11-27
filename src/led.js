// the nfa dot-matrix: a 5×7 font drawn as dots, for the wordmark (SVG) and the agent's face (canvas)
const G = {
  a: ['.....', '.....', '.XXX.', '....X', '.XXXX', 'X...X', '.XXXX'], b: ['X....', 'X....', 'X.XX.', 'XX..X', 'X...X', 'X...X', 'XXXX.'],
  c: ['.....', '.....', '.XXX.', 'X....', 'X....', 'X...X', '.XXX.'], d: ['....X', '....X', '.XX.X', 'X..XX', 'X...X', 'X...X', '.XXXX'],
  e: ['.....', '.....', '.XXX.', 'X...X', 'XXXXX', 'X....', '.XXX.'], f: ['..XXX', '.X...', '.X...', 'XXXX.', '.X...', '.X...', '.X...'],
  g: ['.....', '.XXXX', 'X...X', 'X...X', '.XXXX', '....X', '.XXX.'], h: ['X....', 'X....', 'X.XX.', 'XX..X', 'X...X', 'X...X', 'X...X'],
  i: ['..X..', '.....', '.XX..', '..X..', '..X..', '..X..', '.XXX.'], j: ['...X.', '.....', '..XX.', '...X.', '...X.', 'X..X.', '.XX..'],
  k: ['X....', 'X....', 'X..X.', 'X.X..', 'XX...', 'X.X..', 'X..X.'], l: ['.XX..', '..X..', '..X..', '..X..', '..X..', '..X..', '.XXX.'],
  m: ['.....', '.....', 'XX.X.', 'X.X.X', 'X.X.X', 'X...X', 'X...X'], n: ['.....', '.....', 'X.XX.', 'XX..X', 'X...X', 'X...X', 'X...X'],
  o: ['.....', '.....', '.XXX.', 'X...X', 'X...X', 'X...X', '.XXX.'], p: ['.....', '.....', 'XXXX.', 'X...X', 'XXXX.', 'X....', 'X....'],
  q: ['.....', '.....', '.XX.X', 'X..XX', '.XXXX', '....X', '....X'], r: ['.....', '.....', 'X.XX.', 'XX..X', 'X....', 'X....', 'X....'],
  s: ['.....', '.....', '.XXX.', 'X....', '.XXX.', '....X', 'XXXX.'], t: ['.X...', '.X...', 'XXX..', '.X...', '.X...', '.X..X', '..XX.'],
  u: ['.....', '.....', 'X...X', 'X...X', 'X...X', 'X..XX', '.XX.X'], v: ['.....', '.....', 'X...X', 'X...X', 'X...X', '.X.X.', '..X..'],
  w: ['.....', '.....', 'X...X', 'X...X', 'X.X.X', 'X.X.X', '.X.X.'], x: ['.....', '.....', 'X...X', '.X.X.', '..X..', '.X.X.', 'X...X'],
  y: ['.....', '.....', 'X...X', 'X...X', '.XXXX', '....X', '.XXX.'], z: ['.....', '.....', 'XXXXX', '...X.', '..X..', '.X...', 'XXXXX'],
  0: ['.XXX.', 'X...X', 'X..XX', 'X.X.X', 'XX..X', 'X...X', '.XXX.'], 1: ['..X..', '.XX..', '..X..', '..X..', '..X..', '..X..', '.XXX.'],
  2: ['.XXX.', 'X...X', '....X', '...X.', '..X..', '.X...', 'XXXXX'], 3: ['XXXXX', '...X.', '..X..', '...X.', '....X', 'X...X', '.XXX.'],
  4: ['...X.', '..XX.', '.X.X.', 'X..X.', 'XXXXX', '...X.', '...X.'], 5: ['XXXXX', 'X....', 'XXXX.', '....X', '....X', 'X...X', '.XXX.'],
  6: ['..XX.', '.X...', 'X....', 'XXXX.', 'X...X', 'X...X', '.XXX.'], 7: ['XXXXX', '....X', '...X.', '..X..', '.X...', '.X...', '.X...'],
  8: ['.XXX.', 'X...X', 'X...X', '.XXX.', 'X...X', 'X...X', '.XXX.'], 9: ['.XXX.', 'X...X', 'X...X', '.XXXX', '....X', '...X.', '.XX..'],
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'], '.': ['.....', '.....', '.....', '.....', '.....', '.....', '..X..'],
  '_': ['.....', '.....', '.....', '.....', '.....', '.....', 'XXXXX'], '-': ['.....', '.....', '.....', '.XXX.', '.....', '.....', '.....'],
  '?': ['.XXX.', 'X...X', '....X', '...X.', '..X..', '.....', '..X..'], '!': ['..X..', '..X..', '..X..', '..X..', '..X..', '.....', '..X..'],
  ':': ['.....', '..X..', '.....', '.....', '.....', '..X..', '.....'], '$': ['..X..', '.XXXX', 'X.X..', '.XXX.', '..X.X', 'XXXX.', '..X..'],
};
const glyph = ch => G[ch] || G[String(ch).toLowerCase()] || G['?'];

/** the lit cells of a line of text: [{x, y}] on a grid where each glyph is 5 wide plus a 1-cell gap */
export function cells(text) {
  const out = []; [...String(text)].forEach((ch, i) => glyph(ch).forEach((row, y) => [...row].forEach((v, x) => { if (v === 'X') out.push({ x: i * 6 + x, y }); })));
  return { cells: out, w: Math.max(1, String(text).length * 6 - 1), h: 7 };
}

/** an inline SVG of the text in dots; `off` draws the unlit dots too, `pad` adds unlit cells around it */
export function ledSVG(text, { pitch = 10, r = 0.42, on = 'currentColor', off = null, pad = 0, extra = '', label = text } = {}) {
  const { cells: c, w, h } = cells(text), W = w + pad * 2, H = h + pad * 2, lit = new Set(c.map(p => (p.x + pad) + ',' + (p.y + pad)));
  let dots = '';
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const L = lit.has(x + ',' + y); if (!L && !off) continue;
    dots += `<circle cx="${(x + 0.5) * pitch}" cy="${(y + 0.5) * pitch}" r="${(L ? r : r * 0.74) * pitch}"${L ? '' : ` fill="${off}"`}/>`;
  }
  return `<svg class="led" viewBox="0 0 ${W * pitch} ${H * pitch}" width="${W * pitch}" height="${H * pitch}" fill="${on}" role="img" aria-label="${String(label).replace(/"/g, '')}" ${extra}>${dots}</svg>`;
}

/** draws text as a lit dot grid onto a canvas: unlit dots dim, lit ones bright; `lit` overrides with a set of "x,y" */
export function ledCanvas(g, text, { cols = 21, rows = 11, on = '#fff', off = '#16181f', bg = '#000', lit = null } = {}) {
  const W = g.canvas.width, H = g.canvas.height; g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const p = Math.min(W / cols, H / rows), ox = (W - cols * p) / 2, oy = (H - rows * p) / 2;
  let L = lit;
  if (!L) { const { cells: c, w } = cells(text), x0 = Math.floor((cols - w) / 2), y0 = Math.floor((rows - 7) / 2); L = new Set(c.map(q => (q.x + x0) + ',' + (q.y + y0))); }
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const o = L.has(x + ',' + y); g.fillStyle = o ? on : off;
    g.beginPath(); g.arc(ox + (x + 0.5) * p, oy + (y + 0.5) * p, p * (o ? 0.42 : 0.33), 0, Math.PI * 2); g.fill();
  }
}
