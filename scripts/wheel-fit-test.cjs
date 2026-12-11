// Wheel fitment (2026-12-11): rim size / tire height / tire width sliders and front/rear axle width in the custom bay.
// Headless Chromium on the real game. Serve the repo on PORT (default 8790); S = folder holding npm/node_modules/three
// (three@0.128.0). OUT=dir saves screenshots. CAR= car id (default the 2015 Charger Scat Pack). Puts a drag pack on
// (big rears, skinny fronts), opens the bay's Wheel fitment page, checks the fit check finds the tire in the fender,
// slides the sizes, runs Auto fit, buys it, and checks the physics, the street model and the online build all follow.
const { chromium } = require('playwright');
const PORT = process.env.PORT || 8790, S = process.env.S, OUT = process.env.OUT, PORT_ = !!process.env.PORTRAIT;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const pg = await b.newPage({ viewport: PORT_ ? { width: 390, height: 844 } : { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const errs = []; pg.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 600)));
  pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|supabase/i.test(m.text())) errs.push('console ' + m.text().slice(0, 300)); if (/fit check|parts brakes/.test(m.text())) errs.push('warn ' + m.text().slice(0, 300)); });
  await pg.route(/cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/(.*)$/, (r, req) => { const p = req.url().split('three@0.128.0/')[1]; r.fulfill({ path: S + '/npm/node_modules/three/' + p, contentType: 'application/javascript' }); });
  await pg.route(/supabase/, r => r.fulfill({ body: 'export const createClient=()=>({channel:()=>({on(){return this},subscribe(){return this},send(){},track(){} }),from:()=>({select(){return this},eq(){return this},upsert:async()=>({}),insert:async()=>({}),then(f){f({data:[]})}}),auth:{getSession:async()=>({data:{}}),onAuthStateChange(){} } });', contentType: 'application/javascript' }));
  await pg.goto(`http://localhost:${PORT}/index.html?test=1`);
  await pg.waitForFunction(() => window.__map && window.__map.ready, null, { timeout: 300000, polling: 1000 });
  const ev = (f, a) => pg.evaluate(f, a), wait = ms => pg.waitForTimeout(ms), shot = async n => { if (OUT) await pg.screenshot({ path: `${OUT}/${PORT_ ? 'p-' : ''}${n}.png` }); };
  const CAR = process.env.CAR || 'dodge_charger_scat_pack_2015', DRAG = process.env.DRAG !== '0';
  const p = await ev(([car, drag]) => { const M = window.__map, K = window.__ks, F = window.__fit; try { M.closeCreator(); } catch (e) {} const c = M.S.car = M.newCar(car); c.fuel = 100; M.S.cash = 500000; M.foot.on = false;
    if (drag) { const x = F.packs.find(k => k.tire === 'slick') || F.packs[F.packs.length - 1]; c.drag = { pack: x.id, rim: x.rim, front: x.rim, fin: x.fin, size: F.dragSizeFor(c, x), bead: false, susp: { shocks: true, bars: true, wbar: false, ext: 1, comp: 1 } }; }
    const p = K.places().find(q => q.type === 'visual') || K.places().find(q => q.type === 'perf'); M.startDrive(p.x, p.z); return { id: p.id, name: p.name }; }, [CAR, DRAG]);
  console.log('shop', JSON.stringify(p));
  const V0 = await ev(() => { const V = window.__fit.vehOf(window.__map.S.car); return { R: V.R, wy: V.wy, mu: V.mu, m: V.Iw }; });
  await wait(9000);
  await ev(id => { const K = window.__ks; K.ksOpen(K.places().find(q => q.id === id)); }, p.id);
  await pg.waitForFunction(() => window.__ks.KS.phase === 'menu', null, { timeout: 60000, polling: 300 }); await wait(1500);
  await ev(() => { const K = window.__ks, i = K.KS.rows.findIndex(r => r.t === 'Wheel fitment'); K.ksSelect(i); K.ksActivate(); }); await wait(4000);
  const st0 = await ev(() => ({ page: window.__ks.KS.page.title, sub: document.querySelector('#ks .ks-subt').textContent, rows: window.__ks.KS.rows.map(r => r.t + (r.s ? ' | ' + r.s : '')), res: window.__fit.FIT.res }));
  console.log('page', JSON.stringify(st0, null, 1)); await shot('01-fitment-page');
  // front axle shot of the stock fit
  await ev(() => { const K = window.__ks, i = K.KS.rows.findIndex(r => r.t === 'Front axle width'); K.ksSelect(i); }); await wait(2500); await shot('02-front-before');
  // slide: bigger tires and rims (the slider input itself, as a finger would)
  await ev(() => { const el = document.querySelectorAll('#ks .ks-row.rg input')[1]; el.value = 1.12; el.dispatchEvent(new Event('input', { bubbles: true })); }); await wait(2500);
  await ev(() => { const el = document.querySelectorAll('#ks .ks-row.rg input')[0]; el.value = 1.15; el.dispatchEvent(new Event('input', { bubbles: true })); }); await wait(2500);
  const st1 = await ev(() => ({ d: window.__fit.FIT.d, sub: document.querySelector('#ks .ks-subt').textContent, rows: window.__ks.KS.rows.slice(0, 3).map(r => r.rng.txt(window.__fit.FIT.d[r.rng.k])), buy: document.querySelector('#ks .ks-buy').textContent }));
  console.log('slid', JSON.stringify(st1)); await shot('03-bigger');
  await ev(() => { const K = window.__ks, i = K.KS.rows.findIndex(r => r.t.startsWith('Auto fit: push')); K.ksSelect(i); K.ksActivate(); }); await wait(3500);
  const st2 = await ev(() => ({ d: window.__fit.FIT.d, res: window.__fit.FIT.res, sub: document.querySelector('#ks .ks-subt').textContent }));
  console.log('auto push', JSON.stringify(st2));
  await ev(() => { const K = window.__ks, i = K.KS.rows.findIndex(r => r.t === 'Front axle width'); K.ksSelect(i); }); await wait(2500); await shot('04-front-pushed');
  await ev(() => { const K = window.__ks, i = K.KS.rows.findIndex(r => r.t === 'Rear axle width'); K.ksSelect(i); }); await wait(2500); await shot('05-rear-pushed');
  // keyboard nudge on the slider row
  await ev(() => { const K = window.__ks, i = K.KS.rows.findIndex(r => r.t === 'Tire width'); K.ksSelect(i); }); for (let n = 0; n < 10; n++) await pg.keyboard.press('ArrowRight'); await wait(1500);
  const wd = await ev(() => window.__fit.FIT.d.w); console.log('width after 10 nudges', wd);
  // buy it
  const cash0 = await ev(() => window.__map.S.cash);
  await ev(() => { const K = window.__ks, i = K.KS.rows.findIndex(r => r.t.startsWith('Install')); K.ksSelect(i); K.ksActivate(); }); await wait(1500);
  const bought = await ev(() => ({ fit: window.__map.S.car.fit, cash: window.__map.S.cash, sub: document.querySelector('#ks .ks-subt').textContent, last: window.__ks.KS.rows[window.__ks.KS.rows.length - 1].t }));
  console.log('bought', JSON.stringify(bought), 'paid', cash0 - bought.cash);
  await ev(() => { const K = window.__ks, i = K.KS.rows.findIndex(r => r.t === 'Tire height'); K.ksSelect(i); }); await wait(2500); await shot('06-installed');
  // auto size on a fresh draft (factory track): shrinks the tires to fit
  await ev(() => { const K = window.__ks, i = K.KS.rows.findIndex(r => r.t.startsWith('Back to factory')); K.ksSelect(i); K.ksActivate(); }); await wait(800);
  await ev(() => { const el = document.querySelectorAll('#ks .ks-row.rg input')[1]; el.value = 1.15; el.dispatchEvent(new Event('input', { bubbles: true })); }); await wait(1500);
  await ev(() => { const K = window.__ks, i = K.KS.rows.findIndex(r => r.t.startsWith('Auto fit: size')); K.ksSelect(i); K.ksActivate(); }); await wait(3000);
  console.log('auto size', JSON.stringify(await ev(() => ({ d: window.__fit.FIT.d, sub: document.querySelector('#ks .ks-subt').textContent }))));
  await shot('07-auto-size');
  // leave without buying the second draft, drive out
  await ev(() => { const K = window.__ks; K.ksBack(); K.ksLeave(); }); await wait(6000);
  const after = await ev(() => { const M = window.__map, c = M.S.car, V = window.__fit.vehOf(c), b = window.__fit.myBuild(), o = window.__fit.cleanBuild(JSON.parse(JSON.stringify(b)));
    return { fit: c.fit, R: V.R, wy: V.wy, mu: V.mu, Iw: V.Iw, build: b.fw, clean: o.fit, ks: window.__ks.KS.on }; });
  console.log('physics before', JSON.stringify(V0)); console.log('after', JSON.stringify(after));
  await wait(2000); await shot('08-street');
  console.log('errors', errs.length ? errs.join('\n') : 'none');
  await b.close();
})();
