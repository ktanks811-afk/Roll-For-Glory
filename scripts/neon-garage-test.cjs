// Neon night garage (2026-12-15). Headless Chromium on the real game. Serve the repo on PORT (default 8790) and set S to a folder
// holding npm/node_modules/three (three@0.128.0). OUT=dir saves screenshots. Owns a garage, pulls in with 3 cars, checks the
// drive-in, the tubes striking on, neon colors, shop lights, car lights, swiping cars, the floor reflection, "Drive this one"
// (swaps cars and backs out), then opens it from the phone side and leaves, and checks everything is freed and nothing threw.
// PORTRAIT=1 runs at phone portrait size. TIER=low|high|ultra forces a graphics tier.
const { chromium } = require('playwright');
const PORT = process.env.PORT || 8790, S = process.env.S, OUT = process.env.OUT, PORT_ = !!process.env.PORTRAIT, TIER = process.env.TIER || '';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const pg = await b.newPage({ viewport: PORT_ ? { width: 390, height: 844 } : { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const errs = []; pg.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 600)));
  pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|supabase/i.test(m.text())) errs.push('console ' + m.text().slice(0, 300)); });
  await pg.route(/cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/(.*)$/, (r, req) => { const p = req.url().split('three@0.128.0/')[1]; r.fulfill({ path: S + '/npm/node_modules/three/' + p, contentType: 'application/javascript' }); });
  await pg.route(/supabase/, r => r.fulfill({ body: 'export const createClient=()=>({channel:()=>({on(){return this},subscribe(){return this},send(){},track(){} }),from:()=>({select(){return this},eq(){return this},upsert:async()=>({}),insert:async()=>({}),then(f){f({data:[]})}}),auth:{getSession:async()=>({data:{}}),onAuthStateChange(){} } });', contentType: 'application/javascript' }));
  if (TIER) await pg.addInitScript(t => { try { localStorage.setItem('mw3d.gfx', t); } catch (e) {} }, TIER);
  await pg.goto(`http://localhost:${PORT}/index.html?test=1`);
  await pg.waitForFunction(() => window.__map && window.__map.ready, null, { timeout: 300000, polling: 1000 });
  const ev = (f, a) => pg.evaluate(f, a), wait = ms => pg.waitForTimeout(ms), shot = async n => { if (OUT) await pg.screenshot({ path: `${OUT}/${PORT_ ? 'p-' : ''}${TIER ? TIER + '-' : ''}${n}.png` }); };
  const CARS = (process.env.CARS || 'dodge_challenger_rt_scat_pack_widebody_2019,bmw_m5_g90_2025,chevrolet_corvette_z06_c7_2019').split(',');
  const p = await ev(cars => { const M = window.__map, N = window.__ng; try { M.closeCreator(); } catch (e) {} M.S.car = M.newCar(cars[0]); M.S.car.fuel = 100; M.S.cash = 500000; M.foot.on = false;
    M.S.garage = cars.slice(1).map(id => M.newCar(id)); const p = N.places().find(q => q.type === 'garage'); if (!M.S.garages.includes(p.id)) M.S.garages.push(p.id); M.S.ngTheme = 0; M.startDrive(p.x, p.z); return { id: p.id, name: p.name }; }, CARS);
  console.log('garage', JSON.stringify(p), 'tier', await ev(() => window.__ng.ngTier()));
  await wait(9000); const mem0 = await ev(() => window.__ng.gpu()); console.log('gpu before', JSON.stringify(mem0));
  const can = await ev(id => window.__ng.ngCanDrive(window.__ng.places().find(q => q.id === id)), p.id);
  const opened = await ev(id => window.__ng.ngOpen(window.__ng.places().find(q => q.id === id), { drive: true }), p.id);
  console.log('can', can, 'opened', opened);
  await wait(1500); await shot('01-drive-in');
  await pg.waitForFunction(() => window.__ng.NG.phase === 'lights', null, { timeout: 30000, polling: 100 });
  await wait(300); await shot('02-lights-striking');
  await pg.waitForFunction(() => window.__ng.NG.phase === 'menu', null, { timeout: 30000, polling: 200 });
  await wait(5000); await shot('03-night-garage');
  const look = async (az, el, z, n) => { await ev(([a, e, zz]) => { const N = window.__ng.NG; N.az = a; N.el = e; N.zoom = zz; N.idle = 0; N.cp = null; }, [az, el, z]); await wait(2500); await shot(n); };
  await look(2.5, 0.1, 1.0, '04-front-three-quarter');
  await look(1.57, 0.03, 0.9, '05-low-side-floor-reflection');
  await look(0.3, 0.5, 1.5, '06-high-wide');
  const rt = await ev(() => { const N = window.__ng.NG; return N.rt ? [N.rt.width, N.rt.height, N.rt.texture.type] : null; });
  // neon colors
  const themes = [];
  for (let i = 1; i < 6; i++) { await ev(() => document.querySelector('#ng [data-a="theme"]').click()); await wait(1800); themes.push(await ev(() => document.querySelector('#ng [data-a="theme"] span').textContent)); if (i === 1 || i === 4) await look(2.5, 0.12, 1.0, `07-theme-${i}`); }
  await ev(() => document.querySelector('#ng [data-a="theme"]').click()); await wait(1200);
  // shop lights on, car lights on
  await ev(() => document.querySelector('#ng [data-a="shop"]').click()); await wait(2000); await look(2.5, 0.12, 1.0, '08-shop-lights');
  await ev(() => document.querySelector('#ng [data-a="shop"]').click()); await ev(() => document.querySelector('#ng [data-a="lamps"]').click()); await wait(1500); await look(2.7, 0.1, 1.0, '09-car-lights');
  // swipe to the next car
  await ev(() => document.querySelector('#ng [data-a="next"]').click()); await wait(5000); await look(2.5, 0.12, 1.0, '10-next-car');
  const sel = await ev(() => { const N = window.__ng.NG; return { sel: N.sel, name: document.querySelector('#ng .ng-car b').textContent, models: N.bays.map(b => !!b.model) }; });
  // photo mode hides the buttons
  await ev(() => document.querySelector('#ng [data-a="photo"]').click()); await wait(800); await shot('11-photo');
  const photo = await ev(() => document.getElementById('ng').classList.contains('photo'));
  await ev(() => { const N = window.__ng.NG; N.photo = false; document.getElementById('ng').classList.remove('photo'); });
  // drive this one: swaps and backs out
  const before = await ev(() => window.__map.S.car.id);
  await ev(() => window.__ng.ngDriveIt()); await wait(2500); await shot('12-backing-out');
  await pg.waitForFunction(() => !window.__ng.NG.on, null, { timeout: 40000, polling: 200 });
  await wait(2500); await shot('13-back-on-street');
  const after = await ev(() => { const M = window.__map, N = window.__ng.NG; return { car: M.S.car.id, garage: M.S.garage.map(c => c.id), on: N.on, scene: !!N.scene, trash: N.trash.length, rt: !!N.rt, cls: document.body.classList.contains('ng-on'), driving: M.driving }; });
  await wait(6000); console.log('gpu after drive out', JSON.stringify(await ev(() => window.__ng.gpu())));
  // open it with no drive-in (phone), leave
  const op2 = await ev(() => window.__ng.ngOpen(null)); await pg.waitForFunction(() => window.__ng.NG.phase === 'menu', null, { timeout: 30000, polling: 200 }); await wait(2500); await shot('14-from-phone');
  const phoneDrive = await ev(() => document.querySelector('#ng [data-a="drive"]').hidden);
  await ev(() => window.__ng.ngLeave()); await wait(1500);
  const after2 = await ev(() => { const N = window.__ng.NG; return { on: N.on, scene: !!N.scene, trash: N.trash.length }; });
  await wait(6000); const mem1 = await ev(() => window.__ng.gpu()); console.log('gpu end', JSON.stringify(mem1));
  const res = { can, opened, rt, themes, sel, photo, before, after, op2, phoneDrive, after2 };
  console.log(JSON.stringify(res));
  const ok = can && opened && themes.length === 5 && new Set(themes).size === 5 && sel.sel === 1 && photo && after.car !== before && after.garage.includes(before) && !after.on && !after.scene && !after.trash && !after.rt && !after.cls && op2 && phoneDrive && !after2.on && !after2.scene && !errs.length;
  console.log(ok ? 'PASS' : 'FAIL', 'ERR', errs.join('\n').slice(0, 2000) || 'none'); await b.close(); process.exit(ok ? 0 : 1);
})();
