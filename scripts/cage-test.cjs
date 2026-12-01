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
  ok(await put2('cage', 60, 60), 'cage put down');
  await ev(() => window.__home.RANCH.planClose());
  await ev(() => { window.__map.setTime('day'); const W = window.__wx; if (W) { W.want = 'clear'; if (W.snap) W.snap(); W.rain = 0; } });
  const q = await ev(() => { const q = [...window.__home.PAY.HERDS.values()].find(h => h.type === 'bcage'); return q && { id: q.id, x: q.x, z: q.z }; });
  ok(q, 'the cage is a place');
  const m0 = await ev(id => window.__map.MENUS.bcage(window.__home.PAY.HERDS.get(id)).rows.map(r => r.btn), q.id);
  ok(m0[0] === '$5', 'cage card ' + JSON.stringify(m0));
  await ev(id => { const M = window.__map, f = M.foot, q = window.__home.PAY.HERDS.get(id); if (!f.on) { M.startDrive(q.x + 2, q.z + 2); M.getOut(); } f.x = q.x + 2; f.z = q.z + 2; f.holder.position.set(f.x, 0, f.z); }, q.id);
  await wait(2000);
  const st = await ev(id => { const M = window.__map, C = window.__cage, q = window.__home.PAY.HERDS.get(id), c0 = M.S.cash; const r = C.start(q); C.CGS.freeze = true; return { r, paid: c0 - M.S.cash, left: C.cageS().left }; }, q.id);
  ok(st.r && st.paid === 5 && st.left === 10, 'in the box with a token ' + JSON.stringify(st));
  // one pitch: swing so the barrel arrives off by `off` seconds (negative = early); or no swing
  const ab = (si, off, th) => ev(([si, off, th]) => { const C = window.__cage, S = C.CGS; S.si = si; S.forceTh = th; for (let i = 0; i < 200 && S.st !== 'ready'; i++) C.step(0.05, true);
    C.press(); for (let i = 0; i < 200 && S.st !== 'pitch'; i++) C.step(0.01, true);
    const tA = S.ball.tA; if (off !== null) { const want = tA + off - C.CGM.swingT; for (let i = 0; i < 400 && S.t + 0.0005 < want; i++) C.step(Math.min(0.005, want - S.t), true); C.press(); }
    let maxY = 0, minX = 0, maxX = 0; for (let i = 0; i < 600 && S.st !== 'done'; i++) { C.step(0.005, true); if (S.ball) { maxY = Math.max(maxY, S.ball.p[1]); minX = Math.min(minX, S.ball.p[0]); maxX = Math.max(maxX, S.ball.p[0]); } }
    return { res: S.res, last: S.last, maxY: +maxY.toFixed(1), minX: +minX.toFixed(1), maxX: +maxX.toFixed(1), left: C.cageS().left }; }, [si, off, th]);
  const hr = await ab(3, 0, 28);
  ok(hr.res && hr.res.kind === 'hr' && hr.res.ft >= 350 && hr.maxY > 3, 'barrel at 80 = home run ' + JSON.stringify(hr));
  // a picture of one in the air
  await ev(() => { const C = window.__cage, S = C.CGS; S.forceTh = 30; for (let i = 0; i < 200 && S.st !== 'ready'; i++) C.step(0.05, true); C.press(); for (let i = 0; i < 200 && S.st !== 'pitch'; i++) C.step(0.01, true);
    const want = S.ball.tA - C.CGM.swingT; for (let i = 0; i < 400 && S.t + 0.0005 < want; i++) C.step(Math.min(0.005, want - S.t), true); C.press(); for (let i = 0; i < 400 && !(S.ball && S.ball.mode === 'hit' && S.ball.p[2] < 2); i++) C.step(0.005, true); });
  await wait(1200); await shot('B0-ball-off-the-bat');
  await ev(() => { const C = window.__cage, S = C.CGS; for (let i = 0; i < 600 && S.st !== 'done'; i++) C.step(0.005, true); });
  const pull = await ab(1, -0.035, 20), oppo = await ab(1, 0.035, 20);
  ok(pull.res.phi < -10 && pull.minX < -0.5 && oppo.res.phi > 10 && oppo.maxX > 0.5, 'early pulls left, late goes the other way ' + JSON.stringify({ p: pull, o: oppo }));
  const wh = await ab(1, -0.2, null), tk = await ab(1, null, null);
  ok(wh.res.kind === 'whiff' && tk.res.kind === 'take', 'whiff and take ' + JSON.stringify({ w: wh.last, t: tk.last }));
  // the loaded stance for a picture
  await ev(() => { const C = window.__cage, S = C.CGS; for (let i = 0; i < 200 && S.st !== 'ready'; i++) C.step(0.05, true); C.press(); for (let i = 0; i < 300 && !(S.ball && S.ball.p[2] > -2); i++) C.step(0.01, true); });
  await wait(1000); await shot('B1-loaded-pitch-coming');
  const tot = await ev(() => { const C = window.__cage, S = C.CGS; for (let i = 0; i < 600 && S.st !== 'done'; i++) C.step(0.01, true); return { left: C.cageS().left, hrs: C.cageS().hrs, best: C.cageS().best, n: S.n }; });
  ok(tot.left === 3 && tot.hrs >= 1 && tot.best >= 350, 'seven pitches used, HR and longest saved ' + JSON.stringify(tot));
  const off = await ev(() => { const C = window.__cage; C.off(); return { on: C.CGS.on, hbk: window.__hbk, bat: !!C.CGS.bat }; });
  ok(!off.on && off.hbk === undefined && !off.bat, 'bat hung up, walking again');
  console.log('errors', errs.length ? errs.join('\n') : 'none');
  console.log(fail.length ? `FAILED ${fail.length}` : 'ALL OK');
  await b.close(); process.exit(fail.length || errs.length ? 1 : 0);
})();
