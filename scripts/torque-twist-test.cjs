// Racing realism phase 1 (2026-12-15): driveshaft torque twist on solid-axle cars + right-rear preload (headless Chromium).
// Serve the repo on http://localhost:8765 (PORT= to change); S = folder holding npm/node_modules/three (three@0.128.0).
// Each line: 60 ft / 1/8 mile, mph, peak body roll (+ = left side up), pitch, wheelie, how high each front wheel hangs,
// peak heading change and how far the car moved sideways over the 1/8 with no steering input. CASES='[...]' overrides.
const { chromium } = require('playwright');
const S = process.env.S, PORT = process.env.PORT || 8765;
const NOVA = { car: 'chevrolet_nova_1972', pack: 7, psi: 16, tt: 72, engK: 4, lc: 1, ext: 2, comp: 2, ast: 0 };
const CASES = process.env.CASES ? JSON.parse(process.env.CASES) : [
  { n: 'Caprice, street, gas only (solid axle, open diff)', car: 'chevrolet_caprice_classic_box_chevy_1986', street: 1 },
  { n: 'F-150, street, gas only (solid axle)', car: 'ford_f_150_regular_cab_2021', street: 1 },
  { n: 'Hellcat, street, launch control (IRS: no twist)', car: 'dodge_charger_srt_hellcat_widebody_2020', street: 1, lc: 1 },
  { ...NOVA, n: 'Nova 1,380 hp slicks, no preload', pre: 0 }, { ...NOVA, n: 'Nova 1,380 hp slicks, shop preload (100 lb)', pre: null },
  { ...NOVA, n: 'Nova 1,380 hp slicks, 200 lb preload', pre: 4 }];
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 844, height: 390 } });
  await pg.route(/cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/(.*)$/, (r, req) => { const p = req.url().split('three@0.128.0/')[1]; r.fulfill({ path: S + '/npm/node_modules/three/' + p, contentType: 'application/javascript' }); });
  await pg.route(/supabase/, r => r.fulfill({ body: 'export const createClient=()=>({channel:()=>({on(){return this},subscribe(){return this},send(){},track(){} }),from:()=>({select(){return this},eq(){return this},upsert:async()=>({}),insert:async()=>({}),then(f){f({data:[]})}}),auth:{getSession:async()=>({data:{}}),onAuthStateChange(){} } });', contentType: 'application/javascript' }));
  await pg.goto(`http://localhost:${PORT}/index.html?test=1`);
  await pg.waitForFunction(() => window.__map && window.__map.ready, null, { timeout: 180000 });
  const ev = (f, a) => pg.evaluate(f, a);
  await ev(() => { const M = window.__map; M.S.cash = 1e7; try { M.closeCreator(); } catch (e) {} });
  for (const c of CASES) {
    if (c.phx) await ev(p => Object.assign(window.__phx || {}, p), c.phx);
    await ev(c => { const M = window.__map; M.S.car = M.newCar(c.car); M.S.car.fuel = 100; if (c.engK) M.S.car.engK = c.engK;
      if (c.pack != null) { const k = M.DRAG_PACKS[c.pack]; M.S.car.drag = { pack: k.id, rim: k.rim, front: k.rim, fin: k.fin, bead: false, size: c.size || (k.tire === 'slick' ? 's29' : 'r295'), susp: { shocks: true, bars: true, wbar: !!c.wbar, ext: c.ext ?? 1, comp: c.comp ?? 1, asT: c.ast ?? 1, pre: c.pre === null ? undefined : (c.pre || 0), twostep: !!c.lc } }; }
      if (c.psi) M.S.car.tune = Object.assign({}, M.S.car.tune, { psiR: c.psi });
      M.foot.on = false; M.gbMode(false); M.startDrive(7056.5, 1300); }, c);
    await pg.waitForTimeout(800);
    const r = await ev(c => { const M = window.__map, d = M.drvS(), T = M.TIRE, Sf = M.SURF; if (M.foot.on) M.getIn();
      Object.assign(d, { x: 7056.5, z: 1300, yaw: 0, v: 0 }); M.physReset();
      let t = 0; const P = Object.assign({}, M.carPerf()); P.pw *= c.pw || 1; const h = 1 / 240, HOLD = c.lc ? 1.5 : 0, step = (gas, brake) => M.physStep({ gas, brake, steer: 0, hb: 0, lca: !!c.lc && t < HOLD }, P, h);
      Sf.prep = c.street ? 0 : 1; Sf.mu = 1; Sf.box = 0;
      for (let i = 0; i < 240; i++) step(0, 0);
      if (c.tt) { T.vd.tT[2] = T.vd.tT[3] = c.tt; }
      d.v = 0; let x = 0, lat = 0, t0 = null, ph = 0, th = 0, wa = 0, lf = 0, rf = 0, yaw = 0; const RO = 0.38, m = {};
      while (t < 20 && (t0 == null || x < RO + 201.2)) { step(1, 0); t += h; x += d.v * h * Math.cos(d.yaw); lat += -Math.sin(d.yaw) * d.v * h; const st = T.vd;
        if (t > HOLD && t - HOLD < 3) { ph = Math.max(ph, st.ph); th = Math.max(th, st.th); wa = Math.max(wa, st.wa || 0); lf = Math.max(lf, st.lift[0]); rf = Math.max(rf, st.lift[1]); yaw = Math.max(yaw, Math.abs(d.yaw)); }
        if (t0 == null && x >= RO) t0 = t;
        if (t0 != null) for (const [D, n] of [[18.288, '60ft'], [201.168, 'eighth']]) if (m[n] == null && x >= RO + D) m[n] = +(t - t0).toFixed(3); }
      return Object.assign(m, { mph: +(d.v * 2.237).toFixed(1), rollDeg: +(ph * 57.3).toFixed(1), pitchDeg: +(th * 57.3).toFixed(1), wheelieDeg: +(wa * 57.3).toFixed(1), lfUpCm: Math.round(lf * 100), rfUpCm: Math.round(rf * 100), yawDeg: +(yaw * 57.3).toFixed(1), latFt: +(lat * 3.281).toFixed(1) });
    }, c);
    console.log(JSON.stringify({ n: c.n, ...r }));
  }
  await b.close();
})();
