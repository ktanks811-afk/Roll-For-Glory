// Ranch phone app (2026-11-30). Headless Chromium on the real game, files served from disk (no server).
// S = a folder holding npm/node_modules/three (three@0.128.0), OUT = dir for screenshots.
// Land with a garden, coop, BBQ pit and hay meadow: the Ranch app lists them with status, waters remotely, sells bales, sells all goods.
const { chromium } = require('playwright');
const S = process.env.S, OUT = process.env.OUT;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] });
  const pg = await b.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const errs = []; pg.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 600)));
  pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|supabase/i.test(m.text())) errs.push('console ' + m.text().slice(0, 300)); if (m.type() === 'warning' && /roll|strip|ranch/i.test(m.text())) errs.push('warn ' + m.text().slice(0, 300)); });
  await pg.route(/cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/(.*)$/, (r, req) => { const p = req.url().split('three@0.128.0/')[1]; r.fulfill({ path: S + '/npm/node_modules/three/' + p, contentType: 'application/javascript' }); });
  await pg.route(/supabase/, r => r.fulfill({ body: 'export const createClient=()=>({channel:()=>({on(){return this},subscribe(){return this},send(){},track(){} }),from:()=>({select(){return this},eq(){return this},upsert:async()=>({}),insert:async()=>({}),then(f){f({data:[]})}}),auth:{getSession:async()=>({data:{}}),onAuthStateChange(){} } });', contentType: 'application/javascript' }));
  const path = require('path'), fs = require('fs'), ROOT = process.env.ROOT || path.join(__dirname, '..');
  const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.m4a': 'audio/mp4', '.mp3': 'audio/mpeg', '.webmanifest': 'application/manifest+json', '.css': 'text/css' };
  await pg.route(/^http:\/\/mw\.local\//, r => { const u = new URL(r.request().url()), f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' }); r.fulfill({ path: f, contentType: TYPES[path.extname(f)] || 'application/octet-stream' }); });
  await pg.goto('http://mw.local/index.html?test=1');
  await pg.waitForFunction(() => window.__map && window.__map.ready, null, { timeout: 300000, polling: 1000 });
  const ev = (f, a) => pg.evaluate(f, a), wait = ms => pg.waitForTimeout(ms);
  const shot = async n => { if (!OUT) return; await ev(() => { let st = document.getElementById('t3dhide'); if (!st) { st = document.createElement('style'); st.id = 't3dhide'; document.head.appendChild(st); } st.textContent = '#toast{display:none!important}'; }); for (let i = 0; i < 3; i++) { try { await pg.screenshot({ path: `${OUT}/${n}.png`, timeout: 60000 }); return; } catch (e) { console.log('retry shot', n); } } };
  const fail = []; const ok = (c, m) => { if (!c) fail.push(m); console.log(c ? 'ok  ' : 'FAIL', m); };


  const land = await ev(() => { const M = window.__map; try { M.closeCreator(); } catch (e) {} M.S.cash = 5e7; M.S.uid = M.S.uid || 'me-test';
    const L = M.places().filter(p => p.type === 'land' && p.lot).map(p => ({ p, a: (p.lot.x1 - p.lot.x0) * (p.lot.z1 - p.lot.z0) })).sort((a, b) => b.a - a.a);
    const p = L[0].p; M.S.props.push(p.id); return p.id; });
  await ev(id => window.__home.RANCH.planOpen(window.__map.places().find(q => q.id === id)), land); await wait(400);
  const put = (k) => ev(k => { const R = window.__home.RANCH, LP = R.LP, p = LP.p, L = R.lotOfLand(p); LP.pick = k; LP.ghost = { k, x: 0, z: 0, r: 0 };
    for (let z = -L.hd + 40; z < L.hd - 4; z += 8) for (let x = -L.hw + 40; x < L.hw - 4; x += 8) if (!R.lotFits(p, LP.plan, { k, x, z, r: 0 })) { R.planPut(x, z); return true; } return false; }, k);
  for (const k of ['garden', 'coop', 'smoker', 'meadow']) ok(await put(k), k + ' put down');
  await ev(() => window.__home.RANCH.planClose());
  const ids = await ev(() => Object.fromEntries([...window.__home.PAY.HERDS.values()].map(q => [q.type, q.id])));
  ok(ids.garden && ids.coop && ids.smoker && ids.meadow, 'all four are places ' + JSON.stringify(Object.keys(ids)));
  await ev(() => { const M = window.__map, q = [...window.__home.PAY.HERDS.values()][0]; M.startDrive(q.x + 30, q.z + 30); M.getOut(); });
  await wait(1200);
  // set the ranch up: two rows planted (dry), eggs waiting, a brisket on, bales on the field, goods in hand
  await ev(I => { const H = window.__home.PAY.HERDS, M = window.__map; window.__crops.plant(H.get(I.garden), 0, 'corn'); window.__crops.plant(H.get(I.garden), 1, 'tomato');
    window.__coop.ckS(I.coop).nest = 7; const B = window.__bbq; B.put(H.get(I.smoker), 'brisket'); B.wood(H.get(I.smoker), 3); B.step(30);
    window.__hay.hayS(H.get(I.meadow)).bales.push([0, 0], [2, 0], [4, 0]);
    window.__crops.pantry().corn = 12; M.S.eggs = 26; B.plates().ribs = { n: 4, q: 80 }; }, ids);
  const m0 = await ev(() => window.__map.MENUS.ranch().rows.map(r => r.t + ' | ' + r.s + ' | ' + r.btn));
  console.log(m0.join('\n'));
  ok(m0.some(t => /🥬.*need water.*\| Water \$10/.test(t)), 'garden row offers the neighbor kid to water');
  ok(m0.some(t => /🐔.*7 eggs/.test(t)), 'coop row shows eggs waiting');
  ok(m0.some(t => /🔥.*Brisket.*°F/.test(t)), 'pit row shows the cook and temp');
  ok(m0.some(t => /🚜.*3 bales.*\| Sell \$105/.test(t)), 'meadow row offers to sell the bales');
  ok(/Your goods/.test(m0[0]) && /Sell/.test(m0[0]), 'goods row sells everything');
  const w = await ev(I => { const M = window.__map, c0 = M.S.cash; M.MENUS.ranch().rows.find(r => /🥬/.test(r.t)).act(); const G = window.__crops.crS(I.garden); return { paid: c0 - M.S.cash, watered: G.rows.filter(Boolean).every(r => r.w === M.S.day) }; }, ids);
  ok(w.paid === 10 && w.watered, 'the kid watered it from the phone ' + JSON.stringify(w));
  const hb = await ev(I => { const M = window.__map, c0 = M.S.cash; M.MENUS.ranch().rows.find(r => /🚜/.test(r.t)).act(); return { got: M.S.cash - c0, left: window.__hay.hayS(window.__home.PAY.HERDS.get(I.meadow)).bales.length }; }, ids);
  ok(hb.got === 105 && hb.left === 0, 'sold the bales from the phone ' + JSON.stringify(hb));
  const g0 = await ev(() => window.__ranchApp.goods());
  const sa = await ev(() => { const M = window.__map, c0 = M.S.cash; M.MENUS.ranch().rows[0].act(); return { got: M.S.cash - c0, eggs: M.S.eggs, pantry: JSON.stringify(window.__crops.pantry()), plates: Object.keys(window.__bbq.plates()).length }; });
  ok(sa.got === g0.all && sa.eggs === 2 && sa.plates === 0 && !/corn":[1-9]/.test(sa.pantry), 'sold every good at once ' + JSON.stringify({ g0, sa }));
  const gps = await ev(() => { const M = window.__map; const r = M.MENUS.ranch().rows.find(r => /🐔/.test(r.t)); r.act(); return r.btn; });
  ok(gps === 'GPS', 'GPS to the coop');
  // through the phone: the Ranch icon on the home screen opens it
  await ev(() => { window.__map.openPhone(); }); await wait(500);
  const icon = await ev(() => !!document.querySelector('#ph-screen .app[data-id="ranch"]'));
  ok(icon, 'Ranch icon on the phone');
  await shot('R0-phone');
  await ev(() => document.querySelector('#ph-screen .app[data-id="ranch"]').click()); await wait(600);
  const title = await ev(() => { const m = document.getElementById('menu'); return m && !m.hidden ? m.innerText.slice(0, 60) : ''; });
  ok(/Ranch/.test(title), 'the app opens the ranch card ' + JSON.stringify(title));
  await ev(() => { let st = document.getElementById('t3dhide'); if (st) st.textContent = ''; }); await shot('R1-app');
  console.log('errors', errs.length ? errs.join('\n') : 'none');
  console.log(fail.length ? `FAILED ${fail.length}` : 'ALL OK');
  await b.close(); process.exit(fail.length || errs.length ? 1 : 0);
})();
