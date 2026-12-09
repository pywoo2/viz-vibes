// wc.js: the watercolor-on-crumpled-paper look for the 2026 review.
// Loaded after anim.js; its function declarations replace anim.js's drawing functions (same globals, same timing).
const HEAD = '"Arial Rounded MT Bold", Nunito, ' + SANS;
const HAND = 'Noteworthy, "Chalkboard SE", "Patrick Hand", ' + SANS;
const TYPE = '"American Typewriter", "Special Elite", ' + MONO;
const INK = [52, 18, 40];
const PAPER = img('tex/paper.jpg'), CREASE = img('tex/crease.jpg');
const WASH = { rose: [240, 150, 190], peach: [246, 172, 128], lav: [180, 160, 232], butter: [244, 200, 100], mint: [130, 200, 180], sky: [140, 185, 235] };
const MONTH_WASH = [WASH.sky, WASH.rose, WASH.mint, WASH.butter, WASH.lav, WASH.peach, WASH.sky, WASH.mint, WASH.rose, WASH.butter, WASH.lav, WASH.peach];
const BOIL = t => Math.floor(t * 8);  // hand-drawn lines are redrawn 8 times a second, like hand animation
const gauss = (i, s) => { const u = Math.max(1e-6, hash(i, s)), v = hash(i, s + 0.5); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.2832 * v); };
const spring = p => 1 - Math.exp(-6 * p) * Math.cos(11 * p);  // pops past 1, wobbles, settles

// ---------- watercolor + ink helpers ----------
function deform(pts, depth, amp, seed) {
  for (let d = 0; d < depth; d++) {
    const o = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length]; o.push(a);
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]), k = i * 13 + d * 797 + seed * 101;
      o.push([(a[0] + b[0]) / 2 + gauss(k, 3.1) * amp * len, (a[1] + b[1]) / 2 + gauss(k, 4.7) * amp * len]);
    }
    pts = o; amp *= 0.7;
  }
  return pts;
}
function rrPts(x, y, w, h, r, n = 6) {
  const o = [], cs = [[x + w - r, y + r, -Math.PI / 2], [x + w - r, y + h - r, 0], [x + r, y + h - r, Math.PI / 2], [x + r, y + r, Math.PI]];
  cs.forEach(([cx, cy, a0]) => { for (let i = 0; i <= n; i++) { const a = a0 + i / n * Math.PI / 2; o.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } });
  return o;
}
function resample(pts, step, closed = true) {
  const o = [], n = pts.length;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = pts[i], b = pts[(i + 1) % n], m = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let j = 0; j < m; j++) o.push([a[0] + (b[0] - a[0]) * j / m, a[1] + (b[1] - a[1]) * j / m]);
  }
  if (!closed) o.push(pts[n - 1]);
  return o;
}
function smoothPath(g, p, closed) {
  const n = p.length; if (n < 2) return;
  if (n < 3) { g.moveTo(p[0][0], p[0][1]); g.lineTo(p[1][0], p[1][1]); return; }
  if (closed) {
    g.moveTo((p[n - 1][0] + p[0][0]) / 2, (p[n - 1][1] + p[0][1]) / 2);
    for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; g.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); }
    g.closePath();
  } else {
    g.moveTo(p[0][0], p[0][1]);
    for (let i = 1; i < n - 1; i++) { const a = p[i], b = p[i + 1]; g.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); }
    g.lineTo(p[n - 1][0], p[n - 1][1]);
  }
}
const jit = (p, amp, seed, b) => p.map((q, i) => [q[0] + (hash(i, seed + b * 0.37) - 0.5) * 2 * amp, q[1] + (hash(i, seed + b * 0.37 + 0.5) - 0.5) * 2 * amp]);
// a sketchy ink line: two passes, slightly different, redrawn with the boil
function ink(g, pts, closed, seed, t, o = {}) {
  const a = o.a ?? 1; if (a <= 0.004) return;
  const amp = o.amp ?? 1.6, lw = o.lw ?? 2.6, col = o.c || INK, b = BOIL(t);
  g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
  for (let pass = 0; pass < (o.passes ?? 2); pass++) {
    g.beginPath(); smoothPath(g, jit(pts, amp, seed + pass * 9.1, b), closed);
    g.strokeStyle = rgba(col, a * (pass ? 0.4 : 0.88)); g.lineWidth = pass ? lw * 0.55 : lw; g.stroke();
  }
  g.restore();
}
function wcPaint(g, poly, col, seed, o = {}) {
  const layers = o.layers ?? 26, al = o.alpha ?? 0.05, amp = o.amp ?? 0.02;
  const base = deform(poly, 2, amp * 1.4, seed);
  for (let i = 0; i < layers; i++) {
    const p = deform(base, 3, amp, seed * 31 + i + 1);
    g.beginPath(); p.forEach((q, j) => j ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath();
    g.fillStyle = rgba(col, al); g.fill();
    if (i % 3 === 0) { g.strokeStyle = rgba(mix(col, INK, 0.3), al * 1.1); g.lineWidth = 1.5; g.stroke(); }  // pigment pools at the edge
  }
}
const WC = new Map();
function washCanvas(w, h, r, col, seed, o = {}) {
  const key = `${w | 0}x${h | 0}r${r}s${seed}c${col}a${o.alpha}`;
  if (WC.has(key)) return WC.get(key);
  const pad = 40, c = document.createElement('canvas'); c.width = Math.ceil((w + pad * 2) * SS); c.height = Math.ceil((h + pad * 2) * SS);
  const g = c.getContext('2d'); g.scale(SS, SS);
  wcPaint(g, o.ellipse ? ellipsePts(pad + w / 2, pad + h / 2, w / 2, h / 2) : rrPts(pad, pad, w, h, r), col, seed, o);
  for (let i = 0; i < w * h / 700; i++) {  // granulation
    g.fillStyle = rgba(mix(col, INK, 0.35), 0.04 + 0.07 * hash(i, seed + 0.9));
    g.beginPath(); g.arc(pad + hash(i, seed + 0.3) * w, pad + hash(i, seed + 0.7) * h, 0.6 + 1.8 * hash(i, seed + 0.11), 0, 6.2832); g.fill();
  }
  const v = { c, pad }; WC.set(key, v); return v;
}
function drawWash(g, x, y, w, h, r, col, seed, a, o = {}) {
  if (a <= 0.004) return;
  const v = washCanvas(w, h, r, col, seed, o);
  g.save(); g.globalAlpha = Math.min(1, a); g.drawImage(v.c, x - v.pad, y - v.pad, w + v.pad * 2, h + v.pad * 2); g.restore();
}
function ellipsePts(cx, cy, rx, ry, n = 40) { const o = []; for (let i = 0; i < n; i++) { const a = i / n * 6.2832; o.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]); } return o; }
// a cut-paper shape with a slightly torn edge, cached
const DECK = new Map();
function deckle(x, y, w, h, r, seed) {
  const key = `${x | 0},${y | 0},${w | 0},${h | 0},${seed}`;
  if (!DECK.has(key)) DECK.set(key, deform(resample(rrPts(x, y, w, h, r), 60), 2, 0.012, seed));
  return DECK.get(key);
}
function fillPoly(g, p, fill) { g.beginPath(); p.forEach((q, j) => j ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); g.fillStyle = fill; g.fill(); }
function sparkle(g, x, y, r, c, a, t, seed) {  // a little 4-point doodle star
  if (a <= 0.01 || r <= 0.5) return;
  const pts = [[x, y - r], [x + r * 0.22, y - r * 0.22], [x + r, y], [x + r * 0.22, y + r * 0.22], [x, y + r], [x - r * 0.22, y + r * 0.22], [x - r, y], [x - r * 0.22, y - r * 0.22]];
  fillPoly(g, pts, rgba(c, 0.55 * a));
  ink(g, pts, true, seed, t, { a: a * 0.8, lw: 2, amp: 0.8, c: mix(c, INK, 0.5), passes: 1 });
}

// ---------- splotchy dots (replace the glow sprites) ----------
function sprite(c) {
  const k = (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0);
  if (sprites[k]) return sprites[k];
  const s = document.createElement('canvas'); s.width = s.height = 64;
  const g = s.getContext('2d');
  const p = deform(ellipsePts(32, 32, 22, 22, 10), 3, 0.08, (c[0] * 7 + c[1] * 3 + c[2]) % 97);
  for (let i = 0; i < 6; i++) { g.save(); g.translate(32, 32); g.scale(1 - i * 0.06, 1 - i * 0.06); g.translate(-32, -32); fillPoly(g, p, rgba(c, 0.16)); g.restore(); }
  g.beginPath(); p.forEach((q, j) => j ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); g.strokeStyle = rgba(mix(c, INK, 0.3), 0.45); g.lineWidth = 2.2; g.stroke();
  return (sprites[k] = s);
}

// ---------- paper ----------
let BGW = null;
function bgWashes() {
  const c = document.createElement('canvas'); c.width = W * SS; c.height = H * SS; const g = c.getContext('2d'); g.scale(SS, SS);
  [[0.08, 1.08, 0.42, 0.3, WASH.rose, 3], [0.94, 1.08, 0.46, 0.26, WASH.peach, 5], [0.99, -0.04, 0.2, 0.16, WASH.lav, 8], [0.0, 0.0, 0.12, 0.11, WASH.butter, 11]].forEach(([x, y, rx, ry, col, sd]) =>
    wcPaint(g, ellipsePts(x * W, y * H, rx * W, ry * H, 30), col, sd, { layers: 40, alpha: 0.022, amp: 0.07 }));
  return c;
}
function background(g, t) {
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = '#F7F2E9'; g.fillRect(0, 0, W, H);
  if (okImg(PAPER)) { g.save(); g.globalAlpha = 0.36; cover(g, PAPER, -20, -20, W + 40, H + 40); g.restore(); }
  if (!BGW) BGW = bgWashes();
  g.save(); g.globalAlpha = 0.55; g.drawImage(BGW, Math.sin(t * 0.05) * 12, Math.cos(t * 0.04) * 8, W, H); g.restore();
}
function hud() { }
function paperPass(g) {  // the folds shade everything drawn on the page
  if (!okImg(CREASE)) return;
  g.save(); g.globalCompositeOperation = 'soft-light'; g.globalAlpha = 0.26; cover(g, CREASE, -20, -20, W + 40, H + 40); g.restore();
}

// ---------- labels ----------
function label(g, text, x, y, a, o = {}) {
  if (a <= 0.004) return;
  g.save();
  const fs = o.size || 32;
  g.font = `${o.weight || 700} ${fs}px ${o.font || TYPE}`;
  g.letterSpacing = (o.ls ?? 3) + 'px';
  g.textAlign = o.align || 'center'; g.textBaseline = 'middle';
  const tw = g.measureText(text).width, bx = o.align === 'left' ? x : o.align === 'right' ? x - tw : x - tw / 2;
  roundRect(g, bx - fs * 0.4, y - fs * 0.66, tw + fs * 0.8, fs * 1.32, fs * 0.2); g.fillStyle = `rgba(255,251,244,${0.82 * a})`; g.fill();
  g.fillStyle = rgba(mix(o.c || INK, INK, 0.3), a * (o.alpha ?? 0.95));
  g.fillText(text, x, y);
  g.restore();
}

// ---------- stickers (rail tiles, wall) ----------
function sticker(g, ims, x, y, S, a, t, seed, o = {}) {
  if (a <= 0.004 || S < 2) return;
  g.save(); g.globalAlpha = a; g.translate(x, y); g.rotate(o.rot || 0);
  const p = deckle(-S / 2, -S / 2, S, S, S * 0.2, seed);
  g.shadowColor = 'rgba(70,35,30,0.22)'; g.shadowBlur = S * 0.12; g.shadowOffsetY = S * 0.05;
  fillPoly(g, p, '#FFFDF8'); g.shadowColor = 'transparent';
  if (o.tint) drawWash(g, -S / 2 + S * 0.08, -S / 2 + S * 0.08, S * 0.84, S * 0.84, S * 0.16, o.tint, seed % 50, 0.35);
  ink(g, resample(p, Math.max(8, S / 6)), true, seed, t, { lw: Math.max(1, S / 46), amp: Math.max(0.5, S / 90), c: o.ink || INK, a: 0.85 });
  g.globalAlpha = 1;
  drawIcons(g, ims, 0, 0, S, a);
  g.restore();
}
function railTile(g, s, t, focus, vis = 1) {
  const q = P(s.x, 1.25, 0), q0 = P(s.x, 0, 0);
  if (!q || !q0) return null;
  const k = Math.min(kS(q), 3), a = fog(q[3]) * (1 - 0.6 * focus) * vis;
  if (a <= 0.01) return q;
  const sd = Math.round(s.x * 10) + 17, hot = s.e.m ? C.pink : C.purple;
  ink(g, resample([[q0[0], q0[1]], [q[0], q[1] + 40 * k]], 20, false), false, sd, t, { a: a * 0.6, lw: 2 * k, amp: 1, c: [90, 70, 80], passes: 1 });  // pencil post
  const S = 92 * k, wig = 0.05 * Math.sin(t * 2.1 + s.x * 1.7), hop = Math.abs(Math.sin(t * 2.1 + s.x * 1.7)) * 5 * k;
  if (!icons(s.e).length) {
    dot(g, q[0], q[1] - hop, 20 * k, hot, a);
    if (k > 0.5) label(g, s.e.n || s.e.d, q[0], q[1] + 40 * k, a * clamp01((k - 0.5) * 3), { size: Math.round(21 * k), c: hot, ls: 1 });
    return q;
  }
  sticker(g, icons(s.e), q[0], q[1] - hop, S, a, t, sd, { rot: wig, tint: s.e.m ? WASH.rose : null });
  if (k > 0.5) label(g, s.e.n || s.e.d, q[0], q[1] + S / 2 + 26 * k, a * clamp01((k - 0.5) * 3), { size: Math.round(21 * k), c: hot, ls: 1 });
  return q;
}
function mosaic(g, t, mos, cx) {
  const G = GRID, WALL = SLOTS.filter(s => icons(s.e).length), rows = Math.ceil(WALL.length / G.cols), last = CUES.at(-1).end + 3.9;
  WALL.forEach((s, i) => {
    const m = mosP(s, t, mos);
    if (m <= 0) return;
    const r = Math.floor(i / G.cols), c = i % G.cols, n = r === rows - 1 ? WALL.length - r * G.cols : G.cols;
    const gx = W / 2 + (c - (n - 1) / 2) * G.cell, gy = G.cy + (r - (rows - 1) / 2) * G.cell;
    const q = P(s.x, 1.25, 0), from = q && q[0] > -200 && q[0] < W + 200 ? [q[0], q[1], 92 * Math.min(3, kS(q))] : [s.x < cx ? -160 : W + 160, H * 0.72, 92];
    const arc = Math.sin(Math.PI * m) * (hash(i, 902) - 0.5) * 260;
    const x = lerp(from[0], gx, m), y = lerp(from[1], gy, m) + arc, S = lerp(from[2], G.ts, m);
    const pulse = bump(t - last, 0.15 + (c / G.cols) * 0.9 + r * 0.06, 0.02);
    const sz = S * (1 + 0.14 * pulse) * (0.9 + 0.1 * spring(m));
    if (pulse > 0.02) dot(g, x, y, sz * 0.7, s.e.m ? C.pink : C.amber, pulse * 0.6);
    sticker(g, icons(s.e), x, y, sz, 1, t, i * 7 + 3, { rot: (hash(i, 905) - 0.5) * 0.12 * m + 0.25 * (1 - m) * (hash(i, 906) - 0.5), tint: s.e.m ? WASH.rose : null });
  });
}

// ---------- the big card ----------
function bigCard(g, t, s, fx, fy) {
  const e = s.e, fin = clamp01((t - (s.a - 0.1)) / 0.7), fout = 1 - ss(t, s.b - 0.3, s.b + 0.08);
  const pin = clamp01((t - (s.a - 0.12)) / 1.0);
  const A = E.out(clamp01(fin * 2.4)) * fout;
  if (A <= 0.004) return;
  const L = LAY, hot = e.m ? C.pink : C.purple, ph = media(e, t, s.a);
  const bare = !ph && !(e.l && e.l.length), vert = !!ph && PORT;
  const asp = ph ? (ph.naturalWidth || 16) / (ph.naturalHeight || 10) : 1;
  const MW = ph ? (vert ? Math.min(L.w - 72, Math.min(330, Math.max(240, (L.w - 72) / asp)) * asp) : Math.min(680, Math.max(240, 350 * asp))) : L.icon,
    MH = ph ? (vert ? Math.min(330, Math.max(240, (L.w - 72) / asp)) : Math.min(350, MW / asp)) : L.icon;
  const sd = Math.round(s.x * 10) + 3, wash = e.m ? WASH.rose : MONTH_WASH[s.m] || WASH.sky;
  g.save();
  const left = L.cx - L.w / 2, tx0 = vert || bare ? left + 48 : left + 36 + MW + 44, tw = L.cx + L.w / 2 - 44 - tx0;
  g.font = `${L.tf}px ${HEAD}`; const tl = wrapText(g, e.t, tw);
  const DH = 34, PH = 44, th = DH + 16 + tl.length * L.tf * 1.14 + 12 + 16 + PH + 10 + 24;
  const h = vert ? 36 + MH + 26 + th + 40 : bare ? th + 64 : Math.max(MH + 64, th + 64);
  const cyc = vert ? Math.max(L.cy, 128 + h / 2) : L.cy, top = cyc - h / 2;
  // pops up from its tile: overshoots, wobbles, settles at a small tilt; leaves with a little hop
  const sp = spring(pin), tilt = (hash(sd, 7) - 0.5) * 0.03, wob = 0.12 * Math.exp(-4.5 * pin) * Math.sin(12 * pin);
  const ex = 1 - fout, sc = (0.3 + 0.7 * sp) * (1 - 0.12 * ex), sq = 0.06 * Math.exp(-5 * pin) * Math.sin(13 * pin);
  const bob = Math.sin(t * 1.3 + s.x) * 4 - 40 * E.in(ex) + (1 - Math.min(1, sp)) * 30;
  const ox = lerp(fx, L.cx, Math.min(1, E.out(clamp01(pin * 2.2)))), oy = lerp(fy, cyc, Math.min(1, E.out(clamp01(pin * 2.2))));
  g.translate(ox, oy + bob); g.rotate(tilt + wob + 0.004 * Math.sin(t * 1.1 + sd)); g.scale(sc * (1 + sq), sc * (1 - sq)); g.translate(-L.cx, -cyc);
  g.globalAlpha = A;
  // panel: a piece of cream paper with a torn edge, a watercolor wash, a sketchy ink outline
  const pp = deckle(left, top, L.w, h, 30, sd);
  g.save(); g.shadowColor = 'rgba(70,35,30,0.2)'; g.shadowBlur = 22; g.shadowOffsetY = 8; fillPoly(g, pp, '#FFFCF5'); g.restore();
  drawWash(g, left + 12, top + 12, L.w - 24, h - 24, 26, wash, sd, 0.42 * A);
  ink(g, resample(pp, 34), true, sd, t, { a: A, lw: 2.8, amp: 1.7 });
  // media: a taped-on polaroid, or a sticker
  const ix = vert ? L.cx : left + 36 + MW / 2, iy = vert ? top + 36 + MH / 2 : cyc;
  const mk = clamp01((t - s.a - 0.05) / 0.8), msp = spring(mk);
  if (ph) {
    const pt = (hash(sd, 9) - 0.5) * 0.06 + 0.2 * Math.exp(-5 * mk) * Math.sin(11 * mk), drop = (1 - Math.min(1, msp)) * -70;
    g.save(); g.globalAlpha = A * clamp01(mk * 3); g.translate(ix, iy + drop); g.rotate(pt); g.scale(0.7 + 0.3 * msp, 0.7 + 0.3 * msp);
    const B = 12, fp = deckle(-MW / 2 - B, -MH / 2 - B, MW + 2 * B, MH + 2 * B + 6, 4, sd + 1);
    g.save(); g.shadowColor = 'rgba(60,30,25,0.28)'; g.shadowBlur = 16; g.shadowOffsetY = 6; fillPoly(g, fp, '#FFFFFF'); g.restore();
    g.save(); g.beginPath(); g.rect(-MW / 2, -MH / 2, MW, MH); g.clip();
    { const z = 1 + 0.07 * clamp01((t - s.a) / Math.max(1, s.b - s.a)), px = (hash(s.x, 5) - 0.5) * MW * (z - 1) * 0.8;  // slow push-in
      g.translate(px, 0); g.scale(z, z); cover(g, ph, -MW / 2, -MH / 2, MW, MH); }
    g.restore();
    ink(g, resample(fp, 40), true, sd + 2, t, { a: 0.5, lw: 1.8, amp: 1.2 });
    if (e.pc) { g.font = `600 15px ${TYPE}`; const cw2 = g.measureText(e.pc).width + 16; g.fillStyle = 'rgba(30,8,20,0.58)'; g.fillRect(-MW / 2, MH / 2 - 24, cw2, 24); g.fillStyle = 'rgba(255,255,255,0.95)'; g.textBaseline = 'middle'; g.fillText(e.pc, -MW / 2 + 8, MH / 2 - 12); }
    // two strips of washi tape slap on
    const tk = clamp01((mk - 0.45) / 0.25), ts = 1 + 0.5 * (1 - E.out(tk));
    if (tk > 0) [[-MW / 2 + 10, -MH / 2 - 4, -0.7], [MW / 2 - 10, -MH / 2 - 4, 0.7]].forEach(([x, y, r], j) => {
      g.save(); g.translate(x, y); g.rotate(r); g.scale(ts, ts); g.globalAlpha = A * tk * 0.78;
      const tp = deform(rrPts(-50, -14, 100, 28, 2, 1), 2, 0.02, sd + j * 5);
      fillPoly(g, tp, rgba(j ? WASH.butter : WASH.rose, 1));
      g.save(); g.clip(); g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineWidth = 5; for (let k = -60; k < 60; k += 14) { g.beginPath(); g.moveTo(k, -20); g.lineTo(k + 20, 20); g.stroke(); } g.restore();
      g.restore();
    });
    g.restore();
    // logo sticker on the photo's corner
    const bk = spring(clamp01((mk - 0.35) / 0.6)), bs = (vert ? 84 : 76) * Math.max(0.01, bk), bx = ix + MW / 2 - bs * 0.15, by = iy - MH / 2 + bs * 0.1;
    if (e.l && bk > 0.01) sticker(g, icons(e), bx, by, bs, A, t, sd + 4, { rot: 0.12 + 0.05 * Math.sin(t * 1.7), tint: e.m ? WASH.rose : null });
  } else if (!bare) {
    sticker(g, icons(e), ix, iy - (1 - Math.min(1, msp)) * 50, L.icon * (0.6 + 0.4 * msp), A * clamp01(mk * 3), t, sd + 4, { rot: -0.05 + 0.04 * Math.sin(t * 1.6 + sd) });
  }
  // text
  const ta = A * ss(fin, 0.25, 0.6);
  let y = vert ? top + 36 + MH + 26 : top + (h - th) / 2;
  g.textBaseline = 'middle'; g.textAlign = 'left';
  g.font = `700 ${PORT ? 27 : 30}px ${TYPE}`; g.letterSpacing = '3px'; g.fillStyle = rgba(hot, ta);
  g.fillText(e.d, tx0, y + DH / 2);
  if (e.m) {  // a rubber stamp thumps down
    const dw = g.measureText(e.d).width + 26, sk = clamp01((fin - 0.42) / 0.14), stS = lerp(2.4, 1, E.in(sk));
    if (sk > 0) {
      g.save(); g.translate(tx0 + dw + 52, y + DH / 2); g.rotate(-0.13); g.scale(stS, stS); g.globalAlpha = sk * 0.9;
      g.font = `${PORT ? 22 : 24}px ${HEAD}`; g.letterSpacing = '4px'; const mw = g.measureText('MEME').width + 26;
      const red = [214, 38, 76];
      g.strokeStyle = rgba(red, 1); g.lineWidth = 3; roundRect(g, -mw / 2, -19, mw, 38, 6); g.stroke(); g.lineWidth = 1.4; roundRect(g, -mw / 2 + 4, -15, mw - 8, 30, 4); g.stroke();
      g.fillStyle = rgba(red, 1); g.textAlign = 'center'; g.fillText('MEME', 2, 2);
      for (let i = 0; i < 26; i++) { g.fillStyle = 'rgba(255,250,240,0.8)'; g.beginPath(); g.arc((hash(i, sd + 0.2) - 0.5) * mw, (hash(i, sd + 0.4) - 0.5) * 36, 0.6 + 1.6 * hash(i, sd + 0.6), 0, 6.2832); g.fill(); }  // missing ink
      g.restore();
    }
  }
  g.letterSpacing = '0px';
  y += DH + 16;
  g.font = `${L.tf}px ${HEAD}`;
  let wi = 0;  // the headline hops in word by word
  tl.forEach(l => { let x = tx0; l.split(' ').forEach(w => {
    const k = clamp01((fin - 0.3 - wi * 0.06) / 0.2), ww = g.measureText(w).width, hop = (1 - E.back(k)) * 26, sqz = 1 + 0.25 * Math.exp(-6 * k) * Math.sin(12 * k);
    g.save(); g.translate(x + ww / 2, y + L.tf * 0.58 + hop); g.scale(1 / sqz, sqz); g.fillStyle = rgba(INK, A * k); g.fillText(w, -ww / 2, 0); g.restore();
    x += g.measureText(w + ' ').width; wi++; }); y += L.tf * 1.14; });
  y += 12 + 16;
  // proof it went viral: a painted badge; the count ticks up
  const pa = A * clamp01((fin - 0.55) / 0.15), pk = spring(clamp01((fin - 0.55) / 0.5)), cu = E.out(clamp01((t - s.a - 0.5) / 1.3));
  const vt = e.v.replace(/\d[\d,]*/, m => Math.round(+m.replace(/,/g, '') * cu).toLocaleString('en-US'));
  g.font = `${PORT ? 22 : 24}px ${HEAD}`; const vw = g.measureText(e.v).width + 40;
  g.save(); g.translate(tx0, y + PH / 2); g.scale(pk, pk); g.translate(-tx0, -(y + PH / 2));
  drawWash(g, tx0, y, vw, PH, PH / 2, WASH.butter, sd + 7, pa, { alpha: 0.07, layers: 22 });
  g.fillStyle = rgba([150, 60, 10], pa); g.fillText(vt, tx0 + 20, y + PH / 2 + 1); g.restore();
  y += PH + 10;
  g.font = `${PORT ? 18 : 20}px ${TYPE}`; g.fillStyle = rgba([105, 90, 92], pa); g.fillText('Source: ' + e.src, tx0, y + 12);
  // doodle sparkles pop around the card as it lands
  [[left - 6, top + 26, 26], [left + L.w + 4, top + h * 0.32, 20], [left + L.w * 0.62, top - 8, 16], [left + 30, top + h + 4, 14]].forEach(([x, y2, r], j) => {
    const k = clamp01((pin - 0.18 - j * 0.07) / 0.35), tw2 = 0.85 + 0.15 * Math.sin(t * 4 + j * 2);
    sparkle(g, x, y2, r * spring(k) * tw2, [C.pink, C.amber, WASH.lav, WASH.mint][j], A * clamp01(k * 4), t, sd + j);
  });
  g.restore();
  if (e.q) quote(g, t, s, top + h * Math.min(1, sc) + (cyc - top) * (1 - Math.min(1, sc)) + 30 + bob, fout);
}
function quote(g, t, s, y0, fout) {
  const e = s.e, t0 = s.a + 0.55, n = Math.floor(clamp01((t - t0) / Math.max(0.6, e.q.length * Math.min(0.035, (s.b - s.a - 1.8) / e.q.length))) * e.q.length);
  const qk = clamp01((t - t0 + 0.15) / 0.7), qa = clamp01(qk * 3) * fout;
  if (qa <= 0.004) return;
  const L = LAY, maxW = L.w - 160, qf = L.qf + 2;
  g.save(); g.font = `700 ${qf}px ${HAND}`;
  const lines = wrapText(g, `“${e.q}”`, maxW), lh = qf * 1.18;
  const bw = Math.max(...lines.map(l => g.measureText(l).width)) + 110, bh = lines.length * lh + 34 + 44;
  const bx = L.cx - bw / 2, sd = Math.round(s.x * 10) + 40, sp = spring(qk);
  g.translate(L.cx, y0); g.scale(0.5 + 0.5 * sp, 0.5 + 0.5 * sp); g.rotate((hash(sd, 3) - 0.5) * 0.03); g.translate(-L.cx, -y0);
  g.globalAlpha = qa;
  const bp = deckle(bx, y0, bw, bh, 26, sd);
  g.save(); g.shadowColor = 'rgba(40,10,25,0.25)'; g.shadowBlur = 14; g.shadowOffsetY = 5; fillPoly(g, bp, 'rgba(58,16,42,0.95)'); g.restore();
  fillPoly(g, [[L.cx - 24, y0 + 3], [L.cx + 4, y0 - 22], [L.cx + 22, y0 + 3]], 'rgba(58,16,42,0.95)');
  ink(g, resample(bp, 40), true, sd, t, { a: 0.5, lw: 2, amp: 1.4, c: [20, 4, 12], passes: 1 });
  g.textBaseline = 'middle'; g.fillStyle = 'rgba(255,244,236,0.98)';
  let left = n;
  lines.forEach((l, i) => { const sh = l.slice(0, Math.max(0, left)); left -= l.length + 1; if (!sh) return; const full = g.measureText(l).width; g.textAlign = 'left'; g.fillText(sh, L.cx - full / 2, y0 + 20 + lh * (i + 0.5)); });
  g.textAlign = 'center';
  g.font = `700 ${PORT ? 23 : 25}px ${TYPE}`; g.letterSpacing = '2px'; g.fillStyle = rgba(mix(C.pink, [255, 255, 255], 0.4), prog(t, t0 + 0.4, t0 + 0.8));
  g.fillText(`— ${e.w}`, L.cx, y0 + bh - 30);
  g.restore();
}

// ---------- month strip: typewriter months, a painted progress stroke, the current month circled by hand ----------
function monthStrip(g, t, cx, a) {
  if (a <= 0.004) return;
  const span = PORT ? 960 : 1300, y = PORT ? 62 : 56, cur = monthAt(cx), x0 = W / 2 - span / 2;
  g.save(); g.textAlign = 'center'; g.textBaseline = 'middle';
  ink(g, resample([[x0, y + 28], [x0 + span, y + 28]], 40, false), false, 71, t, { a: a * 0.35, lw: 2, amp: 1, passes: 1 });
  const fr = clamp01((cx - X0 + SP / 2) / (X1 - X0 + SP));
  if (fr > 0.002) { g.strokeStyle = rgba(C.pink, 0.55 * a); g.lineCap = 'round'; [7, 4].forEach((lw, j) => { g.lineWidth = lw; g.beginPath(); smoothPath(g, jit(resample([[x0, y + 28], [x0 + span * fr, y + 28]], 30, false), 1.2, 80 + j, 0), false); g.stroke(); }); }
  MONTHS.forEach((m, i) => {
    const x = x0 + span * (i + 0.5) / 12, on = i === cur, past = i < cur;
    g.font = `700 ${on ? (PORT ? 25 : 30) : (PORT ? 18 : 23)}px ${TYPE}`; g.letterSpacing = PORT ? '0px' : '2px';
    g.fillStyle = rgba(on ? C.pink : INK, a * (on ? 1 : past ? 0.6 : 0.3)); g.fillText(m, x, y);
    if (on) {
      const b = BOIL(t), pts = []; for (let k = 0; k <= 26; k++) { const an = -2.2 + k / 24 * 6.2832; pts.push([x + Math.cos(an) * (PORT ? 38 : 46) * (1 + 0.04 * Math.sin(k * 3 + b)), y + Math.sin(an) * (PORT ? 21 : 24)]); }
      ink(g, pts, false, 300 + i, t, { a: a * 0.85, lw: 2.6, amp: 1.2, c: C.pink, passes: 1 });
    }
  });
  g.restore();
}

// ---------- the pelican, now a little 3D model you can fly around ----------
const PEL3 = { body: [255, 255, 255], shade: [150, 160, 205], wing: [236, 228, 236], beak: [245, 160, 35], pouch: [255, 206, 84], frame: [229, 51, 75], fork: [255, 195, 0], leg: [240, 122, 26], blush: [245, 130, 170] };
const PU = PORT ? 0.0140 : 0.0098;  // world units per model unit (the old flat drawing's pixels)
function ell2(Lp, c, ax, ay, az) {
  const q = Lp(c[0], c[1], c[2]); if (!q) return null;
  const v = d => { const r = Lp(c[0] + d[0], c[1] + d[1], c[2] + d[2]); return r ? [r[0] - q[0], r[1] - q[1]] : [0, 0]; };
  const A = v(ax), B = v(ay), Z = v(az);
  const p = A[0] * A[0] + B[0] * B[0] + Z[0] * Z[0], r = A[1] * A[1] + B[1] * B[1] + Z[1] * Z[1], s = A[0] * A[1] + B[0] * B[1] + Z[0] * Z[1];
  const tr = (p + r) / 2, df = Math.sqrt(Math.max(0, ((p - r) / 2) ** 2 + s * s));
  return { x: q[0], y: q[1], rx: Math.sqrt(tr + df), ry: Math.sqrt(Math.max(0.01, tr - df)), ang: 0.5 * Math.atan2(2 * s, p - r), q };
}
function ellP(E2, n = 22) { const o = [], c = Math.cos(E2.ang), s = Math.sin(E2.ang); for (let i = 0; i < n; i++) { const a = i / n * 6.2832, x = Math.cos(a) * E2.rx, y = Math.sin(a) * E2.ry; o.push([E2.x + x * c - y * s, E2.y + x * s + y * c]); } return o; }
function blob(g, pts, col, a, t, seed, lw, shadeCol) {
  g.save(); g.globalAlpha = a;
  g.beginPath(); smoothPath(g, pts, true); g.fillStyle = rgba(col, 1); g.fill();
  if (shadeCol) {  // a soft wash on the side away from the light (light comes from the top left, like the paper)
    g.clip(); let mx = 0, my = 0, R = 0; pts.forEach(p => { mx += p[0]; my += p[1]; }); mx /= pts.length; my /= pts.length; pts.forEach(p => R = Math.max(R, Math.hypot(p[0] - mx, p[1] - my)));
    const gr = g.createRadialGradient(mx - R * 0.45, my - R * 0.5, R * 0.2, mx - R * 0.2, my - R * 0.2, R * 1.35);
    gr.addColorStop(0, rgba(shadeCol, 0)); gr.addColorStop(0.55, rgba(shadeCol, 0.12)); gr.addColorStop(1, rgba(shadeCol, 0.5));
    g.fillStyle = gr; g.fillRect(mx - R * 2, my - R * 2, R * 4, R * 4);
  }
  g.restore();
  ink(g, pts, true, seed, t, { a: a * 0.9, lw, amp: Math.max(0.4, lw * 0.35), passes: 1 });
}
function tube(g, q1, q2, col, w, a) { if (!q1 || !q2) return; g.save(); g.globalAlpha = a; g.lineCap = 'round'; g.strokeStyle = rgba(col, 1); g.lineWidth = w; g.beginPath(); g.moveTo(q1[0], q1[1]); g.lineTo(q2[0], q2[1]); g.stroke(); g.restore(); }
function pelican3D(g, t, ox, a, dir = 1) {
  if (a <= 0.01) return;
  const rot = ox * 2.6, cr = rot * 0.8, bob = Math.abs(Math.sin(ox * 3)) * 2;
  const Lp = (x, y, z) => P(ox + dir * x * PU, (y + (y > 40 ? bob : 0)) * PU, dir * z * PU);
  const kq = q => q ? Math.min(4, q[2] * PU) : 1;  // pixels per model unit at that point
  const parts = [], add = (an, fn) => { const q = Lp(an[0], an[1], an[2]); if (q) parts.push([q[3], fn]); };
  const lwI = 2.4;
  // ground shadow
  const sh = ell2(Lp, [0, 0.5, 0], [62, 0, 0], [0, 0.3, 0], [0, 0, 18]);
  if (sh) { g.save(); g.globalAlpha = a * 0.16; g.beginPath(); smoothPath(g, ellP(sh, 20), true); g.fillStyle = rgba([80, 40, 50], 1); g.fill(); g.restore(); }
  // wheels: two tire rings each (so they have width), spokes turning
  [-36, 36].forEach((wx, wi) => add([wx, 22, 0], () => {
    const k = kq(Lp(wx, 22, 0));
    const ring = z => { const o = []; for (let i = 0; i < 30; i++) { const an = i / 30 * 6.2832, q = Lp(wx + Math.cos(an) * 22, 22 + Math.sin(an) * 22, z); if (q) o.push([q[0], q[1]]); } return o; };
    const r0 = ring(0);
    if (r0.length > 6) { g.save(); g.globalAlpha = a * 0.3; g.beginPath(); smoothPath(g, r0, true); g.fillStyle = rgba(WASH.sky, 1); g.fill(); g.restore(); }
    g.save(); g.globalAlpha = a; g.strokeStyle = rgba(INK, 0.45); g.lineWidth = 1.2 * k;
    for (let i = 0; i < 8; i++) { const an = -rot + i * 0.7854, h0 = Lp(wx, 22, 0), h1 = Lp(wx + Math.cos(an) * 21, 22 + Math.sin(an) * 21, 0); if (h0 && h1) { g.beginPath(); g.moveTo(h0[0], h0[1]); g.lineTo(h1[0], h1[1]); g.stroke(); } }
    g.restore();
    [-2.5, 2.5].forEach((z, j) => { const r = ring(z); if (r.length > 6) ink(g, r, true, 500 + wi * 3 + j, t, { a, lw: 3.6 * k, amp: 0.6 * k, passes: 1 }); });
    const hq = Lp(wx, 22, 0); if (hq) dot(g, hq[0], hq[1], 3 * k, INK, a);
  }));
  // frame, fork, saddle, bars
  const RW = [-36, 22], BB = [-3, 20], ST = [-12, 50], HT = [24, 52], FW = [36, 22];
  add([-4, 34, 0], () => {
    const k = kq(Lp(-4, 34, 0)), seg = (p1, p2, z1, z2, col) => tube(g, Lp(p1[0], p1[1], z1), Lp(p2[0], p2[1], z2), col, 4.6 * k, a);
    [-3, 3].forEach(z => { seg(RW, BB, z, 0, PEL3.frame); seg(ST, RW, 0, z, PEL3.frame); });
    seg(BB, ST, 0, 0, PEL3.frame); seg(ST, HT, 0, 0, PEL3.frame); seg(HT, BB, 0, 0, PEL3.frame);
    [-3, 3].forEach(z => seg(HT, FW, 0, z, PEL3.fork));
    tube(g, Lp(24, 52, 0), Lp(22, 62, 0), INK, 3.6 * k, a);
  });
  add([22, 62, 0], () => { const k = kq(Lp(22, 62, 0)); tube(g, Lp(23, 62, -13), Lp(23, 62, 13), INK, 3.4 * k, a); [-13, 13].forEach(z => tube(g, Lp(23, 62, z), Lp(32, 60, z), INK, 3.8 * k, a)); });
  add([-12, 53, 0], () => { const E2 = ell2(Lp, [-12, 53, 0], [9, 0, 0], [0, 2.4, 0], [0, 0, 4.5]); if (E2) blob(g, ellP(E2, 14), INK, a, t, 520, 1.2 * kq(E2.q)); });
  // crank + legs (one each side)
  [[1, -8], [-1, 8]].forEach(([sg, z], li) => {
    const pd = [BB[0] + sg * Math.cos(cr) * 9, BB[1] - sg * Math.sin(cr) * 9], hip = [-6, 56];
    const kn = [(hip[0] + pd[0]) / 2 + 9, (hip[1] + pd[1]) / 2 + 2];
    add([(hip[0] + pd[0]) / 2 + 4, (hip[1] + pd[1]) / 2, z], () => {
      const k = kq(Lp(kn[0], kn[1], z));
      tube(g, Lp(BB[0], BB[1], z * 0.5), Lp(pd[0], pd[1], z), INK, 2.4 * k, a);
      const h = Lp(hip[0], hip[1], z), kq2 = Lp(kn[0], kn[1], z), f = Lp(pd[0], pd[1], z);
      if (h && kq2 && f) { g.save(); g.globalAlpha = a; g.strokeStyle = rgba(PEL3.leg, 1); g.lineWidth = 3.4 * k; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(h[0], h[1]); g.lineTo(kq2[0], kq2[1]); g.lineTo(f[0], f[1]); g.stroke(); g.restore(); }
      tube(g, Lp(pd[0] - 4, pd[1], z), Lp(pd[0] + 7, pd[1], z), PEL3.leg, 4.4 * k, a);  // webbed foot on the pedal
    });
  });
  // body, wings (with a happy flap every few seconds), tail
  add([-6, 68, 0], () => { const E2 = ell2(Lp, [-6, 68, 0], [26.8, 3.2, 0], [-2.3, 18.9, 0], [0, 0, 17]); if (E2) blob(g, ellP(E2, 26), PEL3.body, a, t, 530, 2.6 * kq(E2.q), PEL3.shade); });
  const fl = Math.pow(Math.max(0, Math.sin(t * 1.3)), 10) * Math.sin(t * 22);
  [-1, 1].forEach((sg, j) => add([2, 66, 16 * sg], () => {
    const E2 = ell2(Lp, [2, 66 + 5 * fl, (16 + 5 * Math.abs(fl)) * sg], [17, 4 + 6 * fl, 0], [-2, 9, 0], [0, 0, 4]);
    if (E2) blob(g, ellP(E2, 18), PEL3.wing, a, t, 540 + j, 2.2 * kq(E2.q), PEL3.shade);
  }));
  add([-34, 66, 0], () => { const k = kq(Lp(-34, 66, 0)); for (let i = 0; i < 4; i++) tube(g, Lp(-29, 63 + i * 4, (i - 1.5) * 2), Lp(-43, 63 + i * 6, (i - 1.5) * 4), INK, 2.4 * k, a); });
  // neck, head (eyes + blush only on the side facing us), beak with its big pouch
  const HX = 14, HY = 104;
  add([8, 90, 0], () => {
    const pts = []; for (let i = 0; i <= 8; i++) { const u = i / 8, x = (1 - u) ** 2 * 8 + 2 * (1 - u) * u * 4 + u * u * (HX - 2), y = (1 - u) ** 2 * 78 + 2 * (1 - u) * u * 92 + u * u * (HY - 4), q = Lp(x, y, 0); if (q) pts.push([q[0], q[1]]); }
    const k = kq(Lp(8, 90, 0)); if (pts.length < 3) return;
    g.save(); g.globalAlpha = a; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); smoothPath(g, pts, false); g.strokeStyle = rgba(INK, 0.9); g.lineWidth = 11 * k; g.stroke(); g.strokeStyle = rgba(PEL3.body, 1); g.lineWidth = 7.4 * k; g.stroke(); g.restore();
  });
  add([HX, HY, 0], () => {
    const E2 = ell2(Lp, [HX, HY, 0], [10.5, 0, 0], [0, 10.5, 0], [0, 0, 10.5]); if (!E2) return;
    const k = kq(E2.q); blob(g, ellP(E2, 18), PEL3.body, a, t, 550, 2.4 * k, PEL3.shade);
    for (let i = -1; i <= 1; i++) tube(g, Lp(HX + i * 4, HY + 9, i * 2), Lp(HX + i * 6, HY + 17, i * 3), INK, 2.2 * k, a);
    [-1, 1].forEach(sg => {
      const eq = Lp(HX + 4, HY + 3, 8.5 * sg), bq = Lp(HX - 1, HY - 3, 9.5 * sg);
      if (eq && eq[3] < E2.q[3]) { dot(g, eq[0], eq[1], 2.6 * k, INK, a); g.save(); g.globalAlpha = a; g.fillStyle = '#fff'; g.beginPath(); g.arc(eq[0] + 0.8 * k, eq[1] - 0.8 * k, 0.9 * k, 0, 6.2832); g.fill(); g.restore(); }
      if (bq && bq[3] < E2.q[3]) dot(g, bq[0], bq[1], 4 * k, PEL3.blush, a * 0.7);
    });
  });
  add([40, 102, 0], () => {
    const k = kq(Lp(40, 102, 0)), T = [HX + 52, HY - 1, 0], B0 = [HX + 5, HY + 5, 0];
    const pouch = sg => { const o = []; for (let i = 0; i <= 10; i++) { const u = i / 10; o.push([HX + 4 + 48 * u, HY - 2 - 24 * Math.sin(Math.PI * Math.min(1, u * 1.15)) * (1 - 0.35 * u), 5 * sg * (1 - u)]); } for (let i = 10; i >= 0; i--) { const u = i / 10; o.push([HX + 4 + 48 * u, HY - 1, 5 * sg * (1 - u)]); } return o.map(p => Lp(...p)).filter(Boolean).map(q => [q[0], q[1]]); };
    const near = Lp(HX + 20, HY - 8, -5)[3] < Lp(HX + 20, HY - 8, 5)[3] ? -1 : 1;
    [-near, near].forEach((sg, j) => { const p = pouch(sg); if (p.length > 5) blob(g, p, mix(PEL3.pouch, INK, j ? 0 : 0.08), a, t, 560 + j, 1.8 * k); });
    const tri = (z, dark) => { const p = [B0, [HX + 4, HY + 1, z], T].map(p => Lp(...p)); if (p.every(Boolean)) blob(g, p.map(q => [q[0], q[1]]), mix(PEL3.beak, INK, dark), a, t, 570 + (z > 0 ? 1 : 0), 1.8 * k); };
    tri(5 * -near, 0.12); tri(5 * near, 0);
  });
  parts.sort((u, v) => v[0] - u[0]).forEach(p => p[1]());
}
function pelicanRide(g, t, px, a) {
  pelican3D(g, t, px, a);
  // the prompt it came from, scribbled next to it with an arrow
  const pa = a * ss(t, 4.0, 4.6) * (1 - ss(t, 7.2, 7.8));
  const hq = P(px + 14 * PU, 104 * PU, 0);
  if (pa > 0.01 && hq) {
    const k = Math.min(2.5, hq[2] * PU), nx = hq[0] + 150 * k, ny = hq[1] - 80 * k;
    g.save(); g.globalAlpha = pa; g.font = `700 ${Math.round((PORT ? 34 : 36))}px ${HAND}`; g.textAlign = 'left'; g.textBaseline = 'middle';
    const tx = Math.min(nx, W - 40 - g.measureText('"a pelican riding a bicycle"').width);
    g.fillStyle = rgba(C.purple, 1); g.fillText('"a pelican riding a bicycle"', tx, ny);
    g.restore();
    const ar = [[tx - 10, ny + 10], [tx - 50, ny + 30], [hq[0] + 30 * k, hq[1] - 12 * k]];
    ink(g, resample(ar, 14, false), false, 610, t, { a: pa, lw: 3, amp: 1, c: C.purple, passes: 1 });
    const e2 = ar[2], an = Math.atan2(e2[1] - ar[1][1], e2[0] - ar[1][0]);
    ink(g, [[e2[0] - 16 * Math.cos(an - 0.5), e2[1] - 16 * Math.sin(an - 0.5)], e2, [e2[0] - 16 * Math.cos(an + 0.5), e2[1] - 16 * Math.sin(an + 0.5)]], false, 611, t, { a: pa, lw: 3, amp: 0.8, c: C.purple, passes: 1 });
  }
}

// ---------- the scene: camera orbits the pelican once at the start, then rides along with slow swings ----------
function sYear(g, t, K) {
  const mos = CUES.at(-1).end + 0.7, pull = ss(t, mos, mos + 2.5); PULL = pull;
  const cx = camX(t), px = cx - 1.65;
  // tracking camera: slow, layered swings; a crane move as each month gate goes by
  let yaw = 0.44 + 0.26 * Math.sin(t * 0.21 + 0.5) + 0.1 * Math.sin(t * 0.083 + 2), pitch = 0.2 + 0.06 * Math.sin(t * 0.17 + 1.2), dist = 11 + 1.5 * Math.sin(t * 0.13 + 0.3);
  BOUNDS.forEach(b => { const u = (cx - b.x) / 2.4, w = Math.exp(-u * u); pitch += 0.1 * w; yaw += 0.35 * u * w; });
  // opening: a slow 360 around the pelican, then ease out into the ride
  const ob = 1 - ss(t, 6.4, 8.6), oang = -6.2832 * E.io(prog(t, 0.5, 7.6));
  yaw += oang;
  pitch = lerp(pitch, 0.24 + 0.08 * Math.sin(oang * 2), ob); dist = lerp(dist, 4.3, ob);
  setCam({ yaw, pitch: pitch + 0.12 * pull, dist: dist + 8 * pull, tx: lerp(cx, px + 0.15, ob), ty: lerp(0.4, 0.62, ob), tz: 0, cy: lerp(PORT ? 760 : 800, PORT ? 780 : 700, ob) });
  const reveal = ss(t, TITLE_END - 1.2, TITLE_END + 1.6);
  // graphite speckles on the ground plane, so the orbit reads in 3D
  const gx0 = Math.round(cx), Rf = 16;
  for (let i = -Rf; i <= Rf; i++) for (let j = -7; j <= 7; j++) {
    const x = gx0 + i, z = j * 1.1, q = P(x, -0.7, z);
    if (!q || q[3] < 1.2) continue;
    dot(g, q[0], q[1], 2 * Math.min(2.5, kS(q)), [110, 95, 105], 0.2 * (1 - Math.abs(j) / 8) * fog(q[3]) * Math.max(reveal, 0.6 * (1 - ss(t, 7, 9))) * (1 - 0.6 * pull));
  }
  // the rail: a painted stroke with a pencil line on top
  const xa = Math.max(X0 - 14, cx - 30), xb = Math.min(X1 + 8, cx + 60), rl = (X0 - 14) + (X1 + 22 - X0) * reveal;
  const xe = Math.min(xb, rl), ra = reveal * (1 - pull);
  const rxs = [xa]; for (let x = Math.ceil(xa / 0.5) * 0.5; x < xe; x += 0.5) if (x > xa) rxs.push(x); rxs.push(xe);
  if (ra > 0.01) {
    const segs = []; let cur = [];
    rxs.forEach(x => { const q = P(x, 0, 0); if (!q || q[3] < 0.9) { if (cur.length > 1) segs.push(cur); cur = []; return; } cur.push([x, q]); });
    if (cur.length > 1) segs.push(cur);
    segs.forEach(sg => {
      [[9, C.pink, 0.18, 1], [5, C.purple, 0.2, 2]].forEach(([w, col, al, j]) => {
        g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = rgba(col, al * ra);
        g.beginPath(); smoothPath(g, sg.map(([x, q]) => { const kk = Math.min(3, kS(q)); return [q[0], q[1] + (hash(Math.round(x * 2), 40 + j) - 0.5) * 5 * kk]; }), false);
        g.lineWidth = w * Math.min(3, kS(sg[sg.length >> 1][1])); g.stroke(); g.restore();
      });
      ink(g, sg.map(([, q]) => [q[0], q[1]]), false, 90, t, { a: 0.55 * ra, lw: 1.8, amp: 0.8, passes: 1 });
    });
  }
  for (let i = 0; i < 60; i++) {
    const u = (hash(i, 801) + t * (0.05 + 0.04 * hash(i, 802))) % 1, x = cx - 14 + u * 52;
    if (x > rl) continue;
    const q = P(x, (hash(i, 803) - 0.5) * 0.3, (hash(i, 804) - 0.5) * 0.3); if (!q || q[3] < 1.2) continue;
    dot(g, q[0], q[1], (3 + 2.5 * hash(i, 805)) * Math.min(2.5, kS(q)), [C.pink, C.amber, WASH.lav][i % 3], 0.7 * Math.sin(Math.PI * u) * ra * fog(q[3]));
  }
  // month gates: a hand-drawn hoop around the rail with the month typed under it
  BOUNDS.forEach(b => {
    if (b.x > rl || b.x < xa - 2 || b.x > xb + 2) return;
    const curM = monthAt(cx) === b.m, pts = [];
    for (let i = 0; i < 28; i++) { const an = i / 28 * 6.2832, q = P(b.x, Math.sin(an) * 1.05, Math.cos(an) * 1.05); if (!q || q[3] < 0.9) return; pts.push([q[0], q[1]]); }
    const k = Math.min(3, kS(P(b.x, 0, 0)));
    ink(g, pts, true, 700 + b.m, t, { a: (curM ? 0.85 : 0.5) * ra * fog(P(b.x, 0, 0)[3]), lw: (curM ? 3.4 : 2.4) * k, amp: 1.4 * k, c: curM ? C.pink : C.purple });
    const q = P(b.x, -1.55, 0);
    if (q) label(g, MONTHS[b.m], q[0], q[1], fog(q[3]) * ra * clamp01(kS(q) * 2 - 0.3), { size: Math.max(14, Math.min(36, Math.round(40 * kS(q)))), c: curM ? C.pink : C.purple, ls: 5 });
  });
  // tiles + pelican, far to near
  const vis = SLOTS.filter(s => s.x <= rl + 0.5 && s.x > xa - 1 && s.x < xb + 1);
  const items = vis.map(s => ({ s, q: P(s.x, 1.25, 0) })).filter(o => o.q && o.q[3] > 0.9).map(o => ({ d: o.q[3], f: () => {
    const s = o.s, f = s.side ? 0 : clamp01(Math.min((t - (s.a - 0.1)) / 0.4, (s.b + 0.05 - t) / 0.3));
    railTile(g, s, t, f, 1 - mosP(s, t, mos));
  } }));
  const pq = P(px, 0.6, 0); if (pq) items.push({ d: pq[3], f: () => pelicanRide(g, t, px, reveal * (1 - pull) + (1 - reveal) * clamp01((t - 0.3) / 0.6)) });
  items.sort((u, v) => v.d - u.d).forEach(o => o.f());
  if (pull > 0) mosaic(g, t, mos, cx);
  SLOTS.forEach(s => {
    if (s.side || t < s.a - 0.2 || t > s.b + 0.2) return;
    const q = P(s.x, 1.25, 0) || [W / 2, H * 0.7];
    bigCard(g, t, s, q[0], q[1]);
  });
  monthStrip(g, t, cx, reveal * (1 - pull));
}

// ---------- captions on a strip of dark paper ----------
function captions(g, t) {
  const ci = CUES.findIndex(c => t >= c.start - 0.12 && t <= c.end + 0.2), c = CUES[ci];
  if (!c) return;
  const a = Math.min(prog(t, c.start - 0.12, c.start + 0.04), 1 - prog(t, c.end + 0.04, c.end + 0.2));
  g.save();
  const fs = PORT ? 52 : 56, maxW = PORT ? W - 150 : 1560;
  g.font = `${fs}px ${HEAD}`;
  const words = c.text.split(' '), mw = s => g.measureText(s).width;
  let lines = [c.text];
  for (let n = 2; mw(lines.reduce((a, b) => mw(a) > mw(b) ? a : b)) > maxW && n <= 4; n++) {
    let best = null;
    const rec = (i, k, acc) => {
      if (k === 1) { const l = [...acc, words.slice(i).join(' ')], m = Math.max(...l.map(mw)); if (!best || m < best[0]) best = [m, l]; return; }
      for (let j = i + 1; j <= words.length - k + 1; j++) rec(j, k - 1, [...acc, words.slice(i, j).join(' ')]);
    };
    if (words.length >= n) { rec(0, n, []); lines = best[1]; }
  }
  const lh = Math.round(fs * 1.24), bw = Math.max(...lines.map(mw)) + 70, bh = lines.length * lh + 30;
  const by = H - 32 - bh;
  g.globalAlpha = a;
  const bp = deckle(W / 2 - bw / 2, by, bw, bh, 14, 900 + ci);
  fillPoly(g, bp, 'rgba(52,14,38,0.93)');
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(255,248,240,0.98)';
  lines.forEach((l, i) => g.fillText(l, W / 2, by + 15 + lh * (i + 0.5) + 2));
  g.restore();
}

function endCard(g, t) {
  const t0 = DURATION - END_T + 0.2, a = E.out(prog(t, t0, t0 + 0.8));
  if (a <= 0 || !LOGO.naturalWidth) return;
  const lw = PORT ? 860 : 880, cyL = PORT ? 610 : 505, lh = lw / 8, sc = 0.965 + 0.035 * a, x = W / 2 - lw * sc / 2, y = cyL - lh * sc / 2;
  const mx = x + lw * sc * 0.078, my = y + lh * sc * 0.42, st = t - t0 - 0.15;
  if (st > 0 && st < 1.6) for (let i = 0; i < 60; i++) {
    const f = st / 1.6, an = -Math.PI * (0.05 + 0.9 * hash(i, 600)), R = (80 + 260 * hash(i, 601)) * E.out(f);
    dot(g, mx + Math.cos(an) * R, my + Math.sin(an) * R + 60 * f * f, 6 + 7 * hash(i, 602), [C.pink, C.amber, C.purple][i % 3], (1 - f) * 0.85);
  }
  g.save(); g.globalAlpha = a; g.drawImage(LOGO, x, y, lw * sc, lh * sc); g.restore();
  label(g, 'fireworks.ai', W / 2, cyL + 170, prog(t, t0 + 0.5, t0 + 1.1), { size: 34, c: INK, alpha: 0.8, ls: 5 });
}

function renderFrame(t) {
  ctx.setTransform(SS, 0, 0, SS, 0, 0);
  background(ctx, t);
  const sceneOut = 1 - E.io(prog(t, DURATION - END_T - 0.4, DURATION - END_T + 0.3));
  for (const G of GROUPS) {
    const a = groupAlpha(G, t) * sceneOut;
    if (a <= 0.002) continue;
    og.setTransform(SS, 0, 0, SS, 0, 0);
    og.globalCompositeOperation = 'source-over'; og.clearRect(0, 0, W, H);
    G.fn(og, t, G.K);
    ctx.save(); ctx.globalAlpha = a; ctx.drawImage(off, 0, 0, W, H); ctx.restore();
  }
  title(ctx, t);
  endCard(ctx, t);
  paperPass(ctx);
  captions(ctx, t);
  const fb = 1 - prog(t, 0, 0.6);
  if (fb > 0) { ctx.fillStyle = `rgba(247,242,233,${fb})`; ctx.fillRect(0, 0, W, H); }
}

GROUP_DEFS[0].fn = sYear;  // anim.js captured its own sYear when it built the list

// title particles: "2026" with "AI in review" under it
function titlePts() {
  if (TPTS) return TPTS;
  const w = 1400, h = 720, c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#000';
  const f1 = PORT ? 270 : 300, f2 = PORT ? 96 : 112, y1 = h / 2 - (PORT ? 60 : 60), y2 = h / 2 + (PORT ? 150 : 170);
  x.font = `800 ${f1}px ${SANS}`; x.fillText('2026', w / 2, y1);
  x.font = `${f2}px ${HEAD}`; x.fillText('AI in review', w / 2, y2);
  const d = x.getImageData(0, 0, w, h).data; TPTS = [];
  for (let yy = 0; yy < h; yy += 4) for (let xx = 0; xx < w; xx += 4) if (d[(yy * w + xx) * 4 + 3] > 140) TPTS.push([xx - w / 2, yy - h / 2]);
  return TPTS;
}

// end card: no logo; the opening title comes back together out of the same watercolor particles
function endCard(g, t) {
  const t0 = DURATION - END_T + 0.1;
  if (t < t0 - 0.05) return;
  const pts = titlePts(), cx = W / 2, cy = PORT ? 640 : 500;
  pts.forEach((p, i) => {
    const h1 = hash(i, 711), h2 = hash(i, 712), h3 = hash(i, 713), h4 = hash(i, 714);
    const fx = h1 * W + Math.sin(t * 0.4 + h4 * 6.28) * 40, fy = h2 * H + Math.cos(t * 0.3 + h3 * 6.28) * 30;
    const fe = E.io(clamp01((t - t0 - h3 * 0.5) / 0.9)), sh = fe * 1.4;
    const x = lerp(fx, cx + p[0] + Math.sin(t * 3 + i) * sh, fe), y = lerp(fy, cy + p[1] + Math.cos(t * 2.6 + i) * sh, fe);
    const c = hash(i, 701) < 0.14 ? C.pink : hash(i, 701) < 0.22 ? C.amber : hash(i, 701) < 0.32 ? C.purple : C.white;
    dot(g, x, y, (2.4 + 1.8 * hash(i, 702)) * (1.15 - 0.15 * fe), c, (0.6 + 0.38 * fe) * clamp01((t - t0 + 0.05) / 0.3));
  });
  const sk = clamp01((t - t0 - 1.3) / 0.5), sw = PORT ? 420 : 520;
  [[cx - sw, cy - 150, 30], [cx + sw, cy - 40, 24], [cx + sw * 0.7, cy + 190, 18], [cx - sw * 0.8, cy + 170, 16]].forEach(([x, y, r], j) =>
    sparkle(g, x, y, r * spring(clamp01(sk * 1.4 - j * 0.12)) * (0.88 + 0.12 * Math.sin(t * 4 + j)), [C.pink, C.amber, WASH.lav, WASH.mint][j], clamp01(sk * 3), t, 950 + j));
}
