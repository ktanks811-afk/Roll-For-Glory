// Build history: every install, pro build and swap goes in the car build book (c.ebH); Build tab chart + cost per hp.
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
  log(await ev(([SCAT]) => { const M = window.__map, L = M.ELAB, out = { test: 'installs + pro build' }; const c = window.__car(SCAT, {}); c.ebH = [];
    L.elOpen('build'); const inst = d => { M.LAB.draft = Object.assign(JSON.parse(JSON.stringify(c.eb || {})), d); L.elInstall(); };
    inst({ intake: 'cai' }); inst({ hdr: 'longtube' }); inst({ tstat: 't180', clnt: 'wet' }); inst({ mx: { ob: 0.03, f: { bal: 1 } } });
    const X = M.PRO, pl = X.proPlan(c, X.PRO_SHOPS.big_d_customs, 'strip'), j = { shop: 'big_d_customs', pk: 'strip', car: c, plan: pl, roll: X.proRoll(X.PRO_SHOPS.big_d_customs, 2), hp0: M.carHp(c), paid: pl.price }; X.proFinish(j);
    out.history = (c.ebH || []).map(x => x.k + ' d' + x.d + ' ' + x.a + '->' + x.b + ' cost ' + x['$'] + ': ' + x.w).reverse();
    out.factory = window.__eh.ehFactory(c); out.now = M.carHp(c);
    L.elOpen('build'); const box = document.querySelector('#englab .ehbox'); out.box = box ? box.innerText.replace(/\s+/g, ' ').slice(0, 300) : 'none'; return out; }, [SCAT]));
  if (process.env.SHOTS) { await pg.evaluate(() => document.querySelector('#englab .ehbox').scrollIntoView()); await pg.waitForTimeout(400); await pg.screenshot({ path: OUT + '/eh-01-history.png', timeout: 120000 }); }
  log({ ERR: errs }); await b.close();
})();
