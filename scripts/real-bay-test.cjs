// Real engine bays (2026-12-01). Headless Chromium on the real game, served through Playwright routes. S = folder holding
// npm/node_modules/three (three@0.128.0), OUT=dir saves screenshots, CARS=comma list. Drives each car into a custom bay, opens the
// Workshop (hood up), and checks the real motor replaced the baked one, how long it took, and that the street car pops its hood too.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const S = process.env.S, OUT = process.env.OUT, ROOT = path.join(__dirname, '..');
const CARS = (process.env.CARS || 'dodge_challenger_rt_scat_pack_widebody_2019,chevrolet_camaro_ss_2016').split(',');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const pg = await b.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const errs = []; pg.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 600)));
  pg.on('console', m => { if ((m.type() === 'error' && !/Failed to load resource|supabase/i.test(m.text())) || /real bay/.test(m.text())) errs.push('console ' + m.text().slice(0, 300)); });
  await pg.route(/cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/(.*)$/, (r, req) => r.fulfill({ path: S + '/npm/node_modules/three/' + req.url().split('three@0.128.0/')[1], contentType: 'application/javascript' }));
  await pg.route(/supabase/, r => r.fulfill({ body: 'export const createClient=()=>({channel:()=>({on(){return this},subscribe(){return this},send(){},track(){} }),from:()=>({select(){return this},eq(){return this},upsert:async()=>({}),insert:async()=>({}),then(f){f({data:[]})}}),rpc:async()=>({}),auth:{getSession:async()=>({data:{}}),onAuthStateChange(){} } });', contentType: 'application/javascript' }));
  await pg.route(/^http:\/\/game\//, (r, req) => { const u = decodeURIComponent(new URL(req.url()).pathname), f = path.join(ROOT, u === '/' ? 'index.html' : u);
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ path: f, contentType: /\.html$/.test(f) ? 'text/html' : /\.js$/.test(f) ? 'application/javascript' : /\.json$/.test(f) ? 'application/json' : /\.png$/.test(f) ? 'image/png' : /\.mp3$/.test(f) ? 'audio/mpeg' : 'application/octet-stream' }); });
  await pg.goto('http://game/index.html?test=1');
  await pg.waitForFunction(() => window.__map && window.__map.ready, null, { timeout: 300000, polling: 1000 });
  const ev = (f, a) => pg.evaluate(f, a), wait = ms => pg.waitForTimeout(ms), R = {};
  for (const car of CARS) {
    const r = R[car] = {};
    await ev(car => { const M = window.__map, K = window.__ks; try { M.closeCreator(); } catch (e) {} try { K.ksLeave && K.KS.model && K.ksLeave(); } catch (e) {} M.S.car = M.newCar(car); M.S.car.color = '#8a1f2a'; M.S.car.fuel = 100; M.S.cash = 500000; M.foot.on = false;
      const p = K.places().find(q => q.type === 'visual'); M.startDrive(p.x, p.z); window.__p = p; }, car);
    await wait(9000);
    await ev(() => window.__ks.ksOpen(window.__p)); await pg.waitForFunction(() => window.__ks.KS.model, null, { timeout: 120000, polling: 500 });
    await ev(() => window.__ks.ksSkip()); await wait(2500);
    const b0 = await ev(() => window.__rb.RB.built);
    await ev(() => { const K = window.__ks, i = K.KS.rows.findIndex(x => x.t.includes('Workshop')); K.ksSelect(i); }); await wait(4500);
    r.bay = await ev(b0 => { const K = window.__ks.KS, U = K.model.userData; return { built: window.__rb.RB.built - b0, ms: Math.round(window.__rb.RB.ms), on: U.rbOn || '', eng: (U.rbE || []).length, bay: (U.rbM || []).length, hid: (U.rbHid || []).length, hood: U.panels.hood.t }; }, b0);
    if (OUT) await pg.screenshot({ path: `${OUT}/${car.split('_').slice(0, 2).join('_')}-bay.png` });
    // Engine Lab bolt-ons show on the real motor: long tubes + cold air intake
    await ev(() => { const c = window.__map.S.car; c.eb = Object.assign({}, c.eb, { hdr: 'longtube', intake: 'cai' }); window.__rb.applyLook(window.__ks.KS.model, c); });
    await wait(2500); r.mod = await ev(() => { const U = window.__ks.KS.model.userData; return { key: U.rbKey, eng: (U.rbE || []).length }; });
    if (OUT) await pg.screenshot({ path: `${OUT}/${car.split('_').slice(0, 2).join('_')}-bay-mod.png` });
    await ev(() => { const K = window.__ks; K.ksBack && K.ksBack(); K.ksLeave(); }); await wait(4000);
  }
  // the car you drive: hood button on the street
  R.street = await ev(() => { const M = window.__map, m = M.carObj() && M.carObj().userData.model; if (!m) return { none: 1 }; window.__rb.setPanels(m, 'hood', true); return { ok: 1 }; }).catch(e => ({ err: String(e) }));
  await wait(3500); R.street.on = await ev(() => { const M = window.__map, m = M.carObj() && M.carObj().userData.model; return m ? m.userData.rbOn || '' : ''; }).catch(e => String(e));
  console.log(JSON.stringify(R, null, 1)); console.log('errors', errs.length ? errs : 'none');
  await b.close();
})();
