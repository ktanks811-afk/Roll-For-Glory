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
  ok(await put2('tramp', 60, 60), 'trampoline put down');
  await ev(() => window.__home.RANCH.planClose());
  await ev(() => { window.__map.setTime('day'); const W = window.__wx; if (W) { W.want = 'clear'; if (W.snap) W.snap(); W.rain = 0; } });
  const q = await ev(() => { const q = [...window.__home.PAY.HERDS.values()].find(h => h.type === 'tramp'); return q && { id: q.id, x: q.x, z: q.z }; });
  ok(q, 'the trampoline is a place');
  const m0 = await ev(id => window.__map.MENUS.tramp(window.__home.PAY.HERDS.get(id)).rows.map(r => r.btn), q.id);
  ok(m0[0] === 'Bounce', 'card ' + JSON.stringify(m0));
  await ev(id => { const M = window.__map, f = M.foot, q = window.__home.PAY.HERDS.get(id); if (!f.on) { M.startDrive(q.x + 2, q.z + 2); M.getOut(); } f.x = q.x + 2; f.z = q.z + 2; f.holder.position.set(f.x, 0, f.z); }, q.id);
  await wait(2000);
  const st = await ev(id => { const T = window.__tramp, q = window.__home.PAY.HERDS.get(id); const r = T.start(q); T.TPS.freeze = true; T.step(0.001, true); return { r, y: +window.__map.foot.holder.position.y.toFixed(2) }; }, q.id);
  ok(st.r && st.y > 0.9, 'on the mat ' + JSON.stringify(st));
  // helpers inside the page: run to the next touchdown; bounce = press just before it
  await ev(() => { const T = window.__tramp, S = T.TPS;
    window.__tpNext = (press, trick) => { let n0 = S.n, did = false; for (let i = 0; i < 3000 && S.n === n0; i++) { if (trick && !did && S.vy < 0 && S.y < S.peak * 0.9 && S.y > 0.2) { did = trick(); } if (press && S.vy < 0 && S.y < 0.25 && S.t - S.press > 0.3) T.bounce(); T.step(0.005, true); if (S.st === 'down') break; } return { y: S.y, vy: +S.vy.toFixed(2), res: S.res, st: S.st }; };
  });
  const lazy = await ev(() => { const r = []; for (let k = 0; k < 6; k++) r.push(window.__tpNext(false).vy); return r; });
  ok(lazy[5] <= lazy[1], 'no taps = bounces die down ' + JSON.stringify(lazy));
  const pump = await ev(() => { const S = window.__tramp.TPS; const r = []; for (let k = 0; k < 10; k++) r.push(window.__tpNext(true).vy); for (let i = 0; i < 400 && S.vy > 0; i++) window.__tramp.step(0.005, true); return { r, peak: +S.peak.toFixed(2) }; });
  ok(pump.r[9] > 7 && pump.peak > 2.5, 'timed taps = higher and higher ' + JSON.stringify(pump));
  await ev(() => { const T = window.__tramp, S = T.TPS; window.__tpTrick = (k, pumps) => { for (let n = 0; n < pumps; n++) window.__tpNext(true); for (let i = 0; i < 2000 && !(S.vy > 0 && S.y > 0.3); i++) { if (S.vy < 0 && S.y < 0.25 && S.t - S.press > 0.3) T.bounce(); T.step(0.005, true); } const ok = T.trick(k); return { ok, ...window.__tpNext(true) }; }; });
  const ff = await ev(() => window.__tpTrick('front', 8));
  ok(ff.res && ff.res.kind === 'front flip', 'front flip landed ' + JSON.stringify(ff.res));
  const bf = await ev(() => window.__tpTrick('back', 2));
  ok(bf.res && bf.res.kind === 'back flip' && bf.res.combo > 20, 'back flip, combo builds ' + JSON.stringify(bf.res));
  const sd = await ev(() => window.__tpTrick('seat', 1));
  ok(sd.res && sd.res.kind === 'seat drop', 'seat drop ' + JSON.stringify(sd.res));
  // a picture mid flip at height
  await ev(() => { const T = window.__tramp, S = T.TPS; for (let k = 0; k < 4; k++) window.__tpNext(true); for (let i = 0; i < 2000 && !(S.vy > 0 && S.y > 0.5); i++) T.step(0.005, true); T.trick('back'); for (let i = 0; i < 50; i++) T.step(0.005, true); });
  await wait(1200); await shot('T0-back-flip');
  await ev(() => { const T = window.__tramp, S = T.TPS; window.__tpNext(true); for (let i = 0; i < 2000 && !(S.vy < 0.5 && S.vy > 0 && S.y > 1); i++) T.step(0.005, true); });
  await wait(1000); await shot('T1-way-up');
  // a crash: low bounce, call a double flip
  const cr = await ev(() => { const T = window.__tramp, S = T.TPS; for (let k = 0; k < 8; k++) window.__tpNext(false); for (let i = 0; i < 2000 && !(S.vy > 0 && S.y > 0.03); i++) T.step(0.005, true); for (let i = 0; i < 30; i++) T.step(0.005, true); S.y = Math.max(S.y, 0.16); const a = T.trick('front'), b = T.trick('front'); return { a, b, out: window.__tpNext(false) }; });
  ok(cr.a && cr.out.st === 'down' && cr.out.res.kind === 'crash', 'double flip off a little bounce = ate the mat ' + JSON.stringify(cr));
  await ev(() => { const T = window.__tramp; T.step(0.3, true); }); await wait(900); await shot('T2-ate-the-mat');
  const rec = await ev(() => window.__tramp.trampS());
  ok(rec.high > 2.5 && rec.combo > 20 && rec.flips >= 2, 'records kept ' + JSON.stringify(rec));
  const off = await ev(() => { const T = window.__tramp; T.off(); const P = window.__map.ME; return { on: T.TPS.on, hbk: window.__hbk, rx: P && P.root ? P.root.rotation.x : 0 }; });
  ok(!off.on && off.hbk === undefined && !off.rx, 'off the trampoline, walking again');
  console.log('errors', errs.length ? errs.join('\n') : 'none');
  console.log(fail.length ? `FAILED ${fail.length}` : 'ALL OK');
  await b.close(); process.exit(fail.length || errs.length ? 1 : 0);
})();
