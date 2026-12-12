/* city.js — toy town around the central park. Defines window.buildCity(scene, H) →
   {boxes, circles, buildings, homeDoor, spawn, reserved, update(dt,time)}.
   Districts: OLD TOWN around market street (cobbles, row houses with stoops, Tudor houses, brick lofts with arched windows,
   town hall with clock tower, chapel, corner diner, phone booth); DOWNTOWN east (towers, mansards, cinema with marquee,
   news stand); LEAFY residential around home (cottages with front yards and picket fences, greenhouse/flower shop,
   community garden); MIDTOWN (school + basketball court, fire station, library, canal with bridge and a lighthouse
   water tower). Street life in update(): cars + bus on the outer ring road (they stop for the player/dog), cyclists on
   the park ring, pedestrians (some walking dogs), birds, laundry, cats, ducks and the town-hall clock.
   All walls share one facade atlas; moving things are a handful of InstancedMesh pools. */
window.buildCity = function (scene, H) {
  const T = THREE, PI = Math.PI, rr = H.rng(20261211), trng = H.rng(99);
  const pick = a => a[(rr() * a.length) | 0];
  const CC = {}, col = h => CC[h] || (CC[h] = new T.Color(h)), WHITE = col(0xffffff);
  const hex = h => '#' + h.toString(16).padStart(6, '0');
  const shade = (h, l) => { const c = new T.Color(h); c.offsetHSL(0, 0, l); return '#' + c.getHexString(); };
  const boxes = [], circles = [], buildings = [];
  const FL = 4.2, BAY = 3, bc = i => (i - 2.5) * 46, E = 14.5;
  const DIRS = [[0, 1], [0, -1], [1, 0], [-1, 0]];
  const rep = t => { t.wrapS = t.wrapT = T.RepeatWrapping; return t; };
  let GG = null; // game API, captured through a no-op venue module (buildCity runs before G exists)
  try { (window.VENUE_MODULES = window.VENUE_MODULES || []).push({ name: 'city-life', build(s, h, g) { GG = g; try { hookPicks(g); } catch (e) { console.warn(e); } return null; } }); } catch (e) { }

  /* ---------- geometry batching (merges static meshes into few draw calls) ---------- */
  const _a = new T.Vector3(), _b = new T.Vector3(), _n = new T.Vector3(), _nm = new T.Matrix3(), _q = new T.Quaternion(), _e = new T.Euler(), _s = new T.Vector3(), _t = new T.Vector3();
  const Batch = () => ({ p: [], n: [], u: [], c: [], i: [] });
  function poly(B, pts, uvs, hint, c) { // 3/4 points; winding fixed so normal faces `hint`
    const p0 = pts[0], p1 = pts[1], pl = pts[pts.length - 1];
    _a.set(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]); _b.set(pl[0] - p0[0], pl[1] - p0[1], pl[2] - p0[2]); _n.crossVectors(_a, _b).normalize();
    if (_n.x * hint[0] + _n.y * hint[1] + _n.z * hint[2] < 0) { pts = [p0].concat(pts.slice(1).reverse()); uvs = [uvs[0]].concat(uvs.slice(1).reverse()); _n.negate(); }
    const base = B.p.length / 3;
    pts.forEach((p, k) => { B.p.push(p[0], p[1], p[2]); B.n.push(_n.x, _n.y, _n.z); B.u.push(uvs[k][0], uvs[k][1]); B.c.push(c.r, c.g, c.b); });
    for (let k = 1; k < pts.length - 1; k++) B.i.push(base, base + k, base + k + 1);
  }
  const Z4 = [[0, 0], [0, 0], [0, 0], [0, 0]], Z3 = [[0, 0], [0, 0], [0, 0]];
  // vertical rect centred at (cx,cz) with outward normal (nx,nz); uv = [u0,v0,u1,v1]; u runs left→right seen from outside
  function face(B, cx, cz, nx, nz, w, y0, y1, uv, c) {
    const rx = nz * w / 2, rz = -nx * w / 2;
    poly(B, [[cx - rx, y0, cz - rz], [cx + rx, y0, cz + rz], [cx + rx, y1, cz + rz], [cx - rx, y1, cz - rz]],
      [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]], [nx, 0, nz], c || WHITE);
  }
  function flat(B, x0, x1, z0, z1, y, U, V, swap, c) {
    const f = (x, z) => swap ? [(z1 - z) / (z1 - z0) * U, (x - x0) / (x1 - x0) * V] : [(x - x0) / (x1 - x0) * U, (z1 - z) / (z1 - z0) * V];
    const P = [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]];
    poly(B, P, P.map(p => f(p[0], p[2])), [0, 1, 0], c || WHITE);
  }
  function addGeo(B, g, m, c) {
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, base = B.p.length / 3; _nm.getNormalMatrix(m);
    for (let k = 0; k < P.count; k++) {
      _a.fromBufferAttribute(P, k).applyMatrix4(m); B.p.push(_a.x, _a.y, _a.z);
      _a.fromBufferAttribute(N, k).applyMatrix3(_nm).normalize(); B.n.push(_a.x, _a.y, _a.z);
      B.u.push(U ? U.getX(k) : 0, U ? U.getY(k) : 0); B.c.push(c.r, c.g, c.b);
    }
    const I = g.index; if (I) for (let k = 0; k < I.count; k++) B.i.push(base + I.getX(k)); else for (let k = 0; k < P.count; k++) B.i.push(base + k);
  }
  const mat = (x, y, z, sx, sy, sz, ry) => { _e.set(0, ry || 0, 0, 'YXZ'); _q.setFromEuler(_e); return new T.Matrix4().compose(_t.set(x, y, z), _q, _s.set(sx, sy, sz)); };
  // yaw about y, then rz about the local z (normal) axis, rx about local x
  const matE = (x, y, z, sx, sy, sz, yaw, rz, rx) => { _e.set(rx || 0, yaw || 0, rz || 0, 'YXZ'); _q.setFromEuler(_e); return new T.Matrix4().compose(_t.set(x, y, z), _q, _s.set(sx, sy, sz)); };
  const BOXG = new T.BoxGeometry(1, 1, 1), ICO0 = new T.IcosahedronGeometry(1, 0);
  const CYL8 = new T.CylinderGeometry(1, 1, 1, 10), CYL16 = new T.CylinderGeometry(1, 1, 1, 18), CONE4 = new T.ConeGeometry(1, 1, 4), CONE8 = new T.ConeGeometry(1, 1, 10);
  const bx = (B, x, y, z, w, h, d, c, ry, M0) => { let m = mat(x, y, z, w, h, d, ry); if (M0) m = M0.clone().multiply(m); addGeo(B, BOXG, m, col(c)); };
  const bxe = (B, x, y, z, w, h, d, c, yaw, rz, rx) => addGeo(B, BOXG, matE(x, y, z, w, h, d, yaw, rz, rx), col(c));
  const geo = (B, g, x, y, z, sx, sy, sz, c, yaw, rz, rx) => addGeo(B, g, matE(x, y, z, sx, sy, sz, yaw, rz, rx), col(c));
  const blob = (B, g, x, y, z, s, c, sy) => addGeo(B, g, mat(x, y, z, s, sy || s, s, rr() * 6), col(c));
  function bake(B) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(B.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(B.n, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(B.u, 2)); g.setAttribute('color', new T.Float32BufferAttribute(B.c, 3));
    g.setIndex(B.i); g.computeBoundingSphere(); return g;
  }
  function out(B, material, cast) {
    if (!B.i.length) return;
    const m = new T.Mesh(bake(B), material); m.castShadow = !!cast; m.receiveShadow = true; scene.add(m); return m;
  }
  const IN = {}, ins = (k, m, c) => (IN[k] || (IN[k] = [])).push({ m, c });
  function outInst(k, geo, material, cast) {
    const L = IN[k] || []; if (!L.length) return;
    const im = new T.InstancedMesh(geo, material, L.length);
    L.forEach((o, i) => { im.setMatrixAt(i, o.m); if (o.c != null) im.setColorAt(i, col(o.c)); });
    im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.castShadow = !!cast; im.receiveShadow = true; im.frustumCulled = false; im.userData.kind = k; scene.add(im);
  }
  const hashS = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

  /* ---------- facade atlas: 16×32 cells of 128px (2048×4096); each cell = one bay of one floor ---------- */
  const ATC = document.createElement('canvas'); ATC.width = 2048; ATC.height = 4096; const AX = ATC.getContext('2d');
  const CELL = new Map();
  function cellK(s) {
    const k = JSON.stringify(s); let i = CELL.get(k);
    if (i === undefined) { i = CELL.size; if (i >= 512) return 0; CELL.set(k, i); try { paintCell(AX, (i % 16) * 128, ((i / 16) | 0) * 128, s); } catch (e) { console.warn('cell', e); } }
    return i;
  }
  const cuv = i => { const e = 1.5 / 2048, f = 1.5 / 4096, u = (i % 16) / 16, v = 1 - (((i / 16) | 0) + 1) / 32; return [u + e, v + f, u + 1 / 16 - e, v + 1 / 32 - f]; };
  function glz(x, X, Y, W, Hh) {
    const g = x.createLinearGradient(0, Y, 0, Y + Hh); g.addColorStop(0, '#a9c4c6'); g.addColorStop(1, '#55707c'); x.fillStyle = g; x.fillRect(X, Y, W, Hh);
    x.fillStyle = 'rgba(255,255,255,.26)'; x.beginPath(); x.moveTo(X + 3, Y + Hh); x.lineTo(X + W, Y + Hh * .12); x.lineTo(X + W, Y + Hh * .34); x.lineTo(X + W * .36, Y + Hh); x.fill();
  }
  function fbox(x, X, Y, W) { x.fillStyle = '#b8674a'; x.fillRect(X - 5, Y, W + 10, 10); for (let k = 0; k < (W + 10) / 7; k++) { x.fillStyle = ['#e8586b', '#f3c27a', '#ffffff', '#f0a5b8', '#6f9a4c'][k % 5]; x.beginPath(); x.arc(X - 1 + k * 7, Y - 1, 4.5, 0, 7); x.fill(); } }
  function sash(x, X, Y, W, Hh, tr, s, cols, rows) {
    if (s.sh) [X - 19, X + W + 5].forEach(sx => { x.fillStyle = s.sh; x.fillRect(sx, Y - 3, 14, Hh + 6); x.fillStyle = 'rgba(0,0,0,.18)'; for (let k = Y + 2; k < Y + Hh; k += 6) x.fillRect(sx + 2, k, 10, 2); });
    x.fillStyle = tr; x.fillRect(X - 8, Y - 11, W + 16, 8); x.fillRect(X - 4, Y - 4, W + 8, Hh + 8); x.fillRect(X - 8, Y + Hh + 3, W + 16, 6);
    x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(X - 6, Y + Hh + 9, W + 12, 3);
    if (s.ped) { x.fillStyle = tr; x.beginPath(); x.moveTo(X - 10, Y - 10); x.lineTo(X + W + 10, Y - 10); x.lineTo(X + W / 2, Y - 21); x.fill(); }
    glz(x, X, Y, W, Hh);
    x.fillStyle = tr; for (let k = 1; k < cols; k++) x.fillRect(X + W * k / cols - 1.5, Y, 3, Hh); for (let k = 1; k < rows; k++) x.fillRect(X, Y + Hh * k / rows - 1.5, W, 3);
    if (s.fb) fbox(x, X, Y + Hh + 9, W);
  }
  function paintCell(x, ox, oy, s) {
    const R = H.rng(hashS(JSON.stringify(s)));
    x.save(); x.translate(ox, oy); x.beginPath(); x.rect(0, 0, 128, 128); x.clip();
    const w = s.w || '#e9b48a', tr = s.tr || '#f6ead6', m = s.m || 'pl', wn = s.win || 'rect';
    if (m === 'br') { x.fillStyle = shade(w, .2); x.fillRect(0, 0, 128, 128); for (let y = 0; y < 128; y += 8) for (let k = -16; k < 128; k += 16) { x.fillStyle = shade(w, (R() - .5) * .1); x.fillRect(k + ((y / 8) % 2 ? 8 : 0), y, 15, 7); } }
    else if (m === 'st') { x.fillStyle = shade(w, -.1); x.fillRect(0, 0, 128, 128); for (let y = 0; y < 128; y += 16) for (let k = -32; k < 128; k += 32) { x.fillStyle = shade(w, (R() - .5) * .06); x.fillRect(k + ((y / 16) % 2 ? 16 : 0) + 1, y + 1, 30, 14); } }
    else if (m === 'cl') { x.fillStyle = w; x.fillRect(0, 0, 128, 128); for (let y = 0; y < 128; y += 10) { x.fillStyle = shade(w, .05); x.fillRect(0, y, 128, 2); x.fillStyle = shade(w, -.09); x.fillRect(0, y + 8, 128, 2); } }
    else { x.fillStyle = w; x.fillRect(0, 0, 128, 128); for (let k = 0; k < 12; k++) { x.fillStyle = R() < .5 ? 'rgba(255,255,255,.07)' : 'rgba(90,60,40,.05)'; x.beginPath(); x.ellipse(R() * 128, R() * 128, 8 + R() * 22, 5 + R() * 12, R() * 3, 0, 7); x.fill(); } }
    if (m === 'tm') {
      const bcol = '#5b3b2a'; x.fillStyle = bcol; x.fillRect(0, 0, 128, 7); x.fillRect(0, 121, 128, 7); x.fillRect(0, 0, 7, 128); x.fillRect(121, 0, 7, 128); x.fillRect(24, 0, 6, 128); x.fillRect(98, 0, 6, 128);
      x.fillRect(0, 62, 26, 5); x.fillRect(102, 62, 26, 5);
      x.strokeStyle = bcol; x.lineWidth = 6; x.beginPath(); x.moveTo(4, 124); x.lineTo(26, 66); x.moveTo(124, 124); x.lineTo(102, 66); x.moveTo(4, 4); x.lineTo(26, 60); x.moveTo(124, 4); x.lineTo(102, 60); x.stroke();
    }
    if (s.pl) { x.fillStyle = shade(w, -.14); x.fillRect(0, 110, 128, 18); x.fillStyle = 'rgba(255,255,255,.15)'; x.fillRect(0, 110, 128, 2); }
    if (s.st) { x.fillStyle = s.st; x.fillRect(0, 4, 128, 12); x.fillRect(0, 118, 128, 6); x.fillStyle = 'rgba(255,255,255,.5)'; x.fillRect(0, 17, 128, 2); }
    if (wn === 'rect') sash(x, 39, 28, 50, 62, tr, s, 2, 2);
    else if (wn === 'tall') sash(x, 42, 24, 44, 74, tr, s, 2, 3);
    else if (wn === 'small') sash(x, 42, 34, 44, 46, tr, s, 2, 2);
    else if (wn === 'arch') {
      const X = 30, W = 68, Y = 52, Hh = 56, r = 34;
      x.fillStyle = m === 'br' ? shade(w, .14) : tr; x.beginPath(); x.arc(64, Y, r + 9, PI, 0); x.fill();
      x.strokeStyle = 'rgba(0,0,0,.2)'; x.lineWidth = 2; x.beginPath(); for (let k = 1; k < 8; k++) { const a = PI + k * PI / 8; x.moveTo(64 + Math.cos(a) * r, Y + Math.sin(a) * r); x.lineTo(64 + Math.cos(a) * (r + 9), Y + Math.sin(a) * (r + 9)); } x.stroke();
      x.save(); x.beginPath(); x.moveTo(X, Y + Hh); x.lineTo(X, Y); x.arc(64, Y, r, PI, 0); x.lineTo(X + W, Y + Hh); x.closePath(); x.clip(); glz(x, X, Y - r, W, Hh + r);
      x.fillStyle = '#3a3a3e'; for (let k = 1; k < 4; k++) x.fillRect(X + W * k / 4 - 1, Y - r, 2, Hh + r); for (let k = 0; k < 3; k++) x.fillRect(X, Y + k * Hh / 3 - 1, W, 2); x.restore();
      x.fillStyle = m === 'br' ? '#d9cdb6' : tr; x.fillRect(X - 6, Y + Hh, W + 12, 6);
    } else if (wn === 'lancet') {
      const X = 46, W = 36, Y = 42, B = 114;
      const path = e => { x.beginPath(); x.moveTo(X - e, B + e); x.lineTo(X - e, Y); x.quadraticCurveTo(X - e, Y - 22 - e, 64, Y - 30 - e * 1.2); x.quadraticCurveTo(X + W + e, Y - 22 - e, X + W + e, Y); x.lineTo(X + W + e, B + e); x.closePath(); };
      x.fillStyle = tr; path(5); x.fill(); x.save(); path(0); x.clip();
      const cs = ['#3f6fa0', '#c8463a', '#e0ad58', '#5f8f6b', '#7a5aa0', '#9fc3d9'];
      for (let yy = 0; yy < 128; yy += 11) for (let xx = X; xx < X + W; xx += 12) { x.fillStyle = cs[(R() * cs.length) | 0]; x.fillRect(xx, yy, 12, 11); }
      x.fillStyle = '#2a2430'; for (let yy = 0; yy < 128; yy += 11) x.fillRect(X, yy, W, 2); x.fillRect(63, 0, 2, 128); x.restore();
    } else if (wn === 'grid') {
      x.fillStyle = tr; x.fillRect(8, 18, 112, 82); glz(x, 12, 22, 104, 74); x.fillStyle = tr; for (let k = 1; k < 4; k++) x.fillRect(12 + 26 * k - 1.5, 22, 3, 74); for (let k = 1; k < 3; k++) x.fillRect(12, 22 + 24.7 * k - 1.5, 104, 3);
      x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(8, 100, 112, 3);
    } else if (wn === 'curtain') {
      glz(x, 0, 0, 128, 98); x.fillStyle = tr; [0, 42, 84, 124].forEach(xx => x.fillRect(xx, 0, 4, 98)); x.fillRect(0, 48, 128, 3);
      x.fillStyle = w; x.fillRect(0, 98, 128, 30); x.fillStyle = 'rgba(0,0,0,.14)'; x.fillRect(0, 98, 128, 3);
    } else if (wn === 'shopwin') {
      x.fillStyle = tr; x.fillRect(4, 24, 120, 90); glz(x, 8, 28, 112, 82); x.fillStyle = tr; x.fillRect(62, 28, 4, 82); x.fillRect(8, 58, 112, 3);
    } else if (wn === 'door' || wn === 'cdoor') {
      const c = wn === 'cdoor', r = s.r || 0, bot = 128 - r, dh = c ? 80 : 84, top = bot - dh, X = c ? 30 : 40, W = c ? 68 : 48;
      if (r) { x.fillStyle = shade(w, -.16); x.fillRect(X - 12, bot, W + 24, r); x.fillStyle = 'rgba(255,255,255,.18)'; x.fillRect(X - 12, bot, W + 24, 2); }
      x.fillStyle = tr; x.fillRect(X - 7, top - (c ? 6 : 22), W + 14, dh + (c ? 6 : 22));
      if (c) { x.beginPath(); x.arc(64, top, W / 2 + 7, PI, 0); x.fill(); x.save(); x.beginPath(); x.arc(64, top - 1, W / 2, PI, 0); x.clip(); glz(x, X, top - W / 2, W, W / 2); x.restore(); x.fillStyle = tr; for (let k = 1; k < 4; k++) { x.save(); x.translate(64, top); x.rotate(PI + k * PI / 4); x.fillRect(0, -1.5, W / 2, 3); x.restore(); } }
      else glz(x, X, top - 16, W, 12);
      x.fillStyle = s.dc || '#2f5d5a'; x.fillRect(X, top, W, dh);
      x.fillStyle = 'rgba(255,255,255,.12)'; if (c) { x.fillRect(X + 6, top + 8, W / 2 - 12, 30); x.fillRect(64 + 6, top + 8, W / 2 - 12, 30); x.fillRect(X + 6, top + 46, W / 2 - 12, 28); x.fillRect(64 + 6, top + 46, W / 2 - 12, 28); x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(63, top, 2, dh); }
      else { x.fillRect(X + 7, top + 8, W - 14, 30); x.fillRect(X + 7, top + 46, W - 14, 30); }
      x.fillStyle = '#e0c060'; x.beginPath(); x.arc(c ? 58 : X + W - 8, top + dh * .55, 3, 0, 7); x.fill(); if (c) { x.beginPath(); x.arc(70, top + dh * .55, 3, 0, 7); x.fill(); }
    } else if (wn === 'garage') {
      x.fillStyle = tr; x.fillRect(6, 12, 116, 116); x.fillStyle = s.dc || '#c8302a'; x.fillRect(12, 18, 104, 110);
      x.fillStyle = 'rgba(0,0,0,.18)'; for (let y = 40; y < 128; y += 18) x.fillRect(12, y, 104, 2);
      for (let k = 0; k < 4; k++) glz(x, 18 + k * 25, 24, 18, 11);
    } else if (wn === 'round') {
      x.fillStyle = tr; x.beginPath(); x.arc(64, 60, 26, 0, 7); x.fill(); x.save(); x.beginPath(); x.arc(64, 60, 20, 0, 7); x.clip(); glz(x, 44, 40, 40, 40); x.fillStyle = tr; x.fillRect(62, 40, 4, 40); x.fillRect(44, 58, 40, 4); x.restore();
    }
    if (s.band) { x.fillStyle = tr; x.fillRect(0, 0, 128, 7); x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(0, 7, 128, 3); }
    x.restore();
  }

  /* ---------- palettes ---------- */
  const PALS = [
    { wall: 0xe9b48a, trim: '#f6ead6', shut: '#5f8f8b', roof: 0x8a5a44, vars: [0, 1, 2, 1] },
    { wall: 0xb5553f, trim: '#efe2cc', shut: '#2f5d5a', roof: 0x5e4a44, vars: [0, 2, 0, 0], brick: 1 },
    { wall: 0xefe0c2, trim: '#fbf6ea', shut: '#c8963e', roof: 0x7a6a5a, vars: [1, 3, 1, 0] },
    { wall: 0x7fa8a0, trim: '#f2ead8', shut: '#c46a4a', roof: 0x4f5d5a, vars: [0, 2, 1, 0] },
    { wall: 0xd9a94a, trim: '#f5ecd8', shut: '#6f4a3a', roof: 0x6a4a3a, vars: [1, 0, 0, 3] },
    { wall: 0xd08a72, trim: '#f3e6d3', shut: '#4f6d7a', roof: 0x7a5040, vars: [3, 0, 1, 2] },
    { wall: 0xa9b98f, trim: '#f4efdf', shut: '#8a5a44', roof: 0x5d6a50, vars: [0, 1, 0, 2] },
    { wall: 0xc4664e, trim: '#f1e4cf', shut: '#3f5a4e', roof: 0x5a4238, vars: [2, 0, 0, 1], brick: 1 }];
  const DOWNP = [{ wall: 0xd9cbb0, trim: '#f6efe2', shut: '#3f5a4e', roof: 0x5f6b70, vars: [0, 0, 2], stone: 1 }, { wall: 0xc9b79a, trim: '#f4ecdc', shut: '#2f5d5a', roof: 0x4f5d5a, vars: [0, 2, 0], stone: 1 },
    { wall: 0x9fb3b8, trim: '#f2ead8', shut: '#24405a', roof: 0x4a5258, vars: [0] }, { wall: 0xe3c9a8, trim: '#fbf6ea', shut: '#8a5a44', roof: 0x6a4a3a, vars: [0, 2] }];
  const ROWC = [['#e7a3a0', '#fbf6ea', '#2f5d5a'], ['#9cc7b4', '#fbf6ea', '#c46a4a'], ['#f1d38a', '#fbf6ea', '#5f8f8b'], ['#9fbfd9', '#fbf6ea', '#c8963e'],
    ['#c9b0d9', '#fbf6ea', '#4f6d7a'], ['#f0b48a', '#fbf6ea', '#3f5a4e'], ['#e8e0c8', '#fbf6ea', '#a8473a'], ['#7fa8a0', '#f2ead8', '#c46a4a'], ['#d98a7a', '#f6efe2', '#2f5d5a']];
  const DOORC = ['#c8463a', '#2f5d5a', '#24405a', '#e0ad58', '#6f3b32', '#3f7e8a'], COTC = ['#f3e6c8', '#cfe0d8', '#f2d4c4', '#dfe6f0', '#f6ebb8', '#e6d2e6'];
  const BRICKS = ['#9a4a36', '#8a5040', '#a8573f', '#7a4434'], ROOFC = [0xa8573f, 0x5f6b70, 0x7a4a36, 0x8a5a44, 0x4f5d5a];
  const palSpec = (p, v, win) => ({ w: hex(p.wall), m: p.brick ? 'br' : p.stone ? 'st' : 'pl', tr: p.trim, win: win || 'rect', sh: (v & 1) ? p.shut : 0, fb: (v & 2) ? 1 : 0 });
  const HOMEP = { wall: 0xf3e6c8, trim: '#fdf9f0', shut: '#3f7f7a', vars: [1] };
  function cell(x, ox, oy, p, v, lit, emis) { // home facade (lit windows)
    const tr = emis ? '#000' : p.trim, wx = ox + 39, wy = oy + 28, ww = 50, wh = 62;
    if (!emis) {
      x.fillStyle = 'rgba(0,0,0,.10)'; x.fillRect(ox, oy + 119, 128, 2); x.fillStyle = tr; x.fillRect(ox, oy + 121, 128, 7);
      if (v & 1) [wx - 21, wx + ww + 6].forEach(sx => { x.fillStyle = p.shut; x.fillRect(sx, wy - 3, 15, wh + 6); x.fillStyle = 'rgba(0,0,0,.18)'; for (let k = wy + 2; k < wy + wh; k += 6) x.fillRect(sx + 2, k, 11, 2); });
      x.fillStyle = tr; x.fillRect(wx - 8, wy - 11, ww + 16, 8); x.fillRect(wx - 4, wy - 4, ww + 8, wh + 8); x.fillRect(wx - 8, wy + wh + 3, ww + 16, 6);
      x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(wx - 6, wy + wh + 9, ww + 12, 3);
    }
    const g = x.createLinearGradient(0, wy, 0, wy + wh);
    if (lit) { g.addColorStop(0, emis ? '#b08238' : '#ffe9a8'); g.addColorStop(1, emis ? '#6a4a18' : '#f0b65e'); } else { g.addColorStop(0, '#9db9bb'); g.addColorStop(1, '#587480'); }
    x.fillStyle = g; x.fillRect(wx, wy, ww, wh);
    if (!emis) {
      x.save(); x.beginPath(); x.rect(wx, wy, ww, wh); x.clip(); x.fillStyle = 'rgba(255,255,255,.28)';
      x.beginPath(); x.moveTo(wx + 4, wy + wh); x.lineTo(wx + ww, wy + 8); x.lineTo(wx + ww, wy + 22); x.lineTo(wx + 18, wy + wh); x.fill(); x.restore();
      if (lit) { x.fillStyle = 'rgba(200,90,70,.55)'; x.fillRect(wx, wy, 8, wh); x.fillRect(wx + ww - 8, wy, 8, wh); }
    }
    x.fillStyle = tr; x.fillRect(wx + ww / 2 - 2, wy, 4, wh); x.fillRect(wx, wy + 22, ww, 4);
    if (!emis && (v & 2)) { x.fillStyle = '#b8674a'; x.fillRect(wx - 5, wy + wh + 9, ww + 10, 10); for (let k = 0; k < 8; k++) { x.fillStyle = ['#e8586b', '#f3c27a', '#ffffff', '#f0a5b8', '#6f9a4c'][k % 5]; x.beginPath(); x.arc(wx - 1 + k * 7.5, wy + wh + 8, 4.5, 0, 7); x.fill(); } }
  }
  const facade = (p, cells, lit, emis) => rep(H.canvasTex(128 * cells, 128 * cells, (x, W, Ht) => {
    x.fillStyle = emis ? '#000' : hex(p.wall); x.fillRect(0, 0, W, Ht);
    if (!emis) for (let k = 0; k < 40; k++) { x.fillStyle = trng() < .5 ? 'rgba(255,255,255,.07)' : 'rgba(90,60,40,.05)'; x.beginPath(); x.ellipse(trng() * W, trng() * Ht, 10 + trng() * 30, 6 + trng() * 16, trng() * 3, 0, 7); x.fill(); }
    for (let cy = 0; cy < cells; cy++) for (let cx = 0; cx < cells; cx++) cell(x, cx * 128, cy * 128, p, p.vars[(cy * cells + cx) % p.vars.length], lit, emis);
  }));
  const VC = H.toon({ vertexColors: true }), VC2 = H.toon({ vertexColors: true, side: T.DoubleSide });
  const HOMEM = H.toon({ map: facade(HOMEP, 1, true), emissiveMap: facade(HOMEP, 1, true, true), emissive: 0xffffff, emissiveIntensity: .5 });

  /* ---------- sign atlas (512 × 2048, rows of 64px) ---------- */
  const SIGNT = ['Café', 'Bakery', 'Pet shop', 'Books', 'Flowers', 'Deli', 'Records', 'Tea', 'Toys', 'Laundry',
    'Library', 'Town Hall', 'Fire Station', 'School', 'DINER', 'CINEMA', 'Now showing · Puppy Love', 'NEWS', 'Flowers & Plants', 'PHONE'], NS = 10;
  const SIGNC = [['#2f5d5a', '#f3e3b5'], ['#f3e6cf', '#7a3b2e'], ['#6f3b32', '#f6d99a'], ['#24405a', '#f3e6cf'], ['#efe2cc', '#2f5d5a']];
  const SPC = { 10: ['#e8dcc4', '#3a3140'], 11: ['#e3d6bd', '#2f5d5a'], 12: ['#f3e6cf', '#b8302a'], 13: ['#2f5d5a', '#f6efe2'], 14: ['#f6efe2', '#c8302a'], 15: ['#6f2a32', '#f3c95a'], 16: ['#f6efe2', '#6f2a32'], 17: ['#2f5d5a', '#f6efe2'], 18: ['#f2e6d0', '#4f7a4a'], 19: ['#b8302a', '#f6efe2'] };
  const SIGNM = H.toon({ map: H.canvasTex(512, 2048, x => {
    SIGNT.forEach((s, k) => {
      const [bg, fg] = SPC[k] || SIGNC[k % SIGNC.length], y = k * 64; x.fillStyle = bg; x.fillRect(0, y, 512, 64); x.strokeStyle = fg; x.lineWidth = 3; x.strokeRect(8, y + 8, 496, 48);
      x.fillStyle = fg; x.font = (k === 16 ? 'bold 30px' : 'bold 38px') + ' Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s, 256, y + 34);
      if (k === 15) { x.fillStyle = '#fff2c8'; for (let i = 0; i < 26; i++) { x.beginPath(); x.arc(14 + i * 19.4, y + 4, 2.5, 0, 7); x.arc(14 + i * 19.4, y + 60, 2.5, 0, 7); x.fill(); } }
    });
    // vertical blade "ROXY": rows 20-23, x 0..64
    x.fillStyle = '#6f2a32'; x.fillRect(0, 1280, 64, 256); x.strokeStyle = '#f3c95a'; x.lineWidth = 4; x.strokeRect(5, 1285, 54, 246);
    x.fillStyle = '#f3c95a'; x.font = 'bold 46px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; 'ROXY'.split('').forEach((ch, i) => x.fillText(ch, 32, 1316 + i * 60));
    // bus stop disc: rows 20-21, x 64..192
    x.fillStyle = '#f6efe2'; x.fillRect(64, 1280, 128, 128); x.fillStyle = '#3f7e8a'; x.beginPath(); x.arc(128, 1344, 58, 0, 7); x.fill(); x.fillStyle = '#f6efe2'; x.beginPath(); x.arc(128, 1344, 46, 0, 7); x.fill();
    x.fillStyle = '#3f7e8a'; x.font = 'bold 34px Nunito, sans-serif'; x.fillText('BUS', 128, 1346);
    // clock face: rows 24-27, x 0..256
    x.fillStyle = '#d9cbb0'; x.fillRect(0, 1536, 256, 256); x.fillStyle = '#c9a04a'; x.beginPath(); x.arc(128, 1664, 124, 0, 7); x.fill();
    x.fillStyle = '#fbf6ea'; x.beginPath(); x.arc(128, 1664, 112, 0, 7); x.fill(); x.fillStyle = '#3a3140';
    for (let k = 0; k < 60; k++) { const a = k / 60 * PI * 2, big = k % 5 === 0; x.save(); x.translate(128, 1664); x.rotate(a); x.fillRect(-(big ? 3 : 1), -106, big ? 6 : 2, big ? 16 : 7); x.restore(); }
    x.font = 'bold 22px Georgia, serif'; ['XII', 'III', 'VI', 'IX'].forEach((t, k) => { const a = k * PI / 2; x.fillText(t, 128 + Math.sin(a) * 76, 1664 - Math.cos(a) * 76); });
    // two movie posters: rows 24-27, x 256..384 and 384..512
    [['#f0a5b8', '#6f2a32', 'Puppy', 'Love'], ['#3f7e8a', '#f3c95a', 'The Big', 'Fetch']].forEach(([bg, fg, a, b], k) => {
      const X = 256 + k * 128; x.fillStyle = '#3a3140'; x.fillRect(X, 1536, 128, 256); x.fillStyle = bg; x.fillRect(X + 8, 1544, 112, 240);
      x.fillStyle = fg; x.font = 'bold 24px Georgia, serif'; x.fillText(a, X + 64, 1580); x.fillText(b, X + 64, 1608);
      if (!k) { x.fillStyle = '#e8586b'; x.beginPath(); x.moveTo(X + 64, 1740); x.bezierCurveTo(X + 14, 1700, X + 30, 1640, X + 64, 1672); x.bezierCurveTo(X + 98, 1640, X + 114, 1700, X + 64, 1740); x.fill(); }
      else { x.fillStyle = '#c8d84a'; x.beginPath(); x.arc(X + 64, 1690, 36, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 4; x.beginPath(); x.arc(X + 30, 1690, 30, -.9, .9); x.stroke(); x.beginPath(); x.arc(X + 98, 1690, 30, PI - .9, PI + .9); x.stroke(); }
    });
  }) });
  const suv = (row, p0, p1, n) => [p0 / 512 + .001, 1 - (row + (n || 1)) * 64 / 2048 + .0008, p1 / 512 - .001, 1 - row * 64 / 2048 - .0008];
  const SHOPM = H.toon({ map: rep(H.canvasTex(128, 128, x => {
    x.fillStyle = '#3f5a4e'; x.fillRect(0, 0, 128, 128); const g = x.createLinearGradient(0, 9, 0, 95); g.addColorStop(0, '#f6e6bf'); g.addColorStop(1, '#d8b47e'); x.fillStyle = g; x.fillRect(9, 9, 110, 86);
    const cs = ['#c8553d', '#e0ad58', '#5f8f8b', '#b5553f', '#f3e6cf', '#8a5a44'];
    for (let k = 0; k < 7; k++) { x.fillStyle = cs[k % 6]; x.beginPath(); x.arc(18 + k * 15, 84 - (k % 2) * 4, 6 + (k % 3) * 2, 0, 7); x.fill(); x.fillRect(14 + k * 15, 44 + (k % 3) * 3, 9, 14); }
    x.fillStyle = '#3f5a4e'; x.fillRect(9, 60, 110, 4); x.fillRect(62, 9, 4, 86); x.fillStyle = 'rgba(255,255,255,.25)'; x.beginPath(); x.moveTo(12, 95); x.lineTo(60, 12); x.lineTo(74, 12); x.lineTo(26, 95); x.fill();
    x.strokeStyle = 'rgba(255,255,255,.22)'; x.lineWidth = 2; x.strokeRect(14, 103, 100, 18);
  })) });
  const AWNC = [0xc8553d, 0x5f8f8b, 0xd9a94a, 0x6f8f4e, 0xa85a7a, 0x4f6d8a];
  const AWNM = AWNC.map(c => H.toon({ side: T.DoubleSide, alphaTest: .5, map: rep(H.canvasTex(64, 64, x => {
    for (let s = 0; s < 2; s++) { x.fillStyle = s ? '#f4ecdc' : hex(c); x.fillRect(s * 32, 0, 32, 32); x.beginPath(); x.rect(s * 32, 32, 32, 16); x.arc(s * 32 + 16, 48, 16, 0, PI); x.fill(); }
  })) }));
  const decal = (draw, n) => H.toon({ map: rep(H.canvasTex(n || 64, n || 64, draw)), alphaTest: .5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const DASHM = decal(x => { x.fillStyle = '#efe6cf'; x.fillRect(0, 0, 32, 64); });
  const ZEBM = decal(x => { x.fillStyle = '#f1ead9'; x.fillRect(0, 0, 64, 32); });
  const COBM = H.toon({ map: rep(H.canvasTex(128, 128, x => {
    x.fillStyle = '#8d857c'; x.fillRect(0, 0, 128, 128);
    for (let r = 0; r < 8; r++) for (let c = -1; c < 9; c++) { const cx = c * 16 + (r % 2) * 8 + 8, cy = r * 16 + 8; x.fillStyle = ['#b3a998', '#a89c8a', '#bcb2a2', '#9e9486', '#c2b39a'][(trng() * 5) | 0]; x.beginPath(); x.ellipse(cx, cy, 7, 6.2, trng(), 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.14)'; x.beginPath(); x.ellipse(cx - 2, cy - 2, 3, 2, 0, 0, 7); x.fill(); }
  })), polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const FENCEM = H.toon({ side: T.DoubleSide, alphaTest: .5, map: (() => { const t = H.canvasTex(64, 128, x => {
    x.clearRect(0, 0, 64, 128); // top half: pickets (2 per repeat) — bottom half: chain link
    x.fillStyle = '#f6f1e6'; for (let k = 0; k < 2; k++) { const X = k * 32 + 6; x.beginPath(); x.moveTo(X, 64); x.lineTo(X, 10); x.lineTo(X + 10, 2); x.lineTo(X + 20, 10); x.lineTo(X + 20, 64); x.fill(); }
    x.fillRect(0, 18, 64, 6); x.fillRect(0, 46, 64, 6); x.fillStyle = 'rgba(0,0,0,.1)'; x.fillRect(0, 24, 64, 2); x.fillRect(0, 52, 64, 2);
    x.strokeStyle = '#8f9496'; x.lineWidth = 2.2; x.beginPath(); for (let k = -64; k < 128; k += 12) { x.moveTo(k, 64); x.lineTo(k + 64, 128); x.moveTo(k + 64, 64); x.lineTo(k, 128); } x.stroke();
    x.fillStyle = '#7f8486'; x.fillRect(0, 64, 64, 4);
  }); t.wrapS = T.RepeatWrapping; return t; })() });
  const MURALM = H.toon({ map: H.canvasTex(1024, 1024, (x) => {
    // 0: good dog
    let g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, '#f3c95a'); g.addColorStop(1, '#d8634f'); x.fillStyle = g; x.fillRect(0, 0, 512, 512);
    x.fillStyle = 'rgba(255,255,255,.25)'; for (let k = 0; k < 12; k++) { x.save(); x.translate(256, 300); x.rotate(k * PI / 6); x.fillRect(-14, 0, 28, 400); x.restore(); }
    x.fillStyle = '#c98a4a'; x.beginPath(); x.ellipse(256, 300, 130, 120, 0, 0, 7); x.fill(); x.fillStyle = '#8a5a34'; x.beginPath(); x.ellipse(140, 290, 50, 105, .3, 0, 7); x.fill(); x.beginPath(); x.ellipse(372, 290, 50, 105, -.3, 0, 7); x.fill();
    x.fillStyle = '#f6e4c6'; x.beginPath(); x.ellipse(256, 360, 70, 52, 0, 0, 7); x.fill(); x.fillStyle = '#3a3140'; [206, 306].forEach(X => { x.beginPath(); x.arc(X, 280, 15, 0, 7); x.fill(); }); x.beginPath(); x.ellipse(256, 334, 24, 17, 0, 0, 7); x.fill();
    x.fillStyle = '#e98a8a'; x.beginPath(); x.ellipse(256, 392, 18, 26, 0, 0, PI); x.fill(); x.fillStyle = '#fff'; [211, 311].forEach(X => { x.beginPath(); x.arc(X, 275, 5, 0, 7); x.fill(); });
    x.fillStyle = '#e8586b'; [[70, 90, 1], [440, 120, .8], [90, 440, .7], [430, 430, 1]].forEach(([X, Y, s]) => { x.beginPath(); x.moveTo(X, Y + 30 * s); x.bezierCurveTo(X - 40 * s, Y, X - 18 * s, Y - 30 * s, X, Y - 10 * s); x.bezierCurveTo(X + 18 * s, Y - 30 * s, X + 40 * s, Y, X, Y + 30 * s); x.fill(); });
    x.fillStyle = '#3a3140'; x.font = 'bold 64px Caveat, Georgia, cursive'; x.textAlign = 'center'; x.fillText('good dog!', 256, 90);
    // 1: sunflowers
    x.fillStyle = '#3f7e8a'; x.fillRect(512, 0, 512, 512); x.fillStyle = '#4f8f9a'; for (let k = 0; k < 9; k++) x.fillRect(512, k * 60, 512, 26);
    [[600, 220, 1], [760, 160, 1.25], [900, 260, .9], [680, 380, .8], [860, 400, .75]].forEach(([X, Y, s]) => {
      x.strokeStyle = '#5f8f4a'; x.lineWidth = 12 * s; x.beginPath(); x.moveTo(X, Y); x.lineTo(X + 10, 512); x.stroke(); x.fillStyle = '#6f9a4c'; x.beginPath(); x.ellipse(X + 30 * s, Y + 120 * s, 34 * s, 14 * s, -.5, 0, 7); x.fill();
      x.fillStyle = '#f3c95a'; for (let k = 0; k < 14; k++) { x.save(); x.translate(X, Y); x.rotate(k * PI / 7); x.beginPath(); x.ellipse(0, -52 * s, 14 * s, 30 * s, 0, 0, 7); x.fill(); x.restore(); }
      x.fillStyle = '#7a4a2a'; x.beginPath(); x.arc(X, Y, 30 * s, 0, 7); x.fill(); });
    // 2: sea
    g = x.createLinearGradient(0, 512, 0, 1024); g.addColorStop(0, '#bfe0e6'); g.addColorStop(1, '#2f5d7a'); x.fillStyle = g; x.fillRect(0, 512, 512, 512);
    x.fillStyle = '#f6efe2'; x.beginPath(); x.arc(400, 600, 44, 0, 7); x.fill();
    for (let k = 0; k < 6; k++) { x.fillStyle = ['#5f9fb0', '#4f8aa0', '#3f7e8a', '#356f80', '#2f5d70', '#284f60'][k]; x.beginPath(); x.moveTo(0, 700 + k * 55); for (let X = 0; X <= 512; X += 32) x.quadraticCurveTo(X + 16, 680 + k * 55 + (k % 2 ? 18 : -18), X + 32, 700 + k * 55); x.lineTo(512, 1024); x.lineTo(0, 1024); x.fill(); }
    x.fillStyle = '#f3c95a'; x.beginPath(); x.moveTo(170, 690); x.lineTo(170, 590); x.lineTo(230, 690); x.fill(); x.fillStyle = '#d8634f'; x.fillRect(130, 690, 120, 20);
    [[120, 860, '#f3a04a'], [300, 920, '#e8586b'], [390, 820, '#f3c95a']].forEach(([X, Y, c]) => { x.fillStyle = c; x.beginPath(); x.ellipse(X, Y, 34, 18, 0, 0, 7); x.fill(); x.beginPath(); x.moveTo(X - 28, Y); x.lineTo(X - 54, Y - 18); x.lineTo(X - 54, Y + 18); x.fill(); x.fillStyle = '#3a3140'; x.beginPath(); x.arc(X + 18, Y - 4, 4, 0, 7); x.fill(); });
    // 3: sunset skyline
    g = x.createLinearGradient(0, 512, 0, 1024); g.addColorStop(0, '#f3c95a'); g.addColorStop(.6, '#e8866a'); g.addColorStop(1, '#a85a7a'); x.fillStyle = g; x.fillRect(512, 512, 512, 512);
    x.fillStyle = '#fff2c8'; x.beginPath(); x.arc(768, 800, 90, 0, 7); x.fill();
    x.fillStyle = '#5a3f5a'; [[530, 60, 220], [600, 50, 300], [660, 70, 180], [740, 40, 340], [790, 80, 240], [880, 50, 290], [940, 70, 200]].forEach(([X, W, Hh]) => x.fillRect(X, 1024 - Hh, W, Hh));
    x.fillStyle = '#f3c95a'; for (let k = 0; k < 40; k++) x.fillRect(540 + (k * 37) % 460, 830 + (k * 53) % 170, 8, 10);
    x.strokeStyle = '#3a3140'; x.lineWidth = 4; [[600, 600], [650, 630], [880, 590]].forEach(([X, Y]) => { x.beginPath(); x.moveTo(X - 16, Y); x.quadraticCurveTo(X - 8, Y - 10, X, Y); x.quadraticCurveTo(X + 8, Y - 10, X + 16, Y); x.stroke(); });
  }) });
  const WATERM = H.toon({ color: 0x8fc4c8, map: rep(H.canvasTex(128, 128, x => {
    x.fillStyle = '#7fb0bc'; x.fillRect(0, 0, 128, 128); x.strokeStyle = 'rgba(255,255,255,.45)'; x.lineWidth = 2;
    for (let k = 0; k < 14; k++) { const X = trng() * 128, Y = trng() * 128; x.beginPath(); x.moveTo(X, Y); x.quadraticCurveTo(X + 8, Y - 4, X + 16, Y); x.stroke(); }
  })) });
  WATERM.userData.season = 'water';
  const GLASSM = H.toon({ color: 0xcfe8e6, transparent: true, opacity: .42, side: T.DoubleSide, depthWrite: false });

  const WALL = Batch(), BH = Batch(), ROOF = Batch(), SOLID = Batch(), SMALL = Batch(), SHOP = Batch(), SIGN = Batch(), AWN = AWNC.map(Batch), DASH = Batch(), ZEB = Batch();
  const COB = Batch(), FENCE = Batch(), MURAL = Batch(), WATER = Batch(), GLASS = Batch();
  const FLW = [0xe8586b, 0xf3c27a, 0xffffff, 0xf0a5b8, 0xd9534f, 0xc7a6e0];
  const nearHome = (x, z, r) => Math.abs(x + 30) < (r || 3.6) && z > 39 && z < 55;
  const occ = [], free = (x, z, r) => !occ.some(o => Math.hypot(o.x - x, o.z - z) < o.r + r), claim = (x, z, r) => occ.push({ x, z, r });
  const NOPARK = [], PERCH = [], CLOTHS = [], CATS = [], DUCKS = [];
  const perch = (x, y, z) => { if (Math.max(Math.abs(x), Math.abs(z)) < 96) PERCH.push({ x, y, z }); };

  /* ---------- streets ---------- */
  const asph = H.M(0x8f8a85);
  [[0, 89, 276, 98], [0, -89, 276, 98], [89, 0, 98, 80], [-89, 0, 98, 80]].forEach(([x, z, w, d]) => {
    const m = H.mk(new T.PlaneGeometry(w, d), asph, x, .012, z, scene); m.rotation.x = -PI / 2; m.castShadow = false;
  });
  // old-town cobbles: the two streets beside market street and the street south of it
  const COBR = [[-52, -40, -138, -52], [-6, 6, -138, -52], [-86, -52, -98, -86], [-40, -6, -98, -86], [6, 40, -98, -86]];
  COBR.forEach(([x0, x1, z0, z1]) => flat(COB, x0, x1, z0, z1, .018, (x1 - x0) / 2.2, (z1 - z0) / 2.2, false));
  const inCob = (x, z) => COBR.some(([x0, x1, z0, z1]) => x > x0 && x < x1 && z > z0 && z < z1);
  const LINES = [-92, -46, 0, 46, 92], XS = [-138, -92, -46, 0, 46, 92, 138];
  LINES.forEach(L => { for (let k = 0; k < XS.length - 1; k++) {
    const a = XS[k] + 9.5, b = XS[k + 1] - 9.5, len = b - a, m = (a + b) / 2; if (L === 0 && Math.abs(m) < 40) continue;
    if (!inCob(m, L)) flat(DASH, a, b, L - .11, L + .11, .025, len / 3, 1, false); if (!inCob(L, m)) flat(DASH, L - .11, L + .11, a, b, .025, len / 3, 1, true);
  } });
  const ZK = new Set();
  const zebra = (X, Z, dx, dz) => { const k = X + ',' + Z + ',' + dx + ',' + dz; if (ZK.has(k)) return; ZK.add(k); const x = X + dx * 7.6, z = Z + dz * 7.6;
    if (dx) flat(ZEB, x - 1.5, x + 1.5, Z - 5.6, Z + 5.6, .026, 1, 11, false); else flat(ZEB, X - 5.6, X + 5.6, z - 1.5, z + 1.5, .026, 1, 11, true); };
  [-46, 46].forEach(X => [-46, 46].forEach(Z => [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dz]) => zebra(X, Z, dx, dz))));
  [-46, 46].forEach(S => { zebra(0, S, 1, 0); zebra(0, S, -1, 0); zebra(0, S, 0, Math.sign(S)); zebra(S, 0, 0, 1); zebra(S, 0, 0, -1); zebra(S, 0, Math.sign(S), 0); });
  // outer ring road: crossings at every intersection (cars stop here when the player is close)
  const RINGX = [];
  [-92, -46, 0, 46, 92].forEach(t => [-92, 92].forEach(S => [[S, t], [t, S]].forEach(([X, Z]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dz]) => {
    if (Math.abs(X + dx * 7.6) > 134 || Math.abs(Z + dz * 7.6) > 134) return; zebra(X, Z, dx, dz); RINGX.push({ x: X + dx * 7.6, z: Z + dz * 7.6 });
  }))));

  /* ---------- shared building pieces ---------- */
  function shell(x0, x1, z0, z1, y0, fl, fh, cf) { // one atlas cell per bay per floor; cf(nx,nz,f,b,nb) → spec | null
    for (const [nx, nz] of DIRS) {
      const w = nx ? z1 - z0 : x1 - x0, cx = nx ? (nx > 0 ? x1 : x0) : (x0 + x1) / 2, cz = nz ? (nz > 0 ? z1 : z0) : (z0 + z1) / 2;
      const nb = Math.max(1, Math.round(w / BAY)), bw = w / nb;
      for (let f = 0; f < fl; f++) for (let b = 0; b < nb; b++) {
        const s = cf(nx, nz, f, b, nb); if (!s) continue; const o = -w / 2 + (b + .5) * bw;
        face(WALL, cx + nz * o, cz - nx * o, nx, nz, bw, y0 + f * fh, y0 + (f + 1) * fh, cuv(cellK(s)));
      }
    }
  }
  const faceOf = (x0, x1, z0, z1, nx, nz) => ({ w: nx ? z1 - z0 : x1 - x0, cx: nx ? (nx > 0 ? x1 : x0) : (x0 + x1) / 2, cz: nz ? (nz > 0 ? z1 : z0) : (z0 + z1) / 2 });
  const same = (a, b) => !!a && !!b && a[0] === b[0] && a[1] === b[1];
  const sfaces = (L, x0, x1, z0, z1) => L.st.filter(d => Math.abs((d[0] ? (d[0] > 0 ? x1 : x0) : (d[1] > 0 ? z1 : z0)) - (d[0] ? (d[0] > 0 ? L.x1 : L.x0) : (d[1] > 0 ? L.z1 : L.z0))) < .01);
  function reg(x0, x1, z0, z1, h, c) { boxes.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, h }); buildings.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, color: c }); }
  function gable(x0, x1, z0, z1, h, rc, wc, o) {
    o = o || {};
    const ax = o.ax != null ? o.ax : (x1 - x0) >= (z1 - z0), P = (u, y, v) => ax ? [u, y, v] : [v, y, u], hn = (a, b, c) => ax ? [a, b, c] : [c, b, a];
    const u0 = ax ? x0 : z0, u1 = ax ? x1 : z1, v0 = ax ? z0 : x0, v1 = ax ? z1 : x1, vc = (v0 + v1) / 2, rh = Math.min((v1 - v0) * (o.steep || .42), o.max || 3.4), ov = .4;
    poly(ROOF, [P(u0 - ov, h - .12, v0 - ov), P(u1 + ov, h - .12, v0 - ov), P(u1 + ov, h + rh, vc), P(u0 - ov, h + rh, vc)], Z4, hn(0, 1, -1), col(rc));
    poly(ROOF, [P(u0 - ov, h - .12, v1 + ov), P(u1 + ov, h - .12, v1 + ov), P(u1 + ov, h + rh, vc), P(u0 - ov, h + rh, vc)], Z4, hn(0, 1, 1), col(rc));
    poly(ROOF, [P(u0, h, v0), P(u0, h, v1), P(u0, h + rh, vc)], Z3, hn(-1, 0, 0), col(wc));
    poly(ROOF, [P(u1, h, v0), P(u1, h, v1), P(u1, h + rh, vc)], Z3, hn(1, 0, 0), col(wc));
    if (o.chim !== false && rr() < .7) { const c = P(u0 + (u1 - u0) * (.2 + rr() * .6), 0, vc + (v1 - v0) * .18); bx(SOLID, c[0], h + rh * .7, c[2], .8, 2.2, .8, 0x9a4a3a); bx(SOLID, c[0], h + rh * .7 + 1.15, c[2], 1, .15, 1, 0x6a3a30); }
    if (o.dorm && rh > 2.2 && u1 - u0 > 4) {
      const n = Math.max(1, Math.floor((u1 - u0) / 3.4)), wcs = '#' + col(wc).getHexString();
      for (const side of (o.dorm === 2 ? [-1, 1] : [o.front || -1])) for (let k = 0; k < n; k++) {
        const u = u0 + (k + .5) * (u1 - u0) / n, vf = side < 0 ? v0 + (vc - v0) * .3 : v1 - (v1 - vc) * .3, ys = h + rh * .3 - .12, dv = -side, nn = hn(0, 0, side);
        const bcn = P(u, 0, vf + dv * .7); bx(SOLID, bcn[0], ys + .72, bcn[2], ax ? 1.3 : 1.4, 1.45, ax ? 1.4 : 1.3, wc);
        const fc = P(u, 0, vf - side * .015); face(WALL, fc[0], fc[2], nn[0], nn[2], 1.1, ys + .1, ys + 1.38, cuv(cellK({ w: wcs, win: 'small', tr: '#fbf6ea' })));
        poly(ROOF, [P(u - .8, ys + 1.4, vf + side * .2), P(u - .8, ys + 1.4, vf + dv * 1.5), P(u, ys + 2.0, vf + dv * 1.5), P(u, ys + 2.0, vf + side * .2)], Z4, hn(-1, 1, 0), col(rc));
        poly(ROOF, [P(u + .8, ys + 1.4, vf + side * .2), P(u + .8, ys + 1.4, vf + dv * 1.5), P(u, ys + 2.0, vf + dv * 1.5), P(u, ys + 2.0, vf + side * .2)], Z4, hn(1, 1, 0), col(rc));
        poly(ROOF, [P(u - .65, ys + 1.44, vf), P(u + .65, ys + 1.44, vf), P(u, ys + 1.96, vf)], Z3, hn(0, 0, side), col(wc));
      }
    }
    const r0 = P(u0 + .6, h + rh + .02, vc), r1 = P(u1 - .6, h + rh + .02, vc); perch(r0[0], r0[1], r0[2]); perch(r1[0], r1[1], r1[2]);
    return rh;
  }
  function hip(x0, x1, z0, z1, h, rc, steep) {
    const ax = (x1 - x0) >= (z1 - z0), P = (u, y, v) => ax ? [u, y, v] : [v, y, u], hn = (a, b, c) => ax ? [a, b, c] : [c, b, a];
    const u0 = ax ? x0 : z0, u1 = ax ? x1 : z1, v0 = ax ? z0 : x0, v1 = ax ? z1 : x1, vc = (v0 + v1) / 2, hw = (v1 - v0) / 2, rh = Math.min(hw * (steep || .7), 4.5), o = .35;
    const um = (u0 + u1) / 2, r0 = Math.min(u0 + hw, um), r1 = Math.max(u1 - hw, um), c = col(rc), y0 = h - .1, y1 = h + rh;
    poly(ROOF, [P(u0 - o, y0, v0 - o), P(u1 + o, y0, v0 - o), P(r1, y1, vc), P(r0, y1, vc)], Z4, hn(0, 1, -1), c);
    poly(ROOF, [P(u0 - o, y0, v1 + o), P(u1 + o, y0, v1 + o), P(r1, y1, vc), P(r0, y1, vc)], Z4, hn(0, 1, 1), c);
    poly(ROOF, [P(u0 - o, y0, v0 - o), P(u0 - o, y0, v1 + o), P(r0, y1, vc)], Z3, hn(-1, 1, 0), c);
    poly(ROOF, [P(u1 + o, y0, v0 - o), P(u1 + o, y0, v1 + o), P(r1, y1, vc)], Z3, hn(1, 1, 0), c);
    const pp = P(um, y1 + .02, vc); perch(pp[0], pp[1], pp[2]);
    return rh;
  }
  function mansard(x0, x1, z0, z1, h, rc, wc) {
    const i = 1.0, mh = 3.0, o = .2, y = h + mh, c = col(rc), X0 = x0 + i, X1 = x1 - i, Z0 = z0 + i, Z1 = z1 - i, wcs = '#' + col(wc).getHexString();
    poly(ROOF, [[x0 - o, h, z1 + o], [x1 + o, h, z1 + o], [X1, y, Z1], [X0, y, Z1]], Z4, [0, 1, 1], c);
    poly(ROOF, [[x0 - o, h, z0 - o], [x1 + o, h, z0 - o], [X1, y, Z0], [X0, y, Z0]], Z4, [0, 1, -1], c);
    poly(ROOF, [[x1 + o, h, z0 - o], [x1 + o, h, z1 + o], [X1, y, Z1], [X1, y, Z0]], Z4, [1, 1, 0], c);
    poly(ROOF, [[x0 - o, h, z0 - o], [x0 - o, h, z1 + o], [X0, y, Z1], [X0, y, Z0]], Z4, [-1, 1, 0], c);
    flat(ROOF, X0, X1, Z0, Z1, y, 1, 1, false, col(0x6f6a64));
    bx(SOLID, (x0 + x1) / 2, h - .05, (z0 + z1) / 2, x1 - x0 + .5, .22, z1 - z0 + .5, 0xf2ead8);
    for (const [nx, nz] of DIRS) {
      const F = faceOf(x0, x1, z0, z1, nx, nz), n = Math.max(1, Math.floor((F.w - 1.5) / 3));
      for (let k = 0; k < n; k++) {
        const t = -((n - 1) / 2) * 3 + k * 3, px = F.cx + nz * t - nx * .45, pz = F.cz - nx * t - nz * .45;
        bx(SOLID, px - nx * .3, h + 1.2, pz - nz * .3, nx ? 1.0 : 1.25, 1.7, nx ? 1.25 : 1.0, wc);
        face(WALL, px + nx * .205, pz + nz * .205, nx, nz, 1.0, h + .45, h + 1.95, cuv(cellK({ w: wcs, win: 'small', tr: '#fbf6ea' })));
        bx(SOLID, px - nx * .25, h + 2.1, pz - nz * .25, nx ? 1.2 : 1.4, .14, nx ? 1.4 : 1.2, rc);
      }
    }
    perch((x0 + x1) / 2, y + .02, Z0 + .1);
  }
  function flatRoof(x0, x1, z0, z1, h, fl, tc, rc, tanks) {
    flat(ROOF, x0, x1, z0, z1, h, 1, 1, false, col(rc));
    bx(SOLID, (x0 + x1) / 2, h + .15, z0 + .025, x1 - x0 + .3, .5, .35, tc); bx(SOLID, (x0 + x1) / 2, h + .15, z1 - .025, x1 - x0 + .3, .5, .35, tc);
    bx(SOLID, x0 + .025, h + .15, (z0 + z1) / 2, .35, .5, z1 - z0, tc); bx(SOLID, x1 - .025, h + .15, (z0 + z1) / 2, .35, .5, z1 - z0, tc);
    if (rr() < .55) for (let k = 0, n = 1 + (rr() * 3 | 0); k < n; k++) {
      const w = 1.1 + rr() * .6, x = x0 + 1.3 + rr() * (x1 - x0 - 2.6), z = z0 + 1.3 + rr() * (z1 - z0 - 2.6);
      bx(SOLID, x, h + .4, z, w, .8, w * .8, 0xa9a49c); bx(SOLID, x, h + .82, z, w * .6, .05, w * .5, 0x6f6a64);
    }
    if ((tanks || (fl >= 4 && rr() < .35)) && x1 - x0 > 5 && z1 - z0 > 5) {
      const x = x0 + 2 + rr() * (x1 - x0 - 4), z = z0 + 2 + rr() * (z1 - z0 - 4);
      [[-.65, -.65], [.65, -.65], [-.65, .65], [.65, .65]].forEach(([a, b]) => bx(SOLID, x + a, h + .8, z + b, .14, 1.6, .14, 0x4a3f38));
      addGeo(SOLID, TANK, mat(x, h + 2.5, z, 1, 1, 1), col(0x8a5a3a)); addGeo(SOLID, TCONE, mat(x, h + 3.8, z, 1, 1, 1), col(0x5e4a44));
      for (let k = 0; k < 3; k++) bx(SOLID, x, h + 1.9 + k * .55, z, 2.14, .05, 2.14, 0x5e4a44);
      perch(x, h + 4.25, z);
    }
    perch(x0 + .2, h + .42, (z0 + z1) / 2); perch((x0 + x1) / 2, h + .42, z1 - .03);
  }
  const TANK = new T.CylinderGeometry(1.05, 1.05, 1.8, 12), TCONE = new T.ConeGeometry(1.25, .8, 12);
  function roofFor(x0, x1, z0, z1, h, fl, wallC, trimC, kind, rc, front) {
    kind = kind || (fl <= 3 && rr() < .35 ? 'gable' : fl >= 3 && rr() < .3 ? 'mansard' : fl <= 3 && rr() < .3 ? 'hip' : 'flat');
    rc = rc || pick(ROOFC);
    if (kind === 'gable') gable(x0, x1, z0, z1, h, rc, wallC, { dorm: rr() < .55 ? 2 : 0 });
    else if (kind === 'mansard') mansard(x0, x1, z0, z1, h, rc, wallC);
    else if (kind === 'hip') hip(x0, x1, z0, z1, h, rc);
    else flatRoof(x0, x1, z0, z1, h, fl, trimC, rc);
  }
  function shop(x0, x1, z0, z1, nx, nz) {
    const w = nx ? z1 - z0 : x1 - x0, cx = nx ? (nx > 0 ? x1 : x0) : (x0 + x1) / 2, cz = nz ? (nz > 0 ? z1 : z0) : (z0 + z1) / 2, sw = w - .8;
    face(SHOP, cx + nx * .04, cz + nz * .04, nx, nz, sw, .06, 3.3, [0, 0, Math.max(1, Math.round(sw / 2.4)), 1]);
    const ai = (rr() * AWNC.length) | 0, A = AWN[ai], aw = sw + .2, U = Math.round(aw / .7), rx = nz * aw / 2, rz = -nx * aw / 2, ex = cx + nx * 1.4, ez = cz + nz * 1.4;
    poly(A, [[cx - rx, 3.7, cz - rz], [cx + rx, 3.7, cz + rz], [ex + rx, 3.2, ez + rz], [ex - rx, 3.2, ez - rz]], [[0, 1], [U, 1], [U, .5], [0, .5]], [nx, 1, nz], WHITE);
    face(A, ex, ez, nx, nz, aw, 2.9, 3.2, [0, 0, U, .5]);
    const k = (rr() * NS) | 0, sg = Math.min(4.4, sw - .4);
    face(SIGN, cx + nx * .08, cz + nz * .08, nx, nz, sg, 3.8, 4.2, suv(k, 0, 512));
    bx(SMALL, cx + nx * .05, 4.0, cz + nz * .05, nx ? .06 : sg + .14, .47, nx ? sg + .14 : .06, 0x4a3a30);
  }
  function signOn(F, nx, nz, k, w, y0, y1, out) { // text sign from the atlas on a face, with a dark frame
    face(SIGN, F.cx + nx * (out || .08), F.cz + nz * (out || .08), nx, nz, w, y0, y1, suv(k, 0, 512));
    bx(SMALL, F.cx + nx * ((out || .08) - .045), (y0 + y1) / 2, F.cz + nz * ((out || .08) - .045), nx ? .06 : w + .14, y1 - y0 + .1, nx ? w + .14 : .06, 0x3a3140);
  }
  let MURALN = 0;
  function muralOn(x0, x1, z0, z1, h, d) {
    const [nx, nz] = d, F = faceOf(x0, x1, z0, z1, nx, nz), w = Math.min(F.w - 1.2, 11), y0 = .5, y1 = Math.min(h - .6, y0 + Math.min(w * .9, 9)), k = (MURALN++) % 4, e = .002;
    face(MURAL, F.cx + nx * .04, F.cz + nz * .04, nx, nz, w, y0, y1, [(k % 2) * .5 + e, 1 - ((k >> 1) + 1) * .5 + e, (k % 2) * .5 + .5 - e, 1 - (k >> 1) * .5 - e]);
  }
  function balconies(x0, x1, z0, z1, fl, d, tc, fc) {
    const [nx, nz] = d, F = faceOf(x0, x1, z0, z1, nx, nz), nb = Math.max(1, Math.round(F.w / BAY)), bw = F.w / nb, yaw = Math.atan2(nx, nz);
    for (let f = 1; f < fl; f++) for (let b = 0; b < nb; b++) {
      if ((b + f) % 2) continue; const t = -F.w / 2 + (b + .5) * bw, px = F.cx + nz * t, pz = F.cz - nx * t, y = f * FL, w = bw * .78;
      bxe(SOLID, px + nx * .5, y + .04, pz + nz * .5, w, .14, 1.0, tc, yaw);
      bxe(SOLID, px + nx * .98, y + .95, pz + nz * .98, w, .06, .06, fc, yaw);
      for (let k = 0; k <= 6; k++) bxe(SOLID, px + nx * .98 + nz * (-w / 2 + k * w / 6), y + .5, pz + nz * .98 - nx * (-w / 2 + k * w / 6), .04, .9, .04, fc, yaw);
      [-1, 1].forEach(s => bxe(SOLID, px + nx * .5 + nz * s * w / 2, y + .5, pz + nz * .5 - nx * s * w / 2, .05, .9, 1.0, fc, yaw));
      if (rr() < .5) blob(SOLID, H.ICO, px + nx * .7 + nz * (w / 2 - .35), y + .45, pz + nz * .7 - nx * (w / 2 - .35), .3, pick([0x6f9a4c, 0x88ad58]));
      if (rr() < .4) perch(px + nx * .98, y + 1.0, pz + nz * .98);
    }
  }
  function addCloth(x, y, z, yaw, len, n) { // laundry line along `yaw` tangent
    const tx = Math.cos(yaw), tz = -Math.sin(yaw);
    bxe(SOLID, x, y, z, len, .025, .025, 0xe6e0d2, yaw);
    for (let k = 0; k < n; k++) { const t = -len / 2 + (k + .5) * len / n + (rr() - .5) * .2; CLOTHS.push({ x: x + tx * t, y: y - .02, z: z + tz * t, yaw, w: .45 + rr() * .35, h: .5 + rr() * .45, ph: rr() * 6, c: pick([0xf6efe2, 0xe8586b, 0x3f7e8a, 0xf3c95a, 0x9fbfd9, 0xf0a5b8, 0xffffff, 0x6f9a4c]) }); }
  }
  function cat(x, y, z, yaw) { if (CATS.length < 3 && !CATS.some(q => Math.hypot(q.x - x, q.z - z) < 25)) CATS.push({ x, y, z, yaw, c: pick([0x3a3436, 0xd99a5a, 0x9a9aa0, 0xf2ead8]), ph: rr() * 6, hy: 0 }); }
  function stoop(px, pz, nx, nz, w) {
    for (let k = 0; k < 3; k++) { const o = .5 - k * .16, hh = (k + 1) * .19; bx(SMALL, px + nx * o / 2, hh / 2, pz + nz * o / 2, nx ? o : w, hh, nx ? w : o, 0xcfc4b2); }
    [-1, 1].forEach(s => { const sx = px + nz * s * (w / 2 + .03), sz = pz - nx * s * (w / 2 + .03); bxe(SMALL, sx + nx * .25, .62, sz + nz * .25, .04, .05, .62, 0x3a3140, Math.atan2(nx, nz), 0, -.55); bx(SMALL, sx + nx * .48, .4, sz + nz * .48, .05, .8, .05, 0x3a3140); });
  }

  /* ---------- building types ---------- */
  function generic(L, x0, x1, z0, z1, o) {
    o = o || {};
    const dn = L.dist === 'down', fl = o.fl || (dn ? 4 + (rr() * 5 | 0) : L.ring < 2 ? 3 + (rr() * 3 | 0) : 2 + (rr() * 3 | 0));
    const p = o.p || (dn ? pick(DOWNP) : PALS[(rr() * PALS.length) | 0]), h = fl * FL, sf = sfaces(L, x0, x1, z0, z1), main = sf[0];
    const office = !!o.office, win = office ? 'curtain' : o.win || (dn && rr() < .6 ? 'tall' : 'rect'), ped = win === 'tall' && rr() < .5 ? 1 : 0;
    const fw = d => d[0] ? z1 - z0 : x1 - x0;
    const shopOn = !office && main && fw(main) >= 4.5 && rr() < (L.park(main) ? .85 : (dn ? .6 : .36));
    const mural = !o.noMural && !office && sf[1] && fl <= 4 && rr() < .2 ? sf[1] : null;
    const nbm = main ? Math.max(1, Math.round(fw(main) / BAY)) : 1, doorB = (rr() * nbm) | 0, dc = pick(DOORC);
    shell(x0, x1, z0, z1, 0, fl, FL, (nx, nz, f, b) => {
      const d = [nx, nz], v = p.vars[(f * 3 + b) % p.vars.length];
      if (same(d, mural)) return { w: hex(p.wall), m: p.brick ? 'br' : 'pl', win: 'none' };
      if (office) { if (f === 0) return { w: '#d9d2c4', m: 'st', tr: '#6f7a80', win: same(d, main) && b === doorB ? 'cdoor' : 'shopwin', dc: '#4a5a60' }; return { w: hex(p.wall), tr: '#6f7a80', win: 'curtain' }; }
      const s = palSpec(p, v, win); if (ped) s.ped = 1;
      if (f === 0) { s.fb = 0; s.ped = 0; if (same(d, main)) { if (shopOn) s.win = 'none'; else if (b === doorB) { s.win = 'door'; s.dc = dc; s.sh = 0; } } }
      if (!sf.some(q => same(q, d))) { s.sh = 0; s.fb = 0; s.ped = 0; }
      return s;
    });
    reg(x0, x1, z0, z1, h, hex(p.wall));
    const tc = parseInt(p.trim.slice(1), 16);
    if (office) { flatRoof(x0, x1, z0, z1, h, fl, 0xb9b3a8, 0x6f6a64, false); if (o.antenna) { bx(SOLID, (x0 + x1) / 2, h + 4, (z0 + z1) / 2, .25, 8, .25, 0x8a8f98); ins('bulb', mat((x0 + x1) / 2, h + 8.1, (z0 + z1) / 2, .25, .25, .25)); } }
    else roofFor(x0, x1, z0, z1, h, fl, p.wall, tc, o.roof, p.roof);
    if (shopOn) shop(x0, x1, z0, z1, main[0], main[1]);
    if (mural) muralOn(x0, x1, z0, z1, h, mural);
    if (!office && !shopOn && main && fl >= 3 && rr() < (dn ? .5 : .3)) balconies(x0, x1, z0, z1, fl, main, tc, 0x3a3140);
    else if (!office && shopOn && main && fl >= 3 && rr() < .3) balconies(x0, x1, z0, z1, fl, main, tc, 0x3a3140);
    return h;
  }
  function genericLot(L) { // the old whole-quadrant behaviour (one or two buildings)
    const { x0, x1, z0, z1 } = L, s = .4 + rr() * .2, r = rr();
    if (r < .25) { const m = x0 + (x1 - x0) * s; generic(L, x0, m, z0, z1); generic(L, m, x1, z0, z1); }
    else if (r < .5) { const m = z0 + (z1 - z0) * s; generic(L, x0, x1, z0, m); generic(L, x0, x1, m, z1); }
    else generic(L, x0, x1, z0, z1);
  }
  function tower(L, x0, x1, z0, z1, fl, top, p) {
    const lo = fl - top, h0 = generic(L, x0, x1, z0, z1, { fl: lo, office: true, p, noMural: true });
    const i = 2.2, X0 = x0 + i, X1 = x1 - i, Z0 = z0 + i, Z1 = z1 - i;
    shell(X0, X1, Z0, Z1, h0, top, FL, () => ({ w: hex(p.wall), tr: '#6f7a80', win: 'curtain' }));
    boxes[boxes.length - 1].h = h0 + top * FL;
    flatRoof(X0, X1, Z0, Z1, h0 + top * FL, top, 0xb9b3a8, 0x6f6a64, false);
    const ht = h0 + top * FL; bx(SOLID, (X0 + X1) / 2, ht + 4.5, (Z0 + Z1) / 2, .3, 9, .3, 0x8a8f98); ins('bulb', mat((X0 + X1) / 2, ht + 9.1, (Z0 + Z1) / 2, .3, .3, .3));
  }
  function rowHouses(L, d, style) {
    const [nx, nz] = d, alongX = !nx, tud = style === 'tudor';
    const a0 = alongX ? L.x0 : L.z0, a1 = alongX ? L.x1 : L.z1, n = Math.max(2, Math.round((a1 - a0) / (tud ? 7 : 4.8))), sw = (a1 - a0) / n;
    const b0 = alongX ? L.z0 : L.x0, b1 = alongX ? L.z1 : L.x1;
    const rowRoof = tud ? 'gable' : pick(['cornice', 'cornice', 'mansard', 'gable']), baseFl = tud ? 2 + (rr() < .4 ? 1 : 0) : 3 + (rr() < .3 ? 1 : 0) - (L.dist === 'leafy' ? 1 : 0);
    const old = L.dist === 'old';
    for (let i = 0; i < n; i++) {
      const s0 = a0 + i * sw, s1 = s0 + sw, x0 = alongX ? s0 : b0, x1 = alongX ? s1 : b1, z0 = alongX ? b0 : s0, z1 = alongX ? b1 : s1;
      const fl = Math.max(2, baseFl + (rr() < .3 ? (rr() < .5 ? -1 : 1) : 0)), h = fl * FL, sf = sfaces(L, x0, x1, z0, z1);
      const C = tud ? ['#efe4cc', '#f6efe2', '#5b3b2a'] : pick(ROWC), dc = pick(DOORC), F = faceOf(x0, x1, z0, z1, nx, nz);
      const nb = Math.max(1, Math.round(sw / BAY)), doorB = i % 2 ? 0 : nb - 1;
      const shopOn = !tud && L.dist !== 'leafy' && rr() < (L.park(d) ? .45 : .2);
      const side = sf.find(q => !same(q, d)), muralF = side && rr() < .35 ? side : null;
      const fbx = rr() < .5, shut = !tud && rr() < .4 ? C[2] : 0, brickBase = tud && rr() < .6 ? pick(BRICKS) : null;
      shell(x0, x1, z0, z1, 0, fl, FL, (fx, fz, f, b) => {
        const q = [fx, fz], base = { w: C[0], tr: C[1], m: tud ? 'tm' : 'pl' };
        if (tud && f === 0 && brickBase) { base.w = brickBase; base.m = 'br'; base.tr = '#e6dcc6'; }
        const win = tud ? 'small' : 'tall';
        if (same(q, d)) {
          if (f === 0) { if (shopOn) return Object.assign(base, { win: 'none' }); return b === doorB ? Object.assign(base, { win: 'door', dc, r: tud ? 0 : 18, pl: tud ? 0 : 1 }) : Object.assign(base, { win, pl: tud ? 0 : 1, sh: shut }); }
          return Object.assign(base, { win, sh: shut, fb: fbx && f === 1 ? 1 : 0, ped: !tud && f === 1 && fl > 2 ? 1 : 0 });
        }
        if (same(q, muralF)) return Object.assign(base, { win: 'none' });
        if (sf.some(z => same(z, q))) return Object.assign(base, { win: tud ? 'small' : 'rect' });
        return Object.assign(base, { win: fx === -nx && fz === -nz ? (tud ? 'small' : 'rect') : 'none' });
      });
      reg(x0, x1, z0, z1, h, C[0]);
      const wc = new T.Color(C[0]).getHex(), rc = tud ? pick([0x5e4a44, 0xb89a5a, 0x6a4a3a]) : pick(ROOFC);
      if (rowRoof === 'gable') gable(x0, x1, z0, z1, h, rc, wc, tud ? { ax: !alongX, steep: .62, max: 5 } : { ax: alongX, dorm: 1, front: (nx || nz) < 0 ? -1 : 1 });
      else if (rowRoof === 'mansard') mansard(x0, x1, z0, z1, h, rc, wc);
      else { // flat roof + bracketed cornice on the street face
        flatRoof(x0, x1, z0, z1, h, fl, 0xf2ead8, 0x6f6a64, false);
        bxe(SOLID, F.cx + nx * .22, h - .25, F.cz + nz * .22, sw + .1, .5, .45, new T.Color(C[1]).getHex(), Math.atan2(nx, nz));
        for (let k = 0; k <= nb * 2; k++) { const t = -sw / 2 + .3 + k * (sw - .6) / (nb * 2); bxe(SOLID, F.cx + nx * .2 + nz * t, h - .65, F.cz + nz * .2 - nx * t, .14, .32, .38, 0xd9cdb6, Math.atan2(nx, nz)); }
        perch(F.cx + nx * .35, h + .02, F.cz + nz * .35);
      }
      if (shopOn) shop(x0, x1, z0, z1, nx, nz);
      else {
        const t = -sw / 2 + (doorB + .5) * (sw / nb), px = F.cx + nz * t, pz = F.cz - nx * t;
        if (!tud) stoop(px, pz, nx, nz, 1.3); else bx(SMALL, px + nx * .2, .07, pz + nz * .2, nx ? .4 : 1.4, .14, nx ? 1.4 : .4, 0xcfc4b2);
        const wb = doorB ? 0 : nb - 1, wt = -sw / 2 + (wb + .5) * (sw / nb), wx = F.cx + nz * wt + nx * .22, wz = F.cz - nx * wt + nz * .22;
        if (nb > 1 && Math.hypot(wx + 30, wz - 60) < 60 && rr() < .5) cat(wx, tud ? 1.38 : .82, wz, Math.atan2(nx, nz));
      }
      if (muralF) muralOn(x0, x1, z0, z1, h, muralF);
      if ((old || L.dist === 'mid') && !tud && fl >= 3 && rr() < .3) addCloth(F.cx + nx * .75, FL + 3.85, F.cz + nz * .75, Math.atan2(nx, nz), sw * .8, 4);
      if (!tud && fl >= 3 && !shopOn && rr() < .25) balconies(x0, x1, z0, z1, Math.min(fl, 3), d, 0xf2ead8, 0x3a3140);
    }
  }
  function warehouse(L, x0, x1, z0, z1) {
    const fl = 3 + (rr() * 2 | 0), h = fl * FL, bw = pick(BRICKS), sf = sfaces(L, x0, x1, z0, z1), main = sf[0], side = sf[1];
    const mural = side && rr() < .7 ? side : null, fw = main ? (main[0] ? z1 - z0 : x1 - x0) : 3, nbm = Math.max(1, Math.round(fw / BAY)), loadB = Math.max(0, (nbm / 2 | 0) - 1);
    shell(x0, x1, z0, z1, 0, fl, FL, (nx, nz, f, b) => {
      const q = [nx, nz], s = { w: bw, m: 'br', tr: '#d9c8b4', win: 'arch' };
      if (same(q, mural)) s.win = 'none';
      else if (f === 0 && same(q, main) && b === loadB) { s.win = 'garage'; s.dc = '#4f6464'; }
      else if (f === 0 && same(q, main) && b === loadB + 1) { s.win = 'door'; s.dc = '#3f5a4e'; }
      if (f === fl - 1) s.band = 1;
      return s;
    });
    reg(x0, x1, z0, z1, h, bw);
    flatRoof(x0, x1, z0, z1, h, fl, new T.Color(bw).getHex(), 0x6f6a64, true);
    const cxs = x0 + 1.6 + rr() * (x1 - x0 - 3.2), czs = z0 + 1.6 + rr() * (z1 - z0 - 3.2);
    bx(SOLID, cxs, h + 3, czs, 1.4, 6, 1.4, 0x8a4a3a); bx(SOLID, cxs, h + 6.05, czs, 1.6, .2, 1.6, 0x5a3228);
    if (mural) muralOn(x0, x1, z0, z1, h, mural);
    if (main) {
      const F = faceOf(x0, x1, z0, z1, main[0], main[1]), [nx, nz] = main, yaw = Math.atan2(nx, nz), w = Math.min(4.6, F.w - 2), t0 = (rr() < .5 ? -1 : 1) * (F.w / 2 - w / 2 - .8);
      for (let f = 1; f < fl; f++) {
        const y = f * FL - .1, px = F.cx + nz * t0 + nx * .6, pz = F.cz - nx * t0 + nz * .6;
        bxe(SOLID, px, y, pz, w, .08, 1.1, 0x3a3140, yaw);
        bxe(SOLID, px + nx * .53, y + .55, pz + nz * .53, w, .05, .05, 0x3a3140, yaw);
        [-1, 1].forEach(s => bxe(SOLID, px + nx * .53 + nz * s * w / 2, y + .28, pz + nz * .53 - nx * s * w / 2, .05, .6, .05, 0x3a3140, yaw));
        if (f > 1) { const run = w * .8, ang = Math.atan2(FL - .1, run); bxe(SOLID, px, y - FL / 2, pz, Math.hypot(run, FL), .07, .6, 0x3a3140, yaw, (f % 2 ? 1 : -1) * ang); }
        else bxe(SOLID, px + nz * (w / 2 - .4), y - 1.4, pz - nx * (w / 2 - .4), .4, 2.6, .05, 0x3a3140, yaw);
      }
      if (rr() < .4) addCloth(F.cx + nx * .9 - nz * t0, FL * 2 + 3.6, F.cz + nz * .9 + nx * t0, yaw, 3.2, 3);
    }
  }
  // cottages with front yards and picket fences
  function fence(xa, za, xb, zb, kind, gates) {
    const len = Math.hypot(xb - xa, zb - za), dx = (xb - xa) / len, dz = (zb - za) / len, hgt = kind === 'chain' ? 3 : .95, G = (gates || []).slice().sort((a, b) => a - b);
    let t = 0; const segs = []; G.forEach(g => { if (g - .6 > t) segs.push([t, g - .6]); t = g + .6; }); if (len > t) segs.push([t, len]);
    segs.forEach(([a, b]) => {
      const l = b - a; if (l < .2) return; const cx = xa + dx * (a + b) / 2, cz = za + dz * (a + b) / 2, nx = dz, nz = -dx;
      face(FENCE, cx, cz, nx, nz, l, 0, hgt, kind === 'chain' ? [0, .02, l / 1.2, .48] : [0, .52, l / .6, .985]);
      const w = Math.abs(dx) * l + .16, d = Math.abs(dz) * l + .16; boxes.push({ minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2, h: hgt });
      [a, b].forEach(e => bx(SMALL, xa + dx * e, hgt / 2 + .03, za + dz * e, .1, hgt + .06, .1, kind === 'chain' ? 0x7f8486 : 0xf6f1e6));
    });
  }
  function yardHouses(L, d, n) {
    const [nx, nz] = d, alongX = !nx, a0 = alongX ? L.x0 : L.z0, a1 = alongX ? L.x1 : L.z1, sw = (a1 - a0) / n, sg = nx || nz;
    const se = nx ? (nx > 0 ? L.x1 : L.x0) : (nz > 0 ? L.z1 : L.z0), far = nx ? (nx > 0 ? L.x0 : L.x1) : (nz > 0 ? L.z0 : L.z1), back = 4.6;
    bx(SMALL, (L.x0 + L.x1) / 2, .09, (L.z0 + L.z1) / 2, L.x1 - L.x0, .03, L.z1 - L.z0, 0x8fb060);
    const gates = [], P = (a, b) => alongX ? [a, b] : [b, a];
    for (let i = 0; i < n; i++) {
      const s0 = a0 + i * sw, s1 = s0 + sw, wdt = Math.min(sw - 1.8, 10.5), m = (s0 + s1) / 2, fb = se - sg * back, dep = Math.min(Math.abs(far - fb) - 1.2, 9);
      const bb = fb - sg * dep, x0 = alongX ? m - wdt / 2 : Math.min(fb, bb), x1 = alongX ? m + wdt / 2 : Math.max(fb, bb), z0 = alongX ? Math.min(fb, bb) : m - wdt / 2, z1 = alongX ? Math.max(fb, bb) : m + wdt / 2;
      const tud = rr() < .4, C = tud ? '#efe4cc' : pick(COTC), dc = pick(DOORC), fl = 2, h = fl * FL - (tud ? .2 : 0), nb = Math.max(1, Math.round(wdt / BAY)), doorB = (nb / 2) | 0, shut = pick(['#3f7e8a', '#5f8f8b', '#c46a4a', '#2f5d5a', '#8a5a44']);
      shell(x0, x1, z0, z1, 0, fl, h / fl, (fx, fz, f, b) => {
        const front = fx === nx && fz === nz, s = { w: C, m: tud ? (f ? 'tm' : 'br') : 'cl', tr: '#fbf6ea', win: 'small' };
        if (tud && !f) s.w = '#b5553f';
        if (front) { if (f === 0 && b === doorB) { s.win = 'door'; s.dc = dc; } else { s.sh = tud ? 0 : shut; s.fb = f === 0 && rr() < .5 ? 1 : 0; } }
        return s;
      });
      reg(x0, x1, z0, z1, h, C);
      const rc = tud ? pick([0x5e4a44, 0xb89a5a]) : pick([0xa8573f, 0x5f6b70, 0x7a4a36, 0x4f5d5a]), wc = new T.Color(C).getHex();
      if (tud) gable(x0, x1, z0, z1, h, rc, wc, { ax: alongX ? false : true, steep: .6, max: 4.6 }); // gable end to the street
      else if (rr() < .65) gable(x0, x1, z0, z1, h, rc, wc, { ax: alongX, steep: .5, max: 3.6, dorm: 1, front: sg < 0 ? -1 : 1 });
      else hip(x0, x1, z0, z1, h, rc, .7);
      // porch + path + gate
      const F = faceOf(x0, x1, z0, z1, nx, nz), t = -wdt / 2 + (doorB + .5) * (wdt / nb), px = F.cx + nz * t, pz = F.cz - nx * t, yaw = Math.atan2(nx, nz);
      bxe(SMALL, px + nx * .9, .14, pz + nz * .9, 2.6, .12, 1.8, 0xb89a7a, yaw);
      bxe(SOLID, px + nx * 1.1, 3.4, pz + nz * 1.1, 2.8, .14, 2.0, new T.Color(pick(['#fbf6ea', '#e6dcc6'])).getHex(), yaw);
      [-1, 1].forEach(s => bx(SOLID, px + nx * 1.9 + nz * s * 1.2, 1.7, pz + nz * 1.9 - nx * s * 1.2, .14, 3.3, .14, 0xfbf6ea));
      const g = alongX ? px : pz; gates.push(g - (alongX ? L.x0 : L.z0));
      const [pa, pb] = P(g, (fb + se) / 2); bx(SMALL, pa, .1, pb, alongX ? 1.1 : back, .04, alongX ? back : 1.1, 0xd9cdb6);
      // yard: hedge, flowers, tree, mailbox
      for (let k = 0; k < 4; k++) { const o = (k < 2 ? -1 : 1) * (1.4 + (k % 2) * .9); const [hx, hz] = P(g + o, se - sg * .7); ins('hblob', mat(hx, .5, hz, .55, .45, .55, rr() * 3), pick([0x5e8444, 0x6a8f4a, 0x739a50])); }
      for (let k = 0; k < 7; k++) { const [fx2, fz2] = P(m - wdt / 2 + .5 + k * .5, fb + sg * .5); blob(SMALL, ICO0, fx2, .22, fz2, .14, k % 3 === 2 ? 0x6f9a4c : FLW[(rr() * FLW.length) | 0]); }
      if (rr() < .8) { const [tx, tz] = P(s0 + (rr() < .5 ? .9 : sw - .9), se - sg * 2.6); tree(tx, tz, .8 + rr() * .25, rr() < .6); }
      const [mx, mz] = P(g + 1.2, se - sg * .35); bx(SMALL, mx, .55, mz, .08, 1.1, .08, 0x5b3b2a); bx(SMALL, mx, 1.15, mz, .28, .22, .42, pick([0x3f7e8a, 0xc8463a, 0x3a3140]), alongX ? PI / 2 : 0);
      if (rr() < .3) { // laundry in the side yard
        const [lx, lz] = P(s0 + .5, (fb + bb) / 2); [-1.4, 1.4].forEach(o => { const [qx, qz] = alongX ? [lx, lz + o] : [lx + o, lz]; bx(SOLID, qx, 1.05, qz, .08, 2.1, .08, 0x8a8a8a); });
        addCloth(lx, 1.95, lz, alongX ? PI / 2 : 0, 2.8, 3);
      }
      if (Math.hypot(px + 30, pz - 60) < 70 && rr() < .45) { const wt = (doorB ? -1 : 1) * Math.min(2.2, wdt / 2 - .8); cat(F.cx + nz * (t + wt) + nx * .22, 1.38, F.cz - nx * (t + wt) + nz * .22, yaw); }
    }
    // fences: along the front with gates, and along any side street
    const [fa0, fa1] = P(a0, se - sg * .1), [fb0, fb1] = P(a1, se - sg * .1); fence(fa0, fa1, fb0, fb1, 'picket', gates);
    L.st.forEach(q => { if (same(q, d)) return; if (q[0] === nx && q[1] === nz) return; const e = q[0] ? (q[0] > 0 ? L.x1 - .1 : L.x0 + .1) : (q[1] > 0 ? L.z1 - .1 : L.z0 + .1);
      if (q[0]) fence(e, Math.min(L.z0, L.z1) + .3, e, Math.max(L.z0, L.z1) - .3, 'picket'); else fence(Math.min(L.x0, L.x1) + .3, e, Math.max(L.x0, L.x1) - .3, e, 'picket'); });
  }

  /* ---------- landmarks ---------- */
  function diner(L) {
    const sx = L.st.find(q => q[0])[0], sz = L.st.find(q => q[1])[1], cxC = sx > 0 ? L.x1 : L.x0, czC = sz > 0 ? L.z1 : L.z0;
    const bx0 = Math.min(cxC - sx * 12, cxC - sx * 3.6), bx1 = Math.max(cxC - sx * 12, cxC - sx * 3.6), bz0 = Math.min(czC, czC - sz * 7.2), bz1 = Math.max(czC, czC - sz * 7.2), h = FL;
    shell(bx0, bx1, bz0, bz1, 0, 1, h, (nx, nz, f, b, nb) => { const s = { w: '#efe6d6', tr: '#c9ccce', st: '#c8302a', win: nz === sz ? 'shopwin' : 'none' }; if (nz === sz && b === (sx > 0 ? nb - 1 : 0)) { s.win = 'door'; s.dc = '#c8302a'; } return s; });
    const ccx = cxC - sx * 3.6, ccz = czC - sz * 3.6;
    geo(SOLID, CYL16, ccx, .55, ccz, 3.6, 1.1, 3.6, 0xefe6d6); geo(SOLID, CYL16, ccx, 1.15, ccz, 3.62, .2, 3.62, 0xc9ccce);
    geo(GLASS, CYL16, ccx, 2.25, ccz, 3.58, 2.0, 3.58, 0xffffff); geo(SOLID, CYL16, ccx, 3.6, ccz, 3.62, 1.2, 3.62, 0xc8302a); geo(SOLID, CYL16, ccx, 4.25, ccz, 3.8, .15, 3.8, 0xc9ccce);
    for (let k = 0; k < 8; k++) { const a = k / 8 * PI * 2; geo(SOLID, CYL8, ccx + Math.cos(a) * 3.55, 2.25, ccz + Math.sin(a) * 3.55, .06, 2.0, .06, 0xc9ccce); }
    geo(SOLID, CYL16, ccx, 1.6, ccz, 1.8, .9, 1.8, 0xc8302a); geo(SOLID, CYL16, ccx, 2.1, ccz, 2.0, .08, 2.0, 0xefe6d6); // counter inside
    flat(ROOF, bx0 - .25, bx1 + .25, bz0 - .25, bz1 + .25, h + .05, 1, 1, false, col(0xc9ccce));
    boxes.push({ minX: Math.min(bx0, cxC), maxX: Math.max(bx1, cxC), minZ: bz0, maxZ: bz1, h }); buildings.push({ minX: Math.min(bx0, cxC), maxX: Math.max(bx1, cxC), minZ: bz0, maxZ: bz1, color: '#c8302a' });
    // rooftop sign facing both streets
    const yS = h + .9; [[0, sz], [sx, 0]].forEach(([nx, nz]) => {
      const F = nx ? { cx: cxC - sx * 1.2, cz: ccz } : { cx: (bx0 + bx1) / 2, cz: czC - sz * 1.2 };
      signOn(F, nx, nz, 14, 4.2, yS - .5, yS + .5, .02); [-1.6, 1.6].forEach(t => bx(SOLID, F.cx + nz * t - nx * .1, h + .3, F.cz - nx * t - nz * .1, .1, .7, .1, 0x3a3140));
    });
    // patio tables with umbrellas
    for (let k = 0; k < 2; k++) {
      const tx = cxC - sx * (6 + k * 3.4), tz = czC - sz * 8.6;
      geo(SMALL, CYL8, tx, .38, tz, .45, .05, .45, 0xf6efe2); geo(SMALL, CYL8, tx, .19, tz, .05, .38, .05, 0x3a3140);
      geo(SOLID, CYL8, tx, 1.2, tz, .03, 2.4, .03, 0xc9ccce); geo(SOLID, CONE8, tx, 2.45, tz, 1.3, .5, 1.3, k ? 0xc8302a : 0xf6efe2);
      [-1, 1].forEach(s => bx(SMALL, tx + s * .65, .25, tz, .35, .5, .35, 0xc8302a)); circles.push({ x: tx, z: tz, r: .55 });
    }
    // fill the rest of the quadrant behind
    const r0 = Math.min(czC - sz * 9.6, czC - sz * 14.5), r1 = Math.max(czC - sz * 9.6, czC - sz * 14.5);
    generic(L, L.x0, L.x1, r0, r1, { fl: 3 });
  }
  function townHall(L) { // spans two quadrants; front faces +z (the park)
    const x0 = L.x0 + 1.5, x1 = L.x1 - 1.5, z0 = L.z0 + 1, z1 = L.z1 - 3.4, fh = 5.2, fl = 2, h = fl * fh, mx = (x0 + x1) / 2, stone = '#d9cbb0';
    shell(x0, x1, z0, z1, 0, fl, fh, (nx, nz, f, b, nb) => {
      const s = { w: stone, m: 'st', tr: '#f6efe2', win: 'tall', ped: f ? 1 : 0 };
      if (nz === 1 && f === 0 && Math.abs(b - (nb - 1) / 2) < .6) { s.win = 'cdoor'; s.dc = '#2f5d5a'; }
      if (f === fl - 1) s.band = 1; return s;
    });
    reg(x0, x1, z0, z1, h, stone); hip(x0, x1, z0, z1, h, 0x5f6b70, .5);
    // portico
    const pz = z1 + 2.5; for (let k = 0; k < 4; k++) { const x = mx - 3 + k * 2; geo(SOLID, CYL16, x, 3.6, z1 + 1.8, .35, 7.2, .35, 0xf2ead8); circles.push({ x, z: z1 + 1.8, r: .4 }); }
    bx(SOLID, mx, 7.6, z1 + 1.2, 8.2, .9, 2.6, 0xe9dfca);
    poly(ROOF, [[mx - 4.2, 8.05, pz + .05], [mx + 4.2, 8.05, pz + .05], [mx, 10, pz + .05]], Z3, [0, 0, 1], col(0xe9dfca));
    poly(ROOF, [[mx - 4.4, 8.0, pz + .2], [mx, 10.1, pz + .2], [mx, 10.1, z1 - .1], [mx - 4.4, 8.0, z1 - .1]], Z4, [-1, 1, 0], col(0x5f6b70));
    poly(ROOF, [[mx + 4.4, 8.0, pz + .2], [mx, 10.1, pz + .2], [mx, 10.1, z1 - .1], [mx + 4.4, 8.0, z1 - .1]], Z4, [1, 1, 0], col(0x5f6b70));
    signOn({ cx: mx, cz: pz - .02 }, 0, 1, 11, 4.6, 7.25, 7.95, .04);
    for (let k = 0; k < 3; k++) bx(SMALL, mx, .08 + k * .12, z1 + 2.6 - k * .35, 7.5 - k * .4, .16, .8, 0xcfc4b2);
    // clock tower in the middle of the hall
    const tz = (z0 + z1) / 2, tw = 4.4, t0 = h, t1 = h + 7, cy0 = t1, cy1 = t1 + 3.6;
    shell(mx - tw / 2, mx + tw / 2, tz - tw / 2, tz + tw / 2, t0, 2, 3.5, (nx, nz, f) => ({ w: stone, m: 'st', tr: '#f6efe2', win: f ? 'round' : 'lancet' }));
    shell(mx - tw / 2, mx + tw / 2, tz - tw / 2, tz + tw / 2, cy0, 1, 3.6, () => ({ w: stone, m: 'st', tr: '#f6efe2', win: 'none' }));
    DIRS.forEach(([nx, nz]) => { const F = faceOf(mx - tw / 2, mx + tw / 2, tz - tw / 2, tz + tw / 2, nx, nz); face(SIGN, F.cx + nx * .03, F.cz + nz * .03, nx, nz, 3.0, cy0 + .3, cy0 + 3.3, suv(24, 0, 256, 4)); CLOCKS.push({ x: F.cx + nx * .08, y: cy0 + 1.8, z: F.cz + nz * .08, yaw: Math.atan2(nx, nz) }); });
    bx(SOLID, mx, cy1 + .15, tz, tw + .5, .3, tw + .5, 0xe9dfca);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => bx(SOLID, mx + a * (tw / 2 - .3), cy1 + 1.6, tz + b * (tw / 2 - .3), .6, 2.6, .6, 0xe9dfca));
    geo(SOLID, CYL8, mx, cy1 + 1.4, tz, .7, 1.2, .7, 0xc9a04a); // bell
    bx(SOLID, mx, cy1 + 3.0, tz, tw + .4, .3, tw + .4, 0xe9dfca);
    geo(ROOF, CONE4, mx, cy1 + 6.4, tz, 3.4, 6.5, 3.4, 0x6f9a8a, PI / 4); addGeo(SOLID, H.SPH, mat(mx, cy1 + 9.8, tz, .25, .25, .25), col(0xd9b85a));
    claim(mx, L.z1 + 1.6, 3.5); perch(mx + tw / 2, cy1 + .32, tz); perch(mx - tw / 2, cy1 + .32, tz + 1);
  }
  function library(L) { // front faces -z
    const x0 = L.x0 + 1, x1 = L.x1 - 1, z0 = L.z0 + 3.6, z1 = L.z1 - 1, fh = 5, fl = 2, h = fl * fh, mx = (x0 + x1) / 2, stone = '#e6dcc6';
    shell(x0, x1, z0, z1, 0, fl, fh, (nx, nz, f, b, nb) => { const s = { w: stone, m: 'st', tr: '#f6efe2', win: 'tall', ped: 1 }; if (nz === -1 && f === 0 && Math.abs(b - (nb - 1) / 2) < .6) { s.win = 'cdoor'; s.dc = '#6f3b32'; s.ped = 0; } return s; });
    reg(x0, x1, z0, z1, h, stone); flatRoof(x0, x1, z0, z1, h, fl, 0xe9dfca, 0x8a8f8a, false);
    geo(ROOF, new T.SphereGeometry(1, 16, 8, 0, PI * 2, 0, PI / 2), mx, h + .4, (z0 + z1) / 2, 3, 2.6, 3, 0x6f9a8a); geo(SOLID, CYL16, mx, h + .2, (z0 + z1) / 2, 3.1, .5, 3.1, 0xe9dfca);
    const cz = z0 - 1.9; for (let k = 0; k < 6; k++) { const x = x0 + 1.2 + k * (x1 - x0 - 2.4) / 5; geo(SOLID, CYL16, x, 4.0, cz, .36, 8, .36, 0xf6efe2); geo(SOLID, BOXG, x, .12, cz, .9, .24, .9, 0xe9dfca); geo(SOLID, BOXG, x, 8.05, cz, .85, .2, .85, 0xe9dfca); circles.push({ x, z: cz, r: .42 }); }
    bx(SOLID, mx, 8.7, z0 - 1.5, x1 - x0, 1.1, 3.3, 0xe9dfca);
    signOn({ cx: mx, cz: z0 - 3.15 }, 0, -1, 10, 4.2, 8.35, 9.05, .02);
    poly(ROOF, [[x0, 9.25, z0 - 3.17], [x1, 9.25, z0 - 3.17], [mx, 11.6, z0 - 3.17]], Z3, [0, 0, -1], col(0xe9dfca));
    poly(ROOF, [[x0 - .2, 9.2, z0 - 3.3], [mx, 11.7, z0 - 3.3], [mx, 11.7, z0], [x0 - .2, 9.2, z0]], Z4, [-1, 1, 0], col(0x8a8f8a));
    poly(ROOF, [[x1 + .2, 9.2, z0 - 3.3], [mx, 11.7, z0 - 3.3], [mx, 11.7, z0], [x1 + .2, 9.2, z0]], Z4, [1, 1, 0], col(0x8a8f8a));
    for (let k = 0; k < 3; k++) bx(SMALL, mx, .07 + k * .1, z0 - 3.1 + k * .3 - .6, x1 - x0 - k * .3, .14, .9, 0xd9cdb6);
    claim(mx, L.z0 - 1.6, 4); perch(mx, 11.72, z0 - 1.6);
    // book return + bench
    bx(SMALL, x1 - .6, .55, L.z0 + .6, .7, 1.1, .6, 0x3f7e8a); boxes.push({ minX: x1 - .95, maxX: x1 - .25, minZ: L.z0 + .3, maxZ: L.z0 + .9, h: 1.1 });
  }
  function fireStation(L, d) {
    const x0 = L.x0, x1 = L.x1, z0 = L.z0 + .5, z1 = L.z1 - .5, fh = 4.6, fl = 2, h = fl * fh, red = '#a8473a', [nx0, nz0] = d;
    shell(x0, x1, z0, z1, 0, fl, fh, (nx, nz, f, b, nb) => {
      const s = { w: red, m: 'br', tr: '#f1e4cf', win: 'rect' }; if (f === fl - 1) s.band = 1;
      if (nx === nx0 && nz === nz0 && f === 0) { if (b === nb - 1) { s.win = 'door'; s.dc = '#d0342c'; } else { s.win = 'garage'; s.dc = '#c8302a'; } }
      return s;
    });
    reg(x0, x1, z0, z1, h, '#c8302a'); flatRoof(x0, x1, z0, z1, h, fl, 0xf1e4cf, 0x6f6a64, false);
    const F = faceOf(x0, x1, z0, z1, nx0, nz0); signOn(F, nx0, nz0, 12, 5.2, fh + .1, fh + .85, .06);
    // hose-drying tower at the back corner
    const tx0 = nx0 > 0 ? x0 : x1 - 3.2, tz0 = z1 - 3.2;
    shell(tx0, tx0 + 3.2, tz0, tz0 + 3.2, h, 2, 3.4, () => ({ w: red, m: 'br', tr: '#f1e4cf', win: 'small' }));
    flatRoof(tx0, tx0 + 3.2, tz0, tz0 + 3.2, h + 6.8, 2, 0xf1e4cf, 0x5f6b70, false); hip(tx0, tx0 + 3.2, tz0, tz0 + 3.2, h + 7.2, 0x5f6b70, .9);
    // apron + bell
    const ax = F.cx + nx0 * 1.4; bx(SMALL, ax, .09, F.cz, 2.6, .03, F.w - 1, 0xcfc8bc);
    geo(SOLID, CYL8, F.cx + nx0 * .4, fh * 2 - .9, F.cz + 2.2, .35, .5, .35, 0xd9b85a);
    claim(F.cx + nx0 * 1.6, F.cz, 5); NOPARK.push([F.cx + nx0 * 4, F.cz, 9]); hydrant(F.cx + nx0 * 2.2, F.cz - F.w / 2 + .6);
  }
  function school(L) { // spans two quadrants, front faces +z
    const x0 = L.x0 + 1.5, x1 = L.x1 - 1.5, z0 = L.z0 + 2, z1 = L.z1 - 2.5, fh = 4.4, fl = 2, h = fl * fh, mx = (x0 + x1) / 2, brick = '#b5553f';
    shell(x0, x1, z0, z1, 0, fl, fh, (nx, nz, f, b, nb) => { const s = { w: brick, m: 'br', tr: '#f6efe2', win: 'grid' }; if (f === 1) s.band = 1; if (nz === 1 && f === 0 && Math.abs(b - (nb - 1) / 2) < .6) { s.win = 'cdoor'; s.dc = '#2f5d5a'; } return s; });
    reg(x0, x1, z0, z1, h, brick); hip(x0, x1, z0, z1, h, 0x5f6b70, .45);
    signOn({ cx: mx, cz: z1 }, 0, 1, 13, 3.6, fh - .55, fh + .1, .06);
    const cy = h + (z1 - z0) / 2 * .45; bx(SOLID, mx, cy + .9, (z0 + z1) / 2, 2.2, 1.8, 2.2, 0xf6efe2);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => bx(SOLID, mx + a * .9, cy + 2.4, (z0 + z1) / 2 + b * .9, .3, 1.4, .3, 0xf6efe2));
    geo(SOLID, CYL8, mx, cy + 2.3, (z0 + z1) / 2, .45, .7, .45, 0xc9a04a); geo(ROOF, CONE4, mx, cy + 3.8, (z0 + z1) / 2, 1.8, 1.8, 1.8, 0x6f9a8a, PI / 4);
    perch(mx, cy + 4.72, (z0 + z1) / 2);
    // flagpole with a flapping flag, steps
    const fx = mx + 6, fz = z1 + 1.6; geo(SOLID, CYL8, fx, 4, fz, .07, 8, .07, 0xc9ccce); addGeo(SOLID, H.SPH, mat(fx, 8.05, fz, .12, .12, .12), col(0xd9b85a)); circles.push({ x: fx, z: fz, r: .15 });
    FLAG = { x: fx, y: 7.8, z: fz }; claim(mx, L.z1 + 1.6, 3.5);
    for (let k = 0; k < 2; k++) bx(SMALL, mx, .07 + k * .12, z1 + .4 - k * .2 + .2, 4.4 - k * .4, .14, .8, 0xcfc4b2);
    // bike rack
    for (let k = 0; k < 5; k++) geo(SOLID, new T.TorusGeometry(.4, .03, 6, 12, PI), mx - 7 + k * .7, .05, z1 + 1.4, 1, 1, 1, 0x7f8486, PI / 2);
  }
  function court(L) {
    const { x0, x1, z0, z1 } = L, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, W = x1 - x0 - 1, D = z1 - z0 - 1, ax = W < D;
    bx(SMALL, cx, .1, cz, W, .04, D, 0xc46a4a); bx(SMALL, cx, .105, cz, W - 2, .04, D - 2, 0x3f7e8a);
    const ln = (x, z, w, d) => bx(SMALL, x, .125, z, w, .02, d, 0xf6efe2);
    ln(cx, cz - (D - 2) / 2, W - 2, .08); ln(cx, cz + (D - 2) / 2, W - 2, .08); ln(cx - (W - 2) / 2, cz, .08, D - 2); ln(cx + (W - 2) / 2, cz, .08, D - 2);
    if (ax) ln(cx, cz, W - 2, .08); else ln(cx, cz, .08, D - 2);
    geo(SMALL, new T.RingGeometry(1.5, 1.6, 24).rotateX(-PI / 2), cx, .13, cz, 1, 1, 1, 0xf6efe2);
    [-1, 1].forEach(s => {
      const hx = ax ? cx : cx + s * ((W - 2) / 2 - .3), hz = ax ? cz + s * ((D - 2) / 2 - .3) : cz, yaw = ax ? (s > 0 ? PI : 0) : (s > 0 ? -PI / 2 : PI / 2), fx = Math.sin(yaw), fz = Math.cos(yaw);
      geo(SOLID, CYL8, hx, 1.6, hz, .09, 3.2, .09, 0x3a3140); bxe(SOLID, hx + fx * .6, 3.2, hz + fz * .6, 1.8, 1.1, .06, 0xf6efe2, yaw); bxe(SOLID, hx + fx * .5, 3.2, hz + fz * .5, .14, 1.4, .9, 0x3a3140, yaw);
      geo(SOLID, new T.TorusGeometry(.23, .025, 6, 16).rotateX(PI / 2), hx + fx * .9, 2.95, hz + fz * .9, 1, 1, 1, 0xe0702a); circles.push({ x: hx, z: hz, r: .15 });
      const rx0 = ax ? cx - 2.5 : cx + s * ((W - 2) / 2 - 3.2), rz0 = ax ? cz + s * ((D - 2) / 2 - 3.2) : cz - 2.5; ln(ax ? cx : rx0, ax ? rz0 : cz, ax ? 3.6 : .08, ax ? .08 : 3.6);
    });
    addGeo(SMALL, H.SPH, mat(cx + 1.4, .27, cz - .8, .14, .14, .14), col(0xe0702a));
    // chain-link fence with two gates
    const e = .3; fence(x0 + e, z0 + e, x1 - e, z0 + e, 'chain', [(x1 - x0) / 2]); fence(x0 + e, z1 - e, x1 - e, z1 - e, 'chain', [(x1 - x0) / 2]);
    fence(x0 + e, z0 + e, x0 + e, z1 - e, 'chain'); fence(x1 - e, z0 + e, x1 - e, z1 - e, 'chain');
    perch(x0 + e, 3.05, cz); perch(x1 - e, 3.05, cz + 2);
  }
  function greenhouse(L) { // flower shop + glasshouse at the street corner of the lot
    const sx = L.st.find(q => q[0])[0], sz = L.st.find(q => q[1])[1], cxC = sx > 0 ? L.x1 : L.x0, czC = sz > 0 ? L.z1 : L.z0;
    const x0 = Math.min(cxC - sx * 1.2, cxC - sx * 10.2), x1 = Math.max(cxC - sx * 1.2, cxC - sx * 10.2), z0 = Math.min(czC - sz * 1.6, czC - sz * 7.6), z1 = Math.max(czC - sz * 1.6, czC - sz * 7.6);
    const h = 2.6, rh = 1.8, mz = (z0 + z1) / 2, kn = .6;
    bx(SOLID, (x0 + x1) / 2, kn / 2, mz, x1 - x0, kn, z1 - z0, 0xb5553f);
    [[x0, x1, z0, z0, 0, -1], [x0, x1, z1, z1, 0, 1]].forEach(([a, b, z, , nx, nz]) => face(GLASS, (a + b) / 2, z, nx, nz, b - a, kn, h, [0, 0, 1, 1]));
    [x0, x1].forEach((x, k) => { face(GLASS, x, mz, k ? 1 : -1, 0, z1 - z0, kn, h, [0, 0, 1, 1]); poly(GLASS, [[x, h, z0], [x, h, z1], [x, h + rh, mz]], Z3, [k ? 1 : -1, 0, 0], WHITE); });
    poly(GLASS, [[x0, h, z0], [x1, h, z0], [x1, h + rh, mz], [x0, h + rh, mz]], Z4, [0, 1, -1], WHITE); poly(GLASS, [[x0, h, z1], [x1, h, z1], [x1, h + rh, mz], [x0, h + rh, mz]], Z4, [0, 1, 1], WHITE);
    for (let x = x0; x <= x1 + .01; x += (x1 - x0) / 6) { [z0, z1].forEach(z => bx(SOLID, x, h / 2, z, .08, h, .08, 0xfbf6ea)); const L2 = Math.hypot(rh, (z1 - z0) / 2); [-1, 1].forEach(s => bxe(SOLID, x, h + rh / 2, mz + s * (z1 - z0) / 4, .07, .07, L2, 0xfbf6ea, 0, 0, s * Math.atan2(rh, (z1 - z0) / 2))); }
    bx(SOLID, (x0 + x1) / 2, h + rh, mz, x1 - x0 + .1, .1, .12, 0xfbf6ea); [x0, x1].forEach(x => [z0, mz, z1].forEach(z => bx(SOLID, x, (z === mz ? h + rh : h) / 2, z, .08, z === mz ? h + rh : h, .08, 0xfbf6ea)));
    for (let k = 0; k < 14; k++) blob(SMALL, H.ICO, x0 + .8 + rr() * (x1 - x0 - 1.6), .9 + rr() * .5, z0 + .8 + rr() * (z1 - z0 - 1.6), .35 + rr() * .3, pick([0x6f9a4c, 0x88ad58, 0x5e8444, 0xe8586b, 0xf3c27a]));
    boxes.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, h: h + rh }); buildings.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, color: '#cfe8e6' });
    // shop sign + flower buckets on the street side
    const F = faceOf(x0, x1, z0, z1, 0, sz); signOn({ cx: F.cx, cz: F.cz }, 0, sz, 18, 4.6, h + .1, h + .7, .1);
    for (let k = 0; k < 6; k++) { const bxp = x0 + .8 + k * (x1 - x0 - 1.6) / 5, bzp = F.cz + sz * .7; geo(SMALL, CYL8, bxp, .25, bzp, .22, .5, .22, pick([0x7f8486, 0x3f7e8a, 0xc9a04a])); for (let j = 0; j < 4; j++) blob(SMALL, ICO0, bxp + (rr() - .5) * .3, .6 + rr() * .15, bzp + (rr() - .5) * .3, .11, FLW[(rr() * FLW.length) | 0]); }
    boxes.push({ minX: x0 + .4, maxX: x1 - .4, minZ: Math.min(F.cz + sz * .4, F.cz + sz * 1.0), maxZ: Math.max(F.cz + sz * .4, F.cz + sz * 1.0), h: .6 });
    // small cottage behind
    const rest = { x0: L.x0, x1: L.x1, z0: sz > 0 ? L.z0 : L.z1 - 5.8, z1: sz > 0 ? L.z0 + 5.8 : L.z1, cx: L.cx, cz: L.cz, st: L.st.filter(q => q[0]), dist: L.dist, ring: L.ring, park: L.park };
    bx(SMALL, (rest.x0 + rest.x1) / 2, .09, (rest.z0 + rest.z1) / 2, rest.x1 - rest.x0, .03, rest.z1 - rest.z0, 0x8fb060);
    const hx0 = rest.x0 + 2, hx1 = rest.x1 - 2, hz0 = rest.z0 + .8, hz1 = rest.z1 - .8; shell(hx0, hx1, hz0, hz1, 0, 1, 3.6, (nx, nz, f, b) => ({ w: '#f2d4c4', m: 'cl', tr: '#fbf6ea', win: nx === sx && b === 0 ? 'door' : 'small', dc: '#3f7e8a', sh: '#5f8f8b' }));
    reg(hx0, hx1, hz0, hz1, 3.6, '#f2d4c4'); gable(hx0, hx1, hz0, hz1, 3.6, 0xa8573f, 0xf2d4c4, { dorm: 1 });
  }
  function garden(L) { // community garden: raised beds, sunflowers, shed, scarecrow, picket fence
    const { x0, x1, z0, z1 } = L, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    bx(SMALL, cx, .09, cz, x1 - x0, .03, z1 - z0, 0x9a8a6a); bx(SMALL, cx, .1, cz, x1 - x0 - 1, .03, z1 - z0 - 1, 0x8fb060);
    bx(SMALL, cx, .115, cz, 1.4, .02, z1 - z0 - 1, 0xd9cdb6); bx(SMALL, cx, .115, cz, x1 - x0 - 1, .02, 1.4, 0xd9cdb6);
    const crops = [[0x6f9a4c, 0xd9534f], [0x88ad58, 0xe0702a], [0x5e8444, 0xf3c27a], [0x6a8f4a, 0x7a5aa0]];
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b], q) => {
      for (let k = 0; k < 2; k++) {
        const bxp = cx + a * (2 + k * 2.4), bzp = cz + b * 3.6, [g1, g2] = crops[(q + k) % 4];
        bx(SMALL, bxp, .25, bzp, 1.5, .4, 4.2, 0x8a5a3a); bx(SMALL, bxp, .44, bzp, 1.3, .04, 4.0, 0x5a4334);
        for (let j = 0; j < 7; j++) { blob(SMALL, ICO0, bxp + (j % 2 ? .3 : -.3), .58, bzp - 1.7 + j * .57, .24, g1); if (j % 2) blob(SMALL, ICO0, bxp + (j % 2 ? .3 : -.3), .72, bzp - 1.7 + j * .57, .09, g2); }
        boxes.push({ minX: bxp - .75, maxX: bxp + .75, minZ: bzp - 2.1, maxZ: bzp + 2.1, h: .45 });
      }
    });
    // sunflowers along one side
    for (let k = 0; k < 9; k++) { const sxp = x0 + 1.2 + k * (x1 - x0 - 2.4) / 8, szp = z0 + .9, hh = 1.6 + rr() * .7; geo(SMALL, CYL8, sxp, hh / 2, szp, .04, hh, .04, 0x5f8f4a); geo(SMALL, CYL8, sxp, hh, szp + .08, .28, .06, .28, 0xf3c95a, 0, 0, PI / 2 - .3); geo(SMALL, CYL8, sxp, hh, szp + .12, .13, .05, .13, 0x7a4a2a, 0, 0, PI / 2 - .3); }
    // shed
    const shx = x1 - 2.2, shz = z1 - 2; bx(SOLID, shx, 1.1, shz, 2.4, 2.2, 2.2, 0x6f9a8a); gable(shx - 1.2, shx + 1.2, shz - 1.1, shz + 1.1, 2.2, 0x8a5a44, 0x6f9a8a, { chim: false, steep: .4 });
    bx(SMALL, shx - 1.21, .95, shz, .04, 1.8, .9, 0x8a5a44); boxes.push({ minX: shx - 1.2, maxX: shx + 1.2, minZ: shz - 1.1, maxZ: shz + 1.1, h: 2.2 }); buildings.push({ minX: shx - 1.2, maxX: shx + 1.2, minZ: shz - 1.1, maxZ: shz + 1.1, color: '#6f9a8a' });
    geo(SMALL, CYL8, shx - 1.8, .45, shz + .7, .35, .9, .35, 0x3f6fa0); circles.push({ x: shx - 1.8, z: shz + .7, r: .38 });
    // scarecrow
    const scx = cx + 4.2, scz = cz; geo(SOLID, CYL8, scx, 1, scz, .05, 2, .05, 0x8a5a3a); bx(SOLID, scx, 1.45, scz, 1.4, .06, .06, 0x8a5a3a); bx(SOLID, scx, 1.25, scz, .45, .6, .25, 0x3f7e8a);
    addGeo(SOLID, H.SPH, mat(scx, 1.8, scz, .2, .22, .2), col(0xe0c080)); geo(SOLID, CYL8, scx, 2.0, scz, .34, .04, .34, 0xc9a04a); geo(SOLID, CYL8, scx, 2.1, scz, .18, .2, .18, 0xc9a04a); circles.push({ x: scx, z: scz, r: .2 });
    perch(scx, 2.22, scz); perch(shx, 2.2 + 1.0, shz);
    const g = (x1 - x0) / 2; fence(x0 + .2, z0 + .2, x1 - .2, z0 + .2, 'picket', L.st.some(q => q[1] < 0) ? [g] : []); fence(x0 + .2, z1 - .2, x1 - .2, z1 - .2, 'picket', L.st.some(q => q[1] > 0) ? [g] : []);
    fence(x0 + .2, z0 + .2, x0 + .2, z1 - .2, 'picket', L.st.some(q => q[0] < 0) ? [(z1 - z0) / 2] : []); fence(x1 - .2, z0 + .2, x1 - .2, z1 - .2, 'picket', L.st.some(q => q[0] > 0) ? [(z1 - z0) / 2] : []);
  }
  function chapel(L, d) { // little chapel with a steeple; d = street face
    const [nx, nz] = d, ax = !!nx, cx = (L.x0 + L.x1) / 2, cz = (L.z0 + L.z1) / 2, wN = 7, lN = 11, st = '#cfc6b4';
    const x0 = ax ? cx - lN / 2 : cx - wN / 2, x1 = ax ? cx + lN / 2 : cx + wN / 2, z0 = ax ? cz - wN / 2 : cz - lN / 2, z1 = ax ? cz + wN / 2 : cz + lN / 2, h = 6.4;
    bx(SMALL, cx, .09, cz, L.x1 - L.x0, .03, L.z1 - L.z0, 0x8fb060);
    shell(x0, x1, z0, z1, 0, 1, h, (fx, fz) => ({ w: st, m: 'st', tr: '#e9dfca', win: fx === nx && fz === nz ? 'none' : (fx === -nx && fz === -nz) ? 'round' : 'lancet' }));
    reg(x0, x1, z0, z1, h, st); gable(x0, x1, z0, z1, h, 0x5e4a44, new T.Color(st).getHex(), { ax, steep: .7, max: 4.5, chim: false });
    const F = faceOf(x0, x1, z0, z1, nx, nz), tw = 3.2, tcx = F.cx + nx * (tw / 2 - .4), tcz = F.cz + nz * (tw / 2 - .4);
    const t0x = tcx - tw / 2, t1x = tcx + tw / 2, t0z = tcz - tw / 2, t1z = tcz + tw / 2;
    shell(t0x, t1x, t0z, t1z, 0, 3, 4.2, (fx, fz, f) => fx === nx && fz === nz && f === 0 ? { w: st, m: 'st', tr: '#e9dfca', win: 'cdoor', dc: '#6f3b32' } : { w: st, m: 'st', tr: '#e9dfca', win: f === 2 ? 'lancet' : f ? 'round' : 'none' });
    reg(t0x, t1x, t0z, t1z, 12.6, st); bx(SOLID, tcx, 12.75, tcz, tw + .3, .3, tw + .3, 0xe9dfca);
    geo(ROOF, CONE4, tcx, 12.9 + 3.5, tcz, 2.3, 7, 2.3, 0x5f6b70, PI / 4); geo(SOLID, BOXG, tcx, 20.6, tcz, .1, 1.0, .1, 0xd9b85a); geo(SOLID, BOXG, tcx, 20.75, tcz, .55, .1, .1, 0xd9b85a, ax ? PI / 2 : 0);
    perch(tcx + tw / 2 + .1, 12.92, tcz);
    tree(cx + (ax ? 0 : 4.6), cz + (ax ? 4.6 : 0), 1.1, true); tree(cx - (ax ? 0 : 4.8), cz - (ax ? 4.8 : 0), 1, false);
  }
  function cinema(L, d) {
    const [nx, nz] = d, x0 = L.x0, x1 = L.x1, z0 = L.z0, z1 = L.z1, fl = 3, h = fl * FL, wall = '#d9a94a';
    shell(x0, x1, z0, z1, 0, fl, FL, (fx, fz, f, b, nb) => {
      const s = { w: wall, m: 'pl', tr: '#f6efe2', win: 'tall', ped: 0 };
      if (fx === nx && fz === nz) { if (f === 0) { s.w = '#6f2a32'; s.win = b === 0 || b === nb - 1 ? 'shopwin' : 'cdoor'; s.dc = '#c9a04a'; s.tr = '#f3c95a'; } else s.st = '#6f2a32'; }
      if (f === fl - 1) s.band = 1; return s;
    });
    reg(x0, x1, z0, z1, h, '#6f2a32'); flatRoof(x0, x1, z0, z1, h, fl, 0xf6efe2, 0x6f6a64, false);
    const F = faceOf(x0, x1, z0, z1, nx, nz), yaw = Math.atan2(nx, nz), mw = F.w - 3, dep = 2.6;
    // marquee: box with lit sign on three sides and a row of bulbs
    bxe(SOLID, F.cx + nx * dep / 2, 4.35, F.cz + nz * dep / 2, mw, 1.3, dep, 0xf6efe2, yaw); bxe(SOLID, F.cx + nx * dep / 2, 3.65, F.cz + nz * dep / 2, mw + .1, .12, dep + .1, 0xc9a04a, yaw);
    face(SIGN, F.cx + nx * (dep + .01), F.cz + nz * (dep + .01), nx, nz, mw - .4, 3.85, 4.85, suv(15, 0, 512));
    [-1, 1].forEach(s => face(SIGN, F.cx + nx * dep / 2 + nz * s * (mw / 2 + .01), F.cz + nz * dep / 2 - nx * s * (mw / 2 + .01), nz * s, -nx * s, dep - .2, 3.9, 4.8, suv(16, 0, 512)));
    for (let k = 0; k <= 20; k++) { const t = -mw / 2 + k * mw / 20; ins('bulb', mat(F.cx + nx * (dep + .06) + nz * t, 3.72, F.cz + nz * (dep + .06) - nx * t, .07, .07, .07)); ins('bulb', mat(F.cx + nx * (dep + .06) + nz * t, 5.02, F.cz + nz * (dep + .06) - nx * t, .07, .07, .07)); }
    // blade sign ROXY at the corner
    const bt = F.w / 2 - .9, bxp = F.cx + nz * bt + nx * 1.0, bzp = F.cz - nx * bt + nz * 1.0;
    bxe(SOLID, bxp, 8.4, bzp, .3, 6.2, 1.5, 0x6f2a32, yaw);
    [-1, 1].forEach(s => { const sx = bxp + nz * s * .16, sz = bzp - nx * s * .16; const nnx = nz * s, nnz = -nx * s; face(SIGN, sx, sz, nnx, nnz, 1.3, 5.5, 11.3, suv(20, 0, 64, 4)); });
    for (let k = 0; k < 12; k++) ins('bulb', mat(bxp + nx * .76, 5.5 + k * .52, bzp + nz * .76, .06, .06, .06));
    // posters beside the doors
    const ptb = F.w / 2 - 1.6; [-1, 1].forEach((s, k) => face(SIGN, F.cx + nx * .06 + nz * s * ptb, F.cz + nz * .06 - nx * s * ptb, nx, nz, .9, .6, 2.4, suv(24, 256 + k * 128, 384 + k * 128, 4)));
    claim(F.cx + nx * 1.6, F.cz + nz * 1.6, 4); NOPARK.push([F.cx + nx * 4, F.cz + nz * 4, 7]); perch(F.cx + nx * dep, 5.02, F.cz + nz * dep);
  }
  function waterTower(x, z) { // lighthouse-like striped water tower
    let y = 0; for (let k = 0; k < 6; k++) { const r0 = 2.1 - k * .09, r1 = r0 - .09, hh = 2.7; addGeo(SOLID, new T.CylinderGeometry(r1, r0, hh, 18), mat(x, y + hh / 2, z, 1, 1, 1), col(k % 2 ? 0xf4ecdc : 0xc8463a)); y += hh; }
    geo(SOLID, CYL16, x, y + .12, z, 2.5, .25, 2.5, 0x3a3140);
    for (let k = 0; k < 16; k++) { const a = k / 16 * PI * 2; geo(SOLID, BOXG, x + Math.cos(a) * 2.4, y + .6, z + Math.sin(a) * 2.4, .05, .9, .05, 0x3a3140); }
    geo(SOLID, new T.TorusGeometry(2.4, .04, 4, 32).rotateX(PI / 2), x, y + 1.05, z, 1, 1, 1, 0x3a3140);
    geo(SOLID, CYL16, x, y + 1.8, z, 1.7, 3.2, 1.7, 0x5f8f8b); for (let k = 0; k < 3; k++) geo(SOLID, CYL16, x, y + .6 + k * 1.1, z, 1.72, .08, 1.72, 0x3a5a5a);
    geo(GLASS, CYL16, x, y + 4.1, z, 1.1, 1.4, 1.1, 0xffffff); ins('bulb', mat(x, y + 4.1, z, .55, .55, .55));
    geo(ROOF, CONE8, x, y + 5.7, z, 1.6, 1.8, 1.6, 0xc8463a); addGeo(SOLID, H.SPH, mat(x, y + 6.75, z, .2, .2, .2), col(0xd9b85a));
    bx(SMALL, x + 2.05, 1.15, z, .1, 2.3, 1.1, 0x5b3b2a); circles.push({ x, z, r: 2.2 }); buildings.push({ minX: x - 2, maxX: x + 2, minZ: z - 2, maxZ: z + 2, color: '#c8463a' });
    perch(x + 2.4, y + 1.1, z); perch(x - 1.6, y + 3.45, z + .2);
  }
  function canal(cx, cz) { // canal across the block (along x) with a footbridge; returns half-width
    const zA = cz - 2.3, zB = cz + 2.3, xa = cx - E, xb = cx + E, stone = 0xb9ad98, iron = 0x3a3140;
    flat(WATER, xa, xb, zA, zB, .085, (xb - xa) / 4, (zB - zA) / 4, false);
    const wall = (a, b, z) => { if (b - a < .2) return; bx(SOLID, (a + b) / 2, .22, z, b - a, .44, .4, stone); bx(SOLID, (a + b) / 2, .92, z, b - a, .05, .05, iron);
      for (let x = a + .2; x < b; x += 1.2) bx(SOLID, x, .68, z, .04, .5, .04, iron); boxes.push({ minX: a, maxX: b, minZ: z - .22, maxZ: z + .22, h: .95 }); };
    [zA - .2, zB + .2].forEach(z => { wall(xa, cx - 1.7, z); wall(cx + 1.7, xb, z); });
    [xa, xb].forEach(x => { bx(SOLID, x, .22, cz, .4, .44, zB - zA + .8, stone); bx(SOLID, x, .92, cz, .05, .05, zB - zA + .8, iron); boxes.push({ minX: x - .22, maxX: x + .22, minZ: zA - .4, maxZ: zB + .4, h: .95 }); });
    // footbridge
    bx(SOLID, cx, .2, cz, 3.2, .24, zB - zA + 1.6, 0xcfc4b2);
    [-1, 1].forEach(s => { bx(SOLID, cx + s * 1.55, .55, cz, .25, .7, zB - zA + 1.6, stone); bx(SOLID, cx + s * 1.55, .93, cz, .35, .08, zB - zA + 1.7, 0xd9cdb6);
      boxes.push({ minX: cx + s * 1.55 - .15, maxX: cx + s * 1.55 + .15, minZ: zA - .8, maxZ: zB + .8, h: .95 }); });
    poly(SOLID, [[cx - 1.6, .09, zA], [cx - 1.6, .09, zB], [cx - 1.6, .32, zB], [cx - 1.6, .32, zA]], Z4, [-1, 0, 0], col(0x8a8070));
    // moored rowboat
    const bxp = cx + 7, bzp = zA + 1.0; bx(SOLID, bxp, .2, bzp, 2.6, .3, .9, 0xc8463a); bx(SOLID, bxp, .36, bzp, 2.4, .05, .7, 0xf4ecdc); bx(SOLID, bxp, .32, bzp, .2, .06, .8, 0x8a5a3a);
    DUCKS.push({ x0: xa + 1.5, x1: cx - 2.2, z: cz + .6, t: rr() * 9 }, { x0: cx + 2.2, x1: xb - 1.5, z: cz - .5, t: rr() * 9 }, { x0: cx + 2.2, x1: xb - 1.5, z: cz + .9, t: rr() * 9 + 3 });
  }
  function busStop(x, z, nx, nz) { // shelter on the sidewalk, open toward the street (n points to the street)
    const yaw = Math.atan2(nx, nz), tx = nz, tz = -nx, P = (t, n) => [x + tx * t + nx * n, z + tz * t + nz * n];
    [-1.4, 1.4].forEach(t => [-.5, .5].forEach(n => { const [px, pz] = P(t, n); bx(SOLID, px, 1.2, pz, .08, 2.4, .08, 0x3a3140); }));
    const [rx, rz] = P(0, 0); bxe(SOLID, rx, 2.45, rz, 3.2, .12, 1.5, 0x3f7e8a, yaw);
    const [gx, gz] = P(0, -.55); face(GLASS, gx, gz, -nx, -nz, 2.8, .3, 2.3, [0, 0, 1, 1]);
    [-1.4, 1.4].forEach(t => { const [sx, sz] = P(t, 0); face(GLASS, sx, sz, tx, tz, 1.0, .3, 2.3, [0, 0, 1, 1]); });
    const [bxp, bzp] = P(0, -.3); bxe(SMALL, bxp, .45, bzp, 2.4, .08, .4, 0x9a6a48, yaw); bxe(SMALL, bxp, .22, bzp, 2.2, .44, .06, 0x3a3140, yaw);
    const [px, pz] = P(1.9, .45); geo(SOLID, CYL8, px, 1.4, pz, .05, 2.8, .05, 0x3a3140); face(SIGN, px + nz * .04, pz - nx * .04, nz, -nx, .6, 2.4, 3.0, suv(20, 64, 192, 2)); face(SIGN, px - nz * .04, pz + nx * .04, -nz, nx, .6, 2.4, 3.0, suv(20, 64, 192, 2));
    const w = Math.abs(tx) * 3.2 + Math.abs(nx) * 1.3, d = Math.abs(tz) * 3.2 + Math.abs(nz) * 1.3; boxes.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, h: 2.5 });
    claim(x, z, 2.6); perch(rx, 2.52, rz); return P(0, 0);
  }
  function phoneBooth(x, z, nx, nz) {
    const yaw = Math.atan2(nx, nz); bxe(SOLID, x, 1.25, z, 1, 2.5, 1, 0xc8302a, yaw); bxe(SOLID, x, 2.6, z, 1.1, .2, 1.1, 0xa82420, yaw);
    DIRS.forEach(([a, b]) => face(GLASS, x + a * .52, z + b * .52, a, b, .7, .9, 2.1, [0, 0, 1, 1]));
    face(SIGN, x + nx * .56, z + nz * .56, nx, nz, .8, 2.25, 2.45, suv(19, 0, 512)); addGeo(SOLID, H.SPH, mat(x, 2.75, z, .18, .12, .18), col(0xa82420));
    boxes.push({ minX: x - .55, maxX: x + .55, minZ: z - .55, maxZ: z + .55, h: 2.7 }); claim(x, z, 1.2); perch(x, 2.88, z);
  }
  function newsStand(x, z, nx, nz) {
    const yaw = Math.atan2(nx, nz), tx = nz, tz = -nx; bxe(SOLID, x, 1.0, z, 1.9, 2.0, 1.0, 0x2f5d5a, yaw); bxe(SOLID, x + nx * .25, 2.12, z + nz * .25, 2.2, .12, 1.6, 0x24405a, yaw);
    face(SIGN, x + nx * .51, z + nz * .51, nx, nz, 1.4, 1.62, 1.98, suv(17, 0, 512));
    bxe(SMALL, x + nx * .62, .85, z + nz * .62, 1.7, .08, .35, 0x8a5a3a, yaw);
    for (let k = 0; k < 6; k++) { const t = -.7 + k * .28; bxe(SMALL, x + nx * .62 + tx * t, .92 + (k % 2) * .03, z + nz * .62 + tz * t, .24, .06 + (k % 3) * .03, .3, pick([0xf6efe2, 0xe8586b, 0xf3c95a, 0x9fbfd9, 0xdcd6c8]), yaw); }
    for (let k = 0; k < 5; k++) { const t = -.7 + k * .35; bxe(SMALL, x + nx * .53 + tx * t, 1.35, z + nz * .53 + tz * t, .26, .34, .03, pick([0xf0a5b8, 0x3f7e8a, 0xf3c95a, 0xd8634f, 0x6f9a4c]), yaw); }
    const w = Math.abs(tx) * 2 + Math.abs(nx) * 1.6, d = Math.abs(tz) * 2 + Math.abs(nz) * 1.6; boxes.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, h: 2.2 }); claim(x, z, 1.6);
  }

  function home() {
    const x0 = -37, x1 = -23, z0 = 54.6, z1 = 66, fl = 3, h = fl * FL, zf = z0;
    const fc = (B, x0, x1, z0, z1, h, fl, tc) => DIRS.forEach(([nx, nz]) => { const w = nx ? z1 - z0 : x1 - x0, cx = nx ? (nx > 0 ? x1 : x0) : (x0 + x1) / 2, cz = nz ? (nz > 0 ? z1 : z0) : (z0 + z1) / 2; face(B, cx, cz, nx, nz, w, 0, h, [0, 0, Math.max(1, Math.round(w / BAY)) / tc, fl / tc]); });
    fc(BH, x0, x1, z0, z1, h, fl, 1); gable(x0, x1, z0, z1, h, 0xa8573f, HOMEP.wall);
    boxes.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, h }); buildings.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, color: hex(HOMEP.wall), home: true });
    bx(SMALL, -30, 1.8, zf - .03, 2.1, 3.5, .08, 0xf6ecd8); bx(SMALL, -30, 1.62, zf - .06, 1.6, 3.2, .12, 0x3f7f7a);
    bx(SMALL, -30, 2.4, zf - .125, 1.3, .05, .02, 0x34665f); bx(SMALL, -30, 1.1, zf - .125, 1.3, .05, .02, 0x34665f);
    addGeo(SMALL, H.SPH, mat(-29.4, 1.62, zf - .14, .065, .065, .065), col(0xd9b85a));
    bx(SOLID, -30, 3.75, zf - .55, 2.7, .14, 1.1, 0x3f7f7a); bx(SMALL, -30, .14, zf - .45, 2.3, .16, .9, 0xcfc4b2);
    face(PLQ, -28.3, zf - .03, 0, -1, .8, 2.0, 2.4, [0, 0, 1, 1]);
    for (let f = 0; f < 3; f++) for (let b = 0; b < 5; b++) {
      if (f === 0 && b === 2) continue; const x = x0 + (b + .5) * 2.8, y = f * FL;
      bx(SMALL, x, y + .68, zf - .2, 1.35, .28, .34, 0xb8674a);
      for (let k = 0; k < 6; k++) blob(SMALL, ICO0, x - .55 + k * .22, y + .9, zf - .2 + (k % 2 ? .06 : -.06), .12, k % 3 === 2 ? 0x6f9a4c : FLW[(rr() * FLW.length) | 0]);
    }
    ins('bulb', mat(-31.5, 3.1, zf - .15, .14, .18, .14));
  }
  const PLQ = Batch(), PLQM = H.toon({ map: H.canvasTex(128, 64, x => {
    x.fillStyle = '#d9b85a'; x.fillRect(0, 0, 128, 64); x.fillStyle = '#fbf6ea'; x.fillRect(5, 5, 118, 54);
    x.fillStyle = '#2f5d5a'; x.font = 'bold 34px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('Home', 64, 34);
  }) });
  const CLOCKS = []; let FLAG = null;

  /* ---------- street props ---------- */
  const AUT = [0xd9924a, 0xe0ad58, 0xc4703e, 0xb9a050, 0xd06a3a, 0xe3b85e], GRN = [0x6f9a4c, 0x88ad58, 0x9bb862];
  function tree(x, z, s, green) {
    ins('trunk', mat(x, .06, z, s, s, s)); circles.push({ x, z, r: .3 * s }); claim(x, z, .4 * s);
    const base = pick(green ? GRN : AUT), a = rr() * 6, ca = Math.cos(a), sa = Math.sin(a);
    [[0, 3.95, 0, 1.3], [.8, 3.4, .2, .9], [-.75, 3.45, -.3, .95]].forEach(([ox, y, oz, r], k) =>
      ins('leaf', mat(x + (ox * ca - oz * sa) * s, y * s, z + (ox * sa + oz * ca) * s, r * s * 1.05, r * s * .92, r * s, rr() * 6), k && rr() < .35 ? pick(AUT) : base));
  }
  function bench(x, z, nx, nz) {
    const M0 = mat(x, .06, z, 1, 1, 1, Math.atan2(nx, nz));
    bx(SMALL, 0, .45, 0, 1.7, .08, .5, 0x9a6a48, 0, M0); bx(SMALL, 0, .78, -.24, 1.7, .38, .07, 0x9a6a48, 0, M0);
    [-.75, .75].forEach(s => bx(SMALL, s, .22, 0, .07, .44, .46, 0x3d4a44, 0, M0));
    const w = nx ? .6 : 1.8, d = nx ? 1.8 : .6; boxes.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, h: .9 }); claim(x, z, .9);
  }
  const CARS = [0xe8b4a0, 0xa8c8c0, 0xf0d890, 0xb8c8e0, 0xe0a8b8, 0xc8d8a8, 0xf2ead8, 0xd98c6a];
  const carO = new T.Object3D(), partO = new T.Object3D(); carO.add(partO);
  const part = (k, x, y, z, sx, sy, sz, c) => { partO.position.set(x, y, z); partO.scale.set(sx, sy, sz); carO.updateMatrixWorld(true); ins(k, partO.matrixWorld.clone(), c); };
  function car(x, z, alongX) {
    carO.position.set(x, 0, z); carO.rotation.y = (alongX ? PI / 2 : 0) + (rr() < .5 ? PI : 0); const c = pick(CARS);
    part('cbody', 0, .68, 0, 1.9, .72, 4.1, c); part('ccab', 0, 1.33, -.25, 1.62, .62, 2.2, c); part('cglass', 0, 1.28, -.25, 1.68, .4, 2.3);
    [[-.86, 1.3], [.86, 1.3], [-.86, -1.3], [.86, -1.3]].forEach(([a, b]) => part('cwheel', a, .36, b, 1, 1, 1));
    [-.6, .6].forEach(a => { part('clite', a, .82, 2.06, .34, .16, .06, 0xfff2c8); part('clite', a, .82, -2.06, .34, .14, .06, 0xc8463a); });
    const hx = alongX ? 2.1 : 1, hz = alongX ? 1 : 2.1; boxes.push({ minX: x - hx, maxX: x + hx, minZ: z - hz, maxZ: z + hz, h: 1.65 });
  }
  function lamp(x, z) { ins('lbase', mat(x, .06, z, 1, 1, 1)); ins('pole', mat(x, .06, z, 1, 4.2, 1)); ins('lcap', mat(x, 4.6, z, 1, 1, 1)); ins('bulb', mat(x, 4.3, z, .24, .3, .24)); circles.push({ x, z, r: .18 }); claim(x, z, .3); }
  function hydrant(x, z) { ins('hyd', mat(x, .06, z, 1, 1, 1)); ins('hcap', mat(x, .66, z, .17, .15, .17)); ins('hnoz', mat(x, .42, z, 1, 1, 1, rr() * 3)); circles.push({ x, z, r: .25 }); claim(x, z, .3); }
  function mailbox(x, z) {
    bx(SMALL, x, .52, z, .55, .9, .48, 0x46708a); bx(SMALL, x, 1.02, z, .62, .12, .55, 0x3a5d74); bx(SMALL, x, .85, z, .3, .04, .5, 0x2a3f4c);
    boxes.push({ minX: x - .3, maxX: x + .3, minZ: z - .28, maxZ: z + .28, h: 1.1 }); claim(x, z, .4);
  }
  function greenSquare(cx, cz) {
    bx(SMALL, cx, .1, cz, 31, .06, 31, 0x7a9d52); bx(SMALL, cx, .14, cz, 31, .02, 2.6, 0xd9cdb6); bx(SMALL, cx, .14, cz, 2.6, .02, 31, 0xd9cdb6);
    addGeo(SOLID, new T.CylinderGeometry(2.1, 2.2, .45, 18), mat(cx, .35, cz, 1, 1, 1), col(0xb8674a)); bx(SMALL, cx, .58, cz, 3.2, .02, 3.2, 0x5a4334);
    for (let k = 0; k < 22; k++) { const a = k * 2.4, r = Math.sqrt(k / 22) * 1.8; blob(SMALL, ICO0, cx + Math.cos(a) * r, .7, cz + Math.sin(a) * r, .16, k % 4 ? FLW[k % FLW.length] : 0x6f9a4c); }
    boxes.push({ minX: cx - 2.2, maxX: cx + 2.2, minZ: cz - 2.2, maxZ: cz + 2.2, h: .5 });
    [[-8, -8], [8, -8], [-8, 8], [8, 8], [-11, 3.5], [11, -3.5]].forEach(([a, b]) => tree(cx + a, cz + b, 1.15 + rr() * .3, rr() < .4));
    [-6, 6].forEach(a => { bench(cx + a, cz + 2.4, 0, -1); bench(cx + a, cz - 2.4, 0, 1); });
  }

  /* ---------- park border ---------- */
  const HEDGEP = [];
  [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(([nx, nz]) => {
    [[-39.85, -5.3], [5.3, 39.85]].forEach(([a, b]) => {
      const m = (a + b) / 2, len = b - a, x = nx ? nx * 39.5 : m, z = nz ? nz * 39.5 : m;
      bx(SOLID, x, .4, z, nx ? .7 : len, .8, nx ? len : .7, 0x5e8444);
      boxes.push({ minX: x - (nx ? .35 : len / 2), maxX: x + (nx ? .35 : len / 2), minZ: z - (nx ? len / 2 : .35), maxZ: z + (nx ? len / 2 : .35), h: .8 });
      for (let t = a + .5; t < b; t += 1.1) ins('hblob', mat(nx ? x : t, .82, nz ? z : t, .5, .32, .5, rr() * 3), pick([0x5e8444, 0x6a8f4a, 0x739a50]));
      HEDGEP.push({ x: nx ? x : m + (rr() - .5) * 20, y: 1.12, z: nz ? z : m + (rr() - .5) * 20 });
    });
    [-4.7, 4.7].forEach(t => {
      const x = nx ? nx * 39.6 : t, z = nz ? nz * 39.6 : t;
      bx(SOLID, x, .3, z, 1, .6, 1, 0xb8674a); bx(SOLID, x, .6, z, .86, .03, .86, 0x5a4334); blob(SOLID, H.ICO, x, .95, z, .38, 0x6a8f4a, .48);
      for (let k = 0; k < 6; k++) { const a = k / 6 * PI * 2; blob(SMALL, ICO0, x + Math.cos(a) * .36, .72, z + Math.sin(a) * .36, .11, FLW[k % FLW.length]); }
      boxes.push({ minX: x - .5, maxX: x + .5, minZ: z - .5, maxZ: z + .5, h: .9 });
    });
  });

  /* ---------- blocks: districts and programs ---------- */
  const RES = [{ i: 2, j: 1, x: -23, z: -69 }, { i: 4, j: 3, x: 69, z: 23 }, { i: 1, j: 3, x: -69, z: 23 }, { i: 3, j: 4, x: 23, z: 69 }, { i: 4, j: 2, x: 69, z: -23 }, { i: 1, j: 2, x: -69, z: -23 }], isRes = (i, j) => RES.some(o => o.i === i && o.j === j);
  const DIST = {}; ['1,1', '3,1', '1,0', '2,0', '3,0'].forEach(k => DIST[k] = 'old'); ['4,0', '5,0', '4,1', '5,1', '5,2'].forEach(k => DIST[k] = 'down');
  ['2,4', '1,4', '0,4', '1,5', '2,5', '0,5'].forEach(k => DIST[k] = 'leafy');
  const GREENS = new Set(['3,5', '0,0']);
  // quadrant programs: key 'i,j' → { 'qx,qz': fn(L) }, '*' = whole block (fn gets a lot spanning the given quadrants)
  const BIG = { '3,1': { qs: [[-1, 1], [1, 1]], fn: townHall }, '0,3': { qs: [[-1, 1], [1, 1]], fn: school } };
  const Q = {
    '2,4': { '-1,-1': () => home(), '1,-1': L => yardHouses(L, [0, -1], 2), '-1,1': L => yardHouses(L, [-1, 0], 2), '1,1': L => yardHouses(L, [0, 1], 2) },
    '1,1': { '1,1': diner }, '2,0': { '1,1': L => chapel(L, [0, 1]) }, '4,1': { '-1,1': L => cinema(L, [0, 1]) },
    '5,0': { '-1,1': L => tower(L, L.x0, L.x1, L.z0, L.z1, 11, 4, DOWNP[2]) }, '4,0': { '1,1': L => tower(L, L.x0, L.x1, L.z0, L.z1, 9, 3, { wall: 0x8fa3a8, trim: '#e6e0d2', vars: [0] }) },
    '0,3': { '1,-1': court }, '5,3': { '-1,-1': L => fireStation(L, [-1, 0]) }, '4,4': { '-1,-1': library },
    '1,5': { '1,-1': garden, '-1,-1': greenhouse }, '0,2': { '1,-1': L => { waterTower(L.x0 + 9.5, L.z1 - 4.2); bx(SMALL, (L.x0 + L.x1) / 2, .09, (L.z0 + L.z1) / 2, L.x1 - L.x0, .03, L.z1 - L.z0, 0x8fb060); generic(L, L.x0, L.x0 + 6, L.z0, L.z1 - 7, { fl: 2 }); } }
  };
  const DEF = {
    old: L => { const r = rr(); if (r < .42) rowHouses(L, L.st[0], 'row'); else if (r < .66) rowHouses(L, L.st[0], 'tudor'); else if (r < .84) warehouse(L, L.x0, L.x1, L.z0, L.z1); else generic(L, L.x0, L.x1, L.z0, L.z1, { p: PALS[pick([1, 7])] }); },
    down: L => { const r = rr(); if (r < .2) generic(L, L.x0, L.x1, L.z0, L.z1, { office: true, fl: 5 + (rr() * 3 | 0) }); else genericLot(L); },
    leafy: L => yardHouses(L, L.st[0], rr() < .6 ? 2 : 1),
    mid: L => { const r = rr(); if (r < .28) rowHouses(L, L.st[0], 'row'); else if (r < .42) warehouse(L, L.x0, L.x1, L.z0, L.z1); else if (r < .55) rowHouses(L, L.st[0], 'tudor'); else genericLot(L); }
  };
  // things on specific sidewalks: [i,j, side nx,nz, t along, kind]
  const STREETP = [[1, 4, 0, 1, 7, 'bus'], [4, 1, 0, -1, -6, 'bus'], [1, 1, 0, 1, 9.5, 'phone'], [2, 4, -1, 0, 9, 'phone'], [4, 1, 0, 1, 10.5, 'news'], [5, 1, -1, 0, 4, 'news']];
  const BUSSTOPS = [];
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
    if ((i === 2 || i === 3) && (j === 2 || j === 3)) continue;
    const cx = bc(i), cz = bc(j), ring = Math.max(Math.abs(i - 2.5), Math.abs(j - 2.5)), key = i + ',' + j, dist = DIST[key] || 'mid';
    ins('curb', mat(cx, .03, cz, 34, .06, 34)); ins('walk', mat(cx, .04, cz, 33.3, .075, 33.3));
    const res = isRes(i, j), sides = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    STREETP.forEach(([a, b, nx, nz, t, k]) => { if (a !== i || b !== j) return; const x = cx + nx * 16.2 + (nz ? t : 0), z = cz + nz * 16.2 + (nx ? t : 0);
      try { if (k === 'bus') BUSSTOPS.push(busStop(x, z, nx, nz)); else if (k === 'phone') phoneBooth(x, z, nx, nz); else newsStand(x, z, nx, nz); } catch (e) { console.warn('street prop', e); } });
    if (res) { /* reserved venue block: sidewalk slab only */ }
    else if (GREENS.has(key)) greenSquare(cx, cz);
    else {
      const canalHere = key === '0,2'; if (canalHere) canal(cx, cz);
      const parkF = (qx, qz) => d => { const px = cx + (d[0] ? d[0] * 29 : qx * 7.25), pz = cz + (d[1] ? d[1] * 29 : qz * 7.25); return Math.abs(px) <= 41 && Math.abs(pz) <= 41; };
      const mkL = (x0, x1, z0, z1, qx, qz, st) => { const park = parkF(qx, qz); return { x0, x1, z0, z1, cx, cz, qx, qz, ring, dist, park, st: st.sort((a, b) => park(b) - park(a)) }; };
      const big = BIG[key], done = new Set();
      if (big) {
        const qs = big.qs, x0 = Math.min(...qs.map(q => q[0] < 0 ? cx - E : cx)), x1 = Math.max(...qs.map(q => q[0] < 0 ? cx : cx + E)), z0 = Math.min(...qs.map(q => q[1] < 0 ? cz - E : cz)), z1 = Math.max(...qs.map(q => q[1] < 0 ? cz : cz + E));
        const st = []; if (Math.abs(x0 - (cx - E)) < .01) st.push([-1, 0]); if (Math.abs(x1 - (cx + E)) < .01) st.push([1, 0]); if (Math.abs(z0 - (cz - E)) < .01) st.push([0, -1]); if (Math.abs(z1 - (cz + E)) < .01) st.push([0, 1]);
        try { big.fn(mkL(x0, x1, z0, z1, 0, qs[0][1], st)); } catch (e) { console.warn('landmark', key, e); }
        qs.forEach(q => done.add(q.join(',')));
      }
      for (const qx of [-1, 1]) for (const qz of [-1, 1]) {
        const qk = qx + ',' + qz; if (done.has(qk)) continue;
        let x0 = qx < 0 ? cx - E : cx, x1 = x0 + E, z0 = qz < 0 ? cz - E : cz, z1 = z0 + E;
        const st = [[qx, 0], [0, qz]];
        if (canalHere) { if (qz < 0) z1 = cz - 2.8; else z0 = cz + 2.8; st.push([0, -qz]); }
        const L = mkL(x0, x1, z0, z1, qx, qz, st), fn = (Q[key] && Q[key][qk]) || DEF[dist];
        try { fn(L); } catch (e) { console.warn('lot', key, qk, e); }
      }
    }
    if (!res) [-1, 1].forEach(a => [-1, 1].forEach(b => lamp(cx + a * 15.9, cz + b * 15.9)));
    sides.forEach(([nx, nz]) => {
      const tx = nz ? 1 : 0, tz = nx ? 1 : 0, at = (t, d) => [cx + nx * (17 - d) + tx * t, cz + nz * (17 - d) + tz * t];
      if (!res) [-11, 0, 11].forEach(t => { const [x, z] = at(t, 1.1); if (rr() < .15 || nearHome(x, z) || !free(x, z, .5)) return; tree(x, z, .9 + rr() * .3, rr() < .25); });
      if (!res) [-5.5, 5.5].forEach(t => { const [x, z] = at(t, 1.35); if (rr() < .75 || nearHome(x, z) || !free(x, z, 1)) return; bench(x, z, nx, nz); });
      if (!res) [-10, -5, 0, 5, 10].forEach(t => { const [x, z] = at(t, -1.4); if (rr() > .33 || nearHome(x, z, 5.3) || BUSSTOPS.some(p => Math.hypot(p[0] - x, p[1] - z) < 9) || NOPARK.some(p => Math.hypot(p[0] - x, p[1] - z) < p[2])) return; car(x, z, !!tx); });
    });
    if (!res && rr() < .75) { const [nx, nz] = pick(sides), t = rr() < .5 ? -13.5 : 13.5, x = cx + nx * 16.3 + (nz ? t : 0), z = cz + nz * 16.3 + (nx ? t : 0); if (!nearHome(x, z) && free(x, z, .4)) hydrant(x, z); }
    if (!res && rr() < .4) { const [nx, nz] = pick(sides), t = rr() < .5 ? -7.8 : 7.8, x = cx + nx * 16.3 + (nz ? t : 0), z = cz + nz * 16.3 + (nx ? t : 0); if (!nearHome(x, z) && free(x, z, .5)) mailbox(x, z); }
  }
  // a couple of hand-placed murals on blank walls facing the park ring are handled per building; extra one on the market-side warehouse if any

  /* ---------- emit static meshes ---------- */
  const ATEX = new T.CanvasTexture(ATC); ATEX.anisotropy = 4;
  const WALLM = H.toon({ map: ATEX });
  out(WALL, WALLM, true); out(BH, HOMEM, true);
  out(ROOF, VC2, true); out(SOLID, VC, true); out(SMALL, VC, false); out(SHOP, SHOPM, false); out(SIGN, SIGNM, false); out(PLQ, PLQM, false);
  AWN.forEach((B, k) => out(B, AWNM[k], false)); out(DASH, DASHM, false); out(ZEB, ZEBM, false); out(COB, COBM, false);
  out(FENCE, FENCEM, false); out(MURAL, MURALM, false); out(WATER, WATERM, false); const glassMesh = out(GLASS, GLASSM, false); if (glassMesh) glassMesh.renderOrder = 2;
  const W = H.M(0xffffff), dark = H.M(0x3d4a44), up = g => g.translate(0, g.parameters.height / 2, 0);
  outInst('curb', BOXG, H.M(0xc4baa9), false); outInst('walk', BOXG, H.M(0xd9d0c2), false);
  outInst('trunk', up(new T.CylinderGeometry(.16, .24, 2.9, 7)), H.M(0x7b5b46), true); outInst('leaf', H.ICO, W, true);
  outInst('lbase', up(new T.CylinderGeometry(.14, .2, .5, 8)), dark, false); outInst('pole', up(new T.CylinderGeometry(.07, .09, 1, 7)), dark, true);
  outInst('lcap', new T.ConeGeometry(.34, .36, 8), dark, false); outInst('bulb', H.SPH, H.toon({ color: 0xfff0c8, emissive: 0x8a6a30 }), false);
  outInst('hyd', up(new T.CylinderGeometry(.15, .19, .6, 8)), H.M(0xc8463a), false); outInst('hcap', H.SPH, H.M(0xc8463a), false);
  outInst('hnoz', new T.CylinderGeometry(.06, .06, .46, 6).rotateZ(PI / 2), H.M(0xa83a30), false);
  outInst('cbody', BOXG, W, true); outInst('ccab', BOXG, W, true); outInst('cglass', BOXG, H.M(0x4f6470), false);
  outInst('cwheel', new T.CylinderGeometry(.36, .36, .28, 12).rotateZ(PI / 2), H.M(0x3a3634), false); outInst('clite', BOXG, W, false);
  outInst('hblob', H.ICO, W, false);

  /* =====================================================================================================
     STREET LIFE — everything moving lives in a few dynamic InstancedMesh pools
     ===================================================================================================== */
  const _M = new T.Matrix4(), _L = new T.Matrix4(), _H = new T.Matrix4(), _K = new T.Matrix4(), _Q = new T.Quaternion(), _E = new T.Euler(0, 0, 0, 'YXZ'), _P = new T.Vector3(), _S = new T.Vector3(), _V = new T.Vector3(), _V2 = new T.Vector3(), UP = new T.Vector3(0, 1, 0);
  const ZERO = new T.Matrix4().makeScale(0, 0, 0);
  function pool(geo, material, n, cast) {
    const im = new T.InstancedMesh(geo, material, n); im.instanceMatrix.setUsage(T.DynamicDrawUsage); im.frustumCulled = false; im.castShadow = !!cast; im.receiveShadow = false;
    for (let i = 0; i < n; i++) { im.setMatrixAt(i, ZERO); im.setColorAt(i, WHITE); }
    im.userData.kind = 'life'; scene.add(im); return { im, n: 0, max: n };
  }
  const slot = (P, c) => { if (P.n >= P.max) return -1; const i = P.n++; P.im.setColorAt(i, col(c == null ? 0xffffff : c)); return i; };
  const BOXP = pool(BOXG, H.toon({ color: 0xffffff }), 300, true), SPHP = pool(new T.SphereGeometry(1, 10, 8), H.toon({ color: 0xffffff }), 110, true);
  const CYLP = pool(new T.CylinderGeometry(1, 1, 1, 12).rotateZ(PI / 2), H.toon({ color: 0xffffff }), 36, false), TORP = pool(new T.TorusGeometry(.33, .035, 6, 18), H.toon({ color: 0x2f2f33 }), 12, false);
  const CLOTHP = pool(new T.PlaneGeometry(1, 1).translate(0, -.5, 0), H.toon({ color: 0xffffff, side: T.DoubleSide }), 48, true);
  const base = (x, y, z, yaw, rx, rz, out) => { _E.set(rx || 0, yaw || 0, rz || 0, 'YXZ'); _Q.setFromEuler(_E); return (out || _M).compose(_P.set(x, y, z), _Q, _S.set(1, 1, 1)); };
  const sub = (B, x, y, z, rx, ry, rz, out) => { _E.set(rx || 0, ry || 0, rz || 0, 'YXZ'); _Q.setFromEuler(_E); out.compose(_P.set(x, y, z), _Q, _S.set(1, 1, 1)); return out.premultiply(B); };
  const put = (P, i, B, x, y, z, sx, sy, sz, rx, ry, rz) => { if (i < 0) return; _E.set(rx || 0, ry || 0, rz || 0, 'YXZ'); _Q.setFromEuler(_E); _L.compose(_P.set(x, y, z), _Q, _S.set(sx, sy, sz)).premultiply(B); P.im.setMatrixAt(i, _L); };
  const hide = (P, i) => { if (i >= 0) P.im.setMatrixAt(i, ZERO); };

  // rounded-rectangle loop of half-size R, corner radius rc, centred at (ox,oz); d = distance along the loop
  const loop = (R, rc, ox, oz) => { const s = 2 * (R - rc), a = PI / 2 * rc; return { R, rc, s, a, L: 4 * (s + a), ox: ox || 0, oz: oz || 0 }; };
  const LP = { x: 0, z: 0, yaw: 0 };
  function onLoop(P, d) {
    d = ((d % P.L) + P.L) % P.L; const seg = P.s + P.a, side = Math.floor(d / seg), r = d - side * seg; let x, z, hx, hz;
    if (r < P.s) { x = P.R; z = -(P.R - P.rc) + r; hx = 0; hz = 1; } else { const t = (r - P.s) / P.rc; x = P.R - P.rc + P.rc * Math.cos(t); z = P.R - P.rc + P.rc * Math.sin(t); hx = -Math.sin(t); hz = Math.cos(t); }
    for (let k = 0; k < side; k++) { let q = x; x = -z; z = q; q = hx; hx = -hz; hz = q; }
    LP.x = x + P.ox; LP.z = z + P.oz; LP.yaw = Math.atan2(hx, hz); return LP;
  }
  const nearestD = (P, x, z) => { let best = 0, bd = 1e9; for (let d = 0; d < P.L; d += .5) { const p = onLoop(P, d), dd = Math.hypot(p.x - x, p.z - z); if (dd < bd) { bd = dd; best = d; } } return best; };

  // --- vehicles on the outer ring (right-hand traffic: outer lane runs "backwards" along the loop) ---
  const LANES = [{ P: loop(92 + 2.3, 7), dir: -1 }, { P: loop(92 - 2.3, 5), dir: 1 }];
  const VEH = [];
  function addCar(lane, d, c) { const v = { lane, d, v: 0, cruise: 6 + rr() * 1.5, len: 4.2, c, bus: false, p: [] };
    v.p = [slot(BOXP, c), slot(BOXP, c), slot(BOXP, 0x4f6470), slot(CYLP, 0x3a3634), slot(CYLP, 0x3a3634), slot(CYLP, 0x3a3634), slot(CYLP, 0x3a3634), slot(BOXP, 0xfff2c8), slot(BOXP, 0xfff2c8), slot(BOXP, 0xc8463a), slot(BOXP, 0xc8463a)]; VEH.push(v); }
  function addBus(lane, d) { const v = { lane, d, v: 0, cruise: 5, len: 7.8, bus: true, wait: 0, last: -1, p: [] };
    v.p = [slot(BOXP, 0xf3c95a), slot(BOXP, 0x4f6470), slot(BOXP, 0x4f6470), slot(BOXP, 0xf6efe2), slot(BOXP, 0xd8634f), slot(BOXP, 0x3a3140), slot(CYLP, 0x3a3634), slot(CYLP, 0x3a3634), slot(CYLP, 0x3a3634), slot(CYLP, 0x3a3634), slot(BOXP, 0xfff2c8), slot(BOXP, 0xfff2c8)]; VEH.push(v); }
  addBus(1, 40); addCar(1, 240, CARS[0]); addCar(1, 470, CARS[3]); addCar(0, 120, CARS[2]); addCar(0, 330, CARS[5]); addCar(0, 560, CARS[1]);
  const STOPD = BUSSTOPS.map(p => nearestD(LANES[1].P, p[0], p[1]));
  function drawVeh(v) {
    const p = onLoop(LANES[v.lane].P, v.d), yaw = p.yaw + (LANES[v.lane].dir < 0 ? PI : 0); v.x = p.x; v.z = p.z; v.yaw = yaw;
    const B = base(p.x, 0, p.z, yaw), q = v.p;
    if (!v.bus) {
      put(BOXP, q[0], B, 0, .68, 0, 1.9, .72, 4.1); put(BOXP, q[1], B, 0, 1.33, -.25, 1.62, .62, 2.2); put(BOXP, q[2], B, 0, 1.28, -.25, 1.68, .4, 2.3);
      [[-.86, 1.3], [.86, 1.3], [-.86, -1.3], [.86, -1.3]].forEach(([a, b], k) => put(CYLP, q[3 + k], B, a, .36, b, .28, .36, .36, v.spin || 0));
      put(BOXP, q[7], B, -.6, .82, 2.06, .34, .16, .06); put(BOXP, q[8], B, .6, .82, 2.06, .34, .16, .06); put(BOXP, q[9], B, -.6, .82, -2.06, .34, .14, .06); put(BOXP, q[10], B, .6, .82, -2.06, .34, .14, .06);
    } else {
      put(BOXP, q[0], B, 0, 1.6, 0, 2.4, 2.3, 7.6); put(BOXP, q[1], B, 0, 2.1, -.3, 2.46, .8, 6.4); put(BOXP, q[2], B, 0, 2.0, 3.78, 2.1, 1.1, .08);
      put(BOXP, q[3], B, 0, 2.8, 0, 2.2, .14, 7.2); put(BOXP, q[4], B, 0, 1.15, 0, 2.44, .22, 7.64); put(BOXP, q[5], B, 1.21, 1.6, 2.6, .04, 2.0, .9);
      [[-1.1, 2.6], [1.1, 2.6], [-1.1, -2.6], [1.1, -2.6]].forEach(([a, b], k) => put(CYLP, q[6 + k], B, a, .48, b, .3, .48, .48));
      put(BOXP, q[10], B, -.8, .9, 3.82, .4, .2, .06); put(BOXP, q[11], B, .8, .9, 3.82, .4, .2, .06);
    }
  }
  function updVeh(dt, who) {
    for (const v of VEH) {
      const ln = LANES[v.lane], fx = Math.sin(v.yaw || 0), fz = Math.cos(v.yaw || 0), half = v.len / 2; let tgt = v.cruise;
      if (v.x != null) {
        for (const q of who) { const dx = q.x - v.x, dz = q.z - v.z, f = dx * fx + dz * fz, lat = Math.abs(dx * fz - dz * fx); if (f > -half && lat < 2.4) { const gap = f - half; if (gap < 3.2) { tgt = 0; v.v = Math.min(v.v, gap < 3 ? 0 : v.v); } else if (gap < 12) tgt = Math.min(tgt, (gap - 3) * .7); } }
        for (const c of RINGX) { const dx = c.x - v.x, dz = c.z - v.z, f = dx * fx + dz * fz, lat = Math.abs(dx * fz - dz * fx); if (f < half || f > half + 14 || lat > 4) continue;
          if (who.some(q => Math.hypot(q.x - c.x, q.z - c.z) < 6.5)) tgt = Math.min(tgt, Math.max(0, (f - half - 2.2) * .8)); }
        for (const o of VEH) { if (o === v || o.lane !== v.lane) continue; const gap = ((ln.dir * (o.d - v.d)) % ln.P.L + ln.P.L) % ln.P.L - (v.len + o.len) / 2; if (gap < 3) tgt = 0; else if (gap < 14) tgt = Math.min(tgt, (gap - 3) * .6); }
        if (v.bus) {
          if (v.wait > 0) { v.wait -= dt; tgt = 0; if (v.wait <= 0) v.wait = -1; }
          else STOPD.forEach((sd, k) => { if (k === v.last) return; const ds = ((ln.dir * (sd - v.d)) % ln.P.L + ln.P.L) % ln.P.L; if (ds < 30) { tgt = Math.min(tgt, Math.sqrt(2 * 1.6 * Math.max(0, ds - .2))); if (ds < .6) { v.wait = 5; v.last = k; tgt = 0; v.v = 0; } } });
        }
      }
      v.v += Math.max(-6 * dt, Math.min(2.2 * dt, tgt - v.v)); if (v.v < 0) v.v = 0;
      v.d += ln.dir * v.v * dt; v.spin = (v.spin || 0) + v.v * dt / .36; drawVeh(v);
    }
  }

  // --- dogs for the dog-walkers: geometry from window.makeDogBuilder, baked into instanced parts ---
  const DOGP = (() => {
    try {
      const gm = H.M(0xffffff).gradientMap; let build = null;
      if (window.makeDogBuilder) build = window.makeDogBuilder({ mk: H.mk, SPH: H.SPH, gm });
      const rigs = [];
      const mkRig = ears => {
        if (build) return build({ coat: 'cream', ears, tail: 'wag', mark: 'classic' });
        // fallback: tiny toon dog with the same structure
        const m = c => H.M(c), root = new T.Group(), body = new T.Group(); body.position.set(0, .44, -.22); root.add(body);
        H.mk(H.SPH, m(0xeedfc2), 0, .02, .24, body).scale.set(.25, .24, .43); const neck = new T.Group(); neck.position.set(0, .14, .55); body.add(neck);
        H.mk(H.SPH, m(0xeedfc2), 0, .2, .06, neck).scale.set(.19, .18, .19); H.mk(H.SPH, m(0x2a2224), 0, .17, .32, neck).scale.setScalar(.04);
        [1, -1].forEach(s => { H.mk(H.SPH, m(0x2a2224), s * .085, .23, .2, neck).scale.setScalar(.034); H.mk(H.SPH, m(0xc9ab84), s * .15, ears === 'pointy' ? .38 : .22, .04, neck).scale.set(.045, .13, .09); });
        const tail = new T.Group(); tail.position.set(0, .1, -.16); body.add(tail); H.mk(new T.CylinderGeometry(.03, .045, .3, 8), m(0xeedfc2), 0, .15, 0, tail);
        const legs = [[.13, .46], [-.13, .46], [.13, .02], [-.13, .02]].map(([x, z]) => { const p = new T.Group(); p.position.set(x, -.02, z); body.add(p); H.mk(new T.CylinderGeometry(.055, .045, .36, 8), m(0xeedfc2), 0, -.18, 0, p); return p; });
        return { root, body, neck, tail, legs };
      };
      const A = mkRig('floppy'), Bp = mkRig('pointy'); rigs.push(A, Bp);
      const bakeUnder = (rig, grp, stop) => { // merge meshes below grp (not inside `stop` groups) relative to grp
        rig.root.updateMatrixWorld(true); const inv = new T.Matrix4().copy(grp.matrixWorld).invert(), B = Batch();
        grp.traverse(o => { if (!o.isMesh) return; let p = o, ok = true; while (p && p !== grp) { if (!p.visible || stop.includes(p)) { ok = false; break; } p = p.parent; } if (!ok) return;
          const mm = new T.Matrix4().multiplyMatrices(inv, o.matrixWorld), mt = Array.isArray(o.material) ? o.material[0] : o.material; addGeo(B, o.geometry, mm, (mt && mt.color) || WHITE); });
        return bake(B);
      };
      const mt = H.toon({ vertexColors: true }), N = 4, mkIM = g => { const im = new T.InstancedMesh(g, mt, N); im.instanceMatrix.setUsage(T.DynamicDrawUsage); im.frustumCulled = false; im.castShadow = true; for (let i = 0; i < N; i++) { im.setMatrixAt(i, ZERO); im.setColorAt(i, WHITE); } im.userData.kind = 'life'; scene.add(im); return im; };
      const parts = {
        body: mkIM(bakeUnder(A, A.body, [A.neck, A.tail, ...A.legs])), headA: mkIM(bakeUnder(A, A.neck, [])), headB: mkIM(bakeUnder(Bp, Bp.neck, [])),
        tail: mkIM(bakeUnder(A, A.tail, [])), legF: (() => { const im = new T.InstancedMesh(bakeUnder(A, A.legs[0], []), mt, N * 2); im.instanceMatrix.setUsage(T.DynamicDrawUsage); im.frustumCulled = false; im.castShadow = true; for (let i = 0; i < N * 2; i++) { im.setMatrixAt(i, ZERO); im.setColorAt(i, WHITE); } scene.add(im); return im; })(),
        legB: (() => { const im = new T.InstancedMesh(bakeUnder(A, A.legs[2], []), mt, N * 2); im.instanceMatrix.setUsage(T.DynamicDrawUsage); im.frustumCulled = false; im.castShadow = true; for (let i = 0; i < N * 2; i++) { im.setMatrixAt(i, ZERO); im.setColorAt(i, WHITE); } scene.add(im); return im; })()
      };
      const loc = o => o.matrix.clone();
      A.root.updateMatrixWorld(true);
      return { parts, n: 0, N, bodyM: loc(A.body), neckM: loc(A.neck), tailM: loc(A.tail), legM: A.legs.map(loc), all: [parts.body, parts.headA, parts.headB, parts.tail, parts.legF, parts.legB] };
    } catch (e) { console.warn('city dogs', e); return null; }
  })();
  function addDog(tint, pointy) { if (!DOGP || DOGP.n >= DOGP.N) return null; const i = DOGP.n++, P = DOGP.parts, c = col(tint);
    [P.body, P.tail, pointy ? P.headB : P.headA].forEach(im => im.setColorAt(i, c)); P.legF.setColorAt(i * 2, c); P.legF.setColorAt(i * 2 + 1, c); P.legB.setColorAt(i * 2, c); P.legB.setColorAt(i * 2 + 1, c);
    return { i, pointy, ph: rr() * 6, wag: 0, x: 0, z: 0, hop: 0 }; }
  const _B2 = new T.Matrix4(), _R = new T.Matrix4();
  function drawDog(D, x, z, yaw, spd, time, s) {
    const P = DOGP.parts, i = D.i; D.ph += spd * .016 * 9; D.x = x; D.z = z;
    const hopY = D.hop > 0 ? Math.sin(D.hop * PI) * .25 : 0;
    _R.compose(_P.set(x, hopY, z), _Q.setFromEuler(_E.set(0, yaw, 0, 'YXZ')), _S.set(s, s, s));
    _B2.copy(DOGP.bodyM); _B2.elements[13] += Math.abs(Math.sin(D.ph)) * .03 * Math.min(1, spd); _B2.premultiply(_R); P.body.setMatrixAt(i, _B2);
    _H.copy(DOGP.neckM).multiply(_K.makeRotationX(Math.sin(time * 2 + i) * .08)).premultiply(_B2); (D.pointy ? P.headB : P.headA).setMatrixAt(i, _H);
    _H.copy(DOGP.tailM).multiply(_K.makeRotationFromEuler(_E.set(-.7 - .2, 0, Math.sin(time * (10 + D.wag * 8)) * (.5 + D.wag * .3), 'XYZ'))).premultiply(_B2); P.tail.setMatrixAt(i, _H);
    const a = Math.min(1, spd) * .6;
    for (let k = 0; k < 4; k++) { _H.copy(DOGP.legM[k]).multiply(_K.makeRotationX(Math.sin(D.ph + [0, PI, PI, 0][k]) * a)).premultiply(_B2); (k < 2 ? P.legF : P.legB).setMatrixAt(i * 2 + (k % 2), _H); }
  }

  // --- pedestrians on sidewalk loops ---
  const PEDBLOCKS = [[1, 1], [3, 1], [4, 4], [1, 4], [5, 1], [2, 5], [0, 3], [4, 0], [2, 4]];
  const SKIN = [0xf1c8a8, 0xd9a07a, 0xa8714a, 0x7a4f34, 0xf6d6bd], SHIRT = [0xd8634f, 0x3f7e8a, 0xf3c95a, 0x6f9a4c, 0xa85a7a, 0x9fbfd9, 0xf6efe2, 0x4f6d8a], PANTS = [0x3a3140, 0x4f5d6a, 0x6a5a4a, 0x2f4a5a], HAIR = [0x3a2a22, 0x6a4a2a, 0xd9b870, 0x1e1a1a, 0xb8b0a8];
  const PEDS = [];
  PEDBLOCKS.forEach(([i, j], k) => {
    const P = loop(15.2, .9, bc(i), bc(j)), dir = rr() < .5 ? 1 : -1, hasDog = k % 3 === 0;
    const sc = pick(SHIRT), pc = pick(PANTS), p = { P, dir, d: rr() * P.L, spd: 1 + rr() * .35, ph: rr() * 6, s: .92 + rr() * .14, wait: 0,
      q: [slot(BOXP, sc), slot(BOXP, pc), slot(BOXP, pc), slot(BOXP, sc), slot(BOXP, sc), slot(SPHP, pick(SKIN)), slot(SPHP, pick(HAIR))], dog: null, leash: -1 };
    if (hasDog) { p.dog = addDog(pick([0xffffff, 0xe8b070, 0x9a9aa0, 0xb08060, 0x55555e]), rr() < .5); if (p.dog) { p.leash = slot(BOXP, 0xd8634f); p.spd = .95; } }
    PEDS.push(p);
  });
  function updPeds(dt, time, who) {
    for (const p of PEDS) {
      let pos = onLoop(p.P, p.d), yaw = pos.yaw + (p.dir < 0 ? PI : 0); const fx = Math.sin(yaw), fz = Math.cos(yaw);
      let blocked = false; for (const q of who) { const dx = q.x - pos.x, dz = q.z - pos.z, f = dx * fx + dz * fz; if (f > 0 && f < 1.3 && Math.abs(dx * fz - dz * fx) < .7) blocked = true; }
      if (p.wait > 0) { p.wait -= dt; blocked = true; } else if (rr() < dt * .02) p.wait = 2 + rr() * 3; // pause now and then (window-shopping)
      const v = blocked ? 0 : p.spd; p.d += p.dir * v * dt; if (v) p.ph += dt * v * 5.2;
      pos = onLoop(p.P, p.d); const x = pos.x, z = pos.z, s = p.s, sw = v ? Math.sin(p.ph) * .5 : 0;
      const B = base(x, Math.abs(Math.sin(p.ph)) * .03 * (v ? 1 : 0), z, yaw);
      put(BOXP, p.q[0], B, 0, 1.18 * s, 0, .42 * s, .62 * s, .26 * s);
      sub(B, .1 * s, .87 * s, 0, sw, 0, 0, _H); put(BOXP, p.q[1], _H, 0, -.43 * s, 0, .15 * s, .86 * s, .17 * s);
      sub(B, -.1 * s, .87 * s, 0, -sw, 0, 0, _H); put(BOXP, p.q[2], _H, 0, -.43 * s, 0, .15 * s, .86 * s, .17 * s);
      const armL = p.dog ? -.6 : -sw * .8;
      sub(B, .27 * s, 1.44 * s, 0, armL, 0, .08, _H); put(BOXP, p.q[3], _H, 0, -.3 * s, 0, .11 * s, .6 * s, .12 * s);
      sub(B, -.27 * s, 1.44 * s, 0, sw * .8, 0, -.08, _H); put(BOXP, p.q[4], _H, 0, -.3 * s, 0, .11 * s, .6 * s, .12 * s);
      put(SPHP, p.q[5], B, 0, 1.64 * s, 0, .15 * s, .17 * s, .15 * s); put(SPHP, p.q[6], B, 0, 1.71 * s, -.02 * s, .155 * s, .12 * s, .155 * s);
      if (p.dog && DOGP) {
        const dp = onLoop(p.P, p.d - p.dir * 1.5), dyaw = dp.yaw + (p.dir < 0 ? PI : 0), ox = Math.cos(dyaw) * .55, oz = -Math.sin(dyaw) * .55;
        p.dog.hop = Math.max(0, p.dog.hop - dt * 1.6); p.dog.wag = Math.max(0, p.dog.wag - dt * .3);
        drawDog(p.dog, dp.x + ox, dp.z + oz, dyaw, v / 1.1, time, .85);
        // leash from the hand to the collar
        _V.set(.27 * s, 1.44 * s, 0).applyMatrix4(B); _V.x += Math.sin(yaw) * .35; _V.z += Math.cos(yaw) * .35; _V.y -= .45;
        _V2.set(dp.x + ox + Math.sin(dyaw) * .3, .62 + (p.dog.hop > 0 ? Math.sin(p.dog.hop * PI) * .25 : 0), dp.z + oz + Math.cos(dyaw) * .3);
        const len = _V.distanceTo(_V2); _L.lookAt(_V, _V2, UP); _L.setPosition(_P.addVectors(_V, _V2).multiplyScalar(.5)); _L.scale(_S.set(.025, .025, len)); BOXP.im.setMatrixAt(p.leash, _L);
      }
    }
  }

  // --- cyclists on the park ring ---
  const BIKELANES = [{ P: loop(46 + 2.6, 6), dir: -1 }, { P: loop(46 - 2.6, 4), dir: 1 }];
  const CYC = [];
  [[0, 30], [0, 200], [1, 90], [1, 260]].forEach(([l, d]) => CYC.push({ l, d, v: 0, cr: 3.6 + rr(), ph: rr() * 6, q: [slot(TORP), slot(TORP), slot(BOXP, pick([0xd8634f, 0x3f7e8a, 0xf3c95a, 0x6f9a4c])), slot(BOXP, 0x3a3140), slot(BOXP, 0x3a3140), slot(BOXP, pick(SHIRT)), slot(BOXP, pick(PANTS)), slot(BOXP, pick(PANTS)), slot(BOXP, pick(SKIN)), slot(BOXP, pick(SKIN)), slot(SPHP, pick(SKIN)), slot(SPHP, pick([0xd8634f, 0xf3c95a, 0x3f7e8a, 0xf6efe2]))] }));
  function updCyc(dt, who) {
    for (const c of CYC) {
      const ln = BIKELANES[c.l]; let p = onLoop(ln.P, c.d), yaw = p.yaw + (ln.dir < 0 ? PI : 0); const fx = Math.sin(yaw), fz = Math.cos(yaw); let tgt = c.cr;
      for (const q of who) { const dx = q.x - p.x, dz = q.z - p.z, f = dx * fx + dz * fz; if (f > -.5 && f < 7 && Math.abs(dx * fz - dz * fx) < 1.6) tgt = Math.min(tgt, f < 2.6 ? 0 : (f - 2.5) * .8); }
      c.v += Math.max(-5 * dt, Math.min(1.5 * dt, tgt - c.v)); c.d += ln.dir * c.v * dt; c.ph += c.v * dt * 2.4;
      p = onLoop(ln.P, c.d); yaw = p.yaw + (ln.dir < 0 ? PI : 0);
      const lean = c.v > .5 ? 0 : 0, B = base(p.x, 0, p.z, yaw, 0, lean), q = c.q;
      put(TORP, q[0], B, 0, .34, .52, 1, 1, 1, 0, PI / 2, 0); put(TORP, q[1], B, 0, .34, -.52, 1, 1, 1, 0, PI / 2, 0);
      put(BOXP, q[2], B, 0, .62, 0, .05, .05, 1.0, -.25); put(BOXP, q[3], B, 0, .78, -.18, .05, .5, .05); put(BOXP, q[4], B, 0, 1.02, .44, .52, .04, .04);
      put(BOXP, q[5], B, 0, 1.3, -.05, .36, .56, .24, .38);
      const a = Math.sin(c.ph) * .6; sub(B, .1, 1.02, -.2, -1.1 + a, 0, 0, _H); put(BOXP, q[6], _H, 0, -.36, 0, .13, .72, .14); sub(B, -.1, 1.02, -.2, -1.1 - a, 0, 0, _H); put(BOXP, q[7], _H, 0, -.36, 0, .13, .72, .14);
      sub(B, .2, 1.5, .02, -1.05, 0, 0, _H); put(BOXP, q[8], _H, 0, -.28, 0, .09, .56, .1); sub(B, -.2, 1.5, .02, -1.05, 0, 0, _H); put(BOXP, q[9], _H, 0, -.28, 0, .09, .56, .1);
      put(SPHP, q[10], B, 0, 1.7, .14, .14, .16, .14); put(SPHP, q[11], B, 0, 1.78, .12, .16, .1, .18);
    }
  }

  // --- birds: perch on roofs/hedges, peck, flutter off when you come close ---
  const BIRDS = [];
  (() => { const near = PERCH.filter(p => Math.max(Math.abs(p.x), Math.abs(p.z)) < 80); for (let k = 0; k < 10 && near.length; k++) BIRDS.push(near.splice((rr() * near.length) | 0, 1)[0]); HEDGEP.slice(0, 5).forEach(p => BIRDS.push(p)); })();
  BIRDS.forEach((b, k) => { const c = pick([0x8a8f98, 0xa07a5a, 0x9a9aa0, 0x6f7a88]); Object.assign(b, { hx: b.x, hy: b.y, hz: b.z, yaw: rr() * 6, ph: rr() * 9, st: 'idle', t: 0, nf: 6 + rr() * 20,
    q: [slot(SPHP, c), slot(SPHP, c), slot(BOXP, 0xe0a040), slot(BOXP, shade0(c)), slot(BOXP, shade0(c)), slot(BOXP, c)] }); });
  function shade0(c) { const q = new T.Color(c); q.multiplyScalar(.8); return q.getHex(); }
  function updBirds(dt, time, who) {
    for (const b of BIRDS) {
      b.t += dt; let flap = 0;
      if (b.st === 'idle') {
        if (who.some(q => Math.hypot(q.x - b.hx, q.z - b.hz) < 4.5) || b.t > b.nf) { b.st = 'fly'; b.t = 0; b.dur = 5 + rr() * 4; b.ang = rr() * 6; b.cr = 4 + rr() * 4; }
        b.x = b.hx; b.y = b.hy; b.z = b.hz; if (Math.sin(time * 1.3 + b.ph) > .97) b.yaw += dt * 6;
      } else {
        const u = b.t / b.dur, rise = Math.sin(Math.min(1, u) * PI) * (5 + b.cr * .4), a = b.ang + u * PI * 2;
        b.x = b.hx + (Math.cos(a) - Math.cos(b.ang)) * b.cr; b.z = b.hz + (Math.sin(a) - Math.sin(b.ang)) * b.cr; b.y = b.hy + rise; b.yaw = Math.atan2(-Math.sin(a), Math.cos(a)); flap = Math.sin(time * 28) * .9;
        if (u >= 1) { b.st = 'idle'; b.t = 0; b.nf = 12 + rr() * 30; }
      }
      const peck = b.st === 'idle' && Math.sin(time * 3 + b.ph) > .6 ? .45 : 0;
      const B = base(b.x, b.y, b.z, b.yaw), q = b.q;
      put(SPHP, q[0], B, 0, .08, 0, .075, .07, .12); put(SPHP, q[1], B, 0, .15 - peck * .06, .09 + peck * .03, .055, .055, .055); put(BOXP, q[2], B, 0, .145 - peck * .07, .15 + peck * .03, .02, .02, .05);
      put(BOXP, q[3], B, .08, .1, -.01, .14, .015, .09, 0, 0, b.st === 'idle' ? .1 : flap); put(BOXP, q[4], B, -.08, .1, -.01, .14, .015, .09, 0, 0, b.st === 'idle' ? -.1 : -flap);
      put(BOXP, q[5], B, 0, .09, -.14, .06, .015, .09, -.3);
    }
  }

  // --- cats on windowsills ---
  CATS.forEach(c => { c.q = [slot(SPHP, c.c), slot(SPHP, c.c), slot(BOXP, c.c), slot(BOXP, c.c), slot(BOXP, c.c), slot(BOXP, c.c), slot(SPHP, 0x2a2a22), slot(SPHP, 0x2a2a22)]; c.pet = 0; });
  function updCats(dt, time, who) {
    const pl = who[0];
    for (const c of CATS) {
      let want = 0; if (pl && Math.hypot(pl.x - c.x, pl.z - c.z) < 10) { const a = Math.atan2(pl.x - c.x, pl.z - c.z) - c.yaw; want = Math.max(-1.1, Math.min(1.1, Math.atan2(Math.sin(a), Math.cos(a)))); }
      c.hy += (want - c.hy) * Math.min(1, dt * 3); c.pet = Math.max(0, c.pet - dt);
      const B = base(c.x, c.y, c.z, c.yaw), q = c.q, sw = Math.sin(time * 1.6 + c.ph);
      put(SPHP, q[0], B, 0, .16, -.02, .13, .17, .12);
      sub(B, 0, .34, .04, c.pet > 0 ? -.3 : 0, c.hy, 0, _H); put(SPHP, q[1], _H, 0, 0, 0, .1, .09, .09);
      put(BOXP, q[2], _H, .055, .08, 0, .045, .06, .02, 0, 0, -.4); put(BOXP, q[3], _H, -.055, .08, 0, .045, .06, .02, 0, 0, .4);
      put(SPHP, q[6], _H, .035, .02, .085, .014, .016, .01); put(SPHP, q[7], _H, -.035, .02, .085, .014, .016, .01);
      sub(B, 0, .05, -.12, 0, 0, sw * .5, _H); put(BOXP, q[4], _H, 0, 0, -.1, .035, .035, .22); sub(_H, 0, 0, -.2, -.9, 0, sw * .4, _K); put(BOXP, q[5], _K, 0, .07, 0, .03, .16, .03);
    }
  }

  // --- laundry, flag, ducks, clock hands ---
  const CL = CLOTHS.slice(0, CLOTHP.max - 1).map(c => Object.assign(c, { i: slot(CLOTHP, c.c) }));
  const FLAGI = FLAG ? slot(CLOTHP, 0x3f7e8a) : -1;
  const DK = DUCKS.map(d => Object.assign(d, { q: [slot(SPHP, 0xf6efe2), slot(SPHP, 0x5f8f6b), slot(BOXP, 0xe0a040)] }));
  const HANDS = CLOCKS.map(c => Object.assign(c, { h: slot(BOXP, 0x3a3140), m: slot(BOXP, 0x3a3140) }));
  function updSmall(dt, time) {
    for (const c of CL) { const B = base(c.x, c.y, c.z, c.yaw); put(CLOTHP, c.i, B, 0, 0, 0, c.w, c.h, 1, Math.sin(time * 2.3 + c.ph) * .35 + Math.sin(time * 5.1 + c.ph * 2) * .1); }
    if (FLAG && FLAGI >= 0) { const B = base(FLAG.x, FLAG.y, FLAG.z, .4 + Math.sin(time * 1.7) * .35); put(CLOTHP, FLAGI, B, .05, 0, 0, .9, 1.4, 1, Math.sin(time * 4.3) * .12, 0, PI / 2); }
    for (const d of DK) { d.t += dt; const L = d.x1 - d.x0, u = (d.t * .35) % (2 * L), fw = u < L, x = fw ? d.x0 + u : d.x1 - (u - L), yaw = fw ? PI / 2 : -PI / 2, bob = Math.sin(d.t * 3) * .015;
      const B = base(x, .1 + bob, d.z + Math.sin(d.t * .7) * .3, yaw); put(SPHP, d.q[0], B, 0, .08, 0, .13, .09, .2); put(SPHP, d.q[1], B, 0, .2, .13, .07, .07, .07); put(BOXP, d.q[2], B, 0, .19, .21, .05, .02, .07); }
    if (HANDS.length) { const t = new Date(), mi = t.getMinutes() + t.getSeconds() / 60, hr = (t.getHours() % 12) + mi / 60;
      for (const c of HANDS) { const B = base(c.x, c.y, c.z, c.yaw); sub(B, 0, 0, 0, 0, 0, -hr / 12 * PI * 2, _H); put(BOXP, c.h, _H, 0, .4, .02, .13, .85, .05); sub(B, 0, 0, 0, 0, 0, -mi / 60 * PI * 2, _H); put(BOXP, c.m, _H, 0, .6, .05, .08, 1.25, .04); } }
    if (WATERM.map) { WATERM.map.offset.x = (time * .03) % 1; WATERM.map.offset.y = Math.sin(time * .4) * .05; }
  }

  // clicks: pat a cat or say hi to a walker's dog
  function hookPicks(g) {
    if (!g || !g.onPick) return;
    g.onPick(ray => {
      const R = ray.ray;
      for (const c of CATS) { _V.set(c.x, c.y + .3, c.z); if (R.distanceToPoint(_V) < .4 && R.origin.distanceTo(_V) < 14) { c.pet = 1.2; try { g.toast(pick(['Mrrp! The cat blinks slowly at you.', 'The cat purrs and kneads the windowsill.', 'The cat pretends not to notice you. Then it does.'])); g.emit('heart', _V.clone().add(new T.Vector3(0, .25, 0)), 2, { size: .14 }); } catch (e) { } return true; } }
      for (const p of PEDS) { if (!p.dog) continue; _V.set(p.dog.x, .5, p.dog.z); if (R.distanceToPoint(_V) < .55 && R.origin.distanceTo(_V) < 14) { p.dog.hop = 1; p.dog.wag = 3; p.wait = 2.5; try { g.toast(pick(['The dog wags at you and your pup!', 'A friendly sniff-hello.', '"Say hi, Biscuit!"'])); g.emit('heart', _V.clone().add(new T.Vector3(0, .4, 0)), 2, { size: .14 }); } catch (e) { } return true; } }
      return false;
    });
  }

  const ALLP = [BOXP, SPHP, CYLP, TORP, CLOTHP];
  const WHO = [];
  function update(dt, time) {
    dt = Math.min(dt || .016, .1); time = time || 0; WHO.length = 0;
    try { if (GG) { const p = GG.player; if (p) WHO.push(p); const d = GG.dogPos && GG.dogPos(); if (d) WHO.push(d); } } catch (e) { }
    updVeh(dt, WHO); updCyc(dt, WHO); updPeds(dt, time, WHO); updBirds(dt, time, WHO); updCats(dt, time, WHO); updSmall(dt, time);
    for (const P of ALLP) P.im.instanceMatrix.needsUpdate = true;
    if (DOGP) DOGP.all.forEach(im => im.instanceMatrix.needsUpdate = true);
  }
  ALLP.forEach(P => { if (P.im.instanceColor) P.im.instanceColor.needsUpdate = true; });
  if (DOGP) DOGP.all.forEach(im => { if (im.instanceColor) im.instanceColor.needsUpdate = true; });
  try { update(.016, 0); } catch (e) { console.warn('city life', e); }

  return { boxes, circles, buildings, homeDoor: { x: -30, z: 54.6 }, spawn: { x: -30, z: 51.5, yaw: Math.PI }, reserved: RES, update };
};
