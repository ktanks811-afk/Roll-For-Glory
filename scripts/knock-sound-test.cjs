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
  const HELL = 'dodge_charger_srt_hellcat_widebody_2020';
  log(await ev(([SCAT, HELL]) => { const M = window.__map, X = window.__ea, K = window.__kn, MW = X.MWGenFactory(), out = { test: 'pings per 2 s at full throttle' };
    const run = (id, eb, fuel, rpm) => { const c = M.newCar(id); c.eb = eb; c.tune = Object.assign({}, c.tune || {}, { fuel }); M.S.car = c; const cfg = X.eaCfgOf(c), g = new MW(44100); g.config(cfg.gen); g.mode = 'run'; const St = { hot: 0, dfcoT: 0, lastThr: 0, spool: 0, vk: null };
      const L = new Float32Array(735); let knk = 0;
      for (let i = 0; i < 120; i++) { const P = K.ea(1 / 60, cfg, { rpm, thr: 1, psi: cfg.R.psi || 0, boost: 1 }, St); knk = P.p.knk; g.set(P.p); if (!i) g.ws = g.w = rpm * Math.PI / 30; g.process(L, L.slice(), L.slice(), 735); }
      return `knk ${knk.toFixed(2)}, ${g.stat.knk || 0} pings, ${M.carHp(c)} hp`; };
    out.scat93 = run(SCAT, {}, '93', 5000); out.scat87 = run(SCAT, {}, '87', 5000); out.scat87low = run(SCAT, {}, '87', 3000);
    out.hell93 = run(HELL, {}, '93', 5000); out.hell87 = run(HELL, {}, '87', 5000); out.hellPulley91 = run(HELL, { power: 'pulley' }, '91', 5000);
    return out; }, [SCAT, HELL]));
  log(await ev(([SCAT]) => { const M = window.__map; const c = window.__car(SCAT, {}); c.tune = { fuel: '87' }; M.ELAB.elOpen('build'); const n = document.querySelector('#englab [data-fuel]').parentElement.innerText.replace(/\s+/g, ' '); return { test: 'Build tab fuel row', row: n.slice(0, 260) }; }, [SCAT]));
  log({ ERR: errs }); await b.close();
})();
