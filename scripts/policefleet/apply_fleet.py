#!/usr/bin/env python3
"""Police fleet: any car can be a cop car, departments build their own cars, no-chase law, skip jail time.
Patches the police block of index.html and injects _fleet.js right before `// ==== police (end) ====`.
Usage: python3 scripts/policefleet/apply_fleet.py index.html   (refuses to run twice)"""
import re, sys, os
path = sys.argv[1]
src = open(path, encoding='utf-8').read()
if '// ==== police fleet (begin) ====' in src:
    sys.exit('already applied')
block = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '_fleet.js'), encoding='utf-8').read()

def sub(old, new, count=1):
    global src
    n = src.count(old)
    if n != count:
        sys.exit(f'expected {count} of: {old[:90]!r}, found {n}')
    src = src.replace(old, new)

# --- the shape and the kit read the unit's spec (any model, any department) ---
sub("const id = COP_KINDS[kind].id; if (COP.shape[id]) return COP.shape[id];",
    "const K0 = copK(kind), id = K0.id; if (COP.shape[id]) return COP.shape[id];")
sub("barX: kind === 'tahoe' ? fx1 - 0.75 : fx0 + (fx1 - fx0) * 0.62,",
    "barX: K0.tall ? fx1 - Math.min(0.75, (fx1 - fx0) * 0.4) : fx0 + (fx1 - fx0) * 0.62,")
sub("const K = COP_KINDS[kind], P = copShape(m, kind), inner = m.children[0], U = m.userData; kitMats();",
    "const K = copK(kind), P = copShape(m, kind), inner = m.children[0], U = m.userData; kitMats();")
sub("const liv = livery(U.paint, P, K.liv, num);", "const liv = livery(U.paint, P, K.liv, num, K.dept);")
sub("P.roofY * (kind === 'tahoe' ? 1 : 0.68), 0.5]]", "P.roofY * (K.tall ? 1 : 0.68), 0.5]]")
# livery per department (text, colors, badge); unmarked cars get no livery at all
sub("const LIV = {};\n  function livTex(kind) {\n    if (LIV[kind]) return LIV[kind];",
    "const LIV = {};\n  function livTex(kind, DP) {\n    DP = DP || { top: 'FORT WORTH', word: 'POLICE', ink: '#0b0c10', band: '#1f4fa8', badge: '#c9a23a', k: 'fw' };\n    const LK = kind + ':' + DP.k; if (LIV[LK]) return LIV[LK];")
sub("const slick = kind === 'slick', ink = slick ? 'rgba(70,74,82,0.9)' : '#0b0c10', blue = slick ? 'rgba(60,64,72,0.85)' : '#1f4fa8';",
    "const slick = kind === 'slick', ink = slick ? 'rgba(70,74,82,0.9)' : DP.ink, blue = slick ? 'rgba(60,64,72,0.85)' : DP.band;")
sub("x.fillText('FORT WORTH', 512, 50);", "x.fillText(DP.top, 512, 50, 960);")
sub("x.fillText('POLICE', 512, 196 / 1.18); x.restore();", "x.fillText(DP.word, 512, 196 / 1.18, 960); x.restore();")
sub("x.fillText('FW' , 0, -56);", "x.fillText(DP.k === 'fw' ? 'FW' : DP.k.toUpperCase(), 0, -56);")
sub("const gold = slick ? '#4a4e56' : '#c9a23a', dk = slick ? '#2a2d33' : '#6d5212';",
    "const gold = slick ? '#4a4e56' : DP.badge, dk = slick ? '#2a2d33' : '#6d5212';")
sub("const t = new THREE.CanvasTexture(c); t.anisotropy = 4; LIV[kind] = { t, c, x };\n    return LIV[kind];",
    "const t = new THREE.CanvasTexture(c); t.anisotropy = 4; LIV[LK] = { t, c, x };\n    return LIV[LK];")
sub("function livFor(kind, num) {\n    const L = livTex(kind); if (kind === 'slick') return L.t;",
    "function livFor(kind, num, DP) {\n    const L = livTex(kind, DP); if (kind === 'slick') return L.t;")
sub("x.font = '900 118px \"Barlow Condensed\", Impact, sans-serif'; x.fillText(String(num), 0, 0); x.restore();",
    "x.fillStyle = DP ? DP.ink : '#0b0c10'; x.font = '900 118px \"Barlow Condensed\", Impact, sans-serif'; x.fillText(String(num), 0, 0); x.restore();")
sub("function livery(paint, P, kind, num) {\n    const U = {",
    "function livery(paint, P, kind, num, DP) {\n    if (kind === 'none') return { uInv: { value: new THREE.Matrix4() } };   // unmarked: their own paint\n    const U = {")
sub("uTex: { value: livFor(kind, num) }, uMode: { value: kind === 'slick' ? 1 : 0 }, uBlack: { value: lin('#0b0c0f') },",
    "uTex: { value: livFor(kind, num, DP) }, uMode: { value: kind === 'slick' ? 1 : 0 }, uBlack: { value: lin(DP && kind !== 'slick' ? DP.two : '#0b0c0f') },")
sub("paint.color.copy(lin(kind === 'slick' ? '#0d0e11' : '#f1f2f0'));",
    "paint.color.copy(lin(kind === 'slick' ? '#0d0e11' : DP ? DP.base : '#f1f2f0'));")

sub("const W = Math.min(1.3, P.rw * 2 * 1.02), D = 0.3;", "const W = Math.min(1.3, Math.max(P.rw * 2 * 1.02, P.hw * 1.45)), D = 0.3;")
# the bar sits on the roof right where it is: SUVs/trucks just behind the windshield header, at the roof's own height there
sub("    return (COP.shape[id] = P);\n  }\n\n  // ---------- the kit",
    """    if (K0.tall) { let hy = -1e9, hx = 0; const mid = (xf + xr) / 2 - 0.3; for (let i = 0; i < glassV.length; i += 3) if (Math.abs(glassV[i + 2]) < 0.3 && glassV[i] > mid && glassV[i + 1] > hy) { hy = glassV[i + 1]; hx = glassV[i]; } if (hy > -1e8) P.barX = clamp(hx - 0.38, rear + 0.8, hx - 0.2); }
    { let y = 0; for (let i = 0; i < paintV.length; i += 3) if (Math.abs(paintV[i] - P.barX) < 0.16 && Math.abs(paintV[i + 2]) < 0.35) y = Math.max(y, paintV[i + 1]); P.barY = y > roofY - 0.3 ? y : roofY; }
    return (COP.shape[id] = P);
  }

  // ---------- the kit""")
sub("const bar = new THREE.Group(); bar.position.set(P.barX, P.roofY - 0.005, 0); kit.add(bar);",
    "const bar = new THREE.Group(); bar.position.set(P.barX, P.barY - 0.005, 0); kit.add(bar);")
sub("L.glow.push([-W * 0.45, P.roofY + 0.1, P.barX, 'red'], [W * 0.45, P.roofY + 0.1, P.barX, 'blue']);",
    "L.glow.push([-W * 0.45, P.barY + 0.1, P.barX, 'red'], [W * 0.45, P.barY + 0.1, P.barX, 'blue']);")
# --- a unit: resolve its department car, put the build on it, drive like it ---
sub("""  function copUnit(kind, x, z, yaw, mode, num0, remote) {
    const K = COP_KINDS[kind], g = new THREE.Group();""",
"""  function copUnit(kind, x, z, yaw, mode, num0, remote) {
    num0 = num0 || 100 + Math.floor(copRand() * 800); kind = copFleetKind(kind, num0, x, z);
    const K = copK(kind), g = new THREE.Group();""")
sub("const u = { id: COP.seq++, kind, K, g, model: null,", "const u = { id: COP.seq++, kind, K, top: K.top, acc: K.acc, g, model: null,")
sub("u.slot = lodCar(putCar(g, K.id, K.liv === 'slick' ? '#0d0e11' : '#f1f2f0', m => { m.position.y = 0; u.model = m; try { copKit(m, kind, num); } catch (e) { console.warn('cop kit: ' + e.message); } }));",
    "u.slot = lodCar(putCar(g, K.id, K.paint, m => { m.position.y = 0; u.model = m; try { copKit(m, kind, num); } catch (e) { console.warn('cop kit: ' + e.message); } copDress(m, K, u); }));")
# power: a built unit runs faster and pulls harder than a stock one
sub("let want = clamp(dp * 1.3, 0, 47);", "let want = clamp(dp * 1.3, 0, u.top || 47);")
sub("copRoad(u, dt, COP.phase === 'search' ? 24 : 40, true);", "copRoad(u, dt, COP.phase === 'search' ? 24 : Math.min(46, (u.top || 47) * 0.86), true);")
sub("u.sp += clamp(tgt - u.sp, -14 * dt, 10 * dt);", "u.sp += clamp(tgt - u.sp, -14 * dt, (u.acc || 10) * dt);")
sub("const kind = lv >= 3 && !COP.units.some(u => u.kind === 'hellcat' && u.mode === 'chase') ? 'hellcat'",
    "const kind = lv >= 3 && !COP.units.some(u => u.K && u.K.role === 'int' && u.mode === 'chase') ? 'hellcat'")
sub("const tall = u.kind === 'tahoe', r = hSlab(", "const tall = !!(u.K && u.K.tall), r = hSlab(")

# --- online: the unit's car key rides along (old clients still get a role index) ---
sub("Math.round(u.sp * 10), C_KINDS.indexOf(u.kind), f, u.num || 0];",
    "Math.round(u.sp * 10), Math.max(0, C_KINDS.indexOf(copLegacy(u.kind))), f, u.num || 0];")
sub("if (o) a.push(Math.round(o.x * 10), Math.round(o.z * 10), Math.round(cNorm(o.yaw) * 100), Math.round((o.mv || 0) * 10));\n    return a;",
    "if (o) a.push(Math.round(o.x * 10), Math.round(o.z * 10), Math.round(cNorm(o.yaw) * 100), Math.round((o.mv || 0) * 10)); else a.push(0, 0, 0, 0);\n    a.push(u.kind); return a;")
sub("r = copUnit(C_KINDS[ki], X, Z, y100 / 100, 'remote', num || 100, true);",
    "r = copUnit(pfOk(a[12]) ? a[12] : C_KINDS[ki], X, Z, y100 / 100, 'remote', num || 100, true);")

# --- fix: the remote and local cop loops ran their lamp code five times a frame (brake lights never showed on other players' cops) ---
rem = "trRemote(r, q.sp, r.lights ? 0 : q.sig, dt); trLamps(m, r.sig, r.brk, t, r.ph); "
sub(rem * 5, rem)
loc = "trLamps(m, u.mode === 'park' || u.lights || t - (u.sigT || 0) > 0.5 ? 0 : u.sig, u.mode !== 'park' && t - (u.sigT || 0) < 0.5 && u.brk, t, u.ph); "
sub(loc * 5, loc)

# --- inject the block ---
sub("  // ==== county jail (end) ====\n", "  // ==== county jail (end) ====\n" + block.rstrip('\n') + "\n")
open(path, 'w', encoding='utf-8').write(src)
print('police fleet applied')
