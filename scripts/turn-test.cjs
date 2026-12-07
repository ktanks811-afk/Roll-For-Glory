// Everyday turns (2026-12-07, Kimari: "when I'm driving around and try to turn my car slides like crazy").
// Headless Chromium + Playwright, same setup as grip-test.cjs: serve the repo on http://localhost:8765 (PORT= to change)
// and set S to a folder that holds npm/node_modules/three (three@0.128.0).
// A phone driver: the gas button is all or nothing, the turn button eases in like _steer.js's buttons do. Each case rolls
// at V mph, holds the turn button for SEC seconds (gas held, or lifted), then lets go and drives straight.
// Prints, per car and case: peak body slip (deg), peak rear slip angle over the rear tire's peak, heading change, SPUN.
// CARS=id,id  V=20,30,40,50  GAS=1,0  SEC=1.6  TC=0 (traction control off)  PW=2 (power x2, a built motor)
// TIRE=<drag pack id> (np275, x275, bigtire, bfg...: drag tires out back, skinnies up front)  WET=1 (soaked road)  G='{"..":..}' overrides window.__grip
const { chromium } = require('playwright');
const S = process.env.S;
const CARS = (process.env.CARS || 'dodge_charger_srt_hellcat_widebody_2020,chevrolet_camaro_ss_2016,chevrolet_caprice_classic_box_chevy_1986,chevrolet_corvette_stingray_c8_2020,bmw_m5_g90_2025,chevrolet_tahoe_2021,dodge_charger_scat_pack_2015').split(',');
const VS = (process.env.V || '20,30,40,55').split(',').map(Number), GASES = (process.env.GAS || '1,0').split(',').map(Number);
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 844, height: 390 } });
  const errs = []; pg.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 600)));
  await pg.route(/cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/(.*)$/, (r, req) => { const p = req.url().split('three@0.128.0/')[1]; r.fulfill({ path: S + '/npm/node_modules/three/' + p, contentType: 'application/javascript' }); });
  await pg.route(/supabase/, r => r.fulfill({ body: 'export const createClient=()=>({channel:()=>({on(){return this},subscribe(){return this},send(){},track(){} }),from:()=>({select(){return this},eq(){return this},upsert:async()=>({}),insert:async()=>({}),then(f){f({data:[]})}}),auth:{getSession:async()=>({data:{}}),onAuthStateChange(){} } });', contentType: 'application/javascript' }));
  await pg.goto('http://localhost:' + (process.env.PORT || 8765) + '/index.html?test=1');
  await pg.waitForFunction(() => window.__map && window.__map.ready, null, { timeout: 180000 });
  const ev = (f, a) => pg.evaluate(f, a);
  await ev(G => { if (G && window.__grip) Object.assign(window.__grip, JSON.parse(G)); const M = window.__map; M.S.cash = 1e7; try { M.closeCreator(); } catch (e) {} }, process.env.G || '');
  for (const car of CARS) {
    await ev(car => { const M = window.__map; M.S.car = M.newCar(car); M.S.car.fuel = 100; M.foot.on = false; M.gbMode(false); M.startDrive(7056.5, 1300); }, car);
    await pg.waitForTimeout(600);
    const res = await ev(({ LOG, VS, GASES, SEC, TC, PW, TIRE, WET }) => {
      const M = window.__map, d = M.drvS(), T = M.TIRE, Sf = M.SURF; if (M.foot.on) M.getIn();
      if (TIRE) M.S.car.drag = { pack: TIRE };
      const h = 1 / 240, P0 = Object.assign({}, M.carPerf()); if (TC === '0') P0.tc = false; P0.pw *= PW;
      const V = P0.veh;
      const st = () => { const u = d.v, sy = Math.sin(d.yaw), cy = Math.cos(d.yaw), v = T.vx * -cy + T.vz * sy; return { u, v, r: T.w, beta: Math.atan2(v, Math.max(0.5, Math.abs(u))) * 57.3 }; };
      const reset = (u0) => { Object.assign(d, { x: 7056.5, z: 1300, yaw: 0, v: 0, steer: 0 }); M.physReset(); Sf.prep = 0; Sf.mu = WET ? 0.7 : 1; Sf.box = 0; T.vx = 0; T.vz = -u0; d.v = u0; };
      const out = [], lg = [];
      for (const v0 of VS) for (const gas of GASES) {
        const u0 = v0 / 2.237; reset(u0);
        // settle at speed for 1.5 s, then the turn
        let k = 0, t = 0, btn = 0, mb = 0, mr = 0, spun = false, y0 = d.yaw;
        while (t < 1.5 + SEC + 2.5) {
          const s = st(), turning = t >= 1.5 && t < 1.5 + SEC, mph = Math.abs(s.u) * 2.237;
          const want = turning ? 1 : 0, back = want === 0, rate = back ? 10 + mph * 0.05 : Math.min(12, Math.max(3.5, 12 - mph * 0.09));
          btn += (want - btn) * (1 - Math.exp(-h * rate));
          d.steer += (btn - d.steer) * (1 - Math.exp(-h * 7));
          const g = t < 1.5 ? Math.max(0, Math.min(1, (u0 - s.u) * 0.5 + 0.15)) : turning ? gas : (gas ? 1 : 0.3);
          M.physStep({ gas: g, brake: 0, steer: btn, hb: 0 }, P0, h); t += h;
          if (t > 1.5) { mb = Math.max(mb, Math.abs(s.beta)); const vd = T.vd; if (vd && s.u > 1) { const bR = Math.atan2(s.v - V.b * s.r, s.u); mr = Math.max(mr, Math.abs(bR) / V.T[2].ap); } }
          if (LOG && ++k % 24 === 0) { const vd = T.vd; lg.push([+t.toFixed(1), Math.round(s.u * 2.237), +s.beta.toFixed(1), Math.round(s.r * 57.3), +(T.delta * 57.3).toFixed(1), vd.al.map(a => Math.round(a * 57.3)).join('/'), vd.kap.map(a => +a.toFixed(2)).join('/'), vd.g, +T.thr.toFixed(2), +vd.tcK.toFixed(2), vd.Fz.map(Math.round).join('/')]); }
          if (Math.abs(s.beta) > 70) { spun = true; break; }
        }
        let dy = (d.yaw - y0) * 57.3;
        out.push([v0, gas, +mb.toFixed(1), +mr.toFixed(2), Math.round(dy), Math.round(d.v * 2.237), spun ? 'SPUN' : '']);
      }
      return { lg, tc: P0.tc, hp: Math.round(P0.pw * (P0.kg || V.kg) / 634), tires: V.T.map(x => x.label || x.name || '').slice(1, 3).join('/'), out };
    }, { LOG: !!process.env.LOG, VS, GASES, SEC: +(process.env.SEC || 1.6), TC: process.env.TC, PW: +(process.env.PW || 1), TIRE: process.env.TIRE || '', WET: !!process.env.WET });
    console.log('=== ' + car + '  tc=' + res.tc + ' hp~' + res.hp);
    console.log('  [mph, gas, max body slip°, max rear slip/peak, heading change°, end mph]');
    for (const r of res.lg) console.log('    ' + JSON.stringify(r));
    for (const r of res.out) console.log('  ' + JSON.stringify(r));
  }
  console.log('ERR', errs.join('\n').slice(0, 1500) || 'none'); await b.close();
})();
