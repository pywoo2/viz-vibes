/* nav.js — grid pathfinding for the dog. Defines window.Nav.
   Nav.build(boxes, circles, lim, opts)  rasterise obstacles into an occupancy grid
   Nav.clear(ax,az,bx,bz)                straight segment free? (grid DDA)
   Nav.path(ax,az,bx,bz)                 A* + string-pulling → [{x,z},...] ending at (or near) the goal
   Nav.free(x,z) / Nav.nearestFree(x,z)
   Nav.makeFollower()                    per-agent helper: f.target(x,z); f.next(px,pz,dt) → point to steer at
   Grid cells hold bit 1 = "soft" (obstacle inflated by dog radius + margin) and bit 2 = "core"
   (obstacle inflated only by a tiny epsilon). Soft cells are tolerated at the very start and very end of a
   segment, so a dog pressed against a wall (collideXZ parks it inside the margin) or a toy lying next to a
   wall don't count as blocked; core cells always block. */
(function (root) {
  'use strict';
  const SQRT2 = Math.SQRT2;
  const N = {
    ready: false, cs: 0.5, weight: 1.3, // weight: A* heuristic inflation (1 = optimal; 1.3 ≈ 3-5x fewer expansions, paths within a few % after string-pulling) W: 0, ox: 0, lim: 135, grid: null,
    stats: { buildMs: 0, ms: 0, exp: 0, found: false, partial: false },
  };
  // A* scratch (allocated in build)
  let gS = null, par = null, seen = null, closed = null, stamp = 0;
  let hId = new Int32Array(1 << 16), hF = new Float64Array(1 << 16), hN = 0;

  /* ---------------- build ---------------- */
  N.build = function (boxes, circles, lim, opts) {
    const t0 = now(); opts = opts || {};
    const cs = opts.cell || 0.5, r = opts.r != null ? opts.r : 0.35, margin = opts.margin != null ? opts.margin : 0.12;
    const R = r + margin, CR = opts.core != null ? opts.core : 0.1, minH = opts.minH != null ? opts.minH : 0.25;
    lim = lim || 135;
    const ox = -lim - 1, W = Math.ceil((2 * lim + 2) / cs), grid = new Uint8Array(W * W);
    N.cs = cs; N.W = W; N.ox = ox; N.lim = lim; N.grid = grid; N.R = R;
    const lo = v => Math.max(0, Math.ceil((v - ox) / cs - 0.5)), hi = v => Math.min(W - 1, Math.floor((v - ox) / cs - 0.5));
    function rect(x0, x1, z0, z1, bit) {
      const i0 = lo(x0), i1 = hi(x1), j0 = lo(z0), j1 = hi(z1);
      for (let j = j0; j <= j1; j++) { const row = j * W; for (let i = i0; i <= i1; i++) grid[row + i] |= bit; }
    }
    function disc(cx, cz, rad, bit) {
      const i0 = lo(cx - rad), i1 = hi(cx + rad), j0 = lo(cz - rad), j1 = hi(cz + rad), r2 = rad * rad;
      for (let j = j0; j <= j1; j++) {
        const dz = ox + (j + 0.5) * cs - cz, row = j * W, dz2 = dz * dz;
        for (let i = i0; i <= i1; i++) { const dx = ox + (i + 0.5) * cs - cx; if (dx * dx + dz2 <= r2) grid[row + i] |= bit; }
      }
    }
    for (const b of boxes || []) {
      if (!b || (b.h != null && b.h < minH)) continue;
      rect(b.minX - R, b.maxX + R, b.minZ - R, b.maxZ + R, 1);
      rect(b.minX - CR, b.maxX + CR, b.minZ - CR, b.maxZ + CR, 3);
    }
    for (const c of circles || []) { if (!c) continue; disc(c.x, c.z, c.r + R, 1); disc(c.x, c.z, c.r + CR, 3); }
    // outside the world limit = core
    const e0 = lo(-lim), e1 = hi(lim);
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) if (i < e0 || i > e1 || j < e0 || j > e1) grid[j * W + i] = 3;
    const n = W * W;
    // connected components of free cells (8-connected, no corner cutting — same rule as A*), so unreachable
    // goals can be redirected to the nearest reachable cell instead of exhausting the expansion cap
    const comp = new Int32Array(n), q = new Int32Array(n); let nc = 0;
    for (let c0 = 0; c0 < n; c0++) {
      if (grid[c0] || comp[c0]) continue;
      nc++; let qh = 0, qt = 0; q[qt++] = c0; comp[c0] = nc;
      while (qh < qt) {
        const c = q[qh++], x = c % W, z = (c / W) | 0;
        const L = x > 0 && !grid[c - 1], Rt = x < W - 1 && !grid[c + 1], U = z > 0 && !grid[c - W], D = z < W - 1 && !grid[c + W];
        if (L && !comp[c - 1]) { comp[c - 1] = nc; q[qt++] = c - 1; }
        if (Rt && !comp[c + 1]) { comp[c + 1] = nc; q[qt++] = c + 1; }
        if (U && !comp[c - W]) { comp[c - W] = nc; q[qt++] = c - W; }
        if (D && !comp[c + W]) { comp[c + W] = nc; q[qt++] = c + W; }
        if (L && U && !grid[c - W - 1] && !comp[c - W - 1]) { comp[c - W - 1] = nc; q[qt++] = c - W - 1; }
        if (Rt && U && !grid[c - W + 1] && !comp[c - W + 1]) { comp[c - W + 1] = nc; q[qt++] = c - W + 1; }
        if (L && D && !grid[c + W - 1] && !comp[c + W - 1]) { comp[c + W - 1] = nc; q[qt++] = c + W - 1; }
        if (Rt && D && !grid[c + W + 1] && !comp[c + W + 1]) { comp[c + W + 1] = nc; q[qt++] = c + W + 1; }
      }
    }
    N.comp = comp; N.ncomp = nc;
    gS = new Float32Array(n); par = new Int32Array(n); seen = new Uint32Array(n); closed = new Uint32Array(n); stamp = 0;
    N.ready = true;
    N.stats.buildMs = now() - t0;
    return N;
  };

  /* ---------------- helpers ---------------- */
  function now() { return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now(); }
  const ci = x => { const i = Math.floor((x - N.ox) / N.cs); return i < 0 ? 0 : i >= N.W ? N.W - 1 : i; };
  const cellOf = (x, z) => ci(z) * N.W + ci(x);
  const cx = c => N.ox + (c % N.W + 0.5) * N.cs, cz = c => N.ox + (((c / N.W) | 0) + 0.5) * N.cs;

  N.free = function (x, z) { return !N.ready || N.grid[cellOf(x, z)] === 0; };
  N.blockedHard = function (x, z) { return N.ready && (N.grid[cellOf(x, z)] & 2) !== 0; };

  function nearestFreeCell(x, z, maxCells, comp) {
    const W = N.W, g = N.grid, cs = N.cs, i0 = ci(x), j0 = ci(z);
    if (g[j0 * W + i0] === 0 && (!comp || N.comp[j0 * W + i0] === comp)) return j0 * W + i0;
    maxCells = maxCells || Math.ceil(30 / cs); if (comp) maxCells = W;
    let best = -1, bd = Infinity;
    const test = (i, j) => {
      if (i < 0 || j < 0 || i >= W || j >= W) return; const c = j * W + i; if (g[c] || (comp && N.comp[c] !== comp)) return;
      const dx = N.ox + (i + 0.5) * cs - x, dz = N.ox + (j + 0.5) * cs - z, d = dx * dx + dz * dz;
      if (d < bd) { bd = d; best = c; }
    };
    for (let k = 1; k <= maxCells; k++) {
      for (let i = i0 - k; i <= i0 + k; i++) { test(i, j0 - k); test(i, j0 + k); }
      for (let j = j0 - k + 1; j <= j0 + k - 1; j++) { test(i0 - k, j); test(i0 + k, j); }
      if (best >= 0 && (k - 1) * cs > Math.sqrt(bd)) break;
    }
    return best;
  }
  N.nearestFree = function (x, z) {
    if (!N.ready || N.free(x, z)) return { x, z };
    const c = nearestFreeCell(x, z); return c < 0 ? { x, z } : { x: cx(c), z: cz(c) };
  };

  /* ---------------- line of sight (Amanatides–Woo DDA) ---------------- */
  N.clear = function (ax, az, bx, bz) {
    if (!N.ready) return true;
    const W = N.W, g = N.grid, cs = N.cs, ox = N.ox;
    const x = (ax - ox) / cs, z = (az - ox) / cs, ex = (bx - ox) / cs, ez = (bz - ox) / cs;
    let ix = ci(ax), iz = ci(az); const jx = ci(bx), jz = ci(bz);
    const dx = ex - x, dz = ez - z, sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
    const tdx = dx !== 0 ? Math.abs(1 / dx) : Infinity, tdz = dz !== 0 ? Math.abs(1 / dz) : Infinity;
    let tmx = dx > 0 ? (ix + 1 - x) * tdx : dx < 0 ? (x - ix) * tdx : Infinity;
    let tmz = dz > 0 ? (iz + 1 - z) * tdz : dz < 0 ? (z - iz) * tdz : Infinity;
    let n = Math.abs(jx - ix) + Math.abs(jz - iz);
    let phase = 0, softRun = false; // phase 0: leading soft run allowed; 1: in free space
    for (let k = 0; k <= n; k++) {
      const v = g[iz * W + ix];
      if (k > 0) {
        if (v & 2) return false;
        if (v === 0) { if (softRun) return false; phase = 1; }
        else if (phase === 1) softRun = true; // soft after free: OK only if it runs to the end
      } else if (v === 0) phase = 1;
      if (k === n) break;
      if (tmx < tmz) { ix += sx; tmx += tdx; } else { iz += sz; tmz += tdz; }
      if (ix < 0 || iz < 0 || ix >= W || iz >= W) return false;
    }
    return true;
  };

  /* ---------------- binary heap ---------------- */
  function hPush(id, f) {
    if (hN >= hId.length) { const a = new Int32Array(hId.length * 2); a.set(hId); hId = a; const b = new Float64Array(hF.length * 2); b.set(hF); hF = b; }
    let i = hN++;
    while (i > 0) { const p = (i - 1) >> 1; if (hF[p] <= f) break; hId[i] = hId[p]; hF[i] = hF[p]; i = p; }
    hId[i] = id; hF[i] = f;
  }
  function hPop() {
    const top = hId[0], lid = hId[--hN], lf = hF[hN];
    let i = 0;
    for (;;) {
      let c = 2 * i + 1; if (c >= hN) break;
      if (c + 1 < hN && hF[c + 1] < hF[c]) c++;
      if (hF[c] >= lf) break;
      hId[i] = hId[c]; hF[i] = hF[c]; i = c;
    }
    hId[i] = lid; hF[i] = lf;
    return top;
  }

  /* ---------------- A* ---------------- */
  // opts: {maxExp=40000, w=Nav.weight}. Goals in another connected component are redirected to the nearest reachable cell.
  N.path = function (ax, az, bx, bz, opts) {
    const t0 = now(); opts = opts || {};
    const st = N.stats; st.exp = 0; st.found = false; st.partial = false;
    if (!N.ready) return [{ x: bx, z: bz }];
    const W = N.W, g = N.grid, maxExp = opts.maxExp || 40000, wH = opts.w || N.weight;
    // start
    const s0 = cellOf(ax, az); let s = s0;
    if (g[s]) { const f = nearestFreeCell(ax, az); if (f < 0) { st.ms = now() - t0; return [{ x: bx, z: bz }]; } s = f; }
    // goal
    const gRaw = cellOf(bx, bz), sc = N.comp[s], reach = g[gRaw] === 0 && N.comp[gRaw] === sc;
    const goalFree = reach, goalHard = !reach && ((g[gRaw] & 2) !== 0 || N.comp[nearestFreeCell(bx, bz)] !== sc);
    let goal = gRaw;
    if (!reach) { const f = nearestFreeCell(bx, bz, 0, sc); goal = f < 0 ? s : f; }
    const gx = goal % W, gz = (goal / W) | 0;
    const H = c => { const dx = Math.abs(c % W - gx), dz = Math.abs(((c / W) | 0) - gz); return (dx > dz ? dx + (SQRT2 - 1) * dz : dz + (SQRT2 - 1) * dx) * wH; };

    if (++stamp >= 0xfffffff0) { seen.fill(0); closed.fill(0); stamp = 1; }
    hN = 0; gS[s] = 0; par[s] = -1; seen[s] = stamp; hPush(s, H(s));
    let end = -1, best = s, bestH = H(s), exp = 0;
    while (hN > 0) {
      const c = hPop();
      if (closed[c] === stamp) continue;
      closed[c] = stamp;
      if (c === goal) { end = c; break; }
      if (++exp > maxExp) break;
      const hc = H(c); if (hc < bestH) { bestH = hc; best = c; }
      const x = c % W, z = (c / W) | 0, gc = gS[c];
      const L = x > 0 && g[c - 1] === 0, Rt = x < W - 1 && g[c + 1] === 0, U = z > 0 && g[c - W] === 0, D = z < W - 1 && g[c + W] === 0;
      if (L) relax(c - 1, gc + 1, c);
      if (Rt) relax(c + 1, gc + 1, c);
      if (U) relax(c - W, gc + 1, c);
      if (D) relax(c + W, gc + 1, c);
      if (L && U && g[c - W - 1] === 0) relax(c - W - 1, gc + SQRT2, c);
      if (Rt && U && g[c - W + 1] === 0) relax(c - W + 1, gc + SQRT2, c);
      if (L && D && g[c + W - 1] === 0) relax(c + W - 1, gc + SQRT2, c);
      if (Rt && D && g[c + W + 1] === 0) relax(c + W + 1, gc + SQRT2, c);
    }
    function relax(n, ng, from) {
      if (closed[n] === stamp) return;
      if (seen[n] !== stamp || ng < gS[n]) { seen[n] = stamp; gS[n] = ng; par[n] = from; hPush(n, ng + H(n)); }
    }
    st.exp = exp; st.found = end >= 0; st.partial = end < 0;
    if (end < 0) end = best;
    // reconstruct
    const cells = []; for (let c = end; c !== -1; c = par[c]) cells.push(c);
    cells.reverse();
    const pts = [{ x: ax, z: az }];
    for (let k = s === s0 ? 1 : 0; k < cells.length; k++) pts.push({ x: cx(cells[k]), z: cz(cells[k]) });
    if (st.found) {
      if (goalFree) { if (pts.length > 1) pts[pts.length - 1] = { x: bx, z: bz }; else pts.push({ x: bx, z: bz }); }
      else if (!goalHard) pts.push({ x: bx, z: bz });       // goal in margin only: reachable, finish on it
      else if (pts.length === 1) pts.push({ x: cx(goal), z: cz(goal) });
    } else if (pts.length === 1) pts.push({ x: cx(end), z: cz(end) });
    const out = smooth(pts);
    st.ms = now() - t0;
    return out;
  };

  // string-pull: from each anchor, extend as far as the straight line stays clear. Output excludes the start.
  function smooth(p) {
    const out = []; let a = 0;
    while (a < p.length - 1) {
      let k = a + 1;
      // gallop then back off for speed on long straight runs
      let step = 1;
      while (k + step < p.length && N.clear(p[a].x, p[a].z, p[k + step].x, p[k + step].z)) { k += step; step *= 2; }
      while (step > 1) { step >>= 1; if (k + step < p.length && N.clear(p[a].x, p[a].z, p[k + step].x, p[k + step].z)) k += step; }
      out.push(p[k]); a = k;
    }
    return out;
  }

  /* ---------------- follower ---------------- */
  // f.target(x,z); f.next(px,pz,dt) → {x,z}; f.reset(); f.mode ('direct'|'path'); f.path, f.i
  N.makeFollower = function (o) {
    o = o || {};
    const REPLAN_D = o.replanDist || 1.5, REPLAN_T = o.replanTime || 0.7, ADV = o.advance || 0.6, LEAD = o.lead || 1.3;
    const f = {
      tx: 0, tz: 0, mode: 'direct', path: null, i: 0,
      gx: 0, gz: 0, age: 0, chk: 0, direct: true, cx: 1e9, cz: 1e9, noDirect: 0, sx: 0, sz: 0, sT: 0, last: 0, stuck: false,
      out: { x: 0, z: 0 },
    };
    f.target = function (x, z) { f.tx = x; f.tz = z; };
    f.reset = function () { f.path = null; f.mode = 'direct'; f.chk = 0; f.noDirect = 0; f.sT = -1; f.stuck = false; };
    f.reset();
    function plan(px, pz) { f.path = N.path(px, pz, f.tx, f.tz); f.i = 0; f.gx = f.tx; f.gz = f.tz; f.age = 0; f.mode = 'path'; }
    f.next = function (px, pz, dt) {
      const out = f.out; out.x = f.tx; out.z = f.tz;
      if (!N.ready) return out;
      const t = now(); if (t - f.last > 500) f.sT = -1; f.last = t; // not called for a while → restart stuck sampling
      const dT = Math.hypot(f.tx - px, f.tz - pz);
      // stuck detection: moved < 0.2 m in 1 s while still away from the target
      let stuck = false;
      if (f.sT < 0) { f.sT = 0; f.sx = px; f.sz = pz; }
      else if ((f.sT += dt) >= 1) {
        stuck = dT > 0.8 && Math.hypot(px - f.sx, pz - f.sz) < 0.2;
        f.sT = 0; f.sx = px; f.sz = pz;
      }
      f.stuck = stuck;
      if (stuck) f.noDirect = 1.5;
      if (f.noDirect > 0) f.noDirect -= dt;
      // direct steering if the straight line is clear (re-checked every 0.12 s or when target moves)
      if (f.noDirect <= 0) {
        f.chk -= dt;
        if (f.chk <= 0 || Math.abs(f.tx - f.cx) + Math.abs(f.tz - f.cz) > 0.5) { f.direct = N.clear(px, pz, f.tx, f.tz); f.chk = 0.12; f.cx = f.tx; f.cz = f.tz; }
        if (f.direct) { f.mode = 'direct'; f.path = null; return out; }
      }
      // path mode
      f.age += dt;
      const moved = Math.hypot(f.tx - f.gx, f.tz - f.gz);
      if (!f.path || stuck || moved > REPLAN_D ||
          (f.age > REPLAN_T && (moved > 0.25 || !N.clear(px, pz, f.path[f.i].x, f.path[f.i].z)))) {
        plan(px, pz);
        if (stuck && f.path.length > 1 && Math.hypot(f.path[0].x - px, f.path[0].z - pz) < 1) f.i = 1; // nudge past the snag
      }
      const P = f.path; if (!P || !P.length) return out;
      // advance: reached waypoint, or next one already visible (one LOS test per frame)
      while (f.i < P.length - 1 && Math.hypot(P[f.i].x - px, P[f.i].z - pz) < ADV) f.i++;
      if (f.i < P.length - 1 && N.clear(px, pz, P[f.i + 1].x, P[f.i + 1].z)) f.i++;
      const w = P[f.i], last = f.i === P.length - 1;
      if (last && Math.hypot(w.x - f.tx, w.z - f.tz) < 0.05) { out.x = f.tx; out.z = f.tz; return out; }
      if (last && Math.hypot(w.x - px, w.z - pz) < ADV) { out.x = f.tx; out.z = f.tz; return out; } // goal blocked: press toward it
      // intermediate waypoint: push the aim point out to LEAD metres so steer() doesn't brake at corners
      const dx = w.x - px, dz = w.z - pz, d = Math.hypot(dx, dz);
      if (d > 1e-3 && d < LEAD) { out.x = px + dx / d * LEAD; out.z = pz + dz / d * LEAD; }
      else { out.x = w.x; out.z = w.z; }
      return out;
    };
    return f;
  };

  root.Nav = N;
  if (typeof module !== 'undefined' && module.exports) module.exports = N;
})(typeof window !== 'undefined' ? window : globalThis);
