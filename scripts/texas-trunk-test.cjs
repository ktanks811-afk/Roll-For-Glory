// Texas trunks (2026-12-07, Kimari: "Let's make trunks very customizable like the Texas style"). Headless Chromium on the real game.
// Serve the repo on PORT (default 8790) and set S to a folder holding npm/node_modules/three (three@0.128.0). OUT=dir saves screenshots.
// CAR= picks the car (default the box Chevy). Pulls into a paint shop, opens Texas trunk, buys the pop trunk motor, a candy liner,
// Old English lettering, two screens, chase LEDs, the speaker wall, rings and plexi, a fifth wheel; checks the lid stands up past
// stock, the display, wall and wheel are on the model, the build round-trips online, weight is added, and nothing threw.
const { chromium } = require('playwright');
const PORT = process.env.PORT || 8790, S = process.env.S, OUT = process.env.OUT, CAR = process.env.CAR || 'chevrolet_caprice_classic_box_chevy_1986';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const pg = await b.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const errs = [], fail = [], ok = (c, m) => { if (!c) fail.push(m); console.log(c ? 'ok  ' : 'FAIL', m); };
  pg.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 600)));
  pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|supabase/i.test(m.text())) errs.push('console ' + m.text().slice(0, 300)); });
  await pg.route(/cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/(.*)$/, (r, req) => { const p = req.url().split('three@0.128.0/')[1]; r.fulfill({ path: S + '/npm/node_modules/three/' + p, contentType: 'application/javascript' }); });
  await pg.route(/supabase/, r => r.fulfill({ body: 'export const createClient=()=>({channel:()=>({on(){return this},subscribe(){return this},send(){},track(){} }),from:()=>({select(){return this},eq(){return this},upsert:async()=>({}),insert:async()=>({}),then(f){f({data:[]})}}),auth:{getSession:async()=>({data:{}}),onAuthStateChange(){} } });', contentType: 'application/javascript' }));
  await pg.goto(`http://localhost:${PORT}/index.html?test=1`);
  await pg.waitForFunction(() => window.__map && window.__map.ready, null, { timeout: 300000, polling: 1000 });
  const ev = (f, a) => pg.evaluate(f, a), wait = ms => pg.waitForTimeout(ms), shot = async n => { if (OUT) await pg.screenshot({ path: `${OUT}/${n}.png` }); };
  const p = await ev(car => { const M = window.__map, K = window.__ks; try { M.closeCreator(); } catch (e) {} M.S.car = M.newCar(car); M.S.car.fuel = 100; M.S.cash = 5e6; M.foot.on = false; M.S.car.audio = { subs: '4x12', doors: 'comp' };
    const p = K.places().find(q => q.type === 'visual'); M.startDrive(p.x, p.z); return p.id; }, CAR);
  await wait(6000);
  const kg0 = await ev(() => window.__px.kg(window.__map.S.car));
  ok(await ev(id => { const K = window.__ks; return K.ksOpen(K.places().find(q => q.id === id)); }, p), 'pulled into the bay');
  await pg.waitForFunction(() => window.__ks.KS.model, null, { timeout: 60000, polling: 300 });
  await ev(() => window.__ks.ksSkip()); await wait(1500);
  const row = async t => { const r = await ev(t => { const K = window.__ks, i = K.KS.rows.findIndex(r => r.t.startsWith(t)); if (i < 0) return 'no row ' + t + ': ' + K.KS.rows.map(r => r.t).join(' | '); K.ksSelect(i); K.ksActivate(); return ''; }, t); if (r) fail.push(r), console.log('FAIL', r); await wait(600); };
  const back = () => ev(() => window.__ks.ksBack());
  await row('Texas trunk'); await wait(1500); await shot('01-page');
  await row('Pop trunk motor'); await wait(3000);
  await row('Lid liner'); await row('Candy paint · Candy purple'); await back();
  await row('Neon lettering'); await row('"MURDA WORTH"'); await row('Neon: Ice blue'); await back();
  await row('Screens'); await row('2 screens'); await back();
  await row('LED lights'); await row('Royal purple'); await row('Pattern: Chase'); await back();
  await row('Speaker wall'); await row('Custom speaker wall'); await row('LED speaker'); await row('Etched'); await back();
  await row('Fifth wheel'); await row('Wire wheel'); await back();
  await wait(3000); await shot('02-full');
  const st = await ev(id => { const M = window.__map, m = window.__ks.KS.model, Z = m.userData.tk, F = window.__tk.tkFit(id), b = window.__px.myBuild(), o = window.__px.cleanBuild(JSON.parse(JSON.stringify(b)));
    return { trk: M.S.car.trk, open: Z && -Z.panel.open, pop: F.lid && F.lid.pop, stock: F.lid && F.lid.stock, lid: Z && Z.lidOnly.length, inn: Z && Z.inOnly.length, scr: Z && Z.scr.length, fw: Z && Z.meshes.some(x => x.castShadow), rt: JSON.stringify(o.trk) === JSON.stringify(window.__tk.tkOpts(M.S.car)), kg: window.__px.kg(M.S.car) }; }, CAR);
  console.log(JSON.stringify(st));
  ok(st.trk && st.trk.pop && st.trk.lin === 'cnd' && st.trk.txt === 'MURDA WORTH' && st.trk.sc === 2 && st.trk.led && st.trk.lp === 'chs' && st.trk.wall && st.trk.rng && st.trk.plx && st.trk.fw === 'wire', 'everything bought is saved on the car');
  ok(st.open > st.stock + 0.2, `the pop trunk stands up past stock (${st.open && st.open.toFixed(2)} vs ${st.stock})`);
  ok(st.lid >= 6 && st.scr === 2, 'liner, display, lettering, LEDs and two screens on the lid');
  ok(st.inn >= 4, 'speaker wall, rings and plexi in the trunk');
  ok(st.fw, 'fifth wheel on the bumper');
  ok(st.rt, 'trunk rides on the online build');
  ok(st.kg > kg0 + 40, `weight added (${kg0} -> ${st.kg} kg)`);
  // strip it: everything comes off the model
  await row('Strip the trunk'); await wait(800);
  const off = await ev(() => ({ trk: window.__map.S.car.trk, tk: !!window.__ks.KS.model.userData.tk, open: window.__ks.KS.model.userData.panels.trunk.open }));
  ok(!off.trk && !off.tk && Math.abs(off.open + 1.15) < 0.01, 'strip the trunk puts it back to stock ' + JSON.stringify(off));
  console.log(fail.length ? 'FAIL ' + fail.length : 'PASS', 'ERR', errs.join('\n').slice(0, 2000) || 'none'); await b.close(); process.exit(fail.length || errs.length ? 1 : 0);
})();
