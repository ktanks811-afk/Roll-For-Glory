// Launch control holds every car at any launch rpm until you say go, and spools turbos on the 2-step (2026-12-08,
// Kimari: "Launch control should work for all cars if bought no matter what rpm it's set as ... the car shouldn't be
// taking off without the person telling it to and it should do a better job at spooling turbos"). For each car and launch
// rpm: arm LAUNCH, floor it for 6 s (the car must not move, the motor must sit on the set rpm), read the boost, tap to go.
// Serve the repo on :8765 (PORT=) and set S to a folder holding npm/node_modules/three.
const { chromium } = require('playwright');
const S = process.env.S, PORT = process.env.PORT || 8765;
const HELL = 'dodge_charger_srt_hellcat_widebody_2020', CAM = 'chevrolet_camaro_ss_2016', M5 = 'bmw_m5_g90_2025', KIA = 'kia_stinger_gt2_2022';
const CASES0 = [];
for (const lc of [0, 2000, 4500, 6000]) CASES0.push({ n: `Hellcat auto, lc ${lc || 'button default'}`, car: HELL, lc });
for (const lc of [0, 3000, 6000]) CASES0.push({ n: `Camaro manual, lc ${lc || 'button default'}`, car: CAM, man: 1, lc });
for (const lc of [0, 3500, 5500]) CASES0.push({ n: `M5 twin turbo, lc ${lc || 'button default'}`, car: M5, lc });
for (const lc of [0, 4000]) CASES0.push({ n: `Stinger turbo, lc ${lc || 'button default'}`, car: KIA, lc });
CASES0.push({ n: 'Hellcat, pedal hold with 2-step 5000 (no button)', car: HELL, lc: 5000, pedal: 1 });
const CASES = process.env.ONLY ? CASES0.filter((c, i) => process.env.ONLY.split(',').includes(String(i))) : CASES0;
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
  const errs = []; pg.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 600)));
  await pg.route(/cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/(.*)$/, (r, req) => { const p = req.url().split('three@0.128.0/')[1]; r.fulfill({ path: S + '/npm/node_modules/three/' + p, contentType: 'application/javascript' }); });
  await pg.route(/supabase/, r => r.fulfill({ body: 'export const createClient=()=>({channel:()=>({on(){return this},subscribe(){return this},send(){},track(){} }),from:()=>({select(){return this},eq(){return this},upsert:async()=>({}),insert:async()=>({}),then(f){f({data:[]})}}),auth:{getSession:async()=>({data:{}}),onAuthStateChange(){} } });', contentType: 'application/javascript' }));
  await pg.goto(`http://localhost:${PORT}/index.html?test=1`);
  await pg.waitForFunction(() => window.__map && window.__map.ready, null, { timeout: 180000, polling: 1000 });
  const ev = (f, a) => pg.evaluate(f, a);
  await ev(() => { const M = window.__map; M.S.cash = 1e7; try { M.closeCreator(); } catch (e) {} });
  let fails = 0;
  for (const c of CASES) {
    await ev(c => { const M = window.__map; M.S.car = M.newCar(c.car); M.S.car.fuel = 100;
      if (c.lc) { M.S.car.tparts = (M.S.car.tparts || []).concat('ecu'); M.S.car.tune = Object.assign({}, M.S.car.tune, { lc: c.lc }); }
      M.foot.on = false; M.gbMode(!!c.man); M.startDrive(7056.5, 1300); }, c);
    await pg.waitForTimeout(1200);
    const r = await ev(c => {
      const M = window.__map, d = M.drvS(), T = M.TIRE, L = M.PCAT.LCB, tap = M.PCAT.lcbTap, drive = window.__motion.drive, dt = 1 / 60;
      if (M.foot.on) M.getIn();
      let gas = 0, brake = 0; window.__drvIn = () => ({ gas, brake, steer: 0, hb: 0 });
      Object.assign(d, { x: 7056.5, z: 1300, yaw: 0, v: 0 }); M.physReset(); if (c.man) M.GBX.g = 1;
      for (let i = 0; i < 30; i++) drive(dt);
      if (L.arm) tap(); if (!c.pedal) tap(); else brake = 1;
      const P = M.carPerf(); const lc = P.lc || (P.veh && P.veh.lcRpm) || 0;
      const x0 = d.x, z0 = d.z; gas = 1; let maxV = 0, rpmS = 0, rpmN = 0, rpmMax = 0, boost1 = 0;
      for (let i = 0; i < 360; i++) { drive(dt); maxV = Math.max(maxV, Math.abs(d.v)); if (i > 120) { const n = T.vd.we * 9.549; rpmS += n; rpmN++; rpmMax = Math.max(rpmMax, n); } if (i === 60) boost1 = T.boost; }
      const moved = Math.hypot(d.x - x0, d.z - z0), boost = T.boost, lcT = T.lcT || 0, lch = T.lch;
      if (!c.pedal) tap(); else brake = 0;
      let t = 0; while (t < 2) { drive(dt); t += dt; }
      return { lcSet: Math.round(lc), held: moved < 0.05 && maxV < 0.05, moved: +moved.toFixed(3), maxV: +maxV.toFixed(2), rpmAvg: Math.round(rpmS / Math.max(1, rpmN)), rpmMax: Math.round(rpmMax), lch, boost1s: +boost1.toFixed(2), boost6s: +boost.toFixed(2), lcT: Math.round(lcT), turbo: P.turbo || 0, mph2s: +(Math.abs(d.v) * 2.237).toFixed(1), left: Math.abs(d.v) > 5 };
    }, c);
    await ev(() => { window.__drvIn = null; });
    const ok = r.held && r.left && r.lch && (!r.lcSet || c.lc === 0 || Math.abs(r.rpmAvg - r.lcSet) < 400);
    if (!ok) fails++;
    console.log(JSON.stringify({ n: c.n, ok, ...r }));
  }
  console.log('FAILS', fails, 'ERR', errs.join('\n').slice(0, 1500) || 'none'); await b.close();
})();
