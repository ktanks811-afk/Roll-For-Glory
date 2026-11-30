#!/usr/bin/env python3
"""Character realism pass 9 (2026-11-29): real eyes. The ball-cap lids are replaced by lids grown out of the face
itself (an almond opening with corners, a rounded lid margin, the fold above), the face is cut back behind them,
real upper lashes on everyone, the pink corner by the nose, a softer sclera; smooth skin pores (no square specks).
Idempotent (/*REAL9*/). Run after apply_real8.py."""
import sys, pathlib
P = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else pathlib.Path(__file__).resolve().parents[2] / 'index.html')
s = P.read_text()
def rep(old, new, tag):
    global s
    if tag in s: return
    n = s.count(old)
    if n != 1: sys.exit(f'{tag}: expected 1 match, got {n}')
    s = s.replace(old, new)

# 1. the face is cut back behind the new lids (only the head's hidden surface, like the mouth cut)
rep("""    if (MOUTH_CUT) for (let k = 0; k < S.length; k++) if (S[k].o <= 0 && !S[k].snap) mouthCut(out[k]); /*MOUTH5*/""",
"""    if (MOUTH_CUT) for (let k = 0; k < S.length; k++) if (S[k].o <= 0 && !S[k].snap) mouthCut(out[k]); /*MOUTH5*/
    if (EYE_CUT) for (let k = 0; k < S.length; k++) if (S[k].o <= 0 && !S[k].snap) eyeCut(out[k]); /*REAL9 cutcall*/""", 'REAL9 cutcall')
rep("""    MOUTH_CUT = !(skimask || bandana); /*MOUTH3*/""", """    MOUTH_CUT = !(skimask || bandana); /*MOUTH3*/ EYE_CUT = !skimask; /*REAL9 cuton*/""", 'REAL9 cuton')
rep("""    buildEyewear(look, head); MOUTH_CUT = false; /*MOUTH4*/""", """    buildEyewear(look, head); MOUTH_CUT = false; /*MOUTH4*/ EYE_CUT = false; /*REAL9 cutoff*/""", 'REAL9 cutoff')

# 2. the lids themselves
rep("""  function buildFace(look, g, hideLower, hideAll, lids) {""", r"""  /*REAL9 lids*/
  let EYE_CUT = false;
  // the eye opening, in metres from the eye's centre: half width, upper and lower lid heights; out: where the lid meets the face
  const EYEL = { a: 0.0121, hu: 0.0056, hl: 0.0047, ox: 0.0225, oyu: 0.0185, oyl: 0.0165 };
  function eyeOpen(s, c) {   // c: -1 by the nose .. 1 outer corner. returns the lid line [upper y, lower y] and x
    const f = FS.eye, q = Math.max(0, 1 - c * c), a = EYEL.a * f * (c < 0 ? 1.06 : 1), tilt = 0.0009 * f * c;
    const up = EYEL.hu * f * Math.pow(q, 0.62) * (1 - 0.14 * c) * (FEM ? 1.04 : 1), lo = EYEL.hl * f * Math.pow(q, 0.85) * (1 + 0.12 * c);
    return { x: s * (EYE_X + a * c), up: EYE_Y + tilt - 0.0004 * (c < 0 ? c * c : 0) + up, lo: EYE_Y + tilt - 0.0004 * (c < 0 ? c * c : 0) - lo };
  }
  function eyeCut(o) {
    const x = o[0], y = o[1], z = o[2]; if (z < 0.03) return;
    const f = FS.eye;
    for (const s of [-1, 1]) {
      const ex = (x - s * EYE_X) / ((EYEL.a + 0.62 * (EYEL.ox - EYEL.a)) * f), ey = (y - EYE_Y) / (y > EYE_Y ? (EYEL.hu + 0.6 * (EYEL.oyu - EYEL.hu)) * f : (EYEL.hl + 0.6 * (EYEL.oyl - EYEL.hl)) * f), q = ex * ex + ey * ey;
      if (q < 1) { o[2] = z - 0.012 * smooth(1, 0.55, q); return; }
    }
  }
  function eyeLids(look, g, s, c, lids, lo) {
    const f = FS.eye, rx = 0.0115 * 1.155 * f, ry = 0.0115 * 1.05 * f, rz = ry;
    const zE = (x, y) => { const nx = (x - c[0]) / rx, ny = (y - c[1]) / ry; return c[2] + rz * Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)); };
    const NU = lo ? 28 : 56, NV = lo ? 6 : 13;
    const at = (u, v) => {
      const th = u * Math.PI * 2, cc = Math.cos(th), upper = Math.sin(th) >= 0, cO = cc * s;   // cO: + toward the outer corner
      const E = eyeOpen(s, clamp(cO, -1, 1)), ex = E.x, ey = upper ? E.up : E.lo;
      const sy = upper ? EYEL.oyu : EYEL.oyl, ox = c[0] + cc * EYEL.ox * f * (cO < 0 ? 0.92 : 1.06), oy = EYE_Y + 0.0012 + Math.sin(th) * sy * f;
      const r = v * v * 0.94 + v * 0.06;   // rows crowd toward the lid's edge
      const x = lerp(ex, ox, r), y = lerp(ey, oy, r);
      const base = surfD(x, y), zh = base.p[2] + lerp(0.00025, -0.0012, smooth(0.6, 0.92, r));
      const eb = zE(x, y), side = 1 - cc * cc;
      // the lid lies on the ball: a rounded margin, fuller over the top, the fold, the bag under the eye
      let lidT = 0.0003 + 0.0009 * smooth(0, 0.06, r) + (upper ? 0.0011 * side * Math.sin(Math.PI * Math.min(1, r / 0.34)) : 0.0006 * side * Math.sin(Math.PI * Math.min(1, r / 0.4)));
      if (v === 0) lidT = -0.00015;   // the edge tucks onto the ball
      const zi = eb + lidT;
      let z = lerp(zi, Math.max(zh, zi), smooth(0.03, 0.42, r));
      if (upper) z -= 0.0009 * side * Math.exp(-(((r - 0.36) / 0.07) ** 2)) * (FEM ? 0.7 : 1);   // the crease
      return { p: [x, y, z], uv: headUV(base.d), r };
    };
    const P = [], UV = [], RR = [];
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const q = at(i / NU, j / NV); P.push(q.p); UV.push(q.uv); RR.push(q.r); }
    const geo = gridGeo(NU, NV, (u, v) => P[Math.round(v * NV) * (NU + 1) + Math.round(u * NU)], (u, v) => UV[Math.round(v * NV) * (NU + 1) + Math.round(u * NU)]);
    { // toward its edge the lid takes the face's own normals, so it melts into the face where it slips under it
      const N = geo.attributes.normal, h = 0.0007, a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3(), m = new THREE.Vector3();
      for (let k = 0; k < P.length; k++) { const w = smooth(0.35, 0.7, RR[k]); if (w <= 0) continue; const [x, y] = P[k];
        const px = surfD(x + h, y).p, mx = surfD(x - h, y).p, py = surfD(x, y + h).p, my = surfD(x, y - h).p;
        a.set(px[0] - mx[0], px[1] - mx[1], px[2] - mx[2]); b.set(py[0] - my[0], py[1] - my[1], py[2] - my[2]); n.crossVectors(a, b).normalize();
        m.set(N.getX(k), N.getY(k), N.getZ(k)).lerp(n, w).normalize(); N.setXYZ(k, m.x, m.y, m.z); } }
    // the u seam sits at the outer/inner corner where uv wraps nothing (the face's own uv is continuous here)
    const lid = mesh(geo, headMat, false); lid.receiveShadow = true; g.add(lid); lids.push(lid);
    // upper lashes for everyone (longer and fuller with the lashes extra), a few short ones on the lower lid
    const full = look.extras.includes('lashes'), N = lo ? 14 : (full ? 44 : 34), pos = [];
    const lash = (cO, upper, L, w) => {
      const E = eyeOpen(s, cO), x = E.x, y = upper ? E.up : E.lo, z0 = zE(x, y) + 0.0005, outer = Math.max(0, cO);
      const sp = upper ? 1 : -1, d1 = [s * 0.18 * outer, sp * 0.3, 1], d2 = [s * 0.35 * outer, sp * 1, 0.25];
      const n1 = Math.hypot(...d1), n2 = Math.hypot(...d2), m = [x + d1[0] / n1 * L * 0.55, y + d1[1] / n1 * L * 0.55, z0 + d1[2] / n1 * L * 0.55];
      const t = [m[0] + d2[0] / n2 * L * 0.5, m[1] + d2[1] / n2 * L * 0.5, m[2] + d2[2] / n2 * L * 0.5];
      pos.push(x - w, y, z0, x + w, y, z0, m[0] + w * 0.5, m[1], m[2], x - w, y, z0, m[0] + w * 0.5, m[1], m[2], m[0] - w * 0.5, m[1], m[2], m[0] - w * 0.5, m[1], m[2], m[0] + w * 0.5, m[1], m[2], t[0], t[1], t[2]);
    };
    for (let k = 0; k < N; k++) { const t = (k + 0.5) / N, cO = lerp(-0.86, 0.96, t) + (hash(k * 7.3 + s) - 0.5) * 0.02, outer = Math.max(0, cO);
      lash(cO, true, (full ? 0.0052 + 0.0042 * outer * outer : 0.003 + 0.0016 * outer * outer) * (0.85 + 0.3 * hash(k * 3.1 + s)) * f, full ? 0.00032 : 0.00024); }
    if (!lo) for (let k = 0; k < 16; k++) { const cO = lerp(-0.5, 0.92, (k + 0.5) / 16); lash(cO, false, (full ? 0.0022 : 0.0015) * (0.8 + 0.4 * hash(k * 5.7 + s)) * f, 0.00018); }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); lg.computeVertexNormals();
    g.add(mesh(lg, lashMat, false));
    // the pink corner by the nose
    const E = eyeOpen(s, -1), cx = E.x + s * 0.0011, cy = (E.up + E.lo) / 2;
    const car = mesh(ellipsoid([cx, cy, zE(cx, cy) + 0.0002], [0.0017, 0.0013, 0.0012], lo ? 6 : 10), carMat, false); car.receiveShadow = false; g.add(car);
  }
  const carMat = new THREE.MeshStandardMaterial({ roughness: 0.18, metalness: 0, envMapIntensity: 0.9 });
  function buildFace(look, g, hideLower, hideAll, lids) {""", 'REAL9 lids')

# the old ball-cap lids go, the new lids go on
old_lids = """      if (!hideAll) {
        const up = new THREE.SphereGeometry(0.0124, 24, 12, 0, Math.PI * 2, 0, 1.28); const lid = mesh(up, lidMat, false); lid.rotation.x = -0.04; eye.add(lid); lids.push(lid);
        { const ll = new THREE.TorusGeometry(0.0124 * Math.sin(1.28), 0.00055, 4, 18, Math.PI * 1.1); ll.rotateX(Math.PI / 2); ll.rotateY(-Math.PI * 0.05); ll.translate(0, 0.0124 * Math.cos(1.28), 0); lid.add(mesh(ll, lashMat, false)); }
        const lo = new THREE.SphereGeometry(0.0122, 24, 8, 0, Math.PI * 2, Math.PI - 1.0, 1.0); const ll = mesh(lo, lidMat, false); ll.rotation.x = -0.08; eye.add(ll);
        if (look.extras.includes('lashes')) { const la = mesh(lashGeo(s), lashMat, false); la.rotation.x = -0.04; eye.add(la); }
      }"""
rep(old_lids, """      if (!hideAll) eyeLids(look, g, s, c, lids, HN < 100); /*REAL9 newlids*/""", 'REAL9 newlids')
# the eye ball sits square in the head (the lids are worked out on an unturned ball)
rep("""const eye = new THREE.Group(); eye.position.set(...c); eye.rotation.y = s * 0.06;""", """const eye = new THREE.Group(); eye.position.set(...c); eye.rotation.y = s * 0.02; /*REAL9 eyerot*/""", 'REAL9 eyerot')
# the pink corner takes the skin's tone
rep("""    innerMat.color.copy(col(shadeHex(skin, -0.35)));
    // eyes""", """    innerMat.color.copy(col(shadeHex(skin, -0.35)));
    carMat.color.copy(col(mixHex(shadeHex(skin, 0.05), '#c97a78', 0.55))); /*REAL9 carcol*/
    // eyes""", 'REAL9 carcol')
# a softer, less paper-white sclera
rep("""const scleraMat = new THREE.MeshStandardMaterial({ map: scleraTex, color: col('#ebe3d8'), roughness: 0.1, envMapIntensity: 0.8 });""",
    """const scleraMat = new THREE.MeshStandardMaterial({ map: scleraTex, color: col('#c9bcae'), roughness: 0.1, envMapIntensity: 0.8 }); /*REAL9 sclera*/""", 'REAL9 sclera')

# 3. pores: soft round pits on a jittered grid instead of single square pixels
rep("""      let v = 0.5 + 0.18 * (vnoise(i * 0.09, j * 0.09, 1) - 0.5) + 0.12 * (vnoise(i * 0.35, j * 0.35, 5) - 0.5);
      if (hash(i * 12.9 + j * 78.2) > 0.93) v -= 0.22;    // pores""",
"""      let v = 0.5 + 0.18 * (vnoise(i * 0.09, j * 0.09, 1) - 0.5) + 0.12 * (vnoise(i * 0.35, j * 0.35, 5) - 0.5);
      { const C = 5, ci = Math.floor(i / C), cj = Math.floor(j / C); /*REAL9 pores*/   // a soft pit per cell, wrapped so the tile repeats
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const qi = ci + a, qj = cj + b, wi = (qi + W / C) % (W / C), wj = (qj + H / C) % (H / C), h = hash(wi * 12.9 + wj * 78.2);
          if (h < 0.55) continue; const px = (qi + 0.2 + 0.6 * hash(wi * 3.3 + wj * 1.7)) * C, py = (qj + 0.2 + 0.6 * hash(wi * 5.1 + wj * 9.4)) * C, d2 = (i + 0.5 - px) ** 2 + (j + 0.5 - py) ** 2;
          v -= (0.1 + 0.16 * (h - 0.55) / 0.45) * Math.exp(-d2 / 1.6); } }""", 'REAL9 pores')
P.write_text(s); print('real9 ok')
s = P.read_text()
# 4. the head keeps the normals of its uncut surface, so the cut rims behind the lids and lips don't shade as rings
rep("""    if (MOUTH_CUT) for (let k = 0; k < S.length; k++) if (S[k].o <= 0 && !S[k].snap) mouthCut(out[k]); /*MOUTH5*/""",
"""    const pre = (MOUTH_CUT || EYE_CUT) ? out.map(a => a.slice()) : null; /*REAL9 prenorm*/
    if (MOUTH_CUT) for (let k = 0; k < S.length; k++) if (S[k].o <= 0 && !S[k].snap) mouthCut(out[k]); /*MOUTH5*/""", 'REAL9 prenorm')
rep("""    return gridGeo(nu, nv, (u, v) => out[Math.round(v * nv) * W + Math.round(u * nu)], (u, v) => [u, 1 - (v0 + (v1 - v0) * v)]);
  }""", """    const geo = gridGeo(nu, nv, (u, v) => out[Math.round(v * nv) * W + Math.round(u * nu)], (u, v) => [u, 1 - (v0 + (v1 - v0) * v)]);
    if (pre) { const g0 = gridGeo(nu, nv, (u, v) => pre[Math.round(v * nv) * W + Math.round(u * nu)]); geo.setAttribute('normal', g0.attributes.normal); g0.dispose(); } /*REAL9 keepnorm*/
    return geo;
  }""", 'REAL9 keepnorm')
P.write_text(s); print('real9b ok')
s = P.read_text()
# 5. brows: real short hairs lying on the skin (over the painted brow) instead of one tube; the crowd keeps the tube
rep("""      } else bg.push(strand(pts, rf, 6, 14, 0.35));
    }
    g.add(mesh(mergeGeos(bg.map(prep)), browMat, false));""", """      } else bg.push(strand(pts, rf, 6, 14, 0.35));
    }
    if (HN < 100) { g.add(mesh(mergeGeos(bg.map(prep)), browMat, false)); return; } /*REAL9 browhairs*/
    const hp = [], R = (k) => hash(k * 12.731 + (look.face || 3) * 0.17), bwh = browW(look);
    browHairMat.color.copy(col(look.hair)).multiplyScalar(0.75);
    for (const s of [-1, 1]) {
      const N = Math.round(150 * clamp(bwh / 0.0032, 0.55, 1.5));
      for (let k = 0; k < N; k++) {
        const t = clamp(Math.pow(R(k * 3 + s), 0.9) * 1.04 - 0.02, 0, 1); if (look.brows === 'slit' && t > 0.58 && t < 0.72) continue;
        const half = bwh * browTaper(look, t) * 0.62, w = (R(k * 3 + 1 + s) * 2 - 1);
        const x0 = s * (0.012 + 0.034 * t), y0 = browY(look, t) + w * half;
        // inner hairs stand up, the body and tail sweep out along the brow, lower ones tip up, upper ones tip down
        const up = smooth(0.22, 0.0, t), ang = lerp(lerp(0.2, -0.12, (w + 1) / 2) + (R(k * 7 + s) - 0.5) * 0.3, 1.0 + (R(k * 7 + s) - 0.5) * 0.35, up);
        const L = (0.0042 + 0.0028 * R(k * 5 + s)) * (1 - 0.35 * smooth(0.75, 1, t)) * (1 - 0.3 * up) * (FEM ? 0.85 : 1);
        const x1 = x0 + s * Math.cos(ang) * L, y1 = y0 + Math.sin(ang) * L, xm = lerp(x0, x1, 0.5), ym = lerp(y0, y1, 0.5) + 0.0004;
        const p0 = surf(x0, y0), pm = surf(xm, ym), p1 = surf(x1, y1), wd = 0.00021 * (0.8 + 0.4 * R(k * 11 + s));
        const nx = -(y1 - y0) / L, ny = s * (x1 - x0) / L * s;   // across the hair
        const lift = [0.00045, 0.0009, 0.0013];
        const A = [p0[0] - nx * wd, p0[1] - ny * wd, p0[2] + lift[0]], B = [p0[0] + nx * wd, p0[1] + ny * wd, p0[2] + lift[0]];
        const C = [pm[0] - nx * wd * 0.7, pm[1] - ny * wd * 0.7, pm[2] + lift[1]], D = [pm[0] + nx * wd * 0.7, pm[1] + ny * wd * 0.7, pm[2] + lift[1]], T = [p1[0], p1[1], p1[2] + lift[2]];
        hp.push(...A, ...B, ...D, ...A, ...D, ...C, ...C, ...D, ...T);
      }
    }
    const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3)); hg.computeVertexNormals();
    { const n = hg.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 0.35, 0.94); }   // lit like the skin under them, not edge-on
    g.add(mesh(hg, browHairMat, false));""", 'REAL9 browhairs')
rep("""  const browMat = new THREE.MeshStandardMaterial({ roughness: 0.9, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide }); /*REAL6 browmat*/""",
"""  const browMat = new THREE.MeshStandardMaterial({ roughness: 0.9, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide }); /*REAL6 browmat*/
  const browHairMat = new THREE.MeshStandardMaterial({ roughness: 0.75, transparent: true, opacity: 0.9, side: THREE.DoubleSide }); /*REAL9 browhairmat*/""", 'REAL9 browhairmat')
rep("""  const SHARED = [skinMat, headMat, neckMat, lipMat, innerMat, irisMat, browMat];""", """  const SHARED = [skinMat, headMat, neckMat, lipMat, innerMat, irisMat, browMat, browHairMat, carMat]; /*REAL9 shared*/""", 'REAL9 shared')
P.write_text(s); print('real9c ok')

s = P.read_text()
# 6. shoulders: the sleeve's shoulder is a long, tilted deltoid that runs into the shoulder line (no round knob, no rim
#    where the sleeve starts), and the top of the torso carries out a little further to meet it
rep("""[ellipsoid([s * -0.006, -0.029, 0], [capR * 0.95, capR * 1.04 + inf * 0.2, capR * 0.9], 22)]""",
    """[ellipsoid([s * -0.007, -0.04, 0], [capR * 1.02, capR * 1.34 + inf * 0.2, capR * 0.96], 22, [0, 0, s * 0.45])] /*REAL9 delt*/""", 'REAL9 delt')
rep("""sg.push(limbP([0, -0.02, 0], el, UPARM(ra, re, 0.45, inf), true, 22));""",
    """sg.push(limbP([0, -0.03, 0], el, t => { const q = UPARM(ra, re, 0.45, inf)(t); return { ...q, r: q.r * lerp(0.9, 1, smooth(0, 0.12, t)) }; }, true, 22)); /*REAL9 longsleeve*/""", 'REAL9 longsleeve')
rep("""sg.push(limbP([0, -0.02, 0], mid, t => { const q = UPARM(ra, re, 0.6, inf * 0.7)(t * 0.46); return { ...q, r: q.r + 0.002 * t }; }, true, 22, 8));""",
    """sg.push(limbP([0, -0.03, 0], mid, t => { const q = UPARM(ra, re, 0.6, inf * 0.7)(0.05 + t * 0.41); return { ...q, r: q.r * lerp(0.9, 1, smooth(0, 0.3, t)) + 0.0025 * t }; }, true, 22, 8)); /*REAL9 shortsleeve*/""", 'REAL9 shortsleeve')
rep("""[1.42, 0.16, 0.09, -0.002, 2.2], [1.452, 0.138, 0.08, -0.006, 2.1]""", """[1.42, 0.167, 0.09, -0.002, 2.2], [1.452, 0.146, 0.08, -0.006, 2.1] /*REAL9 yoke*/""", 'REAL9 yoke')
P.write_text(s); print('real9d ok')
s = P.read_text()
# 7. the white of the eye falls off into shade around its curve (no bright white seen from the side)
rep("""      let v = 0.62 + 0.38 * smooth(-0.1, 0.8, dz); v *= 1 - 0.22 * smooth(0.12, 0.5, dy) * smooth(-0.2, 0.6, dz);""",
    """      let v = 0.42 + 0.58 * smooth(0.05, 0.92, dz); v *= 1 - 0.3 * smooth(0.1, 0.5, dy) * smooth(-0.2, 0.6, dz); /*REAL9 sclerashade*/""", 'REAL9 sclerashade')
P.write_text(s); print('real9e ok')
