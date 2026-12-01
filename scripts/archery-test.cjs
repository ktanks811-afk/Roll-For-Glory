// Batting cage (2026-11-30). Headless Chromium on the real game, files served from disk (no server).
// S = a folder holding npm/node_modules/three (three@0.128.0), OUT = dir for screenshots.
// Put the cage down, a token, a barrel at 80 = home run, pulled early, late the other way, a whiff, a take, the round count.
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
  ok(await put2('archery', 60, 60), 'range put down');
  await ev(() => window.__home.RANCH.planClose());
  await ev(() => { window.__map.setTime('day'); const W = window.__wx; if (W) { W.want = 'clear'; if (W.snap) W.snap(); W.rain = 0; } });
  const q = await ev(() => { const q = [...window.__home.PAY.HERDS.values()].find(h => h.type === 'arange'); return q && { id: q.id, x: q.x, z: q.z }; });
  ok(q, 'the range is a place');
  const m0 = await ev(id => window.__map.MENUS.arange(window.__home.PAY.HERDS.get(id)).rows.map(r => r.btn), q.id);
  ok(m0[0] === 'Shoot', 'range card ' + JSON.stringify(m0));
  await ev(id => { const M = window.__map, f = M.foot, q = window.__home.PAY.HERDS.get(id); if (!f.on) { M.startDrive(q.x + 2, q.z + 2); M.getOut(); } f.x = q.x + 2; f.z = q.z + 2; f.holder.position.set(f.x, 0, f.z); }, q.id);
  await wait(2000);
  const st = await ev(id => { const A = window.__arch, q = window.__home.PAY.HERDS.get(id); A.ARS.li = 0; const r = A.start(q); A.ARS.freeze = true; return { r, li: A.ARS.li, bow: !!A.ARS.bow }; }, q.id);
  ok(st.r && st.bow, 'on the line with a bow ' + JSON.stringify(st));
  // one arrow: hold for `hold` s (draw), with the pin forced to `sw`, then let go and fly it out
  const shoot = (li, hold, sw) => ev(([li, hold, sw]) => { const A = window.__arch, S = A.ARS; if (S.st === 'end') A.pull(); if (S.li !== li) { A.pull(); A.lane(li); }
    for (let i = 0; i < 100 && S.st !== 'idle'; i++) A.step(0.05, true); S.forceSway = sw; A.down(); for (let t = 0; t < hold - 1e-6; t += 0.02) A.step(0.02, true); const dr = S.draw; A.up();
    for (let i = 0; i < 1000 && S.st === 'fly'; i++) A.step(0.01, true); return { res: S.res, last: S.last, st: S.st, draw: +dr.toFixed(2), n: S.n, tot: S.tot }; }, [li, hold, sw]);
  const x20 = await shoot(0, 1.0, [0, 0]);
  ok(x20.res && x20.res.kind === 'face' && x20.res.pts === 10, 'dead steady at 20 m = 10 ' + JSON.stringify(x20));
  const x50 = await shoot(2, 1.0, [0, 0]);
  ok(x50.res && x50.res.kind === 'face' && x50.res.pts >= 9, 'sight set right at 50 m (arrow drop) ' + JSON.stringify(x50));
  const r30 = await shoot(1, 1.0, [0.006, 0]);
  ok(r30.res && r30.res.kind === 'face' && r30.res.dx > 0.1 && r30.res.pts >= 5 && r30.res.pts <= 8, 'pin off right at 30 m lands right, lower ring ' + JSON.stringify(r30));
  const lo = await shoot(1, 1.0, [0, -0.008]);
  ok(lo.res && lo.res.dy < -0.1 && lo.res.pts < 9, 'pin low lands low ' + JSON.stringify(lo));
  const weak = await shoot(2, 0.35, [0, 0]);
  ok(weak.res && weak.res.kind === 'short' && weak.res.pts === 0, 'short draw at 50 m falls short ' + JSON.stringify(weak));
  const let0 = await ev(() => { const A = window.__arch, S = A.ARS; for (let i = 0; i < 100 && S.st !== 'idle'; i++) A.step(0.05, true); A.down(); A.step(0.1, true); A.up(); return { st: S.st, last: S.last }; });
  ok(let0.st === 'idle' && let0.last === 'Let down.', 'barely drawn = let down, no shot');
  // a picture at full draw in the sight (pin on the gold), and one with arrows in the face
  await ev(() => { const A = window.__arch, S = A.ARS; A.pull(); A.lane(1); S.forceSway = [0.001, 0.0012]; A.down(); for (let t = 0; t < 1.1; t += 0.02) A.step(0.02, true); });
  await wait(1200); await shot('A0-full-draw-in-the-sight');
  console.log('PIN', JSON.stringify(await ev(() => { const p = document.getElementById('archpin'), S = window.__arch.ARS; return { d: p && p.style.display, t: p && p.style.transform, st: S.st, dr: S.draw, r: p && JSON.stringify(p.getBoundingClientRect()) }; })));
  await ev(() => { const A = window.__arch, S = A.ARS; A.up(); for (let i = 0; i < 1000 && S.st === 'fly'; i++) A.step(0.01, true); });
  for (const sw of [[0.002, -0.001], [-0.0015, 0.002], [0.0005, 0.0005], [-0.003, -0.002], [0.001, 0.003]]) await shoot(1, 1.0, sw);
  const end = await ev(() => { const A = window.__arch, S = A.ARS, C = A.archS(); return { st: S.st, n: S.n, tot: S.tot, best: C.best[30], ends: C.ends, xs: C.xs, stuck: S.arrows.length }; });
  ok(end.st === 'end' && end.n === 6 && end.tot >= 40 && end.best === end.tot && end.stuck === 6, 'six arrows = an end, best kept ' + JSON.stringify(end));
  await wait(1200); await shot('A1-end-in-the-face');
  // idle camera picture: over the shoulder, bow down
  await ev(() => { const A = window.__arch, S = A.ARS; A.pull(); S.zm = 0; A.step(0.0001, false); S.freeze = false; });
  await wait(1500); await shot('A2-on-the-line');
  const off = await ev(() => { const A = window.__arch; A.off(); return { on: A.ARS.on, hbk: window.__hbk, bow: !!A.ARS.bow, fov: window.__map.camera ? window.__map.camera.fov : null, f0: A.ARS.fov0 }; });
  ok(!off.on && off.hbk === undefined && !off.bow, 'bow racked, walking again ' + JSON.stringify(off));
  console.log('errors', errs.length ? errs.join('\n') : 'none');
  console.log(fail.length ? `FAILED ${fail.length}` : 'ALL OK');
  await b.close(); process.exit(fail.length || errs.length ? 1 : 0);
})();
