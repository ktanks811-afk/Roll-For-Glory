// Trap range (2026-11-30). Headless Chromium on the real game, files served from disk (no server).
// S = a folder holding npm/node_modules/three (three@0.128.0), OUT = dir for screenshots.
// Put a trap range down, buy shells, Pull!, fire in the green = dead bird, early/late = lost, a round of 25, best kept.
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
  ok(await put('trap'), 'trap range put down');
  await ev(() => window.__home.RANCH.planClose());
  await ev(() => { window.__map.setTime('day'); const W = window.__wx; if (W) { W.want = 'clear'; if (W.snap) W.snap(); W.rain = 0; } });
  const q = await ev(() => { const q = [...window.__home.PAY.HERDS.values()].find(h => h.type === 'clays'); return q && { id: q.id, x: q.x, z: q.z }; });
  ok(q, 'the range is a place');
  const m0 = await ev(id => window.__map.MENUS.clays(window.__home.PAY.HERDS.get(id)).rows.map(r => r.t + ' | ' + r.btn), q.id);
  ok(/Shoot a round \| \$12/.test(m0[0]) && /box of shells \| \$12/.test(m0[1]), 'range card ' + JSON.stringify(m0));
  await ev(id => { const M = window.__map, f = M.foot, q = window.__home.PAY.HERDS.get(id); if (!f.on) { M.startDrive(q.x + 2, q.z + 2); M.getOut(); } f.x = q.x + 2; f.z = q.z + 2; f.holder.position.set(f.x, 0, f.z); }, q.id);
  await wait(1500);
  const st = await ev(id => { const M = window.__map, T = window.__trap, q = window.__home.PAY.HERDS.get(id), c0 = M.S.cash; const r = T.start(q); return { r, paid: c0 - M.S.cash, shells: T.shells(), on: T.SKT.on }; }, q.id);
  ok(st.r && st.paid === 12 && st.shells === 25 && st.on, 'on the pad, a box of shells bought ' + JSON.stringify(st));
  // a clay in the air, the gun on it
  const p1 = await ev(() => { const T = window.__trap; T.SKT.freeze = true; T.pull(); for (let i = 0; i < 13; i++) T.step(0.05, true); return { st: T.SKT.st, mk: +T.SKT.mk.toFixed(2), y: +T.SKT.clay.p[1].toFixed(1) }; });
  ok(p1.st === 'fly' && p1.mk > 0.5 && p1.y > 2, 'Pull! the clay is up ' + JSON.stringify(p1));
  await wait(1200); await shot('T0-clay-in-the-air');
  const h1 = await ev(() => { const T = window.__trap, hit = T.fire(0.62); for (let i = 0; i < 2; i++) T.step(0.05, true); return { hit, frags: T.SKT.frags.length, shells: T.shells(), clay: !!T.SKT.clay, last: T.SKT.last }; });
  ok(h1.hit === true && h1.frags === 12 && h1.shells === 24 && !h1.clay, 'fire in the green: dead bird ' + JSON.stringify(h1));
  await wait(900); await shot('T1-dead-bird');
  const ms = await ev(() => { const T = window.__trap, out = []; for (const v of [0.3, 0.95, 1.2]) { for (let i = 0; i < 30; i++) T.step(0.05, true); T.pull(); for (let i = 0; i < 5; i++) T.step(0.05, true); out.push(T.fire(v)); } for (let i = 0; i < 30; i++) T.step(0.05, true); return { out, hits: T.SKT.hits, n: T.SKT.n, last: T.SKT.last }; });
  ok(ms.out.every(h => h === false) && ms.hits === 1 && ms.n === 4, 'behind, in front, too far: lost ' + JSON.stringify(ms));
  const nf = await ev(() => { const T = window.__trap; T.pull(); for (let i = 0; i < 80; i++) T.step(0.05, true); return { n: T.SKT.n, st: T.SKT.st, last: T.SKT.last }; });
  ok(nf.n === 5 && nf.st === "ready" && /Never fired/.test(nf.last), 'hold your fire: it goes by ' + JSON.stringify(nf));
  // the rest of the round with the auto lead: 20 more dead, 21 of 25
  const rd = await ev(() => { const T = window.__trap; T.SKT.auto = 0.62; for (let k = 0; k < 20; k++) { T.pull(); for (let i = 0; i < 60; i++) T.step(0.05, true); } T.SKT.auto = null; return { res: T.SKT.res, best: T.trapS().best, rounds: T.trapS().rounds, shells: T.shells() }; });
  ok(rd.res && rd.res.hits === 21 && rd.best === 21 && rd.rounds === 1, 'round over, 21 of 25, best kept ' + JSON.stringify(rd));
  const off = await ev(() => { const T = window.__trap; T.off(); return { on: T.SKT.on, hbk: window.__hbk }; });
  ok(!off.on && off.hbk === undefined, 'cased the gun, walking again');
  console.log('errors', errs.length ? errs.join('\n') : 'none');
  console.log(fail.length ? `FAILED ${fail.length}` : 'ALL OK');
  await b.close(); process.exit(fail.length || errs.length ? 1 : 0);
})();
