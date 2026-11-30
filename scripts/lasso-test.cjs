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
  ok(await put2('roping', 60, 60), 'roping pen put down');
  await ev(() => window.__home.RANCH.planClose());
  await ev(() => { window.__map.setTime('day'); const W = window.__wx; if (W) { W.want = 'clear'; if (W.snap) W.snap(); W.rain = 0; } });
  const q = await ev(() => { const q = [...window.__home.PAY.HERDS.values()].find(h => h.type === 'lasso'); return q && { id: q.id, x: q.x, z: q.z }; });
  ok(q, 'the pen is a place');
  const m0 = await ev(id => window.__map.MENUS.lasso(window.__home.PAY.HERDS.get(id)).rows.map(r => r.btn), q.id);
  ok(m0[0] === 'Rope' && m0[1] === 'Sled', 'pen card ' + JSON.stringify(m0));
  await ev(id => { const M = window.__map, f = M.foot, q = window.__home.PAY.HERDS.get(id); if (!f.on) { M.startDrive(q.x + 2, q.z + 2); M.getOut(); } f.x = q.x + 2; f.z = q.z + 2; f.holder.position.set(f.x, 0, f.z); }, q.id);
  await wait(2000);
  const st = await ev(id => { const L = window.__lasso, q = window.__home.PAY.HERDS.get(id); const r = L.start(q, 'dummy'); L.LSS.freeze = true; return { r, mode: L.LSS.mode }; }, q.id);
  ok(st.r && st.mode === 'dummy', 'in the box at the dummy');
  // swing to meter value m and let go (err = the direction the miss goes, for repeatable tests)
  const loop = (m, err, aim) => ev(([m, err, aim]) => { const L = window.__lasso, S = L.LSS; for (let i = 0; i < 400 && S.st !== 'ready'; i++) L.step(0.05, true); S.aim = aim || 0;
    L.down(); for (let i = 0; i < 400 && S.m < m; i++) L.step(0.01, true); const out = L.throw(S.m, S.aim, err); for (let i = 0; i < 200 && S.st === 'fly'; i++) L.step(0.01, true); return { res: S.res, last: S.last, out, n: S.n }; }, [m, err, aim]);
  const sw0 = await ev(() => { const L = window.__lasso, S = L.LSS; L.down(); for (let i = 0; i < 40; i++) L.step(0.01, true); const a = S.m; L.step(0.0001, true); return a; });
  await wait(1000); await shot('L0-swinging-the-loop');
  await ev(() => { const L = window.__lasso, S = L.LSS; S.st = 'ready'; S.m = 0; });
  const c1 = await loop(0.72, 0);
  ok(c1.res && c1.res.kind === 'head', 'green = clean head catch ' + JSON.stringify(c1));
  await wait(900); await shot('L1-head-catch');
  const c2 = await loop(0.92, 0);
  ok(c2.res && c2.res.kind === 'horn', 'a little hot = a horn ' + JSON.stringify(c2.res));
  const c3 = await loop(1.0, Math.PI / 2, 0.0);
  ok(c3.res && (c3.res.kind === 'miss' || c3.res.kind === 'horn'), 'too fast flies wide ' + JSON.stringify(c3.res));
  const c4 = await ev(() => { const L = window.__lasso, S = L.LSS; for (let i = 0; i < 400 && S.st !== 'ready'; i++) L.step(0.05, true); L.down(); L.step(0.05, true); const o = L.throw(0.2, 0, 0); for (let i = 0; i < 200 && S.st === 'fly'; i++) L.step(0.01, true); return S.res; });
  ok(c4 && c4.kind === 'fold', 'let go too soon = loop folds ' + JSON.stringify(c4));
  const c5 = await loop(0.72, 0, 0.5);
  ok(c5.res && c5.res.kind === 'miss', 'aimed way off = miss ' + JSON.stringify(c5.res));
  // the sled: Hank drags it; throw so the loop arrives when the horns cross your line
  const sled = await ev(id => { const L = window.__lasso, S = L.LSS, q = window.__home.PAY.HERDS.get(id); L.off(true); L.start(q, 'sled'); S.freeze = true;
    const fly = L.LSX.fly, w = L.LSX.sledW; // wait until the horns will be at x=0 when the loop lands
    for (let i = 0; i < 4000; i++) { const xNext = L.sledX(S.tt + fly); if (Math.abs(xNext) < 0.03) break; L.step(0.002, true); }
    L.down(); S.m = 0.72; const o = L.throw(0.72, 0, 0); for (let i = 0; i < 200 && S.st === 'fly'; i++) L.step(0.01, true); const hit = S.res;
    for (let i = 0; i < 400 && S.st !== 'ready'; i++) L.step(0.05, true); for (let i = 0; i < 4000; i++) { if (Math.abs(L.sledX(S.tt + fly)) > 2.0) break; L.step(0.002, true); }
    L.down(); S.m = 0.72; L.throw(0.72, 0, 0); for (let i = 0; i < 200 && S.st === 'fly'; i++) L.step(0.01, true); return { hit, miss: S.res, sled: !!S.sled }; }, q.id);
  ok(sled.sled && sled.hit.kind === 'head' && sled.miss.kind === 'miss', 'sled: timed right catches, early misses ' + JSON.stringify(sled));
  await ev(() => { const L = window.__lasso, S = L.LSS; for (let i = 0; i < 400 && S.st !== 'ready'; i++) L.step(0.05, true); for (let i = 0; i < 300; i++) L.step(0.01, true); L.down(); for (let i = 0; i < 60; i++) L.step(0.01, true); });
  await wait(1000); await shot('L2-sled-coming');
  const rec = await ev(() => window.__lasso.lassoS());
  ok(rec.dummy >= 2 && rec.sled >= 1 && rec.heads >= 2 && rec.loops >= 7, 'catches kept ' + JSON.stringify(rec));
  const off = await ev(() => { const L = window.__lasso; L.off(); return { on: L.LSS.on, hbk: window.__hbk, sled: !!L.LSS.sled, loop: !!L.LSS.loop }; });
  ok(!off.on && off.hbk === undefined && !off.sled && !off.loop, 'rope coiled, walking again');
  console.log('errors', errs.length ? errs.join('\n') : 'none');
  console.log(fail.length ? `FAILED ${fail.length}` : 'ALL OK');
  await b.close(); process.exit(fail.length || errs.length ? 1 : 0);
})();
