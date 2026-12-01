// Heat soak (stage 20): idling soaks the intake, driving clears it; power, knock, datalog IAT, Build tab box.
// Serve on :8765, S = folder with npm/node_modules/three.
const { chromium } = require('playwright');
const S = process.env.S, OUT = process.env.OUT || '.';
const SCAT = 'dodge_charger_scat_pack_2015', BOX = 'chevrolet_caprice_classic_box_chevy_1986', Z06 = 'chevrolet_corvette_z06_c7_2019';
const log = o => console.log(JSON.stringify(o));
(async () => {
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: process.env.SHOTS ? 2 : 1 });
  const errs = []; pg.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 600)));
  await pg.route(/cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/(.*)$/, (r, req) => { const p = req.url().split('three@0.128.0/')[1]; r.fulfill({ path: S + '/npm/node_modules/three/' + p, contentType: 'application/javascript' }); });
  await pg.route(/supabase/, r => r.fulfill({ body: 'export const createClient=()=>({channel:()=>({on(){return this},subscribe(){return this},send(){},track(){} }),from:()=>({select(){return this},eq(){return this},single(){return Promise.resolve({})},upsert(){return Promise.resolve({})},insert(){return Promise.resolve({})}}),auth:{getSession:()=>Promise.resolve({data:{}})}})', contentType: 'application/javascript' }));
  await pg.goto('http://localhost:8765/index.html?test=1');
  await pg.waitForFunction(() => window.__map && window.__map.ready, null, { timeout: 180000 });
  const ev = (f, a) => pg.evaluate(f, a);
  await ev(() => { const M = window.__map; M.S.cash = 1e7; M.S.dmgOff = false; try { M.closeCreator(); } catch (e) {} window.__car = (id, eb) => { M.S.cash = 1e7; const c = M.newCar(id); c.fuel = 100; c.eb = Object.assign({}, eb || {}); M.S.car = c; return c; }; });
  const HELL = 'dodge_charger_srt_hellcat_widebody_2020';
  log(await ev(([SCAT, HELL, BOX]) => { const M = window.__map, H = window.__soak, out = { test: "soak at a light, then drive" };
    const run = (id, eb) => { const c = window.__car(id, eb); H.SOAK.id = null; const hp = M.carHp(c), row = [];
      for (let s = 1; s <= 180; s++) { H.soakStep(1, c, true, 0); if (s === 30 || s === 90 || s === 180) row.push(`${s}s idle +${H.SOAK.t.toFixed(1)}C -${Math.round(hp * (1 - H.SOAK.k))}hp`); }
      for (let s = 1; s <= 30; s++) { H.soakStep(1, c, true, 27); if (s === 10 || s === 30) row.push(`${s}s @60 +${H.SOAK.t.toFixed(1)}C -${Math.round(hp * (1 - H.SOAK.k))}hp`); }
      return `${hp} hp | ` + row.join(' | '); };
    out.scat = run(SCAT, {}); out.scatCAI = run(SCAT, { intake: 'cai' }); out.scatTurbo = run(SCAT, { power: 'turbo1' }); out.hellcat = run(HELL, {}); out.caprice = run(BOX, {});
    return out; }, [SCAT, HELL, BOX]));
  log(await ev(([SCAT]) => { const M = window.__map, H = window.__soak, C = window.__cl, out = { test: 'live: ENGT.ak carries it' }; const c = window.__car(SCAT, {}); H.SOAK.id = null;
    window.__bi.TIRE.vx = 0; window.__bi.TIRE.vz = 0; C.step(0.5, c); const a0 = C.ENGT.ak; for (let i = 0; i < 240; i++) C.step(0.5, c); out.akCold = a0.toFixed(4); out.akSoaked = C.ENGT.ak.toFixed(4); out.soak = H.SOAK.t.toFixed(1);
    window.__bi.TIRE.vx = 27; for (let i = 0; i < 60; i++) C.step(0.5, c); out.akAfterDrive = C.ENGT.ak.toFixed(4); window.__bi.TIRE.vx = 0;
    out.iatSoaked = (() => { H.SOAK.t = 20; return Math.round(H.soakIat(c)); })(); H.SOAK.t = 0; out.iatClear = Math.round(H.soakIat(c)); return out; }, [SCAT]));
  log(await ev(([SCAT]) => { const M = window.__map, X = window.__ea, K = window.__kn, H = window.__soak, out = { test: 'knock off the light (87 in a Scat)' };
    const c = window.__car(SCAT, {}); c.tune = Object.assign({}, c.tune || {}, { fuel: '87' }); H.SOAK.id = c.id; const cfg = X.eaCfgOf(c), St = { hot: 0, dfcoT: 0, lastThr: 0, spool: 0, vk: null };
    const k = t => { H.SOAK.t = t; let v = 0; for (let i = 0; i < 5; i++) v = K.ea(1 / 60, cfg, { rpm: 5000, thr: 1, psi: 0, boost: 1 }, St).p.knk; return v.toFixed(3); };
    out.clear = k(0); out.soaked = k(22); H.SOAK.t = 0; return out; }, [SCAT]));
  log(await ev(([SCAT]) => { const M = window.__map, H = window.__soak; const c = window.__car(SCAT, {}); H.SOAK.id = c.id; H.SOAK.t = 18; H.SOAK.k = H.soakK(18, H.soakInfo(c)); M.ELAB.elOpen('build');
    const bx = document.querySelector('#englab .soakbox'); return { test: 'Build tab', box: bx ? bx.innerText.replace(/\s+/g, ' ') : 'missing' }; }, [SCAT]));
  if (process.env.SHOTS) { await pg.evaluate(() => { const el = document.querySelector('#englab'), bx = el.querySelector('.soakbox'); el.scrollTop = bx.offsetTop - 150; }); await pg.waitForTimeout(400); await pg.screenshot({ path: OUT + '/hs-01-build.png', timeout: 120000 }); }
  log({ ERR: errs }); await b.close();
})();
