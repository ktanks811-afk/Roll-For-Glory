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
  ok(await put2('shoes', 60, 60), 'pit put down');
  await ev(() => window.__home.RANCH.planClose());
  await ev(() => { window.__map.setTime('day'); const W = window.__wx; if (W) { W.want = 'clear'; if (W.snap) W.snap(); W.rain = 0; } });
  const q = await ev(() => { const q = [...window.__home.PAY.HERDS.values()].find(h => h.type === 'hshoe'); return q && { id: q.id, x: q.x, z: q.z }; });
  ok(q, 'the pit is a place');
  const m0 = await ev(id => window.__map.MENUS.hshoe(window.__home.PAY.HERDS.get(id)).rows.map(r => r.btn), q.id);
  ok(m0[0] === 'Play' && m0[1] === '$100', 'pit card ' + JSON.stringify(m0));
  // scoring rules on their own
  const pts = await ev(() => { const P = window.__shoes.points, s = (who, d, ring) => ({ who, d, ring });
    return { ringBeatsClose: P([s('me', 0, 1), s('me', 0.1), s('ai', 0.05), s('ai', 0.6)]), cancel: P([s('me', 0, 1), s('me', 0.12), s('ai', 0, 1), s('ai', 0.3)]), both: P([s('me', 0.05), s('me', 0.1), s('ai', 0.4), s('ai', 0.5)]), split: P([s('me', 0.05), s('me', 0.4), s('ai', 0.1), s('ai', 0.5)]), far: P([s('me', 0.3), s('me', 0.6), s('ai', 0.5), s('ai', 0.7)]) }; });
  ok(pts.ringBeatsClose.who === 'me' && pts.ringBeatsClose.pts === 3 && pts.cancel.who === 'me' && pts.cancel.pts === 1 && pts.both.pts === 2 && pts.split.pts === 1 && pts.far.pts === 0, 'cancellation scoring ' + JSON.stringify(pts));
  await ev(id => { const M = window.__map, f = M.foot, q = window.__home.PAY.HERDS.get(id); if (!f.on) { M.startDrive(q.x + 2, q.z + 2); M.getOut(); } f.x = q.x + 2; f.z = q.z + 2; f.holder.position.set(f.x, 0, f.z); }, q.id);
  await wait(2000);
  const st = await ev(id => { const M = window.__map, H = window.__shoes, q = window.__home.PAY.HERDS.get(id), c0 = M.S.cash; const r = H.start(q, 100); H.HSS.freeze = true; return { r, paid: c0 - M.S.cash }; }, q.id);
  ok(st.r && st.paid === 100, 'playing Hank for $100 ' + JSON.stringify(st));
  // one shoe of mine at power p, aim a: returns where it ended
  const pitch = (p, a) => ev(([p, a]) => { const H = window.__shoes, S = H.HSS; for (let i = 0; i < 400 && !(S.st === 'ready' && S.turn === 'me') && S.st !== 'over'; i++) H.step(0.05, true);
    S.aim = a; H.throw('me', p, a); const B = S.cur; for (let i = 0; i < 2000 && B.st !== 'rest'; i++) H.step(0.005, true); return { ring: !!B.ring, d: +B.d.toFixed(3), last: S.last, n: S.n }; }, [p, a]);
  const ideal = await ev(() => window.__shoes.ideal('me'));
  const r1 = await pitch(ideal, 0);
  ok(r1.ring, 'right on the meter = ringer ' + JSON.stringify(r1));
  const r2 = await pitch(ideal + 0.12, 0);
  ok(!r2.ring && r2.d > 0.4, 'too much = long ' + JSON.stringify(r2));
  // an inning ends after 4 shoes and gets scored
  const inn = await ev(() => { const H = window.__shoes, S = H.HSS; for (let i = 0; i < 400 && S.st !== 'tally' && S.st !== 'over'; i++) H.step(0.05, true); return { st: S.st, res: S.res, score: S.score, last: S.last }; });
  ok((inn.st === 'tally' || inn.st === 'over') && inn.res && inn.res.rm >= 1, 'inning scored ' + JSON.stringify(inn));
  // a picture of shoes in the far pit (cut camera)
  await ev(() => { const H = window.__shoes, S = H.HSS; for (let i = 0; i < 400 && !(S.st === 'ready' && S.turn === 'me'); i++) H.step(0.05, true); H.throw('me', H.ideal('me') + 0.015, 0.003); for (let i = 0; i < 2000 && S.cur.st !== 'rest'; i++) H.step(0.005, true); H.HSS.noise = true; for (let i = 0; i < 60 && S.st !== 'aiwait'; i++) H.step(0.05, true); for (let i = 0; i < 400 && S.cur.who !== 'ai' || S.cur.st !== 'rest'; i++) H.step(0.01, true); S.cam = 'pit'; H.step(0.0001, true); });
  await wait(1200); await shot('H0-shoes-at-the-stake');
  await ev(() => { const H = window.__shoes, S = H.HSS; S.cam = null; for (let i = 0; i < 400 && !(S.st === 'ready' && S.turn === 'me'); i++) H.step(0.05, true); H.press(); for (let i = 0; i < 12; i++) H.step(0.05, true); });
  await wait(1200); await shot('H1-winding-up');
  // win it: ringers until the game is over, $200 back
  const fin = await ev(() => { const H = window.__shoes, S = H.HSS, M = window.__map, c0 = M.S.cash; S.noise = true; const ai0 = H.ideal; for (let k = 0; k < 6000 && S.st !== 'over'; k++) { if ((S.st === 'ready' || S.st === 'power') && S.turn === 'me') { H.throw('me', H.ideal('me'), 0); } H.step(0.05, true); } return { st: S.st, score: S.score, won: M.S.cash - c0, rec: H.shoeS(), last: S.last }; });
  ok(fin.st === 'over' && fin.score.me >= 21 && fin.won === 200 && fin.rec.w === 1 && fin.rec.ringers >= 3, 'beat Hank, got paid ' + JSON.stringify(fin));
  const off = await ev(() => { const H = window.__shoes; H.off(); return { on: H.HSS.on, hbk: window.__hbk, n: H.HSS.shoes.length }; });
  ok(!off.on && off.hbk === undefined && !off.n, 'shoes picked up, walking again');
  console.log('errors', errs.length ? errs.join('\n') : 'none');
  console.log(fail.length ? `FAILED ${fail.length}` : 'ALL OK');
  await b.close(); process.exit(fail.length || errs.length ? 1 : 0);
})();
