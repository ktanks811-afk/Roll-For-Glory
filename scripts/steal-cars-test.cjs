// Steal NPC cars test (2026-12-11). Headless Chromium (Playwright), repo files served by Playwright's router.
// S= folder holding npm/node_modules/three (three@0.128.0). OUT= folder for screenshots (SHOTS=1 to take them).
// 1) break into a parked car: hotwire timer, hot car swapped in, your car waits on the street (garage _out), the spot is
//    empty, and the stolen car drives out of its parking box
// 2) walk back to your own car: E gets you in, the hot car stays where you left it
// 3) carjack a regular: the driver is pulled out and runs, the hot car is yours, charges are on the incident
// 4) the plate gets reported (heat), Marchetti Salvage: chop / new VIN keeps it; booked in a hot car = it goes back
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const S = process.env.S, OUT = process.env.OUT || '.', ROOT = path.resolve(__dirname, '..'), SHOTS = !!process.env.SHOTS;
const TYPES = { html: 'text/html', js: 'application/javascript', json: 'application/json', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', m4a: 'audio/mp4', mp3: 'audio/mpeg', css: 'text/css', svg: 'image/svg+xml', glb: 'model/gltf-binary' };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: +(process.env.VW || 844), height: +(process.env.VH || 390) }, hasTouch: true, isMobile: true, deviceScaleFactor: +(process.env.DPR || 1) });
  const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 600)));
  pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|supabase/i.test(m.text())) errs.push('console ' + m.text().slice(0, 300)); });
  await pg.route(/cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/(.*)$/, (r, req) => { const p = req.url().split('three@0.128.0/')[1]; r.fulfill({ path: S + '/npm/node_modules/three/' + p, contentType: 'application/javascript' }); });
  await pg.route(/supabase|fonts\.(googleapis|gstatic)/, r => r.abort());
  await pg.route(/^http:\/\/game\.test\/(.*)$/, (r, req) => {
    const p = decodeURIComponent(new URL(req.url()).pathname).replace(/^\/+/, '') || 'index.html', f = path.join(ROOT, p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ path: f, contentType: TYPES[path.extname(f).slice(1)] || 'application/octet-stream' });
  });
  await pg.goto('http://game.test/index.html?test=1&net=local');
  await pg.waitForFunction(() => window.__map && window.__map.ready && window.__th, null, { timeout: 400000, polling: 1000 });
  const ev = (f, a) => pg.evaluate(f, a), wait = ms => pg.waitForTimeout(ms);
  const shot = async n => { if (!SHOTS) return; await wait(600); await pg.screenshot({ path: path.join(OUT, n + '.png') }); };
  const until = (f, a, ms = 60000) => pg.waitForFunction(f, a, { timeout: ms, polling: 100 }).then(() => true).catch(() => false);
  const fail = []; const ok = (c, m) => { if (!c) fail.push(m); console.log(c ? 'ok  ' : 'FAIL', m); };
  await ev(() => { const M = window.__map; try { M.closeCreator(); } catch (e) {} if (window.__cops) window.__cops.COP.noPop = true; });
  await wait(1500);
  const st = () => ev(() => { const T = window.__th, S = window.__map.S; return { foot: T.foot.on, car: S.car && S.car.id, hot: S.car && S.car.hot ? S.car.hot.k : null, out: S.garage.filter(c => c._out).length, th: !!S.th, own: !!T.TH.own, dump: !!T.TH.dump, heat: S.heat || 0, tgt: T.TH.tgt && T.TH.tgt.k, x: T.drv.x, z: T.drv.z }; });

  // ---------- 1) your own car, then a parked car on the street a block away ----------
  const P = await ev(() => {
    const T = window.__th, M = window.__map, S = M.S, f = T.foot;
    if (!f.on) M.getOut && M.getOut();
    S.car = M.newCar('dodge_charger_scat_pack_2015', '#1d2a44', 100); M.deliverCar();
    // a lone parked car (its own box) a little way off
    let best = null; for (const s of T.PK.spots) { const d = Math.hypot(s.x - f.x, s.z - f.z); if (d > 25 && d < 400 && (!best || d < best.d)) best = { s, d }; }
    const s = best.s; f.x = s.x + Math.cos(s.yaw) * 2.2; f.z = s.z - Math.sin(s.yaw) * 2.2; f.target = null;
    return { x: s.x, z: s.z, yaw: s.yaw, id: s.id, own: [f.park && f.park.x, f.park && f.park.z] };
  });
  console.log('spot', JSON.stringify(P));
  ok(await until(() => window.__th.TH.tgt && window.__th.TH.tgt.k === 'parked', null, 20000), 'standing by a parked car offers "Steal it"');
  ok(await ev(() => /Steal it/.test(document.getElementById('prompt').textContent) && !document.getElementById('prompt').hidden), 'the prompt says Steal it');
  await shot('st-01-prompt');
  await pg.keyboard.press('KeyT');
  await wait(1400); ok(await ev(() => !!window.__th.TH.work), 'breaking in takes a moment');
  await shot('st-02-hotwire');
  ok(await until(() => !window.__th.foot.on && window.__map.S.car && window.__map.S.car.hot, null, 15000), 'hotwired: you are in the car');
  let s1 = await st(); console.log(JSON.stringify(s1));
  ok(s1.hot === 'parked' && s1.out === 1 && s1.th && s1.own, 'the hot car is S.car, your own waits on the street (_out + model)');
  ok(await ev(p => window.__th.PK.spots.some(s => Math.abs(s.x - p.x) < 0.01 && Math.abs(s.z - p.z) < 0.01 && s.gone), P), 'the parked spot is empty');
  ok(await ev(() => !window.__map.S.garage.some(c => c.hot)), 'the hot car is not in the garage');
  await wait(1500); await shot('st-03-in-car');
  // drive it out of the spot
  const x0 = s1.x, z0 = s1.z;
  await ev(() => { const M = window.__moto; window.__in = { gas: 0.7, brake: 0, steer: 0, hb: 0 }; window.__drvIn = () => window.__in; M.tick(240, 1 / 60); window.__in.gas = 0; window.__in.brake = 1; M.tick(90, 1 / 60); window.__drvIn = null; });
  await wait(1000);
  s1 = await st(); const moved = Math.hypot(s1.x - x0, s1.z - z0); console.log('moved', moved.toFixed(1));
  ok(moved > 2.5, `drove it out of the parking spot (${moved.toFixed(1)} m)`);
  await shot('st-04-driving');

  // ---------- 2) back to your own car ----------
  await ev(() => { const M = window.__map; M.getOut(); });
  await wait(500);
  await ev(() => { const T = window.__th, f = T.foot, o = T.TH.own; f.x = o.x + 2.4 * Math.cos(o.yaw); f.z = o.z - 2.4 * Math.sin(o.yaw); f.target = null; });
  ok(await until(() => /Your car/.test(document.getElementById('prompt').textContent), null, 10000), 'next to your own car: "Your car · Get in"');
  await shot('st-05-own-car');
  await pg.keyboard.press('KeyE'); await wait(800);
  s1 = await st(); console.log(JSON.stringify(s1));
  ok(!s1.foot && !s1.hot && s1.car === 'dodge_charger_scat_pack_2015' && !s1.out && !s1.th && !s1.own && s1.dump, 'back in your own car, the hot one stays where you left it');

  // ---------- 3) carjack a regular ----------
  await ev(() => window.__map.getOut()); await wait(400);
  const J = await (async () => {
    for (let k = 0; k < 40; k++) {
      const r = await ev(() => { const H = window.__th.HOOD; const e = H.ents.find(e => !e.gone && !e.down && e.kind === 'reg' && e.inCar && !e.meet && !e.jk && e.g && e.carId); if (!e) return null; const f = window.__th.foot; f.x = e.x + Math.cos(e.yaw) * 2.2; f.z = e.z - Math.sin(e.yaw) * 2.2; f.target = null; return { id: e.id, car: e.carId, name: e.name }; });
      if (r) return r; await wait(1500);
    }
    return null;
  })();
  console.log('reg', JSON.stringify(J));
  ok(!!J, 'a regular driving nearby');
  if (J) {
    // walk up on it: the driver stops and waits for you (keep standing at the door while it brakes)
    await ev(id => { const e = window.__th.HOOD.ents.find(o => o.id === id); e._hold = setInterval(() => { if (!e.inCar) return clearInterval(e._hold); const f = window.__th.foot; f.x = e.x + Math.cos(e.yaw) * 2.2; f.z = e.z - Math.sin(e.yaw) * 2.2; }, 30); }, J.id);
    ok(await until(id => { const e = window.__th.HOOD.ents.find(o => o.id === id); return e && e.own === 'me' && e.sp < 0.5; }, J.id, 120000), 'the driver stops for you');
    ok(await until(() => window.__th.TH.tgt && window.__th.TH.tgt.k === 'jack', null, 60000), 'standing at the driver door offers "Carjack"');
    await shot('st-06-carjack-prompt');
    await ev(() => window.__th.start());
    await wait(300);
    s1 = await st(); console.log(JSON.stringify(s1));
    ok(s1.hot === 'jack' && !s1.foot, 'carjacked: you are driving their car');
    const V = await ev(id => { const e = window.__th.HOOD.ents.find(o => o.id === id); const J = window.__jail; return { inCar: e.inCar, jk: !!e.jk, mode: e.mode, inc: J ? [...J.JL.inc] : [] }; }, J.id);
    console.log(JSON.stringify(V));
    ok(!V.inCar && (V.jk || V.mode === 'fight'), 'the driver is out on the street');
    ok(V.inc.includes('carjack') || V.inc.includes('agg_rob'), 'carjacking charge on the incident');
    await ev(() => { const d = window.__th.drv; d.camYaw = d.yaw + 2.2; });
    await wait(1500); await shot('st-07-victim-runs');
  }

  // ---------- 4) reported, chop shop, VIN swap, jail ----------
  await ev(() => { window.__map.S.car.hot.repAt = Date.now() - 1; });
  await wait(800);
  s1 = await st(); ok(s1.heat >= 1 && await ev(() => window.__map.S.car.hot.rep === 1), 'reported stolen: plate on the hot sheet (heat)');
  const menu = await ev(() => { const m = window.__th.chop({ id: 'marchetti_salvage', name: 'Marchetti Salvage', type: 'chop' }); return m.rows.map(r => r.t); });
  console.log(JSON.stringify(menu));
  ok(menu[0] === 'Chop it for parts' && menu[1] === 'New VIN + plates, keep it', 'Marchetti Salvage offers chop or new VIN for a hot car');
  const keep = await ev(() => { const S = window.__map.S; S.cash = 1e6; const m = window.__th.chop({ id: 'marchetti_salvage', name: 'Marchetti Salvage', type: 'chop' }); m.rows[1].act(); return { hot: !!S.car.hot, out: S.garage.filter(c => c._out).length, inGarage: S.garage.length }; });
  ok(!keep.hot && keep.out === 0, 'new VIN: the car is yours for good');
  // steal one more then get booked in it
  await ev(() => { const S = window.__map.S; S.car.hot = { k: 'parked', at: Date.now(), rep: 1, repAt: 0 }; S.jail = Object.assign(S.jail || {}, { in: true, tow: true }); });
  await wait(500);
  const jl = await ev(() => { const S = window.__map.S; const r = { car: !!S.car, tow: S.jail.tow }; S.jail.in = false; return r; });
  ok(!jl.car && !jl.tow, 'booked in a stolen car: it goes back to its owner, no impound fee');
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 4).join(' | ') : ''));
  console.log(fail.length ? `\n${fail.length} FAILED` : '\nPASS');
  await b.close(); process.exit(fail.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
