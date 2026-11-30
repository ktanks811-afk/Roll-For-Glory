// Deer blind (2026-11-30). Headless Chromium on the real game, files served from disk (no server).
// S = a folder holding npm/node_modules/three (three@0.128.0), OUT = dir for screenshots.
// Put a deer feeder + blind down, fill it, nights build a streak, deer walk in at sunset, a buck after 3 nights, walking up spooks them, the blind doesn't, license, take the buck, venison.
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
  ok(await put('deerblind'), 'deer blind put down');
  await ev(() => window.__home.RANCH.planClose());
  await ev(() => { window.__map.setTime('day'); const W = window.__wx; if (W) { W.want = 'clear'; if (W.snap) W.snap(); W.rain = 0; } });
  const q = await ev(() => { const q = [...window.__home.PAY.HERDS.values()].find(h => h.type === 'deerblind'); return q && { id: q.id, x: q.x, z: q.z, feeder: q.feeder, seat: q.seat }; });
  ok(q && q.feeder && q.seat, 'the blind is a place with a feeder and a seat');
  const stand = ([x, z, tx, tz]) => ev(([x, z, tx, tz]) => { const M = window.__map, f = M.foot; if (!f.on) { M.startDrive(x, z); M.getOut(); } f.x = x; f.z = z; f.target = null; f.yaw = f.camYaw = Math.atan2(x - tx, z - tz); f.holder.position.set(x, 0, z); f.holder.rotation.y = f.yaw; }, [x, z, tx, tz]);
  const settle = async (x, z) => { for (let i = 0; i < 12; i++) { await wait(800); const d = await ev(([x, z]) => { const c = window.__map.cam().position; return Math.hypot(c.x - x, c.z - z); }, [x, z]); if (d < 8) break; } await wait(800); };
  const menu = id => ev(id => window.__map.MENUS.deerblind(window.__home.PAY.HERDS.get(id)).rows.map(r => r.t + ' | ' + r.btn), id);
  const m0 = await menu(q.id); ok(/Fill the feeder \| \$15/.test(m0[0]) && /Sit in the blind/.test(m0[1]) && /license \| \$48/.test(m0[2]), 'deer blind card ' + JSON.stringify(m0));
  const fl = await ev(id => { const M = window.__map, q = window.__home.PAY.HERDS.get(id), c0 = M.S.cash; M.MENUS.deerblind(q).rows[0].act(); const D = window.__deer; D.night(M.S.day); D.night(M.S.day); D.night(M.S.day); return { paid: c0 - M.S.cash, d: D.dS(id) }; }, q.id);
  ok(fl.paid === 15 && fl.d.streak === 3 && fl.d.feed === 0, 'filled the feeder, three nights of deer ' + JSON.stringify(fl));
  // far off, by day: none; at sunset they walk in, a buck with them
  const far = [q.seat[0] + (q.seat[0] - q.feeder[0]) * 3.5, q.seat[1] + (q.seat[1] - q.feeder[1]) * 3.5];
  await stand([far[0], far[1], q.feeder[0], q.feeder[1]]);
  const dday = await ev(id => { for (let i = 0; i < 10; i++) window.__deer.sync(0.1); const v = window.__deer.DV.get(id); return v ? v.deer.length : -1; }, q.id);
  ok(dday === 0, 'no deer in the middle of the day ' + dday);
  const ds = await ev(id => { window.__map.setTime('sunset'); for (let i = 0; i < 300; i++) window.__deer.sync(0.1); const v = window.__deer.DV.get(id); return { n: v.deer.length, buck: v.deer.some(d => d.buck), modes: v.deer.map(d => d.mode) }; }, q.id);
  ok(ds.n === 3 && ds.buck && ds.modes.every(m => m === 'graze' || m === 'look'), 'sunset: three deer at the feeder, a buck ' + JSON.stringify(ds));
  await ev(() => { for (let i = 0; i < 20; i++) { window.__motion.foot(0.05); } });
  // a close look from beside the feeder (the deer don't care about the camera, only the player: put the player in the blind first)
  const sit = await ev(id => { const M = window.__map, q = window.__home.PAY.HERDS.get(id); M.MENUS.deerblind(q).rows[1].act(); for (let i = 0; i < 20; i++) { window.__motion.foot(0.05); window.__deer.sync(0.05); } return { blind: window.__deer.inBlind(q), n: window.__deer.DV.get(id).deer.filter(d => d.mode !== 'flee').length }; }, q.id);
  ok(sit.blind && sit.n === 3, 'in the blind, the deer stay ' + JSON.stringify(sit));
  await settle(q.seat[0], q.seat[1]); await ev(() => { for (let i = 0; i < 10; i++) { window.__motion.foot(0.05); window.__deer.sync(0.05); } }); await shot('D0-from-the-blind');
  const shots = await ev(id => { const M = window.__map, q = window.__home.PAY.HERDS.get(id), D = window.__deer; M.S.cash += 0; const r = M.MENUS.deerblind(q).rows; r[2].act(); const lic = M.S.huntLic; const out = []; for (let k = 0; k < 6; k++) { const v = D.DV.get(id); if (!v.deer.some(d => d.buck && d.mode !== 'flee')) { v.gone = 0; for (let i = 0; i < 250; i++) D.sync(0.1); } const res = D.shoot(q); out.push(res); if (res > 0) break; } return { lic, out, ven: M.S.venison, bucks: M.S.bucks }; }, q.id);
  ok(shots.lic === 1 && shots.out[shots.out.length - 1] > 0 && shots.ven === 45 && shots.bucks === 1, 'licensed, took the buck ' + JSON.stringify(shots));
  const ck = await ev(id => { const M = window.__map, q = window.__home.PAY.HERDS.get(id); M.S.hunger = 20; M.MENUS.deerblind(q).rows.find(r => /Venison/.test(r.t)).act(); return { food: M.S.hunger, ven: M.S.venison }; }, q.id);
  ok(ck.food === 50 && ck.ven === 41, 'cooked a backstrap ' + JSON.stringify(ck));
  const sp = await ev(id => { const D = window.__deer, q = window.__home.PAY.HERDS.get(id), M = window.__map; window.__fire.up(true); const f0 = M.foot; f0.x = q.feeder[0] + 60; f0.z = q.feeder[1] + 60; f0.holder.position.set(f0.x, 0, f0.z); for (let i = 0; i < 60; i++) D.sync(0.1); const v = D.DV.get(id); v.gone = 0; for (let i = 0; i < 250; i++) D.sync(0.1); const n0 = v.deer.filter(d => d.mode !== 'flee').length; const f = M.foot; f.x = q.feeder[0] + 6; f.z = q.feeder[1] + 6; f.holder.position.set(f.x, 0, f.z); D.sync(0.05); const fl = v.deer.filter(d => d.mode === 'flee').length; for (let i = 0; i < 50; i++) D.sync(0.1); return { n0, fl, left: v.deer.length }; }, q.id);
  ok(sp.n0 >= 2 && sp.fl === sp.n0 && sp.left === 0, 'walked up on them: they bolted ' + JSON.stringify(sp));
  const app = await ev(() => (window.__ranchApp.menu().rows.find(r => /Deer blind/.test(r.t)) || {}).s);
  ok(/empty/.test(app || ''), 'the Ranch app lists the blind ' + app);
  await ev(() => window.__map.setTime('day'));
  console.log('errors', errs.length ? errs.join('\n') : 'none');
  console.log(fail.length ? `FAILED ${fail.length}` : 'ALL OK');
  await b.close(); process.exit(fail.length || errs.length ? 1 : 0);
})();
