// Horseback (2026-11-30). Headless Chromium on the real game, files served from disk (no server).
// S = a folder holding npm/node_modules/three (three@0.128.0), OUT = dir for screenshots.
// Saddle up at your horse pen (Pasture card, Saddle up), the stick walks / trots / canters / gallops the horse with
// real gait timing, you sit in the saddle (feet in the stirrups), Get off puts you back on the ground.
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
  ok(await put('horses'), 'horse pen put down');
  await ev(() => window.__home.RANCH.planClose());
  const at = await ev(() => { const q = [...window.__home.PAY.HERDS.values()].find(h => h.k === 'horses'); return [q.x, q.z1 + 4]; });
  await ev(([x, z]) => { const M = window.__map; M.startDrive(x, z + 6); M.getOut(); const f = M.foot; f.x = x; f.z = z; f.target = null; }, at);
  await wait(1500);
  const m = await ev(() => { const M = window.__map, q = [...window.__home.PAY.HERDS.values()].find(h => h.k === 'horses'); const mm = M.MENUS.herd(q); return mm.rows.map(r => r.t); });
  ok(m.some(t => /Saddle up/.test(t)), 'horse pen menu has Saddle up ' + JSON.stringify(m));
  const on = await ev(() => { const M = window.__map, q = [...window.__home.PAY.HERDS.values()].find(h => h.k === 'horses'); const r = M.MENUS.herd(q).rows.find(x => /Saddle up/.test(x.t)); r.act(); const H = window.__horse.HRS; return { on: H.on, g: !!(H.g && H.g.parent), btn: !!H.btn && H.btn.style.display !== 'none' }; });
  ok(on.on && on.g && on.btn, 'saddled up: horse under you, Get off button ' + JSON.stringify(on));
  await wait(800);
  const seat = await ev(() => { const me = window.__motion.me(); const v = new window.THREE.Vector3(); me.root.getWorldPosition(v); return { rootY: +(v.y - window.__map.foot.holder.position.y).toFixed(2) }; });
  ok(seat.rootY > 0.6, 'you sit up on the horse ' + JSON.stringify(seat));
  await shot('A0-saddled-up');
  // gaits: the stick at 0.3 walks, 0.6 trots, full + run canters/gallops
  // headless frames are slow (sim dt is capped), so give each gait time, and ride away from the pen
  await ev(() => { window.__map.foot.camYaw = Math.PI; });
  const J = async (y, ms) => { ms *= 3; await ev(y => { const j = window.__horse.joy; j.x = 0; j.y = y; window.__map.foot.camYaw = Math.PI; }, y); await wait(ms); return ev(() => ({ gait: window.__horse.HRS.gait, spd: +window.__horse.HRS.spd.toFixed(1), x: Math.round(window.__map.foot.x), z: Math.round(window.__map.foot.z) })); };
  ok(!!(await ev(() => !!window.__horse.joy)), 'stick reachable');
  const g1 = await J(-0.45, 2500); ok(g1.gait === 'walk' || g1.gait === 'trot', 'half stick: walk/trot ' + JSON.stringify(g1));
  await shot('A1-walk');
  const g2 = await J(-0.8, 2500); ok(g2.gait === 'trot' || g2.gait === 'canter', 'more stick: trot/canter ' + JSON.stringify(g2));
  await shot('A2-trot');
  const g3 = await J(-1, 1500).then(() => ev(() => { const j = window.__horse.joy; j.y = -1; for (let i = 0; i < 80; i++) window.__motion.foot(0.05); return { gait: window.__horse.HRS.gait, spd: +window.__horse.HRS.spd.toFixed(1) }; })); ok(g3.gait === 'gallop' && g3.spd > 10, 'full stick: gallop ' + JSON.stringify(g3));
  await shot('A3-gallop');
  // the side view while galloping
  await ev(() => { const f = window.__map.foot; f.camYaw = f.yaw + Math.PI / 2; }); await wait(300); await shot('A4-gallop-side');
  await J(0, 2500);
  const off = await ev(() => { document.getElementById('hbbtn').click(); const me = window.__motion.me(); return { on: window.__horse.HRS.on, rootY: me.root.position.y }; });
  ok(!off.on && Math.abs(off.rootY) < 0.05, 'Get off: back on the ground ' + JSON.stringify(off));
  console.log('errors', errs.length ? errs.join('\n') : 'none');
  console.log(fail.length ? `FAILED ${fail.length}` : 'ALL OK');
  await b.close(); process.exit(fail.length || errs.length ? 1 : 0);
})();
