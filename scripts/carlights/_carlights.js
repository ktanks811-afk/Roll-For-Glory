  // ==== car lights (begin) ====
  // Real headlights and taillights for every 3D car (2026-12-15, "Improved headlight and taillight effects").
  // One manager lights every running car near you: yours, the AI regulars, cops, racers, meet cars and other players.
  //  - lens glow: a hot core and a soft halo on each lamp, brighter when it points at you, never smaller than a few pixels far away
  //  - the beam on the road: low beams cut off sharp and reach further on the right (US pattern), high beams throw long and wide,
  //    bright near the car and falling off with distance; a red glow behind, white when backing up
  //  - light shafts in the air: faint on a clear night, thick in rain and fog (High/Ultra only)
  //  - wet roads: every lamp lays a long shimmering streak on the wet pavement toward you
  //  - taillights: dim running lights with the headlights, about 4x brighter under braking; reverse lamps; amber signals
  //  - bulbs: halogen (warm), HID (cool blue-white) or LED (crisp white); every car picks by its year, yours can be changed
  //  - other players see your headlights, high beams, brakes, reverse and signals (one small number in the state packet)
  // Cost: four draw calls for every lamp in view together (instanced), no new real lights, no new shader per car.
  // Low graphics keeps the glows, the beams on the road and the wet streaks for fewer cars; no light shafts.
  const CL = { on: true, N: phone ? 14 : 28, R: phone ? 260 : 420, cand: [], gatherF: -99, anchors: new Map(), mats: new Map(), stats: {}, t: 0,
    mode: (() => { try { return localStorage.getItem('mw3d.hl') || 'auto'; } catch (e) { return 'auto'; } })(), lastLt: -1 };
  const CL_BULB = { hal: [1.0, 0.8, 0.56], hid: [0.84, 0.92, 1.0], led: [0.94, 0.97, 1.0] };
  const CL_BULB_NAME = { hal: 'Halogen', hid: 'HID xenon', led: 'LED' };
  const CL_RED = [1.0, 0.06, 0.035], CL_AMBER = [1.0, 0.45, 0.04], CL_REV = [0.95, 0.97, 1.0];
  function clTier() { const g = window.__gfx, R = window.__real && window.__real.RL; return (g && g.tier) || (R && R.tier) || 'high'; }
  function clPost() { const R = window.__real && window.__real.RL; return !!(R && R.post); }
  function clYear(id) { const m = /_(19|20)(\d\d)$/.exec(id || ''); return m ? +(m[1] + m[2]) : 2015; }
  function clBulbOf(id, pick) { if (pick && CL_BULB[pick]) return pick; const y = clYear(id); return y >= 2014 ? 'led' : y >= 2004 ? 'hid' : 'hal'; }
  // how dark it is (0 day .. 1 night) and how much rain is falling (0..1)
  function clDark() { return timeName === 'night' ? 1 : timeName === 'sunset' ? 0.5 : 0; }
  function clRain() { const W = window.__wx; return W && W.on ? clamp((W.ov || 0) * (W.rain || 0), 0, 1) : 0; }
  function clWet() { const W = window.__wx; return W && W.on ? clamp(W.wet || 0, 0, 1) : 0; }

  // ---------- where the lamps are on a model (in its own frame: -z forward, +x right), found once per car type ----------
  const _clM = new THREE.Matrix4(), _clInv = new THREE.Matrix4(), _clB = new THREE.Box3(), _clV = new THREE.Vector3(), _clC = new THREE.Color();
  function clBoxOf(root, inv, skip) {
    const box = new THREE.Box3();
    root.traverse(o => { if (!o.isMesh || !o.geometry || !o.geometry.attributes.position || (skip && skip.has(o))) return; const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); _clM.multiplyMatrices(inv, o.matrixWorld); _clB.copy(g.boundingBox).applyMatrix4(_clM); box.union(_clB); });
    return box;
  }
  function clLampLike(mt) {
    if (!mt || mt.userData && mt.userData.paint) return 0;
    const c = mt.color; if (!c) return 0;
    const em = mt.emissive ? mt.emissive.r + mt.emissive.g + mt.emissive.b : 0;
    if (!mt.isMeshBasicMaterial && em < 0.06) return 0;
    const mx = Math.max(c.r, c.g, c.b), mn = Math.min(c.r, c.g, c.b);
    if (mn > 0.55 && mx - mn < 0.35) return 1;                       // clear / white lens: a headlamp
    if (c.r > 0.35 && c.g < c.r * 0.45 && c.b < c.r * 0.45) return 2; // red lens: a taillamp
    return 0;
  }
  function clAnchorsOf(m, id) {
    if (CL.anchors.has(id)) return CL.anchors.get(id);
    let A = null;
    try {
      m.updateMatrixWorld(true); _clInv.copy(m.matrixWorld).invert();
      const U = m.userData, L = U.lamps || {}, lampMeshes = new Set();
      if (U.lamps) for (const l of Object.values(U.lamps)) l.forEach(g => g.traverse(o => { if (o.isMesh) lampMeshes.add(o); }));
      const box = clBoxOf(m, _clInv, null); if (box.isEmpty()) throw new Error('empty');
      const W = box.max.x - box.min.x, H = box.max.y - box.min.y, Ln = box.max.z - box.min.z, cx = (box.min.x + box.max.x) / 2;
      // lamps from the car's own lamp groups, split left / right
      let chmsl = null, chmslG = -1;
      const fromGroups = (list, tail) => {
        const side = [new THREE.Box3(), new THREE.Box3()];
        for (const [gi, g] of (list || []).entries()) { const b = clBoxOf(g, _clInv, null); if (b.isEmpty()) continue; const c = (b.min.x + b.max.x) / 2;
          // the third brake light up high in the middle is its own lamp
          if (tail && Math.abs(c - cx) < 0.15 && b.max.x - b.min.x < W * 0.45 && b.min.y > box.min.y + H * 0.62) { const q = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()); chmsl = { p: [q.x, q.y, q.z], r: clamp(s.x * 0.35, 0.05, 0.2) }; chmslG = gi - (L.tail ? L.tail.length : 0); continue; }
          side[c < cx - 0.05 ? 0 : 1].union(b); }
        const out = []; for (const b of side) if (!b.isEmpty()) { const c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()); out.push({ p: [c.x, c.y, c.z], r: clamp(Math.max(s.x, s.y) * 0.5, 0.07, 0.32) }); }
        // one lamp in the middle (bikes) stays one; a lamp bar across the middle becomes two
        if (out.length === 1 && Math.abs(out[0].p[0] - cx) < 0.12 && W > 1.2) { const o = out[0]; return [{ p: [cx - W * 0.33, o.p[1], o.p[2]], r: o.r }, { p: [cx + W * 0.33, o.p[1], o.p[2]], r: o.r }]; }
        return out;
      };
      let heads = U.lamps && L.head ? fromGroups(L.head) : [], tails = U.lamps && (L.tail || L.brake) ? fromGroups([...(L.tail || []), ...(L.brake || [])], true) : [];
      // no lamp groups: look for the lens materials (white glowing up front, red glowing at the back), vertex by vertex
      if (!heads.length || !tails.length) {
        const bins = [[], []].map(() => [0, 1].map(() => ({ n: 0, x: 0, y: 0, z: 0, x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9 })));
        m.traverse(o => {
          if (!o.isMesh || lampMeshes.has(o) || !o.geometry || !o.geometry.attributes.position) return;
          const mats = Array.isArray(o.material) ? o.material : [o.material], kinds = mats.map(clLampLike); if (!kinds.some(Boolean)) return;
          const P = o.geometry.attributes.position, grp = o.geometry.groups && o.geometry.groups.length && Array.isArray(o.material) ? o.geometry.groups : null, idx = o.geometry.index;
          _clM.multiplyMatrices(_clInv, o.matrixWorld); const step = Math.max(1, Math.floor(P.count / 4000));
          const visit = (vi, kind) => { _clV.fromBufferAttribute(P, vi).applyMatrix4(_clM); const front = _clV.z < box.min.z + Ln * 0.2, back = _clV.z > box.max.z - Ln * 0.2;
            if (kind === 1 && !front || kind === 2 && !back) return; const b = bins[kind - 1][_clV.x < cx ? 0 : 1]; b.n++; b.x += _clV.x; b.y += _clV.y; b.z += _clV.z; b.x0 = Math.min(b.x0, _clV.x); b.x1 = Math.max(b.x1, _clV.x); b.y0 = Math.min(b.y0, _clV.y); b.y1 = Math.max(b.y1, _clV.y); };
          if (grp) { for (const gq of grp) { const k = kinds[gq.materialIndex]; if (!k) continue; for (let i = gq.start; i < gq.start + gq.count; i += step) visit(idx ? idx.getX(i) : i, k); } }
          else { const k = kinds[0]; for (let i = 0; i < P.count; i += step) visit(i, k); }
        });
        const take = side => side.filter(b => b.n >= 3).map(b => ({ p: [b.x / b.n, b.y / b.n, b.z / b.n], r: clamp(Math.max(b.x1 - b.x0, b.y1 - b.y0) * 0.5, 0.07, 0.3) }));
        if (!heads.length) heads = take(bins[0]); if (!tails.length) tails = take(bins[1]);
      }
      // nothing found: the usual spots on a car of this size
      if (!heads.length) heads = (W > 1.2 ? [-1, 1] : [0]).map(s => ({ p: [cx + s * (W / 2 - 0.36), box.min.y + H * 0.47, box.min.z + 0.08], r: 0.14 }));
      if (!tails.length) tails = (W > 1.2 ? [-1, 1] : [0]).map(s => ({ p: [cx + s * (W / 2 - 0.3), box.min.y + H * 0.58, box.max.z - 0.06], r: 0.12 }));
      // the lamp faces sit a hair outside the lens so the glow isn't buried in the body
      for (const h of heads) h.p[2] = Math.min(h.p[2], box.min.z + 0.5) - 0.04;
      for (const t of tails) t.p[2] = Math.max(t.p[2], box.max.z - 0.5) + 0.04;
      const hs = heads.length > 1 ? Math.abs(heads[0].p[0] - heads[heads.length - 1].p[0]) / 2 : 0.15;
      A = { heads, tails, chmsl, chmslG, gy: box.min.y, front: box.min.z, back: box.max.z, W, H, hs, bike: W < 1.2 };
    } catch (er) { A = null; }
    CL.anchors.set(id, A); return A;
  }

  // ---------- the lit lamp lenses on cars that have lamp groups: HDR copies so the bloom catches them ----------
  // (two copies of each lens material: the dim one for running lights, the bright one for brakes and beams)
  function clLensMat(mt, k) {
    if (!mt || !mt.isMeshBasicMaterial) return mt;
    const key = mt.uuid + ':' + k; let c = CL.mats.get(key);
    if (!c) { c = mt.clone(); c.color.copy(mt.color).multiplyScalar(k); c.toneMapped = false; c.userData = Object.assign({}, mt.userData, { clLens: true }); CL.mats.set(key, c); }
    return c;
  }
  function clLens(groups, k) {
    if (!groups) return;
    for (const g of groups) for (const o of g.children) if (o.isMesh) {
      const base = o.userData.clBase || (o.userData.clBase = o.material);
      const want = k === 1 ? base : clLensMat(base, k); if (o.material !== want) o.material = want;
    }
  }

  // ---------- the four instanced draws ----------
  const CL_FOG = { near: { value: 700 }, far: { value: 4800 }, col: { value: new THREE.Color() } };
  const clFogV = 'varying float vFog;', clFogF = 'uniform float fogNear, fogFar; varying float vFog;';
  const clFogVmain = 'vFog = -mv.z;', clFogFmain = 'float fogK = 1.0 - smoothstep( fogNear, fogFar, vFog );';
  function clGeo(quad, n, attrs) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(quad, 3));
    for (const [name, size] of attrs) { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * size), size); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); }
    g.instanceCount = 0; g.userData.keep = true; return g;
  }
  const CL_QUAD = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0];
  function clMat(vs, fs, blend, extra) {
    const m = new THREE.ShaderMaterial(Object.assign({ vertexShader: vs, fragmentShader: fs, uniforms: Object.assign({ fogNear: CL_FOG.near, fogFar: CL_FOG.far }, (extra && extra.uniforms) || {}),
      transparent: true, depthWrite: false, toneMapped: false, fog: false }, blend === 'light' ? { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor } : { blending: THREE.AdditiveBlending }, (extra && extra.opts) || {}));
    return m;
  }
  const CL_MAX = { glow: 512, pool: 96, cone: 96, wet: 320 };
  const CLD = {};
  function clBuild() {
    if (CLD.glow) return;
    // 1) lens glows: billboards; iP world pos, iD the way the lamp points (w = how wide it shines), iC colour * strength, w = size
    CLD.glow = new THREE.Mesh(clGeo(CL_QUAD, CL_MAX.glow, [['iP', 3], ['iD', 4], ['iC', 4]]), clMat(`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      attribute vec3 iP; attribute vec4 iD; attribute vec4 iC; varying vec2 vUv; varying vec3 vC; varying float vK; ${clFogV} uniform float uPx;
      void main() {
        vec3 toCam = normalize( cameraPosition - iP ); float f = dot( iD.xyz, toCam );
        float k = mix( smoothstep( -0.1, 0.85, f ), 1.0, iD.w ); vK = k;
        vec4 mv = viewMatrix * vec4( iP, 1.0 ); float dist = max( 0.1, -mv.z );
        mv.xyz += normalize( -mv.xyz ) * min( 0.35, dist * 0.3 );
        float sz = max( iC.w * ( 0.45 + 0.55 * k ), dist * uPx );
        mv.xy += position.xy * sz; vUv = position.xy; vC = iC.rgb;
        ${clFogVmain}
        gl_Position = projectionMatrix * mv;
        #include <logdepthbuf_vertex>
      }`, `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec2 vUv; varying vec3 vC; varying float vK; ${clFogF} uniform float uHalo;
      void main() {
        #include <logdepthbuf_fragment>
        float r = length( vUv ); if ( r > 1.0 ) discard;
        float core = exp( -r * r * 22.0 ), halo = exp( -r * 4.0 ) * ( 1.0 - r );
        float streak = exp( -abs( vUv.y ) * 26.0 ) * ( 1.0 - abs( vUv.x ) ) * 0.35;
        ${clFogFmain}
        gl_FragColor = vec4( vC * ( core * 3.0 + halo * uHalo + streak * vK ) * vK * fogK, 1.0 );
      }`, 'add', { uniforms: { uPx: { value: 0.004 }, uHalo: { value: 0.6 } } }));
    // 2) light on the ground: one quad per beam lying on the road under the car; iA = x, y, z, yaw; iB = reach, half width at the lamps, strength, kind
    //    kind 0 low beam, 1 high beam, 2 tail glow, 3 reverse lamps
    CLD.pool = new THREE.Mesh(clGeo([-1, 0, 0, 1, 0, 0, 1, 0, 1, -1, 0, 0, 1, 0, 1, -1, 0, 1], CL_MAX.pool, [['iA', 4], ['iB', 4], ['iC', 3]]), clMat(`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      attribute vec4 iA; attribute vec4 iB; attribute vec3 iC; varying vec2 vL; varying vec4 vB; varying vec3 vC; ${clFogV}
      void main() {
        float back = iB.w > 1.5 ? 1.0 : 0.0, reach = iB.x, kind = iB.w;
        float spread = kind < 0.5 ? 0.62 : kind < 1.5 ? 0.78 : 1.1;
        float wFar = iB.y + reach * spread;
        float d = position.z * reach, lat = position.x * wFar;
        vec3 loc = vec3( lat, 0.0, back > 0.5 ? d : -d );
        float c = cos( iA.w ), s = sin( iA.w );
        vec3 w = vec3( iA.x + loc.x * c + loc.z * s, iA.y, iA.z - loc.x * s + loc.z * c );
        vL = vec2( lat, d ); vB = iB; vC = iC;
        vec4 mv = viewMatrix * vec4( w, 1.0 );
        ${clFogVmain}
        gl_Position = projectionMatrix * mv;
        #include <logdepthbuf_vertex>
      }`, `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec2 vL; varying vec4 vB; varying vec3 vC; ${clFogF}
      void main() {
        #include <logdepthbuf_fragment>
        float lat = vL.x, d = vL.y, reach = vB.x, hw = vB.y, kind = vB.w, I = 0.0;
        if ( kind < 1.5 ) {
          // headlamps: two overlapping lobes, a dark gap right at the bumper, the cut-off a little further on the right side
          float hi = kind > 0.5 ? 1.0 : 0.0;
          float cut = reach * ( hi > 0.5 ? 1.0 : mix( 0.72, 1.0, smoothstep( -2.0, 3.0, lat ) ) );
          float ang = atan( abs( lat ) - hw * 0.6, max( d, 0.3 ) );
          float cone = 1.0 - smoothstep( hi > 0.5 ? 0.42 : 0.32, hi > 0.5 ? 0.66 : 0.52, ang );
          float near = smoothstep( 0.6, 4.0, d ), far = 1.0 - smoothstep( cut * 0.55, cut, d );
          float hot = 1.0 / ( 1.0 + pow( d / ( hi > 0.5 ? 22.0 : 13.0 ), 2.0 ) );
          float lobes = 0.75 + 0.25 * cos( clamp( lat / max( hw, 0.3 ), -1.0, 1.0 ) * 3.14159 );
          I = cone * near * far * ( 0.25 + 0.75 * hot ) * mix( 1.0, lobes, 1.0 - smoothstep( 2.0, 9.0, d ) );
        } else {
          // the red glow behind the car (or white when reversing): soft, falls off fast
          float r = length( vec2( lat / max( hw + d * 0.6, 0.4 ), d / reach ) );
          I = exp( -r * r * 3.0 ) * smoothstep( 0.0, 0.4, d );
        }
        ${clFogFmain}
        gl_FragColor = vec4( vC * vB.z * I * fogK, 1.0 );
      }`, 'add', { opts: { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 } }));
    // 3) light shafts in the air: a cone from each headlamp; iP lamp, iD direction (w = length), iC colour * strength (w = end radius)
    const seg = 14, cone = []; for (let i = 0; i < seg; i++) { const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2; cone.push(Math.cos(a0), Math.sin(a0), 0, Math.cos(a1), Math.sin(a1), 0, Math.cos(a1), Math.sin(a1), 1, Math.cos(a0), Math.sin(a0), 0, Math.cos(a1), Math.sin(a1), 1, Math.cos(a0), Math.sin(a0), 1); }
    CLD.cone = new THREE.Mesh(clGeo(cone, CL_MAX.cone, [['iP', 3], ['iD', 4], ['iC', 4]]), clMat(`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      attribute vec3 iP; attribute vec4 iD; attribute vec4 iC; varying float vT; varying vec3 vN; varying vec3 vV; varying vec3 vC; ${clFogV}
      void main() {
        vec3 z = normalize( iD.xyz ), x = normalize( cross( vec3( 0.0, 1.0, 0.0 ), z ) ), y = cross( z, x );
        float t = position.z, rad = 0.12 + t * iC.w;
        vec3 w = iP + z * ( t * iD.w ) + ( x * position.x * rad + y * position.y * rad * 0.55 );
        vN = normalize( x * position.x + y * position.y ); vV = normalize( cameraPosition - w ); vT = t; vC = iC.rgb;
        vec4 mv = viewMatrix * vec4( w, 1.0 );
        ${clFogVmain}
        gl_Position = projectionMatrix * mv;
        #include <logdepthbuf_vertex>
      }`, `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying float vT; varying vec3 vN; varying vec3 vV; varying vec3 vC; ${clFogF}
      void main() {
        #include <logdepthbuf_fragment>
        float face = abs( dot( vN, vV ) ), I = pow( face, 1.6 ) * pow( 1.0 - vT, 1.8 ) * smoothstep( 0.0, 0.06, vT );
        ${clFogFmain}
        gl_FragColor = vec4( vC * I * fogK, 1.0 );
      }`, 'add', { opts: { side: THREE.DoubleSide } }));
    // 4) wet road streaks: a long thin shimmer on the wet pavement from under each lamp toward you; iP lamp, iG = ground y, lamp height, length, width; iC colour * strength
    CLD.wet = new THREE.Mesh(clGeo([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 0, 0, 1, 1, 0, -1, 1, 0], CL_MAX.wet, [['iP', 3], ['iG', 4], ['iC', 3], ['iF', 3]]), clMat(`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      attribute vec3 iP; attribute vec4 iG; attribute vec3 iC; attribute vec3 iF; varying vec2 vUv; varying vec3 vC; varying vec3 vW; ${clFogV}
      void main() {
        vec2 to = cameraPosition.xz - iP.xz; float L = length( to ); vec2 f = L > 0.01 ? to / L : vec2( 0.0, 1.0 ), sd = vec2( -f.y, f.x );
        float len = min( iG.z, L * 0.85 ), wdt = iG.w * ( 1.0 + position.y * 1.6 );
        vec2 p = iP.xz + f * ( position.y * len ) + sd * ( position.x * wdt );
        vec3 w = vec3( p.x, iG.x, p.y ); vUv = position.xy; vW = w;
        float face = dot( normalize( iF.xy + 1e-5 ), f ); vC = iC * mix( smoothstep( -0.15, 0.75, face ), 1.0, iF.z );
        vec4 mv = viewMatrix * vec4( w, 1.0 );
        ${clFogVmain}
        gl_Position = projectionMatrix * mv;
        #include <logdepthbuf_vertex>
      }`, `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec2 vUv; varying vec3 vC; varying vec3 vW; uniform float uT; ${clFogF}
      void main() {
        #include <logdepthbuf_fragment>
        float along = vUv.y, across = vUv.x;
        float ripple = 0.72 + 0.28 * sin( along * 37.0 - uT * 4.0 + sin( across * 2.6 + vW.x * 0.7 ) * 2.0 );
        float I = exp( -across * across * 5.0 ) * pow( 1.0 - along, 1.3 ) * smoothstep( 0.0, 0.05, along ) * ripple;
        ${clFogFmain}
        gl_FragColor = vec4( vC * I * fogK, 1.0 );
      }`, 'add', { uniforms: { uT: { value: 0 } }, opts: { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 } }));
    for (const [k, o] of Object.entries(CLD)) { o.frustumCulled = false; o.castShadow = o.receiveShadow = false; o.name = 'carLights:' + k; o.renderOrder = k === 'glow' ? 30 : k === 'cone' ? 29 : 3; o.matrixAutoUpdate = false; scene.add(o); }
  }

  // ---------- each frame: find the running cars near you, read their lamp state, fill the buffers ----------
  const _clP = new THREE.Vector3(), _clF = new THREE.Vector3(), _clQ = new THREE.Vector3(), _clE = new THREE.Matrix4().elements;
  function clShown(o) { for (let p = o; p; p = p.parent) { if (!p.visible) return false; if (p === scene) return true; } return false; }
  function clGather() {
    const cam = camera.position, list = [], R2 = CL.R * CL.R, mine = car && car.userData.slot;
    for (const slot of CARS3D.slots) {
      if (slot === mine || slot.userData.dead || !slot.parent || !slot.userData.model) continue;
      const e = slot.matrixWorld.elements, dx = e[12] - cam.x, dz = e[14] - cam.z, d2 = dx * dx + dz * dz; if (d2 > R2) continue;
      list.push([d2, slot]);
    }
    list.sort((a, b) => a[0] - b[0]); CL.cand = list.slice(0, CL.N + 8).map(a => a[1]); CL.stats.slots = CARS3D.slots.size; CL.stats.near = list.length;
  }
  // what a car's lamps are doing: head 0/1, high, brake, rev, sigL, sigR, bulb
  function clState(slot, m, dt, now, lightsOut) {
    const U = m.userData, L = U.lamps, Q = slot.userData.cl || (slot.userData.cl = { x: NaN, z: NaN, v: 0, a: 0, moveT: -99, brkT: -99, revT: -99 });
    const e = m.matrixWorld.elements, x = e[12], z = e[14], fx = -e[8], fz = -e[10], fl = Math.hypot(fx, fz) || 1;
    if (Q.x === Q.x && dt > 0) {
      const dx = x - Q.x, dz = z - Q.z, mv = Math.hypot(dx, dz);
      if (mv > 40) { Q.v = 0; Q.a = 0; } else { const v = (dx * fx + dz * fz) / fl / dt; Q.a += ((v - Q.v) / dt - Q.a) * Math.min(1, dt * 5); Q.v += (v - Q.v) * Math.min(1, dt * 8); if (mv > 0.004) Q.moveT = now; }
    }
    Q.x = x; Q.z = z;
    const run = now - Q.moveT < 25;
    const net = U.clNet;
    if (typeof net === 'number' && net >= 0) {
      const ph = (now % TRN.per) < TRN.on;
      return { head: !!(net & 1), high: !!(net & 2), brk: !!(net & 4), rev: !!(net & 8), sL: !!(net & 16) && ph, sR: !!(net & 32) && ph, bulb: ['', 'hal', 'hid', 'led'][(net >> 6) & 3] || clBulbOf(slot.userData.carId), run: true };
    }
    // what the game already lit (AI drivers and cops light their own brakes and blinkers)
    const vis = gs => !!(gs && gs.length && gs[0].visible);
    const M = U.trM;
    let brk = vis(L && L.brake) && !(L && L.tail && !L.brake) || !!(M && M.b && M.b.visible);
    const sL = vis(L && L.turnL) || !!(M && M.l && M.l.visible), sR = vis(L && L.turnR) || !!(M && M.r && M.r.visible);
    // or what it looks like it's doing: slowing hard or held at a stop, backing up
    if (run) { if ((Q.a < -2.2 && Q.v > 0.8) || Math.abs(Q.v) < 0.25) Q.brkT = now; if (Q.v < -0.4) Q.revT = now; }
    brk = brk || (run && now - Q.brkT < 0.35);
    return { head: run && lightsOut, high: false, brk, rev: run && now - Q.revT < 0.3, sL, sR, bulb: clBulbOf(slot.userData.carId), run };
  }
  function clMine(now) {
    const m = car && car.userData.model; if (!m || !driving || !car.visible) return null;
    const inCar = !foot.on && !inside && S.car && S.car.fuel > 0, on = inCar || (foot.on && FOB.run);
    const auto = clDark() > 0 || clRain() > 0.3;
    const head = on && (CL.mode === 'on' || CL.mode === 'auto' && auto);
    const brake = inCar && drv.brk > 0.1 && drv.v > -0.5, rev = inCar && (drv.v < -0.3 || (GBX.man && GBX.g === -1));
    const ph = (BLINK.t % 0.8) < 0.5, bm = BLINK.mode;
    return { head, high: head && !!LFX.high, brk: brake, rev, sL: (bm === 'L' || bm === 'H') && ph, sR: (bm === 'R' || bm === 'H') && ph, sig: bm, bulb: clBulbOf(S.car.id, S.car.hlb), run: on };
  }
  // my lamp state as one number for the online packet (signals as modes, not blink phase)
  function clBits(st) {
    if (!st) return 0; const b = { hal: 1, hid: 2, led: 3 }[st.bulb] || 0;
    return (st.head ? 1 : 0) | (st.high ? 2 : 0) | (st.brk ? 4 : 0) | (st.rev ? 8 : 0) | (st.sig === 'L' || st.sig === 'H' ? 16 : 0) | (st.sig === 'R' || st.sig === 'H' ? 32 : 0) | (b << 6);
  }
  // put the lamp groups of a car with real lamps in the state we decided (dim tail lamps with the headlights, bright on the brakes)
  function clGroups(m, st, mineBroken, A) {
    const L = m.userData.lamps; if (!L) return;
    const post = clPost(), set = (gs, on, k) => { if (!gs) return; for (const g of gs) { const v = on && !(mineBroken && mineBroken.has(g)); g.visible = v; } if (on) clLens(gs, post ? k : 1); };
    set(L.head, st.head, st.high ? 5 : 3.2);
    if (L.high) set(L.high, st.head && st.high, 5);
    if (L.tail) { set(L.tail, st.head || st.brk, st.brk ? 4 : 1); set(L.brake, st.brk, 4.5); }
    else if (L.brake) set(L.brake, st.head || st.brk, st.brk ? 4.5 : 1);
    if (A && A.chmslG >= 0 && L.brake && L.brake[A.chmslG] && !st.brk) L.brake[A.chmslG].visible = false;   // the third brake light only lights on the brakes
    if (L.rev) set(L.rev, st.rev, 3);
    if (L.turnL && st.sL !== undefined) clLens(L.turnL, post ? 4 : 1);
    if (L.turnR && st.sR !== undefined) clLens(L.turnR, post ? 4 : 1);
  }
  const CLB = { g: 0, p: 0, c: 0, w: 0 };
  function clPush(A, m, st, dist, budget, mine) {
    const G = CLD.glow.geometry.attributes, P = CLD.pool.geometry.attributes, C = CLD.cone.geometry.attributes, Wt = CLD.wet.geometry.attributes;
    const e = m.matrixWorld.elements, sc = Math.hypot(e[0], e[1], e[2]) || 1;
    const fx = -e[8] / sc, fy = -e[9] / sc, fz = -e[10] / sc, yaw = Math.atan2(-e[8], -e[10]) + Math.PI;   // the car's forward and its heading
    const dark = clDark(), rain = clRain(), wet = clWet(), tier = budget.tier, post = budget.post, bulb = CL_BULB[st.bulb] || CL_BULB.led;
    const glowK = post ? 1 : 0.6, nightK = Math.max(dark, rain * 0.35);
    const wp = (p) => _clP.set(p[0], p[1], p[2]).applyMatrix4(m.matrixWorld);
    const glow = (p, dir, col, I, size, wide) => {
      if (CLB.g >= CL_MAX.glow || I <= 0.01) return; const i = CLB.g++;
      G.iP.setXYZ(i, p.x, p.y, p.z); G.iD.setXYZW(i, dir * fx, dir * fy, dir * fz, wide || 0); G.iC.setXYZW(i, col[0] * I * glowK, col[1] * I * glowK, col[2] * I * glowK, size);
    };
    const wetS = (p, col, I, w, dir, wide) => {
      if (wet < 0.15 || CLB.w >= CL_MAX.wet || I <= 0.01) return; const i = CLB.w++, gy = e[13] + A.gy * sc + 0.02;
      Wt.iP.setXYZ(i, p.x, p.y, p.z); Wt.iG.setXYZW(i, gy, p.y - gy, clamp(4 + (p.y - gy) * 9 + dist * 0.12, 4, 26), w); Wt.iC.setXYZ(i, col[0] * I * wet, col[1] * I * wet, col[2] * I * wet); Wt.iF.setXYZ(i, dir * fx, dir * fz, wide || 0);
    };
    // headlamps
    if (st.head) {
      const I = (st.high ? 6 : 4.2) * (0.35 + 0.65 * Math.max(nightK, 0.25));
      for (const h of A.heads) { const p = wp(h.p); glow(p, 1, bulb, I, h.r * (st.high ? 1.6 : 1.3) + 0.08, 0); wetS(p, bulb, (st.high ? 1.6 : 1.1) * (0.4 + 0.6 * nightK), 0.22 + h.r, 1, 0); }
      if (nightK > 0.05 && dist < budget.poolR && CLB.p < CL_MAX.pool) {
        const i = CLB.p++, p = wp([0, A.gy + 0.02, A.front - 0.1]), reach = st.high ? 85 : 42, k = (st.high ? 1.4 : 1.15) * nightK * (A.bike ? 0.7 : 1) * (mine ? 1 : 0.85);
        P.iA.setXYZW(i, p.x, p.y, p.z, yaw); P.iB.setXYZW(i, reach, A.hs, k * (post ? 0.15 : 0.13), st.high ? 1 : 0); P.iC.setXYZ(i, bulb[0], bulb[1], bulb[2]);
      }
      if (budget.cones && nightK > 0.3 && dist < budget.coneR) for (const h of A.heads) {
        if (CLB.c >= CL_MAX.cone) break; const i = CLB.c++, p = wp(h.p), k = (0.035 + 0.12 * rain) * nightK * (st.high ? 1.5 : 1), drop = st.high ? -0.02 : -0.07;
        _clF.set(fx, fy + drop, fz).normalize();
        C.iP.setXYZ(i, p.x, p.y, p.z); C.iD.setXYZW(i, _clF.x, _clF.y, _clF.z, st.high ? 34 : 20); C.iC.setXYZW(i, bulb[0] * k, bulb[1] * k, bulb[2] * k, st.high ? 0.2 : 0.16);
      }
    }
    // taillamps: running lights with the headlights, brighter on the brakes; reverse lamps; then the signals
    const tailI = st.brk ? 4.2 : st.head ? 0.45 : 0;
    if (tailI > 0) {
      for (const t of A.tails) { const p = wp(t.p); glow(p, -1, CL_RED, tailI * (0.5 + 0.5 * Math.max(nightK, dark > 0 ? 1 : 0.4)), t.r * (st.brk ? 1.7 : 1.2) + 0.05, 0.15); wetS(p, CL_RED, (st.brk ? 1.5 : 0.55), 0.2 + t.r, -1, 0.1); }
      if (st.brk && A.chmsl) { const p = wp(A.chmsl.p); glow(p, -1, CL_RED, 3.2, A.chmsl.r * 1.6 + 0.05, 0.1); }
      if (nightK > 0.05 && dist < budget.poolR * 0.6 && CLB.p < CL_MAX.pool) {
        const i = CLB.p++, p = wp([0, A.gy + 0.02, A.back + 0.05]);
        P.iA.setXYZW(i, p.x, p.y, p.z, yaw); P.iB.setXYZW(i, st.brk ? 5.5 : 3.5, A.hs + 0.3, (st.brk ? 0.07 : 0.025) * nightK, 2); P.iC.setXYZ(i, CL_RED[0], CL_RED[1] * 2, CL_RED[2] * 2);
      }
    }
    if (st.rev) {
      for (const t of A.tails) { const p = wp([t.p[0] * 0.72, t.p[1] - 0.04, t.p[2]]); glow(p, -1, CL_REV, 4, t.r * 2.4 + 0.06, 0.2); wetS(p, CL_REV, 0.9, 0.2, -1, 0.1); }
      if (nightK > 0.05 && dist < budget.poolR * 0.6 && CLB.p < CL_MAX.pool) {
        const i = CLB.p++, p = wp([0, A.gy + 0.02, A.back + 0.05]);
        P.iA.setXYZW(i, p.x, p.y, p.z, yaw); P.iB.setXYZW(i, 7, A.hs, 0.08 * nightK, 3); P.iC.setXYZ(i, CL_REV[0], CL_REV[1], CL_REV[2]);
      }
    }
    for (const [on, s] of [[st.sL, -1], [st.sR, 1]]) if (on) {
      const fh = A.heads.reduce((b, h) => (s * h.p[0] > s * b.p[0] ? h : b), A.heads[0]), rt = A.tails.reduce((b, h) => (s * h.p[0] > s * b.p[0] ? h : b), A.tails[0]);
      if (fh) { const p = wp([fh.p[0] + s * 0.1, fh.p[1] - 0.06, fh.p[2]]); glow(p, 1, CL_AMBER, 4.5, 0.32, 0.35); wetS(p, CL_AMBER, 0.8, 0.2, 1, 0.3); }
      if (rt) { const p = wp([rt.p[0] + s * 0.04, rt.p[1], rt.p[2]]); glow(p, -1, CL_AMBER, 4.5, 0.3, 0.35); wetS(p, CL_AMBER, 0.8, 0.2, -1, 0.3); }
    }
  }
  function clStep(dt) {
    if (!CL.on || !worldOn) return;
    clBuild(); CL.t += dt;
    const now = performance.now() / 1000, tier = clTier(), post = clPost(), low = tier === 'low';
    const budget = { tier, post, cones: !low, poolR: low ? 90 : 170, coneR: low ? 0 : 150 };
    CLB.g = CLB.p = CLB.c = CLB.w = 0;
    CL_FOG.near.value = scene.fog ? scene.fog.near : 700; CL_FOG.far.value = scene.fog ? scene.fog.far : 4800;
    CLD.wet.material.uniforms.uT.value = CL.t; CLD.glow.material.uniforms.uHalo.value = post ? 0.3 : 0.9;
    CLD.glow.material.uniforms.uPx.value = 0.0042 * (phone ? 1.3 : 1) * (camera.fov / 60);
    const lightsOut = clDark() > 0 || clRain() > 0.3;
    // mine
    const mm = car && car.userData.model, mst = clMine(now);
    if (mm && mst) {
      const A = clAnchorsOf(mm, S.car.id + '#me'), lout = S.car.lout, cd = mm.userData.cd; let broken = null;
      if (lout && cd) { broken = new Set(); for (const Ld of cd.lamps) if (lout[Ld.id]) broken.add(Ld.g); }
      mm.updateWorldMatrix(true, false); clGroups(mm, mst, broken, A);
      if (A) { let a2 = A; if (broken && broken.size && mm.userData.lamps) { const H = mm.userData.lamps.head || [], dead = H.length && H.every(g => broken.has(g)); if (dead) a2 = Object.assign({}, A, { heads: [] }); }
        clPush(a2, mm, mst, 0, budget, true); }
      // the real spotlight in front of your car follows the bulb and the beam
      const h = car.userData.head; if (h) { const b = CL_BULB[mst.bulb] || CL_BULB.led; h.color.setRGB(b[0], b[1], b[2]); h.intensity = mst.head ? (mst.high ? 0.95 : 0.6) : 0; h.decay = 2; h.distance = mst.high ? 160 : 80; h.angle = mst.high ? 0.6 : 0.46; h.penumbra = 0.75; h.target.position.set(0, mst.high ? -0.6 : -2.2, -30); }
    }
    CL.me = mst; CL.lt = clBits(mst);
    // everyone else
    if (frame - CL.gatherF > 20 || CL.gatherF > frame) { CL.gatherF = frame; clGather(); }
    let n = 0;
    for (const slot of CL.cand) {
      if (n >= CL.N) break; const m = slot.userData.model; if (!m || slot.userData.dead || !slot.parent || !clShown(slot)) continue;
      m.updateWorldMatrix(true, false);
      const e = m.matrixWorld.elements, dist = Math.hypot(e[12] - camera.position.x, e[14] - camera.position.z); if (dist > CL.R) continue;
      const st = clState(slot, m, dt, now, lightsOut); if (!st.run && !st.brk && !st.sL && !st.sR) continue;
      const A = clAnchorsOf(m, slot.userData.carId); if (!A) continue;
      if (m.userData.lamps) clGroups(m, st, null, A);
      clPush(A, m, st, dist, budget, false); n++;
    }
    CL.stats.cars = n + (mst ? 1 : 0); CL.stats.glow = CLB.g; CL.stats.pool = CLB.p; CL.stats.cone = CLB.c; CL.stats.wet = CLB.w;
    for (const [k, cnt] of [['glow', CLB.g], ['pool', CLB.p], ['cone', CLB.c], ['wet', CLB.w]]) {
      const o = CLD[k], g = o.geometry; g.instanceCount = cnt; o.visible = cnt > 0;
      if (cnt) for (const a of Object.values(g.attributes)) if (a.isInstancedBufferAttribute) { a.updateRange.offset = 0; a.updateRange.count = cnt * a.itemSize; a.needsUpdate = true; }
    }
  }
  const _clStreet = stepStreet;
  stepStreet = function (t) { const r = _clStreet.apply(this, arguments); try { const now = performance.now(); clStep(Math.min(0.05, CL.last ? (now - CL.last) / 1000 : 0.016)); CL.last = now; } catch (er) { if (!CL.warned) { CL.warned = true; console.warn('car lights: ' + er.message); } } return r; };

  // ---------- online: my lamps in the state packet, theirs onto their car ----------
  NET_HOOK.state.push(() => { CL.sentLt = CL.lt || 0; return CL.lt ? { lt: CL.lt } : {}; });
  NET_HOOK.urgent.push(() => (CL.lt || 0) !== (CL.sentLt || 0));
  NET_HOOK.recv.push((p, m) => { if (m.k === 's') p.lt = m.lt == null ? -1 : m.lt | 0; });
  NET_HOOK.draw.push((p, v) => { if (v.model) v.model.userData.clNet = p.inCar && p.lt >= 0 ? p.lt : p.inCar ? undefined : 0; });

  // ---------- your switches: the Car panel gets headlights Auto / On / Off, high beams and the bulbs ----------
  function clSetMode(k) { CL.mode = k; try { localStorage.setItem('mw3d.hl', k); } catch (e) {} BLINK.lights = k === 'on'; }
  const _clPanel = renderCarPanel;
  renderCarPanel = function () {
    const r = _clPanel.apply(this, arguments);
    try {
      const el = $('carpanel'); if (!el || el.hidden || !S.car) return r;
      const old = el.querySelector('[data-hl]'); if (old) old.remove();
      const hasHigh = !!el.querySelector('[data-hb]'), b = S.car.hlb || '', bn = b ? CL_BULB_NAME[b] : CL_BULB_NAME[clBulbOf(S.car.id)] + ' (stock)';
      el.insertAdjacentHTML('beforeend', `<button class="btn${CL.mode !== 'off' ? ' go' : ''}" data-clh="1">Headlights: ${({ auto: 'Auto', on: 'On', off: 'Off' })[CL.mode]}</button>` +
        (hasHigh ? '' : `<button class="btn${LFX.high ? ' go' : ''}" data-clhb="1">High beams ${LFX.high ? 'off' : 'on'}</button>`) + `<button class="btn" data-clb="1">Bulbs: ${bn}</button>`);
      el.querySelector('[data-clh]').onclick = () => { clSetMode(({ auto: 'on', on: 'off', off: 'auto' })[CL.mode]); renderCarPanel(); };
      const hb = el.querySelector('[data-clhb]'); if (hb) hb.onclick = () => { LFX.high = !LFX.high; if (LFX.high && CL.mode === 'off') clSetMode('on'); renderCarPanel(); };
      el.querySelector('[data-clb]').onclick = () => { const order = ['', 'hal', 'hid', 'led']; S.car.hlb = order[(order.indexOf(S.car.hlb || '') + 1) % order.length] || undefined; if (!S.car.hlb) delete S.car.hlb; try { save(); } catch (e) {} renderCarPanel(); };
    } catch (e) {}
    return r;
  };
  window.__carlights = { CL, CLD, clAnchorsOf, clStep, clState, clMine, clBits, clSetMode, clBulbOf, stats: () => Object.assign({}, CL.stats) };
  // ==== car lights (end) ====
