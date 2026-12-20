// Body repair every time (2026-12-20, Kimari: "when I wreck my car and repair it the body fix every time").
// Serve the repo on http://localhost:8765 (PORT=), S = folder with npm/node_modules/three, OUT = screenshot folder, CAR = car id.
// Wrecks the car (front 45 mph + side 32 mph), then checks each way to repair it leaves no crash damage on the car or the
// model: "Fix everything", the "Body & paint" line alone, the Hook & Haul tow-in fix, a new set of tires for a blown tire,
// and an old save that had damage left with the body bar at 100%.
const { chromium } = require('playwright');
const S = process.env.S, OUT = process.env.OUT || '.';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const pg = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; pg.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 600)));
  await pg.route(/cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/(.*)$/, (r, req) => { const p = req.url().split('three@0.128.0/')[1]; r.fulfill({ path: S + '/npm/node_modules/three/' + p, contentType: 'application/javascript' }); });
  await pg.route(/supabase/, r => r.fulfill({ body: 'export const createClient=()=>({channel:()=>({on(){return this},subscribe(){return this},send(){},track(){} }),from:()=>({select(){return this},eq(){return this},upsert:async()=>({}),insert:async()=>({}),then(f){f({data:[]})}}),auth:{getSession:async()=>({data:{}}),onAuthStateChange(){} } });', contentType: 'application/javascript' }));
  await pg.goto('http://localhost:' + (process.env.PORT || 8765) + '/index.html?test=1');
  await pg.waitForFunction(() => window.__map && window.__map.ready, null, { timeout: 240000 });
  const ev = (f, a) => pg.evaluate(f, a);
  const CAR = process.env.CAR || 'bmw_m5_g90_2025';
  await ev(CAR => { const M = window.__map; M.S.cash = 1e7; try { M.closeCreator(); } catch (e) {} M.S.car = M.newCar(CAR); M.S.car.fuel = 100; M.foot.on = false; M.startDrive(7056.5, 1300); }, CAR);
  const ready = () => pg.waitForFunction(() => { const c = window.__crash.dbg.car; return c && c.userData.model && c.userData.model.userData.wheels && window.__crash.CRX ? true : c && c.userData.model && c.userData.model.userData.wheels; }, null, { timeout: 120000 });
  await ready(); await pg.waitForTimeout(5000);
  await ev(() => { const M = window.__map, X = window.__crash; const R = M.rnd(), orig = R.render; R.render = function () { if (window.__hold && !window.__mine) return; return orig.apply(this, arguments); };
    window.__T = {
      wreck() { const d = M.drvS(), B = X.dbg.crBox(), cs = Math.cos(d.yaw), sn = Math.sin(d.yaw), w = (lx, lz) => [d.x + lx * cs + lz * sn, d.z - lx * sn + lz * cs];
        X.simT = (X.simT || 0) + 5000; { const [px, pz] = w(0, B.zF != null ? B.zF - 0.3 : -2.3); X.dbg.crImpact({ dv: 45 / 2.237, px, pz, nx: sn, nz: cs, O: { kind: 'wallF' } }); }
        X.simT += 5000; { const [px, pz] = w(B.hw, -0.6); X.dbg.crImpact({ dv: 32 / 2.237, px, pz, nx: -cs, nz: sn, O: { kind: 'wallS' } }); }
        X.simT += 5000; { const [px, pz] = w(B.hw, B.zF != null ? B.zF : -1.4); X.dbg.crImpact({ dv: 25 / 2.237, px, pz, nx: -cs, nz: sn, O: { kind: 'wallW' } }); } },
      st() { const c = M.S.car, M3 = X.dbg.car.userData.model, D = M3 && M3.userData.cd; let own = 0, moved = 0;
        if (M3) M3.traverse(o => { if (o.isMesh && o.userData.crOwn) { own++; const a = o.geometry.attributes.position.array, O = o.userData.crOrig; for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - O[i]) > 1e-5) { moved++; break; } } });
        return { body: Math.round(c.cond.body), lights: Math.round(c.cond.lights), tires: Math.round(c.cond.tires), dents: (c.dents || []).length, gls: Object.keys(c.gls || {}).filter(k => c.gls[k]).length, lout: Object.keys(c.lout || {}).length, pan: Object.keys(c.pan || {}).length, flat: (c.flat || []).length, bag: !!c.bag, pull: +(c.pull || 0).toFixed(3),
          meshDented: moved, hiddenPanels: D ? D.panels.filter(P => !P.p.g.visible).length : null, crackedGlass: D ? D.glass.filter(G => G.o.material !== G.m0).length : null, model: M3 ? M3.uuid.slice(0, 6) : null }; },
      menu(p) { return M.DMG.MENUS.repair(p || { name: 'Test body shop' }); },
      row(t) { M.S.cash = 1e7; const r = window.__T.menu().rows.find(r => r.t.startsWith(t)); if (!r) return 'no row ' + t; if (r.off) return 'row off: ' + t + ' ' + r.btn; r.act(); return 'paid ' + r.btn; },
      shot(ang, dist, h) { const d = M.drvS(), a = d.yaw + ang, cam = M.cam(); cam.position.set(d.x - Math.sin(a) * dist, h, d.z - Math.cos(a) * dist); cam.lookAt(d.x, 0.7, d.z); cam.updateMatrixWorld(); window.__hold = 1; window.__mine = 1; try { M.rnd().render(M.scn(), cam); } finally { window.__mine = 0; } },
    }; });
  const shot = async (name, ang) => { await ev(a => window.__T.shot(a, 6.5, 2.2), ang); await pg.waitForTimeout(300); await pg.screenshot({ path: OUT + '/' + name + '.png' }); await ev(() => { window.__hold = 0; }); };
  const settle = async () => { await pg.waitForTimeout(400); await ready(); await pg.waitForTimeout(2500); };
  const R = {}, bad = [];
  const clean = (k, s) => { for (const f of ['dents', 'gls', 'lout', 'pan', 'flat', 'meshDented', 'hiddenPanels', 'crackedGlass']) if (s[f]) bad.push(`${k}: ${f}=${s[f]}`); if (s.body < 100) bad.push(`${k}: body ${s.body}`); if (s.bag) bad.push(k + ': airbag'); if (s.pull) bad.push(k + ': pull'); };
  // 1. wreck, then Fix everything
  await ev(() => window.__T.wreck()); R.wreck1 = await ev(() => window.__T.st()); await shot('01-wrecked-front', 0.5); await shot('02-wrecked-side', -1.2);
  R.fixAll = await ev(() => window.__T.row('Fix everything')); await settle(); R.after1 = await ev(() => window.__T.st()); clean('fix everything', R.after1);
  await shot('03-after-fix-everything-front', 0.5); await shot('04-after-fix-everything-side', -1.2);
  // 2. wreck, then only the Body & paint line, then tires if blown
  await ev(() => window.__T.wreck()); R.wreck2 = await ev(() => window.__T.st());
  R.fixBody = await ev(() => window.__T.row('Body')); await settle(); R.after2 = await ev(() => window.__T.st());
  { const s = Object.assign({}, R.after2, { flat: 0 }); clean('body line', s); }
  if (R.after2.flat) { R.fixTires = await ev(() => window.__T.row('Tires')); await settle(); R.after2t = await ev(() => window.__T.st()); if (R.after2t.flat) bad.push('tires: still flat'); }
  await shot('05-after-body-line', -1.2);
  // 3. three wrecks in a row, each repaired: every time
  for (let i = 0; i < 3; i++) { await ev(() => window.__T.wreck()); await ev(() => window.__T.row('Fix everything')); await settle(); const s = await ev(() => window.__T.st()); clean('repeat ' + (i + 1), s); R['rep' + i] = s; }
  // 4. tow-in fix (Hook & Haul) through partFix with every line picked
  await ev(() => window.__T.wreck());
  R.tow = await ev(() => { const M = window.__map, c = M.S.car, costs = M.DMG.repairCosts(1); for (const k in costs) if (costs[k] > 0) M.DMG.partFix(c, k); return Object.keys(costs).filter(k => costs[k] > 0); });
  await settle(); R.afterTow = await ev(() => window.__T.st()); clean('tow-in', R.afterTow);
  // 5. an old save: damage left on with the body bar at 100%
  await ev(() => window.__T.wreck());
  R.old = await ev(() => { const M = window.__map, c = M.S.car; for (const k in c.cond) c.cond[k] = 100; const X = window.__crash; X.CRX && 0; window.__crash.dbg.car.userData.key = null; M.syncCarModel(); return 1; });
  await settle(); R.oldMenu = await ev(() => { const r = window.__T.menu().rows.find(r => r.t.startsWith('Body')); return { s: r.s, btn: r.btn, off: !!r.off }; });
  if (R.oldMenu.off) bad.push('old save: body line has nothing to buy');
  await ev(() => window.__T.row('Body')); await settle(); R.afterOld = await ev(() => window.__T.st()); clean('old save', Object.assign({}, R.afterOld, { flat: 0 }));
  R.errs = errs; R.bad = bad;
  console.log(JSON.stringify(R, null, 1));
  console.log(bad.length || errs.length ? 'FAIL' : 'PASS');
  await b.close();
})();
