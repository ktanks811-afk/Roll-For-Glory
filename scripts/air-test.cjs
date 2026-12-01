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
  log(await ev(() => { const A = window.__air, out = { test: 'air by city and time' };
    for (const id in A.AIR_LOC) out[id] = ['day', 'night'].map(t => { const a = A.airCalc(id, t, 0); return `${t} ${a.F}F ${a.rh}% DA ${a.da} k ${a.k.toFixed(3)}`; }).join(' | ');
    const r = A.airCalc('tx', 'day', 1); out.txRain = `${r.F}F ${r.rh}% DA ${r.da} k ${r.k.toFixed(3)}`; return out; }));
  log(await ev(([SCAT]) => { const M = window.__map, CL = window.__cl, A = window.__air, out = { test: 'live pull by city (2 s, Scat NA vs Scat single turbo)' };
    const run = (eb, id) => { A.AIR.force = id; A.AIR.cur = null; const c = window.__car(SCAT, eb); c.wr = { pist: 100, valv: 100, gask: 100, brg: 100, fi: 100, clutch: 100 }; const E = M.ENGT, P = M.carPerf(); M.physReset();
      const I = { gas: 1, brake: 0, steer: 0, hb: 0 }, h = 1 / 120; let x = 0, te = 0;
      for (let t = 0; t < 2; t += h) { E.id = c.id; E.T = 90; c.engT = 90; CL.step(h, c); M.physStep(I, P, h); x += Math.max(0, M.drv ? M.drv.v : 0) * h; te = Math.max(te, M.TIRE.vd.Te || 0); }
      return `ak ${E.ak.toFixed(3)} peak Te ${te.toFixed(0)}, ${x.toFixed(1)} m`; };
    for (const id of ['tx', 'co', 'fl']) { out['na_' + id] = run({}, id); out['turbo_' + id] = run({ power: 'turbo1', gap: 'g025' }, id); }
    A.AIR.force = null; return out; }, [SCAT]));
  log(await ev(([SCAT]) => { const M = window.__map, A = window.__air; A.AIR.force = 'co'; const c = window.__car(SCAT, {}); M.ELAB.elOpen('build'); const bx = document.querySelector('#englab .airbox');
    return { test: 'Build tab (Denver)', text: bx ? bx.innerText.replace(/\s+/g, ' ') : 'missing' }; }, [SCAT]));
  if (process.env.SHOTS) { await pg.evaluate(() => { const el = document.querySelector('#englab'), bx = el.querySelector('.airbox'); el.scrollTop = bx.offsetTop - 150; }); await pg.waitForTimeout(400); await pg.screenshot({ path: OUT + '/air-01-denver.png', timeout: 120000 }); }
  log({ ERR: errs }); await b.close();
})();
