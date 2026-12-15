  // ==== neon night garage (begin) ====
  // Kimari 2026-12-15 (major realism update): "New nighttime garage with neon lighting". Pull into a garage you own in your
  // car (or open it from the Garage menu / the phone Garage app) and it's night inside: real neon tubes on the walls and
  // ceiling that strike on one by one, a black epoxy floor that mirrors the cars and the tubes (a real planar reflection,
  // blurred like a glossy floor), paint that picks up the neon from a reflection map built from the same tubes, and your
  // cars parked in three bays. Swipe through your cars, change the neon color, flip the shop lights on, turn the car's
  // lights on, hide the buttons for a picture, drive out in whichever one you pick.
  // Cost: one room, one reflection target (off on Low), 3 real lights, the car models you already own; all freed on exit.
  const NG_W = 20, NG_D = 14, NG_H = 5, NG_BAYZ = -1.4, NG_BAYX = 5.4, NG_DW = 6.2, NG_DH = 3.7;
  const NG_THEMES = [
    ['Glitch', '#ffb636', '#ff3d7f', '#36e0ff'], ['Miami', '#ff4fd8', '#2ee8ff', '#ffffff'], ['Murda red', '#ff2a2a', '#ff6a3d', '#ffffff'],
    ['Ice', '#4fb8ff', '#dff0ff', '#4fb8ff'], ['Toxic', '#2aff7a', '#9a3cff', '#2aff7a'], ['Royal', '#9a3cff', '#ffb636', '#ff4fd8'],
  ];
  const NG = { on: false, p: null, at: null, drive: false, scene: null, world: null, cam: null, floor: null, rt: null, env: null, envKey: '', ui: null,
    phase: '', t: 0, last: 0, f: 0, list: [], sel: 0, bays: [], tubes: [], mats: null, lights: null, door: null, trash: [], envTrash: [],
    az: 0.62, el: 0.16, zoom: 1, idle: 0, drags: new Map(), pinch: 0, shop: false, lamps: false, photo: false, pad: {}, exp: 1, swapTo: -1, keyFn: null };
  const ngTier = () => (window.__gfx && window.__gfx.tier) || (window.__real && window.__real.RL && window.__real.RL.tier) || (phone ? 'high' : 'ultra');
  const ngPost = () => !!(window.__real && window.__real.RL && window.__real.RL.post);
  const ngTheme = () => NG_THEMES[((S && S.ngTheme) | 0) % NG_THEMES.length];
  function ngMat(o, Basic) { const m = new (Basic ? THREE.MeshBasicMaterial : THREE.MeshStandardMaterial)(o); NG.trash.push(m); return m; }
  function ngGeo(g) { NG.trash.push(g); return g; }
  function ngCanvas(w, h, draw, srgb = true) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h); const t = new THREE.CanvasTexture(cv); if (srgb) t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; NG.trash.push(t); return t; }
  function ngBox(par, w, h, d, mat, x, y, z) { const m = new THREE.Mesh(ngGeo(new THREE.BoxGeometry(w, h, d)), mat); m.position.set(x, y, z); par.add(m); return m; }
  const ngRnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();

  // ---- the floor: black epoxy with metal flake; the reflection target is mixed in by fresnel, blurred like a glossy floor ----
  function ngFloorMat() {
    const flake = ngCanvas(512, 512, (k, w) => { k.fillStyle = '#101012'; k.fillRect(0, 0, w, w);
      for (let i = 0; i < 5200; i++) { const v = 30 + ngRnd() * 70 | 0; k.fillStyle = `rgba(${v},${v},${v + 6},${0.25 + ngRnd() * 0.5})`; k.fillRect(ngRnd() * w, ngRnd() * w, 1 + ngRnd() * 1.4, 1 + ngRnd() * 1.4); }
      // the seams between the poured sections, and the painted bay lines
      k.fillStyle = 'rgba(0,0,0,0.6)'; k.fillRect(0, 0, w, 2); k.fillRect(0, 0, 2, w); });
    flake.wrapS = flake.wrapT = THREE.RepeatWrapping; flake.repeat.set(NG_W / 5, NG_D / 5);
    // orange peel: a soft wavy normal map so the reflection wobbles a little, like a real poured floor
    const peel = ngCanvas(256, 256, (k, w) => { const im = k.createImageData(w, w), d = im.data;
      for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const a = x / w * Math.PI * 2, b = y / w * Math.PI * 2;
        const nx = 0.5 + 0.18 * Math.sin(a * 3 + Math.sin(b * 2) * 1.7) + 0.08 * Math.sin(a * 9 + b * 5), ny = 0.5 + 0.18 * Math.cos(b * 3 + Math.sin(a * 2) * 1.3) + 0.08 * Math.cos(b * 11 - a * 4);
        const i = (y * w + x) * 4; d[i] = nx * 255; d[i + 1] = ny * 255; d[i + 2] = 255; d[i + 3] = 255; }
      k.putImageData(im, 0, 0); }, false);
    peel.wrapS = peel.wrapT = THREE.RepeatWrapping; peel.repeat.set(NG_W / 3, NG_D / 3);
    const m = ngMat({ map: flake, normalMap: peel, normalScale: new THREE.Vector2(0.06, 0.06), color: 0xffffff, roughness: 0.22, metalness: 0.0, envMapIntensity: 0.35 });
    const U = { tRefl: { value: null }, uOn: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, uBlur: { value: 1.5 }, uK: { value: 0.78 }, uSrgb: { value: 0 } };
    m.userData.ngU = U;
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.fragmentShader = 'uniform sampler2D tRefl; uniform float uOn, uBlur, uK, uSrgb; uniform vec2 uRes;\n' + sh.fragmentShader.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );', `
        if ( uOn > 0.5 ) {
          vec2 suv = gl_FragCoord.xy / uRes + normal.xy * 0.035;
          vec2 px = uBlur / uRes;
          vec3 rc = texture2D( tRefl, suv ).rgb * 0.2;
          rc += texture2D( tRefl, suv + px * vec2( 1.7, 0.4 ) ).rgb * 0.1;  rc += texture2D( tRefl, suv + px * vec2( -1.6, -0.6 ) ).rgb * 0.1;
          rc += texture2D( tRefl, suv + px * vec2( 0.5, 1.8 ) ).rgb * 0.1;  rc += texture2D( tRefl, suv + px * vec2( -0.4, -1.7 ) ).rgb * 0.1;
          rc += texture2D( tRefl, suv + px * vec2( 2.6, -2.2 ) ).rgb * 0.1; rc += texture2D( tRefl, suv + px * vec2( -2.8, 2.0 ) ).rgb * 0.1;
          rc += texture2D( tRefl, suv + px * vec2( 3.4, 1.2 ) ).rgb * 0.1;  rc += texture2D( tRefl, suv + px * vec2( -3.1, -1.4 ) ).rgb * 0.1;
          if ( uSrgb > 0.5 ) rc = pow( max( rc, 0.0 ), vec3( 2.2 ) );
          float fr = pow( 1.0 - saturate( dot( geometry.normal, geometry.viewDir ) ), 4.0 );
          outgoingLight += rc * uK * mix( 0.12, 0.95, fr );
        }
        gl_FragColor = vec4( outgoingLight, diffuseColor.a );`);
    };
    m.customProgramCacheKey = () => 'ngfloor';
    return m;
  }

  // ---- neon tubes: a bright core (HDR, the bloom catches it), a soft halo on the wall behind for the spill ----
  let NG_HALO = null;
  function ngHaloTex() {
    if (NG_HALO) return NG_HALO;
    NG_HALO = ngCanvas(64, 64, (k, w) => { const g = k.createLinearGradient(0, 0, 0, w); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); k.fillStyle = g; k.fillRect(0, 0, w, w);
      const im = k.getImageData(0, 0, w, w), d = im.data; for (let i = 0; i < d.length; i += 4) { const y = (i / 4 / w | 0) / (w - 1), a = Math.exp(-Math.pow((y - 0.5) * 5.2, 2)); d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = a * 255; } k.putImageData(im, 0, 0); }, false);
    return NG_HALO;
  }
  // a tube from a to b (world points), color slot 'A' | 'B' | 'C'; nrm = which way the wall behind faces (for the halo)
  function ngTube(a, b, slot, nrm, haloW = 1.1) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), len = A.distanceTo(B), mid = A.clone().add(B).multiplyScalar(0.5);
    const g = new THREE.Group(); NG.world.add(g);
    const core = new THREE.Mesh(NG.tubeGeo, NG.mats.core[slot]); core.scale.set(1, len, 1); core.position.copy(mid);
    core.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); g.add(core);
    // the mounting clips every 60 cm
    if (!nrm[1]) for (let s = 0.3; s < len - 0.1; s += 0.6) { const c = new THREE.Mesh(NG.clipGeo, NG.mats.clip); c.position.copy(A).lerp(B, s / len).addScaledVector(new THREE.Vector3(...nrm), -0.03); c.quaternion.copy(core.quaternion); g.add(c); }
    const N = new THREE.Vector3(...nrm), dir = B.clone().sub(A).normalize();
    const halo = new THREE.Mesh(NG.haloGeo, NG.mats.halo[slot]); halo.scale.set(len + haloW * 0.6, haloW, 1); halo.position.copy(mid).addScaledVector(N, -0.035);
    // the halo plane faces out of the wall, its long side along the tube
    const m4 = new THREE.Matrix4(), side = new THREE.Vector3().crossVectors(N, dir).normalize(); m4.makeBasis(dir, side, N); halo.quaternion.setFromRotationMatrix(m4); halo.renderOrder = 3; g.add(halo);
    const T = { g, core, halo, slot, a: A, b: B, on: 0, t0: 0.25 + ngRnd() * 1.5, fl: ngRnd() * 10 };
    NG.tubes.push(T); return T;
  }
  function ngThemeMats() {
    const [, a, b, c] = ngTheme(), post = ngPost(), hot = post ? 5.5 : 1.45, hk = post ? 0.38 : 0.85;
    for (const [s, hex] of [['A', a], ['B', b], ['C', c]]) {
      NG.mats.core[s].color.copy(lin(hex, hot)).lerp(new THREE.Color(hot, hot, hot), 0.18);
      NG.mats.halo[s].color.copy(lin(hex, 1)); NG.mats.halo[s].opacity = hk;
    }
    if (NG.lights) { NG.lights.a.color.copy(lin(a)); NG.lights.b.color.copy(lin(b)); NG.lights.s.color.copy(lin(a)).lerp(lin(b), 0.5); }
    if (NG.signTex) ngSignDraw();
    if (NG.ui) { const bt = NG.ui.querySelector('[data-a="theme"]'); if (bt) bt.innerHTML = `🎨 <span>${ngTheme()[0]}</span>`; }
  }
  // the big sign on the back wall: neon script drawn once per color, glow baked into the canvas
  function ngSignDraw() {
    const cv = NG.signTex.image, k = cv.getContext('2d'), [, a, b, c] = ngTheme(), w = cv.width, h = cv.height;
    k.clearRect(0, 0, w, h); k.textAlign = 'center'; k.textBaseline = 'middle';
    const word = (t, y, fs, col, font) => { k.font = `${fs}px ${font}`; k.lineJoin = 'round';
      for (const [blur, lw, al] of [[44, 10, 0.55], [18, 7, 0.8], [6, 4, 1]]) { k.shadowColor = col; k.shadowBlur = blur; k.strokeStyle = col; k.globalAlpha = al; k.lineWidth = lw; k.strokeText(t, w / 2, y); }
      k.globalAlpha = 1; k.shadowBlur = 8; k.shadowColor = col; k.lineWidth = 2.2; k.strokeStyle = '#ffffff'; k.strokeText(t, w / 2, y); k.shadowBlur = 0; };
    word('MURDA WORTH', h * 0.4, 150, a, 'Bungee, Impact, sans-serif');
    word('NIGHT GARAGE', h * 0.8, 74, b, '"Barlow Condensed", "Arial Narrow", sans-serif');
    k.globalAlpha = 1; k.shadowColor = c; k.shadowBlur = 16; k.strokeStyle = c; k.lineWidth = 5; k.beginPath(); k.moveTo(w * 0.17, h * 0.62); k.lineTo(w * 0.83, h * 0.62); k.stroke(); k.shadowBlur = 0;
    NG.signTex.needsUpdate = true;
  }

  // ---- the room ----
  function ngBuild() {
    const s = NG.scene = new THREE.Scene(); s.background = new THREE.Color(0x030305);
    const w = NG.world = new THREE.Group(); s.add(w);
    NG.cam = new THREE.PerspectiveCamera(42, innerWidth / Math.max(1, innerHeight), 0.05, 80);
    NG.tubeGeo = ngGeo(new THREE.CylinderGeometry(0.016, 0.016, 1, 8, 1, true));
    NG.clipGeo = ngGeo(new THREE.BoxGeometry(0.05, 0.025, 0.04));
    NG.haloGeo = ngGeo(new THREE.PlaneGeometry(1, 1));
    const halo = () => ngMat({ map: ngHaloTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }, true);
    const core = () => ngMat({ color: 0xffffff, toneMapped: false }, true);
    NG.mats = { core: { A: core(), B: core(), C: core() }, halo: { A: halo(), B: halo(), C: halo() }, clip: ngMat({ color: 0x1a1a1c, roughness: 0.5, metalness: 0.6 }) };
    // three real lights: a colored wash from each side wall and one overhead that the shop lights turn up
    NG.hemi = new THREE.HemisphereLight(0x5a6478, 0x08080a, 0.22); w.add(NG.hemi);
    const la = new THREE.PointLight(0xffffff, 0, 15, 2); la.position.set(-7.6, 3.2, -2.4); w.add(la);
    const lb = new THREE.PointLight(0xffffff, 0, 15, 2); lb.position.set(7.6, 3.2, -2.4); w.add(lb);
    const ls = new THREE.PointLight(0xffffff, 0, 13, 2); ls.position.set(0, 4.4, NG_BAYZ + 1.5); w.add(ls);
    // the car's headlights throw a real beam on the back wall when you turn them on (always in the scene, so the light count never changes)
    const hl = new THREE.SpotLight(0xfff1dc, 0, 16, 0.5, 0.55, 1.6); hl.position.set(0, 0.75, NG_BAYZ - 2); hl.target.position.set(0, 0.6, -NG_D / 2); w.add(hl); w.add(hl.target);
    NG.lights = { a: la, b: lb, s: ls, h: hl };
    const W = NG_W, D = NG_D, H = NG_H;
    // floor
    NG.floor = new THREE.Mesh(ngGeo(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2)), ngFloorMat()); s.add(NG.floor);
    // the painted bay lines sit on the floor (in the world, so they show in the mirror too as part of the floor? no: just above it)
    const paint = ngMat({ color: 0xbfc2c8, roughness: 0.3, metalness: 0 });
    for (const x of [-NG_BAYX * 1.5, -NG_BAYX / 2, NG_BAYX / 2, NG_BAYX * 1.5]) { const ln = new THREE.Mesh(ngGeo(new THREE.PlaneGeometry(0.1, 6.4).rotateX(-Math.PI / 2)), paint); ln.position.set(x, 0.003, NG_BAYZ - 0.2); NG.decal = NG.decal || new THREE.Group(); NG.decal.add(ln); }
    for (const x of [-NG_BAYX, 0, NG_BAYX]) { const st = new THREE.Mesh(ngGeo(new THREE.BoxGeometry(1.6, 0.1, 0.16)), ngMat({ color: 0x77736c, roughness: 0.92 })); st.position.set(x, 0.05, NG_BAYZ - 3.3); w.add(st); }
    s.add(NG.decal);
    // walls: dark painted block, a slatted feature wall at the back
    const block = ngCanvas(512, 512, (k, sz) => { k.fillStyle = '#26262b'; k.fillRect(0, 0, sz, sz);
      for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) { const ox = (y % 2) * 64, v = 34 + ngRnd() * 10 | 0; k.fillStyle = `rgb(${v},${v},${v + 4})`; k.fillRect(x * 128 + ox - 128 + 3, y * 64 + 3, 122, 58); k.fillRect(x * 128 + ox + 3, y * 64 + 3, 122, 58); }
      for (let i = 0; i < 3000; i++) { k.fillStyle = `rgba(0,0,0,${ngRnd() * 0.18})`; k.fillRect(ngRnd() * sz, ngRnd() * sz, 2, 2); } });
    block.wrapS = block.wrapT = THREE.RepeatWrapping; block.repeat.set(W / 3.2, H / 3.2);
    const wallM = ngMat({ map: block, color: 0x9a9aa2, roughness: 0.92, metalness: 0 });
    const slat = ngCanvas(256, 256, (k, sz) => { for (let x = 0; x < sz; x += 32) { const v = 14 + ngRnd() * 8 | 0; k.fillStyle = `rgb(${v + 6},${v + 3},${v})`; k.fillRect(x, 0, 28, sz); k.fillStyle = '#050505'; k.fillRect(x + 28, 0, 4, sz); } });
    slat.wrapS = slat.wrapT = THREE.RepeatWrapping; slat.repeat.set(W / 2.4, 1);
    const slatM = ngMat({ map: slat, roughness: 0.55, metalness: 0.1 });
    const back = ngBox(w, W, H, 0.2, slatM, 0, H / 2, -D / 2 - 0.1);
    const sideM = wallM.clone(); NG.trash.push(sideM); sideM.map = block.clone(); NG.trash.push(sideM.map); sideM.map.repeat.set(D / 3.2, H / 3.2); sideM.map.needsUpdate = true;
    ngBox(w, 0.2, H, D, sideM, -W / 2 - 0.1, H / 2, 0); ngBox(w, 0.2, H, D, sideM, W / 2 + 0.1, H / 2, 0);
    ngBox(w, (W - NG_DW) / 2, H, 0.2, wallM, -(W + NG_DW) / 4, H / 2, D / 2 + 0.1); ngBox(w, (W - NG_DW) / 2, H, 0.2, wallM, (W + NG_DW) / 4, H / 2, D / 2 + 0.1);
    ngBox(w, NG_DW, H - NG_DH, 0.2, wallM, 0, NG_DH + (H - NG_DH) / 2, D / 2 + 0.1);
    void back;
    // ceiling: black, with steel joists
    ngBox(w, W, 0.12, D, ngMat({ color: 0x0b0b0d, roughness: 0.95 }), 0, H + 0.06, 0);
    const steel = ngMat({ color: 0x2a2b30, roughness: 0.5, metalness: 0.7 });
    for (let z = -D / 2 + 1.2; z < D / 2; z += 2.4) ngBox(w, W, 0.28, 0.12, steel, 0, H - 0.14, z);
    // baseboard
    const kick = ngMat({ color: 0x0e0e10, roughness: 0.4, metalness: 0.3 });
    ngBox(w, W, 0.16, 0.04, kick, 0, 0.08, -D / 2 + 0.02); ngBox(w, 0.04, 0.16, D, kick, -W / 2 + 0.02, 0.08, 0); ngBox(w, 0.04, 0.16, D, kick, W / 2 - 0.02, 0.08, 0);
    // ---- the neon ----
    const Y1 = 2.25, Y2 = 4.35, bz = -D / 2 + 0.06, sx = W / 2 - 0.06;
    ngTube([-W / 2 + 0.6, Y1, bz], [-3.9, Y1, bz], 'A', [0, 0, 1]); ngTube([3.9, Y1, bz], [W / 2 - 0.6, Y1, bz], 'A', [0, 0, 1]);
    ngTube([-W / 2 + 0.6, Y2, bz], [W / 2 - 0.6, Y2, bz], 'B', [0, 0, 1], 0.9);
    for (const x of [-7.2, 7.2]) ngTube([x, 0.5, bz], [x, Y2 - 0.25, bz], 'C', [0, 0, 1], 0.8);
    for (const sgn of [-1, 1]) {
      const x = sgn * sx, n = [-sgn, 0, 0], sl = sgn < 0 ? 'A' : 'B';
      ngTube([x, Y1 + 0.35, -D / 2 + 0.6], [x, Y1 + 0.35, D / 2 - 0.6], sl, n);
      for (const z of [-4.2, 0.2, 4.4]) ngTube([x, 0.6, z], [x, 3.6, z - 1.4], sl === 'A' ? 'B' : 'A', n, 0.8);   // slanted accent strokes
      ngTube([x, 0.12, -D / 2 + 0.4], [x, 0.12, D / 2 - 0.4], 'C', n, 0.5);   // toe-kick LED
    }
    // ceiling tubes over the bays: long streaks in the paint and the floor
    for (const x of [-NG_BAYX * 1.5 + 0.4, -NG_BAYX / 2, NG_BAYX / 2, NG_BAYX * 1.5 - 0.4]) ngTube([x, H - 0.32, -D / 2 + 1.4], [x, H - 0.32, D / 2 - 2.2], Math.abs(x) < 3 ? 'C' : 'A', [0, -1, 0], 0.7);
    ngTube([-6.2, H - 0.32, NG_BAYZ - 3.8], [6.2, H - 0.32, NG_BAYZ - 3.8], 'B', [0, -1, 0], 0.7);
    // door frame outline
    for (const [a, b] of [[[-NG_DW / 2 - 0.15, 0.3, D / 2 - 0.05], [-NG_DW / 2 - 0.15, NG_DH + 0.15, D / 2 - 0.05]], [[NG_DW / 2 + 0.15, 0.3, D / 2 - 0.05], [NG_DW / 2 + 0.15, NG_DH + 0.15, D / 2 - 0.05]], [[-NG_DW / 2 - 0.15, NG_DH + 0.15, D / 2 - 0.05], [NG_DW / 2 + 0.15, NG_DH + 0.15, D / 2 - 0.05]]]) ngTube(a, b, 'C', [0, 0, -1], 0.6);
    // the sign
    { const cv = document.createElement('canvas'); cv.width = 1280; cv.height = 360; NG.signTex = new THREE.CanvasTexture(cv); NG.signTex.encoding = THREE.sRGBEncoding; NG.trash.push(NG.signTex);
      NG.signMat = ngMat({ map: NG.signTex, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }, true);
      const sg = new THREE.Mesh(ngGeo(new THREE.PlaneGeometry(9.6, 2.7)), NG.signMat); sg.position.set(0, 3.2, -D / 2 + 0.08); w.add(sg); NG.sign = sg; }
    // set dressing: tool chest, tire rack with stacked tires, a lounge couch on a rug, a shop TV
    const red = ngMat({ color: 0x9e1b16, roughness: 0.28, metalness: 0.55 }), chrome = ngMat({ color: 0xdadde2, roughness: 0.12, metalness: 1 });
    for (const [x, z] of [[-W / 2 + 0.55, -5.0], [-W / 2 + 0.55, -3.3]]) { ngBox(w, 0.7, 1.05, 1.5, red, x, 0.56, z); for (let i = 0; i < 6; i++) ngBox(w, 0.02, 0.022, 1.25, chrome, x + 0.36, 0.22 + i * 0.15, z); ngBox(w, 0.72, 0.04, 1.52, ngMat({ color: 0x111113, roughness: 0.5 }), x, 1.1, z); }
    const tire = ngMat({ color: 0x0c0c0d, roughness: 0.88 }), tg = ngGeo(new THREE.TorusGeometry(0.31, 0.12, 10, 28)), rimM = ngMat({ color: 0x8d9099, roughness: 0.25, metalness: 1 }), rg = ngGeo(new THREE.CylinderGeometry(0.23, 0.23, 0.2, 20).rotateX(Math.PI / 2));
    const rack = new THREE.Group(); rack.position.set(W / 2 - 0.55, 0, -5.2); rack.rotation.y = -Math.PI / 2; w.add(rack);
    ngBox(rack, 2.4, 0.05, 0.5, steel, 0, 0.9, 0); ngBox(rack, 2.4, 0.05, 0.5, steel, 0, 1.8, 0); for (const x of [-1.18, 1.18]) for (const z of [-0.22, 0.22]) ngBox(rack, 0.04, 2.2, 0.04, steel, x, 1.1, z);
    for (const y of [1.33, 2.23]) for (let i = 0; i < 4; i++) { const t = new THREE.Mesh(tg, tire); t.position.set(-0.85 + i * 0.57, y, 0); rack.add(t); const r = new THREE.Mesh(rg, rimM); r.position.copy(t.position); rack.add(r); }
    const rug = new THREE.Mesh(ngGeo(new THREE.PlaneGeometry(3.4, 2.2).rotateX(-Math.PI / 2)), ngMat({ color: 0x1a1420, roughness: 1 })); rug.position.set(-W / 2 + 2.6, 0.006, 4.4); NG.decal.add(rug);
    const leather = ngMat({ color: 0x15110f, roughness: 0.42, metalness: 0.05 });
    const couch = new THREE.Group(); couch.position.set(-W / 2 + 0.7, 0, 4.4); couch.rotation.y = Math.PI / 2; w.add(couch);
    ngBox(couch, 2.6, 0.42, 0.95, leather, 0, 0.21, 0.05); ngBox(couch, 2.6, 0.62, 0.22, leather, 0, 0.62, -0.4); ngBox(couch, 0.24, 0.62, 0.95, leather, -1.3, 0.4, 0.05); ngBox(couch, 0.24, 0.62, 0.95, leather, 1.3, 0.4, 0.05);
    const tv = ngCanvas(512, 288, (k, sw, sh) => { const g = k.createLinearGradient(0, 0, sw, sh); g.addColorStop(0, '#120a1e'); g.addColorStop(1, '#05141c'); k.fillStyle = g; k.fillRect(0, 0, sw, sh);
      k.font = '64px Bungee, Impact, sans-serif'; k.textAlign = 'center'; k.fillStyle = '#ffb636'; k.fillText('GLITCH', sw / 2, sh / 2 + 6); k.font = '700 26px "Barlow Condensed", sans-serif'; k.fillStyle = '#e9e2d6'; k.fillText('B U I L D .   P L A Y .   G L I T C H .', sw / 2, sh / 2 + 52); });
    const tvm = new THREE.Mesh(ngGeo(new THREE.PlaneGeometry(1.9, 1.07)), ngMat({ map: tv, toneMapped: false }, true)); tvm.position.set(-W / 2 + 0.07, 1.75, 4.4); tvm.rotation.y = Math.PI / 2; w.add(tvm);
    ngBox(w, 0.05, 1.13, 1.96, ngMat({ color: 0x050505, roughness: 0.3 }), -W / 2 + 0.03, 1.75, 4.4);
    // outside: a night street through the door, a cobra-head lamp's pool of light, the houses across the street
    const lot = new THREE.Mesh(ngGeo(new THREE.PlaneGeometry(34, 26).rotateX(-Math.PI / 2)), ngMat({ color: 0x18191c, roughness: 0.9 })); lot.position.set(0, -0.01, D / 2 + 13); w.add(lot);
    const across = ngCanvas(1024, 256, (k, sw, sh) => { const g = k.createLinearGradient(0, 0, 0, sh); g.addColorStop(0, '#060912'); g.addColorStop(0.7, '#141a2a'); g.addColorStop(1, '#1d1f28'); k.fillStyle = g; k.fillRect(0, 0, sw, sh);
      for (let x = 0; x < sw; x += 150 + ngRnd() * 60) { const hh = 70 + ngRnd() * 60; k.fillStyle = '#07080b'; k.fillRect(x, sh - hh, 120, hh); k.beginPath(); k.moveTo(x - 8, sh - hh); k.lineTo(x + 60, sh - hh - 36); k.lineTo(x + 128, sh - hh); k.fill();
        for (let i = 0; i < 3; i++) if (ngRnd() < 0.55) { k.fillStyle = ngRnd() < 0.5 ? '#ffcf7a' : '#9fc4ff'; k.fillRect(x + 14 + i * 36, sh - hh + 24, 20, 16); } } });
    const ac = new THREE.Mesh(ngGeo(new THREE.PlaneGeometry(40, 10)), ngMat({ map: across, toneMapped: false }, true)); ac.position.set(0, 4.2, D / 2 + 24); ac.rotation.y = Math.PI; w.add(ac);
    const pool = new THREE.Mesh(ngGeo(new THREE.PlaneGeometry(12, 12).rotateX(-Math.PI / 2)), ngMat({ map: ngCanvas(128, 128, (k, sz) => { const g = k.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,190,110,0.55)'); g.addColorStop(1, 'rgba(255,190,110,0)'); k.fillStyle = g; k.fillRect(0, 0, sz, sz); }), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }, true));
    pool.position.set(4, 0.005, D / 2 + 9); w.add(pool);
    // the roll-up door
    const slats = ngCanvas(256, 256, (k, sz) => { k.fillStyle = '#3a3c42'; k.fillRect(0, 0, sz, sz); for (let y = 0; y < sz; y += 16) { k.fillStyle = '#24262a'; k.fillRect(0, y, sz, 3); k.fillStyle = '#4a4d54'; k.fillRect(0, y + 3, sz, 2); } });
    slats.wrapS = slats.wrapT = THREE.RepeatWrapping; slats.repeat.set(2, 4);
    NG.door = new THREE.Mesh(ngGeo(new THREE.BoxGeometry(NG_DW, NG_DH, 0.08)), ngMat({ map: slats, roughness: 0.5, metalness: 0.55 })); NG.door.position.set(0, NG_DH / 2, D / 2 + 0.05); w.add(NG.door);
    ngEnv(true);
  }
  // the reflection map the cars' paint and glass see: the same room, the tubes as bright strips in today's colors
  function ngEnv(force) {
    const key = ((S.ngTheme | 0) + '|' + NG.shop + '|' + ngPost()); if (!force && key === NG.envKey) return; NG.envKey = key;
    const room = new THREE.Scene(), tr = [], [, a, b, c] = ngTheme(), hot = 6, R0 = room; void R0;
    const box = new THREE.Mesh(new THREE.BoxGeometry(NG_W, NG_H, NG_D), new THREE.MeshBasicMaterial({ color: 0x050507, side: THREE.BackSide })); box.position.y = NG_H / 2; room.add(box); tr.push(box.geometry, box.material);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(NG_W, NG_D).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x020203 })); fl.position.y = 0.01; room.add(fl); tr.push(fl.geometry, fl.material);
    const strip = (T, k = 1) => { const col = { A: a, B: b, C: c }[T.slot], len = T.a.distanceTo(T.b), mid = T.a.clone().add(T.b).multiplyScalar(0.5);
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.14, len, 0.14), new THREE.MeshBasicMaterial({ color: lin(col, hot * k) })); m.position.copy(mid); m.quaternion.copy(T.core.quaternion); room.add(m); tr.push(m.geometry, m.material); };
    for (const T of NG.tubes) strip(T);
    // the sign as a wide glow, the shop lights as white panels
    { const m = new THREE.Mesh(new THREE.PlaneGeometry(8, 1.4), new THREE.MeshBasicMaterial({ color: lin(a, 2.2) })); m.position.set(0, 3.3, -NG_D / 2 + 0.2); room.add(m); tr.push(m.geometry, m.material); }
    if (NG.shop) for (const x of [-5.4, 0, 5.4]) for (const z of [-4, 0, 4]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.5).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 9, 9), side: THREE.DoubleSide })); m.position.set(x, NG_H - 0.2, z); room.add(m); tr.push(m.geometry, m.material); }
    { const m = new THREE.Mesh(new THREE.PlaneGeometry(NG_DW, NG_DH), new THREE.MeshBasicMaterial({ color: 0x0c1220, side: THREE.DoubleSide })); m.position.set(0, NG_DH / 2, NG_D / 2 - 0.1); room.add(m); tr.push(m.geometry, m.material); }
    for (const o of room.children) o.position.y -= 0.8;   // the probe sits at door-handle height, not on the floor
    const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(room, 0.02, 0.1, 40); pm.dispose(); tr.forEach(x => x.dispose());
    if (NG.env) NG.env.dispose(); NG.env = rt; NG.scene.environment = rt.texture;
  }
  // the overhead shop lights: a hexagon grid of LED tubes (one merged mesh), off at night, on with the button
  function ngShopLights() {
    if (NG.hex) { NG.hex.visible = NG.shop; return; }
    const segs = [], R = 0.62, dx = R * 1.5, dz = R * Math.sqrt(3);
    for (let i = -6; i <= 6; i++) for (let j = -3; j <= 2; j++) { const cx = i * dx, cz = j * dz + (i & 1 ? dz / 2 : 0) + NG_BAYZ + 0.6; if (Math.abs(cx) > 8.6 || cz < -6.2 || cz > 5) continue;
      for (let k = 0; k < 6; k++) { const a0 = k * Math.PI / 3, a1 = a0 + Math.PI / 3; segs.push([cx + Math.cos(a0) * R, cz + Math.sin(a0) * R, cx + Math.cos(a1) * R, cz + Math.sin(a1) * R]); } }
    // dedupe shared edges
    const seen = new Set(), list = []; for (const s of segs) { const k = [s[0] + s[2], s[1] + s[3]].map(v => Math.round(v * 20)).join(','); if (seen.has(k)) continue; seen.add(k); list.push(s); }
    const base = new THREE.BoxGeometry(1, 0.035, 0.05), pos = [], idx = [], P = base.attributes.position, I = base.index.array, m4 = new THREE.Matrix4(), v = new THREE.Vector3();
    for (const [x0, z0, x1, z1] of list) { const len = Math.hypot(x1 - x0, z1 - z0), ang = Math.atan2(-(z1 - z0), x1 - x0); m4.makeRotationY(ang).scale(new THREE.Vector3(len, 1, 1)).setPosition((x0 + x1) / 2, NG_H - 0.3, (z0 + z1) / 2);
      const o = pos.length / 3; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m4); pos.push(v.x, v.y, v.z); } for (const q of I) idx.push(o + q); }
    base.dispose(); const g = ngGeo(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    NG.hexMat = ngMat({ color: new THREE.Color(1, 1, 1).multiplyScalar(ngPost() ? 3.2 : 1), toneMapped: false }, true);
    NG.hex = new THREE.Mesh(g, NG.hexMat); NG.world.add(NG.hex); NG.hex.visible = NG.shop;
  }

  // ---- the planar reflection: the room mirrored under the floor, drawn at a fraction of the screen, blurred in the floor shader ----
  const _ngV2 = new THREE.Vector2();
  function ngReflect() {
    const U = NG.floor && NG.floor.material.userData.ngU; if (!U) return;
    const tier = ngTier(), on = tier !== 'low'; U.uOn.value = on ? 1 : 0; if (!on) { if (NG.rt) { NG.rt.dispose(); NG.rt = null; } return; }
    renderer.getDrawingBufferSize(_ngV2); const sc = tier === 'ultra' ? 0.5 : 0.36, w = Math.max(64, _ngV2.x * sc | 0), h = Math.max(64, _ngV2.y * sc | 0);
    const hdr = !!(window.__real && window.__real.RL_HDR && ngPost());
    if (!NG.rt || NG.rt.width !== w || NG.rt.height !== h || NG.rtHdr !== hdr) {
      if (NG.rt) NG.rt.dispose();
      NG.rt = new THREE.WebGLRenderTarget(w, h, { type: hdr ? THREE.HalfFloatType : THREE.UnsignedByteType, depthBuffer: true, stencilBuffer: false });
      NG.rtHdr = hdr; if (!hdr && !ngPost()) NG.rt.texture.encoding = THREE.sRGBEncoding;
    }
    U.tRefl.value = NG.rt.texture; U.uSrgb.value = NG.rt.texture.encoding === THREE.sRGBEncoding ? 1 : 0; U.uRes.value.copy(_ngV2); U.uBlur.value = (tier === 'ultra' ? 2.2 : 1.6) * (_ngV2.y / 900);
    const W = NG.world, fv = NG.floor.visible, dv = NG.decal.visible, cur = renderer.getRenderTarget(), ac = renderer.autoClear, sm = renderer.shadowMap.autoUpdate;
    NG.floor.visible = false; NG.decal.visible = false; for (const b of NG.bays) if (b.ao) b.ao.visible = false;
    W.scale.y = -1; W.updateMatrixWorld(true);
    renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = false;
    try { renderer.setRenderTarget(NG.rt); renderer.autoClear = true; renderer.render(NG.scene, NG.cam); }
    finally { renderer.setRenderTarget(cur); renderer.autoClear = ac; renderer.shadowMap.autoUpdate = sm; W.scale.y = 1; W.updateMatrixWorld(true); NG.floor.visible = fv; NG.decal.visible = dv; for (const b of NG.bays) if (b.ao) b.ao.visible = true; }
  }

  // ---- your cars in the bays ----
  function ngCars() { return [S.car, ...(S.garage || [])].filter(Boolean); }
  let NG_AO = null;
  function ngAoTex() {
    if (NG_AO) return NG_AO;
    NG_AO = ngCanvas(128, 256, (k, w, h) => { const im = k.createImageData(w, h), d = im.data;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = Math.abs(x / (w - 1) - 0.5) * 2, v = Math.abs(y / (h - 1) - 0.5) * 2, q = Math.max(0, 1 - Math.pow(Math.pow(u, 4) + Math.pow(v, 4), 0.25)); const i = (y * w + x) * 4; d[i] = d[i + 1] = d[i + 2] = 0; d[i + 3] = Math.pow(q, 0.8) * 245; }
      k.putImageData(im, 0, 0); }, false);
    return NG_AO;
  }
  function ngBayCar(b, c) {
    if (b.c === c && b.slot) return;
    if (b.slot) { b.slot.userData.dead = true; if (b.slot.parent) b.slot.parent.remove(b.slot); b.slot = null; b.model = null; }
    b.c = c; b.ao.visible = !!c; if (!c) return;
    const slot = b.slot = putCar(b.g, c.id, c.color, m => {
      if (slot.userData.dead) return; b.model = m; m.position.y = 0;
      try { const ab = audioBuild(c); setCarAudio(m, ab.subs.id, ab.doors.id); applyMotor(m, c); applyDrag(m, c); } catch (e) { console.warn('night garage car', e); }
      try { let ride = 0; const T = tunePerf(c); ride = ((T.rideF || 0) + (T.rideR || 0)) / 2; if (ride) { m.position.y += ride; for (const w of m.userData.wheels) w.position.y -= ride; } } catch (e) {}
      const U = m.userData; b.ao.scale.set((U.wid || 1.9) * 1.25, 1, (U.len || 4.8) * 1.12); b.aoOff = -(U.front || 2.4) + (U.len || 4.8) / 2;
      if (b.i !== 1 && typeof clodSet === 'function') try { clodSet(m, 1); } catch (e) {}
      if (b.i === 1) ngLampsApply();
    });
  }
  function ngLayout() {
    const L = NG.list = ngCars(), n = L.length, low = ngTier() === 'low';
    NG.sel = n ? ((NG.sel % n) + n) % n : 0;
    for (const b of NG.bays) {
      const off = b.i - 1; let c = null;
      if (n && !off) c = L[NG.sel];
      else if (n > 1 && !low) { if (n === 2) c = off > 0 ? L[(NG.sel + 1) % n] : null; else c = L[(NG.sel + off + n) % n]; }
      ngBayCar(b, c);
    }
    ngRenderUI();
  }
  function ngPick(d) { if (NG.phase !== 'menu' || NG.list.length < 2) return; NG.sel += d; NG.idle = 0; NG.lamps = false; ngLayout(); }
  function ngLampsApply() {
    const m = NG.bays[1] && NG.bays[1].model; if (!m) return; const L = m.userData.lamps || {}, on = NG.lamps;
    for (const k of ['head', 'drl', 'amb', 'brake']) if (L[k]) for (const g of L[k]) g.visible = on;
  }

  // ---- in and out ----
  function ngCanDrive(p) { return !!(p && p.type === 'garage' && ownsGarage(p) && S.car && driving && !foot.on && !inside && !STRIP.on && !ROLL.on && car && !KS.on && !(typeof RIDE !== 'undefined' && RIDE.with)); }
  function ngOpen(p, o = {}) {
    if (NG.on || KS.on || !ngCars().length) { if (!ngCars().length) toast('No cars to look at yet.', 'bad'); return false; }
    try { closeMenu(); } catch (e) {} try { closePhone(); } catch (e) {} showCard(null);
    NG.p = p || null; NG.at = p && ownsGarage(p) ? p : null; NG.drive = !!o.drive; NG.sel = 0; NG.swapTo = -1; NG.lamps = false; NG.photo = false; NG.shop = false;
    NG.az = innerWidth < innerHeight ? 0.3 : 0.62; NG.el = innerWidth < innerHeight ? 0.2 : 0.16; NG.zoom = 1; NG.cp = null; NG.cl = null; NG.idle = 0; NG.tubes = []; NG.trash = []; NG.envKey = '';
    if (NG.drive) { drv.v = 0; drv.gas = 0; }
    ngBuild(); ngShopLights();
    NG.bays = [-1, 0, 1].map((s, i) => { const g = new THREE.Group(); g.position.set(s * NG_BAYX, 0, NG_BAYZ); NG.world.add(g);
      const ao = new THREE.Mesh(NG.haloGeo, ngMat({ map: ngAoTex(), transparent: true, depthWrite: false, color: 0x000000 }, true)); ao.rotation.x = -Math.PI / 2; ao.renderOrder = 1; NG.decal.add(ao); ao.visible = false;
      const b = { i, g, ao, slot: null, model: null, c: null }; const sync = () => { ao.position.x = g.position.x; ao.position.z = g.position.z; }; b.sync = sync; return b; });
    for (const b of NG.bays) { b.ao.position.set(b.g.position.x, 0.004, b.g.position.z); }
    ngThemeMats(); ngLayout();
    // the tubes start dark and strike on one by one
    for (const T of NG.tubes) { T.on = 0; T.g.visible = false; }
    NG.phase = NG.drive ? 'in' : 'lights'; NG.t = 0; NG.last = 0; NG.on = true; NG.exp = renderer.toneMappingExposure; renderer.toneMappingExposure = 1.0;
    if (NG.drive) { NG.bays[1].g.position.z = NG_D / 2 + 9; NG.door.position.y = NG_DH * 1.5; }
    const el = ngUI(); el.hidden = false; el.classList.toggle('intro', NG.drive); el.classList.remove('photo');
    el.querySelector('.ng-place').textContent = (p && p.name ? p.name.replace(/ \(.*\)$/, '') : 'Your garage');
    document.body.classList.add('ng-on');
    NG.keyFn = e => { if (!NG.on) return; if (e.key === 'ArrowLeft') ngPick(-1); else if (e.key === 'ArrowRight') ngPick(1); else if (e.key === 'Escape') ngLeave(); };
    addEventListener('keydown', NG.keyFn);
    return true;
  }
  function ngLeave() {
    if (!NG.on || NG.phase === 'out') return;
    if (NG.drive) { if (NG.list[NG.sel] !== S.car) { NG.sel = 0; ngLayout(); } NG.phase = 'out'; NG.t = 0; NG.ui.classList.add('intro'); NG.lamps = true; ngLampsApply(); return; }
    ngFinish();
  }
  // "Drive this one": the picked car becomes yours to drive; the one you came in with takes its spot
  function ngDriveIt() {
    if (!NG.at || NG.phase !== 'menu') return; const c = NG.list[NG.sel]; if (!c) return;
    if (!NG.drive) {   // on foot: the yard rolls it out front, the way the Garage menu does
      const i = S.garage.indexOf(c), at = NG.at; ngFinish(); if (i >= 0) takeOut(i, at); else toast(`Your ${carLabel(carOf(c.id))} is out front.`, 'good'); return; }
    if (c !== S.car) {   // in your car: swap, then the new one backs out of the middle bay
      const i = S.garage.indexOf(c); if (i < 0) return; S.garage[i] = S.car; S.car = c; syncCarModel(); save(); refreshStats();
      const b = NG.bays[1]; NG.list = ngCars(); NG.sel = 0; b.c = S.car;   // the model in the middle bay is already this car
      toast(`Taking the ${carLabel(carOf(c.id))}. Your other car stays in its bay.`, 'good'); }
    ngLeave();
  }
  function ngFinish() {
    const p = NG.p, drove = NG.phase === 'out';
    NG.on = false; NG.phase = ''; if (NG.ui) { NG.ui.hidden = true; } document.body.classList.remove('ng-on');
    if (NG.keyFn) { removeEventListener('keydown', NG.keyFn); NG.keyFn = null; }
    renderer.toneMappingExposure = NG.exp; ngDispose();
    if (drove && p && S.car) {
      try { syncCarModel(); } catch (e) {}
      const [ox, oz] = outDir(p); const r = nearestRoad(p.x + ox * 12, p.z + oz * 12);
      if (r && driving) { drv.x = r.x + (r.horiz ? 0 : r.e.w / 4); drv.z = r.z + (r.horiz ? r.e.w / 4 : 0); drv.yaw = r.horiz ? Math.PI / 2 : 0; drv.v = 0; drv.cam.set(drv.x + Math.sin(drv.yaw) * 14, 7, drv.z + Math.cos(drv.yaw) * 14); }
    }
    try { if (S.car) dragRefresh(S.car); } catch (e) {}
    save(); refreshStats(); showCard(null);
  }
  function ngDispose() {
    for (const b of NG.bays) if (b.slot) { b.slot.userData.dead = true; if (b.slot.parent) b.slot.parent.remove(b.slot); }
    NG.bays = [];
    for (const x of NG.trash) { try { x.dispose(); } catch (e) {} }
    if (NG.env) { NG.env.dispose(); NG.env = null; } if (NG.rt) { NG.rt.dispose(); NG.rt = null; }
    NG.trash = []; NG.tubes = []; NG.scene = NG.world = NG.floor = NG.decal = NG.door = NG.hex = NG.sign = NG.signTex = NG.lights = NG.mats = null; NG_HALO = null; NG_AO = null;
  }

  // ---- every frame ----
  const _ngA = new THREE.Vector3(), _ngB = new THREE.Vector3();
  function ngStep() {
    const now = performance.now(), dt = Math.min(0.25, Math.max(0, (now - (NG.last || now)) / 1000)); NG.last = now; NG.t += dt; NG.f++;
    if (!S.car && !(S.garage || []).length) { ngFinish(); return; }
    const C = NG.bays[1], cg = C.g, door = NG.door, m = C.model;
    // drive in: door's up, the car rolls in to its bay, door comes down, then the lights strike
    if (NG.phase === 'in') { const k = Math.min(1, NG.t / 2.6), z = NG_BAYZ + (NG_D / 2 + 9 - NG_BAYZ) * Math.pow(1 - k, 2.2), dz = cg.position.z - z; cg.position.z = z; if (m) spinWheels(m, dz); if (k >= 1) { NG.phase = 'shut'; NG.t = 0; } }
    else if (NG.phase === 'shut') { const k = Math.min(1, NG.t / 1.1); door.position.y = NG_DH * 1.5 - NG_DH * (k * k * (3 - 2 * k)); if (k >= 1) { NG.phase = 'lights'; NG.t = 0; } }
    else if (NG.phase === 'lights') { if (NG.t > 2.4) { NG.phase = 'menu'; NG.ui.classList.remove('intro'); ngRenderUI(); } }
    else if (NG.phase === 'out') {
      const k1 = Math.min(1, NG.t / 1.0); door.position.y = NG_DH / 2 + NG_DH * (k1 * k1 * (3 - 2 * k1));
      // the car noses toward the back wall, so it backs out of the bay and through the door
      if (NG.t > 1.0) { const k = Math.min(1, (NG.t - 1.0) / 2.4), z = NG_BAYZ + (NG_D / 2 + 8 - NG_BAYZ) * k * k, dz = cg.position.z - z; cg.position.z = z; if (m) spinWheels(m, dz); if (k >= 1) { ngFinish(); return; } }
    }
    for (const b of NG.bays) { b.ao.position.x = b.g.position.x; b.ao.position.z = b.g.position.z + (b.aoOff || 0); }
    // the tubes: each strikes with a flicker, then holds a faint hum
    const lt = NG.phase === 'lights' || NG.phase === 'menu' || NG.phase === 'out' ? (NG.phase === 'lights' ? NG.t : 9) : -1;
    let lit = 0;
    for (const T of NG.tubes) {
      let v = 0; if (lt >= T.t0) { const a = lt - T.t0; v = a > 0.55 ? 1 : (Math.sin(a * 83 + T.fl) > 0.1 && Math.sin(a * 31 + T.fl * 2) > -0.4 ? 1 : 0); }
      if (v !== T.on) { T.on = v; T.g.visible = !!v; } lit += v;
    }
    const lk = NG.tubes.length ? lit / NG.tubes.length : 0, hum = 0.97 + 0.03 * Math.sin(now * 0.05);
    if (NG.lights) { NG.lights.a.intensity = 1.6 * lk * hum; NG.lights.b.intensity = 1.6 * lk * hum; NG.lights.s.intensity = NG.shop ? 3.4 : 0.9 * lk; NG.lights.s.color.setRGB(NG.shop ? 1 : 0.8, NG.shop ? 0.97 : 0.75, NG.shop ? 0.92 : 0.9);
      { const U2 = m && m.userData, fz = cg.position.z - (U2 ? U2.front : 2.4) + 0.1; NG.lights.h.position.set(0, 0.72, fz); NG.lights.h.target.position.set(0, 0.45, fz - 6);
        NG.lights.h.intensity += ((NG.lamps && m ? 7 : 0) - NG.lights.h.intensity) * Math.min(1, dt * 10); }
      const hk = NG.shop ? 1.25 : 0.22; NG.hemi.intensity += (hk - NG.hemi.intensity) * Math.min(1, dt * 8); NG.hemi.color.setHex(NG.shop ? 0xf4f6ff : 0x5a6478); }
    if (NG.signMat) NG.signMat.opacity = lt > 1.2 ? (lt > 1.7 ? 1 : (Math.sin(lt * 60) > 0 ? 1 : 0.15)) : 0;
    if (NG.signMat) NG.signMat.color.setScalar(ngPost() ? 2.0 : 1);
    ngEnv(false);
    ngPad(dt);
    // camera: orbit the car in the middle bay; it drifts slowly round when you leave it alone
    const asp = innerWidth / Math.max(1, innerHeight), cam = NG.cam; cam.aspect = asp; cam.fov = asp < 0.8 ? 60 : 42;
    const U = m && m.userData, len = U ? U.len : 4.8, cz = cg.position.z + (U ? -U.front + U.len / 2 : 0);
    const want = _ngA, look = _ngB;
    if (NG.phase === 'in' || NG.phase === 'shut') { want.set(-3.6, 1.35, NG_BAYZ - 5.2); look.set(0, 0.7, cz); }
    else if (NG.phase === 'out' && NG.t > 1.0) { want.set(3.8, 1.5, NG_BAYZ - 4.6); look.set(0, 0.8, cz); }
    else {
      if (NG.phase === 'menu' && !NG.drags.size) { NG.idle += dt; if (NG.idle > 6) NG.az += dt * 0.09; }
      const el = clamp(NG.el, 0.02, 1.1), ux = Math.sin(NG.az) * Math.cos(el), uy = Math.sin(el), uz = Math.cos(NG.az) * Math.cos(el);
      let d = len * 1.38 * NG.zoom * (asp < 0.8 ? 1.4 : 1);
      // stay in the room and out of the cars in the next bays: pull in along the same line instead of sliding sideways
      const side = NG.bays[0].c || NG.bays[2].c, xm = NG_W / 2 - 0.5;
      if (Math.abs(ux) * d > xm) d = xm / Math.abs(ux);
      // a car parked next door fills x 4..6.8 along its own length: back off only while the camera would be inside it
      if (side) for (let i = 0; i < 80; i++) { const x = Math.abs(ux * d), z = cz + uz * d, y = 0.62 + uy * d; if (!(x > NG_BAYX - 1.45 && x < NG_BAYX + 1.45 && z > NG_BAYZ - 3.3 && z < NG_BAYZ + 3.1 && y < 1.7)) break; d -= 0.1; }
      if (uz * d + cz > NG_D / 2 - 0.5) d = (NG_D / 2 - 0.5 - cz) / uz; if (uz * d + cz < -NG_D / 2 + 0.5) d = (-NG_D / 2 + 0.5 - cz) / uz;
      if (0.62 + uy * d > NG_H - 0.5) d = (NG_H - 1.12) / uy;
      d = Math.max(d, len * 0.62);
      want.set(ux * d, 0.62 + uy * d, cz + uz * d); look.set(0, 0.62, cz);
      want.y = clamp(want.y, 0.22, NG_H - 0.4);
    }
    if (!NG.cp) { NG.cp = want.clone(); NG.cl = look.clone(); }
    const k = 1 - Math.exp(-dt * (NG.phase === 'menu' ? 6 : 3)); NG.cp.lerp(want, k); NG.cl.lerp(look, 1 - Math.exp(-dt * 6));
    cam.position.copy(NG.cp); cam.lookAt(NG.cl);
    // lift the car into the space above the bottom bar
    if ((NG.f & 15) === 1 && NG.ui) { const bt = NG.ui.querySelector('.ng-bot').getBoundingClientRect(); NG.offT = NG.phase === 'menu' && !NG.photo ? Math.max(0, innerHeight - bt.top) * 0.42 : 0; }
    NG.off = (NG.off || 0) + ((NG.offT || 0) - (NG.off || 0)) * Math.min(1, dt * 5);
    if (NG.off > 0.5) cam.setViewOffset(innerWidth, innerHeight, 0, NG.off, innerWidth, innerHeight); else cam.clearViewOffset();
    cam.updateProjectionMatrix();
    for (const b of NG.bays) if (b.model) stepPanels(b.model, dt);
  }

  // ---- the buttons ----
  function ngUI() {
    if (NG.ui) return NG.ui;
    const st = document.createElement('style'); st.textContent = `
body.ng-on > *:not(#stage):not(#ng):not(#toast):not(#loading):not(script):not(style):not(link) { visibility: hidden !important; }
#ng { position: fixed; inset: 0; z-index: 7; pointer-events: none; font-family: var(--body); color: var(--fg); }
#ng[hidden] { display: none; }
#ng .ng-touch { position: absolute; inset: 0; pointer-events: auto; touch-action: none; }
#ng .ng-top { position: absolute; left: calc(env(safe-area-inset-left, 0px) + 14px); right: calc(env(safe-area-inset-right, 0px) + 14px); top: calc(env(safe-area-inset-top, 0px) + 10px); display: flex; justify-content: space-between; align-items: flex-start; }
#ng .ng-brand b { display: block; font-family: var(--display); font-weight: 400; font-size: 21px; color: #fff; text-shadow: 0 0 10px #ff3d7f, 0 0 22px #ff3d7f; letter-spacing: 0.03em; }
#ng .ng-brand span { display: block; font-size: 12px; letter-spacing: 0.3em; text-transform: uppercase; color: #cfc6dc; margin-top: 3px; }
#ng .ng-x { pointer-events: auto; min-width: 44px; min-height: 44px; border-radius: 12px; background: rgba(10,8,14,0.7); border: 1px solid rgba(255,255,255,0.18); color: #fff; font: 700 15px var(--body); padding: 0 14px; }
#ng .ng-bot { position: absolute; left: 50%; transform: translateX(-50%); bottom: calc(env(safe-area-inset-bottom, 0px) + 10px); width: min(640px, calc(100vw - 24px)); pointer-events: auto; transition: opacity .3s, transform .3s; }
#ng .ng-car { display: flex; align-items: center; gap: 8px; background: linear-gradient(90deg, rgba(14,10,20,0.86), rgba(10,14,20,0.86)); border: 1px solid rgba(255,255,255,0.12); border-radius: 14px; padding: 6px; box-shadow: 0 0 24px rgba(255,61,127,0.18); }
#ng .ng-car button.ar { flex: 0 0 46px; height: 46px; border-radius: 11px; border: 1px solid rgba(255,255,255,0.16); background: rgba(255,255,255,0.05); color: #fff; font-size: 22px; }
#ng .ng-car .tx { flex: 1; min-width: 0; text-align: center; }
#ng .ng-car .tx b { display: block; font-size: 17px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#ng .ng-car .tx span { display: block; font-size: 13px; color: #b9b0c6; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#ng .ng-chips { display: flex; gap: 6px; margin-top: 7px; justify-content: center; flex-wrap: wrap; }
#ng .ng-chips button { min-height: 40px; padding: 0 12px; border-radius: 20px; border: 1px solid rgba(255,255,255,0.16); background: rgba(10,8,14,0.78); color: #fff; font: 700 14px var(--body); }
#ng .ng-chips button.on { border-color: #ffb636; color: #ffb636; }
#ng .ng-chips button.go { background: #ffb636; color: #16121c; border: 0; }
#ng.intro .ng-bot, #ng.photo .ng-bot, #ng.photo .ng-top { opacity: 0; pointer-events: none; transform: translateX(-50%) translateY(20px); }
#ng.photo .ng-top { transform: none; }
#ng .ng-hint { position: absolute; left: 0; right: 0; bottom: calc(env(safe-area-inset-bottom, 0px) + 14px); text-align: center; font-size: 13px; color: rgba(255,255,255,0.55); pointer-events: none; display: none; }
#ng.photo .ng-hint { display: block; }
`;
    document.head.append(st);
    const el = NG.ui = document.createElement('div'); el.id = 'ng'; el.hidden = true;
    el.innerHTML = `<div class="ng-touch"></div>
      <div class="ng-top"><div class="ng-brand"><b>NIGHT GARAGE</b><span class="ng-place"></span></div><button class="ng-x" data-a="leave">✕ Leave</button></div>
      <div class="ng-bot"><div class="ng-car"><button class="ar" data-a="prev">‹</button><div class="tx"><b></b><span></span></div><button class="ar" data-a="next">›</button></div>
        <div class="ng-chips"><button data-a="theme">🎨 <span></span></button><button data-a="shop">💡 Shop lights</button><button data-a="lamps">🔦 Car lights</button><button data-a="photo">📷 Photo</button><button data-a="drive" class="go">🚗 Drive it</button></div></div>
      <div class="ng-hint">Tap to bring the buttons back</div>`;
    document.body.append(el);
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a;
      if (a === 'leave') ngLeave(); else if (a === 'prev') ngPick(-1); else if (a === 'next') ngPick(1);
      else if (a === 'theme') { S.ngTheme = ((S.ngTheme | 0) + 1) % NG_THEMES.length; save(); ngThemeMats(); }
      else if (a === 'shop') { NG.shop = !NG.shop; ngShopLights(); ngRenderUI(); }
      else if (a === 'lamps') { NG.lamps = !NG.lamps; ngLampsApply(); ngRenderUI(); }
      else if (a === 'photo') { NG.photo = true; el.classList.add('photo'); }
      else if (a === 'drive') ngDriveIt();
    });
    // drag to look round the car, pinch to zoom, tap in photo mode to bring the buttons back
    const tp = el.querySelector('.ng-touch'); let moved = 0;
    tp.addEventListener('pointerdown', e => { NG.drags.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = 0; NG.idle = 0; if (NG.drags.size === 2) { const [p, q] = [...NG.drags.values()]; NG.pinch = Math.hypot(p.x - q.x, p.y - q.y); } });
    tp.addEventListener('pointermove', e => { const d = NG.drags.get(e.pointerId); if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; moved += Math.abs(dx) + Math.abs(dy);
      if (NG.drags.size === 1) { NG.az -= dx * 0.008; NG.el = clamp(NG.el + dy * 0.005, 0.02, 1.1); }
      d.x = e.clientX; d.y = e.clientY;
      if (NG.drags.size === 2) { const [p, q] = [...NG.drags.values()], dd = Math.hypot(p.x - q.x, p.y - q.y); if (NG.pinch) NG.zoom = clamp(NG.zoom * NG.pinch / dd, 0.6, 1.7); NG.pinch = dd; } });
    const up = e => { NG.drags.delete(e.pointerId); NG.pinch = 0; if (moved < 8 && NG.photo) { NG.photo = false; el.classList.remove('photo'); } };
    tp.addEventListener('pointerup', up); tp.addEventListener('pointercancel', up);
    tp.addEventListener('wheel', e => { NG.zoom = clamp(NG.zoom * (1 + e.deltaY * 0.001), 0.6, 1.7); }, { passive: true });
    return el;
  }
  function ngRenderUI() {
    const el = NG.ui; if (!el) return; const c = NG.list[NG.sel], n = NG.list.length;
    el.querySelector('.ng-car b').textContent = c ? carLabel(carOf(c.id)) : 'No car';
    el.querySelector('.ng-car span').textContent = c ? `${c === S.car ? 'Driving it' : 'Stored'} · ${carHp(c)} hp · ${carHealth(c)}% · ${NG.sel + 1} of ${n}` : '';
    for (const a of ['prev', 'next']) el.querySelector(`[data-a="${a}"]`).style.visibility = n > 1 ? '' : 'hidden';
    el.querySelector('[data-a="shop"]').classList.toggle('on', NG.shop); el.querySelector('[data-a="lamps"]').classList.toggle('on', NG.lamps);
    const dr = el.querySelector('[data-a="drive"]'); dr.hidden = !NG.at; if (NG.at) dr.textContent = c === S.car ? (NG.drive ? '🚗 Drive out' : '🚗 Take it out') : '🚗 Drive this one';
    el.querySelector('[data-a="theme"] span').textContent = ngTheme()[0];
  }
  // Xbox / standard pad: LB / RB or the D-pad change car, A drives it, B leaves, X neon color, Y car lights, right stick looks round
  function ngPad(dt) {
    const pads = navigator.getGamepads ? navigator.getGamepads() : []; let p = null; for (const x of pads) if (x && x.connected !== false) { p = x; break; } if (!p) return;
    const b = i => !!(p.buttons[i] && p.buttons[i].pressed), now = { a: b(0), b: b(1), x: b(2), y: b(3), l: b(4) || b(14), r: b(5) || b(15) }, pr = NG.pad;
    if (NG.phase === 'menu') {
      if (now.l && !pr.l) ngPick(-1); if (now.r && !pr.r) ngPick(1); if (now.b && !pr.b) ngLeave(); if (now.a && !pr.a && NG.at) ngDriveIt();
      if (now.x && !pr.x) { S.ngTheme = ((S.ngTheme | 0) + 1) % NG_THEMES.length; save(); ngThemeMats(); } if (now.y && !pr.y) { NG.lamps = !NG.lamps; ngLampsApply(); ngRenderUI(); }
      const rx = p.axes[2] || 0, ry = p.axes[3] || 0; if (Math.abs(rx) > 0.15) { NG.az -= rx * dt * 1.8; NG.idle = 0; } if (Math.abs(ry) > 0.15) { NG.el = clamp(NG.el + ry * dt * 1.0, 0.02, 1.1); NG.idle = 0; }
    }
    NG.pad = now;
  }

  // ---- ways in: pull into a garage you own in your car; the Garage menu; the phone's Garage app ----
  const _ngPullIn = pullIn;
  pullIn = function () { const p = cardPlace; if (ngCanDrive(p) && ngOpen(p, { drive: true })) return; return _ngPullIn.apply(this, arguments); };
  const _ngShowCard = showCard;
  showCard = function (p, mode) {
    const r = _ngShowCard.apply(this, arguments);
    try {
      if (p && mode === 'near' && ngCanDrive(p)) {
        const act = document.getElementById('c-act'), go = act.querySelector('.btn.go');
        if (go && !act.querySelector('[data-ng]')) { go.innerHTML = '🌃 Pull into the garage'; const w = btn('Walk in', () => { drv.v = 0; enterInterior(p); }); w.dataset.ng = '1'; act.append(w); }
      }
    } catch (e) {}
    return r;
  };
  const _ngGarageMenu = MENUS.garage;
  MENUS.garage = function (here) {
    const m = _ngGarageMenu.apply(this, arguments);
    try { if (m && m.rows && ngCars().length) m.rows.unshift({ t: '🌃 Night garage', s: 'Your cars under the neon: look them over, pick one', btn: 'Open', act: () => { closeMenu(); ngOpen(here && ownsGarage(here) ? here : null); } }); } catch (e) {}
    return m;
  };
  const _ngGarageApp = garageApp;
  garageApp = function (sc) {
    const r = _ngGarageApp.apply(this, arguments);
    try { const body = sc.querySelector('.ph-body'); if (body && ngCars().length && !body.querySelector('[data-ng]')) {
      const b = document.createElement('button'); b.className = 'go-row click'; b.dataset.ng = '1'; b.innerHTML = '<span class="ic">🌃</span><div><b>Night garage</b><span>Look over your cars under the neon</span></div>';
      b.onclick = () => { if (driving && !foot.on && Math.abs(drv.v) > 2) { toast('Pull over first.', 'bad'); return; } const here = inside && IN.place && ownsGarage(IN.place) ? IN.place : null; ngOpen(here); };
      const top = body.querySelector('.hu-top'); if (top) top.after(b); else body.prepend(b); } } catch (e) {}
    return r;
  };
  window.__ng = { NG, NG_THEMES, ngOpen, ngLeave, ngPick, ngDriveIt, ngCanDrive, ngReflect, ngTier, places: () => DATA.P, gpu: () => Object.assign({}, renderer.info.memory) };
  // ==== neon night garage (end) ====
