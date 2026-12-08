// LAUNCH button, end to end through the real driving loop (stepDrive), 2026-11-30 (Kimari: "fix the launch control
// button to where it works every time"). Arms it, floors it (the brakes should hold the car on the launch rpm), taps it
// to go, and checks the car actually left, five times in a row each, for: automatic on street tires, a drag pack on the
// plain street (used to turn into a line-lock burnout), the manual box (used to ignore the button), and a car creeping
// up to the line when it's floored. Serve the repo on :8765 and set S to a folder holding npm/node_modules/three.
const { chromium } = require('playwright');
const S = process.env.S, HELL = 'dodge_charger_srt_hellcat_widebody_2020', CAM = 'chevrolet_camaro_ss_2016';
const CASES0 = [{ n: 'Hellcat automatic, street tires', car: HELL }, { n: 'Hellcat, drag radial pack on the street', car: HELL, pack: 0 },
  { n: 'Hellcat, no-prep pack on the street', car: HELL, pack: 'np' }, { n: 'Camaro SS in manual mode', car: CAM, man: 1 },
  { n: 'Hellcat creeping at 1.5 m/s when floored', car: HELL, creep: 1.5 }];
const CASES = process.env.ONLY ? CASES0.filter((c, i) => process.env.ONLY.split(',').includes(String(i))) : CASES0;
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
  const errs = []; pg.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 600)));
  await pg.route(/cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/(.*)$/, (r, req) => { const p = req.url().split('three@0.128.0/')[1]; r.fulfill({ path: S + '/npm/node_modules/three/' + p, contentType: 'application/javascript' }); });
  await pg.route(/supabase/, r => r.fulfill({ body: 'export const createClient=()=>({channel:()=>({on(){return this},subscribe(){return this},send(){},track(){} }),from:()=>({select(){return this},eq(){return this},upsert:async()=>({}),insert:async()=>({}),then(f){f({data:[]})}}),auth:{getSession:async()=>({data:{}}),onAuthStateChange(){} } });', contentType: 'application/javascript' }));
  await pg.goto(`http://localhost:${process.env.PORT || 8765}/index.html?test=1`);
  await pg.waitForFunction(() => window.__map && window.__map.ready, null, { timeout: 180000, polling: 1000 });
  const ev = (f, a) => pg.evaluate(f, a);
  await ev(() => { const M = window.__map; M.S.cash = 1e7; try { M.closeCreator(); } catch (e) {} });
  for (const c of CASES) {
    await ev(c => { const M = window.__map; M.S.car = M.newCar(c.car); M.S.car.fuel = 100;
      if (c.pack != null) { const k = c.pack === 'np' ? M.DRAG_PACKS.find(p => p.tire === 'noprep') : M.DRAG_PACKS[c.pack]; M.S.car.drag = { size: k.size || 'r295', pack: k.id, rim: k.rim, front: k.rim, fin: k.fin, bead: false, susp: { shocks: true, bars: true, wbar: false, ext: 1, comp: 1, asT: 1 } }; M.S.car.tune = Object.assign({}, M.S.car.tune, { psiR: 18 }); }
      M.foot.on = false; M.gbMode(!!c.man); M.startDrive(7056.5, 1300); }, c);
    await pg.waitForTimeout(1200);
    const r = await ev(c => {
      const M = window.__map, d = M.drvS(), T = M.TIRE, L = M.PCAT.LCB, tap = M.PCAT.lcbTap, drive = window.__motion.drive, dt = 1 / 60, out = [];
      if (M.foot.on) M.getIn();
      let gas = 0; window.__drvIn = () => ({ gas, brake: 0, steer: 0, hb: 0 });
      for (let rep = 0; rep < 5; rep++) {
        Object.assign(d, { x: 7056.5, z: 1300 - rep * 0, yaw: 0, v: 0 }); M.physReset(); if (c.man) M.GBX.g = 1;
        gas = 0; for (let i = 0; i < 30; i++) drive(dt);
        if (c.creep) { gas = 0.25; let n = 0; while (Math.abs(d.v) < c.creep && n++ < 300) drive(dt); }
        if (L.arm) tap(); tap();                       // arm
        gas = 1; let rpmHold = 0, held = true, burn = 0; for (let i = 0; i < 90; i++) { drive(dt); if (i > 40) { rpmHold = Math.max(rpmHold, T.vd.we * 9.549); if (Math.abs(d.v) > 0.7) held = false; burn = Math.max(burn, Math.abs(T.vd.w[2] * T.vd.V.R[2])); } }
        tap();                                         // go
        let t = 0; const v0 = Math.abs(d.v); while (t < 2) { drive(dt); t += dt; }
        const PP = M.carPerf(); out.push({ x: Math.round(d.x), z: Math.round(d.z), g: T.vd.g, top: Math.round(PP.top), pw: Math.round(PP.pw), wet: M.SURF.mu, fuel: Math.round(M.S.car.fuel), eng: Math.round(M.S.car.cond && M.S.car.cond.engine), dead: !!(M.DMG.engDead && M.DMG.engDead(M.S.car)), we: Math.round(T.vd.we * 9.549), held, holdRpm: Math.round(rpmHold), rearSpeedWhileHeld: +burn.toFixed(1), armedAfter: L.arm, mph2s: +(Math.abs(d.v) * 2.237).toFixed(1), left: Math.abs(d.v) - v0 > 5 });
      }
      window.__drvIn = null; return out;
    }, c);
    const ok = r.every(x => x.held && x.left && x.rearSpeedWhileHeld < 1.5);
    console.log(JSON.stringify({ n: c.n, ok, runs: r }));
  }
  console.log('ERR', errs.join('\n').slice(0, 1500) || 'none'); await b.close();
})();
