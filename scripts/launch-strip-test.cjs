// LAUNCH button on the Ironline strip (stepStrip), 2026-11-30. With LAUNCH armed, flooring it on the beams has to load
// the launch control (no red light, the car holds), and tapping LAUNCH after the green leaves. Without it, gas before
// the green is still a red light. Serve the repo on :8765 and set S to a folder holding npm/node_modules/three.
const { chromium } = require('playwright'); const S = process.env.S;
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
  const errs = []; pg.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 600)));
  await pg.route(/cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/(.*)$/, (r, req) => { const p = req.url().split('three@0.128.0/')[1]; r.fulfill({ path: S + '/npm/node_modules/three/' + p, contentType: 'application/javascript' }); });
  await pg.route(/supabase/, r => r.fulfill({ body: 'export const createClient=()=>({channel:()=>({on(){return this},subscribe(){return this},send(){},track(){} }),from:()=>({select(){return this},eq(){return this},upsert:async()=>({}),insert:async()=>({}),then(f){f({data:[]})}}),auth:{getSession:async()=>({data:{}}),onAuthStateChange(){} } });', contentType: 'application/javascript' }));
  await pg.goto('http://localhost:8765/index.html?test=1');
  await pg.waitForFunction(() => window.__map && window.__map.ready && window.__strip, null, { timeout: 180000, polling: 1000 });
  await pg.evaluate(() => { const M = window.__map; M.S.cash = 1e7; try { M.closeCreator(); } catch (e) {} M.S.car = M.newCar('dodge_charger_srt_hellcat_widebody_2020'); M.S.car.fuel = 100; M.foot.on = false; M.gbMode(false); M.startDrive(7056.5, 1300); });
  await pg.waitForTimeout(1200);
  for (const mode of ['lc', 'lc-early', 'no-lc-gas-early', 'no-lc']) {
    const r = await pg.evaluate(mode => {
      const M = window.__map, X = window.__strip, L = M.PCAT.LCB, tap = M.PCAT.lcbTap; if (M.foot.on) M.getIn();
      if (L.arm) tap(); X.open({ name: 'Ironline' }, null, 0); const T = X.STRIP(), dt = 1 / 30; let k = 0, held = 0, maxRpm = 0, tapAt = null;
      if (mode.startsWith('lc')) tap();
      while (T.st !== 'end' && T.st !== 'coast' && k++ < 900) {
        const gasNow = mode === 'no-lc' ? T.st === 'run' && T.t - T.green > 0.25 : mode === 'no-lc-gas-early' ? T.t > 2 : T.t > 1;
        T.btn = gasNow ? 1 : 0;
        if (mode === 'lc' && L.arm && T.st === 'run' && T.t - T.green > 0.25) { tap(); tapAt = +(T.t - T.green).toFixed(2); }
        if (mode === 'lc-early' && L.arm && T.st === 'stage' && T.t > T.t0 - 0.3 && T.t > 1.8) { tap(); tapAt = 'early'; }
        X.step(dt);
        if (T.st === 'stage' && T.btn) { held++; maxRpm = Math.max(maxRpm, M.TIRE.vd ? M.TIRE.vd.we * 9.549 : 0); }
      }
      return { mode, st: T.st, red: T.st === 'end' && T.done == null, rt: T.rt == null ? null : +T.rt.toFixed(3), et: T.done == null ? null : +T.et.toFixed(2), heldFrames: held, stagedRpm: Math.round(maxRpm), tapAt, s: Math.round(T.s) };
    }, mode);
    console.log(JSON.stringify(r));
    await pg.evaluate(() => { try { const T = window.__strip.STRIP(); T.st = 'end'; window.__map.PCAT.LCB.arm = false; } catch (e) {} });
  }
  console.log('ERR', errs.join('\n').slice(0, 1500) || 'none'); await b.close();
})();
