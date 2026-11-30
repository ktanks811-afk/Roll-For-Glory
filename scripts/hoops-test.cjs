// Basketball court (2026-11-30). Headless Chromium on the real game, files served from disk (no server).
// S = a folder holding npm/node_modules/three (three@0.128.0), OUT = dir for screenshots.
// Put a court down, walk on, shoot: green = swish, off the green = rim-out/airball, free throws, the three-point contest, bests kept.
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
  ok(await put('court'), 'court put down');
  await ev(() => window.__home.RANCH.planClose());
  await ev(() => { window.__map.setTime('day'); const W = window.__wx; if (W) { W.want = 'clear'; if (W.snap) W.snap(); W.rain = 0; } });
  const q = await ev(() => { const q = [...window.__home.PAY.HERDS.values()].find(h => h.type === 'bball'); return q && { id: q.id, x: q.x, z: q.z }; });
  ok(q, 'the court is a place');
  const m0 = await ev(id => window.__map.MENUS.bball(window.__home.PAY.HERDS.get(id)).rows.map(r => r.t + ' | ' + r.btn), q.id);
  ok(m0.length === 3 && /Shoot around/.test(m0[0]) && /Free throws/.test(m0[1]) && /Three-point/.test(m0[2]), 'court card ' + JSON.stringify(m0));
  const settle = async (x, z) => { for (let i = 0; i < 12; i++) { await wait(800); const d = await ev(([x, z]) => { const c = window.__map.cam().position; return Math.hypot(c.x - x, c.z - z); }, [x, z]); if (d < 8) break; } await wait(800); };
  // walk onto the court, 5 m out from the right hoop
  const at = await ev(id => { const M = window.__map, q = window.__home.PAY.HERDS.get(id), f = M.foot; const [x, z] = q.W(11.9 - 5, 1.5); if (!f.on) { M.startDrive(x, z); M.getOut(); } f.x = x; f.z = z; f.target = null; f.holder.position.set(x, 0, z); return [x, z]; }, q.id);
  const st = await ev(id => { const H = window.__hoops, q = window.__home.PAY.HERDS.get(id); const r = H.start(q, 'free'); H.HPS.freeze = true; return { r, on: H.HPS.on, ui: getComputedStyle(document.getElementById('hoopui')).display }; }, q.id);
  ok(st.r && st.on && st.ui === 'flex', 'shooting around ' + JSON.stringify(st));
  await settle(at[0], at[1]);
  const run = (n) => ev(n => { const H = window.__hoops; for (let i = 0; i < n; i++) H.step(0.05, true); }, n);
  await run(8); const sw = await ev(() => window.__hoops.shoot(0.85));
  await run(9); await ev(() => { for (let i = 0; i < 6; i++) window.__motion.foot(0.03); }); await shot('B0-shot-in-the-air');
  await run(80);
  const r1 = await ev(() => { const P = window.__hoops.HPS; return { made: P.made, shot: P.shot, last: P.last, nets: window.__hoops.NETS.size }; });
  ok(sw === 'swish' && r1.made === 1 && r1.shot === 1 && /net/.test(r1.last) && r1.nets === 1, 'green: nothing but net ' + JSON.stringify({ sw, r1 }));
  const kinds = await ev(() => { const H = window.__hoops, out = []; for (const v of [0.6, 1.0, 0.2]) { out.push(H.shoot(v)); for (let i = 0; i < 90; i++) H.step(0.05, true); } return { out, made: H.HPS.made, shot: H.HPS.shot, streak: H.HPS.streak }; });
  ok(kinds.out[0] === 'rim' && kinds.out[2] === 'air' && kinds.made === 1 && kinds.shot === 4 && kinds.streak === 0, 'off the green: rim-out, airball ' + JSON.stringify(kinds));
  // a swish caught on the way through the net
  await ev(() => { const H = window.__hoops; H.shoot(0.85); }); await run(19); await ev(() => { for (let i = 0; i < 6; i++) window.__motion.foot(0.03); }); await shot('B1-swish'); await run(80);
  // hold-and-release with the real button logic
  const hold = await ev(() => { const H = window.__hoops; H.press(true); for (let i = 0; i < 14; i++) H.step(0.05, true); const m = H.HPS.meter; H.press(false); for (let i = 0; i < 90; i++) H.step(0.05, true); return { m: +m.toFixed(2), shot: H.HPS.shot }; });
  ok(hold.m > 0.8 && hold.m < 0.9 && hold.shot === 6, 'hold Shoot, the meter fills, let go ' + JSON.stringify(hold));
  // free throws: 8 good, 2 bad
  const ft = await ev(id => { const H = window.__hoops, q = window.__home.PAY.HERDS.get(id); H.start(q, 'ft'); H.HPS.freeze = true; const out = []; for (let k = 0; k < 10; k++) { for (let i = 0; i < 20; i++) H.step(0.05, true); out.push(H.shoot(k < 8 ? 0.85 : 0.3)); } for (let i = 0; i < 100; i++) H.step(0.05, true); return { out, res: H.HPS.result, best: H.hoopS().bestFT, mode: H.HPS.mode }; }, q.id);
  ok(ft.res && ft.res.made === 8 && ft.best === 8 && ft.mode === 'free', 'free throws 8 of 10, best kept ' + JSON.stringify(ft));
  // the three-point contest, every ball true: 20 + 5 money balls x2 = 30
  await ev(id => { const H = window.__hoops, q = window.__home.PAY.HERDS.get(id); H.start(q, 'three'); H.HPS.freeze = true; window.__spots = []; }, q.id);
  const shootK = (k0, k1) => ev(([id, k0, k1]) => { const H = window.__hoops, q = window.__home.PAY.HERDS.get(id), spots = window.__spots; for (let k = k0; k < k1; k++) { for (let i = 0; i < 12; i++) H.step(0.05, true); if (k % 5 === 0) { const [lx, lz] = H.loc(q, window.__map.foot.x, window.__map.foot.z); spots.push(Math.hypot(11.9 - Math.abs(lx), lz).toFixed(2)); } H.shoot(0.85); } }, [q.id, k0, k1]);
  await shootK(0, 7); await run(8); await settle(...(await ev(() => [window.__map.foot.x, window.__map.foot.z]))); await ev(() => { for (let i = 0; i < 6; i++) window.__motion.foot(0.03); }); await shot('B2-three-point-contest');
  await shootK(7, 25);
  const tp = await ev(id => { const H = window.__hoops; const spots = window.__spots; return { spots, t: +H.HPS.t.toFixed(1), shot: H.HPS.shot }; }, q.id);
  ok(tp.shot === 25 && tp.spots.length === 5 && tp.spots.every(d => Math.abs(d - 6.55) < 0.1) && tp.t > 35, 'five racks round the arc ' + JSON.stringify(tp));
  const tr = await ev(() => { const H = window.__hoops; for (let i = 0; i < 100; i++) H.step(0.05, true); return { res: H.HPS.result, best: H.hoopS().best3 }; });
  ok(tr.res && tr.res.score === 30 && tr.best === 30, 'perfect contest: 30 of 30 ' + JSON.stringify(tr));
  // the clock runs out
  const clk = await ev(id => { const H = window.__hoops, q = window.__home.PAY.HERDS.get(id); H.start(q, 'three'); H.HPS.freeze = true; for (let i = 0; i < 8; i++) H.step(0.05, true); H.shoot(0.85); for (let i = 0; i < 700; i++) H.step(0.1, true); return { res: H.HPS.result, best: H.hoopS().best3 }; }, q.id);
  ok(clk.res && clk.res.mode === 'three' && clk.res.score === 1 && clk.best === 30, 'time runs out, best stays ' + JSON.stringify(clk));
  const off = await ev(id => { const H = window.__hoops, q = window.__home.PAY.HERDS.get(id), f = window.__map.foot; H.HPS.freeze = false; const [x, z] = q.W(0, 14); f.x = x; f.z = z; f.holder.position.set(x, 0, z); H.step(0.05, true); return H.HPS.on; }, q.id);
  ok(off === false, 'walked off the court: ball\'s up');
  console.log('errors', errs.length ? errs.join('\n') : 'none');
  console.log(fail.length ? `FAILED ${fail.length}` : 'ALL OK');
  await b.close(); process.exit(fail.length || errs.length ? 1 : 0);
})();
