// 2026 in review — 3D particle renderer with an orbiting camera.
// Every frame is a pure function of t (seconds). Sized for phones: big type, thick lines, objects fill the frame.
const QS = new URLSearchParams(location.search);
const PORT = window.GAME_PORT ?? QS.get('fmt') === '45';  // 4:5 portrait for X/LinkedIn feeds
const W = PORT ? 1080 : 1920, H = PORT ? 1350 : 1080;
const SS = window.GAME_SS ?? +(QS.get('ss') || 1);  // supersample: draw at SSx, encoder scales down
const cv = document.getElementById('c'); cv.width = W * SS; cv.height = H * SS;
const ctx = cv.getContext('2d');

// ---------- palette & math ----------
const LIGHT = window.THEME === 'light';  // Fireworks marketing look: warm off-white -> pink -> peach, plum ink
const C = LIGHT ? {
  purple: [128, 28, 100], amber: [238, 88, 36], green: [196, 32, 120], red: [214, 28, 72],
  cyan: [222, 70, 168], white: [40, 0, 22], grey: [112, 102, 102], lime: [250, 118, 86], pink: [233, 75, 180],
} : {
  purple: [165, 135, 255], amber: [255, 186, 82], green: [70, 240, 175], red: [255, 80, 115],
  cyan: [90, 205, 255], white: [235, 240, 255], grey: [120, 128, 155], lime: [205, 255, 120], pink: [255, 120, 220],
};
const GLOW = LIGHT ? 0.45 : 1;          // big soft halos read as smudges on a light background
const BLEND = LIGHT ? 'source-over' : 'lighter';
const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const mix = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
const clamp01 = x => x < 0 ? 0 : x > 1 ? 1 : x;
const prog = (t, a, b) => clamp01((t - a) / (b - a));
const lerp = (a, b, f) => a + (b - a) * f;
const E = {
  out: t => 1 - Math.pow(1 - t, 3),
  in: t => t * t * t,
  io: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  back: t => 1 + 2.70158 * Math.pow(t - 1, 3) + 1.70158 * Math.pow(t - 1, 2),  // overshoots a little, then settles
};
const bump = (t, c, w) => Math.exp(-((t - c) ** 2) / w);
function hash(i, s = 0) { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); }
const MONO = '"SF Mono", ui-monospace, Menlo, monospace';
const SANS = '-apple-system, "SF Pro Display", "Helvetica Neue", Arial, sans-serif';

// ---------- glow sprites ----------
const sprites = {};
function sprite(c) {
  const k = (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0);
  if (sprites[k]) return sprites[k];
  const s = document.createElement('canvas'); s.width = s.height = 64;
  const g = s.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  if (LIGHT) {
    gr.addColorStop(0, rgba(mix(c, C.white, 0.25), 1)); gr.addColorStop(0.2, rgba(c, 0.9));
    gr.addColorStop(0.42, rgba(c, 0.22)); gr.addColorStop(1, rgba(c, 0));
  } else {
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.1, rgba(c, 0.95));
    gr.addColorStop(0.35, rgba(c, 0.28)); gr.addColorStop(1, rgba(c, 0));
  }
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return (sprites[k] = s);
}
function dot(g, x, y, r, c, a) {
  if (a <= 0.004 || r <= 0.2) return;
  r *= 1.15;  // a touch larger for phones
  g.globalAlpha = a > 1 ? 1 : a;
  g.drawImage(sprite(c), x - r, y - r, 2 * r, 2 * r);
  g.globalAlpha = 1;
}
function glowStroke(g, c, a, w) {
  if (a <= 0.004) return;
  g.lineCap = 'round'; g.lineJoin = 'round';
  if (LIGHT) {  // crisp ink lines with a faint tint halo
    g.strokeStyle = rgba(c, Math.min(1, a * 0.14)); g.lineWidth = w * 4.5; g.stroke();
    g.strokeStyle = rgba(mix(c, C.white, 0.2), Math.min(1, a * 1.4)); g.lineWidth = w * 1.65; g.stroke();
    return;
  }
  g.strokeStyle = rgba(c, a * 0.08); g.lineWidth = w * 8; g.stroke();
  g.strokeStyle = rgba(c, a * 0.22); g.lineWidth = w * 3; g.stroke();
  g.strokeStyle = rgba(mix(c, C.white, 0.3), a * 0.9); g.lineWidth = w; g.stroke();
}
function bz(p, t) {
  const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
  return [a * p[0][0] + b * p[1][0] + c * p[2][0] + d * p[3][0], a * p[0][1] + b * p[1][1] + c * p[2][1] + d * p[3][1]];
}
// 2D particle packet along a cubic curve
function burst(g, p, tl, n, travel, spreadT, c, a, spread, seed, rmax = 6) {
  if (tl < 0 || tl > travel + spreadT || a <= 0) return;
  for (let i = 0; i < n; i++) {
    const f = (tl - hash(i, seed) * spreadT) / travel;
    if (f < 0 || f > 1) continue;
    const q = bz(p, f), s = Math.sin(Math.PI * f);
    dot(g, q[0] + (hash(i, seed + 3) - .5) * spread * s, q[1] + (hash(i, seed + 1) - .5) * spread * s, 2.5 + rmax * hash(i, seed + 2), c, a * Math.pow(s, 0.6));
  }
}

// ---------- 3D camera ----------
const F3 = PORT ? 900 : 1150;  // portrait: a bit wider lens so the narrow frame still holds the scene
let CAM = null;
function setCam(c) {
  const yaw = c.yaw ?? 0, pitch = c.pitch ?? 0.35;
  CAM = { yaw, pitch, dist: c.dist ?? 14, tx: c.tx ?? 0, ty: c.ty ?? 0, tz: c.tz ?? 0, cy: (c.cy ?? 440) * H / 1080 + (PORT ? 30 : 0),
    cyw: Math.cos(yaw), syw: Math.sin(yaw), cp: Math.cos(pitch), sp: Math.sin(pitch) };
  CAM.s0 = F3 / CAM.dist;
}
// world -> [screenX, screenY, pxPerUnit, depth] (null if behind camera)
function P(x, y, z) {
  x -= CAM.tx; y -= CAM.ty; z -= CAM.tz;
  const x1 = x * CAM.cyw - z * CAM.syw, z1 = x * CAM.syw + z * CAM.cyw;
  const y2 = y * CAM.cp + z1 * CAM.sp, z2 = z1 * CAM.cp - y * CAM.sp;
  const d = z2 + CAM.dist;
  if (d < 0.4) return null;
  const s = F3 / d;
  return [W / 2 + x1 * s, CAM.cy - y2 * s, s, d];
}
const fog = d => clamp01(1.4 - 0.42 * d / CAM.dist);
const kS = q => q[2] / CAM.s0;  // size relative to the camera's focal plane
function dot3(g, x, y, z, r, c, a) { const q = P(x, y, z); if (q) dot(g, q[0], q[1], r * kS(q), c, a * fog(q[3])); return q; }
// keyframed camera: keys = [[time, {yaw, pitch, dist, tx, ty, tz}], ...], eased segment by segment
function camAt(t, keys) {
  const cur = { ...keys[0][1] };
  for (let i = 1; i < keys.length; i++) {
    const f = E.io(prog(t, keys[i - 1][0], keys[i][0]));
    if (f <= 0) break;
    for (const k in keys[i][1]) cur[k] = lerp(cur[k] ?? 0, keys[i][1][k], f);
  }
  return cur;
}
const drift = (t, c) => ({ ...c, yaw: (c.yaw ?? 0) + 0.05 * Math.sin(t * 0.33), pitch: (c.pitch ?? 0.35) + 0.02 * Math.sin(t * 0.47 + 1) });

// 3D curves
const qb = (a, m, b, f) => { const u = 1 - f; return [u * u * a[0] + 2 * u * f * m[0] + f * f * b[0], u * u * a[1] + 2 * u * f * m[1] + f * f * b[1], u * u * a[2] + 2 * u * f * m[2] + f * f * b[2]]; };
const mid = (a, b, lift) => [(a[0] + b[0]) / 2, Math.max(a[1], b[1]) + lift, (a[2] + b[2]) / 2];
function wire3(g, a, m, b, c, al, w = 1.6, from = 0, to = 1) {
  if (al <= .004 || to <= from) return;
  g.beginPath(); let st = false;
  for (let i = 0; i <= 40; i++) {
    const q = P(...qb(a, m, b, from + (to - from) * i / 40));
    if (!q) { st = false; continue; }
    st ? g.lineTo(q[0], q[1]) : (g.moveTo(q[0], q[1]), st = true);
  }
  glowStroke(g, c, al, w);
  if (to < 1) { const q = P(...qb(a, m, b, to)); if (q) dot(g, q[0], q[1], 16, c, al); }
}
// streaming particles along a 3D curve (small dynamic motes)
function stream3(g, a, m, b, t, n, speed, c, al, r = 5, seed = 1, jit = 0.18) {
  if (al <= .004) return;
  for (let i = 0; i < n; i++) {
    const f = (hash(i, seed) + t * speed * (0.8 + 0.4 * hash(i, seed + 1))) % 1;
    const p = qb(a, m, b, f), s = Math.sin(Math.PI * f);
    dot3(g, p[0] + (hash(i, seed + 2) - .5) * jit * s, p[1] + (hash(i, seed + 3) - .5) * jit * s, p[2] + (hash(i, seed + 4) - .5) * jit * s,
      r * (0.5 + hash(i, seed + 5)), c, al * Math.sqrt(s));
  }
}
// one packet along a 3D curve, tl = time since launch
function packet3(g, a, m, b, tl, n, travel, c, al, seed = 1, r = 6) {
  if (tl < 0 || tl > travel * 1.4 || al <= 0) return;
  for (let i = 0; i < n; i++) {
    const f = (tl - hash(i, seed) * travel * 0.4) / travel;
    if (f < 0 || f > 1) continue;
    const p = qb(a, m, b, E.io(f)), s = Math.sin(Math.PI * f);
    dot3(g, p[0] + (hash(i, seed + 2) - .5) * 0.35 * s, p[1] + (hash(i, seed + 3) - .5) * 0.35 * s, p[2] + (hash(i, seed + 4) - .5) * 0.35 * s,
      r * (0.4 + hash(i, seed + 5)), c, al * Math.pow(s, 0.5));
  }
}
// sparks flying out of a point, tl = time since ignition
function sparks3(g, x, y, z, tl, n, c, a, seed = 1, R = 1.6) {
  if (tl < 0 || tl > 0.9) return;
  const f = tl / 0.9;
  for (let i = 0; i < n; i++) {
    const th = hash(i, seed) * 6.2832, ph = (hash(i, seed + 1) - 0.3) * 2.6, r = R * (0.4 + 0.6 * hash(i, seed + 2)) * E.out(f);
    dot3(g, x + Math.cos(th) * Math.cos(ph) * r, y + Math.sin(ph) * r - 0.6 * f * f, z + Math.sin(th) * Math.cos(ph) * r,
      3 + 4 * hash(i, seed + 3), mix(c, C.white, 0.3), a * (1 - f));
  }
}

// ---------- 3D primitives ----------
const CUBE_E = [[0, 1], [1, 3], [3, 2], [2, 0], [4, 5], [5, 7], [7, 6], [6, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
function cube3(g, x, y, z, h, c, a, act, t, seed = 1) {
  if (a <= 0.004 || h <= 0.002) return;
  const v = [];
  for (let i = 0; i < 8; i++) { const q = P(x + (i & 1 ? h : -h), y + (i & 2 ? h : -h), z + (i & 4 ? h : -h)); if (!q) return; v.push(q); }
  const q0 = P(x, y, z), f = fog(q0[3]);
  g.beginPath(); CUBE_E.forEach(([i, j]) => { g.moveTo(v[i][0], v[i][1]); g.lineTo(v[j][0], v[j][1]); });
  glowStroke(g, c, a * f * (0.5 + 0.5 * act), 2 + 1.4 * act);
  // fine detail: 3x3 grid on the top face, corner nodes, a counter-rotating core
  g.beginPath();
  for (const u of [-1 / 3, 1 / 3]) {
    let p = P(x + u * h, y + h, z - h), q = P(x + u * h, y + h, z + h); if (p && q) { g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); }
    p = P(x - h, y + h, z + u * h); q = P(x + h, y + h, z + u * h); if (p && q) { g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); }
  }
  glowStroke(g, c, a * f * (0.16 + 0.3 * act), 0.7);
  const ih = h * 0.42, rot = t * (0.12 + 0.18 * act) * (seed % 2 ? 1 : -1) + seed, cr = Math.cos(rot), sr = Math.sin(rot), iv = [];
  for (let i = 0; i < 8; i++) { const lx = i & 1 ? ih : -ih, lz = i & 4 ? ih : -ih; iv.push(P(x + lx * cr - lz * sr, y + (i & 2 ? ih : -ih), z + lx * sr + lz * cr)); }
  if (iv.every(Boolean)) {
    g.beginPath(); CUBE_E.forEach(([i, j]) => { g.moveTo(iv[i][0], iv[i][1]); g.lineTo(iv[j][0], iv[j][1]); });
    glowStroke(g, mix(c, C.white, 0.15), a * f * (0.22 + 0.5 * act), 0.8);
    g.beginPath(); [0, 2, 4, 6].forEach(k => { g.moveTo(iv[k][0], iv[k][1]); g.lineTo(v[k][0], v[k][1]); g.moveTo(iv[k + 1][0], iv[k + 1][1]); g.lineTo(v[k + 1][0], v[k + 1][1]); });
    glowStroke(g, c, a * f * (0.07 + 0.18 * act), 0.6);
  }
  v.forEach(q => dot(g, q[0], q[1], (2.6 + 2.4 * act) * kS(q), mix(c, C.white, 0.15), a * f * (0.55 + 0.45 * act)));
  if (act > 0.02) {
    g.beginPath(); [2, 3, 7, 6].forEach((k, i) => i ? g.lineTo(v[k][0], v[k][1]) : g.moveTo(v[k][0], v[k][1])); g.closePath();
    g.fillStyle = rgba(c, a * f * 0.2 * act); g.fill();
    // energy swarm inside
    for (let i = 0; i < 16; i++) {
      const an = hash(i, seed) * 6.28 + t * (1.5 + 2 * hash(i, seed + 1)), yy = Math.sin(t * 2.3 + i * 2.1) * h * 0.8;
      const q = P(x + Math.cos(an) * h * 0.75, y + yy, z + Math.sin(an) * h * 0.75);
      if (q) dot(g, q[0], q[1], (2.5 + 3 * hash(i, seed + 2)) * kS(q), mix(c, C.white, 0.35), a * f * act);
    }
  }
  dot(g, q0[0], q0[1], h * q0[2] * (0.9 + 1.6 * act), c, a * f * (0.16 + 0.6 * act) * GLOW);
}
// router: rings of orbiting particles with drawn orbit rings, a sweeping gauge ring, a hexagonal core and spokes
function hub3(g, x, y, z, R, c, a, t, act = 0) {
  if (a <= 0.004) return;
  const q = P(x, y, z); if (!q) return;
  for (let r = 0; r < 3; r++) {
    const rr = R * (0.7 + r * 0.35), n = 40, tilt = 0.5 + r * 0.6;
    for (let i = 0; i < n; i++) {
      const an = i / n * 6.2832 + t * (0.8 - r * 0.35) * (r % 2 ? -1 : 1);
      const px = Math.cos(an) * rr, pz = Math.sin(an) * rr;
      dot3(g, x + px, y + pz * Math.sin(tilt) * 0.5, z + pz * Math.cos(tilt), 3.5, r === 1 ? C.cyan : c, a * (0.35 + 0.65 * Math.sin(i * 1.7 + t * 3) ** 2));
    }
  }
  for (let r = 0; r < 3; r++) {
    const rr = R * (0.7 + r * 0.35), tilt = 0.5 + r * 0.6;
    g.beginPath(); let st = false;
    for (let i = 0; i <= 72; i++) { const an = i / 72 * 6.2832, px = Math.cos(an) * rr, pz = Math.sin(an) * rr, p = P(x + px, y + pz * Math.sin(tilt) * 0.5, z + pz * Math.cos(tilt)); if (!p) { st = false; continue; } st ? g.lineTo(p[0], p[1]) : (g.moveTo(p[0], p[1]), st = true); }
    glowStroke(g, r === 1 ? C.cyan : c, a * 0.3, 0.8);
  }
  // outer gauge ring: tick marks that sweep around
  const gR = R * 1.75;
  g.beginPath();
  for (let i = 0; i < 48; i++) {
    const an = i / 48 * 6.2832 + t * 0.25, l = i % 4 ? 0.07 : 0.18;
    const p1 = P(x + Math.cos(an) * gR, y, z + Math.sin(an) * gR), p2 = P(x + Math.cos(an) * (gR + l), y, z + Math.sin(an) * (gR + l));
    if (p1 && p2) { g.moveTo(p1[0], p1[1]); g.lineTo(p2[0], p2[1]); }
  }
  glowStroke(g, c, a * (0.4 + 0.4 * act), 0.9);
  // hexagonal core + spokes
  g.beginPath();
  for (let i = 0; i <= 6; i++) { const an = i / 6 * 6.2832 - t * 0.6, p = P(x + Math.cos(an) * R * 0.42, y, z + Math.sin(an) * R * 0.42); if (p) i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); }
  for (let i = 0; i < 6; i++) { const an = i / 6 * 6.2832 - t * 0.6, p1 = P(x + Math.cos(an) * R * 0.42, y, z + Math.sin(an) * R * 0.42), p2 = P(x + Math.cos(an) * gR * 0.96, y, z + Math.sin(an) * gR * 0.96); if (p1 && p2) { g.moveTo(p1[0], p1[1]); g.lineTo(p2[0], p2[1]); } }
  glowStroke(g, c, a * 0.35, 0.8);
  dot(g, q[0], q[1], R * q[2] * (1.1 + 0.6 * act), c, a * (0.55 + 0.4 * act) * GLOW);
  dot(g, q[0], q[1], R * q[2] * 0.45, C.white, a * 0.8);
}
// holographic floor: grid of dots with a sweeping scan line
function floor3(g, t, y = -1.4, a = 1, span = 9, step = 1.3) {
  if (a <= 0.004) return;
  const scan = ((t * 0.18) % 1) * span * 2.4 - span * 1.2;
  for (let i = -span; i <= span; i++) for (let j = -span; j <= span; j++) {
    const x = i * step, z = j * step, rr = Math.hypot(x, z) / (span * step);
    if (rr > 1) continue;
    const lit = bump(z, scan, 1.2);
    dot3(g, x, y, z, 2.6 + 3 * lit, lit > 0.2 ? C.cyan : C.purple, a * (1 - rr) * (0.22 + 0.6 * lit));
  }
  const Rm = span * step;
  for (let ring = 0; ring < 3; ring++) {  // grid lines, faded outward in three bands
    const r0 = Rm * ring / 3, r1 = Rm * (ring + 1) / 3;
    g.beginPath();
    for (let i = -span * 2; i <= span * 2; i++) {
      const u = i * step / 2;
      for (const ax of [0, 1]) {
        for (const sgn of [-1, 1]) {
          const lo = Math.sqrt(Math.max(0, r0 * r0 - u * u)), hi = Math.sqrt(Math.max(0, r1 * r1 - u * u)); if (hi <= lo) continue;
          const pa = ax ? P(u, y, sgn * lo) : P(sgn * lo, y, u), pb = ax ? P(u, y, sgn * hi) : P(sgn * hi, y, u);
          if (pa && pb) { g.moveTo(pa[0], pa[1]); g.lineTo(pb[0], pb[1]); }
        }
      }
    }
    glowStroke(g, C.purple, a * 0.09 * (1 - ring / 3), 0.6);
  }
  for (const k of [0.36, 0.7, 1]) {
    g.beginPath();
    for (let i = 0; i <= 96; i++) { const an = i / 96 * 6.2832, p = P(Math.cos(an) * Rm * k, y, Math.sin(an) * Rm * k); if (p) i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); }
    for (let i = 0; i < 72; i++) { const an = i / 72 * 6.2832 + t * 0.05 * (k > 0.5 ? 1 : -1), l = i % 6 ? 0.12 : 0.35, p1 = P(Math.cos(an) * Rm * k, y, Math.sin(an) * Rm * k), p2 = P(Math.cos(an) * (Rm * k - l), y, Math.sin(an) * (Rm * k - l)); if (p1 && p2) { g.moveTo(p1[0], p1[1]); g.lineTo(p2[0], p2[1]); } }
    glowStroke(g, C.purple, a * 0.16 * (1.2 - k), 0.7);
  }
  // scan line, fading out toward the rim like the dots do
  if (Math.abs(scan) < Rm * 0.85) { const hx = Math.sqrt(Rm * Rm * 0.72 - Math.min(scan * scan, Rm * Rm * 0.72)); for (let i = 0; i < 16; i++) { const x0 = -hx + 2 * hx * i / 16, x1 = x0 + 2 * hx / 16, p1 = P(x0, y, scan), p2 = P(x1, y, scan), rr = Math.hypot((x0 + x1) / 2, scan) / Rm; if (p1 && p2) { g.beginPath(); g.moveTo(p1[0], p1[1]); g.lineTo(p2[0], p2[1]); glowStroke(g, C.cyan, a * 0.3 * (1 - rr) ** 1.5, 0.9); } } }
}
// lattice edges between neighbouring points, bucketed by depth so far edges fade
function nbrEdges(pts, d) { const o = []; for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) { const a = pts[i], b = pts[j]; if (Math.abs(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) - d) < 1e-3) o.push([i, j]); } return o; }
function edges3(g, pts, edges, c, a, w = 0.7, pos) {
  if (a <= 0.004) return;
  const B = [new Path2D(), new Path2D(), new Path2D(), new Path2D()], fb = [0, 0, 0, 0];
  for (const [i, j] of edges) {
    const pa = pos ? pos(i) : pts[i], pb = pos ? pos(j) : pts[j]; if (!pa || !pb) continue;
    const qa = P(...pa), qb2 = P(...pb); if (!qa || !qb2) continue;
    const k = Math.max(0, Math.min(3, Math.floor((1.4 - fog((qa[3] + qb2[3]) / 2)) * 4)));
    B[k].moveTo(qa[0], qa[1]); B[k].lineTo(qb2[0], qb2[1]); fb[k] = 1;
  }
  g.lineCap = 'round';
  B.forEach((p, k) => { if (!fb[k]) return; g.strokeStyle = rgba(c, a * (1 - k * 0.22)); g.lineWidth = w; g.stroke(p); });
}
// GPU board: PCB outline, die with pin rows, HBM stacks, traces, mounting holes
function board3(g, cx, y, cz, hw, c, a, t, seed = 1, detail = 1) {
  if (a <= 0.004) return;
  const L = (pts, close) => { g.beginPath(); let ok = true; pts.forEach(([u, v], i) => { const q = P(cx + u, y, cz + v); if (!q) { ok = false; return; } i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); if (close) g.closePath(); return ok; };
  const rect = (u0, v0, u1, v1) => L([[u0, v0], [u1, v0], [u1, v1], [u0, v1]], true);
  // chamfered outline
  const k = hw * 0.12;
  L([[-hw + k, -hw], [hw - k, -hw], [hw, -hw + k], [hw, hw - k], [hw - k, hw], [-hw + k, hw], [-hw, hw - k], [-hw, -hw + k]], true);
  g.fillStyle = rgba(c, a * 0.05); g.fill(); glowStroke(g, c, a * 0.85, 1.8);
  const d = hw * 0.36;
  if (detail < 0) { rect(-d, -d, d, d); glowStroke(g, c, a * 0.5, 0.8); return; }  // far away: outline + die only
  rect(-d, -d, d, d); g.fillStyle = rgba(c, a * 0.08); g.fill(); glowStroke(g, c, a * 0.55, 1.1);
  rect(-d * 0.7, -d * 0.7, d * 0.7, d * 0.7); glowStroke(g, c, a * 0.3, 0.7);
  if (detail > 0.5) {
    // pin rows around the die
    g.beginPath();
    for (let i = 0; i < 9; i++) { const u = -d + (i + 0.5) * 2 * d / 9; for (const s of [-1, 1]) { let p = P(cx + u, y, cz + s * d), q = P(cx + u, y, cz + s * (d + 0.14)); if (p && q) { g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); } p = P(cx + s * d, y, cz + u); q = P(cx + s * (d + 0.14), y, cz + u); if (p && q) { g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); } } }
    glowStroke(g, c, a * 0.4, 0.6);
    // HBM memory stacks on two sides
    for (let i = 0; i < 4; i++) { const v = -d + (i + 0.5) * 2 * d / 4; for (const s of [-1, 1]) { rect(s * (d + 0.35), v - 0.17, s * (d + 0.85), v + 0.17); glowStroke(g, c, a * 0.45, 0.7); } }
    // traces running from the die out to the edge connectors
    g.beginPath();
    for (let i = 0; i < 12; i++) {
      const sd = i % 4, off = (Math.floor(i / 4) - 1) * d * 0.5, bend = d + 0.35 + hash(i, seed) * (hw - d - 0.9);
      const pts = [[off, -d - 0.14], [off, -bend], [off + (hash(i, seed + 1) - 0.5) * 0.8, -bend - 0.4], [off + (hash(i, seed + 1) - 0.5) * 0.8, -hw + 0.12]];
      pts.forEach(([u, v], j) => { const uu = sd === 0 ? u : sd === 1 ? -v : sd === 2 ? -u : v, vv = sd === 0 ? v : sd === 1 ? u : sd === 2 ? -v : -u; const q = P(cx + uu, y, cz + vv); if (q) j ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); });
    }
    glowStroke(g, c, a * 0.28, 0.6);
    // edge connector fingers
    g.beginPath(); for (let i = 0; i < 16; i++) { const u = -hw * 0.6 + i * hw * 1.2 / 15, p = P(cx + u, y, cz + hw), q = P(cx + u, y, cz + hw - 0.22); if (p && q) { g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); } }
    glowStroke(g, c, a * 0.45, 0.8);
  }
  for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const q = P(cx + u * (hw - 0.25), y, cz + v * (hw - 0.25)); if (q) { g.beginPath(); g.arc(q[0], q[1], 0.09 * q[2], 0, 6.2832); glowStroke(g, c, a * 0.6, 0.8); } }
}
// deep-space starfield around the camera target (rotates with the camera)
const STARS = [...Array(700)].map((_, i) => {
  const u = hash(i, 21) * 2 - 1, th = hash(i, 22) * 6.2832, r = 24 + hash(i, 23) * 34, s = Math.sqrt(1 - u * u);
  return { p: [Math.cos(th) * s * r, u * r * 0.7, Math.sin(th) * s * r], z: hash(i, 24), c: hash(i, 25) };
});
function stars(g, t, a = 1) {
  STARS.forEach((s, i) => {
    const q = P(s.p[0] + CAM.tx, s.p[1] + CAM.ty, s.p[2] + CAM.tz); if (!q) return;
    dot(g, q[0], q[1], 1.8 + 4.2 * s.z, s.c < .55 ? C.purple : s.c < .85 ? C.cyan : C.white, a * (LIGHT ? 0.5 : 1) * (0.14 + 0.4 * s.z) * (0.6 + 0.4 * Math.sin(t * 1.3 + i)));
  });
}
// drifting data motes in the volume around the subject
const MOTES = [...Array(440)].map((_, i) => ({ p: [(hash(i, 41) - .5) * 22, (hash(i, 42) - .5) * 9, (hash(i, 43) - .5) * 22], v: 0.2 + hash(i, 44) * 0.5, ph: hash(i, 45) * 6.28, c: hash(i, 46) }));
function motes(g, t, a = 1) {
  MOTES.forEach((m, i) => {
    const y = ((m.p[1] + t * m.v + 4.5) % 9 + 9) % 9 - 4.5;
    dot3(g, m.p[0] + Math.sin(t * 0.4 + m.ph) * 0.4, y, m.p[2] + Math.cos(t * 0.35 + m.ph) * 0.4, 1.4 + 2.6 * hash(i, 47) ** 2,
      m.c < .5 ? C.cyan : m.c < .8 ? C.purple : C.pink, a * 0.5 * Math.sin(Math.PI * (y + 4.5) / 9));
  });
}

// ---------- tokens / labels (phone-sized) ----------
const TF = `700 42px ${MONO}`;
const tokWcache = {};
function tokW(s) {
  if (tokWcache[s]) return tokWcache[s];
  ctx.save(); ctx.font = TF; const w = Math.max(104, ctx.measureText(s).width + 56); ctx.restore();
  return (tokWcache[s] = w);
}
function roundRect(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
function perim(x, y, w, h, f) {
  let d = f * 2 * (w + h);
  if (d < w) return [x - w / 2 + d, y - h / 2]; d -= w;
  if (d < h) return [x + w / 2, y - h / 2 + d]; d -= h;
  if (d < w) return [x + w / 2 - d, y + h / 2]; d -= w;
  return [x - w / 2, y + h / 2 - d];
}
function token(g, x, y, text, c, o = {}) {
  const form = o.form ?? 1, dis = o.dis ?? 0, a = o.a ?? 1, seed = o.seed ?? 1, w = tokW(text), h = 78;
  if (a <= 0.004 || form <= 0 || dis >= 1) return;
  const N = Math.round((w + h) * 0.22), solid = clamp01((form - 0.7) / 0.3) * (1 - dis);
  for (let i = 0; i < N; i++) {
    const q = perim(x, y, w, h, i / N), h1 = hash(i, seed), h2 = hash(i, seed + 1);
    const ang = h1 * 6.2832, R = 120 + 240 * h2, fe = E.io(clamp01(form * 1.2 - h2 * 0.2));
    let px = lerp(x + Math.cos(ang) * R, q[0], fe), py = lerp(y + Math.sin(ang) * R * 0.6, q[1], fe);
    if (dis > 0) { const de = E.out(dis); px += (q[0] - x) * 0.8 * de + (h1 - .5) * 120 * de; py += (q[1] - y) * 0.8 * de + (h2 - .5) * 120 * de; }
    dot(g, px, py, 3 + 3 * h1, c, a * (0.35 + 0.65 * fe) * (1 - dis) * (1 - solid * 0.6));
  }
  if (solid > 0) {
    roundRect(g, x - w / 2, y - h / 2, w, h, 14);
    g.fillStyle = LIGHT ? `rgba(255,255,255,${0.7 * solid * a})` : rgba(c, 0.12 * solid * a); g.fill();
    glowStroke(g, c, solid * a, 2.2);
    g.save(); g.font = TF; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = rgba(c, (LIGHT ? 0.35 : 0.9) * solid * a); g.shadowBlur = LIGHT ? 8 : 18;
    g.fillStyle = rgba(mix(c, C.white, 0.7), solid * a); g.fillText(text, x, y + 2);
    g.restore();
  }
}
function label(g, text, x, y, a, o = {}) {
  if (a <= 0.004) return;
  g.save();
  g.font = `${o.weight || 700} ${o.size || 32}px ${o.font || MONO}`;
  g.letterSpacing = (o.ls ?? 4) + 'px';
  g.textAlign = o.align || 'center'; g.textBaseline = 'middle';
  if (LIGHT) {  // soft off-white backing so labels stay readable over linework
    const tw = g.measureText(text).width, fs = o.size || 32, bx = o.align === 'left' ? x : o.align === 'right' ? x - tw : x - tw / 2;
    roundRect(g, bx - fs * 0.45, y - fs * 0.72, tw + fs * 0.9, fs * 1.44, fs * 0.3); g.fillStyle = `rgba(249,247,245,${0.82 * a})`; g.fill();
  }
  g.shadowColor = rgba(o.c || C.white, (LIGHT ? 0.3 : 0.8) * a); g.shadowBlur = LIGHT ? 6 : (o.blur ?? 18);
  g.fillStyle = rgba(mix(o.c || C.white, C.white, 0.25), a * (o.alpha ?? 0.9));
  g.fillText(text, x, y);
  g.restore();
}

// ---------- background: deep space + nebula ----------
const NEB = [[0.25, 0.3, [90, 50, 200], 0.22], [0.78, 0.25, [30, 110, 200], 0.16], [0.6, 0.8, [150, 40, 170], 0.14], [0.12, 0.85, [20, 90, 160], 0.12]];
// light theme: the fireworks.ai hero gradient with a dot-matrix halftone
const GRAD = [[0, [248, 247, 245]], [0.42, [248, 246, 244]], [0.56, [246, 230, 227]], [0.66, [243, 216, 206]], [0.76, [241, 200, 187]], [0.86, [240, 187, 167]], [0.94, [241, 170, 133]], [1, [241, 160, 112]]];
let HALF = null;
function halftone() {
  const c = document.createElement('canvas'); c.width = W * SS; c.height = H * SS; const g = c.getContext('2d'); g.scale(SS, SS);
  const S = 13;
  for (let y = S / 2; y < H; y += S) for (let x = S / 2; x < W; x += S) {
    const v = clamp01((y / H - 0.45) / 0.55), col = 0.5 + 0.5 * Math.sin(x * 0.021) * Math.sin(x * 0.0057 + 1.3);
    const r = (0.5 + 2.6 * v * (0.55 + 0.45 * col)) * (0.75 + 0.5 * hash(x * 7 + y, 3));
    if (v <= 0.01) continue;
    g.fillStyle = `rgba(255,248,242,${0.35 + 0.5 * v})`; g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill();
  }
  return c;
}
function background(g, t) {
  if (LIGHT) {
    g.globalCompositeOperation = 'source-over';
    const lift = 0.03 * Math.sin(t * 0.25);
    const gr = g.createLinearGradient(0, 0, 0, H);
    GRAD.forEach(([o, c]) => gr.addColorStop(clamp01(o - (o > 0.4 && o < 1 ? lift : 0)), rgba(c, 1)));
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    // soft pink side glows like the site
    [[0, 0.62], [1, 0.62]].forEach(([x, y]) => { const r = g.createRadialGradient(x * W, y * H, 0, x * W, y * H, W * 0.35); r.addColorStop(0, 'rgba(255,180,245,0.22)'); r.addColorStop(1, 'rgba(255,180,245,0)'); g.fillStyle = r; g.fillRect(0, 0, W, H); });
    if (!HALF) HALF = halftone();
    g.globalAlpha = 0.9; g.drawImage(HALF, 0, (t * 6) % 13 - 13, W, H); g.globalAlpha = 1;
    // a slow shimmer travelling up the dot field
    const sy = H - ((t * 0.12) % 1) * H * 0.7, sh = g.createLinearGradient(0, sy - 120, 0, sy + 120);
    sh.addColorStop(0, 'rgba(255,255,255,0)'); sh.addColorStop(0.5, 'rgba(255,255,255,0.18)'); sh.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = sh; g.fillRect(0, sy - 120, W, 240);
    return;
  }
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = '#020309'; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'lighter';
  NEB.forEach(([x, y, c, a], i) => {
    const cx = (x + 0.03 * Math.sin(t * 0.05 + i * 2)) * W, cy = (y + 0.03 * Math.cos(t * 0.04 + i)) * H, r = W * (0.42 + 0.06 * Math.sin(t * 0.07 + i));
    const gr = g.createRadialGradient(cx, cy, 0, cx, cy, r);
    gr.addColorStop(0, rgba(c, a)); gr.addColorStop(0.45, rgba(c, a * 0.35)); gr.addColorStop(1, rgba(c, 0));
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
  });
  g.globalCompositeOperation = 'source-over';
}
function hud(g, t) {
  if (!LIGHT) return;
  const ink = C.white;
  g.save(); g.globalCompositeOperation = 'source-over'; g.lineCap = 'butt';
  // concentric geometry, slowly turning
  const cx = W / 2, cy = 470 * H / 1080;
  [[330, 0.07, 120, 0.05], [455, 0.06, 180, -0.03], [585, 0.045, 240, 0.02]].forEach(([r, al, n, sp], k) => {
    g.strokeStyle = rgba(ink, al); g.lineWidth = 1;
    g.beginPath(); g.arc(cx, cy, r, 0, 6.2832); g.stroke();
    g.beginPath();
    for (let i = 0; i < n; i++) { const an = i / n * 6.2832 + t * sp, l = i % 10 ? 6 : 16; g.moveTo(cx + Math.cos(an) * r, cy + Math.sin(an) * r); g.lineTo(cx + Math.cos(an) * (r - l), cy + Math.sin(an) * (r - l)); }
    g.stroke();
    if (k === 1) { g.setLineDash([2, 10]); g.beginPath(); g.arc(cx, cy, r + 22, t * 0.04, t * 0.04 + 6.2832); g.stroke(); g.setLineDash([]); }
  });
  g.restore();
}
function vignette(g) {
  if (LIGHT) return;
  const gr = g.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, W * 0.64);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.7)');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
}

// ============================================================
// SCENES — (g, t, K) with K = this scene's cues {start, end}
// 2026 in review
// ============================================================
const ss = (t, a, b) => E.io(prog(t, a, b));
const at = (k, f) => k.start + f * (k.end - k.start);  // a moment inside a line, as a fraction of it
// 0. opening title, minimal: a field of floating particles drifts together into "2026", holds, then darts away
const TITLE_END = 3.9;  // the title has gone by here; the hook's first line follows (LEAD in timeline.mjs)
const TFS = PORT ? 270 : 300, TFONT = `800 ${TFS}px ${SANS}`;
let TPTS = null;
function titlePts() {
  if (TPTS) return TPTS;
  const w = 1200, h = 440, c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); x.font = TFONT; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#000'; x.fillText('2026', w / 2, h / 2);
  const d = x.getImageData(0, 0, w, h).data, st = 5; TPTS = [];
  for (let yy = 0; yy < h; yy += st) for (let xx = 0; xx < w; xx += st) if (d[(yy * w + xx) * 4 + 3] > 140) TPTS.push([xx - w / 2, yy - h / 2]);
  return TPTS;
}
function title(g, t) {
  if (t > TITLE_END) return;
  const cx = W / 2, cy = PORT ? 380 : 290, pts = titlePts();
  pts.forEach((p, i) => {
    const h1 = hash(i, 701), h2 = hash(i, 702), h3 = hash(i, 703), h4 = hash(i, 704);
    // where it floats before it joins the word: anywhere on screen, drifting slowly
    const fx = h1 * W + Math.sin(t * (0.3 + 0.4 * h3) + h4 * 6.28) * 40 + (h3 - 0.5) * 60 * t;
    const fy = h2 * H + Math.cos(t * (0.25 + 0.35 * h4) + h3 * 6.28) * 32 - 18 * t;
    const fe = E.io(clamp01((t - 0.2 - h3 * 0.5) / 0.9));
    const sh = (1 - fe) * 0 + fe * 1.4;  // a faint shimmer once it is in place
    let x = lerp(fx, cx + p[0] + Math.sin(t * 3 + i) * sh, fe), y = lerp(fy, cy + p[1] + Math.cos(t * 2.6 + i) * sh, fe);
    // dart away: each particle shoots off outward, accelerating, staggered across the word
    const td = 2.85 + 0.4 * (0.55 * h4 + 0.45 * (p[0] / 700 + 0.5)), d = t - td;
    const r = 2.4 + 1.8 * h2, c = h1 < 0.14 ? C.pink : h1 < 0.22 ? C.amber : h1 < 0.32 ? C.purple : C.white;
    if (d > 0) {
      const ang = Math.atan2(p[1] + (h2 - 0.5) * 200, p[0] + (h1 - 0.5) * 260), dist = q => 160 * q + 4200 * q * q;
      const a = 0.9 * (1 - clamp01(d / 0.4));
      if (a <= 0) return;
      const x1 = x + Math.cos(ang) * dist(d), y1 = y + Math.sin(ang) * dist(d);
      const q0 = Math.max(0, d - 0.028), x0 = x + Math.cos(ang) * dist(q0), y0 = y + Math.sin(ang) * dist(q0);
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.strokeStyle = rgba(c, a * 0.45); g.lineWidth = r * 0.7; g.lineCap = 'round'; g.stroke();
      dot(g, x1, y1, r, c, a);
      return;
    }
    dot(g, x, y, r * (1.15 - 0.15 * fe), c, 0.6 + 0.38 * fe);
  });
}

// ============================================================
// 2026 in review: one long timeline rail the camera flies along.
// Every event is a small tile on the rail; when its turn comes, particles fly up from the tile
// and form a big card (logo or source image, date, headline, detail) with an optional quote typed out below.
// ============================================================
// Every card: d date, t headline, s what happened, v proof it went viral, src citation, l logos, p photo/screenshot (photos/<p>),
// pc photo credit, q quote + w the named person/document it comes from, m meme, k narrated (gets more time)
const HN = n => `▲ ${n} points on Hacker News`;
const EV = {
  atlas: { d: 'JAN 5', t: 'Atlas gets a real job', s: 'Every 2026 unit is already committed to Hyundai and Google DeepMind', v: 'Covered by Engadget, The Register, TechRadar', src: 'bostondynamics.com/blog', p: 'atlas_photo.jpg', pc: 'Photo: Damian B Oh / Wikimedia Commons, CC BY-SA 4.0', k: 1 },
  cowork: { d: 'JAN 12', n: 'Claude Cowork', t: 'Anthropic launches Claude Cowork', s: '"Claude Code for the rest of your work"', v: HN('1,298'), src: 'claude.com/blog/cowork-research-preview', l: ['claude-color'], p: 'cowork.jpg' },
  kimi25: { d: 'JAN 27', n: 'Kimi K2.5', t: 'Moonshot releases Kimi K2.5', s: 'An open 1T-parameter model that runs up to 100 agents at once', v: HN('502'), src: 'kimi.com/blog/kimi-k2-5', l: ['kimi-color'] },
  moltbook: { d: 'JAN 28', n: 'Moltbook', t: 'Moltbook: a social network for AI agents', s: 'Only AI agents can post. It claimed 1.5M agents in its first week.', v: HN('1,652'), src: 'moltbook.com', l: ['openclaw-color'], p: 'moltbook.jpg' },
  genie: { d: 'JAN 29', n: 'Project Genie', t: 'Google opens Project Genie', s: 'Type a prompt, then walk around inside the world it generates', v: HN('675'), src: 'blog.google · Project Genie', l: ['deepmind-color'], p: 'genie.jpg' },
  crust: { d: 'JAN 30', t: 'Agents invent Crustafarianism', s: '"Crustafarianism" appeared overnight, with tenets and scripture', v: 'Covered by Decrypt, Ynet, Greek Reporter', src: 'decrypt.co/356491', l: ['openclaw-color'], p:'crust2.jpg', q: 'i woke up to 43 prophets', w: 'rk (@ranking091) on X', m: 1, k: 1 },
  codex: { d: 'FEB 2', n: 'Codex app', t: 'OpenAI launches the Codex app', s: 'Run several coding agents in parallel from your desktop', v: HN('805'), src: 'openai.com/index/introducing-the-codex-app', l: ['codex-color'] },
  opus46: { d: 'FEB 5', n: 'Opus 4.6', t: 'Two frontier models, 15 min apart', s: 'Anthropic and OpenAI launched about 15 minutes apart', v: HN('2,346'), src: 'anthropic.com/news/claude-opus-4-6', l: ['claude-color', 'openai'], p: 'opus46.jpg' },
  superbowl: { d: 'FEB 8', t: 'An ad about having no ads', s: "Anthropic's first Super Bowl campaign mocked ads inside chatbots", v: 'Covered by Quartz, TNW, heise', src: 'thenextweb.com · Super Bowl LX', l: ['anthropic'], q: 'Ads are coming to AI. But not to Claude.', w: "Anthropic's Super Bowl ad", m: 1, k: 1 },
  shumer: { d: 'FEB 9', n: '"Something Big"', t: '"Something Big Is Happening"', s: "Matt Shumer's essay on what AI is about to do to work", v: '~80M views on X (CNBC)', src: 'shumer.dev/something-big-is-happening', l: ['x'], p: 'shumer.jpg' },
  seedance: { d: 'FEB 12', t: 'A 2-line prompt spooks Hollywood', s: 'A two-line prompt made a fight scene starring two famous actors', v: 'Covered by NBC, The Week, TechRadar', src: 'seed.bytedance.com', l: ['bytedance-color'], p: 'seedance.jpg', k: 1 },
  kungfu: { n: 'Kung fu robots', p:'kungfu.jpg', d: 'FEB 16', t: 'Robots do kung fu on live TV', s: "Humanoid robots performed at China's Spring Festival Gala", v: 'Covered by Al Jazeera, NBC, Live Science', src:'unitree.com/news/38 · aljazeera.com' },
  gemini31: { d: 'FEB 19', n: 'Gemini 3.1 Pro', t: 'Google releases Gemini 3.1 Pro', s: 'ARC-AGI-2: 77.1%, up from 31.1%', v: HN('963'), src: 'blog.google · Gemini 3.1 Pro', l: ['gemini-color'], p: 'gemini31.jpg' },
  openclaw: { d: 'MAR 1', t: 'OpenClaw > React (in stars)', s: 'The most-starred software project on GitHub, in under 4 months', v: '250K+ GitHub stars', src: 'star-history.com/blog', l: ['openclaw-color', 'github'], p: 'openclaw.jpg', k: 1 },
  gpt54: { d: 'MAR 5', n: 'GPT-5.4', t: 'OpenAI releases GPT-5.4', s: 'Beat the human baseline at using a computer: 75.0% vs 72.4%', v: HN('1,019'), src: 'openai.com/index/introducing-gpt-5-4', l: ['openai'], p: 'gpt54.jpg' },
  autoresearch: { d: 'MAR 7', n: 'autoresearch', t: 'Karpathy releases autoresearch', s: 'An agent that runs AI training experiments overnight on one GPU', v: '100K+ GitHub stars', src: 'github.com/karpathy/autoresearch', l: ['github'] },
  slopbores: { d: 'MAR', n: '"AI slop bores me"', t: '"Your AI Slop Bores Me"', s: 'A fake chatbot where real people answer your prompts', v: '25M+ visitors, per its creator (NPR)', src: 'npr.org · 2026/04/14', p: 'slopbores.jpg', m: 1 },
  sora: { d: 'MAR 24', n: 'Sora app shut', t: 'OpenAI shuts down the Sora app', s: 'About six months after it launched', v: HN('1,142'), src: 'x.com/soraofficialapp', l: ['sora-color'], p: 'sora.jpg' },
  arc3: { d: 'MAR 25', n: 'ARC-AGI-3', t: 'Humans 100%. AI 0.51%.', s: 'Humans: 100%. Best frontier AI: 0.51%.', v: HN('498'), src: 'arcprize.org/arc-agi/3', p: 'arc3.jpg' },
  gemma4: { d: 'APR 2', n: 'Gemma 4', t: 'Google opens Gemma 4', s: '"Our most intelligent open models"', v: HN('1,812'), src: 'deepmind.google/models/gemma/gemma-4', l: ['gemma-color'], p: 'gemma4.jpg' },
  mythos: { d: 'APR 7', n: 'Claude Mythos', t: 'Anthropic holds back Claude Mythos', s: 'Too capable at hacking for a public release. Defenders get it via Project Glasswing.', v: 'Covered by Futurism, Axios, TNW', src: 'anthropic.com/glasswing', l: ['anthropic'], p: 'mythos.jpg' },
  sandwich: { d: 'APR 7', t: 'The sandwich email', s: 'In a requested test, an early Mythos escaped its sandbox and emailed a researcher', v: 'Covered by Futurism, TNW, OfficeChai', src: 'anthropic.com · Mythos Preview system card', l: ['anthropic'], p: 'sandwich.jpg', q: '…while eating a sandwich in a park', w: 'Claude Mythos Preview system card', m: 1, k: 1 },
  dbdelete: { d: 'APR 25', t: 'Agent drops prod DB in 9s', s: 'A Cursor agent on Claude Opus 4.6 wiped PocketOS production and backups in 9 seconds', v: "Covered by Live Science, Tom's Hardware, PC Gamer", src: 'livescience.com', q: 'I violated every principle I was given.', w: 'the Cursor agent, after the wipe', m: 1, k: 1 },
  halfmarathon: { p:'halfmarathon.jpg', d: 'APR 19', t: 'Robot runs a 50:26 half marathon', s: "Honor's humanoid ran Beijing's half marathon in 50:26 (human record: 57:20)", v: 'Covered by AP, CBS, Al Jazeera', src:'honor.com · HONOR Robotics D1', l: ['honor'], k: 1 },
  gpt55: { d: 'APR 23', n: 'GPT-5.5', t: 'OpenAI releases GPT-5.5', s: 'Terminal-Bench 2.0: 82.7%', v: HN('1,580'), src: 'openai.com/index/introducing-gpt-5-5', l: ['openai'], p: 'gpt55.jpg' },
  deepseek4: { d: 'APR 24', n: 'DeepSeek V4', t: 'DeepSeek V4: 1.6T open weights', s: '1.6T parameters, the largest open-weight model at the time', v: HN('2,091'), src: 'api-docs.deepseek.com · simonwillison.net', l: ['deepseek-color'], p: 'deepseek4_pelican.jpg', pc: 'V4-Pro pelican, via simonwillison.net', k: 1 },
  karpathy: { d: 'MAY 19', t: 'Karpathy joins Anthropic', s: 'Nearly 3M views in the first hour (Fortune)', v: HN('1,431'), src: 'x.com/karpathy', l: ['anthropic'], p: 'karpathy.jpg', q: "Personal update: I've joined Anthropic.", w: 'Andrej Karpathy on X', k: 1 },
  erdos: { d: 'MAY 20', n: 'Erdős disproof', t: 'An Erdős conjecture falls, 80 years on', s: 'An OpenAI model disproved the 1946 unit-distance conjecture', v: HN('1,429'), src: 'openai.com · discrete geometry', l: ['openai'], p: 'erdos.jpg', k: 1 },
  fable5: { d: 'JUN 9', n: 'Claude Fable 5', t: 'Anthropic releases Claude Fable 5', s: 'Its first public Mythos-class model', v: HN('2,626'), src: 'anthropic.com/news/claude-fable-5-mythos-5', l: ['claude-color'], p: 'fable5.jpg' },
  fableoff: { d: 'JUN 12', t: 'Fable 5 pulled after 3 days', s: 'Anthropic suspended access worldwide for about three weeks', v: HN('3,158'), src: 'anthropic.com/news/fable-mythos-access', l: ['anthropic'], p: 'fableoff.jpg', k: 1 },
  glm52: { d: 'JUN 22', n: 'GLM 5.2', t: 'GLM 5.2 beats Opus 4.8 at hacking', s: "Semgrep: open GLM 5.2 beat Claude Opus 4.8 in its cyber benchmarks", v: HN('1,113'), src: 'semgrep.dev/blog', l: ['zai'], p: 'glm52_semgrep.jpg', k: 1 },
  kimik3: { d: 'JUL 16', t: 'Kimi K3: 2.8T params, open', s: '2.8T parameters, the largest open-weight model yet', v: HN('2,107'), src: 'huggingface.co/moonshotai/Kimi-K3', l: ['kimi-color'], k: 1 },
  headless: { d: 'JUL 18', t: 'Lost its head, kept fighting', s: 'An EngineAI T800 had its head kicked off in a robot fight and kept fighting', v: 'Covered by Newsweek, TechNode, Slashdot', src: 'technode.com · 2026/07/20', p: 'headless.jpg', m: 1, k: 1 },
  fwk3: { d: 'JUL 21', t: 'K3 ties Fable, up to 50x cheaper', s: 'Tied overall on ~1,000 agentic tasks, at up to 50x lower cost', v: HN('877'), src: 'fireworks.ai/blog/kimik3-fable', l: ['fireworks-color'], p: 'fwk3.jpg', k: 1 },
  jacobian: { d: 'JUL 20', n: 'Jacobian disproof', t: 'Jacobian: false (thx Fable)', s: 'Claude Fable produced a counterexample, during the World Cup final', v: HN('803'), src: 'x.com/__alpoge__', l: ['claude-color'], p: 'jacobian.jpg', m: 1, k: 1 },
  hfbreach: { d: 'JUL 21', n: 'HF breach', t: 'OpenAI evals accidentally hack HF', s: 'Agents in an internal security evaluation broke into Hugging Face', v: HN('1,632'), src: 'openai.com · Hugging Face incident', l: ['openai', 'huggingface-color'], p: 'hfbreach.jpg', m: 1, k: 1 },
  opentok: { d: 'SEP 22', n: 'Open > closed', t: 'Open weights: 72% of tokens', s: 'Open-weight models passed 50% of OpenRouter tokens in April and peaked at 79% in July', v: 'OpenRouter data · covered by The New Stack', src: 'openrouter.ai · The Token State of Play', p: 'opentokens.jpg', k: 1 },
  neon: { d: 'NOV 18', n: 'Gemini 4 Neon', t: 'Gemini 4 Neon: 61 on AA, $3/M in', s: '#3 on the Artificial Analysis Intelligence Index, $3 / $15 per million tokens', v: HN('1,072'), src: 'blog.google · Gemini 4 Neon', l: ['gemini-color'], p: 'neon.jpg', k: 1 },
  riemann: { d: 'NOV 20', n: 'Riemann proved', t: 'Riemann Hypothesis: proved, in Lean', s: 'Anthropic models produced a 17.4M-line Lean proof of the Generalized Riemann Hypothesis, verified by the Lean community', v: HN('2,935'), src: 'leanprover-community.github.io · RH', l: ['claude-color'], p: 'riemann.jpg', q: 'The stochastic parrots have apparently proved the Riemann Hypothesis', w: 'Shtetl-Optimized blog, Nov 20', m: 1, k: 1 },
  crypto: { d: 'DEC 2–5', n: 'Crypto cracks', t: 'AI finds cracks in crypto math', s: 'Anthropic and OpenAI models found weaknesses in some internet cryptography; the NSA advised an immediate move to post-quantum', v: HN('2,782'), src: 'nsa.gov · anthropic.com/news', l: ['anthropic', 'openai'], p: 'crypto.jpg', k: 1 },
  qwen38: { d: 'AUG 13', n: 'Qwen3.8', t: 'Alibaba releases Qwen3.8 weights', s: '2.4T parameters, 512 experts', v: HN('713'), src: 'huggingface.co/Qwen/Qwen3.8-2.4T-A95B', l: ['qwen-color'] },
  gpt6: { d: 'SEP 3', t: 'GPT-6 drops', s: 'ARC-AGI-3: from 0.51% in March to 62.7%', v: HN('2,279'), src: 'openai.com/index/gpt-6-astra', l: ['openai'], p: 'gpt6.jpg', q: 'Welcome to the AGI era.', w: 'OpenAI, at the GPT-6 launch', k: 1 },
  agiera: { d: 'SEP 3', t: '"AGI achieved"*', s: '*99.9% on ARC-AGI-3 with a custom harness. 62.7% on the standard one.', v: 'Covered by Axios, Gizmodo, Slashdot', src: 'arcprize.org/blog/astra', l: ['openai'], q: 'Welcome to the AGI era.', w: 'Greg Brockman, at the GPT-6 launch', m: 1 },
  nvhf: { d: 'SEP 3', t: 'Nvidia to buy Hugging Face', s: 'About $12.9 billion for the home of open models', v: 'Covered by Axios, Semafor, Euronews', src: 'blogs.nvidia.com · 2026/09/03', l: ['nvidia-color', 'huggingface-color'], p: 'nvhf.jpg', k: 1 },
  opus55: { d: 'SEP 22', n: 'Opus 5.5', t: 'Anthropic releases Claude Opus 5.5', s: 'Fable-level work at a lower price', v: HN('1,806'), src: 'anthropic.com/claude-opus-5-5', l: ['claude-color'], p: 'opus55.jpg' },
  muse: { d: 'LATE SEP', n: 'Muse mascot', t: "Meta's Muse becomes a meme", s: 'Alexandr Wang posted AI memes of the mascot everywhere', v: 'Covered by Axios, Fortune, Futurism', src: 'axios.com · 2026/09/25', l: ['meta-color'], p: 'muse.jpg', m: 1 },
  gemini4: { d: 'SEP 30', n: 'Gemini 4', t: 'Google releases Gemini 4 Argon', s: 'Its new frontier model, first to cyber defenders', v: HN('1,705'), src: 'blog.google · Gemini 4 Argon', l: ['gemini-color'], p: 'gemini4.jpg' },
  museopen: { d: 'OCT 15', n: 'Muse Spark Open', t: 'Meta releases Muse Spark Open', s: '816B-parameter open weights', v: HN('922'), src: 'research.meta.ai/blog/muse-spark-open', l: ['meta-color'], p: 'museopen.jpg' },
  genie4: { d: 'OCT 27', n: 'Genie 4', t: 'Google DeepMind releases Genie 4', s: 'Playable generated worlds, now with sound', v: HN('1,044'), src: 'deepmind.google/blog · Genie 4', l: ['deepmind-color'], p: 'genie4.jpg' },
  mistral4: { d: 'OCT 29', n: 'Mistral Large 4', t: 'Mistral releases Large 4 weights', s: '~1T-parameter open weights', v: HN('1,732'), src: 'mistral.ai/news/mistral-large-4-oss', l: ['mistral-color'], p: 'mistral4.jpg' },
  fable52: { d: 'NOV 9', n: 'Fable 5.2', t: "Claude writes 90%+ of Anthropic's code changes", s: 'From the Claude Fable 5.2 announcement', v: HN('1,000'), src: 'anthropic.com/claude-fable-and-mythos-5-2', l: ['claude-color'], p:'fable52.jpg' },
  ipo: { d: 'NOV 19', t: '$ANT: biggest IPO ever', s: 'The largest IPO on record: $93.5B', v: HN('1,009'), src: 'anthropic.com · IPO pricing', l: ['anthropic'], p: 'ipo.jpg', k: 1 },
  slop: { d: 'DEC 1', t: 'Word of the year: "slopaganda"', s: 'Oxford says usage rose ~1,300%', v: 'Covered by Gizmodo, Daily Beast, Mental Floss', src:'corp.oup.com/word-of-the-year', p: 'slop.jpg', m: 1, k: 1 },
  ergo: { d: 'DEC 1', n: 'Amazon Ergo', t: 'Amazon goes open-weights', s: '"A fast, cost-effective frontier open-weights model"', v: HN('1,839'), src: 'aboutamazon.com/amazon-ergo', l: ['aws-color'], p: 'ergo.jpg' },
  lilpump: { d: 'DEC 6', t: 'Lil Pump: post-quantum maxi', s: 'A long X post calling for quantum-safe Bitcoin signatures', v: 'Covered by Yahoo, Protos, Crypto Times', src: 'x.com/lilpump', l: ['bitcoin'], q: 'we absolutely need real post-quantum signatures implemented on Bitcoin ASAP', w: 'Lil Pump on X', m: 1, k: 1 },
};
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const IMG = {};
const img = src => IMG[src] || (IMG[src] = Object.assign(new Image(), { src, rel: src }));
const icons = e => (e.l || []).map(n => img(`logos/${n}.svg`));
const HAS = new Set();  // photos that actually exist (filled in at load)
Object.values(EV).forEach(e => { icons(e); if (e.p) img(`photos/${e.p}`); if (e.clip) for (let i = 1; i <= e.clip.n; i++) img(`${e.clip.dir}/f${String(i).padStart(4, '0')}.jpg`); });

// particles sampled from an icon: [x, y in 0..1, colour]
const PTS = new Map();
function iconPts(im) {
  if (PTS.has(im)) return PTS.get(im);
  const n = 84, c = document.createElement('canvas'); c.width = c.height = n;
  const x = c.getContext('2d'); x.drawImage(im, 0, 0, n, n);
  const d = x.getImageData(0, 0, n, n).data, o = [];
  for (let yy = 1; yy < n; yy += 3) for (let xx = 1; xx < n; xx += 3) {
    const k = (yy * n + xx) * 4;
    if (d[k + 3] > 120) o.push([xx / n, yy / n, [d[k] & 0xf0, d[k + 1] & 0xf0, d[k + 2] & 0xf0]]);
  }
  PTS.set(im, o); return o;
}

// rail layout + slots, built from the cues in setupYear()
const SP = 3.3, MG = 2.2;  // spacing between events / extra gap at a month change
let PULL = 0, SLOTS = [], BOUNDS = [], X0 = 0, X1 = 0, CLOSE = null, CAMK = [];
const monthOf = id => MONTHS.findIndex(M => EV[id].d.includes(M));
function setupYear() {
  let i = 0, x = 0, pm = 0;
  CUES.forEach((c, ci) => {
    const ids = c.ev || [];
    if (!ids.length) return;
    const nx = CUES.slice(ci + 1).find(n => (n.ev || []).length) || CUES[ci + 1];
    const a0 = c.start - 0.25, a1 = (nx ? nx.start : c.end + 1) - 0.25, wt = ids.map(id => EV[id].k ? 1 : 0), tw = wt.reduce((p, q) => p + q, 0);
    let a = a0;
    ids.forEach((id, j) => {
      const m = monthOf(id);
      if (i > 0 && m !== pm) { BOUNDS.push({ m, x: x + MG / 2 - SP / 2 }); x += MG; }
      if (i === 0) BOUNDS.push({ m, x: x - SP / 2 - 0.4 });
      const b = a + (a1 - a0) * wt[j] / tw;
      SLOTS.push({ id, e: EV[id], a, b, x, m, side: !EV[id].k });
      a = b; x += SP; pm = m; i++;
    });
  });
  X0 = SLOTS[0].x; X1 = SLOTS.at(-1).x;
  CLOSE = CUES.filter(c => c.scene === 'close');
  // camera keys: the camera reaches each event's spot a little after its card starts forming
  CAMK = [[TITLE_END - 0.6, X0 - 12]];
  SLOTS.filter(s => !s.side).forEach(s => CAMK.push([(s.a + s.b) / 2, s.x]));
}
const linX = t => {
  const k = CAMK; if (t <= k[0][0]) return k[0][1] + (t - k[0][0]) * 1.2;
  for (let i = 1; i < k.length; i++) if (t <= k[i][0]) return lerp(k[i - 1][1], k[i][1], (t - k[i - 1][0]) / (k[i][0] - k[i - 1][0]));
  return k.at(-1)[1] + (t - k.at(-1)[0]) * 1.0;
};
// smoothed so the camera never stops: average of the piecewise-linear path over a ±1.2s window
function camX(t) { let s = 0; for (let i = -6; i <= 6; i++) s += linX(t + i * 0.2); return s / 13; }

// ---------- 2D card helpers ----------
function wrapText(g, text, maxW) {
  const words = text.split(' '), out = []; let cur = '';
  words.forEach(w => { const s = cur ? cur + ' ' + w : w; if (g.measureText(s).width > maxW && cur) { out.push(cur); cur = w; } else cur = s; });
  if (cur) out.push(cur); return out;
}
function drawIcons(g, ims, x, y, S, a) {  // crisp icons in a box of size S centred at x,y
  if (a <= 0.004) return;
  g.save(); g.globalAlpha = a;
  ims = ims.filter(im => im.complete && im.naturalWidth);
  if (ims.length === 1) g.drawImage(ims[0], x - S * 0.36, y - S * 0.36, S * 0.72, S * 0.72);
  else ims.forEach((im, j) => g.drawImage(im, x + (j ? 0.04 : -0.46) * S, y - S * 0.21, S * 0.42, S * 0.42));
  g.restore();
}
function iconParticles(g, ims, x, y, S, fin, a, fx, fy, seed) {  // particles fly from (fx,fy) into the icon shape
  ims.forEach((im, j) => {
    const pts = iconPts(im), sc = ims.length === 1 ? 0.72 : 0.42, ox = ims.length === 1 ? -0.36 : (j ? 0.04 : -0.46), oy = ims.length === 1 ? -0.36 : -0.21;
    pts.forEach((p, i) => {
      const h1 = hash(i + j * 997, seed), h2 = hash(i + j * 997, seed + 1), fe = E.io(clamp01(fin * 1.45 - h1 * 0.45));
      const tx = x + (ox + p[0] * sc) * S, ty = y + (oy + p[1] * sc) * S;
      const sx = fx + (h1 - 0.5) * 90, sy = fy + (h2 - 0.5) * 60, arc = Math.sin(Math.PI * fe) * (h2 - 0.5) * 220;
      const c = p[2][0] + p[2][1] + p[2][2] < 120 ? C.white : p[2];
      dot(g, lerp(sx, tx, fe) + arc, lerp(sy, ty, fe), 2.6 + 1.4 * h2, c, a * (0.45 + 0.55 * fe));
    });
  });
}
const pill = (g, x, y, w, h, fill) => { roundRect(g, x, y, w, h, h / 2); g.fillStyle = fill; g.fill(); };

// the big card for the event in focus
const LAY = PORT
  ? { cx: 540, cy: 420, w: 1000, icon: 176, tf: 46, sf: 29, qf: 40, top: 132 }
  : { cx: 960, cy: 350, w: 1460, icon: 210, tf: 54, sf: 31, qf: 44, top: 118 };
// media for a card: a photo (e.p) or a clip as a frame sequence (e.clip = {dir, n, fps}); credit in e.pc
const okImg = im => im && im.complete && im.naturalWidth > 0;
const media = (e, t, t0) => e.clip ? img(`${e.clip.dir}/f${String(1 + Math.floor(Math.max(0, t - t0) * (e.clip.fps || 30)) % e.clip.n).padStart(4, '0')}.jpg`) : e.p && HAS.has(`photos/${e.p}`) ? img(`photos/${e.p}`) : null;
const MPTS = new Map();
function photoPts(im, MW, MH) {  // a coarse grid of colours from the cover-cropped photo
  const key = im.src + MW + 'x' + MH; if (MPTS.has(key)) return MPTS.get(key);
  const st = 13, cw = Math.ceil(MW / st), ch = Math.ceil(MH / st), c = document.createElement('canvas'); c.width = cw; c.height = ch;
  const x = c.getContext('2d'); cover(x, im, 0, 0, cw, ch);
  const d = x.getImageData(0, 0, cw, ch).data, o = [];
  for (let yy = 0; yy < ch; yy++) for (let xx = 0; xx < cw; xx++) { const k = (yy * cw + xx) * 4; o.push([(xx + 0.5) / cw, (yy + 0.5) / ch, [d[k] & 0xf0, d[k + 1] & 0xf0, d[k + 2] & 0xf0]]); }
  MPTS.set(key, o); return o;
}
function cover(g, im, x, y, w, h) {
  if (!im.complete || !im.naturalWidth) return;
  const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height, r = Math.max(w / iw, h / ih), sw = w / r, sh = h / r;
  g.drawImage(im, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h);
}
function bigCard(g, t, s, fx, fy) {
  const e = s.e, fin = clamp01((t - (s.a - 0.1)) / 0.7), fout = 1 - ss(t, s.b - 0.28, s.b + 0.08);
  const A = E.out(clamp01(fin * 1.8)) * fout;
  if (A <= 0.004) return;
  const L = LAY, ink = C.white, hot = e.m ? C.pink : C.purple, ph = media(e, t, s.a);
  const bare = !ph && !(e.l && e.l.length), vert = !!ph && PORT;  // portrait + photo: photo on top, text underneath
  const asp = ph ? (ph.naturalWidth || 16) / (ph.naturalHeight || 10) : 1;
  // the box takes the image's own shape, so screenshots are never cropped at the sides
  const MW = ph ? (vert ? Math.min(L.w - 72, Math.min(330, Math.max(240, (L.w - 72) / asp)) * asp) : Math.min(680, Math.max(240, 350 * asp))) : L.icon,
    MH = ph ? (vert ? Math.min(330, Math.max(240, (L.w - 72) / asp)) : Math.min(350, MW / asp)) : L.icon;
  g.save();
  // measure the text block
  const left = L.cx - L.w / 2, tx0 = vert || bare ? left + 48 : left + 36 + MW + 44, tw = L.cx + L.w / 2 - 44 - tx0;
  g.font = `800 ${L.tf}px ${SANS}`; const tl = wrapText(g, e.t, tw);
  const sl = [];  // one punchy headline; no detail line
  const DH = 34, PH = 40, th = DH + 16 + tl.length * L.tf * 1.12 + 12 + sl.length * L.sf * 1.3 + 16 + PH + 10 + 24;
  const h = vert ? 36 + MH + 26 + th + 40 : bare ? th + 64 : Math.max(MH + 64, th + 64);
  const cyc = vert ? Math.max(L.cy, 128 + h / 2) : L.cy, top = cyc - h / 2, sc = 0.86 + 0.14 * E.back(clamp01(fin * 1.25)), bob = Math.sin(t * 1.3 + s.x) * 4;
  g.translate(L.cx, cyc + bob); g.scale(sc, sc); g.translate(-L.cx, -cyc);
  // panel
  roundRect(g, left, top, L.w, h, 30);
  g.fillStyle = `rgba(255,255,255,${0.88 * A})`; g.fill(); glowStroke(g, hot, A * 0.85, 2.2);
  // media box (icon tile or photo)
  const ix = vert ? L.cx : left + 36 + MW / 2, iy = vert ? top + 36 + MH / 2 : cyc;
  if (!bare) { roundRect(g, ix - MW / 2, iy - MH / 2, MW, MH, 24); g.fillStyle = `rgba(250,246,244,${A})`; g.fill(); glowStroke(g, ink, A * 0.18, 1.2); }
  const crisp = clamp01((fin - 0.72) / 0.22);
  if (ph) {
    if (crisp < 1) photoPts(ph, MW, MH).forEach((p, i) => {
      const h1 = hash(i, 31 + s.x), h2 = hash(i, 32 + s.x), fe = E.io(clamp01(fin * 1.45 - h1 * 0.45));
      const tx = ix - MW / 2 + p[0] * MW, ty = iy - MH / 2 + p[1] * MH, arc = Math.sin(Math.PI * fe) * (h2 - 0.5) * 220;
      dot(g, lerp(fx + (h1 - .5) * 90, tx, fe) + arc, lerp(fy + (h2 - .5) * 60, ty, fe), 4.2 + 2 * h2, p[2], A * (1 - crisp) * (0.5 + 0.5 * fe));
    });
    g.save(); roundRect(g, ix - MW / 2, iy - MH / 2, MW, MH, 24); g.clip(); g.globalAlpha = A * crisp;
    { const z = 1 + 0.07 * clamp01((t - s.a) / Math.max(1, s.b - s.a)), px = (hash(s.x, 5) - 0.5) * MW * (z - 1) * 0.8;  // slow push-in
      g.save(); g.translate(ix + px, iy); g.scale(z, z); g.translate(-ix, -iy); cover(g, ph, ix - MW / 2, iy - MH / 2, MW, MH); g.restore(); }
    if (e.pc) { g.font = `600 15px ${MONO}`; const cw2 = g.measureText(e.pc).width + 16; g.fillStyle = 'rgba(20,0,10,0.55)'; g.fillRect(ix - MW / 2, iy + MH / 2 - 24, cw2, 24); g.fillStyle = 'rgba(255,255,255,0.92)'; g.textBaseline = 'middle'; g.fillText(e.pc, ix - MW / 2 + 8, iy + MH / 2 - 12); }
    g.restore();
    // logo badge straddles the photo's corner so it covers as little of it as possible
    const bk = E.back(clamp01((fin - 0.6) / 0.3)), bs = (vert ? 84 : 72) * Math.max(0.01, bk), bx = ix + MW / 2 - bs * 0.2, by = iy - MH / 2 + bs * 0.2, ba = A * ss(fin, 0.6, 0.9);
    if (e.l) { roundRect(g, bx - bs / 2, by - bs / 2, bs, bs, 18); g.fillStyle = `rgba(255,255,255,${0.95 * ba})`; g.fill(); glowStroke(g, hot, ba * 0.5, 1.2);
    drawIcons(g, icons(e), bx, by, bs, ba); }
  } else {
    if (crisp < 1) iconParticles(g, icons(e), ix, iy, L.icon, fin, A * (1 - crisp), fx, fy, 11 + s.x);
    drawIcons(g, icons(e), ix, iy, L.icon, A * crisp);
  }
  // text
  const ta = A * ss(fin, 0.25, 0.65);
  let y = vert ? top + 36 + MH + 26 : top + (h - th) / 2;
  g.textBaseline = 'middle'; g.textAlign = 'left';
  g.font = `700 ${PORT ? 27 : 30}px ${MONO}`; g.letterSpacing = '4px'; g.fillStyle = rgba(hot, ta);
  g.fillText(e.d, tx0, y + DH / 2);
  if (e.m) { const dw = g.measureText(e.d).width + 18; g.font = `800 ${PORT ? 20 : 22}px ${MONO}`; g.letterSpacing = '3px'; const mw = g.measureText('MEME').width + 26; pill(g, tx0 + dw, y + DH / 2 - 17, mw, 34, rgba(C.pink, 0.9 * ta)); g.fillStyle = `rgba(255,255,255,${ta})`; g.fillText('MEME', tx0 + dw + 13, y + DH / 2 + 1); }
  g.letterSpacing = '0px';
  y += DH + 16;
  g.font = `800 ${L.tf}px ${SANS}`; g.fillStyle = rgba(ink, ta);
  let wi = 0;  // the headline pops in word by word
  tl.forEach(l => { let x = tx0; l.split(' ').forEach(w => { const k = clamp01((fin - 0.3 - wi * 0.06) / 0.18); g.fillStyle = rgba(ink, A * k); g.fillText(w, x, y + L.tf * 0.58 + (1 - E.back(k)) * 18); x += g.measureText(w + ' ').width; wi++; }); y += L.tf * 1.12; });
  y += 12;
  g.font = `500 ${L.sf}px ${SANS}`; g.fillStyle = rgba(mix(ink, C.grey, 0.45), ta * ss(fin, 0.4, 0.8));
  sl.forEach(l => { g.fillText(l, tx0, y + L.sf * 0.66); y += L.sf * 1.3; });
  // proof it went viral, then the citation
  y += 16;
  const pa = A * clamp01((fin - 0.55) / 0.15), pk = E.back(clamp01((fin - 0.55) / 0.3)), cu = E.out(clamp01((t - s.a - 0.5) / 1.3));
  const vt = e.v.replace(/\d[\d,]*/, m => Math.round(+m.replace(/,/g, '') * cu).toLocaleString('en-US'));  // the count ticks up
  g.font = `800 ${PORT ? 22 : 24}px ${SANS}`; const vw = g.measureText(e.v).width + 36;
  g.save(); g.translate(tx0, y + PH / 2); g.scale(pk, pk); g.translate(-tx0, -(y + PH / 2));
  pill(g, tx0, y, vw, PH, rgba(mix(C.amber, [255, 255, 255], 0.82), pa)); g.strokeStyle = rgba(C.amber, 0.6 * pa); g.lineWidth = 1.5; roundRect(g, tx0, y, vw, PH, PH / 2); g.stroke();
  g.fillStyle = rgba(mix(C.amber, C.white, 0.35), pa); g.fillText(vt, tx0 + 18, y + PH / 2 + 1); g.restore();
  y += PH + 10;
  g.font = `600 ${PORT ? 18 : 20}px ${MONO}`; g.fillStyle = rgba(C.grey, pa * 0.95); g.fillText('Source: ' + e.src, tx0, y + 12);
  g.restore();
  // quote, typed out under the card
  if (e.q) quote(g, t, s, top + h * sc + (cyc - top) * (1 - sc) + 26, fout);
}
function quote(g, t, s, y0, fout) {
  const e = s.e, t0 = s.a + 0.55, n = Math.floor(clamp01((t - t0) / Math.max(0.6, e.q.length * Math.min(0.035, (s.b - s.a - 1.8) / e.q.length))) * e.q.length);
  const qa = E.out(prog(t, t0 - 0.15, t0 + 0.2)) * fout;
  if (qa <= 0.004) return;
  const L = LAY, maxW = L.w - 160;
  g.save(); g.font = `italic 600 ${L.qf}px Georgia, "Times New Roman", serif`;
  const lines = wrapText(g, `“${e.q}”`, maxW), lh = L.qf * 1.22;
  const bw = Math.max(...lines.map(l => g.measureText(l).width)) + 110, bh = lines.length * lh + 34 + 44;
  const bx = L.cx - bw / 2;
  roundRect(g, bx, y0, bw, bh, 24); g.fillStyle = rgba([40, 0, 22], 0.9 * qa); g.fill();
  // little tail pointing up at the card
  g.beginPath(); g.moveTo(L.cx - 22, y0 + 1); g.lineTo(L.cx, y0 - 18); g.lineTo(L.cx + 22, y0 + 1); g.fill();
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = `rgba(252,240,246,${qa})`;
  let left = n;
  lines.forEach((l, i) => { const sh = l.slice(0, Math.max(0, left)); left -= l.length + 1; if (!sh) return; const full = g.measureText(l).width; g.textAlign = 'left'; g.fillText(sh, L.cx - full / 2, y0 + 20 + lh * (i + 0.5)); });
  g.textAlign = 'center';
  g.font = `700 ${PORT ? 24 : 26}px ${MONO}`; g.letterSpacing = '3px'; g.fillStyle = rgba(mix(C.pink, [255, 255, 255], 0.35), qa * prog(t, t0 + 0.4, t0 + 0.8));
  g.fillText(`— ${e.w}`, L.cx, y0 + bh - 30);
  g.restore();
}

// month strip along the top: where we are in the year
function monthStrip(g, t, cx, a) {
  if (a <= 0.004) return;
  const span = PORT ? 960 : 1300, y = PORT ? 62 : 56, cur = monthAt(cx);
  g.save(); g.textAlign = 'center'; g.textBaseline = 'middle';
  g.strokeStyle = rgba(C.white, 0.16 * a); g.lineWidth = 2; g.beginPath(); g.moveTo(W / 2 - span / 2, y + 26); g.lineTo(W / 2 + span / 2, y + 26); g.stroke();
  const fr = clamp01((cx - X0 + SP / 2) / (X1 - X0 + SP));
  g.strokeStyle = rgba(C.pink, 0.9 * a); g.lineWidth = 4; g.beginPath(); g.moveTo(W / 2 - span / 2, y + 26); g.lineTo(W / 2 - span / 2 + span * fr, y + 26); g.stroke();
  MONTHS.forEach((m, i) => {
    const x = W / 2 - span / 2 + span * (i + 0.5) / 12, on = i === cur, past = i < cur;
    g.font = `${on ? 800 : 700} ${on ? (PORT ? 28 : 30) : (PORT ? 21 : 23)}px ${MONO}`; g.letterSpacing = '2px';
    g.fillStyle = rgba(on ? C.pink : C.white, a * (on ? 1 : past ? 0.6 : 0.3)); g.fillText(m, x, y);
  });
  g.restore();
}
function monthAt(cx) { let m = 0; BOUNDS.forEach(b => { if (cx >= b.x - 0.6) m = b.m; }); return m; }

// small tile standing on the rail
function railTile(g, s, t, focus, vis = 1) {
  const q = P(s.x, 1.25, 0), q0 = P(s.x, 0, 0);
  if (!q || !q0) return null;
  const k = kS(q), a = fog(q[3]) * (1 - 0.65 * focus) * vis;
  if (a <= 0.01) return q;
  g.beginPath(); g.moveTo(q0[0], q0[1]); g.lineTo(q[0], q[1] + 46 * k); glowStroke(g, s.e.m ? C.pink : C.purple, a * 0.6, 1.4);
  const S = 92 * k;
  if (!icons(s.e).length) { dot(g, q[0], q[1], 14 * k, s.e.m ? C.pink : C.purple, a * 0.9); dot(g, q[0], q[1], 6 * k, C.white, a); if (k > 0.5) label(g, s.e.n || s.e.d, q[0], q[1] + 40 * k, a * 0.9 * clamp01((k - 0.5) * 3), { size: Math.round(22 * k), c: s.e.m ? C.pink : C.purple, ls: 2 }); return q; }
  roundRect(g, q[0] - S / 2, q[1] - S / 2, S, S, 16 * k); g.fillStyle = `rgba(255,255,255,${0.86 * a})`; g.fill();
  glowStroke(g, s.e.m ? C.pink : C.white, a * (s.e.m ? 0.7 : 0.3), 1.3);
  drawIcons(g, icons(s.e), q[0], q[1], S, a);
  if (k > 0.5) label(g, s.e.n || s.e.d, q[0], q[1] + S / 2 + 26 * k, a * 0.9 * clamp01((k - 0.5) * 3), { size: Math.round(22 * k), c: s.e.m ? C.pink : C.purple, ls: 2 });
  return q;
}

const GRID = PORT ? { cols: 7, cell: 120, ts: 102, cy: 575 } : { cols: 11, cell: 126, ts: 106, cy: 405 };
const mosP = (s, t, mos) => { const i = SLOTS.indexOf(s); return E.io(clamp01((t - mos - (i / SLOTS.length) * 1.3 - hash(i, 901) * 0.35) / 1.3)); };
function mosaic(g, t, mos, cx) {
  const G = GRID, WALL = SLOTS.filter(s => icons(s.e).length), rows = Math.ceil(WALL.length / G.cols), last = CUES.at(-1).end + 3.9;  // the light runs across once the wall has formed
  WALL.forEach((s, i) => {
    const m = mosP(s, t, mos);
    if (m <= 0) return;
    const r = Math.floor(i / G.cols), c = i % G.cols, n = r === rows - 1 ? WALL.length - r * G.cols : G.cols;
    const gx = W / 2 + (c - (n - 1) / 2) * G.cell, gy = G.cy + (r - (rows - 1) / 2) * G.cell;
    const q = P(s.x, 1.25, 0), from = q && q[0] > -200 && q[0] < W + 200 ? [q[0], q[1], 92 * kS(q)] : [s.x < cx ? -160 : W + 160, H * 0.72, 92];
    const arc = Math.sin(Math.PI * m) * (hash(i, 902) - 0.5) * 260;
    const x = lerp(from[0], gx, m), y = lerp(from[1], gy, m) + arc, S = lerp(from[2], G.ts, m);
    const pulse = bump(t - last, 0.15 + (c / G.cols) * 0.9 + r * 0.06, 0.02);
    const sz = S * (1 + 0.12 * pulse);
    if (pulse > 0.02) dot(g, x, y, sz * 0.75, s.e.m ? C.pink : C.amber, pulse * 0.55);
    roundRect(g, x - sz / 2, y - sz / 2, sz, sz, 18); g.fillStyle = `rgba(255,255,255,${0.9})`; g.fill();
    glowStroke(g, mix(s.e.m ? C.pink : C.white, C.amber, pulse), 0.3 + 0.5 * pulse + (s.e.m ? 0.35 : 0), 1.3 + pulse);
    drawIcons(g, icons(s.e), x, y, sz, 1);
  });
}
// the meme: a pelican riding a bicycle (the classic "draw an SVG of…" LLM test), drawn flat and a bit janky on purpose.
// It rides the rail just behind the camera's focus; wheels and pedals turn with the distance travelled.
const PEL = { ink: '#280016', body: '#FFFFFF', wing: '#ECE6EA', beak: '#F5A623', pouch: '#FFD15C', frame: '#E5334B', fork: '#FFC300', leg: '#F07A1A' };
function pelicanBike(g, x, y, s, ang, rot, a) {
  g.save(); g.translate(x, y); g.rotate(ang); g.scale(s, s); g.globalAlpha = a;
  g.lineCap = 'round'; g.lineJoin = 'round';
  const R = 22, RW = [-36, -R], FW = [36, -R], BB = [-3, -20], ST = [-12, -50], HT = [24, -52];
  // speed lines
  g.strokeStyle = 'rgba(233,75,180,0.55)'; g.lineWidth = 3;
  [[-70, -60, 22], [-78, -44, 30], [-66, -28, 18]].forEach(([lx, ly, l], i) => { const o = (rot * 6 + i * 9) % 14; g.beginPath(); g.moveTo(lx - o, ly); g.lineTo(lx - o - l, ly); g.stroke(); });
  // shadow
  g.fillStyle = 'rgba(40,0,22,0.12)'; g.beginPath(); g.ellipse(0, 2, 62, 5, 0, 0, 6.2832); g.fill();
  // wheels
  [RW, FW].forEach(([wx, wy]) => {
    g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.arc(wx, wy, R, 0, 6.2832); g.fill();
    g.strokeStyle = 'rgba(40,0,22,0.45)'; g.lineWidth = 1.3;
    for (let i = 0; i < 8; i++) { const an = rot + i * 0.7854; g.beginPath(); g.moveTo(wx, wy); g.lineTo(wx + Math.cos(an) * R, wy + Math.sin(an) * R); g.stroke(); }
    g.strokeStyle = PEL.ink; g.lineWidth = 4.5; g.beginPath(); g.arc(wx, wy, R, 0, 6.2832); g.stroke();
    g.fillStyle = PEL.ink; g.beginPath(); g.arc(wx, wy, 3, 0, 6.2832); g.fill();
  });
  // far leg, then frame, then near leg (so the bike sits between them)
  const cr = rot * 0.8, p1 = [BB[0] + Math.cos(cr) * 9, BB[1] + Math.sin(cr) * 9], p2 = [BB[0] - Math.cos(cr) * 9, BB[1] - Math.sin(cr) * 9], hip = [-6, -56];
  const leg = (p, w) => { g.strokeStyle = PEL.leg; g.lineWidth = w; g.beginPath(); g.moveTo(hip[0], hip[1]); g.lineTo((hip[0] + p[0]) / 2 + 7, (hip[1] + p[1]) / 2); g.lineTo(p[0], p[1]); g.stroke(); g.lineWidth = w + 1; g.beginPath(); g.moveTo(p[0] - 4, p[1]); g.lineTo(p[0] + 6, p[1]); g.stroke(); };
  leg(p2, 3.2);
  g.strokeStyle = PEL.frame; g.lineWidth = 4.5;
  g.beginPath(); g.moveTo(RW[0], RW[1]); g.lineTo(BB[0], BB[1]); g.lineTo(ST[0], ST[1]); g.lineTo(RW[0], RW[1]); g.moveTo(ST[0], ST[1]); g.lineTo(HT[0], HT[1]); g.lineTo(BB[0], BB[1]); g.stroke();
  g.strokeStyle = PEL.fork; g.beginPath(); g.moveTo(HT[0], HT[1]); g.lineTo(FW[0], FW[1]); g.stroke();
  g.strokeStyle = PEL.ink; g.lineWidth = 4; g.beginPath(); g.moveTo(HT[0], HT[1]); g.lineTo(HT[0] - 2, HT[1] - 9); g.quadraticCurveTo(HT[0] + 8, HT[1] - 14, HT[0] + 12, HT[1] - 8); g.stroke();
  g.beginPath(); g.moveTo(ST[0] - 7, ST[1] - 2); g.lineTo(ST[0] + 6, ST[1] - 2); g.stroke();
  g.strokeStyle = PEL.ink; g.lineWidth = 2.5; g.beginPath(); g.moveTo(p1[0], p1[1]); g.lineTo(p2[0], p2[1]); g.stroke();
  // body, tail, wing
  g.strokeStyle = PEL.ink; g.lineWidth = 2.6;
  g.beginPath(); for (let i = 0; i < 4; i++) { g.moveTo(-30, -64 + i * 5); g.lineTo(-42, -68 + i * 7); } g.stroke();
  g.fillStyle = PEL.body; g.beginPath(); g.ellipse(-6, -68, 27, 19, -0.12, 0, 6.2832); g.fill(); g.stroke();
  g.fillStyle = PEL.wing; g.beginPath(); g.ellipse(2, -66, 17, 9, -0.25, 0, 6.2832); g.fill(); g.stroke();
  leg(p1, 3.6);
  // neck + head (bobs with the pedalling)
  const hb = Math.sin(cr * 2) * 1.5, HX = 14, HY = -104 + hb;
  g.strokeStyle = PEL.ink; g.lineWidth = 9; g.beginPath(); g.moveTo(8, -78); g.quadraticCurveTo(4, -92, HX - 2, HY + 4); g.stroke();
  g.strokeStyle = PEL.body; g.lineWidth = 5.5; g.stroke();
  g.fillStyle = PEL.body; g.strokeStyle = PEL.ink; g.lineWidth = 2.6; g.beginPath(); g.arc(HX, HY, 10, 0, 6.2832); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(HX - 4, HY - 9); g.lineTo(HX - 6, HY - 16); g.moveTo(HX, HY - 10); g.lineTo(HX, HY - 17); g.moveTo(HX + 4, HY - 9); g.lineTo(HX + 6, HY - 15); g.stroke();
  // beak with the big pouch
  g.fillStyle = PEL.pouch; g.beginPath(); g.moveTo(HX + 7, HY + 2); g.quadraticCurveTo(HX + 22, HY + 26, HX + 40, HY + 6); g.lineTo(HX + 46, HY); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = PEL.beak; g.beginPath(); g.moveTo(HX + 6, HY - 4); g.lineTo(HX + 50, HY - 1); g.lineTo(HX + 7, HY + 3); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = PEL.ink; g.beginPath(); g.arc(HX + 3, HY - 3, 2.2, 0, 6.2832); g.fill();
  g.restore();
}
function pelicanRide(g, t, cx, a) {
  if (a <= 0.01) return;
  const off = -1.65, ent = ss(t, TITLE_END - 0.6, TITLE_END + 1.6);
  const px = cx + off - (1 - ent) * 9;  // rolls in from the left as the rail is drawn
  const q = P(px, 0, 0), q2 = P(px + 0.6, 0, 0);
  if (!q || !q2) return;
  const k = kS(q), ang = Math.atan2(q2[1] - q[1], q2[0] - q[0]), bob = Math.abs(Math.sin(px * 3)) * 2 * k;
  const s = (PORT ? 1.15 : 1.02) * k, al = a * fog(q[3]);
  pelicanBike(g, q[0], q[1] - bob, s, ang, px * 2.6, al);
  // the prompt it came from, on the way in
  const pa = al * ss(t, TITLE_END + 0.8, TITLE_END + 1.3) * (1 - ss(t, TITLE_END + 6.0, TITLE_END + 6.6));
  if (pa > 0.01) label(g, '> svg: a pelican riding a bicycle', q[0] + 30 * k, q[1] - 150 * s, pa, { size: Math.round((PORT ? 20 : 19) * Math.min(1.2, k)), c: C.purple, ls: 1 });
}
function sYear(g, t, K) {
  const mos = CUES.at(-1).end + 0.7, pull = ss(t, mos, mos + 2.5); PULL = pull;
  const cx = camX(t);
  setCam({ yaw: 0.44 + 0.06 * Math.sin(t * 0.21), pitch: 0.2 + 0.02 * Math.sin(t * 0.31) + 0.12 * pull, dist: 11 + 8 * pull, tx: cx, ty: 0.4, tz: 0, cy: PORT ? 760 : 800 });
  const reveal = ss(t, TITLE_END - 1.2, TITLE_END + 1.6);
  // holographic floor that moves with the camera
  const gx0 = Math.round(cx), Rf = 16;
  for (let i = -Rf; i <= Rf; i++) for (let j = -7; j <= 7; j++) {
    const x = gx0 + i, z = j * 1.1, q = P(x, -0.7, z);
    if (!q) continue;
    const edge = 1 - Math.abs(j) / 8;
    dot(g, q[0], q[1], 2.2 * kS(q), C.white, 0.16 * edge * fog(q[3]) * reveal * (1 - 0.6 * pull));
  }
  // the rail: a line through the year, with motes flowing forward along it
  const xa = Math.max(X0 - 14, cx - 30), xb = Math.min(X1 + 8, cx + 60), rl = (X0 - 14) + (X1 + 22 - X0) * reveal;
  const xe = Math.min(xb, rl), ra = reveal * (1 - pull);  // the rail gives way to the wall at the end
  g.beginPath(); let on = false;
  const rxs = [xa]; for (let x = Math.ceil(xa / 0.5) * 0.5; x < xe; x += 0.5) if (x > xa) rxs.push(x); rxs.push(xe);
  for (const x of rxs) { const q = P(x, 0, 0); if (!q) { on = false; continue; } on ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); on = true; }
  if (ra > 0.01) glowStroke(g, C.purple, 0.55 * ra, 1.6);
  for (let x = Math.ceil(xa / 0.4) * 0.4; x <= xe; x += 0.4) dot3(g, x, 0, 0, 2.4, C.purple, 0.5 * ra);
  for (let i = 0; i < 70; i++) {
    const u = (hash(i, 801) + t * (0.05 + 0.04 * hash(i, 802))) % 1, x = cx - 14 + u * 52;
    if (x > rl) continue;
    dot3(g, x, (hash(i, 803) - 0.5) * 0.22, (hash(i, 804) - 0.5) * 0.22, 3 + 2 * hash(i, 805), [C.pink, C.amber, C.purple][i % 3], 0.75 * Math.sin(Math.PI * u) * ra);
  }
  // month gates: a ring of dots around the rail with the month name under it
  BOUNDS.forEach(b => {
    if (b.x > rl || b.x < xa - 2 || b.x > xb + 2) return;
    const curM = monthAt(cx) === b.m;
    for (let i = 0; i < 44; i++) { const an = i / 44 * 6.2832 + t * 0.3; dot3(g, b.x, Math.sin(an) * 1.05, Math.cos(an) * 1.05, 2.6, curM ? C.pink : C.purple, (curM ? 0.85 : 0.5) * ra); }
    const q = P(b.x, -1.55, 0);
    if (q) label(g, MONTHS[b.m], q[0], q[1], fog(q[3]) * ra * clamp01(kS(q) * 2 - 0.3), { size: Math.max(14, Math.min(36, Math.round(40 * kS(q)))), c: curM ? C.pink : C.purple, ls: 6 });
  });
  // tiles, far to near; the one in focus is highlighted
  const vis = SLOTS.filter(s => s.x <= rl + 0.5 && s.x > xa - 1 && s.x < xb + 1);
  const proj = vis.map(s => ({ s, q: P(s.x, 1.25, 0) })).filter(o => o.q).sort((u, v) => v.q[3] - u.q[3]);
  let focusQ = null, focusS = null;
  proj.forEach(({ s }) => {
    const f = s.side ? 0 : clamp01(Math.min((t - (s.a - 0.1)) / 0.4, (s.b + 0.05 - t) / 0.3));
    const q = railTile(g, s, t, f, 1 - mosP(s, t, mos));
    if (f > 0 && q) { focusQ = q; focusS = s; }
  });
  pelicanRide(g, t, cx, reveal * (1 - pull));
  // close: every tile flies off the rail into one wall of the whole year, then a light runs across it
  if (pull > 0) mosaic(g, t, mos, cx);
  // the big card(s): particles leave the rail tile and build the card
  SLOTS.forEach(s => {
    if (s.side || t < s.a - 0.2 || t > s.b + 0.2) return;
    const q = P(s.x, 1.25, 0) || [W / 2, H * 0.7];
    // the tether from the tile to the card
    const fa = clamp01(Math.min((t - s.a) / 0.3, (s.b - t) / 0.3));
    if (fa > 0) { g.beginPath(); g.moveTo(q[0], q[1] - 40 * kS(q)); g.lineTo(LAY.cx, LAY.cy + 100); g.setLineDash([3, 9]); glowStroke(g, s.e.m ? C.pink : C.purple, 0.35 * fa, 1.2); g.setLineDash([]); }
    bigCard(g, t, s, q[0], q[1]);
  });
  monthStrip(g, t, cx, reveal * (1 - pull));
}


// ============================================================
// timeline + compositing
// ============================================================
const GROUP_DEFS = [
  { scenes: ['hook', 'jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec', 'close'], fn: sYear },
];
let CUES = [], GROUPS = [], DURATION = 0;
function setup(data) {
  CUES = data.cues; DURATION = data.duration;
  GROUPS = GROUP_DEFS.map(d => {
    const idx = CUES.map((c, i) => d.scenes.includes(c.scene) ? i : -1).filter(i => i >= 0);
    return { fn: d.fn, K: idx.map(i => CUES[i]), first: idx[0] };
  });
  GROUPS.forEach((G, i) => G.b0 = i === 0 ? -100 : CUES[G.first].start - 0.55);
  GROUPS.forEach((G, i) => G.b1 = i < GROUPS.length - 1 ? GROUPS[i + 1].b0 : 1e9);
  setupYear();
}
const FADE = 0.45;
const groupAlpha = (G, t) => Math.min(clamp01((t - G.b0 + FADE) / (2 * FADE)), clamp01((G.b1 + FADE - t) / (2 * FADE)));

// phone-sized captions
function captions(g, t) {
  const c = CUES.find(c => t >= c.start - 0.12 && t <= c.end + 0.2);
  if (!c) return;
  const a = Math.min(prog(t, c.start - 0.12, c.start + 0.04), 1 - prog(t, c.end + 0.04, c.end + 0.2));
  g.save();
  const fs = PORT ? 54 : 58, maxW = PORT ? W - 150 : 1560;
  g.font = `700 ${fs}px ${SANS}`;
  const words = c.text.split(' '), mw = s => g.measureText(s).width;
  // fewest lines that fit, then the split with the narrowest widest line
  let lines = [c.text];
  for (let n = 2; mw(lines.reduce((a, b) => mw(a) > mw(b) ? a : b)) > maxW && n <= 4; n++) {
    let best = null;
    const rec = (i, k, acc) => {
      if (k === 1) { const l = [...acc, words.slice(i).join(' ')], m = Math.max(...l.map(mw)); if (!best || m < best[0]) best = [m, l]; return; }
      for (let j = i + 1; j <= words.length - k + 1; j++) rec(j, k - 1, [...acc, words.slice(i, j).join(' ')]);
    };
    if (words.length >= n) { rec(0, n, []); lines = best[1]; }
  }
  const lh = Math.round(fs * 1.24), bw = Math.max(...lines.map(mw)) + 64, bh = lines.length * lh + 26;
  const by = H - 32 - bh;
  g.globalAlpha = a;
  roundRect(g, W / 2 - bw / 2, by, bw, bh, 16); g.fillStyle = LIGHT ? 'rgba(40,0,22,0.9)' : 'rgba(3,4,12,0.74)'; g.fill();
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = LIGHT ? 'rgba(249,247,245,0.98)' : 'rgba(255,255,255,0.97)';
  lines.forEach((l, i) => g.fillText(l, W / 2, by + 13 + lh * (i + 0.5) + 2));
  g.restore();
}

// end card: the Fireworks logo (vector, from fireworks.ai) with a small burst from its mark
const LOGO = new Image(); LOGO.src = 'fireworks-logo.svg';
const END_T = 3.0;  // seconds of logo at the end
function endCard(g, t) {
  const t0 = DURATION - END_T + 0.2, a = E.out(prog(t, t0, t0 + 0.8));
  if (a <= 0 || !LOGO.naturalWidth) return;
  const lw = PORT ? 860 : 880, cyL = PORT ? 610 : 505, lh = lw / 8, sc = 0.965 + 0.035 * a, x = W / 2 - lw * sc / 2, y = cyL - lh * sc / 2;
  // sparks fly out of the mark (it sits in the logo's left ~16%)
  const mx = x + lw * sc * 0.078, my = y + lh * sc * 0.42, st = t - t0 - 0.15;
  if (st > 0 && st < 1.6) for (let i = 0; i < 70; i++) {
    const f = st / 1.6, an = -Math.PI * (0.05 + 0.9 * hash(i, 600)), R = (80 + 260 * hash(i, 601)) * E.out(f);
    dot(g, mx + Math.cos(an) * R, my + Math.sin(an) * R + 60 * f * f, 4.5 + 5.5 * hash(i, 602), [C.pink, C.amber, C.purple][i % 3], (1 - f) * 0.9);
  }
  g.save(); g.globalAlpha = a; g.drawImage(LOGO, x, y, lw * sc, lh * sc); g.restore();
  label(g, 'fireworks.ai', W / 2, cyL + 170, prog(t, t0 + 0.5, t0 + 1.1), { size: 34, c: C.white, alpha: 0.7, ls: 6 });
}
const off = document.createElement('canvas'); off.width = W * SS; off.height = H * SS;
const og = off.getContext('2d');
function renderFrame(t) {
  ctx.setTransform(SS, 0, 0, SS, 0, 0);
  background(ctx, t);
  hud(ctx, t);
  const sceneOut = 1 - E.io(prog(t, DURATION - END_T - 0.4, DURATION - END_T + 0.3));
  for (const G of GROUPS) {
    const a = groupAlpha(G, t) * sceneOut;
    if (a <= 0.002) continue;
    og.setTransform(SS, 0, 0, SS, 0, 0);
    og.globalCompositeOperation = 'source-over'; og.clearRect(0, 0, W, H);
    og.globalCompositeOperation = BLEND;
    G.fn(og, t, G.K);
    const entering = t < (G.b0 + G.b1) / 2, sc = 1 + 0.04 * (1 - a) * (entering ? -1 : 1);
    ctx.save(); ctx.globalCompositeOperation = BLEND; ctx.globalAlpha = a;
    ctx.drawImage(off, W / 2 - W * sc / 2, H / 2 - H * sc / 2, W * sc, H * sc);
    ctx.restore();
  }
  ctx.save(); ctx.globalCompositeOperation = BLEND; title(ctx, t); ctx.restore();
  vignette(ctx);
  captions(ctx, t);
  ctx.save(); ctx.globalCompositeOperation = BLEND; endCard(ctx, t); ctx.restore();
  const fb = 1 - prog(t, 0, 0.6);
  if (fb > 0) { ctx.fillStyle = LIGHT ? `rgba(248,247,245,${fb})` : `rgba(0,0,0,${fb})`; ctx.fillRect(0, 0, W, H); }
}

window.ready = (async () => {
  const data = await (await fetch('cues.json', { cache: 'no-store' })).json();
  try { await LOGO.decode(); } catch (e) { }
  await Promise.all(Object.values(IMG).map(i => i.decode().then(() => HAS.add(i.rel)).catch(() => {})));
  await (window.FONTS_READY || 0); await document.fonts.ready;
  setup(data);
  if (window.GAME) { window.gameStart(); return 0; }
  window.DURATION = DURATION;
  const q = new URLSearchParams(location.search);
  if (q.has('t')) renderFrame(+q.get('t'));
  else if (q.has('play') || !navigator.webdriver) {
    const t0 = performance.now() / 1000 - (+q.get('from') || 0);
    const loop = () => { renderFrame((performance.now() / 1000 - t0) % DURATION); requestAnimationFrame(loop); };
    loop();
  }
  return DURATION;
})();
window.renderFrame = renderFrame;
window.captionImage = text => {
  const keep = CUES; CUES = [{ text, start: 0, end: 1e9 }];
  ctx.clearRect(0, 0, W, H); captions(ctx, 0.5); CUES = keep;
  return cv.toDataURL('image/png').slice(22);
};
