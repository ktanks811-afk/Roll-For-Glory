// Cooling: thermostat, coolant, water pump, radiator cap as parts; where it runs/boils; live heat-soak power; Health tab Cooling box.
// Serve on :8765, S = folder with npm/node_modules/three. SHOTS=1 OUT=dir for screenshots.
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
  const HC = 'dodge_charger_srt_hellcat_widebody_2020';
  log(await ev(([SCAT]) => { const M = window.__map, CL = window.__cl, out = { test: 'parts + engine model' };
    const R = eb => { const c = window.__car(SCAT, eb); const L = CL.clOf(c); return `${M.carHp(c)} hp t0 ${L.t0} boil ${L.tb} coolK ${L.coolK.toFixed(2)} fanK ${L.fanK.toFixed(2)}`; };
    out.stock = R({}); out.t160 = R({ tstat: 't160' }); out.race = R({ clnt: 'race', capr: 'hp' }); out.waterless = R({ clnt: 'wl' }); out.epump = R({ wpump: 'elec' });
    out.pk = [25, 60, 71, 82, 90, 100, 110, 120].map(T => T + ':' + CL.clPk(T, null).toFixed(3)).join(' ') + ' | oil 150: ' + CL.clPk(90, 150).toFixed(3);
    out.catalog = ['tstat', 'clnt', 'wpump', 'capr'].map(k => k + ' ' + M.PCAT.PC.filter(x => x.cat === k).length).join(', ');
    return out; }, [SCAT]));
  log(await ev(([SCAT, HC]) => { const M = window.__map, CL = window.__cl, out = { test: 'full-throttle heat (highway / standing still)' };
    const f = r => r.t === Infinity ? 'holds ' + Math.round(r.Teq) : Math.round(r.t) + ' s';
    const run = (id, eb) => { const c = window.__car(id, eb), K = CL.clCalc(c); return `${M.carHp(c)} hp: hwy ${f(K.hwy)}, still ${f(K.still)}`; };
    const pkg = { cool: 'up', tstat: 't180', clnt: 'wet', wpump: 'elec', capr: 'hp' };
    out.scat = run(SCAT, {}); out.scatPkg = run(SCAT, pkg);
    out.hc = run(HC, {}); out.hcPulley = run(HC, { power: 'pulley' }); out.hcPkg = run(HC, Object.assign({ power: 'pulley' }, pkg));
    return out; }, [SCAT, HC]));
  // live: the same 2 s full-throttle pull on the real physics with the coolant held at 82 / 90 / 108 °C (ECU pulls timing when hot)
  log(await ev(([SCAT]) => { const M = window.__map, CL = window.__cl, out = { test: 'live pull, coolant held' };
    const run = T => { const c = window.__car(SCAT, {}); c.wr = { pist: 100, valv: 100, gask: 100, brg: 100, fi: 100, clutch: 100 }; const E = M.ENGT, P = M.carPerf(); M.physReset();
      const I = { gas: 1, brake: 0, steer: 0, hb: 0 }, h = 1 / 120; let x = 0, te = 0;
      for (let t = 0; t < 2; t += h) { E.id = c.id; E.T = T; c.engT = T; CL.step(h, c); E.T = T; M.physStep(I, P, h); x += Math.max(0, M.drv ? M.drv.v : 0) * h; te = Math.max(te, M.TIRE.vd.Te || 0); }
      return `pk ${E.pk.toFixed(3)} peak Te ${te.toFixed(0)} N·m, gask ${c.wr.gask.toFixed(2)}`; };
    out.c82 = run(82); out.c90 = run(90); out.c108 = run(108); out.c118 = run(118);
    return out; }, [SCAT]));
  // Health tab box
  log(await ev(([SCAT]) => { const M = window.__map, c = window.__car(SCAT, { tstat: 't180' }); c.engT = 84; M.ENGT.id = c.id; M.ENGT.T = 84; window.__bp.DMG.oilT = 98; M.ELAB.elOpen('health'); const box = document.querySelector('#englab .clbox');
    return { test: 'Health tab', box: !!box, text: box ? box.innerText.replace(/\s+/g, ' ').slice(0, 400) : '' }; }, [SCAT]));
  if (process.env.SHOTS) { await pg.evaluate(() => { const b = document.querySelector('#englab .clbox'); b.scrollIntoView(); }); await pg.waitForTimeout(400); await pg.screenshot({ path: OUT + '/cool-01-health.png', timeout: 120000 });
    await pg.evaluate(() => document.querySelector('#englab [data-clcat="clnt"]').click()); await pg.waitForTimeout(600); await pg.screenshot({ path: OUT + '/cool-02-parts.png', timeout: 120000 }); }
  log({ ERR: errs }); await b.close();
})();
