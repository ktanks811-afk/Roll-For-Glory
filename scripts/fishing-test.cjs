// Fishing (2026-11-30). Headless Chromium on the real game, files served from disk (no server).
// S = a folder holding npm/node_modules/three (three@0.128.0), OUT = dir for screenshots.
// Put a stock pond on your land, Go fishing from its card (buys a rod), cast, the bobber dips, hook it, reel with the
// tension bar (an autopilot lets off when it runs), the fish goes in the cooler; sell the catch and fry one.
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
  ok(await put('pond'), 'stock pond put down');
  await ev(() => window.__home.RANCH.planClose());
  const q = await ev(() => { const q = [...window.__home.PAY.HERDS.values()].find(h => h.type === 'pond'); return q && { id: q.id, x: q.x, z: q.z, rx: q.rx, rz: q.rz }; });
  ok(q && q.rx > 5, 'the pond is a place ' + JSON.stringify(q));
  await ev(([x, z]) => { const M = window.__map; M.startDrive(x, z); M.getOut(); const f = M.foot; f.x = x; f.z = z; f.target = null; }, [q.x + q.rx + 6, q.z + 2]);
  await wait(1500);
  const m = await ev(id => window.__map.MENUS.pond(window.__home.PAY.HERDS.get(id)).rows.map(r => r.t + ' | ' + r.btn), q.id);
  ok(m.some(t => /Go fishing \| Fish \$75/.test(t)), 'pond menu: Go fishing (buy a rod) ' + JSON.stringify(m));
  const st = await ev(id => { const M = window.__map, c0 = M.S.cash; M.MENUS.pond(window.__home.PAY.HERDS.get(id)).rows[0].act(); const F = window.__fish.FSH; return { on: F.on, rod: !!(F.rod && F.rod.parent), paid: c0 - M.S.cash, st: F.st }; }, q.id);
  ok(st.on && st.rod && st.paid === 75 && st.st === 'idle', 'on the bank with a new rod ' + JSON.stringify(st));
  await shot('F0-on-the-bank');
  const step = n => ev(n => { for (let i = 0; i < n; i++) window.__motion.foot(0.05); }, n);
  let caught = null, tries = 0, sawFight = false;
  for (; tries < 6 && !caught; tries++) {
    await ev(() => { const F = window.__fish; F.press(true); F.press(false); F.FSH.biteAt = 0.4; });
    await step(14);
    const b = await ev(() => window.__fish.FSH.st);
    if (tries === 0) { ok(b === 'bite', 'the bobber dips: a bite ' + b); await shot('F1-bite'); }
    await ev(() => { const F = window.__fish; F.press(true); F.press(false); });
    // reel: hold unless it's running or the tension's high
    const r = await ev(() => { const F = window.__fish, FS = F.FSH; let n = 0, maxT = 0;
      for (; n < 1600 && FS.st === 'fight'; n++) { const want = !FS.run && FS.ten < 0.7; if (want !== FS.hold) F.press(want); maxT = Math.max(maxT, FS.ten); window.__motion.foot(0.05); if (n === 60) window.__shotNow = 1; }
      F.press(false); return { st: FS.st, n, maxT: +maxT.toFixed(2), last: FS.last, lost: FS.lost }; });
    console.log('  try', tries + 1, JSON.stringify(r));
    if (r.n > 60) sawFight = true;
    if (r.st === 'idle' && r.last) caught = r.last;
  }
  ok(!!caught, 'landed a fish ' + JSON.stringify(caught));
  await shot('F2-landed');
  // a fight mid-way, for the picture
  await ev(() => { const F = window.__fish; F.press(true); F.press(false); F.FSH.biteAt = 0.2; }); await step(8); await ev(() => { const F = window.__fish; F.press(true); F.press(false); F.press(true); }); await step(10);
  await shot('F3-fish-on');
  await ev(() => { const F = window.__fish; F.press(false); F.FSH.ten = 2; }); await step(2);
  const lost = await ev(() => window.__fish.FSH.lost); ok(/Snap/.test(lost || ''), 'too much tension snaps the line ' + lost);
  const sold = await ev(id => { const M = window.__map, F = window.__fish, q = window.__home.PAY.HERDS.get(id); F.cooler().push({ k: 'bass', lb: 4 }); const n = F.cooler().length, w = Math.round(F.worth()), c0 = M.S.cash; const h0 = M.S.hunger = 30;
    M.MENUS.pond(q).rows.find(r => /Fry one/.test(r.t)).act(); const ate = M.S.hunger - h0, n2 = F.cooler().length, w2 = Math.round(F.worth());
    M.MENUS.pond(q).rows.find(r => /Sell your catch/.test(r.t)).act(); return { n, n2, ate, got: M.S.cash - c0, w2, left: F.cooler().length }; }, q.id);
  ok(sold.ate === 35 && sold.n2 === sold.n - 1 && sold.got === sold.w2 && sold.left === 0, 'fry one (+35 food), sell the rest by the pound ' + JSON.stringify(sold));
  await ev(() => window.__fish.stop());
  ok(await ev(() => !window.__fish.FSH.on && !document.getElementById('fishui') || getComputedStyle(document.getElementById('fishui')).display === 'none'), 'Done puts the rod up');
  console.log('errors', errs.length ? errs.join('\n') : 'none');
  console.log(fail.length ? `FAILED ${fail.length}` : 'ALL OK');
  await b.close(); process.exit(fail.length || errs.length ? 1 : 0);
})();
