// Physics wheelies (2026-11-30, Kimari: "realistic wheelies, make em depend all on the physics"), on the launch tests.
// Old header: No-prep street launches (2026-11-30, Kimari: "we need some tires that hook on no prepped"), built on the Phase 3C launch tests (headless Chromium, Playwright).
// Serve the repo on http://localhost:8765 and set S to a folder that holds npm/node_modules/three (three@0.128.0).
// Every pass runs the real car physics (window.__map.physStep) at 240 Hz on a prepped strip and times it from the beam
// (0.38 m rollout), like the Yello Belly boards. ONLY=street,slick,wheelie,setup,conv,wear picks tests.
// Prints one JSON line per pass; ERR lists page errors.
const { chromium } = require('playwright');
const S = process.env.S, ONLY = (process.env.ONLY || 'stock,built').split(',');
const HELL = 'dodge_charger_srt_hellcat_widebody_2020', MUS = 'ford_mustang_gt_2019', SCAT = 'dodge_charger_scat_pack_2015';
// drag pack index 7 = slicks, 0 = drag radials (DRAG_PACKS order)
const NOVA = 'chevrolet_nova_1972';
// pack: 7 = Weld V-Series slicks, 0 = drag radials. pw scales the motor (x2 on a Hellcat is about 1,400 hp).
// ext/comp/ast: front shock extension 0 loose..2 stiff, rear compression 0 soft..2 firm, anti-squat 0 low..2 high
const B = { lc: 1, pack: 7, psi: 14, tt: 72, tc: 0, conv: 2, lcr: 3 };
const TESTS = {
  // engK scales the motor the way a real build does (the converter and everything else matched to it)
  stock: [{ n: 'Hellcat stock, street tires, street', car: HELL, lc: 1, noprep: 1 }, { n: 'Hellcat stock, hot slicks, prep', car: HELL, lc: 1, pack: 7, psi: 16, tt: 72 },
    { n: 'Nova stock, hot slicks, prep', car: NOVA, lc: 1, pack: 7, psi: 16, tt: 72 }],
  built: [{ ...B, n: 'Hellcat 1,430 hp, slicks, loose front, high AS', car: HELL, engK: 2, ext: 0, comp: 0, ast: 2 },
    { ...B, n: 'Hellcat 2,150 hp, slicks, loose front, high AS', car: HELL, engK: 3, ext: 0, comp: 0, ast: 2 },
    { ...B, n: 'Nova 1,380 hp, slicks, loose front, high AS', car: NOVA, engK: 4, ext: 0, comp: 0, ast: 2 },
    { ...B, n: 'Nova 1,380 hp, stiff front, low AS', car: NOVA, engK: 4, ext: 2, comp: 2, ast: 0 },
    { ...B, n: 'Nova 2,070 hp, loose, high AS, no bars', car: NOVA, engK: 6, ext: 0, comp: 0, ast: 2 },
    { ...B, n: 'Nova 2,070 hp, loose, high AS, wheelie bars', car: NOVA, engK: 6, ext: 0, comp: 0, ast: 2, wbar: 1 },
    { ...B, n: 'Nova 2,070 hp on the street (no prep)', car: NOVA, engK: 6, ext: 0, comp: 0, ast: 2, noprep: 1 }],
  // 2026-11-30, Kimari: "in real life with the right tire no prep drag builds wheelie": no-prep radials on the plain street
  np: [{ ...B, n: 'Nova 1,380 hp, no-prep radials, street', car: NOVA, engK: 4, ext: 0, comp: 0, ast: 2, pack: 'np', psi: 12, tt: 40, noprep: 1 },
    { ...B, n: 'Nova 2,070 hp, no-prep radials, street', car: NOVA, engK: 6, ext: 0, comp: 0, ast: 2, pack: 'np', psi: 12, tt: 40, noprep: 1 },
    { ...B, n: 'Nova 2,070 hp, no-prep radials, street, wheelie bars', car: NOVA, engK: 6, ext: 0, comp: 0, ast: 2, pack: 'np', psi: 12, tt: 40, noprep: 1, wbar: 1 },
    { ...B, n: 'Nova 2,070 hp, no-prep radials, street, low 2-step + soft converter', car: NOVA, engK: 6, ext: 0, comp: 0, ast: 2, pack: 'np', psi: 12, tt: 40, noprep: 1, lcr: 1, conv: 1 },
    { ...B, n: 'Nova 2,070 hp, slicks, street', car: NOVA, engK: 6, ext: 0, comp: 0, ast: 2, psi: 12, tt: 40, noprep: 1 },
    { ...B, n: 'Hellcat 1,430 hp, no-prep radials, street', car: HELL, engK: 2, ext: 0, comp: 0, ast: 2, pack: 'np', psi: 12, tt: 40, noprep: 1 },
    { n: 'Hellcat stock, no-prep radials, street', car: HELL, lc: 1, pack: 'np', psi: 14, tt: 40, noprep: 1 }],
  trace: [{ ...B, n: 'trace: Nova 2,070 hp no bars', car: NOVA, engK: 6, ext: 0, comp: 0, ast: 2, trace: 1 }],
};
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
  const errs = []; pg.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 600)));
  await pg.route(/cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/(.*)$/, (r, req) => { const p = req.url().split('three@0.128.0/')[1]; r.fulfill({ path: S + '/npm/node_modules/three/' + p, contentType: 'application/javascript' }); });
  await pg.route(/supabase/, r => r.fulfill({ body: 'export const createClient=()=>({channel:()=>({on(){return this},subscribe(){return this},send(){},track(){} }),from:()=>({select(){return this},eq(){return this},upsert:async()=>({}),insert:async()=>({}),then(f){f({data:[]})}}),auth:{getSession:async()=>({data:{}}),onAuthStateChange(){} } });', contentType: 'application/javascript' }));
  await pg.goto('http://localhost:8765/index.html?test=1');
  await pg.waitForFunction(() => window.__map && window.__map.ready, null, { timeout: 180000, polling: 1000 });
  const ev = (f, a) => pg.evaluate(f, a), wait = ms => pg.waitForTimeout(ms);
  await ev(() => { const M = window.__map; M.S.cash = 1e7; try { M.closeCreator(); } catch (e) {} });
  for (const name of ONLY) for (const c of TESTS[name] || []) {
    await ev(c => { const M = window.__map; M.S.car = M.newCar(c.car); M.S.car.fuel = 100; if (c.engK) M.S.car.engK = c.engK;
      if (c.pack != null) { const k = c.pack === 'np' ? M.DRAG_PACKS.find(p => p.tire === 'noprep') : M.DRAG_PACKS[c.pack]; if (!k) return; M.S.car.drag = { size: k.size || (k.tire === 'slick' ? 's29' : 'r295'), pack: k.id, rim: k.rim, front: k.rim, fin: k.fin, bead: false, susp: { shocks: true, bars: true, wbar: !!c.wbar, ext: c.ext ?? 1, comp: c.comp ?? 1, asT: c.ast ?? 1, conv: !!c.conv, stall: c.conv || 1, lcr: c.lcr || 0, twostep: !!c.lcr } }; }
      if (c.psi) M.S.car.tune = Object.assign({}, M.S.car.tune, { psiR: c.psi });
      M.foot.on = false; M.gbMode(false); M.startDrive(7056.5, 1300); }, c);
    await wait(1200);
    const r = await ev(c => { const M = window.__map, d = M.drvS(), T = M.TIRE, Sf = M.SURF; if (M.foot.on) M.getIn();
      Object.assign(d, { x: 7056.5, z: 1300, yaw: 0, v: 0 }); M.physReset();
      const P = Object.assign({}, M.carPerf()); if (c.tc === 0) P.tc = false; P.pw *= c.pw || 1; const h = 1 / 240, step = (gas, brake, lca) => M.physStep({ gas, brake, steer: 0, hb: 0, lca: !!lca }, P, h);
      Sf.prep = c.noprep ? 0 : 1; Sf.mu = c.smu || 1; Sf.box = 0;
      for (let i = 0; i < 240; i++) step(0, 0);
      const out = {};
      if (c.burn) { T.vd.wJ = 0; Sf.box = 1; Sf.mu = 0.45; Sf.prep = 0; for (let i = 0; i < c.burn * 240; i++) step(0.85, 1); Sf.box = 0; Sf.mu = c.smu || 1; Sf.prep = c.noprep ? 0 : 1; for (let i = 0; i < 240; i++) step(0.2, 0); for (let i = 0; i < 240; i++) step(0, 1); for (let i = 0; i < 240; i++) step(0, 1); out.burnT = Math.round(Math.max(T.vd.tT[2], T.vd.tT[3])); out.burnWearPct = +(T.vd.wJ * 1.2e-6).toFixed(3); T.vd.wJ = 0; }
      T.vd.wJ = 0; if (c.tt) { T.vd.tT[2] = T.vd.tT[3] = c.tt; }
      d.v = 0; const tr = []; let waMax = 0, upT = 0, x = 0, t = 0, t0 = null, liftMax = 0, barMax = 0, fzMin = 1e9, thMax = 0, spinMax = 0; const RO = 0.38, HOLD = c.lc ? 1.5 : 0, m = {};
      while (t < 16 && (t0 == null || x < RO + 201.2)) { step(1, 0, t < HOLD); /* the LAUNCH button: armed, floor it, the brakes hold it; tapped at HOLD to go */ t += h; x += d.v * h; const st = T.vd;
        if (t >= HOLD && t - HOLD < 6) { liftMax = Math.max(liftMax, T.lift || 0); waMax = Math.max(waMax, st.wa || 0); if (c.trace && Math.round((t - HOLD) * 240) % 24 === 0) tr.push([+(t - HOLD).toFixed(1), +((st.wa || 0) * 57.3).toFixed(2), +(st.th * 57.3).toFixed(2), Math.round(st.Fz[0] + st.Fz[1]), +(d.v * 2.237).toFixed(0)]); if ((st.wa || 0) > 0) upT += h; barMax = Math.max(barMax, T.bar || 0); fzMin = Math.min(fzMin, st.Fz[0] + st.Fz[1]); thMax = Math.max(thMax, st.th); spinMax = Math.max(spinMax, st.kap[2]); }
        if (t0 == null && x >= RO) { t0 = t; m.ro = +(t - HOLD).toFixed(3); }
        if (t0 != null) for (const [D, n] of [[18.288, '60ft'], [100.584, '330ft'], [201.168, 'et']]) if (m[n] == null && x >= RO + D) m[n] = +(t - t0).toFixed(3);
        if (t0 != null && m.ts == null && x >= RO + 181.05) m.ts = t; }
      m.mph = m.ts ? +(20.1168 / (t - m.ts) * 2.237).toFixed(1) : null; delete m.ts;
      return Object.assign(out, m, c.trace ? { trace: tr } : {}, { wheelieDeg: +(waMax * 57.3).toFixed(1), frontUpIn: +(Math.sin(waMax) * P.veh.L * 39.37).toFixed(1), upS: +upT.toFixed(2), liftCm: +(liftMax * 100).toFixed(1), wheelieBarN: Math.round(barMax), frontLoadMinN: Math.round(fzMin), pitchMaxDeg: +(thMax * 57.3).toFixed(1), rearSlipMax: +spinMax.toFixed(2), lcRpm: P.veh.lcRpm, stall: P.veh.stall , passWearPct: +((T.vd.wJ || 0) * 1.2e-6).toFixed(3) });
    }, c);
    console.log(JSON.stringify({ test: name, n: c.n, ...r }));
  }
  console.log('ERR', errs.join('\n').slice(0, 1500) || 'none'); await b.close();
})();
