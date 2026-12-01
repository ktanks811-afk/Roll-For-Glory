// Oiling: oil grades and pans as parts (friction in the engine model, protection in the wear model) + oil starvation
// in long hard corners / stops with a wet sump. Serve on :8765, S = folder with npm/node_modules/three.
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
  log(await ev(([SCAT, Z06]) => { const M = window.__map, out = { test: 'oil + pans on the engine model' };
    const R = eb => { const c = window.__car(SCAT, eb); return M.carHp(c) + ' hp'; };
    out.stock = R({}); out.thin = R({ oilg: 'thin' }); out.thick = R({ oilg: 'thick' }); out.tray = R({ sump: 'tray' }); out.dry = R({ sump: 'dry' }); out['dry + thin'] = R({ sump: 'dry', oilg: 'thin' });
    out.z06 = M.carHp(window.__car(Z06)) + ' hp';
    out.catalog = ['oilg', 'sump'].map(k => k + ' ' + M.PCAT.PC.filter(x => x.cat === k).length).join(', ');
    return out; }, [SCAT, Z06]));
  // starvation: hold 1.1 g sideways for 5 s at speed (simulated through osStep), wet vs baffled vs dry vs a factory dry sump
  log(await ev(([BOX, SCAT, Z06]) => { const M = window.__map, OS = window.__os, BI = window.__bi, out = { test: 'oil starvation, 5 s at 1.1 g' };
    const run = (id, eb) => { const c = window.__car(id, eb); c.wr = { pist: 100, valv: 100, gask: 100, brg: 100, fi: 100, clutch: 100 }; const T = BI.TIRE, P = M.carPerf ? M.carPerf() : null;
      window.__bp.ctx(c); const R = M.engOf(c); T.vd = { we: 0.6 * R.red / (30 / Math.PI) }; let ang = 0; const v = 30, w = 1.1 * 9.81 / v; OS.OS.vx = v; OS.OS.vz = 0; OS.OS.ax = 0; OS.OS.t = 0; OS.OS.warnT = 0;
      for (let t = 0; t < 5; t += 1 / 120) { ang += w / 120; T.vx = v * Math.cos(ang); T.vz = v * Math.sin(ang); window.__bp.ctx(c); OS.osStep(1 / 120); }
      return `brg ${c.wr.brg.toFixed(2)}% starv ${window.__bp.DMG.ctx.starv} warn ${c.osN || 0}`; };
    out.boxWet = run(BOX, {}); out.scatStock = run(SCAT, {}); out.scatBaffle = run(SCAT, { sump: 'baffle' }); out.scatAccu = run(SCAT, { sump: 'accu' }); out.scatDry = run(SCAT, { sump: 'dry' }); out.z06Factory = run(Z06, {});
    return out; }, [BOX, SCAT, Z06]));
  log({ ERR: errs }); await b.close();
})();
