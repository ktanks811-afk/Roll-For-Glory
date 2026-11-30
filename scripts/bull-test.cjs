// Bull riding (2026-11-30). Headless Chromium on the real game, files served from disk (no server).
// S = a folder holding npm/node_modules/three (three@0.128.0), OUT = dir for screenshots.
// Rodeo arena: ride the practice steer and Big Tex to the buzzer (score, payout), get bucked off Widowmaker with no hands.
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
  ok(await put('arena'), 'rodeo arena put down');
  await ev(() => window.__home.RANCH.planClose());
  await ev(() => { window.__map.setTime('day'); const W = window.__wx; if (W) { W.want = 'clear'; if (W.snap) W.snap(); W.rain = 0; } });
  const q = await ev(() => { const q = [...window.__home.PAY.HERDS.values()].find(h => h.type === 'arena'); return q && { id: q.id, x: q.x, z: q.z }; });
  ok(q, 'the arena is a place');
  const m0 = await ev(id => window.__map.MENUS.arena(window.__home.PAY.HERDS.get(id)).rows.map(r => r.t + ' | ' + r.btn), q.id);
  ok(m0.length === 5 && /Ride Practice steer \| Ride/.test(m0[1]) && /Big Tex \| \$100/.test(m0[2]) && /Widowmaker \| \$250/.test(m0[3]), 'arena card ' + JSON.stringify(m0));
  await ev(id => { const M = window.__map, f = M.foot, q = window.__home.PAY.HERDS.get(id); if (!f.on) { M.startDrive(q.x + 3, q.z + 3); M.getOut(); } f.x = q.x + 3; f.z = q.z + 3; f.holder.position.set(f.x, 0, f.z); }, q.id);
  await wait(1500);
  const r1 = await ev(id => { const B = window.__bull, q = window.__home.PAY.HERDS.get(id); const ok = B.start(q, 'steer'); B.BLR.freeze = true; B.BLR.auto = true; for (let i = 0; i < 60; i++) B.step(0.05, true); return { ok, on: B.BLR.on, t: +B.BLR.t.toFixed(2), bal: +B.BLR.bal.toFixed(2) }; }, q.id);
  ok(r1.ok && r1.on && r1.t === 3 && Math.abs(r1.bal) < 1, 'on the practice steer ' + JSON.stringify(r1));
  await ev(() => { window.__bull.BLR.freeze = false; }); await wait(2500); await ev(() => { window.__bull.BLR.freeze = true; }); await shot('U0-riding-the-steer');
  const r2 = await ev(() => { const B = window.__bull; for (let i = 0; i < 200 && B.BLR.st === 'ride'; i++) B.step(0.05, true); return B.BLR.res; });
  ok(r2 && r2.rode && r2.score >= 60 && r2.score <= 100, 'rode him to the buzzer ' + JSON.stringify(r2));
  await ev(() => { const B = window.__bull; for (let i = 0; i < 60; i++) B.step(0.05, true); });
  const off = await ev(() => ({ on: window.__bull.BLR.on, hbk: window.__hbk }));
  ok(!off.on && off.hbk === undefined, 'off the steer, walking again ' + JSON.stringify(off));
  const r3 = await ev(id => { const M = window.__map, B = window.__bull, q = window.__home.PAY.HERDS.get(id), c0 = M.S.cash; B.start(q, 'tex'); const fee = c0 - M.S.cash; B.BLR.freeze = true; B.BLR.auto = true; for (let i = 0; i < 200 && B.BLR.st === 'ride'; i++) B.step(0.05, true); const res = B.BLR.res; for (let i = 0; i < 60; i++) B.step(0.05, true); return { fee, res, net: M.S.cash - c0 }; }, q.id);
  ok(r3.fee === 100 && r3.res.rode && r3.res.won === r3.res.score * 6 && r3.net === r3.res.won - 100, 'Big Tex: $100 in, paid score x $6 ' + JSON.stringify(r3));
  const r4 = await ev(id => { const B = window.__bull, q = window.__home.PAY.HERDS.get(id); B.start(q, 'widow'); B.BLR.freeze = true; B.BLR.auto = false; for (let i = 0; i < 200 && B.BLR.st === 'ride'; i++) B.step(0.05, true); for (let i = 0; i < 16; i++) B.step(0.05, true); return B.BLR.res; }, q.id);
  ok(r4 && !r4.rode && r4.t < 8, 'no hands on Widowmaker: in the dirt ' + JSON.stringify(r4));
  await shot('U1-bucked-off');
  await ev(() => { const B = window.__bull; for (let i = 0; i < 60; i++) B.step(0.05, true); });
  const st = await ev(() => { const s = window.__bull.bullS(); return { rides: s.rides, falls: s.falls, best: s.best, on: window.__bull.BLR.on }; });
  ok(st.rides === 2 && st.falls === 1 && st.best >= 60 && !st.on, 'rides and falls kept ' + JSON.stringify(st));
  console.log('errors', errs.length ? errs.join('\n') : 'none');
  console.log(fail.length ? `FAILED ${fail.length}` : 'ALL OK');
  await b.close(); process.exit(fail.length || errs.length ? 1 : 0);
})();
