// Barrel racing (2026-11-30). Headless Chromium on the real game, files served from disk (no server).
// S = a folder holding npm/node_modules/three (three@0.128.0), OUT = dir for screenshots.
// Put a rodeo arena on your land, Run the barrels from its card (it saddles you up), an autopilot rides the
// cloverleaf round all three barrels and home; the time is saved as your best and shows on the card.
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
  const q = await ev(() => { const q = [...window.__home.PAY.HERDS.values()].find(h => h.type === 'arena'); return q && { id: q.id, x: q.x, z: q.z, bar: q.bar, start: q.start, out: q.out, x0: q.x0, z0: q.z0, x1: q.x1, z1: q.z1 }; });
  ok(q && q.bar.length === 3, 'the arena is a place with three barrels ' + JSON.stringify(q && q.bar));
  await wait(1200);
  const tr = await ev(id => { const q = window.__home.PAY.HERDS.get(id), PL = window.__scn.debug.PL; let up = 0, down = 0; for (let i = 0; i < PL.n; i++) { const x = PL.X[i], z = PL.Z[i]; if (x > q.x0 + 2 && x < q.x1 - 2 && z > q.z0 + 2 && z < q.z1 - 2) { if (PL.SX[i] < 0.01) down++; else up++; } } return { up, down }; }, q.id);
  ok(tr.up === 0, 'no trees standing in the arena ' + JSON.stringify(tr));
  await ev(([x, z]) => { const M = window.__map; M.startDrive(x, z); M.getOut(); const f = M.foot; f.x = x; f.z = z; f.target = null; }, q.out);
  await wait(1500);
  const m = await ev(id => { const M = window.__map, q = window.__home.PAY.HERDS.get(id); return M.MENUS.arena(q).rows.map(r => r.t); }, q.id);
  ok(m.some(t => /Run the barrels/.test(t)), 'arena menu has Run the barrels ' + JSON.stringify(m));
  const st = await ev(id => { const M = window.__map, q = window.__home.PAY.HERDS.get(id); M.MENUS.arena(q).rows.find(r => /Run the barrels/.test(r.t)).act(); const H = window.__horse; return { on: H.BR.on, horse: H.HRS.on, phase: H.BR.phase }; }, q.id);
  ok(st.on && st.horse && st.phase === 'wait', 'run starts in the alley, saddled up ' + JSON.stringify(st));
  await shot('B0-in-the-alley');
  // autopilot: aim beside each barrel, then circle it tight, then home
  const drive = (stopAt, maxSteps) => ev(([stopAt, maxSteps]) => {
    const H = window.__horse, BR = H.BR, f = window.__map.foot, j = H.joy; let n = 0;
    for (; n < maxSteps && BR.on; n++) {
      if (stopAt != null && BR.i >= stopAt && BR.phase === 'run') break;
      let tx, tz, push = -0.85;
      if (BR.phase === 'wait') [tx, tz] = BR.q.start, tx += 0, push = -0.7;
      else if (BR.i < 3) { const [bx, bz] = BR.q.bar[BR.i], d = Math.hypot(f.x - bx, f.z - bz), a = Math.atan2(f.z - bz, f.x - bx);
        if (d > 5.5) { const r = 3.2, ux = (bx - f.x) / d, uz = (bz - f.z) / d; tx = bx - uz * r; tz = bz + ux * r; }   // pass beside it
        else { tx = bx + Math.cos(a + 0.9) * 3.2; tz = bz + Math.sin(a + 0.9) * 3.2; push = -0.5; } }
      else [tx, tz] = BR.q.out;
      const dx = tx - f.x, dz = tz - f.z; f.camYaw = Math.atan2(-dx, -dz); j.x = 0; j.y = push;
      window.__motion.foot(0.05);
    }
    j.y = 0; return { n, i: BR.i, t: +BR.t.toFixed(2), on: BR.on, pen: BR.pen, last: BR.last };
  }, [stopAt, maxSteps]);
  const r1 = await drive(1, 1500); console.log('  after barrel 1', JSON.stringify(r1));
  await shot('B1-round-barrel-one');
  const r2 = await drive(2, 1500); console.log('  after barrel 2', JSON.stringify(r2));
  await shot('B2-going-to-three');
  const r3 = await drive(null, 2000); console.log('  finished', JSON.stringify(r3));
  ok(!r3.on && r3.last > 5 && r3.last < 60, 'clean run timed ' + JSON.stringify(r3));
  const saved = await ev(() => { const M = window.__map, H = window.__horse, id = H.BR.q.land; return { best: H.best(id), times: H.times(id), menu: M.MENUS.arena(H.BR.q).sub }; });
  ok(saved.best > 0 && /best/.test(saved.times) && /Your best/.test(saved.menu), 'best time saved and on the menu ' + JSON.stringify(saved));
  await shot('B3-finished');
  // a run you leave by getting off ends
  await ev(id => { const q = window.__home.PAY.HERDS.get(id); window.__horse.barrels(q); }, q.id);
  await ev(() => { window.__horse.off(); for (let i = 0; i < 3; i++) window.__motion.foot(0.05); });
  ok(await ev(() => !window.__horse.BR.on), 'getting off ends the run');
  console.log('errors', errs.length ? errs.join('\n') : 'none');
  console.log(fail.length ? `FAILED ${fail.length}` : 'ALL OK');
  await b.close(); process.exit(fail.length || errs.length ? 1 : 0);
})();
