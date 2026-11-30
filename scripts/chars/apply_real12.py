# Characters v12 (2026-11-30): hands and the rest of the v11 weak spots. Idempotent, run after apply_real11.py.
import pathlib, sys
P = pathlib.Path(__file__).resolve().parents[2] / 'index.html'
s = P.read_text()
def rep(old, new, tag, count=1):
    global s
    if tag in s: return
    n = s.count(old)
    if n != count: sys.exit(f'{tag}: found {n}, want {count}')
    s = s.replace(old, new)
# A. hands: knuckles on the back of the hand and rounded finger joints, so fingers grow out of the hand instead of a mitten edge
rep("""    for (const F of fingers(s, hp)) for (const g of F.segs) out.push(limbP(""",
"""    if (HN >= 100) for (const F of fingers(s, hp)) { /*REAL12 knuckles*/
      const g0 = F.segs[0], d0 = new THREE.Vector3(g0.b[0] - g0.a[0], g0.b[1] - g0.a[1], g0.b[2] - g0.a[2]).normalize();
      // the big knuckle: rides on the back of the hand, a touch above where the finger starts
      out.push(ellipsoid([g0.a[0] + s * F.r * 0.24 - d0.x * 0.004, g0.a[1] + 0.008, g0.a[2]], [F.r * 1.02, F.r * 1.6, F.r * 1.08], 12));
      // the two finger joints: a little fuller than the bones either side
      for (let k = 1; k < F.segs.length; k++) { const g = F.segs[k]; out.push(new THREE.SphereGeometry(g.r0 * 1.06, 10, 7).translate(...g.a)); }
      // a rounded pad at the tip
      const gl = F.segs[F.segs.length - 1]; out.push(new THREE.SphereGeometry(gl.r1 * 1.02, 10, 7).translate(...gl.b));
    }
    for (const F of fingers(s, hp)) for (const g of F.segs) out.push(limbP(""", 'REAL12 knuckles')
P.write_text(s); print('ok')
# B. the big afro rounds over at the hairline (a quarter-circle profile) instead of a visor shelf
rep("""* (0.45 + 0.55 * smooth(h - 0.04, h + 0.12, d[1])) + 0.016 * nz(d, 6) + 0.006 * nz(d, 20); }, { soft: 0.04, front: 0.46, frontW: 20 }); /*REAL11 afro*/""",
"""* 0 + afroBall(d, h) + (0.014 * nz(d, 6) + 0.006 * nz(d, 20)) * smooth(h, h + 0.2, d[1]); }, { soft: 0.04, front: 0.46, frontW: 20 }); /*REAL11 afro*/ /*REAL12 afro*/""", 'REAL12 afro')
# the ball: hair fills out to a sphere a bit above and behind the head's middle, rounding over at the hairline
rep("""    afro: H => {""", """    afro: H => {
      const afroBall = (d, h) => { const p = headPoint(d[0], d[1], d[2]), rs = Math.hypot(p[0], p[1], p[2]), o = [0, 0.032 * rs / 0.1, -0.012 * rs / 0.1], R = 1.62 * rs, b = d[0] * o[0] + d[1] * o[1] + d[2] * o[2], t = b + Math.sqrt(Math.max(0, b * b - (o[0] * o[0] + o[1] * o[1] + o[2] * o[2]) + R * R)); /*REAL12 ball*/
        return Math.max(0.012, t - rs) * Math.sqrt(smooth(h - 0.03, h + 0.36, d[1])); };""", 'REAL12 ball')
P.write_text(s); print('ok2')
# C. the darkest skin tones stay readable in dim or cloudy light: lift the albedo a little toward real deep-skin
# reflectance (rich, not grey) and give a bit more sheen so cheekbones, brow and nose catch light
rep("""    headMat.envMapIntensity = lerp(0.5, 0.95, sheen);""",
"""    headMat.envMapIntensity = lerp(0.5, 0.95, sheen);
    { const deep = smooth(0.3, 0.06, lum); if (deep > 0) { const k = 1 + 0.65 * deep; for (const m of [skinMat, headMat, neckMat]) { m.color.r = Math.min(1, m.color.r * (k + 0.08 * deep)); m.color.g *= k; m.color.b *= k * 0.96; m.envMapIntensity += 0.6 * deep; } for (const m of [skinMat, neckMat]) m.roughness -= 0.08 * deep; } } /*REAL12 deep*/""", 'REAL12 deep')
P.write_text(s); print('ok3')
