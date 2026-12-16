// Paint finishes (2026-12-16). Headless Chromium on the real game: serve the repo on PORT (default 8790), S = folder holding
// npm/node_modules/three (three@0.128.0), OUT = dir for screenshots. Pulls into a custom bay, opens Respray, previews every
// finish (and second colors), buys a few, checks the finish shader compiled, the car keeps it, and the online build carries it.
const { chromium } = require('playwright');
const PORT = process.env.PORT || 8790, S = process.env.S, OUT = process.env.OUT, PORT_ = !!process.env.PORTRAIT;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const pg = await b.newPage({ viewport: PORT_ ? { width: 390, height: 844 } : { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const errs = []; pg.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 600)));
  pg.on('console', m => { const t = m.text(); if ((m.type() === 'error' || /shader|paint finish/i.test(t)) && !/Failed to load resource|supabase/i.test(t)) errs.push('console ' + t.slice(0, 400)); });
  await pg.route(/cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/(.*)$/, (r, req) => { const p = req.url().split('three@0.128.0/')[1]; r.fulfill({ path: S + '/npm/node_modules/three/' + p, contentType: 'application/javascript' }); });
  await pg.route(/supabase/, r => r.fulfill({ body: 'export const createClient=()=>({channel:()=>({on(){return this},subscribe(){return this},send(){},track(){} }),from:()=>({select(){return this},eq(){return this},upsert:async()=>({}),insert:async()=>({}),then(f){f({data:[]})}}),auth:{getSession:async()=>({data:{}}),onAuthStateChange(){} } });', contentType: 'application/javascript' }));
  await pg.goto(`http://localhost:${PORT}/index.html?test=1`);
  await pg.waitForFunction(() => window.__map && window.__map.ready, null, { timeout: 300000, polling: 1000 });
  const ev = (f, a) => pg.evaluate(f, a), wait = ms => pg.waitForTimeout(ms), shot = async n => { if (OUT) await pg.screenshot({ path: `${OUT}/${PORT_ ? 'p-' : ''}${n}.png` }); };
  const CAR = process.env.CAR || 'dodge_charger_srt_hellcat_widebody_2020';
  const p = await ev(car => { const M = window.__map, K = window.__ks; try { M.closeCreator(); } catch (e) {} M.S.car = M.newCar(car); M.S.car.fuel = 100; M.S.cash = 500000; M.foot.on = false;
    const p = K.places().find(q => q.type === 'visual') || K.places().find(q => q.type === 'perf'); M.startDrive(p.x, p.z); return p.id; }, CAR);
  await wait(10000);
  await ev(id => { const K = window.__ks; K.ksOpen(K.places().find(q => q.id === id)); }, p);
  await pg.waitForFunction(() => window.__ks.KS.phase === 'menu', null, { timeout: 60000, polling: 300 }); await wait(1500);
  await ev(() => { const K = window.__ks, i = K.KS.rows.findIndex(r => r.t === 'Respray'); K.ksSelect(i); K.ksActivate(); }); await wait(1500);
  const res = {};
  const look = async (fin, colorT, twoT) => {
    await ev(([f, ct, tt]) => { const K = window.__ks, PF = window.__pf.PFN; let i = K.KS.rows.findIndex(r => r.t === PF[f].n); K.ksSelect(i); K.ksActivate();
      if (tt) { i = K.KS.rows.findIndex(r => r.t.endsWith(tt)); K.ksSelect(i); K.ksActivate(); }
      i = K.KS.rows.findIndex(r => r.fx && (ct ? r.t === ct : true)); K.ksSelect(i); }, [fin, colorT, twoT]);
    await wait(2500); await shot(`pf-${fin}${twoT ? '-' + twoT.replace(/\W+/g, '') : ''}`);
    res[fin] = await ev(() => { const K = window.__ks, m = K.KS.model, P = m.userData.paint, U = window.__pf.U(P); return { prev: [K.KS.P.fin, K.KS.P.color, K.KS.P.fc2], id: U && U.pfId.value, mr: [P.metalness, P.roughness, P.clearcoat], row: K.KS.rows[K.KS.sel].t }; });
  };
  await look('metallic', 'Candy red');
  await look('pearl', null, 'White pearl');
  await look('candy', 'Candy apple red');
  await look('flake', null, 'Gold flake');
  await look('chameleon', null, 'to Green');
  await look('satin');
  await look('matte');
  await look('chrome', 'Gold chrome');
  // buy chameleon to purple on the car
  await ev(() => { const K = window.__ks, PF = window.__pf.PFN; let i = K.KS.rows.findIndex(r => r.t === PF.chameleon.n); K.ksSelect(i); K.ksActivate(); i = K.KS.rows.findIndex(r => r.t.endsWith('to Purple')); K.ksSelect(i); K.ksActivate(); i = K.KS.rows.findIndex(r => r.fx); K.ksSelect(i); K.ksActivate(); });
  await wait(1500);
  const bought = await ev(() => { const c = window.__map.S.car; return { fin: c.fin, fc2: c.fc2, color: c.color, matte: c.matte, home: (window.__ks.KS.rows.find(r => r.t === 'Respray') || {}).s }; });
  const net = await ev(() => { const F = window.__fit, b = F.myBuild(); return { pf: b.pf, back: (({ fin, fc2, matte }) => ({ fin, fc2, matte }))(F.cleanBuild(JSON.parse(JSON.stringify(b)))), bad: F.cleanBuild({ pf: ['lava', 'x'] }).fin }; });
  console.log(JSON.stringify({ res, bought, net }, null, 1));
  console.log('errors', errs.length ? errs : 'none');
  const ok = Object.keys(res).length === 8 && bought.fin === 'chameleon' && bought.fc2 === '#6a2cff' && net.pf && net.pf[0] === 'chameleon' && net.back.fin === 'chameleon' && !net.bad && res.chrome.mr[0] === 1 && res.candy.id === 3 && !errs.length;
  console.log(ok ? 'PASS' : 'FAIL'); await b.close(); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
