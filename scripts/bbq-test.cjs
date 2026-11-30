// BBQ pit (2026-11-30). Headless Chromium on the real game, files served from disk (no server).
// S = a folder holding npm/node_modules/three (three@0.128.0), OUT = dir for screenshots.
// Put a BBQ pit on your land, smoke a brisket holding the pocket with split oak, overcook ribs on a hot fire, pull, eat, sell plates with garden sides.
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
  ok(await put('smoker'), 'BBQ pit put down');
  await ev(() => window.__home.RANCH.planClose());
  const q = await ev(() => { const q = [...window.__home.PAY.HERDS.values()].find(h => h.type === 'smoker'); return q && { id: q.id, x: q.x, z: q.z, stack: q.stack }; });
  ok(q && q.stack, 'the pit is a place ' + JSON.stringify(q));
  await ev(([x, z, tx, tz]) => { const M = window.__map; M.startDrive(x, z); M.getOut(); const f = M.foot; f.x = x; f.z = z; f.target = null; f.yaw = f.camYaw = Math.atan2(x - tx, z - tz); }, [q.x + 4, q.z + 7, q.x, q.z - 1]);
  await wait(1500);
  const menu = id => ev(id => window.__map.MENUS.smoker(window.__home.PAY.HERDS.get(id)).rows.map(r => r.t + ' | ' + r.btn), id);
  const m0 = await menu(q.id); ok(/cold/.test(m0[0]) && m0.filter(t => /Put on/.test(t)).length === 3, 'pit card: temp, three meats ' + JSON.stringify(m0));
  await shot('B0-pit');
  // brisket, run by a pitmaster: a split whenever the box gets low
  const bk = await ev(id => { const M = window.__map, B = window.__bbq, q = window.__home.PAY.HERDS.get(id), c0 = M.S.cash; B.put(q, 'brisket'); const P = B.pitS(id); let splits = 0, lo = 999, hi = 0, t = 0;
    for (; t < 900 && !(P.k && P.t >= 300); t++) { if (P.fuel < 3.4) { B.wood(q); splits++; } B.step(1); if (t > 120) { lo = Math.min(lo, P.temp); hi = Math.max(hi, P.temp); } }
    return { t, splits, lo: Math.round(lo), hi: Math.round(hi), q: Math.round(P.q), paid: c0 - M.S.cash }; }, q.id);
  ok(bk.t < 520 && bk.q >= 85 && bk.lo >= 205 && bk.hi <= 300, 'brisket held in the pocket comes out good ' + JSON.stringify(bk));
  await ev(() => { for (let i = 0; i < 40; i++) window.__bbq.sync(0.1); }); await wait(500); await shot('B1-smoking');
  const pull = await ev(id => { const M = window.__map, q = window.__home.PAY.HERDS.get(id); M.MENUS.smoker(q).rows.find(r => /done!/.test(r.t)).act(); return JSON.parse(JSON.stringify(window.__bbq.plates())); }, q.id);
  ok(pull.brisket && pull.brisket.n === 14 && pull.brisket.q >= 85, 'pulled 14 plates of brisket ' + JSON.stringify(pull));
  // ribs on a roaring fire: done quick but dried out
  const rb = await ev(id => { const B = window.__bbq, q = window.__home.PAY.HERDS.get(id); B.put(q, 'ribs'); const P = B.pitS(id); for (let i = 0; i < 6; i++) B.wood(q); let t = 0, hi = 0;
    for (; t < 600 && !(P.t >= 180); t++) { if (P.fuel < 5.5) B.wood(q); B.step(1); hi = Math.max(hi, P.temp); } return { t, q: Math.round(P.q), hi: Math.round(hi) }; }, q.id);
  ok(rb.hi > 320 && rb.q < 70, 'ribs on a roaring fire dry out ' + JSON.stringify(rb));
  await ev(() => { for (let i = 0; i < 40; i++) window.__bbq.sync(0.1); }); await wait(500); await shot('B2-roaring');
  const m2 = await menu(q.id); ok(m2.some(t => /too hot/.test(t)) && m2.some(t => /Pork ribs · done!/.test(t)), 'the card says too hot, ribs done ' + JSON.stringify(m2.slice(0, 2)));
  const eat = await ev(id => { const M = window.__map, B = window.__bbq, q = window.__home.PAY.HERDS.get(id); B.pull(q); M.S.hunger = 20; M.MENUS.smoker(q).rows.find(r => /Eat a plate/.test(r.t)).act(); return { food: Math.round(M.S.hunger), pl: JSON.parse(JSON.stringify(B.plates())) }; }, q.id);
  ok(eat.food > 55 && eat.pl.brisket.n === 13 && eat.pl.ribs.n === 8, 'eat a plate ' + JSON.stringify(eat));
  const sell = await ev(id => { const M = window.__map, B = window.__bbq, q = window.__home.PAY.HERDS.get(id); window.__crops.pantry().corn = 5; window.__crops.pantry().pepper = 2; const plain = B.worth(false), w = B.worth(true), c0 = M.S.cash; M.MENUS.smoker(q).rows.find(r => /Plates/.test(r.t)).act(); return { plain, w, got: M.S.cash - c0, left: Object.keys(B.plates()).length, corn: window.__crops.pantry().corn, pepper: window.__crops.pantry().pepper }; }, q.id);
  ok(sell.w === sell.plain + 21 && sell.got === sell.w && sell.left === 0 && sell.corn === 0 && sell.pepper === 0, 'sell plates, garden corn and jalapeños go on as sides ' + JSON.stringify(sell));
  const cool = await ev(id => { const B = window.__bbq, P = B.pitS(id); for (let i = 0; i < 600; i++) B.step(1); return { fuel: P.fuel, temp: Math.round(P.temp) }; }, q.id);
  ok(cool.fuel === 0 && cool.temp < 100, 'the fire burns out and the pit cools ' + JSON.stringify(cool));
  console.log('errors', errs.length ? errs.join('\n') : 'none');
  console.log(fail.length ? `FAILED ${fail.length}` : 'ALL OK');
  await b.close(); process.exit(fail.length || errs.length ? 1 : 0);
})();
