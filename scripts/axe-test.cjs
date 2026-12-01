// Axe throwing booth (2026-11-30). Headless Chromium on the real game, files served from disk (no server).
// S = a folder holding npm/node_modules/three (three@0.128.0), OUT = dir for screenshots.
// Put the booth down, a clean stick in the bull, handle hit, over-rotation, killshot rules, a solo round, a match with Hank.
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
  ok(await put2('axe', 60, 60), 'axe booth put down');
  await ev(() => window.__home.RANCH.planClose());
  await ev(() => { window.__map.setTime('day'); const W = window.__wx; if (W) { W.want = 'clear'; if (W.snap) W.snap(); W.rain = 0; } });
  const q = await ev(() => { const q = [...window.__home.PAY.HERDS.values()].find(h => h.type === 'athrow'); return q && { id: q.id, x: q.x, z: q.z }; });
  ok(q, 'the booth is a place');
  const m0 = await ev(id => window.__map.MENUS.athrow(window.__home.PAY.HERDS.get(id)).rows.map(r => r.btn), q.id);
  ok(m0[0] === 'Throw' && m0[1] === 'Play' && m0[2] === '$200', 'booth card ' + JSON.stringify(m0));
  await ev(id => { const M = window.__map, f = M.foot, q = window.__home.PAY.HERDS.get(id); if (!f.on) { M.startDrive(q.x + 2, q.z + 2); M.getOut(); } f.x = q.x + 2; f.z = q.z + 2; f.holder.position.set(f.x, 0, f.z); }, q.id);
  await wait(2000);
  const st = await ev(id => { const X = window.__axe, q = window.__home.PAY.HERDS.get(id); const r = X.start(q, 'solo'); X.AXS.freeze = true; X.AXS.noise = false; return { r, mode: X.AXS.mode }; }, q.id);
  ok(st.r && st.mode === 'solo', 'at the line');
  ok(await ev(() => { const P = window.__axe.points; return P(0, 0) === 6 && P(0.12, 0) === 4 && P(0, 0.2) === 3 && P(0.3, 0) === 2 && P(0.4, 0) === 1 && P(0.6, 0) === 0 && P(0.33, 0.42, true) === 8 && P(0, 0, true) === 0; }), 'ring and killshot points');
  // one axe: wind to power m (aim x, y) and let it fly
  const axe = (m, x, y) => ev(([m, x, y]) => { const X = window.__axe, S = X.AXS; for (let i = 0; i < 400 && S.st !== 'ready' && S.st !== 'over'; i++) X.step(0.05, true); S.aim = [x || 0, y || 0];
    X.press(); S.m = m; X.press(); for (let i = 0; i < 100 && S.st === 'fly'; i++) X.step(0.01, true); return { res: S.res, last: S.last, pts: S.pts.me, n: S.n.me }; }, [m, x, y]);
  await ev(() => { const X = window.__axe, S = X.AXS; X.press(); S.m = 0.7; for (let i = 0; i < 30; i++) X.step(0.01, true); S.m = 0.75; X.step(0.0001, true); });
  await wait(1000); await shot('A0-wind-up');
  await ev(() => { const X = window.__axe, S = X.AXS; X.press(); S.fl.t = 0.2; X.step(0.0001, true); }); await wait(800); await shot('A1-axe-in-the-air');
  await ev(() => { const X = window.__axe, S = X.AXS; for (let i = 0; i < 100 && S.st === 'fly'; i++) X.step(0.01, true); });
  const a0 = await ev(() => window.__axe.AXS.res);
  ok(a0 && (a0.kind === 'over' || a0.kind === 'handle'), 'hot throw bounces ' + JSON.stringify(a0));
  const a1 = await axe(0.55, 0, 0);
  ok(a1.res.kind === 'stick' && a1.res.pts === 6, 'green, aimed at the bull = 6 ' + JSON.stringify(a1.res));
  await wait(900); await shot('A2-bullseye');
  const a2 = await axe(0.3, 0, 0);
  ok(a2.res.kind === 'handle' && a2.res.pts === 0, 'soft = handle hit ' + JSON.stringify(a2.res));
  const a3 = await axe(0.9, 0, 0);
  ok(a3.res.kind === 'over' && a3.res.pts === 0, 'hard = over-rotated ' + JSON.stringify(a3.res));
  // the 5th axe: killshot call
  const k = await ev(() => { const X = window.__axe, S = X.AXS; for (let i = 0; i < 400 && S.st !== 'ready'; i++) X.step(0.05, true); X.call(); const c = S.call, aim = S.aim.slice(); S.m = 0; X.press(); S.m = 0.55; X.press(); for (let i = 0; i < 100 && S.st === 'fly'; i++) X.step(0.01, true); return { c, aim, n: S.n.me, res: S.res }; });
  ok(k.c && k.n === 5 && k.res.call && k.res.pts === 8, 'killshot on axe 5 = 8 ' + JSON.stringify(k));
  await wait(900); await shot('A3-killshot');
  const k2 = await ev(() => { const X = window.__axe, S = X.AXS; for (let i = 0; i < 400 && S.st !== 'ready'; i++) X.step(0.05, true); X.call(); return S.call; });
  ok(!k2, 'no killshot on axe 6');
  const a4 = await axe(0.62, 0, 0);
  ok(a4.res.kind === 'heel' && a4.res.pts > 0, 'edge of the green still sticks (heel) ' + JSON.stringify(a4.res));
  for (let i = 0; i < 4; i++) await axe(0.55, 0.2, 0);
  const done = await ev(() => { const X = window.__axe, S = X.AXS; for (let i = 0; i < 100 && S.st !== 'over'; i++) X.step(0.05, true); return { st: S.st, pts: S.pts.me, n: S.n.me, best: X.axeS().best, last: S.last }; });
  ok(done.st === 'over' && done.n === 10 && done.best === done.pts && done.pts === 6 + 8 + 0 + 0 + 0 + done.pts - 14 && done.pts >= 14, 'solo round over, best kept ' + JSON.stringify(done));
  // a match with Hank for money
  const cash0 = await ev(() => window.__map.S.cash);
  const mt = await ev(id => { const X = window.__axe, S = X.AXS, q = window.__home.PAY.HERDS.get(id); X.off(true); X.start(q, 'hank', 200); S.freeze = true; S.noise = false;
    const seq = []; for (let r = 0; r < 60 && S.st !== 'over'; r++) { for (let i = 0; i < 400 && S.st !== 'ready' && S.st !== 'over'; i++) X.step(0.05, true); if (S.st === 'over') break; seq.push(S.n.me + ':' + S.n.ai); S.aim = [0, 0]; X.press(); S.m = 0.55; X.press(); for (let i = 0; i < 100 && S.st === 'fly'; i++) X.step(0.01, true); }
    return { st: S.st, me: S.pts.me, ai: S.pts.ai, n: S.n, seq: seq.slice(0, 4), hank: !!S.hank, last: S.last }; }, q.id);
  ok(mt.st === 'over' && mt.n.me === 10 && mt.n.ai === 10 && mt.seq[1] === '1:1' && mt.hank, 'match: alternating 10 each ' + JSON.stringify(mt));
  const cash1 = await ev(() => window.__map.S.cash);
  ok(mt.me === mt.ai ? cash1 === cash0 : mt.me > mt.ai ? cash1 === cash0 + 200 : cash1 === cash0 - 200, `bet settled ${cash0} -> ${cash1} (${mt.me}-${mt.ai})`);
  // Hank's turn: he steps up, you step aside
  await ev(id => { const X = window.__axe, S = X.AXS, q = window.__home.PAY.HERDS.get(id); X.off(true); X.start(q, 'hank', 0); S.freeze = true; S.aim = [0.1, -0.1]; X.press(); S.m = 0.55; X.press(); for (let i = 0; i < 100 && S.st === 'fly'; i++) X.step(0.01, true); for (let i = 0; i < 200 && S.st !== 'aiwait'; i++) X.step(0.05, true); for (let i = 0; i < 12; i++) X.step(0.05, true); S.t = 0.85; X.step(0.0001, true); return S.st; }, q.id);
  await wait(1000); await shot('A4-hanks-windup');
  await ev(() => { const X = window.__axe, S = X.AXS; S.t = 2; X.step(0.0001, true); S.fl.t = 0.15; X.step(0.0001, true); }); await wait(800); await shot('A5-hanks-axe-flying');
  const rec = await ev(() => window.__axe.axeS());
  ok(rec.throws >= 20 && rec.bulls >= 1 && rec.kills >= 1 && rec.best > 0, 'record kept ' + JSON.stringify(rec));
  const off = await ev(() => { const X = window.__axe; X.off(); return { on: X.AXS.on, hbk: window.__hbk, held: !!X.AXS.held, hank: !!X.AXS.hank, axes: X.AXS.axes.length }; });
  ok(!off.on && off.hbk === undefined && !off.held && !off.hank && !off.axes, 'axes hung up, walking again');
  console.log('errors', errs.length ? errs.join('\n') : 'none');
  console.log(fail.length ? `FAILED ${fail.length}` : 'ALL OK');
  await b.close(); process.exit(fail.length || errs.length ? 1 : 0);
})();
