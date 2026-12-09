// game.js: scroll to ride the pelican along 2026; riding over an event opens its card.
// Reuses the video's drawing code (anim.js + wc.js); this file only adds input, the camera and the loop.
{
const G = { px: 0, target: 0, dir: 1, open: null, last: 0, moved: 0, orb: 0, t0: performance.now() / 1000, endA: 0 };
const now = () => performance.now() / 1000 - G.t0;
const TOUCH = matchMedia('(pointer: coarse)').matches;

// stickers drawn at a fixed size and scaled, so nothing is rebuilt every frame
function sticker(g, ims, x, y, S, a, t, seed, o = {}) {
  if (a <= 0.004 || S < 2) return;
  g.save(); g.globalAlpha = a; g.translate(x, y); g.rotate(o.rot || 0); g.scale(S / 100, S / 100);
  const p = deckle(-50, -50, 100, 100, 20, seed % 40);
  g.save(); g.translate(1.5, 4); fillPoly(g, p, 'rgba(70,35,30,0.16)'); g.restore();
  fillPoly(g, p, '#FFFDF8');
  if (o.tint) { const v = washCanvas(84, 84, 16, o.tint, seed % 20, {}); g.globalAlpha = 0.35 * a; g.drawImage(v.c, -42 - v.pad, -42 - v.pad, 84 + 2 * v.pad, 84 + 2 * v.pad); g.globalAlpha = a; }
  ink(g, resample(p, 16), true, seed, t, { lw: 2.2, amp: 1.1, c: o.ink || INK, a: 0.85, passes: 1 });
  g.globalAlpha = 1;
  drawIcons(g, ims, 0, 0, 100, a);
  g.restore();
}
const _deckle = deckle;
deckle = function (x, y, w, h, r, seed) { if (DECK.size > 1500) DECK.clear(); return _deckle(x, y, w, h, r, seed); };

// the title, drawn once from its particles; scattered by how far you have ridden
let TCAN = null; const TW = [178, 128, 196];  // a soft lilac in place of white, so the title reads on paper
function titleCanvas() {
  if (TCAN) return TCAN;
  const pts = titlePts(), c = document.createElement('canvas'); c.width = 1400 * SS; c.height = 720 * SS;
  const g = c.getContext('2d'); g.scale(SS, SS);
  pts.forEach((p, i) => { const h1 = hash(i, 701); dot(g, 700 + p[0], 360 + p[1], 2.4 + 1.8 * hash(i, 702), h1 < 0.14 ? C.pink : h1 < 0.22 ? C.amber : h1 < 0.32 ? C.purple : TW, 0.98); });
  return (TCAN = c);
}
function gameTitle(g, t, k, cy) {  // k: 1 = formed, 0 = blown away
  if (k <= 0.01) return;
  if (k > 0.985) { g.drawImage(titleCanvas(), W / 2 - 700, cy - 360, 1400, 720); return; }
  const pts = titlePts();
  for (let i = 0; i < pts.length; i += 2) {
    const p = pts[i], h1 = hash(i, 701), h3 = hash(i, 703), u = clamp01((1 - k) * 1.6 - h3 * 0.5), ang = Math.atan2(p[1] + (hash(i, 702) - 0.5) * 200, p[0] + (h1 - 0.5) * 260);
    const d = 900 * u * u + 120 * u;
    dot(g, W / 2 + p[0] + Math.cos(ang) * d, cy + p[1] + Math.sin(ang) * d, 2.4 + 1.8 * hash(i, 702), h1 < 0.14 ? C.pink : h1 < 0.22 ? C.amber : h1 < 0.32 ? C.purple : TW, (1 - u) * 0.95);
  }
}
function hint(g, t, text, a, y) {
  if (a <= 0.01) return;
  g.save(); g.globalAlpha = a; g.font = `700 ${PORT ? 40 : 38}px ${HAND}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const w = g.measureText(text).width + 70, bob = Math.sin(t * 3) * 6;
  fillPoly(g, deckle(W / 2 - w / 2, y - 34 + bob, w, 68, 24, 61), 'rgba(52,14,38,0.9)');
  g.fillStyle = 'rgba(255,246,238,0.98)'; g.fillText(text, W / 2, y + bob + 1);
  g.restore();
}

function scene(g, t, dt) {
  const px = G.px, cx = px + 1.65, start = X0 - 5;
  // idle at the start: the camera circles the pelican; ride off and it settles into the side view
  const ob = 1 - ss(px, start + 0.4, start + 4.5);
  G.orb += dt * 0.55 * ob;
  if (ob < 0.999) { const tgt = Math.round(G.orb / 6.2832) * 6.2832; G.orb += (tgt - G.orb) * Math.min(1, dt * 2.5 * (1 - ob)); }
  let yaw = 0.44 + 0.2 * Math.sin(t * 0.21 + 0.5) + 0.08 * Math.sin(t * 0.083 + 2) - G.orb, pitch = 0.2 + 0.05 * Math.sin(t * 0.17 + 1.2), dist = 11 + 1.2 * Math.sin(t * 0.13 + 0.3);
  BOUNDS.forEach(b => { const u = (cx - b.x) / 2.4, w = Math.exp(-u * u); pitch += 0.1 * w; yaw += 0.35 * u * w; });
  pitch = lerp(pitch, 0.24 + 0.08 * Math.sin(G.orb * 2), ob); dist = lerp(dist, 4.3, ob);
  const endK = ss(px, X1 + 2, X1 + 7);
  setCam({ yaw, pitch: pitch + 0.1 * endK, dist: dist + 5 * endK, tx: lerp(cx, px + 0.15, ob), ty: lerp(0.4, 0.62, ob), tz: 0, cy: lerp(PORT ? 760 : 800, PORT ? 820 : 720, ob) });
  // ground speckles
  const gx0 = Math.round(cx);
  for (let i = -14; i <= 14; i++) for (let j = -6; j <= 6; j++) {
    const q = P(gx0 + i, -0.7, j * 1.1); if (!q || q[3] < 1.2) continue;
    dot(g, q[0], q[1], 2 * Math.min(2.5, kS(q)), [110, 95, 105], 0.2 * (1 - Math.abs(j) / 7) * fog(q[3]));
  }
  // the rail
  const xa = Math.max(X0 - 14, cx - 26), xe = Math.min(X1 + 10, cx + 40);
  const rxs = [xa]; for (let x = Math.ceil(xa / 0.5) * 0.5; x < xe; x += 0.5) if (x > xa) rxs.push(x); rxs.push(xe);
  const segs = []; let cur = [];
  rxs.forEach(x => { const q = P(x, 0, 0); if (!q || q[3] < 0.9) { if (cur.length > 1) segs.push(cur); cur = []; return; } cur.push([x, q]); });
  if (cur.length > 1) segs.push(cur);
  segs.forEach(sg => {
    [[9, C.pink, 0.18, 1], [5, C.purple, 0.2, 2]].forEach(([w, col, al, j]) => {
      g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = rgba(col, al);
      g.beginPath(); smoothPath(g, sg.map(([x, q]) => [q[0], q[1] + (hash(Math.round(x * 2), 40 + j) - 0.5) * 5 * Math.min(3, kS(q))]), false);
      g.lineWidth = w * Math.min(3, kS(sg[sg.length >> 1][1])); g.stroke(); g.restore();
    });
    ink(g, sg.map(([, q]) => [q[0], q[1]]), false, 90, t, { a: 0.55, lw: 1.8, amp: 0.8, passes: 1 });
  });
  for (let i = 0; i < 40; i++) {
    const u = (hash(i, 801) + t * (0.05 + 0.04 * hash(i, 802))) % 1, x = cx - 12 + u * 40;
    const q = P(x, (hash(i, 803) - 0.5) * 0.3, (hash(i, 804) - 0.5) * 0.3); if (!q || q[3] < 1.2) continue;
    dot(g, q[0], q[1], (3 + 2.5 * hash(i, 805)) * Math.min(2.5, kS(q)), [C.pink, C.amber, WASH.lav][i % 3], 0.7 * Math.sin(Math.PI * u) * fog(q[3]));
  }
  // month hoops
  BOUNDS.forEach(b => {
    if (b.x < xa - 2 || b.x > xe + 2) return;
    const curM = monthAt(cx) === b.m, pts = [], q0 = P(b.x, 0, 0); if (!q0) return;
    for (let i = 0; i < 28; i++) { const an = i / 28 * 6.2832, q = P(b.x, Math.sin(an) * 1.05, Math.cos(an) * 1.05); if (!q || q[3] < 0.9) return; pts.push([q[0], q[1]]); }
    const k = Math.min(3, kS(q0));
    ink(g, pts, true, 700 + b.m, t, { a: (curM ? 0.85 : 0.5) * fog(q0[3]), lw: (curM ? 3.4 : 2.4) * k, amp: 1.4 * k, c: curM ? C.pink : C.purple });
    const q = P(b.x, -1.55, 0);
    if (q) label(g, MONTHS[b.m], q[0], q[1], fog(q[3]) * clamp01(kS(q) * 2 - 0.3), { size: Math.max(14, Math.min(36, Math.round(40 * kS(q)))), c: curM ? C.pink : C.purple, ls: 5 });
  });
  // tiles + pelican, far to near
  const items = SLOTS.filter(s => s.x > xa - 1 && s.x < xe + 1).map(s => ({ s, q: P(s.x, 1.25, 0) })).filter(o => o.q && o.q[3] > 0.9)
    .map(o => ({ d: o.q[3], f: () => railTile(g, o.s, t, o.s === G.open ? clamp01((t - o.s.a + 0.1) / 0.4) : 0, 1) }));
  const pq = P(px, 0.6, 0); if (pq) items.push({ d: pq[3] - 0.8, f: () => pelican3D(g, t, px, 1, G.dir) });
  items.sort((u, v) => v.d - u.d).forEach(o => o.f());
  // open cards (the one under the bike, and any still closing)
  SLOTS.forEach(s => {
    if (t < s.a - 0.2 || t > s.b + 0.2) return;
    const q = P(s.x, 1.25, 0) || [W / 2, H * 0.7];
    bigCard(g, t, s, q[0], q[1]);
  });
  monthStrip(g, t, cx, 1 - endK);
  gameTitle(g, t, ob, PORT ? 380 : 300);
  gameTitle(g, t, endK, PORT ? 560 : 470);
  hint(g, t, TOUCH ? 'swipe up to ride' : 'scroll to ride', clamp01(1 - G.moved / 2.5) * clamp01((t - 0.8) / 0.6), H - (PORT ? 120 : 100));
  hint(g, t, TOUCH ? 'swipe down to ride back' : 'scroll up to ride back', endK * clamp01((endK - 0.6) / 0.4), H - (PORT ? 120 : 100));
}

function nudge(d) { G.target = Math.max(X0 - 5, Math.min(X1 + 9, G.target + d)); G.moved += Math.abs(d); window.gameMoved?.(); }
function loop() {
  const t = now(), dt = Math.min(0.05, Math.max(0, t - G.last)); G.last = t;
  const prev = G.px; G.px += (G.target - G.px) * (1 - Math.exp(-dt * 4.5));
  const v = (G.px - prev) / Math.max(dt, 1e-3);
  if (v > 0.25) G.dir = 1; else if (v < -0.25) G.dir = -1;
  // the event under the bike opens; the last one closes
  let near = null, nd = SP * 0.45;
  SLOTS.forEach(s => { const d = Math.abs(s.x - G.px); if (d < nd) { nd = d; near = s; } });
  if (near !== G.open) {
    if (G.open) G.open.b = t + 0.3;
    if (near) { near.a = t + 0.1; near.b = 1e9; }
    G.open = near;
  }
  draw(t, dt);
  requestAnimationFrame(loop);
}
// the canvas can be taller than the video frame (to fill a phone screen): paper fills it all, the scene sits in the middle
const HC = Math.max(H, Math.round(window.GAME_HC || H)), OY = Math.round((HC - H) * 0.42);
function draw(t, dt) {
  ctx.setTransform(SS, 0, 0, SS * HC / H, 0, 0);
  background(ctx, t);
  ctx.setTransform(SS, 0, 0, SS, 0, OY * SS);
  scene(ctx, t, dt);
  ctx.setTransform(SS, 0, 0, SS * HC / H, 0, 0);
  paperPass(ctx);
}
G.time = n => { const t0 = performance.now(); for (let i = 0; i < n; i++) draw(now(), 1 / 60); return (performance.now() - t0) / n; };
window.gameStart = () => {
  if (cv.height !== Math.round(HC * SS)) cv.height = Math.round(HC * SS);
  G.px = G.target = X0 - 5;
  const R = window.GAME_RESUME; if (R && typeof R.px === 'number') { G.px = G.target = Math.max(X0 - 5, Math.min(X1 + 9, R.px)); G.moved = 9; }
  SLOTS.forEach(s => { s.a = -1e9; s.b = -1e9; });
  addEventListener('wheel', e => { e.preventDefault(); nudge(e.deltaY * (e.deltaMode === 1 ? 0.4 : 0.014)); }, { passive: false });
  let ty = null;
  addEventListener('touchstart', e => { ty = e.touches[0].clientY; }, { passive: true });
  addEventListener('touchmove', e => { e.preventDefault(); const y = e.touches[0].clientY; if (ty != null) nudge((ty - y) * 0.022); ty = y; }, { passive: false });
  addEventListener('keydown', e => {
    if (['ArrowDown', 'ArrowRight', 'PageDown', ' '].includes(e.key)) { nudge(SP); e.preventDefault(); }
    if (['ArrowUp', 'ArrowLeft', 'PageUp'].includes(e.key)) { nudge(-SP); e.preventDefault(); }
  });
  document.getElementById('load').remove();
  requestAnimationFrame(loop);
};
window.gameDebug = G;
}
