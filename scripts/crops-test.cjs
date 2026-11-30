// Crops (2026-11-30). Headless Chromium on the real game, files served from disk (no server).
// S = a folder holding npm/node_modules/three (three@0.128.0), OUT = dir for screenshots.
// Put a garden on your land, plant rows (corn, tomatoes, watermelons) from its card, water, sleep: watered rows grow a
// day a night, dry rows don't (three dry nights kill one), harvest ripe rows into the pantry, eat and sell.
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
  ok(await put('garden'), 'garden put down');
  await ev(() => window.__home.RANCH.planClose());
  const q = await ev(() => { const q = [...window.__home.PAY.HERDS.values()].find(h => h.type === 'garden'); return q && { id: q.id, x: q.x, z: q.z, rows: q.rows.length }; });
  ok(q && q.rows === 5, 'the garden is a place with 5 rows ' + JSON.stringify(q));
  await ev(([x, z]) => { const M = window.__map; M.startDrive(x, z); M.getOut(); const f = M.foot; f.x = x; f.z = z; f.target = null; f.camYaw = 0; }, [q.x, q.z + 9]);
  await wait(1500);
  const W = () => ev(() => { window.__wx.want = 'clear'; window.__wx.rain = 0; });
  await W();
  const menu = id => ev(id => window.__map.MENUS.garden(window.__home.PAY.HERDS.get(id)).rows.map(r => r.t + ' | ' + r.btn), id);
  const m0 = await menu(q.id); ok(m0.filter(t => /empty \| Plant/.test(t)).length === 5, 'five empty rows to plant ' + JSON.stringify(m0));
  // plant through the menu: row 1 corn, row 2 tomatoes, row 3 watermelons, row 4 pumpkins, row 5 jalapenos (left dry)
  const planted = await ev(id => { const M = window.__map, q = window.__home.PAY.HERDS.get(id), c0 = M.S.cash, out = [];
    for (const [i, k] of [[0, 'Sweet corn'], [1, 'Tomatoes'], [2, 'Watermelons'], [3, 'Pumpkins'], [4, 'Jalape']]) { M.MENUS.garden(q).rows.find(r => r.t === `Row ${i + 1} · empty`).act(); const sub = window.__menuNow ? null : null; out.push(k); window.__crops.plant(q, i, ({ 'Sweet corn': 'corn', Tomatoes: 'tomato', Watermelons: 'melon', Pumpkins: 'pumpkin', Jalape: 'pepper' })[k]); }
    try { document.getElementById('menu').hidden = true; } catch (e) {}
    return { paid: c0 - M.S.cash, rows: window.__crops.crS(id).rows.map(r => r && r.k) }; }, q.id);
  ok(planted.paid === 20 + 15 + 30 + 35 + 12 && planted.rows.join() === 'corn,tomato,melon,pumpkin,pepper', 'planted five rows, paid for seed ' + JSON.stringify(planted));
  await shot('C0-planted');
  // water rows 1-4 every day (pepper row 5 gets skipped: dry), sleep
  const day = () => ev(id => { const M = window.__map, q = window.__home.PAY.HERDS.get(id), G = window.__crops.crS(id), keep = G.rows[4]; G.rows[4] = null; window.__crops.water(q); G.rows[4] = keep; window.__wx.rain = 0; window.__home.PAY.sleep(); return G.rows.map(r => r ? r.k + ':' + r.g + (r.dry ? 'd' + r.dry : '') : '-').join(' '); }, q.id);
  const d1 = await day(); console.log('  night 1', d1);
  const d2 = await day(); console.log('  night 2', d2);
  await ev(() => window.__crops.sync()); await wait(800); await shot('C1-growing');
  const d3 = await day(); console.log('  night 3', d3);
  ok(/corn:3/.test(d3) && /tomato:3/.test(d3) && !/pepper/.test(d3), 'watered rows grew a day a night; the dry row died after 3 nights ' + d3);
  const m3 = await menu(q.id); ok(m3.some(t => /Row 2 · 🍅 Tomatoes · ripe! \| Harvest/.test(t)), 'tomatoes ripe after 3 days ' + JSON.stringify(m3));
  const d4 = await day(); const d5 = await day(); const d6 = await day(); console.log('  night 6', d6);
  await ev(() => window.__crops.sync()); await wait(800); await shot('C2-ripe');
  const h = await ev(id => { const q = window.__home.PAY.HERDS.get(id), C = window.__crops; const got = [0, 1, 2, 3].map(i => C.harvest(q, i)); return { got, pantry: { ...C.pantry() }, worth: Math.round(C.worth()) }; }, q.id);
  ok(h.got.every(Boolean) && h.pantry.corn === 12 && h.pantry.tomato === 15 && h.pantry.melon === 4 && h.pantry.pumpkin === 3, 'harvested all four into the pantry ' + JSON.stringify(h));
  const sell = await ev(id => { const M = window.__map, q = window.__home.PAY.HERDS.get(id); M.S.hunger = 20; const h0 = M.S.hunger; M.MENUS.garden(q).rows.find(r => /Eat from the garden/.test(r.t)).act(); const ate = M.S.hunger - h0, w = Math.round(window.__crops.worth()), c0 = M.S.cash; M.MENUS.garden(q).rows.find(r => /Your harvest/.test(r.t)).act(); return { ate, w, got: M.S.cash - c0, left: Object.values(window.__crops.pantry()).reduce((a, b) => a + b, 0) }; }, q.id);
  ok(sell.ate > 0 && sell.got === sell.w && sell.w > 0 && sell.left === 0, 'eat from the garden, sell the rest at the market ' + JSON.stringify(sell));
  const rain = await ev(id => { const q = window.__home.PAY.HERDS.get(id), C = window.__crops; C.plant(q, 0, 'corn'); window.__wx.rain = 1; const r = C.grow(window.__map.S.day); window.__wx.rain = 0; return { r, g: C.crS(id).rows[0].g }; }, q.id);
  ok(rain.g === 1, 'rain waters the garden ' + JSON.stringify(rain));
  console.log('errors', errs.length ? errs.join('\n') : 'none');
  console.log(fail.length ? `FAILED ${fail.length}` : 'ALL OK');
  await b.close(); process.exit(fail.length || errs.length ? 1 : 0);
})();
