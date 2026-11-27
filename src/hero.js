// the home hero, live: suited agents walk out of a ring of light at night, toward you. their faces say nfa.
// three.js, one canvas, paused when off screen; bloom only on bigger screens; a still frame with reduced motion.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ledCanvas, cells } from './led.js';

export function hero(canvas, { reduced = false, onReady } = {}) {
  const small = innerWidth < 760, lowPower = small || (navigator.hardwareConcurrency || 8) <= 4;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowPower, powerPreference: 'high-performance' }); } catch (e) { return null; }
  const DPR = Math.min(devicePixelRatio || 1, small ? 1.5 : 1.75);
  renderer.setPixelRatio(DPR);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = !lowPower; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

  const scene = new THREE.Scene();
  const sky = document.createElement('canvas'); sky.width = 16; sky.height = 256; const sg = sky.getContext('2d');
  const gr = sg.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#04061c'); gr.addColorStop(0.55, '#0a1150'); gr.addColorStop(1, '#16208a');
  sg.fillStyle = gr; sg.fillRect(0, 0, 16, 256);
  const skyTex = new THREE.CanvasTexture(sky); skyTex.colorSpace = THREE.SRGBColorSpace; scene.background = skyTex;
  scene.fog = new THREE.FogExp2(0x0b1258, 0.011);

  const mat = (color, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.6, metalness: 0 }, o));
  const M = {
    bone: mat(0xE9E3D5, { roughness: 0.5 }), glass: mat(0x060708, { roughness: 0.35 }), metal: mat(0x2C2F36, { roughness: 0.42 }),
    ink: mat(0x1b1c22, { roughness: 0.82 }), shirt: mat(0xF2F0EA, { roughness: 0.72 }), lapel: mat(0x0D0E11, { roughness: 0.28 }), tie: mat(0x0B0C0F, { roughness: 0.38 }),
    shoe: mat(0x0a0a0c, { roughness: 0.22, metalness: 0.1 }), red: mat(0xFF3B2F, { emissive: 0xFF3B2F, emissiveIntensity: 2.2, roughness: 0.3 }),
  };
  const rr = (w, h, r) => { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; };
  const flat = (shape, w, h) => { const g = new THREE.ShapeGeometry(shape, 12), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5); uv.needsUpdate = true; return g; };
  const poly = (pts, z, m) => { const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]); pts.slice(1).forEach(q => s.lineTo(q[0], q[1])); s.closePath(); const o = new THREE.Mesh(new THREE.ShapeGeometry(s), m); o.position.z = z; return o; };

  // one face texture per agent, redrawn only when its text changes
  function makeFace(text) {
    const c = document.createElement('canvas'); c.width = 420; c.height = 286; const g = c.getContext('2d');
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const set = (t, lit) => { ledCanvas(g, t, { cols: 21, rows: 11, off: '#141821', bg: '#000', lit }); tex.needsUpdate = true; };
    set(text);
    return { tex, set };
  }
  // shared geometry
  const GEO = {
    head: new RoundedBoxGeometry(1.74, 1.32, 1.36, 6, 0.27), bez: new RoundedBoxGeometry(1.48, 1.04, 0.14, 4, 0.15), scr: flat(rr(1.38, 0.94, 0.12), 1.38, 0.94),
    ear: new THREE.CylinderGeometry(0.24, 0.24, 0.16, 32), cap: new THREE.CylinderGeometry(0.13, 0.13, 0.07, 24), ab: new THREE.CylinderGeometry(0.1, 0.12, 0.07, 20),
    stem: new THREE.CylinderGeometry(0.028, 0.028, 0.44, 10), bulb: new THREE.SphereGeometry(0.085, 20, 10), neck: new THREE.CylinderGeometry(0.27, 0.3, 0.36, 28), col: new THREE.CylinderGeometry(0.335, 0.36, 0.13, 32),
    sleeve: new THREE.CapsuleGeometry(0.27, 1.6, 6, 16), cuff: new THREE.CylinderGeometry(0.23, 0.23, 0.12, 20), hand: new RoundedBoxGeometry(0.36, 0.44, 0.32, 3, 0.12),
    leg: new THREE.CapsuleGeometry(0.37, 2.15, 6, 16), shoe: new RoundedBoxGeometry(0.64, 0.34, 1.08, 3, 0.14),
  };
  const ts = new THREE.Shape();
  ts.moveTo(-0.42, 0.66); ts.quadraticCurveTo(-0.95, 0.63, -1.22, 0.44); ts.quadraticCurveTo(-1.42, 0.3, -1.42, 0.0);
  ts.quadraticCurveTo(-1.32, -0.9, -1.12, -1.25); ts.lineTo(-1.2, -2.15); ts.lineTo(1.2, -2.15); ts.lineTo(1.12, -1.25);
  ts.quadraticCurveTo(1.32, -0.9, 1.42, 0.0); ts.quadraticCurveTo(1.42, 0.3, 1.22, 0.44); ts.quadraticCurveTo(0.95, 0.63, 0.42, 0.66); ts.closePath();
  GEO.torso = new THREE.ExtrudeGeometry(ts, { depth: 0.8, bevelEnabled: true, bevelThickness: 0.24, bevelSize: 0.18, bevelSegments: 6, curveSegments: 18 }); GEO.torso.translate(0, 0, -0.56);

  function agent(faceText) {
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const head = new THREE.Group(); head.position.set(0, 1.64, 0.02); body.add(head);
    head.add(new THREE.Mesh(GEO.head, M.bone));
    const bez = new THREE.Mesh(GEO.bez, M.glass); bez.position.z = 0.66; head.add(bez);
    const f = makeFace(faceText);
    const scr = new THREE.Mesh(GEO.scr, new THREE.MeshStandardMaterial({ color: 0x030304, roughness: 0.22, emissive: 0xffffff, emissiveMap: f.tex, emissiveIntensity: 2.1 })); scr.position.z = 0.731; head.add(scr);
    for (const s of [-1, 1]) { const e = new THREE.Mesh(GEO.ear, M.metal); e.rotation.z = Math.PI / 2; e.position.set(s * 0.92, -0.04, 0); head.add(e); const c = new THREE.Mesh(GEO.cap, M.bone); c.rotation.z = Math.PI / 2; c.position.set(s * 1.02, -0.04, 0); head.add(c); }
    const ab = new THREE.Mesh(GEO.ab, M.metal); ab.position.set(0.44, 0.68, 0); head.add(ab);
    const st = new THREE.Mesh(GEO.stem, M.metal); st.position.set(0.44, 0.9, 0); head.add(st);
    const bl = new THREE.Mesh(GEO.bulb, M.red); bl.position.set(0.44, 1.15, 0); head.add(bl);
    const neck = new THREE.Mesh(GEO.neck, M.metal); neck.position.set(0, 0.86, -0.04); body.add(neck);
    const col = new THREE.Mesh(GEO.col, M.shirt); col.position.set(0, 0.71, -0.04); body.add(col);
    body.add(new THREE.Mesh(GEO.torso, M.ink));
    const Z = 0.48;
    body.add(poly([[-0.48, 0.66], [-0.66, 0.66], [-0.08, -0.74], [0, -0.66]], Z + 0.001, M.lapel), poly([[0.48, 0.66], [0.66, 0.66], [0.08, -0.74], [0, -0.66]], Z + 0.001, M.lapel), poly([[-0.48, 0.66], [0.48, 0.66], [0, -0.66]], Z + 0.002, M.shirt));
    body.add(poly([[-0.07, 0.6], [-0.36, 0.66], [-0.17, 0.4]], Z + 0.004, M.shirt), poly([[0.07, 0.6], [0.36, 0.66], [0.17, 0.4]], Z + 0.004, M.shirt));
    body.add(poly([[-0.095, 0.62], [0.095, 0.62], [0.065, 0.46], [-0.065, 0.46]], Z + 0.006, M.tie), poly([[-0.065, 0.46], [0.065, 0.46], [0.13, -0.34], [0, -0.5], [-0.13, -0.34]], Z + 0.005, M.tie));
    body.add(poly([[0.66, 0.0], [0.94, 0.0], [0.94, 0.075], [0.66, 0.075]], Z + 0.003, M.shirt));
    const arms = [], legs = [];
    for (const s of [-1, 1]) {
      const sh = new THREE.Group(); sh.position.set(s * 1.5, 0.12, -0.12); body.add(sh);
      const sl = new THREE.Mesh(GEO.sleeve, M.ink); sl.position.y = -0.98; sh.add(sl);
      const cf = new THREE.Mesh(GEO.cuff, M.shirt); cf.position.y = -1.92; sh.add(cf);
      const hd = new THREE.Mesh(GEO.hand, M.bone); hd.position.y = -2.22; sh.add(hd);
      sh.rotation.z = s * 0.07; arms.push(sh);
      const hip = new THREE.Group(); hip.position.set(s * 0.56, -2.0, -0.08); body.add(hip);
      const lg = new THREE.Mesh(GEO.leg, M.ink); lg.position.y = -1.3; hip.add(lg);
      const sho = new THREE.Mesh(GEO.shoe, M.shoe); sho.position.set(0, -2.66, 0.2); hip.add(sho);
      legs.push({ hip, sho });
    }
    g.traverse(m => { if (m.isMesh) { m.castShadow = !lowPower; m.receiveShadow = !lowPower; } });
    return { g, body, head, arms, legs, face: f, bulb: bl };
  }

  // floor, ring, portal glow, dust
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: 0x050818, roughness: 0.6, metalness: 0.15 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = !lowPower; scene.add(ground);
  const RC = new THREE.Vector3(8.0, 6.3, -15), RR = 7.4, N = small ? 180 : 260;
  const ring = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), N * 2);
  const mm = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), col = new THREE.Color(); let k = 0; const ang = [];
  const rpos = [], rsz = [];
  for (const [r, size, off] of [[RR, lowPower ? 0.11 : 0.085, 0], [RR - 0.32, lowPower ? 0.085 : 0.065, 0.5]]) for (let i = 0; i < N; i++) { const a = (i + off) / N * Math.PI * 2; ang.push(a); const v = new THREE.Vector3(RC.x + Math.cos(a) * r, RC.y + Math.sin(a) * r, RC.z); rpos.push(v); rsz.push(size); sc.setScalar(size); mm.compose(v, q, sc); ring.setMatrixAt(k, mm); ring.setColorAt(k, col.setScalar(3.2)); k++; }
  scene.add(ring);
  const pc = document.createElement('canvas'); pc.width = pc.height = 128; const pg = pc.getContext('2d'); const rg = pg.createRadialGradient(64, 64, 0, 64, 64, 64);
  rg.addColorStop(0, 'rgba(150,170,255,0.55)'); rg.addColorStop(0.6, 'rgba(90,110,255,0.22)'); rg.addColorStop(0.96, 'rgba(70,90,255,0.10)'); rg.addColorStop(1, 'rgba(70,90,255,0)'); pg.fillStyle = rg; pg.fillRect(0, 0, 128, 128);
  const ptex = new THREE.CanvasTexture(pc); ptex.colorSpace = THREE.SRGBColorSpace;
  const portal = new THREE.Mesh(new THREE.CircleGeometry(RR - 0.4, 64), new THREE.MeshBasicMaterial({ map: ptex, transparent: true, depthWrite: false, opacity: 0.9, blending: THREE.AdditiveBlending, fog: false }));
  portal.position.copy(RC).add(new THREE.Vector3(0, 0, -0.2)); scene.add(portal);
  const DN = small ? 120 : 240, dust = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 5, 4), new THREE.MeshBasicMaterial({ color: 0xc9d3ff, transparent: true, opacity: 0.55 }), DN), dp = [];
  for (let i = 0; i < DN; i++) dp.push({ p: new THREE.Vector3(-6 + rnd() * 26, 0.3 + rnd() * 11, -16 + rnd() * 24), s: 0.02 + rnd() * 0.035, w: rnd() * 6.28 });
  scene.add(dust);

  // light
  scene.add(new THREE.HemisphereLight(0x8090ff, 0x060818, 0.5));
  const back = new THREE.DirectionalLight(0xc8d2ff, 2.2); back.position.set(RC.x - 1, RC.y + 2, RC.z - 4); back.target.position.set(4, 2, 6);
  back.castShadow = !lowPower; back.shadow.mapSize.set(1024, 1024); Object.assign(back.shadow.camera, { left: -16, right: 16, top: 14, bottom: -6, near: 1, far: 60 }); back.shadow.bias = -0.0006; back.shadow.normalBias = 0.03;
  scene.add(back, back.target);
  const front = new THREE.DirectionalLight(0x9aa8ff, 1.8); front.position.set(-6, 7, 20); front.target.position.set(5, 3, 0); scene.add(front, front.target);

  // the crew
  const F = small ? [[5.6, 1.4, 0.0], [3.0, -1.6, 0.1], [8.4, -1.2, -0.2]] : [[8.4, 4.2, -0.12], [5.3, -0.4, 0.1], [3.2, -5.2, 0.14], [14.6, -2.2, -0.3], [11.4, -7.5, -0.2]];
  const crew = F.map(([x, z, ry], i) => { const a = agent('nfa'); a.g.position.set(x, 0, z); a.g.rotation.y = ry * 0.5; a.head.rotation.y = a.hry = ry * 0.6; a.phase = i * 1.7; a.speed = 3.6 + (i % 3) * 0.25; scene.add(a.g); return a; });
  const lead = crew[0];
  crew.forEach(a => { a.z0 = a.g.position.z; });

  // the entrance: the ring draws itself from the top, clockwise, and the crew walks out of the dark
  const INTRO = 3.2; let introDone = false;
  const eOut = u => 1 - Math.pow(1 - u, 3), eBack = u => { const s = 1.9; return 1 + (s + 1) * Math.pow(u - 1, 3) + s * Math.pow(u - 1, 2); };
  function intro(t) {
    const done = t >= INTRO;
    for (let i = 0; i < rpos.length; i++) {
      const a = ang[i], d = (((Math.PI / 2 - a) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) / (Math.PI * 2), u = done ? 1 : Math.min(1, Math.max(0, (t - 0.15 - d * 1.5) / 0.45));
      sc.setScalar(rsz[i] * (u <= 0 ? 0.0001 : eBack(u))); mm.compose(rpos[i], q, sc); ring.setMatrixAt(i, mm);
    }
    ring.instanceMatrix.needsUpdate = true;
    portal.material.opacity = 0.9 * (done ? 1 : eOut(Math.min(1, Math.max(0, (t - 0.4) / 1.6))));
    crew.forEach((a, i) => { const u = done ? 1 : eOut(Math.min(1, Math.max(0, (t - i * 0.12) / 2.8))); a.g.position.z = a.z0 - (1 - u) * 11; });
    if (done) introDone = true;
  }

  const cam = new THREE.PerspectiveCamera(small ? 40 : 30, 1, 0.1, 300);
  const C0 = small ? { p: new THREE.Vector3(5.4, 3.0, 27), l: new THREE.Vector3(5.8, 4.4, 0) } : { p: new THREE.Vector3(-1.2, 2.2, 25.5), l: new THREE.Vector3(6.2, 5.0, 0) };
  let composer = null;
  if (!lowPower) { composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, cam)); composer.addPass(new UnrealBloomPass(new THREE.Vector2(512, 256), 0.4, 0.45, 0.9)); composer.addPass(new OutputPass()); }
  // the fly-through: scrolling past the hero carries the camera up over the crew and through the ring
  const PATH = new THREE.CatmullRomCurve3(small
    ? [C0.p.clone(), new THREE.Vector3(6.2, 7.2, 21), new THREE.Vector3(7.4, 10.4, 11), new THREE.Vector3(RC.x, RC.y + 2.4, 4), new THREE.Vector3(RC.x, RC.y, -26)]
    : [C0.p.clone(), new THREE.Vector3(3.5, 7.5, 19), new THREE.Vector3(6.6, 10.8, 10), new THREE.Vector3(RC.x, RC.y + 2.4, 4), new THREE.Vector3(RC.x, RC.y, -26)]);
  const LOOK_END = new THREE.Vector3(RC.x, RC.y, -42), look = new THREE.Vector3();
  let fly = 0, flyS = 0, W = 1, H = 1;
  function lens() {
    const k = flyS * flyS * (3 - 2 * flyS);
    // keep the crew right of the copy on wide screens (a tilt-shift lens); straighten out as the copy leaves
    if (!small) cam.setViewOffset(W, H, -0.275 * W * (1 - k), 0, W, H); else cam.setViewOffset(W, H, 0, 0.2 * H * (1 - k), W, H);
    cam.fov = (small ? 40 : 30) + k * 16; cam.updateProjectionMatrix();
  }
  function size() {
    W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight;
    renderer.setSize(W, H, false); cam.aspect = W / H; lens();
    if (composer) { composer.setPixelRatio(DPR); composer.setSize(W, H); }
  }
  size(); addEventListener('resize', size);

  // walking, in place: legs, arms, bob, the floor's dust streaming past
  const L = 2.66;
  function pose(a, t) {
    const ph = t * a.speed + a.phase, th = Math.sin(ph) * 0.36;
    a.legs[0].hip.rotation.x = th; a.legs[1].hip.rotation.x = -th;
    a.legs[0].sho.rotation.x = -th * 0.8; a.legs[1].sho.rotation.x = th * 0.8;
    a.arms[0].rotation.x = -th * 0.85; a.arms[1].rotation.x = th * 0.85;
    a.body.position.y = 2.0 + Math.cos(th) * L + 0.17 + Math.abs(Math.cos(ph)) * 0.03;
    a.body.rotation.x = -0.05; a.body.rotation.z = Math.sin(ph) * 0.012; a.head.rotation.z = Math.sin(ph + 0.6) * 0.025;
  }
  let mx = 0, my = 0, tx = 0, ty = 0;
  addEventListener('pointermove', e => { tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5; }, { passive: true });

  // the lead's face sometimes thinks, then answers
  const ANS = ['nfa', '...', 'nfa', '?', 'nfa', 'shh', 'nfa'];
  let nextSay = 2.5, sayI = 0;
  const clock = new THREE.Clock(); let t = 0, raf = 0, running = false, visible = true, lastDraw = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (now - lastDraw < (lowPower ? 33 : 16)) return; lastDraw = now;
    const dt = Math.min(0.05, clock.getDelta()); t += dt;
    crew.forEach(a => pose(a, t));
    if (!introDone) intro(t);
    for (let i = 0; i < DN; i++) { const d = dp[i]; d.p.z += dt * 1.6; d.p.y += Math.sin(t * 0.6 + d.w) * dt * 0.08; if (d.p.z > 9) d.p.z -= 25; sc.setScalar(d.s); mm.compose(d.p, q, sc); dust.setMatrixAt(i, mm); }
    dust.instanceMatrix.needsUpdate = true;
    const sweep = (t * 0.7) % (Math.PI * 2);
    for (let i = 0; i < ang.length; i++) { const d = Math.abs(((ang[i] - sweep + Math.PI * 3) % (Math.PI * 2)) - Math.PI); ring.setColorAt(i, col.setScalar(2.2 + Math.max(0, 1 - d / 0.5) * 3.5)); }
    ring.instanceColor.needsUpdate = true;
    crew.forEach((a, i) => { a.bulb.material.emissiveIntensity = 1.4 + Math.max(0, Math.sin(t * 2.4 + i)) * 2.2; });
    if (t > nextSay) { sayI = (sayI + 1) % ANS.length; lead.face.set(ANS[sayI]); nextSay = t + (ANS[sayI] === 'nfa' ? 3.2 : 0.9); }
    mx += (tx - mx) * 0.04; my += (ty - my) * 0.04;
    crew.forEach((a, i) => { a.head.rotation.y = a.hry + mx * (0.95 - i * 0.1); a.head.rotation.x = my * 0.38 - 0.02; });
    flyS += (fly - flyS) * 0.14; if (Math.abs(fly - flyS) < 1e-4) flyS = fly; lens();
    const e = flyS * flyS * (3 - 2 * flyS), keep = 1 - e;
    PATH.getPoint(e, cam.position); cam.position.x += mx * 1.4 * keep; cam.position.y -= my * 0.8 * keep;
    look.copy(C0.l).lerp(LOOK_END, Math.min(1, e * 1.2)); look.x += mx * 0.6 * keep; look.y -= my * 0.3 * keep; cam.lookAt(look);
    composer ? composer.render(dt) : renderer.render(scene, cam);
  }
  const start = () => { if (running || reduced) return; running = true; clock.getDelta(); raf = requestAnimationFrame(frame); };
  const stop = () => { running = false; cancelAnimationFrame(raf); };
  const io = new IntersectionObserver(es => { visible = es[0].isIntersecting; visible && !document.hidden ? start() : stop(); }); io.observe(canvas);
  document.addEventListener('visibilitychange', () => { document.hidden ? stop() : visible && start(); });
  crew.forEach(a => pose(a, 0.4)); intro(reduced ? 99 : 0); cam.position.copy(C0.p); cam.lookAt(C0.l);
  composer ? composer.render() : renderer.render(scene, cam);
  onReady && onReady();
  if (!reduced) start();
  return { stop, start, setFly(p) { fly = Math.max(0, Math.min(1, p)); if (reduced) { flyS = fly; } } };
}
