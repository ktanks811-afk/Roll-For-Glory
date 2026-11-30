// Pool + hot tub (2026-11-30). Headless Chromium on the real game, files served from disk (no server).
// S = a folder holding npm/node_modules/three (three@0.128.0), OUT = dir for screenshots.
// Put the pool down, swim (kept inside the pool), freestyle pose, a cannonball with a splash score, a dive, the hot tub.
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
  const put2 = (k, z0, x0) => ev(([k, z0, x0]) => { const R = window.__home.RANCH, LP = R.LP, p = LP.p, L = R.lotOfLand(p); LP.pick = k; LP.ghost = { k, x: 0, z: 0, r: 0 };
    for (let z = z0; z < L.hd - 4; z += 8) for (let x = x0; x < L.hw - 4; x += 8) if (!R.lotFits(p, LP.plan, { k, x, z, r: 0 })) { R.planPut(x, z); return [x, z]; } return false; }, [k, z0, x0]);
  ok(await put2('pool', 60, 60), 'pool put down');
  await ev(() => window.__home.RANCH.planClose());
  await ev(() => { window.__map.setTime('day'); const W = window.__wx; if (W) { W.want = 'clear'; if (W.snap) W.snap(); W.rain = 0; } });
  const q = await ev(() => { const q = [...window.__home.PAY.HERDS.values()].find(h => h.type === 'swpool'); return q && { id: q.id, x: q.x, z: q.z }; });
  ok(q, 'the pool is a place');
  const m0 = await ev(id => window.__map.MENUS.swpool(window.__home.PAY.HERDS.get(id)).rows.map(r => r.btn), q.id);
  ok(m0.join() === 'Swim,Jump,Dive,Soak', 'pool card ' + JSON.stringify(m0));
  await ev(id => { const M = window.__map, f = M.foot, q = window.__home.PAY.HERDS.get(id); if (!f.on) { M.startDrive(q.x + 2, q.z + 2); M.getOut(); } f.x = q.x + 2; f.z = q.z + 2; f.holder.position.set(f.x, 0, f.z); }, q.id);
  await wait(1500);
  const st = await ev(id => { const W = window.__pool, q = window.__home.PAY.HERDS.get(id); const r = W.start(q, 'swim'); W.SWS.freeze = true; const l = W.local(window.__map.foot.x, window.__map.foot.z); return { r, mode: W.SWS.mode, hbk: window.__hbk, l: l.map(v => +v.toFixed(1)) }; }, q.id);
  ok(st.r && st.mode === 'swim' && st.hbk === 0.4 && Math.abs(st.l[0] + 4.6) < 0.2, 'in the water ' + JSON.stringify(st));
  // swim across: drive the foot along, it must stay in the oval
  const sw = await ev(() => { const W = window.__pool, S = W.SWS, f = window.__map.foot; let out = 0;
    for (let i = 0; i < 60; i++) { const [lx, lz] = W.local(f.x, f.z); W.put(lx + 0.12, lz); f.yaw = f.camYaw = -Math.PI / 2; f.holder.rotation.y = f.yaw; W.step(0.05, true); const l = W.local(f.x, f.z); if ((l[0] / 6) ** 2 + ((l[1] + 2) / 9.5) ** 2 > 1.0001) out++; }
    const l = W.local(f.x, f.z); return { out, l: l.map(v => +v.toFixed(2)), spd: +S.spd.toFixed(2), th: +S.th.toFixed(2), ry: +S.ry.toFixed(2) }; });
  ok(sw.out === 0 && sw.l[0] < 5.6 && sw.spd > 0.3 && sw.th < -1 && sw.ry > -0.3, 'swam across, laid out, stayed in the pool ' + JSON.stringify(sw));
  await wait(1000); await shot('W0-swimming');
  const tread = await ev(() => { const W = window.__pool, S = W.SWS; for (let i = 0; i < 40; i++) W.step(0.05, true); return { spd: +S.spd.toFixed(2), th: +S.th.toFixed(2), ry: +S.ry.toFixed(2) }; });
  ok(tread.spd < 0.3 && tread.th > -0.2 && tread.ry < -1, 'stop and tread water ' + JSON.stringify(tread));
  // cannonball
  const cb = await ev(() => { const W = window.__pool, S = W.SWS; W.jump('cannon'); let peak = 0, mid = null;
    for (let i = 0; i < 200 && S.mode === 'air'; i++) { W.step(0.02, true); peak = Math.max(peak, S.jump.y); if (!mid && S.jump.vy < 0 && S.jump.y < 1.3) mid = 1; if (mid === 1) break; }
    return { peak: +peak.toFixed(2), mode: S.mode }; });
  ok(cb.peak > 1.4 && cb.mode === 'air', 'up off the board ' + JSON.stringify(cb));
  await wait(900); await shot('W1-cannonball');
  const cb2 = await ev(() => { const W = window.__pool, S = W.SWS; let splashAt = null; for (let i = 0; i < 200 && S.mode === 'air'; i++) { W.step(0.02, true); if (S.jump.splashed && splashAt === null) { splashAt = S.fx.length; for (let k = 0; k < 6; k++) W.step(0.02, true); break; } } return { splashFx: splashAt, rating: S.rating, best: W.swimS().best, last: S.last }; });
  ok(cb2.splashFx > 30 && cb2.rating >= 6 && cb2.best === cb2.rating, 'splash, Hank scores it ' + JSON.stringify(cb2));
  await wait(700); await shot('W2-splash');
  const back = await ev(() => { const W = window.__pool, S = W.SWS; for (let i = 0; i < 200 && S.mode === 'air'; i++) W.step(0.02, true); return { mode: S.mode, hbk: window.__hbk }; });
  ok(back.mode === 'swim' && back.hbk === 0.4, 'back to swimming ' + JSON.stringify(back));
  const dv = await ev(() => { const W = window.__pool, S = W.SWS; W.jump('dive'); let th = 0; for (let i = 0; i < 300 && S.mode === 'air'; i++) { W.step(0.02, true); th = Math.min(th, S.th); } return { th: +th.toFixed(2), mode: S.mode, rating: S.rating, n: W.swimS().n }; });
  ok(dv.th < -2 && dv.mode === 'swim' && dv.n === 2, 'dive head first ' + JSON.stringify(dv));
  const tb = await ev(() => { const W = window.__pool, S = W.SWS, M = window.__map; M.S.energy = 20; W.tub(); for (let i = 0; i < 100; i++) W.step(0.05, true); return { mode: S.mode, e: Math.round(M.S.energy), hbk: window.__hbk }; });
  ok(tb.mode === 'tub' && tb.e >= 34 && tb.hbk === 0.0001, 'hot tub brings energy back ' + JSON.stringify(tb));
  await wait(900); await shot('W3-hot-tub');
  const off = await ev(() => { const W = window.__pool, P = window.__map.ME || null; W.off(); const l = W.local(window.__map.foot.x, window.__map.foot.z); return { on: W.SWS.on, hbk: window.__hbk, l: l.map(v => +v.toFixed(1)) }; });
  ok(!off.on && off.hbk === undefined && Math.abs(off.l[0] + 7.2) < 0.2, 'dried off on the deck ' + JSON.stringify(off));
  console.log('errors', errs.length ? errs.join('\n') : 'none');
  console.log(fail.length ? `FAILED ${fail.length}` : 'ALL OK');
  await b.close(); process.exit(fail.length || errs.length ? 1 : 0);
})();
