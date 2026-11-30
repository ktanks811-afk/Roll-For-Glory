// Farm stand (2026-11-30). Headless Chromium on the real game, files served from disk (no server).
// S = a folder holding npm/node_modules/three (three@0.128.0), OUT = dir for screenshots.
// Put a farm stand down, give the player goods, put them out, crates drawn, a night sells 35-75% at +25% into the honesty box, collect, take the rest back, Ranch app row.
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
  ok(await put('stand'), 'farm stand put down');
  await ev(() => window.__home.RANCH.planClose());
  await ev(() => { window.__map.setTime('day'); const W = window.__wx; if (W) { W.want = 'clear'; if (W.snap) W.snap(); W.rain = 0; } });
  const q = await ev(() => { const q = [...window.__home.PAY.HERDS.values()].find(h => h.type === 'stand'); return q && { id: q.id, x: q.x, z: q.z, yaw: q.yaw, slots: q.slots }; });
  ok(q && q.slots.length === 6, 'the stand is a place with 6 crate slots');
  const stand = ([x, z, tx, tz]) => ev(([x, z, tx, tz]) => { const M = window.__map, f = M.foot; if (!f.on) { M.startDrive(x, z); M.getOut(); } f.x = x; f.z = z; f.target = null; f.yaw = f.camYaw = Math.atan2(x - tx, z - tz); f.holder.position.set(x, 0, z); f.holder.rotation.y = f.yaw; }, [x, z, tx, tz]);
  const settle = async (x, z) => { for (let i = 0; i < 12; i++) { await wait(800); const d = await ev(([x, z]) => { const c = window.__map.cam().position; return Math.hypot(c.x - x, c.z - z); }, [x, z]); if (d < 8) break; } await wait(800); };
  const menu = id => ev(id => window.__map.MENUS.stand(window.__home.PAY.HERDS.get(id)).rows.map(r => r.t + ' | ' + r.btn), id);
  await ev(() => { const S = window.__map.S; S.pantry = { corn: 12, tomato: 15, melon: 4 }; S.eggs = 30; S.honey = 10; S.fruit = { peach: 40, pecan: 20, pie: 2 }; });
  const m0 = await menu(q.id); ok(/Honesty box · \$0 \| $/.test(m0[0]) && /Put out/.test(m0[1]) && /Bare counter|On the stand · 0/.test(m0[2]), 'stand card ' + JSON.stringify(m0));
  const pt = await ev(id => { const M = window.__map, q = window.__home.PAY.HERDS.get(id); M.MENUS.stand(q).rows[1].act(); const T = window.__stand.stS(id), S = M.S; return { stock: T.stock, left: [S.pantry.corn, S.eggs, S.honey, S.fruit.peach, S.fruit.pie], worth: Math.round(window.__stand.worth(T)) }; }, q.id);
  const want = Math.round((12 * 3 + 15 * 2 + 4 * 9 + 30 * 0.5 + 10 * 12 + 40 * 2 + 20 * 4 + 2 * 60) * 1.25);
  ok(pt.left.every(n => !n) && pt.stock.egg === 30 && pt.stock.pie === 2 && pt.worth === want, 'put it all out on the stand ' + JSON.stringify(pt) + ' want ' + want);
  await stand([q.x + Math.sin(q.yaw) * 5 + 1.5, q.z + Math.cos(q.yaw) * 5, q.x, q.z]); await settle(q.x + Math.sin(q.yaw) * 5 + 1.5, q.z + Math.cos(q.yaw) * 5);
  const dr = await ev(id => { window.__stand.sync(); const v = window.__stand.STV.get(id); return !!(v && v.m); }, q.id); ok(dr, 'the crates are drawn');
  await wait(600); await shot('S0-stocked');
  const n1 = await ev(id => { const S = window.__map.S, r = window.__stand.night(S.day), T = window.__stand.stS(id); return { r, box: Math.round(T.box), stock: T.stock }; }, q.id);
  ok(n1.r.sold > 0 && n1.box > want * 0.3 && n1.box < want * 0.8 && n1.stock.egg < 30 && n1.stock.egg > 0, 'a night: folks bought some, money in the box ' + JSON.stringify(n1));
  const cl = await ev(id => { const M = window.__map, q = window.__home.PAY.HERDS.get(id), c0 = M.S.cash; window.__ranchApp.menu().rows.find(r => /Farm stand/.test(r.t)).act(); return { got: M.S.cash - c0, box: window.__stand.stS(id).box }; }, q.id);
  ok(cl.got === n1.box && cl.box === 0, 'collected the honesty box from the Ranch app ' + JSON.stringify(cl));
  await ev(() => window.__stand.sync()); await wait(400); await shot('S1-after-night');
  const bk = await ev(id => { const M = window.__map, q = window.__home.PAY.HERDS.get(id), T = window.__stand.stS(id), on = Object.values(T.stock).reduce((a, n) => a + n, 0); M.MENUS.stand(q).rows[2].act(); const S = M.S; return { on, back: (S.pantry.corn | 0) + (S.pantry.tomato | 0) + (S.pantry.melon | 0) + S.eggs + S.honey + S.fruit.peach + S.fruit.pecan + S.fruit.pie, stock: Object.keys(window.__stand.stS(id).stock).length }; }, q.id);
  ok(bk.back === bk.on && bk.stock === 0, 'took the rest back in ' + JSON.stringify(bk));
  console.log('errors', errs.length ? errs.join('\n') : 'none');
  console.log(fail.length ? `FAILED ${fail.length}` : 'ALL OK');
  await b.close(); process.exit(fail.length || errs.length ? 1 : 0);
})();
