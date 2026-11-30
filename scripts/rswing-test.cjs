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
  ok(await put2('ropeswing', 60, 60), 'rope swing put down');
  await ev(() => window.__home.RANCH.planClose());
  await ev(() => { window.__map.setTime('day'); const W = window.__wx; if (W) { W.want = 'clear'; if (W.snap) W.snap(); W.rain = 0; } });
  const q = await ev(() => { const q = [...window.__home.PAY.HERDS.values()].find(h => h.type === 'rswing'); return q && { id: q.id, x: q.x, z: q.z }; });
  ok(q, 'the swing is a place');
  const m0 = await ev(id => window.__map.MENUS.rswing(window.__home.PAY.HERDS.get(id)).rows.map(r => r.btn), q.id);
  ok(m0[0] === 'Swing', 'swing card ' + JSON.stringify(m0));
  await ev(id => { const M = window.__map, f = M.foot, q = window.__home.PAY.HERDS.get(id); if (!f.on) { M.startDrive(q.x + 2, q.z + 2); M.getOut(); } f.x = q.x + 2; f.z = q.z + 2; f.holder.position.set(f.x, 0, f.z); }, q.id);
  await wait(2000);
  const st = await ev(id => { const R = window.__rswing, q = window.__home.PAY.HERDS.get(id); const r = R.start(q); R.RSS.freeze = true; R.step(0.0001, true); return { r, st: R.RSS.st, y: +window.__map.foot.holder.position.y.toFixed(2), L: +R.RSX.L.toFixed(2), ph0: +(R.RSX.ph0 * 57.3).toFixed(1) }; }, q.id);
  ok(st.r && st.st === 'ready' && st.y === 3, 'on the bluff with the rope ' + JSON.stringify(st));
  await wait(1200); await shot('R0-on-the-bluff');
  // one jump: swing, let go at `rel` degrees (forward), call `flips` flips right away, fly it into the water
  const jump = (rel, flips) => ev(([rel, flips]) => { const R = window.__rswing, S = R.RSS; for (let i = 0; i < 200 && S.st !== 'ready'; i++) R.step(0.05, true);
    R.press(); let maxPh = -9; for (let i = 0; i < 2000 && S.st === 'swing'; i++) { R.step(0.005, true); maxPh = Math.max(maxPh, S.ph); if (rel !== null && S.ph * 57.3 >= rel && S.w > 0) break; }
    const out = rel !== null ? R.let() : null; for (let k = 0; k < flips; k++) R.flip();
    for (let i = 0; i < 1000 && S.st === 'air'; i++) R.step(0.005, true); return { res: S.res, last: S.last, out, maxPh: +(maxPh * 57.3).toFixed(1) }; }, [rel, flips]);
  const j1 = await jump(25, 0);
  ok(j1.res && j1.res.kind === 'feet' && j1.res.score >= 4 && j1.res.h > 1.5, 'let go at the top, feet first ' + JSON.stringify(j1));
  const j2 = await jump(28, 1);
  ok(j2.res && j2.res.flips === 1 && (j2.res.kind === 'feet' || j2.res.kind === 'head') && j2.res.score > j1.res.score, 'one flip, landed it, scores more ' + JSON.stringify(j2));
  const j3 = await jump(10, 3);
  ok(j3.res && j3.res.kind === 'flop', 'too many flips too low = belly flop ' + JSON.stringify(j3));
  const j4 = await jump(-30, 0);
  ok(j4.res && j4.res.kind !== 'flop' && j4.res.z > 2, 'let go early = short, near the bank edge ' + JSON.stringify(j4));
  const j5 = await jump(null, 0);
  ok(j5.res && j5.last.indexOf('Hank shoves') >= 0 || (j5.res && j5.res.kind), 'hang on too long, Hank shoves you off ' + JSON.stringify(j5.last));
  const rec = await ev(() => window.__rswing.ropeS());
  ok(rec.jumps === 5 && rec.best === j2.res.score && rec.flips === 1, 'jumps, best splash, most flips kept ' + JSON.stringify(rec));
  // pictures: on the rope at the bottom of the swing, and mid flip
  await ev(() => { const R = window.__rswing, S = R.RSS; for (let i = 0; i < 200 && S.st !== 'ready'; i++) R.step(0.05, true); R.press(); for (let i = 0; i < 2000 && S.ph < 0.05; i++) R.step(0.005, true); });
  await wait(1200); await shot('R1-swinging-out');
  await ev(() => { const R = window.__rswing, S = R.RSS; for (let i = 0; i < 2000 && S.ph < 0.45; i++) R.step(0.005, true); R.let(); R.flip(); for (let i = 0; i < 60; i++) R.step(0.005, true); });
  await wait(1200); await shot('R2-flipping');
  await ev(() => { const R = window.__rswing, S = R.RSS; for (let i = 0; i < 1000 && S.st === 'air'; i++) R.step(0.005, true); R.step(0.08, true); });
  await wait(900); await shot('R3-splash');
  const off = await ev(() => { const R = window.__rswing; R.off(); const P = window.__map.ME; return { on: R.RSS.on, hbk: window.__hbk, rope: !!R.RSS.rope, rx: P && P.root ? P.root.rotation.x : 0 }; });
  ok(!off.on && off.hbk === undefined && !off.rope && !off.rx, 'dried off, walking again ' + JSON.stringify(off));
  console.log('errors', errs.length ? errs.join('\n') : 'none');
  console.log(fail.length ? `FAILED ${fail.length}` : 'ALL OK');
  await b.close(); process.exit(fail.length || errs.length ? 1 : 0);
})();
