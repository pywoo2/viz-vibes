/* pal.js: the unlockable second dog ("pal"). Defines only window.createPal(K). */
window.createPal = function (K) {
  const {buildDog, P0, POSE, angDiff, clamp, lerp, rand, TAU, emit, sfx, collide} = K;
  const SCALE = .82, IDLEISH = ['idle', 'sit', 'lie', 'follow', 'wait'];
  const tv = new THREE.Vector3(), up3 = new THREE.Vector3(0, .3, 0);
  const pal = {
    root: null, dog: null, x: 0, z: 0, y: 0, vy: 0, yaw: 0, spd: 0,
    state: 'stray', st: 0, data: {}, mode: 'stray', wantsPlay: false, booping: false,
    phase: 0, blink: 3, steered: false, playT: rand(10, 25), wanderT: rand(3, 6), strayT: rand(4, 8),
    side: Math.random() < .5 ? 1 : -1, pantT: 0, barkCd: 0, ax: 0, az: 0, cur: P0(),
  };
  const setS = (s, data = {}) => { pal.state = s; pal.st = 0; pal.data = data };
  const headPos = () => pal.dog.head.getWorldPosition(tv).add(up3);

  function attach(scene) { if (pal.root && scene) scene.add(pal.root) }
  function build(coat, ears) {
    const parent = pal.root && pal.root.parent;
    if (pal.root && parent) parent.remove(pal.root);
    pal.dog = buildDog(coat, ears); pal.root = pal.dog.root; pal.root.scale.multiplyScalar(SCALE);
    pal.root.position.set(pal.x, pal.y, pal.z); pal.root.rotation.y = pal.yaw;
    pal.cur = P0(); if (parent) parent.add(pal.root);
  }
  pal.spawn = (scene, x, z, coat, ears) => {
    pal.x = pal.ax = x; pal.z = pal.az = z; pal.y = pal.vy = pal.spd = 0;
    build(coat, ears); attach(scene); setS(pal.mode === 'stray' ? 'stray' : 'follow'); return pal;
  };
  pal.rebuild = (coat, ears) => build(coat, ears);
  pal.moveTo = (scene, x, z) => {
    pal.x = x; pal.z = z; pal.y = pal.vy = pal.spd = 0; attach(scene);
    if (pal.root) pal.root.position.set(x, 0, z);
    setS(pal.mode === 'stray' ? 'stray' : 'follow');
  };
  pal.remove = () => { if (pal.root && pal.root.parent) pal.root.parent.remove(pal.root) };
  pal.hit = ray => !!(pal.root && pal.root.parent && ray.intersectObject(pal.root, true).length);
  pal.say = () => { if (pal.barkCd <= 0) { sfx('bark'); pal.barkCd = 1.2 } };
  pal.pet = () => {
    if (!pal.dog) return; const was = pal.state;
    if (was !== 'pet') { setS('pet', {back: was}); emit('heart', headPos(), 2, {size: .16, g: 0, up: .5, life: 1.3}) }
    else pal.st = Math.min(pal.st, .3);
  };
  pal.celebrate = () => { setS('excited', {dur: 2}); pal.say(); if (pal.dog) emit('heart', headPos(), 4, {size: .18, up: .7, life: 1.5}) };

  function steer(tx, tz, spd, dt) {
    const dx = tx - pal.x, dz = tz - pal.z, dist = Math.hypot(dx, dz); if (dist < 1e-3) return 0;
    const df = angDiff(pal.yaw, Math.atan2(dx, dz)), tr = (pal.y > 0 ? 2.5 : spd > 4 ? 7 : 5) * dt;
    pal.yaw += clamp(df, -tr, tr);
    let s = spd * (.25 + .75 * clamp(Math.cos(df), 0, 1)); if (dist < 1.2) s *= clamp(dist / 1.2, .3, 1);
    pal.spd = lerp(pal.spd, s, 1 - Math.exp(-dt * (pal.y > 0 ? 1 : 6))); pal.steered = true; return dist;
  }
  const faceTo = (x, z, dt, r = 5) => { pal.yaw += clamp(angDiff(pal.yaw, Math.atan2(x - pal.x, z - pal.z)), -r * dt, r * dt) };
  const hop = (v = 2.4) => { if (pal.y === 0) pal.vy = v };
  const tick = (rate) => ((pal.st * rate) | 0) !== (((pal.st - pal._dt) * rate) | 0);

  // play-bow pose: front down, rear up, front legs splayed forward
  function bowPose(t) { t.by = .38; t.bp = .35; t.l = [-1.1, -1.1, -.35, -.35]; t.np = -.35; t.hp = -.1; t.ear = .5; t.wag = 1.3; t.wsp = 20; t.tng = 1 }

  function updStray(dt, ctx, t, L) {
    const pl = ctx.player, dp = Math.hypot(pl.x - pal.x, pl.z - pal.z);
    t.ear = -.6; t.wag = .06; t.tl = 1.1; t.by = .4;
    if (dp < 4 && pal.state !== 'peek' && pal.state !== 'pet') {
      // back away a little from the player, but stay near the fountain spot
      let bx = pal.x + (pal.x - pl.x) / (dp || 1) * 1.1, bz = pal.z + (pal.z - pl.z) / (dp || 1) * 1.1;
      const ox = bx - pal.ax, oz = bz - pal.az, od = Math.hypot(ox, oz);
      if (od > 1.8) { bx = pal.ax + ox / od * 1.8; bz = pal.az + oz / od * 1.8 }
      setS('peek', {bx, bz});
    }
    const dd = pal.data;
    switch (pal.state) {
      case 'peek':
        if (pal.st < .9) steer(dd.bx, dd.bz, 1.6, dt);
        else {
          faceTo(pl.x, pl.z, dt, 3); POSE.sit(t); t.ear = -.75; t.hp = .3; t.by = .2;
          const peeking = Math.sin(pal.st * 1.3) > -.2; L.x = peeking ? pl.x : pal.x + Math.sin(pal.yaw + 1.2) * 3; L.z = peeking ? pl.z : pal.z + Math.cos(pal.yaw + 1.2) * 3;
          t.ht = peeking && Math.sin(pal.st * .7) > .5 ? .35 : 0; t.eye = peeking ? 1 : .7;
        }
        if (dp > 4.6 && pal.st > 1.5) setS('stray');
        break;
      case 'scratch': POSE.sit(t); t.l[3] = -1.3 + Math.sin(pal.st * 32) * .35; t.ht = .35; t.eye = .4; t.ny = .3; if (pal.st > 1.8) setS('stray'); break;
      case 'lookaround': POSE.sit(t); t.ny = Math.sin(pal.st * 1.8) * .8; t.ear = -.3; if (pal.st > 2.6) setS('stray'); break;
      default: // 'stray': sit shyly by the fountain
        if (Math.hypot(pal.ax - pal.x, pal.az - pal.z) > .4) steer(pal.ax, pal.az, 1.1, dt);
        else { POSE.sit(t); t.by = .2; t.hp = .35; pal.strayT -= dt; if (pal.strayT < 0) { pal.strayT = rand(4, 9); setS(Math.random() < .5 ? 'scratch' : 'lookaround') } }
    }
  }

  function updFamily(dt, ctx, t, L) {
    const m = ctx.main, home = ctx.scene === 'home', toy = ctx.toy;
    const fx = Math.sin(m.yaw), fz = Math.cos(m.yaw), rx = -Math.cos(m.yaw), rz = Math.sin(m.yaw);
    const dm = Math.hypot(m.x - pal.x, m.z - pal.z), idleish = IDLEISH.includes(m.state) && m.spd < 1.5;
    const calm = ['follow', 'wander', 'boop', 'idle'].includes(pal.state);
    pal.booping = false;
    if (calm && home && m.state === 'sleep') setS('nap', {bx: ctx.bed.x + .8 * pal.side, bz: ctx.bed.z + .25});
    if (calm && !home && toy && toy.state !== 'held') setS('toy');
    const dd = pal.data;
    switch (pal.state) {
      case 'follow': {
        const back = home ? 1.4 : 1, sideD = home ? 1.3 : 1.1;
        const tx = m.x - fx * back + rx * sideD * pal.side, tz = m.z - fz * back + rz * sideD * pal.side;
        const d = Math.hypot(tx - pal.x, tz - pal.z);
        if (d > (home ? 1 : .5)) steer(tx, tz, d > 5 ? 7 : d > 2 ? 4.6 : 2.3, dt);
        else { faceTo(m.x + fx * 4, m.z + fz * 4, dt, 3); L.x = m.x; L.z = m.z }
        t.wag = .9; t.wsp = 12; if (pal.spd > 3 || pal.pantT > 0) t.tng = 1;
        if (idleish && !pal.wantsPlay) { pal.playT -= dt; if (pal.playT <= 0) { pal.playT = rand(10, 25); pal.wantsPlay = true; setS('bow', {role: !home && Math.random() < .35 ? 'chase' : 'zoom'}); break } }
        if (idleish && dm < 2 && Math.random() < dt * .06) { setS('boop'); break }
        if (home && idleish) { pal.wanderT -= dt; if (pal.wanderT < 0) { pal.wanderT = rand(4, 9); const l = ctx.homeLim - .5; setS('wander', {x: rand(-l, l), z: rand(-l, l), sniff: Math.random() < .5}) } }
        if (Math.random() < dt * .03) pal.side = -pal.side;
        break;
      }
      case 'wander': {
        const d = steer(dd.x, dd.z, 1.3, dt); if (dd.sniff) { POSE.headDown(t); t.wag = .5 }
        if (d < .4 || pal.st > 8 || dm > 4.5) setS('follow'); break;
      }
      case 'boop': { // walk up nose-to-nose, short sniff, tails wag
        const d = Math.hypot(m.x - pal.x, m.z - pal.z);
        if (d > .75 && pal.st < 1.5) steer(m.x, m.z, 1.6, dt); else faceTo(m.x, m.z, dt, 5);
        L.x = m.x; L.z = m.z; t.wag = 1.2; t.wsp = 17; pal.booping = d < 1;
        if (d < 1 && pal.st > .6) { t.np = .5; t.hp = .25; t.eye = .5 }
        if (pal.st > 2.4 || (!idleish && pal.st > .5)) setS('follow'); break;
      }
      case 'bow':
        faceTo(m.x, m.z, dt, 6); L.x = m.x; L.z = m.z; bowPose(t);
        if (pal.st > 1.1) { hop(2.2); pal.say(); setS(dd.role, {dur: rand(3, 5), a: Math.atan2(pal.x - m.x, pal.z - m.z), cx: m.x, cz: m.z}) }
        break;
      case 'zoom': { // figure-eight around the main dog
        const R = home ? 1.5 : 2.6, sp = home ? 4.5 : 6.5;
        dd.cx = lerp(dd.cx, m.x, 1 - Math.exp(-dt * 2)); dd.cz = lerp(dd.cz, m.z, 1 - Math.exp(-dt * 2));
        dd.a += dt * sp / (R * 1.5); const a = dd.a + .55;
        let tx = dd.cx + R * Math.sin(a), tz = dd.cz + R * .55 * Math.sin(2 * a);
        if (home) { const l = ctx.homeLim - .3; tx = clamp(tx, -l, l); tz = clamp(tz, -l, l) }
        steer(tx, tz, sp, dt); t.tng = 1; t.ear = -.4; t.wag = 1.1; t.wsp = 18;
        if (Math.random() < dt * .9) hop(2.3);
        if (pal.st > dd.dur) { pal.pantT = 3; setS('follow') } break;
      }
      case 'chase': { // role swap: chase the main dog
        const lead = .6 + m.spd * .25, d = steer(m.x + fx * lead, m.z + fz * lead, 6.5, dt);
        t.tng = 1; t.ear = -.3; t.wag = 1.1; t.wsp = 18; if (d < .9 && Math.random() < dt * 2) hop(2.4);
        if (pal.st > dd.dur) { pal.pantT = 3; setS('follow') } break;
      }
      case 'toy': {
        if (!toy || toy.state === 'held' || home) { setS('follow'); break }
        t.ear = .7; t.tng = 1;
        if (toy.state === 'mouth') { // trot alongside the carrier, bouncing
          const tx = m.x + rx * .9 * pal.side + fx * .3, tz = m.z + rz * .9 * pal.side + fz * .3;
          const d = Math.hypot(tx - pal.x, tz - pal.z);
          if (d > .3) steer(tx, tz, clamp(m.spd + d * 1.5, 1.5, 7), dt); else faceTo(m.x + fx * 4, m.z + fz * 4, dt, 4);
          t.wag = 1.2; t.wsp = 16; if (m.spd > 1.5 && Math.random() < dt * 1.6) hop(2);
        } else { // race to it, but leave the pickup to the main dog
          const d = Math.hypot(toy.p.x - pal.x, toy.p.z - pal.z);
          if (d > 1.2) steer(toy.p.x, toy.p.z, 6.2, dt); else { faceTo(toy.p.x, toy.p.z, dt, 5); t.wag = 1.1; t.wsp = 15; POSE.headDown(t); t.np = .6 }
          L.x = toy.p.x; L.z = toy.p.z;
        }
        break;
      }
      case 'nap':
        if (m.state !== 'sleep') { setS('follow'); pal.wanderT = rand(2, 4); break }
        if (!dd.arr) { if (steer(dd.bx, dd.bz, 1.6, dt) < .3) dd.arr = 1 }
        else {
          POSE.down(t); t.np = .5; t.hp = .35; t.eye = .08; t.wag = 0; t.ear = -.3; t.br = .12;
          faceTo(ctx.bed.x, ctx.bed.z, dt, 1);
          if (tick(.7)) emit('z', headPos(), 1, {size: .14, up: .4, spread: .3, g: 0, life: 2.2});
        }
        break;
      case 'excited':
        t.wag = 1.3; t.wsp = 18; t.tng = 1; t.ear = .6; L.x = ctx.player.x; L.z = ctx.player.z;
        if (pal.st < dd.dur && tick(2.2)) hop(2.6);
        if (tick(1.5)) emit('heart', headPos(), 1, {size: .15, g: 0, up: .5, life: 1.3});
        if (pal.st > dd.dur + .3) setS('follow'); break;
      default: setS('follow');
    }
  }

  pal.update = function (dt, time, ctx) {
    if (!pal.dog) return;
    pal._dt = dt; pal.st += dt; pal.steered = false; pal.barkCd -= dt; pal.pantT -= dt;
    const t = P0(), L = {x: null, z: null}, cam = ctx.cam && ctx.cam.position;
    t.tl = 0;
    if (pal.state === 'pet') {
      const tx = cam ? cam.x : ctx.player.x, tz = cam ? cam.z : ctx.player.z;
      faceTo(tx, tz, dt, 3); L.x = tx; L.z = tz;
      t.eye = .35; t.wag = 1.2; t.wsp = 16; t.tng = 1; t.ht = Math.sin(time * 2) * .18; t.ear = -.2; t.br = Math.sin(pal.st * 18) * .12;
      if (pal.mode === 'stray') { POSE.sit(t); t.wag = .6; t.ear = -.5 }
      if (pal.st > 1.4) setS(pal.mode === 'stray' ? 'stray' : 'follow');
    } else if (pal.mode === 'stray') updStray(dt, ctx, t, L);
    else updFamily(dt, ctx, t, L);

    // vertical + motion (same as main dog)
    if (!pal.steered) pal.spd = lerp(pal.spd, 0, 1 - Math.exp(-dt * (pal.y > 0 ? .5 : 8)));
    pal.x += Math.sin(pal.yaw) * pal.spd * dt; pal.z += Math.cos(pal.yaw) * pal.spd * dt;
    pal.vy -= 9.8 * dt; pal.y += pal.vy * dt;
    if (pal.y <= 0) { if (pal.vy < -2) emit('dust', tv.set(pal.x, .05, pal.z), 2, {size: .2, up: .3, g: 0, life: .5}); pal.y = 0; pal.vy = 0 }
    if (ctx.scene === 'home') { const l = ctx.homeLim || 4.4; pal.x = clamp(pal.x, -l, l); pal.z = clamp(pal.z, -l, l) }
    else { collide(pal, .28); const l = ctx.lim; if (l) { pal.x = clamp(pal.x, -l, l); pal.z = clamp(pal.z, -l, l) } }

    // locomotion
    const d = pal.dog, cur = pal.cur;
    const a = clamp(pal.spd / 7, 0, 1) * .75 + (pal.spd > .15 ? .3 : 0);
    pal.phase += dt * (pal.spd > .1 ? 4.5 + pal.spd * 3.4 : 0);
    const gal = pal.spd > 4, off = gal ? [0, .5, Math.PI, Math.PI + .5] : [0, Math.PI, Math.PI, 0];
    if (L.x !== null) t.ny = clamp(angDiff(pal.yaw, Math.atan2(L.x - pal.x, L.z - pal.z)), -.9, .9);
    // blend
    const k = 1 - Math.exp(-dt * 9);
    for (const key of ['by', 'bp', 'br', 'np', 'ny', 'hp', 'ht', 'ear', 'eye', 'tng', 'wag', 'wsp']) cur[key] = lerp(cur[key], t[key], k);
    cur.tl = lerp(cur.tl || 0, t.tl, k);
    for (let i = 0; i < 4; i++) cur.l[i] = lerp(cur.l[i], t.l[i], k);
    // apply
    pal.blink -= dt; let bl = 1; if (pal.blink < 0) { bl = .1; if (pal.blink < -.13) pal.blink = rand(2, 4.5) }
    d.root.position.set(pal.x, pal.y, pal.z); d.root.rotation.y = pal.yaw;
    d.body.position.y = cur.by + Math.abs(Math.sin(pal.phase)) * .05 * a;
    d.body.rotation.set(cur.bp + (gal ? Math.sin(pal.phase) * .1 : 0), 0, cur.br);
    d.neck.rotation.set(cur.np + Math.sin(pal.phase * 2) * .04 * a, cur.ny, 0);
    d.head.rotation.set(cur.hp, 0, cur.ht);
    for (let i = 0; i < 4; i++) d.legs[i].rotation.x = cur.l[i] + (pal.y > 0 ? 0 : Math.sin(pal.phase + off[i]) * a * .85);
    const flap = Math.sin(pal.phase * .5) * .4 * a + (pal.y > 0 ? -.5 : 0);
    d.ears.forEach((e, i) => { const s = i ? -1 : 1; if (d.floppy) e.rotation.set(-cur.ear * .7 + flap, 0, s * (.35 - cur.ear * .25)); else e.rotation.set(flap * .3 - cur.ear * .2, 0, s * -.2) });
    d.eyes.forEach(e => e.scale.set(.034, .034 * Math.min(cur.eye, bl), .034));
    d.tongue.visible = cur.tng > .5;
    d.tail.rotation.set(-.7 - cur.wag * .25 - cur.tl, 0, Math.sin(time * cur.wsp) * cur.wag * .7);
  };
  return pal;
};
