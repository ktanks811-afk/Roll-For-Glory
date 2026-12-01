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
  const HELL = 'dodge_charger_srt_hellcat_widebody_2020', CIV = 'kia_stinger_gt2_2022', TRK = 'ford_f_150_regular_cab_2021';
  log(await ev(([SCAT, HELL, BOX, Z06, CIV, TRK]) => { const M = window.__map, F = window.__fe, out = { test: 'mpg estimates (city / hwy, WOT gal/hr)' };
    const run = (id, eb, tune) => { const c = window.__car(id, eb); if (tune) c.tune = Object.assign({}, c.tune || {}, tune); const e = F.feEst(c, null); return e ? `${e.city}/${e.hwy} mpg, WOT ${e.wot} gph (${M.carHp(c)} hp)` : 'n/a'; };
    out.scat = run(SCAT); { const c = window.__car(SCAT, {}), R = M.engOf(c); out.e85vsGas = (F.feRate(R, 2e5, 5000, 3e5, 'e85') / F.feRate(R, 2e5, 5000, 3e5, '93')).toFixed(2) + 'x fuel on E85'; } out.hellcat = run(HELL); out.box = run(BOX); out.z06 = run(Z06); out.civic = run(CIV); out.f150 = run(TRK);
    out.scatBuilt = run(SCAT, { cam: 's2', heads: 'cnc', springs: 'up', power: 'turbo1', gap: 'g025' });
    return out; }, [SCAT, HELL, BOX, Z06, CIV, TRK]));
  log(await ev(([SCAT]) => { const M = window.__map, CL = window.__cl, F = window.__fe, out = { test: 'live burn' };
    const run = (secs, gasF) => { const c = window.__car(SCAT, {}); c.fuel = 1; c.wr = { pist: 100, valv: 100, gask: 100, brg: 100, fi: 100, clutch: 100 }; const E = M.ENGT, P = M.carPerf(); M.physReset(); F.FE.id = null;
      const h = 1 / 60; for (let t = 0; t < secs; t += h) { const v = M.drvS() ? M.drvS().v : 0; const I = { gas: gasF(t, v), brake: 0, steer: 0, hb: 0 }; E.id = c.id; E.T = 90; CL.step(h, c); M.physStep(I, P, h); }
      return `${F.FE.mi.toFixed(2)} mi, ${F.FE.gal.toFixed(3)} gal, ${(F.FE.mi / Math.max(1e-6, F.FE.gal)).toFixed(1)} mpg, tank ${(c.fuel * 100).toFixed(1)}%`; };
    out.wot10s = run(10, () => 1);
    out.cruise60 = run(90, (t, v) => clampG(v < 26.8 ? (26.8 - v) * 0.4 + 0.12 : 0.1));
    function clampG(x) { return Math.max(0, Math.min(1, x)); }
    return out; }, [SCAT]));
  log(await ev(([SCAT]) => { const M = window.__map; const c = window.__car(SCAT, {}); M.ELAB.elOpen('build'); const bx = document.querySelector('#englab .febox');
    const t0 = bx ? bx.innerText.replace(/\s+/g, ' ') : 'missing'; M.ELAB.LAB.draft.power = 'turbo1'; M.ELAB.LAB.draft.gap = 'g025'; M.ELAB.elGo('build'); const b2 = document.querySelector('#englab .febox');
    return { test: 'Build tab', stock: t0, draftTurbo: b2 ? b2.innerText.replace(/\s+/g, ' ') : '' }; }, [SCAT]));
  if (process.env.SHOTS) { await pg.evaluate(() => { const el = document.querySelector('#englab'), bx = el.querySelector('.febox'); el.scrollTop = bx.offsetTop - 150; }); await pg.waitForTimeout(400); await pg.screenshot({ path: OUT + '/fe-01-build.png', timeout: 120000 }); }
  log({ ERR: errs }); await b.close();
})();
