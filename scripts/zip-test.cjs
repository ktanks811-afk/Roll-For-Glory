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
  ok(await put2('zip', 60, 60), 'zip line put down');
  await ev(() => window.__home.RANCH.planClose());
  await ev(() => { window.__map.setTime('day'); const W = window.__wx; if (W) { W.want = 'clear'; if (W.snap) W.snap(); W.rain = 0; } });
  const q = await ev(() => { const q = [...window.__home.PAY.HERDS.values()].find(h => h.type === 'zipline'); return q && { id: q.id, x: q.x, z: q.z }; });
  ok(q, 'the zip line is a place');
  const m0 = await ev(id => window.__map.MENUS.zipline(window.__home.PAY.HERDS.get(id)).rows.map(r => r.btn), q.id);
  ok(m0[0] === 'Ride', 'zip card ' + JSON.stringify(m0));
  await ev(id => { const M = window.__map, f = M.foot, q = window.__home.PAY.HERDS.get(id); if (!f.on) { M.startDrive(q.x + 2, q.z + 2); M.getOut(); } f.x = q.x + 2; f.z = q.z + 2; f.holder.position.set(f.x, 0, f.z); }, q.id);
  await wait(2000);
  const st = await ev(id => { const Z = window.__zip, q = window.__home.PAY.HERDS.get(id); const r = Z.start(q); Z.ZPS.freeze = true; Z.step(0.0001, true); return { r, st: Z.ZPS.st, y: +window.__map.foot.holder.position.y.toFixed(2) }; }, q.id);
  ok(st.r && st.st === 'top' && st.y === 12, 'clipped in on the 40 ft deck ' + JSON.stringify(st));
  await wait(1500); await shot('Z0-on-the-deck');
  // ride it out: returns time, top speed, where it stopped
  const ride = tuck => ev(tuck => { const Z = window.__zip, S = Z.ZPS; if (S.st !== 'top') { S.st = 'top'; S.u = 0.012; S.landed = false; }
    Z.go(); S.tuck = tuck; let half = null; for (let i = 0; i < 6000 && S.st === 'ride'; i++) { Z.step(0.01, true); if (!half && S.u > 0.5) half = { v: +S.v.toFixed(2), y: +window.__map.foot.holder.position.y.toFixed(2) }; }
    return { st: S.st, t: +S.t.toFixed(2), top: +S.top.toFixed(2), u: +S.u.toFixed(3), half, last: S.last }; }, tuck);
  const r1 = await ride(false);
  ok(r1.st === 'done' && r1.u >= 0.9 && r1.t > 6 && r1.t < 30 && r1.top > 8 && r1.top < 25, 'a full run, braked at the deck ' + JSON.stringify(r1));
  const r2 = await ride(true);
  ok(r2.st === 'done' && r2.t < r1.t && r2.top > r1.top, 'tucked = faster ' + JSON.stringify({ t: r2.t, top: r2.top }));
  const rec = await ev(() => window.__zip.zipS());
  ok(rec.rides === 2 && rec.best === r2.t, 'rides and best kept ' + JSON.stringify(rec));
  // a picture mid-ride, spinning a little
  await ev(() => { const Z = window.__zip, S = Z.ZPS; S.st = 'top'; S.u = 0.012; S.landed = false; Z.go(); S.spinV = 0.6; for (let i = 0; i < 2000 && S.u < 0.35; i++) Z.step(0.01, true); });
  await wait(1500); await shot('Z1-sending-it');
  const off = await ev(() => { const Z = window.__zip, S = Z.ZPS; for (let i = 0; i < 6000 && S.st === 'ride'; i++) Z.step(0.01, true); for (let i = 0; i < 40; i++) Z.step(0.05, true); Z.off(); const f = window.__map.foot; return { on: S.on, hbk: window.__hbk, tr: !!S.trolley, y: +f.holder.position.y.toFixed(2) }; });
  ok(!off.on && off.hbk === undefined && !off.tr && off.y < 3, 'unclipped, down on the ground ' + JSON.stringify(off));
  console.log('errors', errs.length ? errs.join('\n') : 'none');
  console.log(fail.length ? `FAILED ${fail.length}` : 'ALL OK');
  await b.close(); process.exit(fail.length || errs.length ? 1 : 0);
})();
