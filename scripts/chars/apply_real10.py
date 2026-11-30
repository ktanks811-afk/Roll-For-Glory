#!/usr/bin/env python3
"""Character realism pass 10 (2026-11-29): realistic hair for every style. Fine strand textures with per-strand colour,
a hair shader with two shifted anisotropic highlights (the shine runs across the strands like real hair), hairlines
and long-hair tips that break up into single strands, a fuzz layer that softens the outline of cut styles, and a strand
layer over every hanging sheet. Idempotent (/*REAL10*/). Run after apply_real9.py."""
import sys, pathlib
P = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else pathlib.Path(__file__).resolve().parents[2] / 'index.html')
s = P.read_text()
def rep(old, new, tag):
    global s
    if tag in s: return
    n = s.count(old)
    if n != 1: sys.exit(f'{tag}: expected 1 match, got {n}')
    s = s.replace(old, new)

# 1. mergeGeos carries the hair "thin" attribute (0 solid .. 1 gone) when any piece has it
rep("""      if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
      if (g.index) {""", """      if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
      if (g.attributes.thin) { if (!thin) thin = new Float32Array(n); thin.set(g.attributes.thin.array, o); } /*REAL10 thin*/
      if (g.index) {""", 'REAL10 thin')
rep("""    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = new Uint32Array(ni);
    let o = 0, oi = 0;""", """    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = new Uint32Array(ni);
    let o = 0, oi = 0, thin = null; /*REAL10 thinvar*/""", 'REAL10 thinvar')
rep("""    m.setIndex(new THREE.BufferAttribute(idx, 1));
    return m;
  }""", """    m.setIndex(new THREE.BufferAttribute(idx, 1));
    if (thin) m.setAttribute('thin', new THREE.BufferAttribute(thin, 1)); /*REAL10 thinset*/
    return m;
  }""", 'REAL10 thinset')

# 2. strand textures, the strand-break noise, and the hair shader
rep("""  HT.strand.repeat.set(10, 2.5); HT.coil.repeat.set(9, 5); HT.wave.repeat.set(1, 3.2); HT.braid.repeat.set(1, 6); HT.loc.repeat.set(1, 3);""",
r"""  /*REAL10 tex*/ {
    // fine straight strands: every strand its own shade, darker toward the root (top of the tile)
    const R = (() => { let q = 91; return () => (q = (q * 16807) % 2147483647) / 2147483647; })();
    HT.strand = ctex(512, 512, (x, w, h) => {
      const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#8a8a8a'); g.addColorStop(1, '#a4a4a4'); x.fillStyle = g; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 2600; i++) { const v = 120 + R() * 135 | 0, px = R() * w, wob = (R() - 0.5) * 10, y0 = -20 + R() * 40;
        x.strokeStyle = `rgba(${v},${v},${v},${0.35 + R() * 0.5})`; x.lineWidth = 0.5 + R() * 1.1; x.beginPath(); x.moveTo(px, y0);
        x.bezierCurveTo(px + wob, h * 0.33, px - wob, h * 0.66, px + wob * 0.6, h + 20); x.stroke(); for (const dx of [-w, w]) { x.beginPath(); x.moveTo(px + dx, y0); x.bezierCurveTo(px + dx + wob, h * 0.33, px + dx - wob, h * 0.66, px + dx + wob * 0.6, h + 20); x.stroke(); } }
    });
    // coily hair: tight little arcs packed together, no straight runs
    HT.coil = ctex(512, 512, (x, w, h) => {
      x.fillStyle = '#7c7c7c'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 9000; i++) { const v = 100 + R() * 155 | 0, cx = R() * w, cy = R() * h, r = 1.2 + R() * 2.6, a = R() * 6.3;
        x.strokeStyle = `rgba(${v},${v},${v},${0.45 + R() * 0.45})`; x.lineWidth = 0.5 + R() * 0.8; x.beginPath(); x.arc(cx, cy, r, a, a + 2.4 + R() * 2.4); x.stroke(); }
    });
    // waves: the brushed ridges with fine strands running along them
    HT.wave = ctex(512, 512, (x, w, h) => {
      x.fillStyle = '#8c8c8c'; x.fillRect(0, 0, w, h);
      for (let k = 0; k < 16; k++) { const y0 = k * h / 16, g = x.createLinearGradient(0, y0, 0, y0 + h / 16);
        g.addColorStop(0, '#5a5a5a'); g.addColorStop(0.42, '#f0f0f0'); g.addColorStop(0.6, '#cfcfcf'); g.addColorStop(1, '#5a5a5a'); x.fillStyle = g;
        x.beginPath(); x.moveTo(0, y0); for (let i = 0; i <= 64; i++) x.lineTo(i * w / 64, y0 + Math.sin(i * 0.4 + k) * 3); x.lineTo(w, y0 + h / 16 + 3); x.lineTo(0, y0 + h / 16 + 3); x.fill(); }
      for (let i = 0; i < 5000; i++) { const v = 90 + R() * 165 | 0, px = R() * w, py = R() * h, l = 8 + R() * 22;
        x.strokeStyle = `rgba(${v},${v},${v},0.4)`; x.lineWidth = 0.4 + R() * 0.7; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + l / 2, py + (R() - 0.5) * 4, px + l, py + Math.sin(px * 0.05) * 3); x.stroke(); }
    });
    // locs: matted, felted texture
    HT.loc = ctex(256, 512, (x, w, h) => {
      x.fillStyle = '#7a7a7a'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 5000; i++) { const v = 90 + R() * 150 | 0, cx = R() * w, cy = R() * h, a = R() * 6.3; x.strokeStyle = `rgba(${v},${v},${v},0.55)`; x.lineWidth = 0.6 + R() * 0.9;
        x.beginPath(); x.ellipse(cx, cy, 1.5 + R() * 4, 1 + R() * 2, a, 0, 2 + R() * 3); x.stroke(); }
    });
    // braids: plaited sections with fine strands inside each one
    HT.braid = ctex(256, 512, (x, w, h) => {
      x.fillStyle = '#5e5e5e'; x.fillRect(0, 0, w, h);
      for (let k = 0; k < 8; k++) for (const sd of [0, 1]) { const y0 = k * h / 8 + sd * h / 16;
        const g = x.createLinearGradient(0, y0, 0, y0 + h / 10); g.addColorStop(0, '#5a5a5a'); g.addColorStop(0.5, '#d8d8d8'); g.addColorStop(1, '#5a5a5a'); x.fillStyle = g; x.beginPath();
        if (sd) { x.moveTo(w * 0.5, y0); x.lineTo(w, y0 + h / 20); x.lineTo(w, y0 + h / 10); x.lineTo(w * 0.5, y0 + h / 20); } else { x.moveTo(w * 0.5, y0); x.lineTo(0, y0 + h / 20); x.lineTo(0, y0 + h / 10); x.lineTo(w * 0.5, y0 + h / 20); } x.fill();
        x.save(); x.clip(); for (let i = 0; i < 60; i++) { const v = 60 + R() * 120 | 0, t = R(); x.strokeStyle = `rgba(${v},${v},${v},0.5)`; x.lineWidth = 0.5;
          x.beginPath(); x.moveTo(w * 0.5, y0 + t * h / 20); x.lineTo(sd ? w : 0, y0 + h / 20 + t * h / 20); x.stroke(); } x.restore(); }
    });
    for (const t of Object.values(HT)) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; }
  }
  // which strands drop out where the hair thins (hairline, tips, fuzz): one value per strand column, drifting slowly down it
  const HNOISE = ctex(256, 256, (x, w, h) => {
    const img = x.createImageData(w, h), a = img.data, col = []; let q = 17; const R = () => (q = (q * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < w; i++) col.push(R());
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const c = col[i], v = clamp(c * 0.7 + 0.3 * (vnoise(i * 0.7, j * 0.12 + c * 40, 3)), 0, 1); const o = (j * w + i) * 4; a[o] = a[o + 1] = a[o + 2] = v * 255; a[o + 3] = 255; }
    x.putImageData(img, 0, 0);
  }, false);
  HNOISE.wrapS = HNOISE.wrapT = THREE.RepeatWrapping; HNOISE.minFilter = THREE.NearestMipmapLinearFilter;
  // coily hair and locs thin out in specks, not in strand columns
  const HNOISE2 = ctex(256, 256, (x, w, h) => { const img = x.createImageData(w, h), a = img.data;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const v = clamp(0.55 * hash(Math.floor(i / 2) * 7.13 + Math.floor(j / 2) * 91.7) + 0.45 * vnoise(i * 0.25, j * 0.25, 9), 0, 1); const o = (j * w + i) * 4; a[o] = a[o + 1] = a[o + 2] = v * 255; a[o + 3] = 255; }
    x.putImageData(img, 0, 0); }, false);
  HNOISE2.wrapS = HNOISE2.wrapT = THREE.RepeatWrapping;
  // per kind: [primary highlight strength, its sharpness, secondary (hair-tinted) strength, its sharpness]
  const HSPEC = { strand: [0.55, 90, 0.9, 22], gloss: [0.9, 140, 1.1, 30], coil: [0.12, 14, 0.35, 6], wave: [0.5, 60, 0.8, 18], braid: [0.3, 40, 0.6, 12], loc: [0.08, 10, 0.3, 5] };
  const HAIR_LIGHT = THREE.ShaderChunk.lights_physical_pars_fragment.replace(
    'reflectedLight.directSpecular += ( 1.0 - clearcoatDHR ) * irradiance * BRDF_Specular_GGX( directLight, geometry.viewDir, geometry.normal, material.specularColor, material.specularRoughness);',
    `{ vec3 hH = normalize( directLight.direction + geometry.viewDir );
      float t1 = dot( hT1, hH ), t2 = dot( hT2, hH );
      float k1 = pow( sqrt( max( 0.0, 1.0 - t1 * t1 ) ), hSpec.y ), k2 = pow( sqrt( max( 0.0, 1.0 - t2 * t2 ) ), hSpec.w );
      float back = smoothstep( -0.2, 0.3, dot( geometry.normal, directLight.direction ) );
      reflectedLight.directSpecular += irradiance / max( 0.05, dot( geometry.normal, directLight.direction ) ) * back * ( hSpec.x * k1 * vec3( 0.95, 0.93, 0.9 ) + hSpec.z * k2 * hTint ) * 0.09 * hGlint; }`);
  function hairShader(sh) {
    const m = this; sh.uniforms.hNoise = { value: /coil|loc/.test(m.userData.hk) ? HNOISE2 : HNOISE }; sh.uniforms.hSpec = { value: new THREE.Vector4(...(HSPEC[m.userData.hk] || HSPEC.strand)) };
    const iso = /coil|loc/.test(m.userData.hk) ? '#define HAIR_ISO\n' : '';
    sh.vertexShader = iso + sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float thin;\nvarying float vThin;\nvarying vec3 vHPos, vHNrm;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvThin = thin; vHPos = position; vHNrm = normal;');
    sh.fragmentShader = iso + sh.fragmentShader;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D hNoise;\nuniform vec4 hSpec;\nvarying float vThin;\nvarying vec3 vHPos, vHNrm;\nvec3 hT1, hT2, hTint; float hGlint;\nvec4 hTri( sampler2D t, float k ) { vec3 w = pow( abs( normalize( vHNrm ) ), vec3( 4.0 ) ); w /= dot( w, vec3( 1.0 ) ); return texture2D( t, vHPos.yz * k ) * w.x + texture2D( t, vHPos.xz * k ) * w.y + texture2D( t, vHPos.xy * k ) * w.z; }')
      .replace('#include <lights_physical_pars_fragment>', HAIR_LIGHT)
      .replace('#include <map_fragment>', `#ifdef HAIR_ISO
        diffuseColor *= mapTexelToLinear( hTri( map, 6.5 ) );   // coils and locs: no stretched strands on tall shapes
        float hn = hTri( hNoise, 9.0 ).r;
        #else
        #include <map_fragment>
        float hn = texture2D( hNoise, vUv * vec2( 1.0, 0.5 ) ).r; /*REAL10 iso*/
        #endif
        if ( hn < vThin ) discard;`)
      .replace('#include <lights_fragment_begin>', `{ vec3 dpx = dFdx( -vViewPosition ), dpy = dFdy( -vViewPosition ); vec2 dux = dFdx( vUv ), duy = dFdy( vUv );
        vec3 T = dpx * duy.x - dpy * dux.x; T = normalize( T - normal * dot( T, normal ) + 1e-6 );   // along the strands (where u stays put)
        float j = hn - 0.5; hT1 = normalize( T + normal * ( -0.12 + 0.25 * j ) ); hT2 = normalize( T + normal * ( 0.2 + 0.3 * j ) );
        hTint = diffuseColor.rgb * 2.2; hGlint = 0.75 + 0.5 * hn; }
        #include <lights_fragment_begin>`);
  }
  HT.strand.repeat.set(14, 2.5); HT.coil.repeat.set(12, 7); HT.wave.repeat.set(1.5, 3.2); HT.braid.repeat.set(1, 6); HT.loc.repeat.set(1, 3);""", 'REAL10 tex')
# the materials are built from the new textures (HAIRMAT is made right after)
rep("""    HAIRMAT[k] = new THREE.MeshStandardMaterial({ map: HT[t], bumpMap: HT[t], bumpScale: 0.0012, roughness: Math.max(0.42, r), metalness: 0, envMapIntensity: 0.45, side: THREE.DoubleSide });""",
    """    { HAIRMAT[k] = new THREE.MeshStandardMaterial({ map: HT[t], bumpMap: HT[t], bumpScale: 0.0008, roughness: Math.max(0.55, r), metalness: 0, envMapIntensity: 0.22, side: THREE.DoubleSide }); HAIRMAT[k].userData.hk = k; } /*REAL10 mats*/""", 'REAL10 mats')
rep("""const matFor = k => { if (k === 'bead') return beadMat; if (k === 'tie') return tieMat; if (!mats[k]) { const m = mats[k] = HAIRMAT[k].clone(); m.color.copy(base).multiplyScalar(1.12); } return mats[k]; };""",
    """const matFor = k => { if (k === 'bead') return beadMat; if (k === 'tie') return tieMat; if (!mats[k]) { const m = mats[k] = HAIRMAT[k].clone(); m.color.copy(base).multiplyScalar(1.35); m.userData.hk = k; m.onBeforeCompile = hairShader; m.customProgramCacheKey = () => 'hair10' + (/coil|loc/.test(k) ? 'i' : ''); } return mats[k]; }; /*REAL10 matfor*/""", 'REAL10 matfor')

# 3. caps: the hairline breaks into strands, and cut styles get a sparse fuzz layer over them (hero only)
rep("""        (groups[kind] = groups[kind] || []).push(shellGeo(d => { const c = cover(d, o); return c * T(d) - (1 - c) * 0.003; }));
      },""", """        if (!o.lineup && (kind === 'strand' || kind === 'gloss')) { const T0 = T; T = d => T0(d) * (0.28 + 0.72 * smooth(0, 0.15, d[1] - hairline(angA(d), o))); }   // hair thins down to the hairline, no wall
        const g0 = shellGeo(d => { const c = cover(d, o); return c * T(d) - (1 - c) * 0.003; }); hairThin(g0, d => 1 - smooth(0.38, 0.72, cover(d, o))); /*REAL10 cap*/
        (groups[kind] = groups[kind] || []).push(g0);
        if (HN >= 100 && kind !== 'gloss' && kind !== 'braid' && kind !== 'wave') {   // flyaways and the soft edge of real hair
          const fz = shellGeo(d => { const c = cover(d, o), t = T(d); return c * (t + (0.0022 + 0.0016 * smooth(0.02, 0.06, t)) * smooth(0.003, 0.008, t)) - (1 - c) * 0.003; }, 110, 90);
          hairThin(fz, d => { const c = cover(d, o), t = T(d); return Math.max(0.64 + 0.36 * (1 - smooth(0.5, 1, c)), 1 - smooth(0.004, 0.008, t)); }); (groups[kind] = groups[kind] || []).push(fz);
        }
      },""", 'REAL10 cap')
rep("""  function buildHair(look, hide) {""", """  /*REAL10 thinfn*/ function hairThin(g, f) {   // a shell's per-vertex thinning from its direction on the head
    const uv = g.attributes.uv, a = new Float32Array(uv.count);
    for (let i = 0; i < uv.count; i++) { const d = dirOf(uv.getX(i), 1 - uv.getY(i)); a[i] = clamp(f(d), 0, 1); }
    g.setAttribute('thin', new THREE.BufferAttribute(a, 1)); return g;
  }
  function buildHair(look, hide) {""", 'REAL10 thinfn')

# 4. hanging sheets: the tips break into strands, and a second, broken strand layer lies over each one
rep("""  function sheet(a0, a1, lenFn, off, kind, top = 0.42, flare = 0) {""", """  function sheet(a0, a1, lenFn, off, kind, top = 0.42, flare = 0) { /*REAL10 sheet*/
    const tipThin = (g, base, du) => { const uv = g.attributes.uv, a = new Float32Array(uv.count); for (let i = 0; i < uv.count; i++) { const v = uv.getY(i); const uf = uv.getX(i) / 4; a[i] = clamp(base + (1 - base) * Math.max(smooth(0.78, 1, v) * 0.92, base > 0 ? smooth(0.1, 0, Math.min(uf, 1 - uf)) : 0), 0, 1); if (du) uv.setX(i, uv.getX(i) + du); } g.setAttribute('thin', new THREE.BufferAttribute(a, 1)); return g; };
    const b = tipThin(sheet0(a0, a1, lenFn, off, kind, top, flare), 0, 0);
    if (HN < 100) return b;
    const o = tipThin(sheet0(a0, a1, (u, th) => lenFn(u, th) * 0.985, off + 0.004, kind, top, flare), 0.45, 0.37);
    return mergeGeos([b, o]);
  }
  function sheet0(a0, a1, lenFn, off, kind, top = 0.42, flare = 0) {""", 'REAL10 sheet')
P.write_text(s); print('real10 ok')
