/* seasons.js — spring → summer → autumn → winter for the outdoor scene.
   window.Seasons = { NAMES, init(scene, opts), apply(idx|name), tick(dt, time, camPos), current(), index(), pick(days), grade }
   - init() once, after buildCity/buildPlaces: collects foliage, grass, ground, hedges, pond, sky, lights and
     patches the scene's lit materials with a shared "snow on upward faces" uniform (0 except in winter).
   - apply() recolours everything (instant; cheap enough to call on day change).
   - tick() moves one THREE.Points cloud of season particles around the camera (1 draw call).
   Everything is wrapped in try/catch: missing parts are skipped, never thrown. */
(function () {
  'use strict';
  const NAMES = ['spring', 'summer', 'autumn', 'winter'];
  const LABELS = { spring: 'Spring', summer: 'Summer', autumn: 'Autumn', winter: 'Winter' };
  const BLURB = {
    spring: 'Spring has come to the park. Blossom on the breeze.',
    summer: 'Summer. Long green days and warm grass.',
    autumn: 'Autumn. The trees have turned to gold.',
    winter: 'Winter. Fresh snow on everything.'
  };
  // colour grade for the post shader: col *= vec3(r,g,b); col = mix(vec3(lum), col, sat)
  const GRADES = {
    spring: { r: 1.00, g: 1.015, b: 0.995, sat: 1.04 },
    summer: { r: 1.02, g: 1.01, b: 0.965, sat: 1.07 },
    autumn: { r: 1.03, g: 0.99, b: 0.95, sat: 1.00 },
    winter: { r: 0.97, g: 0.99, b: 1.04, sat: 0.80 }
  };
  const grade = { r: 1, g: 1, b: 1, sat: 1 };
  const SNOW = { value: 0 };          // shared shader uniform
  let snowTarget = 0, cur = -1, ready = false;
  const R = {                          // collected references
    scene: null, ground: null, grass: null, flowers: null, pond: [], lily: [], butterflies: [],
    parkTrees: [], cityLeaf: null, hedge: null, vcGreen: [], placeLeaf: [], lawn: [], water: [],
    sky: null, hemi: [], sun: [], leaves: null, gm: null
  };
  const safe = (f, tag) => { try { return f(); } catch (e) { console.warn('[seasons] ' + tag, e); } };

  /* ---------------- small helpers ---------------- */
  const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const h2 = (x, z) => hash(x * 1.7 + z * 57.3);
  function vnoise(x, z) {
    const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
    const a = h2(ix, iz), b = h2(ix + 1, iz), c = h2(ix, iz + 1), d = h2(ix + 1, iz + 1);
    return (a + (b - a) * ux) + ((c + (d - c) * ux) - (a + (b - a) * ux)) * uz;
  }
  const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const pickH = (arr, seed) => arr[Math.floor(hash(seed) * arr.length) % arr.length];
  let _c, _hsl;
  // shift a "green" colour (grass, lawn, hedge) for the season; mutates c
  function greenShift(c, si, seed) {
    c.getHSL(_hsl);
    let h = _hsl.h, s = _hsl.s, l = _hsl.l;
    if (si === 0) { h += .015; s = s * .98; l += .05; }
    else if (si === 1) { h += .03; s = s * 1.06; l -= .05; }
    else if (si === 2) { h -= .05 + (seed || 0) * .03; s = s * .95; l += .015; }
    else { s *= .4; l = l * .85 + .08; h += .02; }
    c.setHSL(((h % 1) + 1) % 1, Math.min(1, s), Math.min(.95, Math.max(.05, l)));
    return c;
  }
  const isGreen = c => { c.getHSL(_hsl); return _hsl.h > .16 && _hsl.h < .42 && _hsl.s > .22 && _hsl.l > .15 && _hsl.l < .8; };

  /* ---------------- palettes ---------------- */
  const PAL = {
    fresh: [0xa3c46a, 0xb5cf78, 0x8fbb5e, 0xc2d686, 0x9cc066],
    blossom: [0xf2b8c6, 0xf6d3dc, 0xeaa5b8, 0xfbe6ec, 0xe9b0c4],
    summer: [0x4f7f3e, 0x5e8a48, 0x6b9450, 0x46733a, 0x5a8544],
    autumn: [0xd9924a, 0xe0ad58, 0xc4703e, 0xb9a050, 0xd06a3a, 0xe3b85e],
    turning: [0xb9a050, 0x9fa456, 0xc9a24e, 0x88ad58, 0xd9924a],
    ever: [0x3f6345, 0x4a6e4c, 0x365a40, 0x44684a],
    bare: [0x9c8f8c, 0xa69a94, 0x8f8380, 0xa29085]
  };

  /* ---------------- snow material patch ---------------- */
  function snowPatch(shader) {
    shader.uniforms.uSnow = SNOW;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSnowW;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n{vec4 snw=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nsnw=instanceMatrix*snw;\n#endif\nvSnowW=(modelMatrix*snw).xyz;}');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uSnow;varying vec3 vSnowW;\nfloat snH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\nfloat snN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(snH(i),snH(i+vec2(1.,0.)),f.x),mix(snH(i+vec2(0.,1.)),snH(i+vec2(1.,1.)),f.x),f.y);}')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif(uSnow>0.001){vec3 snWN=(vec4(normal,0.)*viewMatrix).xyz;float snUp=smoothstep(.22,.7,snWN.y);float snz=snN(vSnowW.xz*1.6)*.6+snN(vSnowW.xz*5.3+vSnowW.y)*.4;float snK=uSnow*snUp*smoothstep(.2,.5,snz+uSnow*.3);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.975,.97,.96),clamp(snK,0.,1.));}');
  }
  const patched = new Set();
  function patchMat(m) {
    if (!m || patched.has(m) || (m.userData && m.userData.noSnow)) return;
    if (!(m.isMeshToonMaterial || m.isMeshLambertMaterial || m.isMeshStandardMaterial || m.isMeshPhongMaterial)) return;
    if (m.transparent) return;
    if (m.emissive && (m.emissive.r + m.emissive.g + m.emissive.b) > .05) return; // lamps, lit windows
    if (m.onBeforeCompile && m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile) return; // someone else's patch
    m.onBeforeCompile = snowPatch; m.needsUpdate = true; patched.add(m);
  }
  const matCache = {};
  function toon(hex) {
    if (matCache[hex]) return matCache[hex];
    const m = new THREE.MeshToonMaterial({ color: hex, gradientMap: R.gm || null });
    patchMat(m); return (matCache[hex] = m);
  }

  /* ---------------- particles ---------------- */
  const MAXP = 320;
  let P = null;
  const TEX = {};
  function ctex(draw) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); draw(x);
    const t = new THREE.CanvasTexture(c); return t;
  }
  function makeTextures() {
    TEX.petal = ctex(x => { const g = x.createRadialGradient(28, 30, 2, 32, 32, 26); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.7, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.beginPath(); x.moveTo(32, 8); x.bezierCurveTo(52, 18, 50, 46, 32, 56); x.bezierCurveTo(14, 46, 12, 18, 32, 8); x.fill();
      x.fillStyle = 'rgba(200,120,140,.25)'; x.beginPath(); x.ellipse(32, 14, 4, 6, 0, 0, 7); x.fill(); });
    TEX.glow = ctex(x => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 30); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
    TEX.leaf = ctex(x => { x.fillStyle = '#fff'; x.beginPath(); x.ellipse(32, 32, 26, 13, .6, 0, 7); x.fill();
      x.strokeStyle = 'rgba(90,50,20,.35)'; x.lineWidth = 2; x.beginPath(); x.moveTo(12, 18); x.lineTo(52, 46); x.stroke(); });
    TEX.snow = ctex(x => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 28); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.55, 'rgba(255,255,255,.85)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.arc(32, 32, 28, 0, 7); x.fill(); });
  }
  function makePoints(scene) {
    makeTextures();
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(MAXP * 3), col = new Float32Array(MAXP * 3), sz = new Float32Array(MAXP), rot = new Float32Array(MAXP), al = new Float32Array(MAXP);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(sz, 1));
    g.setAttribute('aRot', new THREE.BufferAttribute(rot, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aAlpha', new THREE.BufferAttribute(al, 1).setUsage(THREE.DynamicDrawUsage));
    g.setDrawRange(0, 0);
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: TEX.snow }, uScale: { value: 800 } },
      vertexShader: 'attribute vec3 aCol;attribute float aSize,aRot,aAlpha;uniform float uScale;varying vec3 vC;varying float vR,vA;' +
        'void main(){vec4 mv=modelViewMatrix*vec4(position,1.);float d=-mv.z;gl_PointSize=clamp(aSize*uScale/max(d,.1),1.,96.);gl_Position=projectionMatrix*mv;' +
        'vC=aCol;vR=aRot;vA=aAlpha*smoothstep(.6,1.6,d)*(1.-smoothstep(16.,22.,d));}',
      fragmentShader: 'uniform sampler2D map;varying vec3 vC;varying float vR,vA;' +
        'void main(){vec2 p=gl_PointCoord-.5;float c=cos(vR),s=sin(vR);p=mat2(c,-s,s,c)*p+.5;vec4 t=texture2D(map,p);float a=t.a*vA;if(a<.02)discard;gl_FragColor=vec4(vC*t.rgb,a);}',
      transparent: true, depthWrite: false
    });
    P = new THREE.Points(g, mat); P.frustumCulled = false; P.renderOrder = 5; P.name = 'seasonParticles';
    P.userData.p = []; for (let i = 0; i < MAXP; i++) P.userData.p.push({ x: 0, y: -99, z: 0, vy: 1, ph: hash(i) * 9, sp: 0, rot: 0, init: true });
    scene.add(P);
  }
  // per-season particle setup; first-person eye ~1.6 m, so the cloud spans just below eye to ~7 m above
  const PCFG = {
    spring: { n: 110, tex: 'petal', cols: [0xf6c6d2, 0xfbe3ea, 0xf2b0c2, 0xffffff], size: [.14, .22], vy: [.35, .6], sway: .9, spin: 2.2, alpha: .95, y0: -1.2, y1: 6 },
    summer: { n: 46, tex: 'glow', cols: [0xfff3b8, 0xf6e08a, 0xfff8dc], size: [.07, .12], vy: [-.06, .06], sway: .45, spin: 0, alpha: .85, y0: -1.3, y1: 2.2, hover: true },
    autumn: { n: 60, tex: 'leaf', cols: [0xd9853f, 0xe6b04f, 0xc4703e, 0xd06a3a, 0xb9a050], size: [.2, .3], vy: [.45, .8], sway: 1.1, spin: 1.6, alpha: 1, y0: -1.2, y1: 7 },
    winter: { n: 300, tex: 'snow', cols: [0xffffff, 0xf4f6fa, 0xeef2f7], size: [.08, .15], vy: [.55, 1.05], sway: .5, spin: 0, alpha: .95, y0: -1.4, y1: 7 }
  };
  function setupParticles(name) {
    if (!P) return;
    const cfg = PCFG[name], g = P.geometry, col = g.attributes.aCol.array, sz = g.attributes.aSize.array, c = new THREE.Color();
    let n = cfg.n; if (name === 'autumn' && R.leaves && R.leaves.length) n = 30; // the game's own leaf sprites carry most of autumn
    P.material.uniforms.map.value = TEX[cfg.tex];
    P.userData.p.forEach((q, i) => {
      c.set(pickH(cfg.cols, i * 3.1)); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      sz[i] = cfg.size[0] + hash(i * 7.7) * (cfg.size[1] - cfg.size[0]);
      q.vy = cfg.vy[0] + hash(i * 5.3) * (cfg.vy[1] - cfg.vy[0]); q.sp = (hash(i * 2.9) - .5) * 2 * cfg.spin; q.init = true;
    });
    g.attributes.aCol.needsUpdate = g.attributes.aSize.needsUpdate = true;
    g.setDrawRange(0, n); P.userData.n = n; P.userData.cfg = cfg; P.visible = n > 0;
  }
  function tickParticles(dt, time, cp) {
    if (!P || !P.visible || !cp) return;
    const cfg = P.userData.cfg, n = P.userData.n, g = P.geometry, pos = g.attributes.position.array, rot = g.attributes.aRot.array, al = g.attributes.aAlpha.array;
    const SPAN = 15, wind = Math.sin(time * .13) * .25 + .2;
    for (let i = 0; i < n; i++) {
      const q = P.userData.p[i];
      const dx = q.x - cp.x, dz = q.z - cp.z;
      if (q.init || q.y < cp.y + cfg.y0 - .3 || q.y < 0 || q.y > cp.y + cfg.y1 + 1 || Math.abs(dx) > SPAN || Math.abs(dz) > SPAN) {
        // respawn: wrap horizontally (keeps density), else drop in from the top of the band
        if (!q.init && Math.abs(dx) < SPAN * 1.6 && Math.abs(dz) < SPAN * 1.6 && (Math.abs(dx) > SPAN || Math.abs(dz) > SPAN)) {
          if (Math.abs(dx) > SPAN) q.x = cp.x - Math.sign(dx) * (SPAN - .5); if (Math.abs(dz) > SPAN) q.z = cp.z - Math.sign(dz) * (SPAN - .5);
        } else {
          q.x = cp.x + (Math.random() * 2 - 1) * SPAN; q.z = cp.z + (Math.random() * 2 - 1) * SPAN;
          q.y = q.init || cfg.hover || Math.abs(dx) > SPAN || Math.abs(dz) > SPAN ? cp.y + cfg.y0 + Math.random() * (cfg.y1 - cfg.y0) : cp.y + cfg.y1 - Math.random() * .8;
        }
        q.y = Math.max(q.y, .15); q.init = false;
      }
      const t = time + q.ph;
      if (cfg.hover) {               // summer pollen / fireflies: lazy wander, twinkle
        q.x += Math.sin(t * .7) * cfg.sway * dt; q.z += Math.cos(t * .55) * cfg.sway * dt; q.y += (Math.sin(t * .9) * .25 + q.vy) * dt;
        if (q.y < .25) q.y = .25;
        al[i] = cfg.alpha * (.35 + .65 * Math.pow(.5 + .5 * Math.sin(t * 2.3), 2));
      } else {
        q.y -= q.vy * dt * (1 + .25 * Math.sin(t * 1.7));
        q.x += (Math.sin(t * 1.1) * cfg.sway + wind) * dt; q.z += Math.cos(t * .8) * cfg.sway * .6 * dt;
        al[i] = cfg.alpha * Math.min(1, (q.y - .05) * 2);  // melt into the ground
      }
      q.rot += q.sp * dt; rot[i] = q.rot + (cfg.spin ? Math.sin(t * 2) * .6 : 0);
      pos[i * 3] = q.x; pos[i * 3 + 1] = q.y; pos[i * 3 + 2] = q.z;
    }
    g.attributes.position.needsUpdate = g.attributes.aRot.needsUpdate = g.attributes.aAlpha.needsUpdate = true;
  }

  /* ---------------- init ---------------- */
  function init(scene, opts) {
    opts = opts || {};
    _c = new THREE.Color(); _hsl = {};
    R.scene = scene; R.leaves = opts.leaves || null;
    safe(() => {
      scene.traverse(o => {
        if (R.gm) return; const m = o.material; if (m && m.isMeshToonMaterial && m.gradientMap) R.gm = m.gradientMap;
      });
    }, 'gm');
    // collect
    safe(() => {
      scene.traverse(o => {
        safe(() => {
          const g = o.geometry, m = o.material, gp = g && g.parameters;
          if (o.isMesh && m && m.isShaderMaterial && m.uniforms && m.uniforms.top && m.uniforms.hor && !R.sky)
            R.sky = { m, top: m.uniforms.top.value.clone(), hor: m.uniforms.hor.value.clone() };
          if (o.isHemisphereLight) R.hemi.push({ l: o, sky: o.color.clone(), gnd: o.groundColor.clone(), i: o.intensity });
          if (o.isDirectionalLight) R.sun.push({ l: o, c: o.color.clone(), i: o.intensity });
          if (!o.isMesh) return;
          // park ground: 500x500 vertex-coloured plane
          if (!o.isInstancedMesh && gp && gp.width === 500 && g.attributes.color && !R.ground) {
            R.ground = { o, orig: g.attributes.color.array.slice() }; m.userData.noSnow = true; return;
          }
          // park grass (cone blades) and flowers (tiny icos), both instanced
          if (o.isInstancedMesh && g.type === 'ConeGeometry' && gp && Math.abs(gp.radius - .05) < 1e-4 && o.instanceColor && !R.grass) {
            R.grass = { o, orig: o.instanceColor.array.slice(), n: o.count }; return;
          }
          if (o.isInstancedMesh && g.type === 'IcosahedronGeometry' && gp && Math.abs(gp.radius - .075) < 1e-4 && o.instanceColor && !R.flowers) {
            R.flowers = { o, orig: o.instanceColor.array.slice(), n: o.count }; return;
          }
          // city tree crowns + hedge blobs (tagged by city.js outInst)
          if (o.isInstancedMesh && o.userData.kind === 'leaf' && o.instanceColor) {
            const mats = []; for (let i = 0; i < o.count; i++) { const mm = new THREE.Matrix4(); o.getMatrixAt(i, mm); mats.push(mm); }
            R.cityLeaf = { o, orig: o.instanceColor.array.slice(), mats }; return;
          }
          if (o.isInstancedMesh && o.userData.kind === 'hblob' && o.instanceColor) { R.hedge = { o, orig: o.instanceColor.array.slice() }; return; }
          // pond: big circle at the pond centre + its highlight; lily pads (partial circles)
          if (g.type === 'CircleGeometry' && gp) {
            const p = o.position;
            if (Math.hypot(p.x - 13, p.z + 16) < 3 && gp.radius > 3) {
              const nm = new THREE.MeshToonMaterial({ color: m.color.getHex(), gradientMap: m.gradientMap || R.gm }); nm.userData.noSnow = true;
              o.material = nm; R.pond.push({ o, c: m.color.clone(), big: gp.radius > 5 }); return;
            }
            if (Math.abs(gp.radius - .35) < 1e-3 && gp.thetaLength < 6) { R.lily.push(o); return; }
          }
          // butterflies: tiny basic-material wing planes
          if (m.isMeshBasicMaterial && m.side === THREE.DoubleSide && o.parent && o.parent.isGroup && o.parent.children.length === 2 && o.parent.children.every(q => q.material === m) && (g.computeBoundingSphere(), g.boundingSphere.radius < .2) && R.butterflies.indexOf(o.parent) < 0) { R.butterflies.push(o.parent); return; }
          // places.js tags
          if (m.userData && m.userData.season === 'leaf' && !R.placeLeaf.some(x => x.m === m)) R.placeLeaf.push({ m, c: m.color.clone() });
          if (m.userData && m.userData.season === 'lawn' && !R.lawn.some(x => x.m === m)) R.lawn.push({ m, c: m.color.clone() });
          if (m.userData && m.userData.season === 'water' && !R.water.some(x => x.m === m)) R.water.push({ m, c: m.color.clone() });
          // merged vertex-coloured batches (city): remember which vertices are green
          if (!o.isInstancedMesh && m.vertexColors && g.attributes.color && o !== (R.ground && R.ground.o)) {
            const a = g.attributes.color.array, idx = [];
            for (let i = 0; i < a.length; i += 3) { _c.setRGB(a[i], a[i + 1], a[i + 2]); if (isGreen(_c)) idx.push(i); }
            if (idx.length) R.vcGreen.push({ g, orig: a.slice(), idx });
          }
        }, 'collect');
      });
      // park trees: Group = [trunk cylinder, ico blobs...]
      scene.children.forEach(o => safe(() => {
        if (!o.isGroup || o.children.length < 2) return;
        const t = o.children[0];
        if (!t.isMesh || t.geometry.type !== 'CylinderGeometry' || !t.material.color || t.material.color.getHex() !== 0x7b5b46) return;
        const blobs = o.children.slice(1);
        if (!blobs.every(b => b.isMesh && b.geometry.type === 'IcosahedronGeometry')) return;
        const aut = blobs.some(b => PAL.autumn.indexOf(b.material.color.getHex()) >= 0);
        R.parkTrees.push({ blobs: blobs.map(b => ({ o: b, s: b.scale.clone(), m: b.material })), aut, id: R.parkTrees.length });
      }), 'trees');
    }, 'traverse');
    // keep streets and road markings readable (cleared roads): big ground planes and decals get no snow
    safe(() => { scene.traverse(o => { if (!o.isMesh) return; const m = o.material, gp = o.geometry && o.geometry.parameters;
      if (m && !Array.isArray(m) && (m.polygonOffset || (o.geometry.type === 'PlaneGeometry' && gp && gp.width >= 40 && o !== (R.ground && R.ground.o)))) m.userData.noSnow = true; }); }, 'noSnow');
    // snow patch for everything lit and opaque that's in the scene now
    safe(() => { scene.traverse(o => { if (!o.isMesh || o.isSprite) return; (Array.isArray(o.material) ? o.material : [o.material]).forEach(patchMat); }); }, 'patch');
    // the snow uniform is shared with materials other scenes reuse (H.M cache), so switch it per scene
    safe(() => {
      const pb = scene.onBeforeRender;
      scene.onBeforeRender = function () { SNOW.value = snowTarget; if (pb) pb.apply(this, arguments); };
      (opts.others || (opts.home ? [opts.home] : [])).forEach(s => {
        if (!s) return; const ob = s.onBeforeRender;
        s.onBeforeRender = function () { SNOW.value = 0; if (ob) ob.apply(this, arguments); };
      });
    }, 'hooks');
    safe(() => makePoints(scene), 'points');
    ready = true;
    return {
      parkTrees: R.parkTrees.length, cityLeaf: !!R.cityLeaf, hedge: !!R.hedge, ground: !!R.ground, grass: !!R.grass, flowers: !!R.flowers,
      pond: R.pond.length, lily: R.lily.length, butterflies: R.butterflies.length, vcBatches: R.vcGreen.length, placeLeaf: R.placeLeaf.length,
      lawn: R.lawn.length, water: R.water.length, sky: !!R.sky, patched: patched.size
    };
  }

  /* ---------------- apply ---------------- */
  function resolve(idx) {
    if (typeof idx === 'string') { const k = NAMES.indexOf(idx.toLowerCase()); return k < 0 ? 0 : k; }
    idx = Math.floor(+idx || 0); return ((idx % 4) + 4) % 4;
  }
  function urlOverride() {
    try { const v = new URLSearchParams(location.search).get('season'); if (v == null) return -1; const k = NAMES.indexOf(v.toLowerCase()); return k >= 0 ? k : (/^\d+$/.test(v) ? (+v) % 4 : -1); } catch (e) { return -1; }
  }
  // season index for a day count (day 1 = spring), honouring ?season=
  function pick(days) { const o = urlOverride(); if (o >= 0) return o; return (((Math.floor(days || 1) - 1) % 4) + 4) % 4; }

  function apply(idx) {
    const si = resolve(idx), name = NAMES[si];
    if (!_c) { _c = new THREE.Color(); _hsl = {}; }
    cur = si; Object.assign(grade, GRADES[name]); snowTarget = si === 3 ? .9 : 0; SNOW.value = snowTarget;
    if (!ready) return name;
    const c = _c, W = new THREE.Color(0xf6f4f0);

    // park trees
    safe(() => R.parkTrees.forEach(t => {
      const r = hash(t.id * 13.37 + 1), ever = r < .26, blossom = !ever && r > .66;
      t.blobs.forEach((b, k) => {
        const seed = t.id * 31 + k * 7; let hex, sc = 1, vis = true;
        if (si === 0) hex = pickH(blossom ? PAL.blossom : PAL.fresh, seed), sc = blossom ? 1 : .94;
        else if (si === 1) hex = pickH(PAL.summer, seed), sc = 1.05;
        else if (si === 2) hex = t.aut ? null : pickH(PAL.turning, seed);
        else if (ever) hex = pickH(PAL.ever, seed);
        else { hex = pickH(PAL.bare, seed); sc = .55; vis = k < 2; }
        b.o.material = hex == null ? b.m : toon(hex);
        if (hex == null) patchMat(b.m);
        b.o.scale.copy(b.s).multiplyScalar(sc); b.o.visible = vis;
      });
    }), 'parkTrees');

    // city tree crowns: 3 instances per tree, in order
    safe(() => {
      const L = R.cityLeaf; if (!L) return; const o = L.o, tm = new THREE.Matrix4(), sv = new THREE.Vector3();
      for (let i = 0; i < o.count; i++) {
        const tree = Math.floor(i / 3), k = i % 3, r = hash(tree * 7.13 + 3), ever = r < .26, blossom = !ever && r > .66, seed = tree * 17 + k * 5;
        let sc = 1, hex = null;
        if (si === 0) hex = pickH(blossom ? PAL.blossom : PAL.fresh, seed);
        else if (si === 1) hex = pickH(PAL.summer, seed), sc = 1.04;
        else if (si === 3) { if (ever) hex = pickH(PAL.ever, seed); else { hex = pickH(PAL.bare, seed); sc = k === 0 ? .6 : .001; } }
        if (hex == null) c.setRGB(L.orig[i * 3], L.orig[i * 3 + 1], L.orig[i * 3 + 2]); else c.set(hex);
        o.setColorAt(i, c);
        tm.copy(L.mats[i]); if (sc !== 1) tm.scale(sv.set(sc, sc, sc)); o.setMatrixAt(i, tm);
      }
      o.instanceColor.needsUpdate = true; o.instanceMatrix.needsUpdate = true;
    }, 'cityLeaf');

    // hedges: evergreen; darker & cooler in winter (snow caps come from the shader)
    safe(() => {
      const Hd = R.hedge; if (!Hd) return; const a = Hd.o.instanceColor.array;
      for (let i = 0; i < a.length; i += 3) { c.setRGB(Hd.orig[i], Hd.orig[i + 1], Hd.orig[i + 2]);
        if (si === 3) { c.getHSL(_hsl); c.setHSL(_hsl.h + .04, _hsl.s * .7, _hsl.l * .82); } else if (si !== 2) greenShift(c, si, 0);
        a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; }
      Hd.o.instanceColor.needsUpdate = true;
    }, 'hedge');

    // merged city batches: lawns, hedge walls, planter greens
    safe(() => R.vcGreen.forEach(B => {
      const a = B.g.attributes.color.array;
      B.idx.forEach(i => { c.setRGB(B.orig[i], B.orig[i + 1], B.orig[i + 2]); if (si !== 2) greenShift(c, si, 0); a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; });
      B.g.attributes.color.needsUpdate = true;
    }), 'vcGreen');

    // ground
    safe(() => {
      const G = R.ground; if (!G) return; const g = G.o.geometry, a = g.attributes.color.array, p = g.attributes.position;
      const SN = new THREE.Color(0xf1efea), SNB = new THREE.Color(0xdfe4ea), TROD = new THREE.Color(0xe3d8c8);
      for (let v = 0, i = 0; v < p.count; v++, i += 3) {
        c.setRGB(G.orig[i], G.orig[i + 1], G.orig[i + 2]);
        const x = p.getX(v), z = p.getZ(v); c.getHSL(_hsl);
        const sand = _hsl.h < .16 && _hsl.l > .6;
        if (si === 3) {
          const nz = vnoise(x * .09, z * .09) * .65 + vnoise(x * .31 + 5, z * .31) * .35;
          if (sand) c.lerp(TROD, .7);
          else { greenShift(c, 3, 0); c.lerp(nz > .5 ? SN : SNB, .55 + .4 * sstep(.25, .6, nz)); }
        } else if (!sand && si !== 2) greenShift(c, si, 0);
        else if (!sand && si === 2) greenShift(c, 2, vnoise(x * .05, z * .05) - .5);
        a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b;
      }
      g.attributes.color.needsUpdate = true;
    }, 'ground');

    // grass blades
    safe(() => {
      const Gr = R.grass; if (!Gr) return; const o = Gr.o, a = o.instanceColor.array;
      for (let i = 0, k = 0; i < a.length; i += 3, k++) {
        c.setRGB(Gr.orig[i], Gr.orig[i + 1], Gr.orig[i + 2]);
        if (si === 3) c.setHSL(.17 + hash(k) * .05, .14 + hash(k * 3) * .08, .5 + hash(k * 7) * .12); // dry tufts poking through
        else greenShift(c, si, hash(k * 1.3) * .8);
        a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b;
      }
      o.instanceColor.needsUpdate = true; o.count = si === 3 ? Math.floor(Gr.n * .18) : Gr.n;
    }, 'grass');

    // flowers
    safe(() => {
      const F = R.flowers; if (!F) return; const o = F.o, a = o.instanceColor.array, SP = [0xf6c6d2, 0xfbe9ee, 0xffffff, 0xf2e6a0, 0xc7a6e0, 0xf0a5b8];
      for (let i = 0, k = 0; i < a.length; i += 3, k++) {
        if (si === 0) c.set(pickH(SP, k * 1.7)); else c.setRGB(F.orig[i], F.orig[i + 1], F.orig[i + 2]);
        if (si === 2) c.lerp(AUTF, .35);
        a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b;
      }
      o.instanceColor.needsUpdate = true; o.count = si === 3 ? 0 : si === 2 ? Math.floor(F.n * .35) : F.n; o.visible = si !== 3;
    }, 'flowers');

    // pond, lily pads, fountain water
    safe(() => {
      R.pond.forEach(P0 => { if (si === 3) P0.o.material.color.set(P0.big ? 0xd9e5ea : 0xf0f4f5); else if (si === 1) P0.o.material.color.copy(P0.c).offsetHSL(0, .05, -.02); else P0.o.material.color.copy(P0.c); });
      R.lily.forEach(l => { l.visible = si !== 3; });
      R.water.forEach(w => { if (si === 3) w.m.color.set(0xe6eef2); else w.m.color.copy(w.c); });
    }, 'water');

    // places.js foliage & lawn
    safe(() => {
      R.placeLeaf.forEach(L => { c.copy(L.c); if (si === 3) { c.getHSL(_hsl); c.setHSL(_hsl.h + .05, _hsl.s * .55, _hsl.l * .8); } else if (si === 2) c.lerp(new THREE.Color(0xc9a24e), .45); else greenShift(c, si, 0); L.m.color.copy(c); });
      const LT = [new THREE.Color(1.05, 1.08, .94), new THREE.Color(.9, 1.0, .84), new THREE.Color(1.06, 1.0, .8), new THREE.Color(.95, .97, 1.0)];
      R.lawn.forEach(L => L.m.color.copy(L.c).multiply(LT[si]));
    }, 'places');

    // butterflies sleep in winter
    safe(() => R.butterflies.forEach(b => { b.visible = si !== 3; }), 'butterflies');
    // the game's own autumn leaf sprites
    safe(() => { if (R.leaves) R.leaves.forEach(l => { const s = l.s || l; s.visible = si === 2; }); }, 'leaves');

    // sky, fog, lights
    safe(() => {
      const SKY = [[0x86b4dc, 0xf6e2cc], [0x6fa3d8, 0xf3e3c8], null, [0xa9bccd, 0xeceae6]][si];
      if (R.sky) { if (SKY) { R.sky.m.uniforms.top.value.set(SKY[0]); R.sky.m.uniforms.hor.value.set(SKY[1]); } else { R.sky.m.uniforms.top.value.copy(R.sky.top); R.sky.m.uniforms.hor.value.copy(R.sky.hor); } }
      const s = R.scene; if (!R.fog0 && s.fog) R.fog0 = s.fog.color.clone(); if (!R.bg0 && s.background && s.background.isColor) R.bg0 = s.background.clone();
      const FOG = [0xf3e2cc, 0xf0dcc0, null, 0xe9e7e4][si];
      if (s.fog && R.fog0) FOG ? s.fog.color.set(FOG) : s.fog.color.copy(R.fog0);
      if (s.background && s.background.isColor && R.bg0) FOG ? s.background.set(FOG) : s.background.copy(R.bg0);
      R.hemi.forEach(h => { h.l.color.copy(h.sky); h.l.groundColor.copy(h.gnd); h.l.intensity = h.i;
        if (si === 0) h.l.groundColor.set(0x6d8a52); else if (si === 1) h.l.groundColor.set(0x55784a);
        else if (si === 3) { h.l.color.set(0xeef0f4); h.l.groundColor.set(0xa9b0b6); h.l.intensity = h.i * 1.12; } });
      R.sun.forEach(d => { d.l.color.copy(d.c); d.l.intensity = d.i;
        if (si === 1) { d.l.color.set(0xffe0b0); d.l.intensity = d.i * 1.06; } else if (si === 0) d.l.color.set(0xffe6c4);
        else if (si === 3) { d.l.color.set(0xfff1e2); d.l.intensity = d.i * .92; } });
    }, 'atmosphere');

    safe(() => setupParticles(name), 'particles');
    return name;
  }

  function tick(dt, time, camPos) {
    if (!ready) return;
    safe(() => {
      dt = Math.min(dt || 0, .1);
      if (P) { const dpr = Math.min(window.devicePixelRatio || 1, 1.5); P.material.uniforms.uScale.value = (window.innerHeight * dpr) / (2 * Math.tan(25 * Math.PI / 180)); }
      tickParticles(dt, time || 0, camPos);
    }, 'tick');
  }

  window.Seasons = {
    NAMES, LABELS, BLURB, grade, snow: SNOW,
    init: (s, o) => safe(() => init(s, o), 'init') || {},
    apply: idx => { try { return apply(idx); } catch (e) { console.warn('[seasons] apply', e); return NAMES[resolve(idx)]; } },
    tick,
    pick, fromDays: d => (((Math.floor(d || 1) - 1) % 4) + 4) % 4, override: () => { const o = urlOverride(); return o >= 0 ? NAMES[o] : null; },
    current: () => (cur < 0 ? null : NAMES[cur]), index: () => cur,
    particles: () => P
  };
})();
