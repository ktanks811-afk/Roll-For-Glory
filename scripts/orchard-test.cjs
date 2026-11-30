// Orchard (2026-11-30). Headless Chromium on the real game, files served from disk (no server).
// S = a folder holding npm/node_modules/three (three@0.128.0), OUT = dir for screenshots.
// Put an orchard down, plant peaches and pecans, nights grow them till they bear, pick, eat, cobbler, pecan pie with honey, sell, Ranch app.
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
  ok(await put('orchard'), 'orchard put down');
  await ev(() => window.__home.RANCH.planClose());
  await ev(() => { window.__map.setTime('day'); const W = window.__wx; if (W) { W.want = 'clear'; if (W.snap) W.snap(); W.rain = 0; } });
  const q = await ev(() => { const q = [...window.__home.PAY.HERDS.values()].find(h => h.type === 'orchard'); return q && { id: q.id, x: q.x, z: q.z, spots: q.spots }; });
  ok(q && q.spots.length === 12, 'the orchard is a place with 12 tree spots');
  const stand = ([x, z, tx, tz]) => ev(([x, z, tx, tz]) => { const M = window.__map, f = M.foot; if (!f.on) { M.startDrive(x, z); M.getOut(); } f.x = x; f.z = z; f.target = null; f.yaw = f.camYaw = Math.atan2(x - tx, z - tz); f.holder.position.set(x, 0, z); f.holder.rotation.y = f.yaw; }, [x, z, tx, tz]);
  const settle = async (x, z) => { for (let i = 0; i < 12; i++) { await wait(800); const d = await ev(([x, z]) => { const c = window.__map.cam().position; return Math.hypot(c.x - x, c.z - z); }, [x, z]); if (d < 8) break; } await wait(800); };
  const menu = id => ev(id => window.__map.MENUS.orchard(window.__home.PAY.HERDS.get(id)).rows.map(r => r.t + ' | ' + r.btn), id);
  const m0 = await menu(q.id); ok(/Pick the ripe fruit \| $/.test(m0[0]) && m0.filter(r => /empty \| Plant/.test(r)).length === 12 && /Your fruit/.test(m0[13]), 'orchard card: 12 empty spots ' + JSON.stringify(m0.slice(0, 3)));
  const pl = await ev(id => { const M = window.__map, q = window.__home.PAY.HERDS.get(id), c0 = M.S.cash, O = window.__orchard; for (let i = 0; i < 12; i++) O.plant(q, i, i % 4 === 3 || i >= 8 && i % 2 ? 'pecan' : 'peach'); return { paid: c0 - M.S.cash, trees: O.orS(id).t.filter(Boolean).length }; }, q.id);
  ok(pl.trees === 12 && pl.paid === 8 * 25 + 4 * 35, 'planted twelve saplings ' + JSON.stringify(pl));
  await stand([q.x + 4, q.z + 13, q.x, q.z]); await settle(q.x + 4, q.z + 13);
  const dr = await ev(id => { window.__orchard.sync(); const v = window.__orchard.ORV.get(id); return !!(v && v.m); }, q.id); ok(dr, 'the saplings are drawn'); await shot('O0-saplings');
  const g = await ev(id => { const O = window.__orchard, S = window.__map.S, out = []; for (let n = 0; n < 6; n++) { O.night(S.day); out.push(O.orS(id).t.map(t => t.k[1] + t.age + ':' + t.fruit).slice(0, 4).join(' ')); } return out; }, q.id);
  console.log(g.join('\n'));
  const st = await ev(id => { const O = window.__orchard; return O.orS(id).t.map(t => [t.k, t.age, t.fruit]); }, q.id);
  ok(st.filter(t => t[0] === 'peach').every(t => t[1] === 5 && t[2] === 6) && st.filter(t => t[0] === 'pecan').every(t => t[1] === 6 && t[2] === 0), 'six nights: peaches grown and bearing 6, pecans still growing ' + JSON.stringify(st.slice(0, 4)));
  await ev(id => { const O = window.__orchard, S = window.__map.S; for (let n = 0; n < 4; n++) O.night(S.day); }, q.id);
  await ev(() => window.__orchard.sync()); await stand([q.x + 4, q.z + 13, q.x, q.z]); await settle(q.x + 4, q.z + 13); await shot('O1-bearing');
  await stand([q.x + 7.5, q.z + 6.5, q.x + 4, q.z + 2]); await settle(q.x + 7.5, q.z + 6.5); await shot('O2-peaches-close');
  const pk = await ev(id => { const M = window.__map, q = window.__home.PAY.HERDS.get(id); M.MENUS.orchard(q).rows[0].act(); return { f: window.__orchard.fruit(), left: window.__orchard.orS(id).t.reduce((a, t) => a + t.fruit, 0) }; }, q.id);
  ok(pk.f.peach === 8 * 24 && pk.f.pecan === 4 * 9 && pk.left === 0, 'picked every ripe peach and pecan ' + JSON.stringify(pk));
  const ck = await ev(id => { const M = window.__map, q = window.__home.PAY.HERDS.get(id), r = () => M.MENUS.orchard(q).rows, find = t => r().find(x => x.t.includes(t)); M.S.hunger = 20; find('Eat a peach').act(); const h1 = M.S.hunger; find('cobbler').act(); const h2 = M.S.hunger; const pieOff = find('pecan pie').off; M.S.honey = 2; find('pecan pie').act(); return { h1, h2, pieOff, f: window.__orchard.fruit(), honey: M.S.honey }; }, q.id);
  ok(ck.h1 === 26 && ck.h2 === 61 && ck.pieOff && ck.f.pie === 1 && ck.f.pecan === 28 && ck.honey === 1 && ck.f.peach === 192 - 7, 'peach, cobbler, pecan pie needs honey ' + JSON.stringify(ck));
  const app = await ev(() => { const r = window.__ranchApp.menu().rows; return { goods: r[0].s + ' | ' + r[0].btn, row: (r.find(x => /Orchard/.test(x.t)) || {}).s }; });
  const want = 185 * 2 + 28 * 4 + 60 + 12;
  ok(app.goods.includes('185 🍑') && app.goods.includes('28 lb 🌰') && app.goods.includes('$' + want.toLocaleString()) && /12 trees/.test(app.row || ''), 'the Ranch app shows the fruit and orchard ' + JSON.stringify(app) + ' want ' + want);
  const sell = await ev(id => { const M = window.__map, q = window.__home.PAY.HERDS.get(id), c0 = M.S.cash; M.MENUS.orchard(q).rows.find(x => /Your fruit/.test(x.t)).act(); return { got: M.S.cash - c0, w: window.__orchard.worth() }; }, q.id);
  ok(sell.got === 185 * 2 + 28 * 4 + 60 && sell.w === 0, 'sold the fruit ' + JSON.stringify(sell));
  const cut = await ev(id => { const M = window.__map, q = window.__home.PAY.HERDS.get(id); window.__orchard.cut(q, 0); window.__orchard.sync(); return window.__orchard.orS(id).t.filter(Boolean).length; }, q.id);
  ok(cut === 11, 'cut a tree out ' + cut);
  console.log('errors', errs.length ? errs.join('\n') : 'none');
  console.log(fail.length ? `FAILED ${fail.length}` : 'ALL OK');
  await b.close(); process.exit(fail.length || errs.length ? 1 : 0);
})();
