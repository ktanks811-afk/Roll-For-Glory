// Hog pen (2026-11-30). Headless Chromium on the real game, files served from disk (no server).
// S = a folder holding npm/node_modules/three (three@0.128.0), OUT = dir for screenshots.
// Put a pig pen down, buy feeder pigs, slop them, nights put weight on, sell at the sale barn, butcher one, own ribs on the BBQ pit, cook chops.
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
  ok(await put('pigpen'), 'pig pen put down'); ok(await put('smoker'), 'BBQ pit put down');
  await ev(() => window.__home.RANCH.planClose());
  await ev(() => { window.__map.setTime('day'); const W = window.__wx; if (W) { W.want = 'clear'; if (W.snap) W.snap(); W.rain = 0; } });
  const q = await ev(() => { const q = [...window.__home.PAY.HERDS.values()].find(h => h.type === 'pigpen'); return q && { id: q.id, x: q.x, z: q.z }; });
  ok(q, 'the pen is a place');
  const menu = id => ev(id => window.__map.MENUS.pigpen(window.__home.PAY.HERDS.get(id)).rows.map(r => r.t + ' | ' + r.btn), id);
  const m0 = await menu(q.id); ok(/The hogs · 0\/6 \| \+1 \$60/.test(m0[1]), 'pen card ' + JSON.stringify(m0));
  const by = await ev(id => { const M = window.__map, q = window.__home.PAY.HERDS.get(id), H = window.__hogs, c0 = M.S.cash; for (let i = 0; i < 7; i++) H.buy(q); const c1 = M.S.cash; H.slop(q); const again = H.slop(q); return { bought: c0 - c1, n: H.hgS(id).pigs.length, slop: c1 - M.S.cash, again }; }, q.id);
  ok(by.bought === 360 && by.n === 6 && by.slop === 24 && by.again === false, 'bought 6 pigs (7th refused), slopped once ' + JSON.stringify(by));
  const nt = await ev(id => { const M = window.__map, H = window.__hogs; H.night(M.S.day); const a = H.hgS(id).pigs[0].lb; H.night(M.S.day + 1); const b = H.hgS(id).pigs[0].lb; return { a, b }; }, q.id);
  ok(nt.a === 85 && nt.b === 93, 'fed night +35, hungry night +8 ' + JSON.stringify(nt));
  // look at them: near the pen at noon (some go to the wallow), then slop and they crowd the trough
  const stand = ([x, z, tx, tz]) => ev(([x, z, tx, tz]) => { const M = window.__map, f = M.foot; if (!f.on) { M.startDrive(x, z); M.getOut(); } f.x = x; f.z = z; f.target = null; f.yaw = f.camYaw = Math.atan2(x - tx, z - tz); f.holder.position.set(x, 0, z); f.holder.rotation.y = f.yaw; }, [x, z, tx, tz]);
  const settle = async (x, z) => { for (let i = 0; i < 12; i++) { await wait(800); const d = await ev(([x, z]) => { const c = window.__map.cam().position; return Math.hypot(c.x - x, c.z - z); }, [x, z]); if (d < 8) break; } await wait(800); };
  const tr = await ev(id => { const q = window.__home.PAY.HERDS.get(id); return { t: q.W(0, 2.55), f: q.W(1.5, 6.2) }; }, q.id);
  await stand([tr.f[0], tr.f[1], q.x, q.z]); await settle(tr.f[0], tr.f[1]);
  const dr = await ev(id => { const H = window.__hogs; for (let i = 0; i < 400; i++) H.sync(0.1); const v = H.HGV.get(id); return v ? { n: v.pigs.length, modes: v.pigs.map(p => p.mode) } : null; }, q.id);
  ok(dr && dr.n === 6, 'six hogs drawn ' + JSON.stringify(dr));
  ok(dr && dr.modes.some(m => m === 'wallow' || m === 'go-wallow'), 'some head for the mud at midday ' + JSON.stringify(dr && dr.modes));
  await ev(() => { for (let i = 0; i < 10; i++) window.__motion.foot(0.05); }); await shot('H0-hog-pen');
  const ea = await ev(id => { const M = window.__map, q = window.__home.PAY.HERDS.get(id), H = window.__hogs; H.hgS(id).fed = -1; H.slop(q); for (let i = 0; i < 60; i++) H.sync(0.1); return H.HGV.get(id).pigs.filter(p => p.mode === 'eat').length; }, q.id);
  ok(ea >= 5, 'slopped: they crowd the trough ' + ea);
  await ev(() => { for (let i = 0; i < 10; i++) window.__motion.foot(0.05); }); await shot('H1-at-the-trough');
  const sl = await ev(id => { const M = window.__map, q = window.__home.PAY.HERDS.get(id), H = window.__hogs, P = H.hgS(id).pigs; P.forEach((p, i) => p.lb = i < 3 ? 260 : 150); const c0 = M.S.cash, v = H.sell(q); return { v, got: M.S.cash - c0, left: H.hgS(id).pigs.length }; }, q.id);
  ok(sl.v === 858 && sl.got === 858 && sl.left === 3, 'sold three 260 lb hogs at $1.10 ' + JSON.stringify(sl));
  const bu = await ev(id => { const M = window.__map, q = window.__home.PAY.HERDS.get(id), H = window.__hogs; H.hgS(id).pigs[0].lb = 255; const r = H.butcher(q); return { r, pork: { ...H.pork() }, left: H.hgS(id).pigs.length }; }, q.id);
  ok(bu.r && bu.pork.ribs === 2 && bu.pork.sausage === 3 && bu.pork.chops === 4 && bu.left === 2, 'butchered one ' + JSON.stringify(bu));
  const pit = await ev(() => { const M = window.__map, H = window.__hogs, B = window.__bbq, sm = [...window.__home.PAY.HERDS.values()].find(h => h.type === 'smoker'); const c0 = M.S.cash; const r = B.put(sm, 'ribs'); return { r, paid: c0 - M.S.cash, ribs: H.pork().ribs, k: B.pitS(sm.id).k }; });
  ok(pit.r && pit.paid === 0 && pit.ribs === 1 && pit.k === 'ribs', 'own rib racks on the pit for free ' + JSON.stringify(pit));
  const ck = await ev(id => { const M = window.__map, q = window.__home.PAY.HERDS.get(id); M.S.hunger = 20; M.MENUS.pigpen(q).rows[4].act(); return { food: M.S.hunger, chops: window.__hogs.pork().chops }; }, q.id);
  ok(ck.food === 45 && ck.chops === 3, 'fried a pork chop ' + JSON.stringify(ck));
  const app = await ev(() => (window.__ranchApp.menu().rows.find(r => /pen/i.test(r.t)) || {}).s);
  ok(app && /hog|pig/i.test(app), 'the Ranch app lists the pen ' + app);
  console.log('errors', errs.length ? errs.join('\n') : 'none');
  console.log(fail.length ? `FAILED ${fail.length}` : 'ALL OK');
  await b.close(); process.exit(fail.length || errs.length ? 1 : 0);
})();
