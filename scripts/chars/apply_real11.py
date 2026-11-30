#!/usr/bin/env python3
"""Character realism pass 11 (2026-11-30): movement and fit. Feet stay planted (cadence comes from how far each stride
really carries the body, runs have a real push-off), backpedal and strafe while aiming (the hips and legs turn toward
where you are going, steps run backward when you back up), little steps when you turn on the spot, cross-fades between
leg modes; plus clothes, joints, shoes and hair (see the sections below). Idempotent (/*REAL11*/). Run after
apply_real10.py."""
import sys, re, pathlib
P = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else pathlib.Path(__file__).resolve().parents[2] / 'index.html')
s = P.read_text()
def rep(old, new, tag, count=1):
    global s
    if tag in s: return
    n = s.count(old)
    if n != count: sys.exit(f'{tag}: expected {count} match, got {n}')
    s = s.replace(old, new)

# ---------------------------------------------------------------- A. locomotion
# A1. gait curves: a longer walking stride and a running push-off that sweeps the foot back fast while it is on the ground
rep("""    walk: { hip: [25, 22, 12, 2, -6, -10, -4, 12, 24, 28], knee: [3, 16, 18, 10, 5, 10, 36, 58, 45, 15], foot: [-18, -3, 0, 0, 4, 16, 35, 18, 2, -10] },
    run: { hip: [35, 28, 12, -5, -15, -5, 20, 45, 55, 48], knee: [20, 38, 35, 22, 25, 60, 95, 105, 75, 35], foot: [-10, 0, 5, 25, 50, 45, 20, 0, -10, -15] },""",
"""    walk: { hip: [29, 25, 14, 3, -7, -13, -6, 12, 26, 32], knee: [3, 16, 18, 10, 5, 10, 36, 58, 45, 15], foot: [-18, -3, 0, 0, 6, 20, 38, 18, 2, -10] }, /*REAL11 gait*/
    run: { hip: [36, 30, 22, -2, -26, -16, 18, 44, 55, 48], knee: [22, 36, 30, 16, 14, 60, 96, 108, 76, 36], foot: [-12, -2, 0, 22, 55, 48, 20, 0, -10, -16] },""", 'REAL11 gait')

# A2. how far a stride carries the body (metres per gait cycle, measured from the planted heel/toe of a 1.0-height
# character with these curves), so steps can be timed to real movement and the feet don't skate
rep("""  const mtStride = (sp, run) => lerp(clamp(0.35 + 0.65 * sp / 2.5, 0.35, 1.1), 1, run);""",
"""  /*REAL11 stride*/ const GAIT_K = [0.5, 0.8, 1, 1.2], GAIT_LC = [[0.41, 0.82, 1.12, 1.44], [0.51, 1.03, 1.47, 1.86], [0.67, 1.54, 2.06, 2.55], [0.91, 2.03, 2.69, 3.36], [1.08, 2.56, 3.41, 4.22]];
  function gaitL(run, k) {   // metres per cycle for a run blend (0..1) and stride size k
    const r = clamp(run, 0, 1) * 4, i = Math.min(3, Math.floor(r)), f = r - i, row = j => lerp(GAIT_LC[i][j], GAIT_LC[i + 1][j], f);
    let j = 0; while (j < 2 && k > GAIT_K[j + 1]) j++;
    const a = row(j), b = row(j + 1), t = (k - GAIT_K[j]) / (GAIT_K[j + 1] - GAIT_K[j]);
    return Math.max(0.2, a + (b - a) * t);
  }
  // gait phase (radians) per second for a speed, so the planted foot moves back exactly as fast as the body goes forward
  const gaitRate = (sp, run, k, hs) => sp * Math.PI * 2 / (gaitL(run, k) * (hs || 1));
  // the run blend for a speed: a walk below ~1.8 m/s, a jog through the middle, a full run from ~5.8 m/s
  const gaitRun = sp => clamp((sp - 1.8) / 4, 0, 1);
  // stride size for a speed: short steps starting off, a natural stride at a walk, longer through a jog
  const mtStride = (sp, run) => lerp(clamp(0.75 + 0.2 * sp, 0.5, 1.25) * (0.55 + 0.45 * Math.min(1, sp / 0.8)), 1.05, clamp(run, 0, 1));""", 'REAL11 stride')

# A3. legs turn at the hip (YXZ so the turn is outermost); the pelvis turns with them
rep("""      const lg = new THREE.Group(); lg.position.y = 0.85; root.add(lg); legs.push(lg);""",
"""      const lg = new THREE.Group(); lg.position.y = 0.85; lg.rotation.order = 'YXZ'; /*REAL11 legyaw*/ root.add(lg); legs.push(lg);""", 'REAL11 legyaw')
rep("""    root.add(mesh(mergeGeos(legG.map(prep)), bm));
    for (let k = 0; k < 2; k++) {""", """    const hips = new THREE.Group(); hips.name = 'hips'; root.add(hips); /*REAL11 hips*/
    hips.add(mesh(mergeGeos(legG.map(prep)), bm));
    for (let k = 0; k < 2; k++) {""", 'REAL11 hips')
rep("""    if (extraBot.length) root.add(mesh(mergeGeos(extraBot.map(prep)), bm));""",
"""    if (extraBot.length) hips.add(mesh(mergeGeos(extraBot.map(prep)), bm)); /*REAL11 xbot*/""", 'REAL11 xbot')
rep("""    return { root, upper, head, arms, lids, legs, knees, ankles, fores };
  }""", """    return { root, upper, head, arms, lids, legs, knees, ankles, fores, hips }; /*REAL11 ret*/
  }""", 'REAL11 ret')

# A4. animPerson: legs + pelvis turn toward the way you're really going (P._ao, set by the mover); idle squares them up
rep("""    if (P.head) { P.head.rotation.y = -P.upper.rotation.y * 0.8; P.head.rotation.x = -P.upper.rotation.x * 0.6; }
  }
  function idlePerson(P, t) {""", """    if (P.head) { P.head.rotation.y = -P.upper.rotation.y * 0.8; P.head.rotation.x = -P.upper.rotation.x * 0.6; }
    { const ao = P._ao || 0; P.legs[0].rotation.y = P.legs[1].rotation.y = ao; if (P.hips) P.hips.rotation.y = ao * 0.3; P.upper.rotation.y -= ao * 0.15; } /*REAL11 ao*/
  }
  function idlePerson(P, t) {""", 'REAL11 ao')
rep("""    } else P.legs[0].rotation.x = P.legs[1].rotation.x = 0;
    P.root.position.set(w * 0.016 * Hs, -0.004 * Math.abs(w) * Hs, 0);""", """    } else P.legs[0].rotation.x = P.legs[1].rotation.x = 0;
    P.legs[0].rotation.y = P.legs[1].rotation.y = 0; if (P.hips) P.hips.rotation.y = 0; /*REAL11 idleao*/
    P.root.position.set(w * 0.016 * Hs, -0.004 * Math.abs(w) * Hs, 0);""", 'REAL11 idleao')

# A5. mtPose: a short cross-fade whenever the leg mode flips (forward <-> backpedal), pelvis follows the legs
rep("""  function mtPose(P, w, ph, k, run, t) {
    if (w >= 0.995)""", """  function mtPose(P, w, ph, k, run, t) { /*REAL11 xf*/
    if (P._xfreq) { P._xfreq = false; P._xb = P._xb || new Float32Array(48); mtSnap(P, P._xb); P._xfAt = performance.now(); P._xfT = 0.22; }
    mtPose0(P, w, ph, k, run, t);
    if (P._xfT > 0) { const r = 1 - (performance.now() - P._xfAt) / 1000 / P._xfT; if (r <= 0) P._xfT = 0; else mtMix(P, P._xb, r * r * (3 - 2 * r)); }
    if (P.hips) P.hips.rotation.y = P.legs[0].rotation.y * 0.3;
  }
  function mtPose0(P, w, ph, k, run, t) {
    if (w >= 0.995)""", 'REAL11 xf')

# A6. you on foot: steps timed to your real speed; backpedal / strafe while aiming; small steps turning on the spot
rep("""    foot.aRun = (foot.aRun || 0) + (clamp((spd - 2.6) / 3.6, 0, 1) - (foot.aRun || 0)) * Math.min(1, dt * 8);
    foot.walk += dt * spd * Math.PI * 2 / lerp(1.55, 3.8, foot.aRun);""",
"""    foot.aRun = (foot.aRun || 0) + (gaitRun(spd) - (foot.aRun || 0)) * Math.min(1, dt * 8); /*REAL11 loco*/
    // which way you are going compared to the way your body faces: only differs while you aim (the body holds on the target)
    const aimHold = (() => { try { const Gn = window.__guns && window.__guns.GUN; return !!Gn && Gn.d > 0.05 && Gn.camK > 0.05; } catch (e) { return false; } })();
    let rel = 0; if (aimHold && spd > 0.3 && foot.holder) { rel = Math.atan2(-vx, -vz) - foot.holder.rotation.y; rel = Math.atan2(Math.sin(rel), Math.cos(rel)); }
    const back = foot.back ? Math.abs(rel) > 1.5 : Math.abs(rel) > 1.85;
    if (back !== !!foot.back && ME) ME._xfreq = true; foot.back = back;
    foot.ao = (foot.ao || 0) + (clamp(back ? rel - Math.sign(rel) * Math.PI : rel, -0.85, 0.85) - (foot.ao || 0)) * Math.min(1, dt * 10);
    const kS = mtStride(spd, foot.aRun), Hs0 = (ME && ME.root.scale.y) || 1;
    foot.walk += (back ? -1 : 1) * dt * gaitRate(spd, foot.aRun, kS, Hs0);""", 'REAL11 loco')
rep("""      ME._side = -(foot.lean || 0) * 1.6; mtPose(ME, mtWalkW(spd), foot.walk, mtStride(spd, foot.aRun), foot.aRun, performance.now() / 1000);""",
"""      ME._side = -(foot.lean || 0) * 1.6; ME._ao = foot.ao || 0;
      // turning on the spot: a few small steps instead of spinning on planted feet /*REAL11 turnstep*/
      { const hy = h.rotation.y, dh = foot.hyP == null ? 0 : Math.atan2(Math.sin(hy - foot.hyP), Math.cos(hy - foot.hyP)); foot.hyP = hy;
        const tw = spd < 0.5 && dt > 1e-4 ? clamp((Math.abs(dh / dt) - 0.9) / 2.5, 0, 1) : 0; foot.tw = (foot.tw || 0) + (tw - (foot.tw || 0)) * Math.min(1, dt * (tw > (foot.tw || 0) ? 14 : 5));
        if (foot.tw > 0.02) foot.walk += Math.abs(dh) * 1.5; }
      const wT = Math.max(mtWalkW(spd), 0.5 * (foot.tw || 0)), kT = lerp(kS, 0.5, (foot.tw || 0) * (1 - mtWalkW(spd)));
      mtPose(ME, wT, foot.walk, kT, foot.aRun, performance.now() / 1000);""", 'REAL11 turnstep')
# backing up while aiming is slower than walking forward
rep("""    const sp = lerp(2.5, 7.2, foot.runB) * (window.__lo && S ? window.__lo.spd(foot.runB) : 1);""",
"""    const sp = lerp(2.5, 7.2, foot.runB) * (window.__lo && S ? window.__lo.spd(foot.runB) : 1) * (foot.back ? 0.72 : 1); /*REAL11 backsp*/""", 'REAL11 backsp')

# A7. everyone else: phase from real speed, matching stride
rep("""          { const run = clamp((sp - 2.5) / 4.7, 0, 1); p.walk += dt * sp * Math.PI * 2 / lerp(1.55, 3.8, run); mtPose(v.P, mtWalkW(sp), p.walk, mtStride(sp, run), run, now + p.id.charCodeAt(0)); }   // FLUID-MOTION""",
"""          { const run = gaitRun(sp), kk = mtStride(sp, run); p.walk += dt * gaitRate(sp, run, kk, v.P.root.scale.y); mtPose(v.P, mtWalkW(sp), p.walk, kk, run, now + p.id.charCodeAt(0)); }   // FLUID-MOTION /*REAL11 net*/""", 'REAL11 net')
# sidewalk people / crews (posed by mtPose with mtStride(e.fsp, e.mr))
rep("""e.walk += dt * sp * Math.PI * 2 / (run ? 3.8 : 1.55); e.moving = run ? 2 : 1; e.mvT""", """e.walk += dt * gaitRate(sp, run ? 1 : 0, mtStride(sp, run ? 1 : 0)) /*REAL11 e1*/; e.moving = run ? 2 : 1; e.mvT""", 'REAL11 e1')
rep("""e.walk += dt * r.sp * Math.PI * 2 / (r.sp > 4 ? 3.8 : 1.55);""", """e.walk += dt * gaitRate(r.sp, r.sp > 4 ? 1 : 0, mtStride(r.sp, r.sp > 4 ? 1 : 0)) /*REAL11 e2*/;""", 'REAL11 e2')
rep("""e.walk += dt * e.vs * Math.PI * 2 / (e.vs > 3.5 ? 3.8 : 1.45);""", """e.walk += dt * gaitRate(e.vs, e.vs > 3.5 ? 1 : 0, mtStride(e.vs, e.vs > 3.5 ? 1 : 0)) /*REAL11 e3*/;""", 'REAL11 e3')
rep("""e.walk += dt * (run ? 5 : 1.4) * Math.PI * 2 / (run ? 3.8 : 1.55);""", """e.walk += dt * gaitRate(run ? 5 : 1.4, run ? 1 : 0, mtStride(run ? 5 : 1.4, run ? 1 : 0)) /*REAL11 e4*/;""", 'REAL11 e4')
rep("""v.walk += dt * 2.5 * Math.PI * 2 / 1.55; animPerson(v.P, v.walk, 1, 0);""", """v.walk += dt * gaitRate(2.5, gaitRun(2.5), mtStride(2.5, gaitRun(2.5))); animPerson(v.P, v.walk, mtStride(2.5, gaitRun(2.5)), gaitRun(2.5)); /*REAL11 e5*/""", 'REAL11 e5')
# k = 1 walkers: walk 1.12 m, run 3.41 m per cycle
for old, new, tag in [
    ("o.walk += dt * sp * Math.PI * 2 / (sp > 4 ? 3.6 : 1.6);", "o.walk += dt * sp * Math.PI * 2 / (sp > 4 ? 3.41 : 1.12) /*REAL11 k1a*/;", 'REAL11 k1a'),
    ("f.walk += dt * o.mv * Math.PI * 2 / (o.mv > 4 ? 3.6 : 1.6);", "f.walk += dt * o.mv * Math.PI * 2 / (o.mv > 4 ? 3.41 : 1.12) /*REAL11 k1b*/;", 'REAL11 k1b'),
    ("m.walk += mv * Math.PI * 2 / (sp > 4 ? 3.6 : 1.6);", "m.walk += mv * Math.PI * 2 / (sp > 4 ? 3.41 : 1.12) /*REAL11 k1c*/;", 'REAL11 k1c'),
    ("W.ph += dt * sp * Math.PI * 2 / (run ? 3.4 : 1.5);", "W.ph += dt * sp * Math.PI * 2 / (run ? 3.41 : 1.12) /*REAL11 k1d*/;", 'REAL11 k1d'),
    ("A.ph += dt * sp * Math.PI * 2 / (A.walk.run ? 3.6 : 1.5);", "A.ph += dt * sp * Math.PI * 2 / (A.walk.run ? 3.41 : 1.12) /*REAL11 k1e*/;", 'REAL11 k1e'),
    ("foot.walk += dt * sp * Math.PI * 2 / (W.run ? 3.6 : 1.5);", "foot.walk += dt * sp * Math.PI * 2 / (W.run ? 3.41 : 1.12) /*REAL11 k1f*/;", 'REAL11 k1f'),
]:
    rep(old, new, tag)

# ---------------------------------------------------------------- B. clothes and joints
# B1. helpers: lines along a limb's surface (seams), bands round a limb (hems)
rep("""  const bump = (t, c, w) => Math.exp(-(((t - c) / w) ** 2));""", """  const bump = (t, c, w) => Math.exp(-(((t - c) / w) ** 2));
  /*REAL11 seamfn*/ // points on a limb's surface at angle ang round it (0 = the limb's +X side), off metres out, from t0 to t1
  function limbLine(a, b, prof, ang, off, t0, t1, n) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), Y = B.clone().sub(A), L = Y.length(); Y.normalize();
    const Z = _fw.clone().addScaledVector(Y, -_fw.dot(Y)).normalize(), X = new THREE.Vector3().crossVectors(Y, Z), out = [];
    for (let k = 0; k <= n; k++) { const t = lerp(t0, t1, k / n), p = prof(t), x = (p.r + off) * Math.cos(ang) + (p.xo || 0), z = (p.r * (p.sq || 1) + off) * Math.sin(ang) + (p.zo || 0);
      out.push(A.clone().addScaledVector(X, x).addScaledVector(Y, t * L).addScaledVector(Z, z).toArray()); }
    return out;
  }
  // a band round a limb (a hem, a stacked fold) centred at t, w metres long, off metres proud of it
  function limbBand(a, b, prof, t, w, off) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), t0 = Math.max(0, t - w / L / 2), t1 = Math.min(1, t + w / L / 2), at = u => a.map((v, i) => v + (b[i] - v) * u);
    return limbP(at(t0), at(t1), u => { const q = prof(lerp(t0, t1, u)); return { ...q, r: q.r + off * (0.75 + 0.25 * Math.sin(Math.PI * u)) }; }, true, 26, 3);
  }
  const welt = (pts, r) => strand(pts, () => r || 0.0011, 4, Math.max(6, pts.length * 3), 1);""", 'REAL11 seamfn')

# B2. arms: the upper arm and forearm meet as one surface (no ring at the elbow; a hidden ball fills the bend), the
# forearm narrows into a real wrist instead of a rounded lump where the hand starts
rep("""      /*REAL5B*/ const skinG = [limbP([0, -0.03, 0], el, UPARM(ra, re), false, 22)], handG = [limbP(el, wr, FOREARM(re * 0.96, rw), false, 22)];""",
"""      /*REAL5B*/ const wrW = 0.016 * lerp(1, Wl, 0.5), FA = t => { const q = FOREARM(re, rw)(t), k = smooth(0.62, 1, t), e = smooth(0, 0.28, t); return { ...q, r: lerp(lerp(re, q.r, e), wrW, k), sq: lerp(lerp(0.96, q.sq, e), 1.75, k) }; }; /*REAL11 joints*/
      const skinG = [limbP([0, -0.03, 0], el, UPARM(ra, re), true, 22)], handG = [limbP(el, wr, FA, true, 22)];""", 'REAL11 joints')
rep("""      fore.add(mesh(mergeGeos(handG.map(prep).map(toF)), skinMat));""", """      handG.push(ellipsoid(wr, [wrW * 0.99, wrW * 0.8, wrW * 1.73], 18), new THREE.SphereGeometry(re * 0.975, 22, 14).translate(...el)); /*REAL11 elbowball*/
      fore.add(mesh(mergeGeos(handG.map(prep).map(toF)), skinMat));""", 'REAL11 elbowball')

# B3. tee sleeves: a turned hem at the end of a short sleeve
rep("""        sg.push(limbP([0, -0.03, 0], mid, t => { const q = UPARM(ra, re, 0.6, inf * 0.7)(0.05 + t * 0.41); return { ...q, r: q.r * lerp(0.9, 1, smooth(0, 0.3, t)) + 0.0025 * t }; }, true, 22, 8)); /*REAL9 shortsleeve*/""",
"""        const shp = t => { const q = UPARM(ra, re, 0.6, inf * 0.7)(0.05 + t * 0.41); return { ...q, r: q.r * lerp(0.9, 1, smooth(0, 0.3, t)) + 0.0025 * t }; };
        sg.push(limbP([0, -0.03, 0], mid, shp, true, 22, 8)); /*REAL9 shortsleeve*/
        if (HN >= 100) sg.push(limbBand([0, -0.03, 0], mid, shp, 0.93, 0.024, 0.0014)); /*REAL11 sleevehem*/""", 'REAL11 sleevehem')

# B4. shirts: side seams, shoulder seams, a turned hem with thickness (tees and crops)
rep("""    if (FEM) for (const T of ts === 'tank' ? torsoG : [torsoG[0]]) bustOn(T, inflate);""",
"""    if (FEM) for (const T of ts === 'tank' ? torsoG : [torsoG[0]]) bustOn(T, inflate);
    if (HN >= 100 && ts !== 'tank') { /*REAL11 shirt*/
      const TRs = topRings(W, inflate, hem);
      for (const sd of [-1, 1]) {
        torsoG.push(welt(TRs.filter(r => r.y <= 1.3).map(r => [sd * (r.rx + 0.0003), U(r.y), r.zo]), 0.0011));
        if (ts !== 'hoodie') torsoG.push(welt(TRs.filter(r => r.y >= 1.4).map(r => [sd * (r.rx + 0.0003), U(r.y), r.zo]), 0.001));
      }
      if (ts === 'tee' || ts === 'crop') { const r0 = TRs[0], r1 = TRs[1] || r0, k = 0.022 / Math.max(0.01, r1.y - r0.y), rr = (a, b) => lerp(a, b, Math.min(1, k));
        torsoG.push(ringSurf([{ y: U(hem) - 0.0015, rx: r0.rx + 0.0016, rz: r0.rz + 0.0016, zo: r0.zo, n: r0.n }, { y: U(hem) + 0.001, rx: r0.rx + 0.0024, rz: r0.rz + 0.0024, zo: r0.zo, n: r0.n }, { y: U(hem + 0.022), rx: rr(r0.rx, r1.rx) + 0.0018, rz: rr(r0.rz, r1.rz) + 0.0018, zo: r0.zo, n: r0.n }, { y: U(hem + 0.025), rx: rr(r0.rx, r1.rx) + 0.0002, rz: rr(r0.rz, r1.rz) + 0.0002, zo: r0.zo, n: r0.n }], 56, 1)); }
    }""", 'REAL11 shirt')

# B5. pants: keep the pelvis ring list so details can sit on it
s = s  # (the pelvis line is rewritten by regex below)

import re as _re
if 'REAL11 pelR' not in s:
    m = _re.search(r"    const pelvis = ringSurf\((\[\{ y: 0\.755, rx: 0\.075 \* Wl.*?\]), 48, 4\);\n", s)
    if not m: sys.exit('REAL11 pelR: pelvis not found')
    s = s[:m.start()] + "    const pelR = " + m.group(1) + "; /*REAL11 pelR*/\n" + \
        "    { const to = 0.084 * lerp(1, W, 0.7) * hipK + 0.074 * Wl * lerp(1, Ml, 0.5) + loose + 0.005; pelR[1].rx = Math.max(pelR[1].rx, to * 0.96); pelR[1].rz = Math.max(pelR[1].rz, 0.086 * Wl + loose); pelR[2].rx = Math.max(pelR[2].rx, to); pelR[0].rx = Math.max(pelR[0].rx, 0.09 * Wl); } // the hips cover the tops of the thighs\n" + \
        "    const pelvis = ringSurf(pelR, 48, 4);\n" + s[m.end():]

# B6. pants details (main characters): outseams and inseams, hems that turn up and stack on the shoe, the crotch shading
# blends into the legs (no "briefs" outline), back pockets, yoke, fly, front pockets, waistband and belt loops
rep("""    if (bs === 'skirt') { const k = lerp(1, W, 0.8) * hipK;""", """    const hipsG = [], stitchG = []; /*REAL11 pants*/
    { const p = pelvis.attributes.position, n = pelvis.attributes.normal, A = new THREE.Vector3(), B = new THREE.Vector3(), v = new THREE.Vector3(), d = new THREE.Vector3(), r = new THREE.Vector3(), q = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const w = smooth(0.9, 0.79, v.y); if (w <= 0) continue; const sd = v.x < 0 ? -1 : 1, J = joints[sd < 0 ? 0 : 1];
        A.set(sd * 0.084 * lerp(1, W, 0.7) * hipK, 0.85, 0); B.set(...J.kn); d.subVectors(B, A).normalize(); r.subVectors(v, A); r.addScaledVector(d, -r.dot(d)); if (r.lengthSq() < 1e-8) continue; r.normalize();
        q.fromBufferAttribute(n, i).lerp(r, w * 0.9).normalize(); n.setXYZ(i, q.x, q.y, q.z); } }
    if (HN >= 100 && bs !== 'skirt') {
      const jean = bs === 'jeans' || bs === 'cargo', mus = bs === 'leggings' ? 0.85 : bs === 'jeans' ? 0.4 : bs === 'track' ? 0.3 : 0.2;
      const TP = THIGH(0.074 * Wl * lerp(1, Ml, 0.5) + loose, 0.054 * Wl + loose, mus), SP = SHIN(0.054 * Wl + loose, 0.047 + (bs === 'track' ? -0.002 : loose), mus);
      for (const sd of [-1, 1]) {
        const i = sd < 0 ? 0 : 1, { kn, an } = joints[i], hip = [sd * 0.084 * lerp(1, W, 0.7) * hipK, 0.85, 0], out = sd < 0 ? 0 : Math.PI, inn = Math.PI - out;
        if (bs !== 'leggings') { legGs[i].push(welt(limbLine(hip, kn, TP, out, 0.0003, 0.1, 1, 10))); shinGs[i].push(welt(limbLine(kn, an, SP, out, 0.0003, 0, 0.94, 10))); }
        if (jean) { legGs[i].push(welt(limbLine(hip, kn, TP, inn, 0.0003, 0.3, 1, 8), 0.0009)); shinGs[i].push(welt(limbLine(kn, an, SP, inn, 0.0003, 0, 0.94, 8), 0.0009)); }
        shinGs[i].push(limbBand(kn, an, SP, 0.955, 0.03, bs === 'leggings' ? 0.0008 : 0.0016));
        if (bs === 'jeans' || bs === 'track') for (const [t, w, o] of [[0.82, 0.014, 0.0026], [0.885, 0.012, 0.003]]) shinGs[i].push(limbBand(kn, an, SP, t, w, o));
      }
      // points on the pelvis: side 1 front, -1 back
      const pelAt = y => { for (let k = 1; k < pelR.length; k++) if (y <= pelR[k].y || k === pelR.length - 1) { const a = pelR[k - 1], b = pelR[k], t = clamp((y - a.y) / (b.y - a.y), 0, 1); return { rx: lerp(a.rx, b.rx, t), rz: lerp(a.rz, b.rz, t), zo: lerp(a.zo || 0, b.zo || 0, t) }; } };
      const pelP = (x, y, side, off) => { const r = pelAt(y), q = clamp(x / (r.rx + off), -0.995, 0.995); return [x, y, side * (r.rz + off) * Math.sqrt(1 - q * q) + r.zo]; };
      const curve = (xy, side, off) => xy.map(([x, y]) => pelP(x, y, side, off));
      const sw = (xy, side) => { hipsG.push(welt(curve(xy, side, 0.0012), 0.0013)); stitchG.push(welt(curve(xy, side, 0.0026), 0.00055)); };
      // waistband with a stitch line top and bottom, belt loops
      { const ring = (y, off) => { const r = pelAt(y), o = []; for (let k = 0; k <= 48; k++) { const a = k / 48 * Math.PI * 2; o.push([(r.rx + off) * Math.sin(a), y, (r.rz + off) * Math.cos(a) + r.zo]); } return o; };
        const a = pelAt(0.962), b = pelAt(0.998);
        hipsG.push(ringSurf([{ y: 0.96, rx: a.rx + 0.0008, rz: a.rz + 0.0008, zo: a.zo }, { y: 0.963, rx: a.rx + 0.0034, rz: a.rz + 0.0034, zo: a.zo }, { y: 0.999, rx: b.rx + 0.0034, rz: b.rz + 0.0034, zo: b.zo }, { y: 1.004, rx: b.rx + 0.0028, rz: b.rz + 0.0028, zo: b.zo }, { y: 1.005, rx: b.rx - 0.003, rz: b.rz - 0.003, zo: b.zo }], 56, 1));
        if (jean) { stitchG.push(welt(ring(0.966, 0.0032), 0.0005)); stitchG.push(welt(ring(0.993, 0.0032), 0.0005)); }
        if (bs === 'jeans' || bs === 'cargo') for (const a2 of [0.55, 1.35, 2.6, Math.PI, 3.68, 4.93, 5.73]) { const y0 = 0.957, y1 = 1.003, r0 = pelAt(y0), r1 = pelAt(y1);
          hipsG.push(strand([[(r0.rx + 0.0034) * Math.sin(a2), y0, (r0.rz + 0.0034) * Math.cos(a2) + r0.zo], [(r1.rx + 0.0042) * Math.sin(a2), y1 - 0.002, (r1.rz + 0.0042) * Math.cos(a2) + r1.zo]], () => 0.0026, 4, 3, 0.35, c => new THREE.Vector3(c.x, 0, c.z).normalize())); }
        if (bs === 'track' || bs === 'leggings') for (const sd of [-1, 1]) stitchG.push(strand([[sd * 0.012, 0.99, b.rz + b.zo + 0.004], [sd * 0.016, 0.95, b.rz + b.zo + 0.008], [sd * 0.02, 0.91, b.rz + b.zo + 0.01]], () => 0.0017, 5, 8, 1)); }
      if (jean) {
        // back pockets (a patch on the seat, stitched round), the yoke above them
        for (const sd of [-1, 1]) {
          const cx = sd * 0.064 * lerp(1, Wl, 0.6), top = 0.918, h = 0.112, hw = 0.05 * lerp(1, Wl, 0.6);
          const at = (u, v) => { const x = cx + (u - 0.5) * 2 * hw * (1 - 0.16 * v * v), y = top - v * h - 0.016 * v * v * (1 - Math.abs(2 * u - 1)); return pelP(x, y, -1, 0.0022 + 0.0006 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v)); };
          let pg = gridGeo(8, 8, at); { const nn = pg.attributes.normal; if (nn.getZ(40) > 0) pg = gridGeo(8, 8, at, null, true); } hipsG.push(pg);
          const edge = (f, o, r) => { const q = []; for (let k = 0; k <= 8; k++) { const [u, v] = f(k / 8), c = at(u, v); c[2] -= o; q.push(c); } return welt(q, r); };
          for (const [f, st] of [[t => [0, t], t => [0.07, 0.06 + t * 0.86]], [t => [1, t], t => [0.93, 0.06 + t * 0.86]], [t => [t, 1], t => [0.07 + t * 0.86, 0.92]]]) { hipsG.push(edge(f, 0.0004, 0.0016)); stitchG.push(edge(st, 0.0012, 0.0005)); }
          stitchG.push(welt([0, 0.25, 0.5, 0.75, 1].map(u => { const q = at(u, 0.08); q[2] -= 0.001; return q; }), 0.0005));
        }
        { const r = pelAt(0.93); sw([[-r.rx * 0.96, 0.935], [-r.rx * 0.5, 0.925], [0, 0.905], [r.rx * 0.5, 0.925], [r.rx * 0.96, 0.935]], -1); }
        // the fly (J stitch) and the front pocket openings
        sw([[0.002, 0.785], [0.014, 0.795], [0.026, 0.815], [0.03, 0.85], [0.03, 0.96]], 1);
        for (const sd of [-1, 1]) sw([[sd * 0.088, 0.995], [sd * 0.104, 0.962], [sd * 0.12, 0.93], [sd * 0.134, 0.912]].map(([x, y]) => [x * lerp(1, Wl, 0.6), y]), 1);
      }
    }
    if (bs === 'skirt') { const k = lerp(1, W, 0.8) * hipK;""", 'REAL11 pants')
rep("""      legGs[s < 0 ? 0 : 1].push(g1);""", """      { const p = g1.attributes.position, n = g1.attributes.normal, A = new THREE.Vector3(...hip), d = new THREE.Vector3(...kn).sub(A).normalize(), v = new THREE.Vector3(), r = new THREE.Vector3(), q = new THREE.Vector3(); /*REAL11 thighcap*/
        for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const w = smooth(hip[1] - 0.06, hip[1] - 0.005, v.y) * smooth(0.004, -0.02, s * (v.x - hip[0])); if (w <= 0) continue; r.subVectors(v, A); r.addScaledVector(d, -r.dot(d)); if (r.lengthSq() < 1e-8) continue; r.normalize(); q.fromBufferAttribute(n, i).lerp(r, w).normalize(); n.setXYZ(i, q.x, q.y, q.z); } }
      legGs[s < 0 ? 0 : 1].push(g1);""", 'REAL11 thighcap')
rep("""    hips.add(mesh(mergeGeos(legG.map(prep)), bm));""", """    hips.add(mesh(mergeGeos([...legG, ...hipsG].map(prep)), bm)); /*REAL11 hipsg*/
    if (stitchG.length) hips.add(mesh(mergeGeos(stitchG.map(prep)), new THREE.MeshStandardMaterial({ color: col(bs === 'jeans' || bs === 'cargo' ? (bot.color === '#151515' ? '#5a5a5a' : '#c9a050') : shadeHex(bot.color, bot.color < '#444' ? 0.35 : -0.25)), roughness: 0.75 }), false));""", 'REAL11 hipsg')

# B7. sneakers: a real toe box (fuller sides, flatter top, the instep sloping down to a rounded toe), an outsole line
# under the midsole, laces that sit on the new tongue, eyestays and a toe-cap seam
rep("""        const fr = smooth(0.0, 0.2, z);
        y = heels ? y * lerp(0.04, 0.03, fr) + 0.018 : y * lerp(0.085, 0.045, fr) + 0.026;
        x *= 1 - 0.12 * smooth(0.12, 0.2, z);
        p.setXYZ(i, x, y, z);""", """        const fr = smooth(0.0, 0.2, z);
        if (!heels && !boots) { /*REAL11 kicks*/ const px = p.getX(i); x = Math.sign(px) * Math.pow(Math.abs(px), 0.72) * 0.05 * lerp(0.9, 1.04, smooth(-0.05, 0.09, z)) * (1 - 0.22 * smooth(0.13, 0.2, z)); y = Math.pow(Math.max(0, y), 0.62) * kickH(z) + 0.026; }
        else { y = heels ? y * lerp(0.04, 0.03, fr) + 0.018 : y * lerp(0.085, 0.045, fr) + 0.026; x *= 1 - 0.12 * smooth(0.12, 0.2, z); }
        p.setXYZ(i, x, y, z);""", 'REAL11 kicks')
rep("""      const up = new THREE.SphereGeometry(1, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), p = up.attributes.position;""",
"""      const kickH = z => lerp(0.08, 0.036, smooth(-0.01, 0.17, z)) * (1 - 0.06 * smooth(0.16, 0.2, z)); /*REAL11 kickh*/
      const up = new THREE.SphereGeometry(1, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2), p = up.attributes.position;""", 'REAL11 kickh')
rep("""        const l = []; for (let k = 0; k < 4; k++) l.push(new THREE.BoxGeometry(0.03, 0.003, 0.006).translate(0, 0.083 - k * 0.008, 0.045 + k * 0.022).rotateX(0));
        foot.add(mesh(mergeGeos(l.map(prep)), new THREE.MeshStandardMaterial({ color: col(shadeHex(shoe.color, shoe.color === '#f0f0f0' ? -0.08 : 0.6)), roughness: 0.8 }), false));""",
"""        const l = [], lz = k => 0.03 + k * 0.019; /*REAL11 laces*/
        for (let k = 0; k < 5; k++) { const z = lz(k), sl = (kickH(z + 0.004) - kickH(z - 0.004)) / 0.008; l.push(new THREE.BoxGeometry(0.03 - k * 0.001, 0.0028, 0.0055).rotateX(-Math.atan(sl)).translate(0, kickH(z) + 0.0262, z)); }
        if (HN >= 100) for (const sd of [-1, 1]) { const st = []; for (let k = 0; k <= 6; k++) { const z = lz(-0.3 + k * 0.78); st.push([sd * 0.017, kickH(z) + 0.0232, z]); } l.push(welt(st, 0.0016)); }
        foot.add(mesh(mergeGeos(l.map(prep)), new THREE.MeshStandardMaterial({ color: col(shadeHex(shoe.color, shoe.color === '#f0f0f0' ? -0.08 : 0.6)), roughness: 0.8 }), false));
        if (HN >= 100) { const ts = []; for (let k = 0; k <= 10; k++) { const a = -1.25 + k * 0.25, z = 0.152 + 0.03 * Math.cos(a) - 0.03, x = 0.047 * Math.sin(a) * (1 - 0.2 * smooth(0.13, 0.2, z)), py = Math.sqrt(Math.max(0, 1 - (x / 0.05) ** 2 - ((z - 0.072) / 0.128) ** 2)); ts.push([x, Math.pow(py, 0.62) * kickH(z) + 0.0265, z]); }
          foot.add(mesh(prep(welt(ts, 0.0011)), upperMat)); }""", 'REAL11 laces')

rep("""      const ups = heels ? [up] : [up, limb([0, 0.03, -0.012], [0, boots ? 0.2 : 0.112, -0.016], 0.05, boots ? 0.054 : 0.05, false, 1.05, 24)];""",
"""      const ups = heels ? [up] : [up, boots ? limb([0, 0.03, -0.012], [0, 0.2, -0.016], 0.05, 0.054, false, 1.05, 24) : limb([0, 0.03, -0.014], [0, 0.104, -0.018], 0.046, 0.0465, false, 1.12, 24)]; /*REAL11 collar*/""", 'REAL11 collar')
# ---------------------------------------------------------------- C. hair
# C1. locs hang as separate ropes: every loc its own length, thickness and swing, slightly lumpy, with a rounded tip
rep("""    locs: H => {
      H.cap('loc', d => 0.009, { soft: 0.02 }); H.fade(d => cover(d) * 0.5);
      for (const d of roots(44, d => cover(d, { soft: 0.001 }) > 0.5)) {
        const len = 0.2 + 0.05 * hash(d[0] * 51 + d[2] * 9);
        H.hang('loc', strand(hangPath(d, len, 0.016, d[0] * 0.04), v => 0.0078 * (1 - 0.15 * v) * (v < 0.05 ? 0.8 : 1), 6, 30, 1));
      }
    },""", """    locs: H => { H.cap('loc', d => 0.009, { soft: 0.02 }); H.fade(d => cover(d) * 0.5); locFall(H, 48, 0.17, 0.3, 0.0076); }, /*REAL11 locs*/
    long_locs: H => { H.cap('loc', d => 0.009, { soft: 0.02 }); H.fade(d => cover(d) * 0.5); locFall(H, 62, 0.36, 0.52, 0.0072); },
    short_locs: H => {   // starter locs: short ropes standing up and out on top, tapered sides
      H.fade(d => cover(d, { lineup: 0.6, soft: 0.01 }) * 0.75);
      H.cap('coil', d => 0.004 + 0.007 * smooth(0.25, 0.6, d[1]), { lineup: 0.6, soft: 0.01 });
      for (const d of roots(130, d => cover(d, { soft: 0.001 }) > 0.5 && d[1] > 0.3)) {
        const h = hash(d[0] * 71 + d[2] * 37), h2 = hash(d[2] * 53 + d[1] * 11), a = onScalp(d, 0.004), len = 0.036 + 0.03 * h;
        const out = new THREE.Vector3(d[0] * 1.2 + (h2 - 0.5) * 0.3, d[1] * 0.5 + 0.26, d[2] * 1.2 + (h - 0.5) * 0.25).normalize();
        const b = [a[0] + out.x * len * 0.5, a[1] + out.y * len * 0.5 - 0.004, a[2] + out.z * len * 0.5], c = [a[0] + out.x * len + d[0] * 0.016, a[1] + out.y * len * 0.6 - 0.018 - 0.01 * h2, a[2] + out.z * len + d[2] * 0.016];
        H.add('loc', strand([a, b, c], v => (0.0074 + 0.002 * h2) * (1 + 0.07 * Math.sin(v * 23 + h * 9)) * locTip(v, 0.8), 7, 9, 1));
      }
    },
    twists_fade: H => {   // two-strand twists on top, a taper fade on the sides with a line-up
      H.fade(d => cover(d, { lineup: 0.62, soft: 0.01 }) * 0.75);
      H.cap('coil', d => 0.004 + 0.009 * smooth(0.3, 0.55, d[1]), { lineup: 0.62, soft: 0.01 });
      for (const d of roots(110, d => cover(d, { soft: 0.001 }) > 0.5 && d[1] > 0.4)) {
        const h = hash(d[0] * 99 + d[2] * 41), a = onScalp(d, 0.006), len = 0.05 + 0.03 * h;
        const out = new THREE.Vector3(d[0] * 1.2, d[1] * 0.55 + 0.3, d[2] * 1.2).normalize();
        const b = [a[0] + out.x * len * 0.5, a[1] + out.y * len * 0.5 - 0.003, a[2] + out.z * len * 0.5], c = [a[0] + out.x * len + d[0] * 0.013, a[1] + out.y * len * 0.6 - 0.022, a[2] + out.z * len + d[2] * 0.013];
        H.add('braid', strand([a, b, c], v => 0.0066 * (1 - 0.3 * v) * locTip(v, 0.86), 6, 8, 1));
      }
    },
    curly_fade: H => {   // a full curly top over a skin-tight fade
      H.fade(d => cover(d, { lineup: 0.62, soft: 0.01 }) * 0.75);
      H.cap('coil', d => 0.004 + (0.034 + 0.016 * nz(d, 9) + 0.007 * nz(d, 23) + 0.006 * smooth(0, 0.8, d[2])) * smooth(0.18, 0.5, d[1] + 0.22 * smooth(0, 0.7, d[2])), { lineup: 0.62, soft: 0.01 });
    },""", 'REAL11 locs')
rep("""        H.hang('loc', strand(hangPath(d, len, 0.02, d[0] * 0.05), v => (0.009 + 0.004 * h) * (1 + 0.25 * Math.sin(v * 17 + h * 6)), 7, 30, 1));""",
"""        H.hang('loc', strand(hangPath(d, len, 0.02, d[0] * 0.05 + (hash(d[2] * 13) - 0.5) * 0.05), v => (0.009 + 0.004 * h) * (1 + 0.25 * Math.sin(v * 17 + h * 6)) * locTip(v, 0.9), 7, 30, 1)); /*REAL11 freeform*/""", 'REAL11 freeform')
rep("""  const onScalp = (d, o) => { const p = headPoint(d[0], d[1], d[2]); return [p[0] + d[0] * o, p[1] + d[1] * o, p[2] + d[2] * o]; };""",
"""  const onScalp = (d, o) => { const p = headPoint(d[0], d[1], d[2]); return [p[0] + d[0] * o, p[1] + d[1] * o, p[2] + d[2] * o]; };
  /*REAL11 locfall*/ const locTip = (v, a) => v > a ? 0.3 + 0.7 * Math.sqrt(Math.max(0, (1 - v) / (1 - a))) : 1;   // a rounded end instead of a cut
  function locFall(H, n, l0, l1, r0) {   // locs over the covered scalp, each its own length, thickness and swing
    for (const d of roots(n, d => cover(d, { soft: 0.001 }) > 0.5)) {
      const h = hash(d[0] * 51 + d[2] * 9), h2 = hash(d[1] * 33 + d[0] * 7 + 1), len = lerp(l0, l1, h) * (d[2] > 0.35 ? 0.8 : 1);
      const P = hangPath(d, len, 0.013 + 0.007 * h2, d[0] * 0.04 + (h2 - 0.5) * 0.06), y0 = P[6][1];
      for (let k = 7; k < P.length; k++) { const t = clamp((y0 - P[k][1]) / 0.3, 0, 1); P[k][2] -= 0.022 * h2 * t; P[k][0] += (h - 0.5) * 0.035 * t; }
      H.hang('loc', strand(P, v => r0 * (0.82 + 0.36 * h2) * (1 - 0.12 * v) * (1 + 0.07 * Math.sin(v * 29 + h * 17)) * locTip(v, 0.9), 6, 32, 1));
    }
  }""", 'REAL11 locfall')
# C2. the big afro puffs out from the hairline into a round shape (no swept-back front)
rep("""      H.cap('coil', d => { const h = hairline(angA(d)); return (0.055 + 0.045 * smooth(-0.4, 0.95, d[1])) * smooth(h - 0.05, h + 0.45, d[1]) + 0.016 * nz(d, 6) + 0.006 * nz(d, 20); }, { soft: 0.04 });""",
"""      H.cap('coil', d => { const h = hairline(angA(d), { front: 0.46, frontW: 20 }); return (0.058 + 0.04 * smooth(-0.4, 0.95, d[1]) + 0.016 * smooth(0, 0.9, d[2]) * smooth(-0.1, 0.5, d[1])) * (0.45 + 0.55 * smooth(h - 0.04, h + 0.12, d[1])) + 0.016 * nz(d, 6) + 0.006 * nz(d, 20); }, { soft: 0.04, front: 0.46, frontW: 20 }); /*REAL11 afro*/""", 'REAL11 afro')
# C3. bobs: an A-line (longer at the front, chin length) that curls under at the ends instead of a box flap
rep("""      H.hang('strand', sheet(64, 296, u => -0.005 - 0.008 * Math.cos(u * Math.PI * 2), 0.019, 'strand', 0.42, 0.05));""",
"""      H.hang('strand', sheet(66, 294, u => 0.002 + 0.024 * Math.pow(Math.abs(2 * u - 1), 2), 0.017, 'strand', 0.42, -0.14)); /*REAL11 bob*/""", 'REAL11 bob')
rep("""      H.hang('gloss', sheet(52, 308, u => -0.035 - 0.004 * Math.cos(u * Math.PI * 2), 0.016, 'gloss', 0.46, 0.08));""",
"""      H.hang('gloss', sheet(62, 298, u => -0.016 + 0.03 * Math.pow(Math.abs(2 * u - 1), 2), 0.015, 'gloss', 0.46, -0.14)); /*REAL11 lacebob*/""", 'REAL11 lacebob')
# C4. menu entries, under hats, also offered with "her" styles
rep("""{"id":"freeform","name":"Freeform Dreads","group":"black"}""", """{"id":"freeform","name":"Freeform Dreads","group":"black"},{"id":"short_locs","name":"Starter Locs","group":"black"},{"id":"long_locs","name":"Long Locs","group":"black"},{"id":"twists_fade","name":"Twists & Taper","group":"black"},{"id":"curly_fade","name":"Curly Top Fade","group":"black"}""", '"short_locs"')
rep("""  const UNDER_HAT = new Set(['long', 'flow', 'mullet', 'shag', 'bob', 'silk_press', 'locs', 'freeform',""", """  const UNDER_HAT = new Set(['long', 'flow', 'mullet', 'shag', 'bob', 'silk_press', 'locs', 'long_locs', /*REAL11 hat*/ 'freeform',""", 'REAL11 hat')
rep("""'cornrows', 'short_afro'];""", """'cornrows', 'short_afro', 'long_locs', 'short_locs']; /*REAL11 her*/""", 'REAL11 her')

# A9. climbing in: drop any strafe/backpedal leg turn so the seated pose starts clean
rep("""    if (!foot.on || !foot.park) return; foot.on = false; foot.holder.visible = false; showPrompt(null); foot.nearCar = false;""",
"""    if (!foot.on || !foot.park) return; foot.on = false; foot.holder.visible = false; showPrompt(null); foot.nearCar = false;
    try { foot.ao = 0; foot.back = false; if (ME) { ME._ao = 0; ME.legs[0].rotation.y = ME.legs[1].rotation.y = 0; if (ME.hips) ME.hips.rotation.y = 0; } } catch (e) {} /*REAL11 getin*/""", 'REAL11 getin')

# C5. a lower, more natural front hairline for every style (the old one left a tall bare forehead dome)
rep("""const HL = [[0, 0.68], [25, 0.65], [50, 0.55],""", """const HL = [[0, 0.6], [25, 0.58], [50, 0.5], /*REAL11 hl*/""", 'REAL11 hl')

P.write_text(s)
print('ok')
