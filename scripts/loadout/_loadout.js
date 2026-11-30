  // ---------- Loadout (2026-11-29, Kimari: "enhance the guns and stuff and make it where you can choose how many guns you have on you").
  // Every gun you own lives somewhere: on your body in a carry spot (hip holster, appendix, cross-draw, small of back,
  // shoulder rig, ankle, purse, back sling, backpack), in the safe at home, or in your car's trunk. Only what's on you
  // can be drawn. What you carry weighs you down, can print through your clothes, gets seen by cops, and every gun
  // they find on you (or in the car you got pulled out of) is its own charge. Guns in the safe stay home when you're booked.
  // Also: switch guns on the fly (the gun strip over DRAW, 1-9 keys, LB on a pad), spare mags (no spare = you thumb
  // rounds in, slow), holding your waistband when you run with a heavy one tucked, recoil camera shake, barrel smoke,
  // mag/rack/zipper/kydex sounds. Online, other players see the guns on your body in the spots you picked.
  const LO_SLOTS = [
    { id: 'hip', name: 'Hip holster', ico: '🔫', where: 'right hip, outside the pants', fit: 'pistol', vis: 0.95, cover: 0.45, draw: 1, kg: 0.15, s: 'Fastest draw. Open carry unless a jacket or hoodie hangs over it.' },
    { id: 'aiwb', name: 'Appendix', ico: '👖', where: 'front of your waistband', fit: 'pistol', vis: 0.14, draw: 1, kg: 0.06, waist: true, s: 'Tucked up front. Lift the shirt and pull.' },
    { id: 'waistL', name: 'Cross-draw', ico: '↙️', where: 'left side of your waistband', fit: 'pistol', vis: 0.2, draw: 1.15, kg: 0.06, waist: true, s: 'Butt forward on your left. Reach across.' },
    { id: 'sob', name: 'Small of back', ico: '🔙', where: 'back of your waistband', fit: 'pistol', vis: 0.24, draw: 1.3, kg: 0.06, waist: true, s: 'Hides well from the front. Slower, reach behind you.' },
    { id: 'shoulder', name: 'Shoulder rig', ico: '🦺', where: 'under your left arm', fit: 'pistol', vis: 0.85, cover: 0.08, draw: 1.2, kg: 0.35, s: 'Old-school straps. Needs a jacket or hoodie over it to hide.' },
    { id: 'ankle', name: 'Ankle holster', ico: '🦶', where: 'inside your left ankle', fit: 'compact', vis: 0.04, draw: 2.3, kg: 0.18, s: 'Compacts only (26, 43X). Nobody sees it. You crouch to pull it.' },
    { id: 'purse', name: 'Purse', ico: '👜', where: 'in your bag', fit: 'compact', vis: 0, draw: 2.4, kg: 0, purse: true, s: 'Compacts only, and you have to be wearing a bag.' },
    { id: 'sling', name: 'Back sling', ico: '🎯', where: 'slung across your back', fit: 'rifle', vis: 1, draw: 1, kg: 0.2, s: 'The AR on your back. Everybody sees it.' },
    { id: 'bag1', name: 'Backpack', ico: '🎒', where: 'zipped in your backpack', fit: 'any', vis: 0, draw: 3.2, kg: 0.45, bag: true, s: 'Hidden. Takes a few seconds to dig it out.' },
    { id: 'bag2', name: 'Backpack (2nd)', ico: '🎒', where: 'zipped in your backpack', fit: 'any', vis: 0, draw: 3.4, kg: 0, bag: true, s: 'Room for one more in the bag.' },
  ];
  const LO_SLOT = Object.fromEntries(LO_SLOTS.map(s => [s.id, s]));
  const LO_KG = { g17: 0.91, g19: 0.85, g45: 0.87, g26: 0.73, g43x: 0.65, g23: 0.87, g20: 1.18, g21: 1.12, arp: 2.9 };
  const LO_MAGKG = { std: 0, m30: 0, x30: 0.35, d50: 0.95, d100: 1.7 };
  const LO_SPAREKG = { std: 0.26, m30: 0.48, x30: 0.45, d50: 1.15, d100: 1.95 };
  const LO_SIZE = { g17: 0.12, g21: 0.14, g20: 0.14, g19: 0.05, g45: 0.06, g23: 0.05, g26: -0.04, g43x: -0.08, arp: 1 };
  const LO_SHORT = { g17: 'G17', g19: 'G19', g45: 'G45', g26: 'G26', g43x: '43X', g23: 'G23', g20: 'G20', g21: 'G21', arp: 'AR' };
  const LO_SPARE_MAX = { std: 4, x30: 3, m30: 4, d50: 2, d100: 1 };
  const LO_GUNCRIME = ['deadly', 'disch', 'agg_assault', 'agg_pso', 'murder', 'robbery'];
  const LO = { vis: new Map(), bag: null, pend: null, shake: 0, heat: 0, smokeT: 0, chk: 0, contactT: -1e9, okT: -1e9, told: {}, wasWant: false, hold: 0, print: 0, refillT: 0, pick: null, strip: '', keys: {}, padLB: false, ankK: 0, contact: null };

  // ---------- where things are ----------
  const loFits = (sl, g) => { const D = GUN_DEF[g.id]; if (!D) return false; if (sl.fit === 'any') return true; if (sl.fit === 'rifle') return !D.pistol; if (!D.pistol) return false; if (sl.fit === 'compact') return g.id === 'g26' || g.id === 'g43x'; return true; };
  // a drum won't go in a waistband, a shoulder rig or an ankle holster
  const loDrumOk = (sl, g) => !(/^d(50|100)$/.test(g.mag) && (sl.waist || sl.id === 'shoulder' || sl.id === 'ankle' || sl.id === 'purse'));
  const loOnMe = g => !!(g && LO_SLOT[g.at]);
  const loSlotOf = g => g ? LO_SLOT[g.at] || null : null;
  const loWearsPurse = () => { const w = (S && S.wear) || {}; return !!(w.bag && w.bag !== 'no_bag'); };
  const loTopStyle = () => { try { const id = ((S && S.wear) || {}).top || 'hoodie_black', c = PEOPLE.GAME.CLOTHES.find(c => c.id === id); return c ? c.style : 'hoodie'; } catch (e) { return 'hoodie'; } };
  const loCovered = () => /hoodie|jacket|track/.test(loTopStyle());
  function loAtHome() { try { return !!(inside && IN.place && ownsGarage(IN.place)); } catch (e) { return false; } }
  function loAtCar() {
    if (!S || !S.car) return false;
    if (!foot.on && driving && !inside) return true;
    return !!(foot.on && foot.park && Math.hypot(foot.x - foot.park.x, foot.z - foot.park.z) < 7);
  }
  // older saves: the gun you had equipped goes on you where its draw style says, the rest wait in the safe at home
  function loMig() {
    const a = A3(); if (!a.lo) { a.lo = 1; a.guns.forEach((g, i) => { if (!g) return; g.at = 'safe'; }); const g = a.guns[a.eq]; if (g) { g.at = GUN_DEF[g.id].pistol ? (g.draw === 'waist' ? 'aiwb' : 'hip') : 'sling'; g.spC = g.sp = 2; } }
    const used = new Set();
    a.guns.forEach(g => {
      if (!g) return; if (!g.at) g.at = 'safe'; if (!(g.spC >= 0)) { g.spC = 0; g.sp = 0; }
      const sl = LO_SLOT[g.at];
      if (sl && (used.has(sl.id) || !loFits(sl, g) || !loDrumOk(sl, g) || (sl.purse && !loWearsPurse()))) { const to = loFreeSlot(g, used); g.at = to || 'safe'; if (!to && !LO.told.bump) { LO.told.bump = 1; toast(`${GUN_DEF[g.id].name} didn't fit where it was. It went back in your safe.`, 'bad'); } }
      if (LO_SLOT[g.at]) used.add(g.at);
    });
    if (a.eq >= 0 && !loOnMe(a.guns[a.eq])) { a.eq = a.guns.findIndex(loOnMe); if (GUN.want) gunHolsterNow(); }
    return a;
  }
  function loFreeSlot(g, used) {
    if (!used) { used = new Set(); for (const x of A3().guns) if (x && x !== g && LO_SLOT[x.at]) used.add(x.at); }
    const order = GUN_DEF[g.id].pistol ? ['hip', 'aiwb', 'waistL', 'sob', 'shoulder', 'ankle', 'purse', 'bag1', 'bag2'] : ['sling', 'bag1', 'bag2'];
    return order.find(id => !used.has(id) && loFits(LO_SLOT[id], g) && loDrumOk(LO_SLOT[id], g) && (!LO_SLOT[id].purse || loWearsPurse())) || null;
  }
  const loCarried = () => { const a = A3(); return a.guns.map((g, i) => [g, i]).filter(([g]) => loOnMe(g)); };

  // ---------- weight, printing ----------
  function loGunKg(g) { let k = LO_KG[g.id] || 0.9; k += LO_MAGKG[g.mag] || 0; if (g.optic) k += 0.05; if (g.light) k += 0.11; if (g.laser) k += 0.04; if (g.comp) k += 0.06; if (g.brake) k += 0.08; if (g.id === 'arp' && g.brace !== false) k += 0.3; k += (g.spC || 0) * (LO_SPAREKG[g.mag] || 0.3); return k; }
  function loKg() { let k = 0, bag = false; for (const [g] of loCarried()) { const sl = loSlotOf(g); k += loGunKg(g) + (sl.kg || 0); if (sl.bag) bag = true; } return k + (bag ? 0.4 : 0); }
  // how much of a gun people can see: 0 hidden, 1 out in the open
  function loGunVis(g) {
    const sl = loSlotOf(g); if (!sl) return 0;
    let v = sl.vis; const cov = loCovered(), top = loTopStyle();
    if (sl.cover != null && cov) v = sl.cover;
    if (sl.waist) { v += LO_SIZE[g.id] || 0; if (g.mag === 'x30') v += 0.45; if (top === 'tank') v += 0.15; if (cov) v -= 0.06; if (g.light) v += 0.08; if (g.optic) v += 0.04; if (foot.on && foot.runB > 0.5) v *= 1.3; }
    if (sl.id === 'hip' && (g.mag === 'x30' || /^d/.test(g.mag))) v = Math.max(v, 0.8);   // a stick or drum hangs out under any jacket
    if (sl.id === 'ankle' && foot.on && foot.runB > 0.5) v += 0.1;
    return clamp(v, 0, 1);
  }
  function loPrint() { let v = 0; for (const [g, i] of loCarried()) { if (i === A3().eq && GUN.d > 0.05) continue; v = Math.max(v, loGunVis(g)); } if (LO.hold > 0.5) v = Math.max(v, 0.5); return v; }
  const loVisWord = v => v < 0.2 ? 'Concealed' : v < 0.45 ? 'Prints a little' : v < 0.75 ? 'Printing' : 'Open carry';
  // what you can do on your feet with all that on you
  function loSpd(runB) { const kg = loKg(), k = clamp(1 - Math.max(0, kg - 2.2) * 0.032, 0.72, 1); return lerp(1 - (1 - k) * 0.4, k, runB || 0); }

  // ---------- poses for each carry spot, in your upper body's space (+z forward, -x your right, y up from the hips) ----------
  const Q_AIWB = qB(V3(0.04, -1, 0.06), V3(1, 0, 0));
  const Q_XDRAW = qB(V3(0.22, -1, 0.08), V3(1, 0.22, -0.1));
  const Q_SOB = qB(V3(1, -0.32, 0.05), V3(0, -1, -0.25));
  const Q_SHLD = qB(V3(0.05, -0.12, -1), V3(0.1, 1, -0.1));
  const Q_BAG = qB(V3(0.2, 1, -0.3), V3(0, 0.3, 1));
  const Q_PURSE = qB(V3(0, -1, 0.1), V3(1, 0, 0));
  const LO_REST = {
    hip: D => D.pistol ? POSE.pistolHip(D) : POSE.arpBack(D),
    aiwb: D => [D.grip, [-0.07, 0.025, 0.083], Q_AIWB],
    waistL: D => [D.grip, [0.085, 0.03, 0.078], Q_XDRAW],
    sob: D => [D.grip, [-0.07, 0.0, -0.1], Q_SOB],
    shoulder: D => [D.grip, [0.155, 0.3, 0.035], Q_SHLD],
    ankle: D => loAnkleDef(D),
    purse: D => [D.grip, [0.2, 0.0, 0.02], Q_PURSE],
    sling: D => POSE.arpBack(D),
    bag1: D => D.pistol ? [D.grip, [0.02, 0.42, -0.2], Q_BAG] : POSE.arpBack(D),
    bag2: D => D.pistol ? [D.grip, [0.02, 0.42, -0.2], Q_BAG] : POSE.arpBack(D),
  };
  // the ankle holster rides your left shin, so its spot in upper-body space moves every frame
  const _la = { m: new THREE.Matrix4(), u: new THREE.Matrix4(), p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3(), o: new THREE.Matrix4() };
  const Q_ANK = qB(V3(0, -1, 0.05), V3(-1, 0, 0));
  function loAnkleDef(D, P) {
    P = P || ME; if (!P || !P.ankles || !P.upper) return [D.grip, [0.12, -0.75, 0.02], Q_ANK];
    P.upper.updateMatrixWorld(true); const A = P.ankles[1];
    _la.o.compose(_la.p.set(-0.055, 0.13, 0.0), Q_ANK, _la.s.set(1, 1, 1));
    _la.m.multiplyMatrices(A.matrixWorld, _la.o); _la.u.copy(P.upper.matrixWorld).invert().multiply(_la.m);
    _la.u.decompose(_la.p, _la.q, _la.s);
    return [D.grip, [_la.p.x, _la.p.y, _la.p.z], _la.q.clone()];
  }
  // the spot the gun passes through on its way out, so it comes round your body instead of through it
  const LO_CLEAR = {
    waistL: [[-0.02, 0.17, 0.2], qB(V3(0.35, -0.55, 0.8), V3(0, 1, 0.4))],
    sob: [[-0.27, 0.1, 0.04], qB(V3(0, -0.45, 1), V3(0, 1, 0.45))],
    shoulder: [[0.03, 0.33, 0.22], qB(V3(0.65, -0.1, 0.75), V3(0, 1, 0.1))],
    ankle: [[-0.12, -0.02, 0.3], qB(V3(0, -0.3, 1), V3(0, 1, 0.3))],
    purse: [[0.08, 0.14, 0.2], qB(V3(0.3, -0.4, 0.85), V3(0, 1, 0.4))],
    bag1: [[-0.17, 0.5, 0.02], qB(V3(0, 0.25, 1), V3(0, 1, -0.25))],
    bag2: [[-0.17, 0.5, 0.02], qB(V3(0, 0.25, 1), V3(0, 1, -0.25))],
  };
  const LO_HIDE = { purse: 1, bag1: 1, bag2: 1, ankle: 1 };   // under the pant leg, in the purse, zipped in the bag
  // a draw from a spot that has no keyed animation: reach for it, pull it, punch out. The time depends on the spot.
  const LO_STY = {};
  function loStyle(g, D, list) {
    const sl = loSlotOf(g); if (!sl) return null;
    if (sl.id === 'hip') { const s = list.find(s => s.id === g.draw); return s && s.carry !== 'waist' ? s : list[0]; }
    if (sl.id === 'aiwb') return list.find(s => s.id === 'waist') || null;
    if (sl.id === 'sling') return null;
    const k = sl.id + ':' + g.id;
    return LO_STY[k] || (LO_STY[k] = { id: 'lo_' + sl.id, name: sl.name, s: sl.s, carry: 'lo_' + sl.id, dur: D.draw * sl.draw });
  }

  // ---------- the guns on your body you're not holding ----------
  const loHolMat = new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.6, metalness: 0.08 });
  const loStrapMat = new THREE.MeshStandardMaterial({ color: 0x2a1d14, roughness: 0.85 });
  const loBagMat = new THREE.MeshStandardMaterial({ color: 0x1b1d22, roughness: 0.9 });
  function loRig(slot, D) {   // straps and a pouch for the rigs that aren't hidden in clothes
    const g = new THREE.Group();
    if (slot === 'shoulder') {   // a leather pouch round the gun and the harness strap across your back
      const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.1, 0.17), loHolMat); pouch.position.set(0.158, 0.315, 0.01); g.add(pouch);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.035, 0.012), loStrapMat); back.position.set(0.0, 0.36, -0.118); back.rotation.z = -0.12; g.add(back);
      const front = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.012, 0.13), loStrapMat); front.position.set(0.16, 0.37, -0.05); g.add(front);
    } else if (slot === 'hip') { const h = makeHolster(D); h.position.y = 0; g.userData.hip = h; g.add(h); }
    return g;
  }
  // ---------- the backpack (v2, 2026-11-29, Kimari: "make the book bags look better") ----------
  // a padded school-style bag: pillowy rounded body with a nylon weave, a front pocket, two-way zippers with pulls,
  // piping round the panels, a grab handle, mesh side pockets with a bottle, and real curved straps over your shoulders.
  const BAG_LOOKS = [
    { name: 'Black / red', body: 0x15171b, trim: 0x2b2e35, accent: 0xc8341e, zip: 0x15161a },
    { name: 'All black', body: 0x101114, trim: 0x1c1d21, accent: 0x3a3c42, zip: 0x0e0f12 },
    { name: 'Olive', body: 0x4a5030, trim: 0x2e321e, accent: 0xd39a2a, zip: 0x23261a },
    { name: 'Navy', body: 0x1b2a4a, trim: 0x111a30, accent: 0xf2f2f2, zip: 0x0e1528 },
    { name: 'Purple', body: 0x4b2a6e, trim: 0x2c1844, accent: 0xffd23f, zip: 0x1e1030 },
    { name: 'Grey', body: 0x6a6d74, trim: 0x3c3e44, accent: 0x2bb673, zip: 0x2a2c31 },
  ];
  let bagTex = null;
  function loBagTex() {
    if (bagTex) return bagTex;
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    x.fillStyle = '#808080'; x.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 4) for (let i = 0; i < 128; i += 4) { const o = ((y >> 2) & 1) * 2; x.fillStyle = '#' + (0x9a + (Math.random() * 20 | 0)).toString(16).repeat(3); x.fillRect(i + o, y, 3, 2); x.fillStyle = '#5c5c5c'; x.fillRect(i + o, y + 2, 3, 1); }
    bagTex = new THREE.CanvasTexture(c); bagTex.wrapS = bagTex.wrapT = THREE.RepeatWrapping; bagTex.repeat.set(9, 9); return bagTex;
  }
  const bagMats = {};
  function loBagMats(L) {
    const k = L.body + ':' + L.accent; if (bagMats[k]) return bagMats[k];
    const t = loBagTex();
    const C = c => new THREE.Color(c).convertSRGBToLinear();
    const m = o => { const x = new THREE.MeshStandardMaterial(o); x.envMapIntensity = 0.35; return x; };
    return bagMats[k] = {
      body: m({ color: C(L.body), roughness: 0.86, metalness: 0, bumpMap: t, bumpScale: 0.0012 }),
      trim: m({ color: C(L.trim), roughness: 0.8, bumpMap: t, bumpScale: 0.0008 }),
      strap: m({ color: C(L.body), roughness: 0.78, bumpMap: t, bumpScale: 0.0008 }),
      web: m({ color: C(0x0c0d10), roughness: 0.9 }),
      zip: m({ color: C(L.zip), roughness: 0.5, metalness: 0.2 }),
      pull: m({ color: C(0x9da2aa), roughness: 0.28, metalness: 0.9 }),
      accent: m({ color: C(L.accent), roughness: 0.6 }),
      mesh: m({ color: C(0x1d1f24), roughness: 0.9, transparent: true, opacity: 0.85 }),
      bottle: m({ color: C(0x3d6f8c), roughness: 0.2, metalness: 0, transparent: true, opacity: 0.8 }),
      cap: m({ color: C(0x1d1f24), roughness: 0.5 }),
    };
  }
  // a rounded-rectangle panel (front view w x h, corner r, top corners rt) puffed out to depth d
  function bagPanel(w, h, r, rt, d, bev) {
    const s = new THREE.Shape(), x0 = -w / 2, x1 = w / 2, y0 = -h / 2, y1 = h / 2;
    s.moveTo(x0 + r, y0); s.lineTo(x1 - r, y0); s.quadraticCurveTo(x1, y0, x1, y0 + r); s.lineTo(x1, y1 - rt); s.quadraticCurveTo(x1, y1, x1 - rt, y1);
    s.lineTo(x0 + rt, y1); s.quadraticCurveTo(x0, y1, x0, y1 - rt); s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0);
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.9, bevelSegments: 4, curveSegments: 10 });
    g.translate(0, 0, -d / 2); return { g, s };
  }
  // the outline of a panel as a curve, so piping and zippers can run round it
  function bagEdge(w, h, r, rt, open) {
    const x0 = -w / 2, x1 = w / 2, y0 = -h / 2, y1 = h / 2, P = [];
    const arc = (cx, cy, rr, a0, a1) => { for (let i = 0; i <= 6; i++) { const a = a0 + (a1 - a0) * i / 6; P.push(new THREE.Vector3(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 0)); } };
    if (open) { P.push(new THREE.Vector3(x1, y0 + h * 0.35, 0)); arc(x1 - rt, y1 - rt, rt, 0, Math.PI / 2); arc(x0 + rt, y1 - rt, rt, Math.PI / 2, Math.PI); P.push(new THREE.Vector3(x0, y0 + h * 0.35, 0)); }
    else { arc(x1 - r, y0 + r, r, -Math.PI / 2, 0); arc(x1 - rt, y1 - rt, rt, 0, Math.PI / 2); arc(x0 + rt, y1 - rt, rt, Math.PI / 2, Math.PI); arc(x0 + r, y0 + r, r, Math.PI, Math.PI * 1.5); P.push(P[0].clone()); }
    return new THREE.CatmullRomCurve3(P, false, 'centripetal');
  }
  // a flat strap (w wide, t thick) swept along points
  function bagStrap(pts, w, t, mat) {
    const sh = new THREE.Shape(); sh.moveTo(-t / 2, -w / 2); sh.lineTo(t / 2, -w / 2); sh.lineTo(t / 2, w / 2); sh.lineTo(-t / 2, w / 2); sh.lineTo(-t / 2, -w / 2);
    const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2])));
    return new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { steps: 24, bevelEnabled: false, extrudePath: c }), mat);
  }
  function loBackpack(look) {
    const L = look || BAG_LOOKS[0], M = loBagMats(L), g = new THREE.Group();
    const BW = 0.31, BH = 0.43, BD = 0.085, cx = 0, cy = 0.28, cz = -0.19;   // body centre in upper-body space (back is -z)
    // main compartment: back panel against you, puffy shell
    const main = bagPanel(BW, BH, 0.05, 0.11, BD, 0.03); const body = new THREE.Mesh(main.g, M.body); body.position.set(cx, cy, cz); g.add(body);
    const back = bagPanel(BW - 0.01, BH - 0.03, 0.05, 0.1, 0.02, 0.012); const bp = new THREE.Mesh(back.g, M.trim); bp.position.set(cx, cy - 0.005, cz + 0.052); g.add(bp);
    // piping where the gusset meets the front, and the two-way main zipper over the top
    const pipe = new THREE.Mesh(new THREE.TubeGeometry(bagEdge(BW + 0.045, BH + 0.045, 0.07, 0.13, false), 80, 0.0045, 6, false), M.trim); pipe.position.set(cx, cy, cz - BD / 2 - 0.024); g.add(pipe);
    const zipC = bagEdge(BW + 0.05, BH + 0.05, 0.07, 0.135, true), zip = new THREE.Mesh(new THREE.TubeGeometry(zipC, 60, 0.006, 6, false), M.zip); zip.position.set(cx, cy, cz - 0.004); g.add(zip);
    // front pocket with its own zipper and piping
    const PW = 0.23, PH = 0.17; const pk = bagPanel(PW, PH, 0.04, 0.05, 0.03, 0.016); const pocket = new THREE.Mesh(pk.g, M.body); pocket.position.set(cx, cy - 0.1, cz - BD / 2 - 0.05); g.add(pocket);
    const pz = new THREE.Mesh(new THREE.TubeGeometry(bagEdge(PW + 0.02, PH + 0.02, 0.045, 0.06, true), 40, 0.004, 6, false), M.zip); pz.position.set(cx, cy - 0.1, cz - BD / 2 - 0.077); g.add(pz);
    const accent = new THREE.Mesh(new THREE.TubeGeometry(bagEdge(PW + 0.03, PH + 0.03, 0.05, 0.065, false), 50, 0.0035, 5, false), M.accent); accent.position.set(cx, cy - 0.1, cz - BD / 2 - 0.058); g.add(accent);
    // a woven patch on the pocket
    const patch = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.022, 0.004), M.accent); patch.position.set(cx, cy - 0.06, cz - BD / 2 - 0.083); g.add(patch);
    // zipper pulls: metal tabs with cord loops
    const pull = (x, y, z, ry) => { const t = new THREE.Group(); const tab = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.024, 0.004), M.pull); tab.position.y = -0.014; t.add(tab); const cord = new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.0025, 5, 10), M.accent); cord.position.y = -0.038; cord.rotation.y = Math.PI / 2; t.add(cord); t.position.set(x, y, z); t.rotation.z = ry; g.add(t); };
    pull(cx + 0.11, cy + 0.21, cz - 0.02, -0.5); pull(cx + 0.135, cy + 0.17, cz - 0.02, -0.7); pull(cx - 0.07, cy - 0.02 + 0.01, cz - BD / 2 - 0.08, 0.1); pull(cx - 0.03, cy - 0.02 + 0.01, cz - BD / 2 - 0.08, -0.1);
    // grab handle on top
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 6, 14, Math.PI), M.web); handle.position.set(cx, cy + BH / 2 + 0.03, cz + 0.035); g.add(handle);
    // mesh side pockets, a water bottle in the left one
    for (const sd of [1, -1]) { const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.038, 0.12, 12, 1, true, 0, Math.PI * 1.15), M.mesh); sp.position.set(cx + sd * (BW / 2 + 0.018), cy - 0.13, cz - 0.01); sp.rotation.y = sd > 0 ? -Math.PI * 0.07 : Math.PI * 1.07; g.add(sp); }
    const bot = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 12), M.bottle); bot.position.set(cx + BW / 2 + 0.02, cy - 0.09, cz - 0.01); g.add(bot);
    const capB = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.03, 10), M.cap); capB.position.set(cx + BW / 2 + 0.02, cy + 0.025, cz - 0.01); g.add(capB);
    // shoulder straps: padded, curved over each shoulder and down to the bag's bottom corners, with webbing + a sternum strap
    for (const sd of [1, -1]) {
      const x = sd * 0.085;
      const pts = [[x, cy + 0.17, cz + 0.06], [x * 1.2, 0.5, -0.1], [x * 1.4, 0.53, -0.02], [x * 1.5, 0.51, 0.06], [x * 1.6, 0.43, 0.115], [x * 1.65, 0.31, 0.11], [x * 1.7, 0.21, 0.07]];
      g.add(bagStrap(pts, 0.055, 0.016, M.strap));
      g.add(bagStrap([[x * 1.7, 0.22, 0.07], [sd * 0.17, 0.15, 0.0], [sd * 0.16, 0.12, -0.1], [sd * 0.13, cy - BH / 2 + 0.03, cz + 0.05]], 0.025, 0.004, M.web));
    }
    const sternum = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.016, 0.006), M.web); sternum.position.set(0, 0.37, 0.125); g.add(sternum);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.022, 0.01), M.cap); buckle.position.set(0, 0.37, 0.13); g.add(buckle);
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
    return g;
  }
  const loKey = g => gunKey(g) + '@' + g.at;
  function loDispose(V) { if (!V) return; if (V.b) disposeGun(V.b); if (V.rig && V.rig.parent) V.rig.parent.remove(V.rig); }
  // P: whose body, list: [{g, slot, eq}], map: their cache, eqHidden: hide the gun in hand's rig too
  function loDressBody(P, list, map, wantBag) {
    const seen = new Set();
    for (const it of list) {
      const k = loKey(it.g) + (it.eq ? '#eq' : ''); seen.add(k); let V = map.get(k);
      if (V && V.P !== P) { loDispose(V); map.delete(k); V = null; }
      if (!V) {
        V = { P, b: null, rig: null, slot: it.g.at };
        const D = GUN_DEF[it.g.id];
        if (!it.eq && !LO_HIDE[it.g.at]) { V.b = buildGun(it.g); V.b.flash.visible = false; if (V.b.beam) V.b.beam.visible = false; P.upper.add(V.b.rig); }
        if (it.g.at === 'shoulder' || (it.g.at === 'hip' && !it.eq)) { V.rig = loRig(it.g.at, D); P.upper.add(V.rig); }
        map.set(k, V);
      }
      const D = GUN_DEF[it.g.id];
      if (V.b) { poseAt(LO_REST[it.g.at](D, P) || LO_REST.hip(D), PA); if (it.g.at === 'ankle') poseAt(loAnkleDef(D, P), PA); V.b.rig.position.copy(PA.p); V.b.rig.quaternion.copy(PA.q); V.b.rig.visible = P.wrap.visible !== false; }
      if (V.rig && V.rig.userData.hip) { poseAt(POSE.pistolHip(D), PA); V.rig.userData.hip.position.copy(PA.p); V.rig.userData.hip.quaternion.copy(PA.q); }
    }
    for (const [k, V] of map) if (k !== 'bag' && !seen.has(k)) { loDispose(V); map.delete(k); }
    let bg = map.get('bag');
    const bi = wantBag ? Math.max(0, Math.min(BAG_LOOKS.length - 1, (wantBag | 0) - 1)) : -1;
    if (bg && (!wantBag || bg.P !== P || bg.i !== bi)) { if (bg.rig.parent) bg.rig.parent.remove(bg.rig); map.delete('bag'); bg = null; }
    if (wantBag && !bg) { bg = { rig: loBackpack(BAG_LOOKS[bi]), P, i: bi }; P.upper.add(bg.rig); map.set('bag', bg); }
  }
  function loDressMe() {
    if (!ME || !ME.upper) return;
    const a = A3(), list = [];
    let bag = false;
    for (const [g, i] of loCarried()) { if (LO_SLOT[g.at].bag) bag = true; list.push({ g, eq: i === a.eq }); }
    loDressBody(ME, list, LO.vis, bag ? 1 + (a.bagC | 0) : 0);
  }

  // ---------- switching guns ----------
  const loCanDraw = () => foot.on && !inside && !creating && PV.down <= 0 && !(typeof jBusyG === 'function' && jBusyG());
  function jBusyG() { const J = window.__jail; return !!(J && J.jBusy && J.jBusy()); }
  function loSwitch(i) {
    const a = A3(), g = a.guns[i]; if (!loOnMe(g) || !loCanDraw() || GUN.reload || hangRide()) return;
    if (i === a.eq) { gunToggle(); return; }
    if (GUN.want || GUN.d > 0.001) { GUN.want = false; LO.pend = i; SND.rustle(); }
    else { a.eq = i; syncGunModel(); GUN.want = true; loHolsterSound(g, true); }
    save(); gunHud(); loHud();
  }
  function loCycle(dir) { const c = loCarried(); if (!c.length) return; const a = A3(), at = c.findIndex(([, i]) => i === a.eq); loSwitch(c[((at < 0 ? -1 : at) + (dir || 1) + c.length) % c.length][1]); }

  // ---------- sounds ----------
  const SND2 = {
    magOut() { if (!gac()) return; const v = voice(null, 0.9), t = GA.c.currentTime; tn(v, t, 0.02, 'square', 1400, 900, 0.07); nz(v, t, 0.05, 'bandpass', 2600, 1600, 0.25);
      const f = voice(null, 0.6), t2 = t + 0.32; nz(f, t2, 0.08, 'lowpass', 900, 200, 0.5); tn(f, t2, 0.05, 'triangle', 420, 300, 0.08); nz(f, t2 + 0.09, 0.05, 'bandpass', 1800, 900, 0.12); },
    magIn() { if (!gac()) return; const v = voice(null, 0.9), t = GA.c.currentTime; nz(v, t, 0.04, 'bandpass', 2200, 1500, 0.3); tn(v, t + 0.04, 0.015, 'square', 1700, 1100, 0.1); tn(v, t + 0.05, 0.012, 'square', 2400, 1700, 0.08); },
    rack() { if (!gac()) return; const v = voice(null, 1), t = GA.c.currentTime; nz(v, t, 0.09, 'highpass', 2000, 4200, 0.28); tn(v, t + 0.08, 0.02, 'square', 1300, 800, 0.12); nz(v, t + 0.16, 0.06, 'highpass', 4200, 2000, 0.3); tn(v, t + 0.2, 0.025, 'square', 1800, 900, 0.16); },
    zip() { if (!gac()) return; const v = voice(null, 0.8), t = GA.c.currentTime; for (let i = 0; i < 9; i++) nz(v, t + i * 0.035, 0.03, 'bandpass', 4200 + i * 120, 3600, 0.12); },
    kydex() { if (!gac()) return; const v = voice(null, 0.8), t = GA.c.currentTime; tn(v, t, 0.012, 'square', 2600, 1800, 0.12); nz(v, t, 0.03, 'highpass', 3500, 2500, 0.25); },
    cloth() { if (!gac()) return; const v = voice(null, 0.7), t = GA.c.currentTime; nz(v, t, 0.22, 'bandpass', 1100, 600, 0.22); },
    velcro() { if (!gac()) return; const v = voice(null, 0.8), t = GA.c.currentTime; nz(v, t, 0.18, 'bandpass', 3000, 1800, 0.3); nz(v, t + 0.05, 0.12, 'highpass', 2500, 2000, 0.15); },
  };
  function loHolsterSound(g, out) { const sl = loSlotOf(g); if (!sl) return; if (sl.bag) SND2.zip(); else if (sl.id === 'hip') SND2.kydex(); else if (sl.id === 'ankle' || sl.id === 'shoulder') SND2.velcro(); else SND2.cloth(); }

  // ---------- hooks into the gun ----------
  const _loFire = gunFire;
  gunFire = function () {
    const g = eqGun(), n0 = g ? g.inMag + (g.ch ? 1 : 0) : 0; _loFire();
    if (!g || g.inMag + (g.ch ? 1 : 0) >= n0 || !GUN.b) return;
    const D = GUN.b.D; LO.shake = Math.min(1.4, LO.shake + D.kick * (D.pistol ? 2.2 : 1.6)); LO.heat = Math.min(40, LO.heat + 1);
    if (LO.heat < 6 || LO.heat % 2 < 1) { GUN.b.rig.updateMatrixWorld(true); const m = GUN.b.rig.localToWorld(_v().copy(GUN.b.muz)); puff(m, 0xcfcac2, D.pistol ? 0.35 : 0.5, 0.9, 0.35); }
  };
  const _loReload = gunReload;
  gunReload = function () {
    const was = GUN.reload; _loReload();
    if (was || !GUN.reload) return; const g = eqGun(); if (!g) return;
    if (!(g.sp > 0)) { GUN.reload.dur *= 3.2; GUN.reload.hand = 1; if (!LO.told.hand || performance.now() - LO.told.hand > 30000) { LO.told.hand = performance.now(); toast('No spare mags on you. Thumbing rounds into the mag...', 'bad'); } }
    else SND2.magOut();
  };
  const _loFinish = finishReload;
  finishReload = function () { const g = eqGun(), R = GUN.reload, locked = GUN.locked; _loFinish(); if (g && R && !R.hand && g.sp > 0) g.sp--; SND2.magIn(); if (locked) setTimeout(() => SND2.rack(), 120); loHud(); };
  gEl('g-reload').onclick = () => gunReload();
  const _loToggle = gunToggle;
  gunToggle = function () { const a = A3(); if (!hangRide() && foot.on && !eqGun() && loCarried().length) { a.eq = loCarried()[0][1]; syncGunModel(); } _loToggle(); };
  gEl('g-draw').onclick = () => gunToggle();

  // ---------- each frame ----------
  const _loStepGuns = stepGuns;
  stepGuns = function (dt) {
    loPre(dt);
    _loStepGuns(dt);
    loPost(dt);
  };
  function loPre(dt) {
    if (!S) return; loMig();
    // ankle draw: crouch down for it and come back up
    const g = eqGun(), sl = loSlotOf(g);
    const want = !!(sl && sl.id === 'ankle' && GUN.d < 0.85 && (GUN.want || GUN.d > 0.001));
    LO.ankK += ((want ? Math.sin(Math.PI * clamp(GUN.d / 0.85, 0.08, 1)) : 0) - LO.ankK) * Math.min(1, dt * 12);
    if (LO.ankK > 0.01 && ME && typeof mvPose === 'function') { mvPose(ME, LO.ankK, 0, -1, 0, false); ME.upper.rotation.x += 0.3 * LO.ankK; }
  }
  function loPost(dt) {
    if (!S || !ME) return;
    const a = A3(), g = eqGun(), sl = loSlotOf(g);
    // the gun you're holding: kydex shows only on the hip, hidden spots keep it out of sight till your hand brings it out
    if (GUN.holster) GUN.holster.visible = !!(sl && sl.id === 'hip');
    if (GUN.b) GUN.b.rig.visible = !(sl && LO_HIDE[sl.id] && GUN.d < 0.3 && !GUN.reload);
    if (GUN.want !== LO.wasWant) { if (g) loHolsterSound(g, GUN.want); LO.wasWant = GUN.want; }
    // switching: wait for the old one to be put away, then pull the new one
    if (LO.pend != null && GUN.d <= 0.001 && !GUN.reload) { const i = LO.pend; LO.pend = null; if (loOnMe(a.guns[i])) { a.eq = i; syncGunModel(); GUN.want = true; loHolsterSound(a.guns[i], true); gunHud(); } }
    loDrawPath(g, sl);
    loDressMe();
    // running with a heavy one tucked in your waistband: your hand holds it up
    let holdW = 0, holdG = null;
    if (GUN.d < 0.02 && !EMO.id && HANG.k <= 0) for (const [cg] of loCarried()) { const s = LO_SLOT[cg.at]; if (s.waist && (loGunKg(cg) - (cg.spC || 0) * (LO_SPAREKG[cg.mag] || 0) >= 0.84 || cg.mag === 'x30')) { holdG = cg; break; } }
    LO.hold += (((holdG && foot.runB > 0.55) ? 1 : 0) - LO.hold) * Math.min(1, dt * 8);
    if (LO.hold > 0.02 && holdG) {
      ME.upper.updateMatrix(); const left = holdG.at === 'waistL', back = holdG.at === 'sob';
      const T = _v().set(left ? 0.05 : -0.07, 0.07, back ? -0.13 : 0.12);
      armIK(ME, left ? 1 : 0, T, back ? (left ? POLE.pL : POLE.pR) : (left ? POLE.pL : POLE.pR), LO.hold * 0.95);
    }
    // recoil you feel: the camera kicks and shakes with every shot, then settles
    if (LO.shake > 0.002) {
      if (GUN.camK > 0.1) { const s = LO.shake * GUN.camK; camera.rotateX(s * 0.012 * (0.6 + Math.random() * 0.4)); camera.rotateY(s * 0.008 * (Math.random() - 0.5)); camera.rotateZ(s * 0.01 * (Math.random() - 0.5)); }
      LO.shake *= Math.exp(-dt * 13);
    }
    // a hot barrel smokes after you dump a mag
    LO.heat = Math.max(0, LO.heat - dt * (GUN.held ? 0.3 : 1.6));
    if (LO.heat > 7 && GUN.b && GUN.d > 0.5) { LO.smokeT -= dt; if (LO.smokeT <= 0) { LO.smokeT = 0.16; GUN.b.rig.updateMatrixWorld(true); const m = GUN.b.rig.localToWorld(_v().copy(GUN.b.muz)); puff(m, 0xb9b6b0, 0.18 + LO.heat * 0.008, 1.4, 0.6); } }
    loKeys(); loHud(); loRefill(dt); loCops(dt);
  }
  const _pc = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
  function loDrawPath(g, sl) {
    const b = GUN.b; if (!g || !b || !sl || !LO_CLEAR[sl.id] || GUN.reload || !ME) return;
    const D = b.D, sty = drawStyle(g, D); if (!sty || !sty.carry || !sty.carry.startsWith('lo_')) return;
    const d = GUN.d, reach = D.pistol ? 0.3 : 0.25; if (d <= reach || d >= 1) return;
    const t = (d - reach) / (1 - reach), C = LO_CLEAR[sl.id];
    _pc.q.copy(C[1]); _pc.p.set(D.grip[0], D.grip[1], D.grip[2]).multiplyScalar(0.1).applyQuaternion(C[1]).negate().add(_t.set(C[0][0], C[0][1], C[0][2]));
    if (t < 0.5) { poseAt(restDefOf(D, sty), PA); const u = smooth01(t / 0.5); b.rig.position.lerpVectors(PA.p, _pc.p, u); b.rig.quaternion.copy(PA.q).slerp(_pc.q, u); }
    else { poseAt(aimDefOf(D, sty), PB); const u = smooth01((t - 0.5) / 0.5); b.rig.position.lerpVectors(_pc.p, PB.p, u); b.rig.quaternion.copy(_pc.q).slerp(PB.q, u); }
    b.rig.updateMatrix();
    _T.set(D.grip[0], D.grip[1], D.grip[2]).applyMatrix4(b.rig.matrix); armIK(ME, 0, _T, D.pistol ? POLE.pR : POLE.aR, 1);
    if (d > 0.6) { _T2.set(D.sup[0], D.sup[1], D.sup[2]).applyMatrix4(b.rig.matrix); armIK(ME, 1, _T2, D.pistol ? POLE.pL : POLE.aL, smooth01((d - 0.6) / 0.4)); }
  }
  function loKeys() {
    if (menuFn || PH.open) return;
    for (let n = 1; n <= 9; n++) { const k = !!keys['Digit' + n]; if (k && !LO.keys[n]) { const c = loCarried(); if (c[n - 1]) loSwitch(c[n - 1][1]); } LO.keys[n] = k; }
    let lb = false; const pads = navigator.getGamepads ? navigator.getGamepads() : []; for (const p of pads) if (p && p.buttons[4] && p.buttons[4].pressed) lb = true;
    if (lb && !LO.padLB) loCycle(1); LO.padLB = lb;
  }
  // the safe at home and the trunk keep your spare mags loaded
  function loRefill(dt) {
    LO.refillT -= dt; if (LO.refillT > 0) return; LO.refillT = 2;
    if (!(loAtHome() || loAtCar())) return; let did = false;
    for (const [g] of loCarried()) if ((g.sp || 0) < (g.spC || 0)) { g.sp = g.spC; did = true; }
    if (did) { save(); loHud(); }
  }

  // ---------- the gun strip over DRAW ----------
  const loCSS = document.createElement('style');
  loCSS.textContent = `
#lo-strip { display: none; gap: 6px; justify-content: flex-end; flex-wrap: wrap; max-width: 260px; }
body.g-has.walking:not(.indoors):not(.phoning):not(.creating) #lo-strip.on { display: flex; }
#lo-strip button { min-width: 46px; height: 34px; padding: 0 8px; border-radius: 10px; font: 800 12px var(--body) !important; letter-spacing: 0.03em; position: relative; }
#lo-strip button.cur { background: rgba(255,153,0,0.85) !important; color: #111 !important; border-color: #ffb84d !important; }
#lo-strip button small { position: absolute; right: 3px; top: -7px; font: 700 9px var(--body); background: #000a; color: #fff; padding: 0 3px; border-radius: 4px; }
#lo-eye { display: none; font: 800 11px var(--body); letter-spacing: 0.06em; color: #fff; background: rgba(200,40,30,0.75); padding: 3px 8px; border-radius: 8px; pointer-events: none; }
#lo-eye.warn { background: rgba(190,120,20,0.8); }
body.g-has.walking:not(.indoors):not(.phoning):not(.creating):not(.g-armed) #lo-eye.on { display: block; }
.lo-bar { display: flex; gap: 6px; flex-wrap: wrap; }
.lo-chip { background: #17181d; border: 1px solid var(--line); border-radius: 999px; padding: 4px 10px; font: 700 12px var(--body); color: var(--fg); }
.lo-chip.bad { border-color: #c8341e; color: #ff8a70; } .lo-chip.ok { border-color: #2bb673; color: #7ee0ae; }
`;
  document.head.appendChild(loCSS);
  { const st = document.createElement('div'); st.id = 'lo-strip'; const eye = document.createElement('div'); eye.id = 'lo-eye'; const pad = gEl('g-pad'), row = gEl('g-row'); pad.insertBefore(eye, pad.firstChild); pad.insertBefore(st, row); }
  function loHud() {
    const el = gEl('lo-strip'); if (!el || !S) return; const a = A3(), c = loCarried();
    const key = c.map(([g, i]) => i + ':' + g.id + ':' + g.at + ':' + (i === a.eq ? 1 : 0) + ':' + (g.sp || 0)).join(',') + '|' + (LO.pend != null ? LO.pend : '');
    if (key !== LO.strip) {
      LO.strip = key; el.classList.toggle('on', c.length >= 2);
      el.innerHTML = c.map(([g, i], n) => `<button data-lo="${i}" class="${i === a.eq ? 'cur' : ''}" aria-label="${esc(GUN_DEF[g.id].name)}">${LO_SLOT[g.at].ico} ${LO_SHORT[g.id] || g.id}${g.spC ? `<small>${g.sp || 0}</small>` : ''}</button>`).join('');
      el.querySelectorAll('[data-lo]').forEach(b => { b.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); loSwitch(+b.dataset.lo); }; });
    }
    LO.chk2 = (LO.chk2 || 0) + 1; if (LO.chk2 % 15) return;
    const eye = gEl('lo-eye'), v = loPrint(); LO.print = v;
    const on = v >= 0.45, txt = v >= 0.75 ? '👁 OPEN CARRY' : '👁 PRINTING';
    if (eye.classList.contains('on') !== on) eye.classList.toggle('on', on); if (eye.textContent !== txt) eye.textContent = txt; eye.classList.toggle('warn', v < 0.75);
  }

  // ---------- police: what they see, what they find ----------
  function loFelon() { const j = S.jail; if (!j || !j.rec) return false; const C = window.__jail && window.__jail.CHG; return j.rec.some(r => (r.ch || []).some(k => { const c = C && C[k] ? C[k][0] : 'B'; return /^(SJ|F3|F2|F1|CF)$/.test(c); })); }
  function loProhibited() { const j = S.jail || {}; return loFelon() || !!j.warrant || (S.heat || 0) >= 2 || loCarried().some(([g]) => g.sw && loGunVis(g) >= 0.5); }
  // a cop who can see you notices a gun printing or out in the open
  function loCops(dt) {
    LO.chk -= dt; if (LO.chk > 0) return; LO.chk = 0.5;
    const C = window.__cops; if (!C || !C.COP || !foot.on || inside || GUN.d > 0.05 || jBusyG() || menuFn || LO.contact) return;
    if (C.COP.phase !== 'none' && C.COP.phase !== 'cool') return;
    const now = performance.now() / 1000; if (now - LO.okT < 240 || now - LO.contactT < 45) return;
    const v = loPrint(); if (v < 0.35) return;
    const eye = C.copEyes(v >= 0.75 ? 34 : 22); if (!eye) return;
    if (Math.random() > v * 0.22) return;
    loContact(v);
  }
  function loContact(v) {
    LO.contactT = performance.now() / 1000; LO.contact = { v, t: 0 };
    const what = v >= 0.75 ? 'the gun on you' : 'what you got printing under your shirt';
    toast(`👮 "Hey! Let me talk to you real quick. You carrying?" The officer saw ${what}.`, 'bad');
    try { window.__cops && SND.click(700, 0.01); } catch (e) {}
    openMenu(() => ({ title: 'FWPD · stopped on foot', sub: `The officer saw ${what}. Texas is permitless carry, but they'll run your name.`, rows: [
      { t: 'Cooperate', s: 'Hands visible. "Yes sir, I\'m carrying." He runs your name.', btn: 'Comply', act: () => loContactEnd('comply') },
      { t: 'Keep walking', s: 'You don\'t have to talk. If they got a reason to hold you, it gets worse.', btn: 'Walk', act: () => loContactEnd('walk') },
      { t: 'Run', s: 'Take off. That\'s a chase on foot.', btn: 'Run', act: () => loContactEnd('run') },
    ] }));
  }
  function loArrest(why) {
    const J = window.__jail, C = window.__cops; if (!J) return;
    try { if (C && C.COP) { C.COP.stop = null; } } catch (e) {}
    J.jCharge('unl_carry'); toast(why, 'bad'); J.jlArrest('busted');
  }
  function loContactEnd(how) {
    closeMenu(); const C = window.__cops, c = LO.contact; LO.contact = null; if (!c) return;
    const bad = loProhibited(), j = S.jail || {};
    if (how === 'run') { copHeatG(1); C.copChase('Armed suspect ran from officers.'); return; }
    if (how === 'walk') {
      if (j.warrant || (S.heat || 0) >= 2) { copHeatG(1); C.copChase('Armed suspect walked off from officers. He has a warrant.'); return; }
      LO.okT = performance.now() / 1000 - 120; toast('👮 "Alright, have a good one." He lets you walk.', ''); return;
    }
    if (bad) { const why = j.warrant ? 'warrant came back' : loFelon() ? 'you\'re a convicted felon. You can\'t have a gun' : (S.heat || 0) >= 2 ? 'you fit the description from earlier' : 'that\'s a switch on it'; loArrest(`👮 "Turn around, put your hands behind your back." The ${why}.`); return; }
    LO.okT = performance.now() / 1000; toast('👮 "You\'re good. Name came back clean. Keep it holstered out here."', 'good');
  }
  const copHeatG = n => { S.heat = Math.min(5, (S.heat || 0) + n); try { refreshStats(); } catch (e) {} };
  // traffic stop: "any weapons in the vehicle?"
  function loStopMenu(st) {
    if (st.loDone) return null;
    const inCar = A3().guns.filter(g => g && (loOnMe(g) || g.at === 'trunk')); if (!inCar.length) { st.loDone = true; return null; }
    const n = inCar.length;
    return { title: 'FWPD traffic stop', sub: 'Officer at your window: "Any weapons in the vehicle?"', rows: [
      { t: n > 1 ? `"Yes sir, I got ${n} in here."` : '"Yes sir, I got one in here."', s: 'Hands on the wheel. He runs your name.', btn: 'Tell him', act: () => loStopEnd(st, true, inCar) },
      { t: '"No sir."', s: 'Hope he doesn\'t look.', btn: 'Say no', act: () => loStopEnd(st, false, inCar) },
    ] };
  }
  function loStopEnd(st, told, list) {
    const back = menuFn; st.loDone = true; closeMenu();
    const heat = S.heat || 0, plain = list.some(g => g.at === 'sling' || (loOnMe(g) && loGunVis(g) >= 0.75) || g.sw && loOnMe(g));
    const search = told ? heat >= 2 : (plain || heat >= 3 || (heat >= 2 && Math.random() < 0.5) || Math.random() < 0.08);
    const bad = loFelon() || !!(S.jail && S.jail.warrant) || list.some(g => g.sw);
    if ((told || search) && bad) { loArrest(told ? '👮 "Step out of the car for me." He ran your name.' : `👮 "Step out of the car." He found ${list.length > 1 ? list.length + ' guns' : 'the gun'}.`); return; }
    if (!told && search) { copHeatG(1); toast(`👮 He saw ${plain ? 'it right there' : 'it when he looked'}. "You lied to me." Your name came back clean, so he lets it go. Heat +1.`, 'bad'); }
    else if (told) toast('👮 "Appreciate you telling me. Keep your hands where I can see them."', 'good');
    if (back) openMenu(back);
  }
  // booking: only what's on you (and the trunk, when they took you out of the car) gets searched. One charge per gun.
  function loBook(ch, st) {
    const a = loMig(), J = window.__jail; const inCar = !!(st && st.inCar);
    const found = a.guns.filter(g => g && (loOnMe(g) || (inCar && g.at === 'trunk'))), stash = a.guns.filter(g => g && !found.includes(g));
    a.guns.length = 0; a.guns.push(...found);
    const ev = new Set(), felon = loFelon(), gunCrime = LO_GUNCRIME.some(k => ch.includes(k));
    const drop = k => { const i = ch.indexOf(k); if (i >= 0) ch.splice(i, 1); };
    const ucw = ch.includes('unl_carry'), sw = ch.includes('switch');
    if (ucw && found.some(g => GUN_DEF[g.id].pistol)) drop('unl_carry');
    if (sw && found.some(g => g.sw)) drop('switch');
    for (const g of found) {
      const D = GUN_DEF[g.id];
      if (felon) { ch.push('lo_felon_' + g.id); ev.add(g); }
      if (g.sw) { ch.push('lo_sw_' + g.id); ev.add(g); }
      if (ucw && D.pistol) ch.push('lo_ucw_' + g.id);
      if (gunCrime) ev.add(g);
    }
    if (found.length) setTimeout(() => toast(`They found ${found.length} gun${found.length > 1 ? 's' : ''} on you${inCar && found.some(g => g.at === 'trunk') ? ' and in the trunk' : ''}.${ev.size ? ` ${ev.size} kept as evidence.` : ''}${stash.length ? ` The ${stash.length} in your safe stay home.` : ''}`, 'bad'), 400);
    return { stash, ev };
  }
  function loFound(g, inCar) { return loOnMe(g) || (inCar && g && g.at === 'trunk'); }
  { const C = window.__jail && window.__jail.CHG; if (C) for (const id of GUN_ORDER) { const n = GUN_DEF[id].name; C['lo_ucw_' + id] = ['A', `Unlawful carrying of a weapon (${n})`]; C['lo_felon_' + id] = ['F3', `Unlawful possession of a firearm by a felon (${n})`]; C['lo_sw_' + id] = ['F3', `Possession of a machine gun (${n} with a switch)`]; } }

  // ---------- the Loadout tab in Amazin' ----------
  function loMove(g, to) {
    const a = A3(), was = g.at, i = a.guns.indexOf(g);
    if (LO_SLOT[to]) { const other = a.guns.find(x => x && x !== g && x.at === to); if (other) other.at = LO_SLOT[was] && loFits(LO_SLOT[was], other) && loDrumOk(LO_SLOT[was], other) ? was : loAtHome() ? 'safe' : loAtCar() ? 'trunk' : (loFreeSlot(other) || was); }
    if (i === a.eq && GUN.want) gunHolsterNow();
    g.at = to;
    if (LO_SLOT[to] && !(g.spC >= 0)) g.spC = 0;
    if (!LO_SLOT[to] && i === a.eq) a.eq = a.guns.findIndex(loOnMe);
    if (LO_SLOT[to] && a.eq < 0) a.eq = i;
    syncGunModel(); save(); gunHud(); loHud();
  }
  const loPlace = at => at === 'safe' ? 'In the safe at home' : at === 'trunk' ? 'In your trunk' : LO_SLOT[at] ? `${LO_SLOT[at].name} · ${LO_SLOT[at].where}` : 'Somewhere';
  function loCanTake(g) { return loOnMe(g) || (g.at === 'safe' && loAtHome()) || (g.at === 'trunk' && loAtCar()); }
  function loRows(item, a) {
    loMig(); const rows = [], home = loAtHome(), carOk = loAtCar(), kg = loKg(), v = loPrint(), c = loCarried();
    const chips = [`${c.length} on you`, `${kg.toFixed(1)} kg`, loVisWord(v), home ? 'At home: safe open' : carOk ? 'At your car: trunk open' : 'Safe + trunk closed'];
    let note = `${chips.join(' · ')}. ${home || carOk ? '' : 'Go home or to your car to grab guns from the safe or trunk. '}${kg > 4 ? 'All that weight slows you down when you run. ' : ''}`;
    if (LO.pick) {
      const sl = LO_SLOT[LO.pick]; note = `${sl.name}: ${sl.s}`;
      const cur = a.guns.find(g => g && g.at === sl.id);
      if (cur) rows.push(item(gunThumb(cur.id), `Take the ${GUN_DEF[cur.id].name} off`, home ? 'Put it in the safe' : carOk ? 'Put it in the trunk' : 'You need your safe or trunk to set it down', home ? 'Safe' : carOk ? 'Trunk' : '—', () => { loMove(cur, home ? 'safe' : 'trunk'); LO.pick = null; azRender(); }, !(home || carOk)));
      for (const g of a.guns) {
        if (!g || g.at === sl.id) continue; const D = GUN_DEF[g.id], fit = loFits(sl, g), drum = loDrumOk(sl, g), purse = !sl.purse || loWearsPurse(), take = loCanTake(g);
        const why = !fit ? (sl.fit === 'compact' ? 'Only a Glock 26 or 43X fits here' : sl.fit === 'rifle' ? 'Only the AR goes on the sling' : 'Won\'t fit here') : !drum ? 'A drum won\'t fit in there. Swap to a stick or stock mag.' : !purse ? 'Wear a bag first (Mall or Closet).' : !take ? `${loPlace(g.at)}. Go get it.` : loPlace(g.at);
        rows.push(item(gunThumb(g.id), D.name, why, 'Put here', () => { loMove(g, sl.id); LO.pick = null; azRender(); toast(`${D.name} · ${sl.name}.`, 'good'); }, !(fit && drum && purse && take)));
      }
      if (rows.length === 0) note += ' You don\'t own a gun that goes here yet.';
      return { rows, note };
    }
    rows.push({ sec: 'On you' });
    for (const sl of LO_SLOTS) {
      if (sl.id === 'bag2' && !a.guns.some(g => g && g.at === 'bag1')) continue;
      if (sl.purse && !loWearsPurse() && !a.guns.some(g => g && g.at === 'purse')) continue;
      const g = a.guns.find(x => x && x.at === sl.id), i = a.guns.indexOf(g);
      const sub = g ? `${sl.ico} ${GUN_DEF[g.id].name}${i === a.eq ? ' · in hand next' : ''} · ${loVisWord(loGunVis(g))} · ${loGunKg(g).toFixed(1)} kg` : `${sl.ico} Empty · ${sl.where}`;
      rows.push(item(g ? gunThumb(g.id) : '', sl.name, sub, g ? 'Change' : 'Add', () => { LO.pick = sl.id; azRender(); }, false, !!g));
    }
    if (a.guns.some(g => g && LO_SLOT[g.at] && LO_SLOT[g.at].bag)) { const bc = a.bagC | 0, nx = (bc + 1) % BAG_LOOKS.length; rows.push(item('', `Backpack: ${BAG_LOOKS[bc].name}`, 'Padded bag with a front pocket, zippers, side pockets and chest strap. Tap to change the color.', BAG_LOOKS[nx].name, () => { a.bagC = nx; save(); azRender(); })); }
    if (c.length) {
      rows.push({ sec: 'Spare mags' });
      for (const [g, i] of c) {
        const max = LO_SPARE_MAX[g.mag] || 3, D = GUN_DEF[g.id], cap = capOf(g);
        rows.push(item('', `${D.name}: ${g.spC || 0} spare ${g.spC === 1 ? 'mag' : 'mags'}`, `${g.sp || 0} loaded right now · ${cap} rounds each · ${((g.spC || 0) * (LO_SPAREKG[g.mag] || 0.3)).toFixed(1)} kg. ${home || carOk ? 'Your safe and trunk top them off.' : 'They get loaded at home or your car.'} No spare = slow reload.`, `${g.spC || 0} → ${((g.spC || 0) + 1) % (max + 1)}`, () => { g.spC = ((g.spC || 0) + 1) % (max + 1); if (g.sp > g.spC) g.sp = g.spC; if (home || carOk) g.sp = g.spC; save(); loHud(); azRender(); }));
        if (i === a.eq) rows[rows.length - 1].on = true;
      }
    }
    for (const [place, ok, label] of [['safe', home, 'Safe at home'], ['trunk', carOk, 'Trunk']]) {
      const list = a.guns.filter(g => g && g.at === place); if (!list.length) continue;
      rows.push({ sec: label + (ok ? '' : ' (closed)') });
      for (const g of list) {
        const D = GUN_DEF[g.id], to = loFreeSlot(g), other = place === 'safe' ? 'trunk' : 'safe', canOther = place === 'safe' ? carOk && home : home && carOk;
        rows.push(item(gunThumb(g.id), D.name, `${g.inMag + (g.ch ? 1 : 0)}/${capOf(g)} loaded${to ? ` · goes on: ${LO_SLOT[to].name}` : ' · no free spot on you for it'}${canOther ? ` · or move it to the ${other}` : ''}`, ok ? (to ? 'Grab' : 'Full') : '🔒', () => { if (to) { loMove(g, to); toast(`${D.name} on you: ${LO_SLOT[to].name}.`, 'good'); azRender(); } }, !(ok && to)));
        if (canOther) rows.push(item('', `Move it to the ${other}`, '', 'Move', () => { loMove(g, other); azRender(); }));
      }
    }
    if (!a.guns.length) note = 'No guns yet. Order one from the Guns tab and it comes straight to you.';
    return { rows, note };
  }
  function loDelivered(g) {
    const a = A3(); loMig(); const to = loFreeSlot(g);
    g.at = to || 'safe'; g.spC = to ? 1 : 0; g.sp = g.spC;
    if (to && a.eq < 0) a.eq = a.guns.indexOf(g);
    toast(to ? `${GUN_DEF[g.id].name} delivered. It's on you: ${LO_SLOT[to].name}. Change it in Loadout.` : `${GUN_DEF[g.id].name} delivered to the safe at your house. Every spot on you is full.`, 'good');
  }

  // ---------- online: the guns on your body, where you carry them ----------
  const loPkt = g => ({ id: g.id, m: g.mag, sw: g.sw ? 1 : 0, o: g.optic ? 1 : 0, l: g.light ? 1 : 0, ls: g.laser ? 1 : 0, c: g.comp ? 1 : 0, b: g.brake ? 1 : 0, br: g.brace === false ? 0 : 1 });
  function loNetMine() {
    const a = A3(), c = loCarried(), eq = eqGun(); const o = { gs: eq && LO_SLOT[eq.at] ? eq.at : '', lo: [], bp: c.some(([g]) => LO_SLOT[g.at].bag) ? 1 : 0 };
    for (const [g, i] of c) { if (i === a.eq || LO_HIDE[g.at]) continue; o.lo.push([loPkt(g), g.at]); if (o.lo.length >= 6) break; }
    return o;
  }
  NET_HOOK.hello.push(() => { if (!S) return {}; const m = loNetMine(); return { gs: m.gs, lo: m.lo, bp: m.bp }; });
  NET_HOOK.key.push(() => { if (!S) return ''; const m = loNetMine(); return 'lo' + m.gs + m.bp + JSON.stringify(m.lo); });
  NET_HOOK.recv.push((p, m) => {
    if (m.k !== 'h') return;
    if ('gs' in m) p.gs = LO_SLOT[m.gs] ? m.gs : '';
    if (Array.isArray(m.lo)) { p.lo = []; for (const e of m.lo.slice(0, 6)) { if (!Array.isArray(e)) continue; const g = cleanGun(e[0]); if (g && LO_SLOT[e[1]] && !LO_HIDE[e[1]] && loFits(LO_SLOT[e[1]], g)) { g.at = e[1]; p.lo.push(g); } } }
    if ('bp' in m) p.bp = clamp(m.bp | 0, 0, BAG_LOOKS.length);
  });
  // their holstered gun sits where they carry it
  function loRestPeer(p, D, P) { if (!p || !p.gs || !LO_REST[p.gs]) return null; return p.gs === 'ankle' ? loAnkleDef(D, P) : LO_REST[p.gs](D); }
  function loDrawPeer(p, v) {
    const P = v && v.P; if (!P || !P.upper) return;
    const map = v.lo || (v.lo = new Map());
    const show = !p.inCar && P.wrap.visible !== false && !p.dead;
    const list = show && Array.isArray(p.lo) ? p.lo.map(g => ({ g, eq: false })) : [];
    loDressBody(P, list, map, show ? p.bp | 0 : 0);
    if (v.gun && v.gun.b && p.gs && LO_HIDE[p.gs]) v.gun.b.rig.visible = v.gun.d > 0.3;
    else if (v.gun && v.gun.b) v.gun.b.rig.visible = true;
  }
  NET_HOOK.draw.push(loDrawPeer);
  NET_HOOK.kill.push(v => { if (v.lo) { for (const [k, V] of v.lo) { if (k === 'bag') { if (V.rig.parent) V.rig.parent.remove(V.rig); } else loDispose(V); } v.lo = null; } });

  window.__lo = { LO, LO_SLOTS, LO_SLOT, LO_REST, loMig, loOnMe: g => loOnMe(g), onMe: g => loOnMe(g), found: loFound, loKg, loPrint, loGunVis, loSpd, spd: loSpd, style: loStyle, rest: (slot, D) => LO_REST[slot] ? (slot === 'ankle' ? loAnkleDef(D) : LO_REST[slot](D)) : null, restPeer: loRestPeer,
    book: loBook, stopMenu: loStopMenu, rows: loRows, delivered: loDelivered, loMove, loSwitch, loCycle, loContact, loContactEnd, loProhibited, loFelon, loAtHome, loAtCar, loHud, loNetMine, loDrawPeer, BAG_LOOKS, SND2, reload: () => gunReload(), _dress: () => { try { dressAvatar(); } catch (e) { return String(e); } return 1; } };
