// Ranch grass (2026-11-30). Headless Chromium on the real game, files served from disk (no server).
// S = a folder holding npm/node_modules/three (three@0.128.0), OUT = dir for screenshots.
// Wild grass clumps stay out of what you build (gardens, coops, bee yards, pits) but still grow right up to the edges.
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
  for (const k of ['apiary', 'garden', 'coop', 'firepit']) ok(await put(k), k + ' put down');
  await ev(() => window.__home.RANCH.planClose());
  await ev(() => { window.__map.setTime('day'); const W = window.__wx; if (W) { W.want = 'clear'; if (W.snap) W.snap(); W.rain = 0; } });
  const Q = await ev(() => [...window.__home.PAY.HERDS.values()].filter(h => ['apiary', 'garden', 'coop', 'firepit'].includes(h.type)).map(q => ({ id: q.id, type: q.type, x: q.x, z: q.z })));
  const stand = ([x, z, tx, tz]) => ev(([x, z, tx, tz]) => { const M = window.__map, f = M.foot; if (!f.on) { M.startDrive(x, z); M.getOut(); } f.x = x; f.z = z; f.target = null; f.yaw = f.camYaw = Math.atan2(x - tx, z - tz); f.holder.position.set(x, 0, z); f.holder.rotation.y = f.yaw; }, [x, z, tx, tz]);
  const settle = async (x, z) => { for (let i = 0; i < 12; i++) { await wait(800); const d = await ev(([x, z]) => { const c = window.__map.cam().position; return Math.hypot(c.x - x, c.z - z); }, [x, z]); if (d < 8) break; } await wait(800); };
  // grass instances inside each footprint (the place's box less its pad: the coop's covers where the flock ranges), and in a 3 m ring outside it
  const count = () => ev(() => { const M = window.__map, E = window.__env.debug, T = M.ELAB.THREE, im = E.EG.im, m = new T.Matrix4(), p = new T.Vector3(), H = window.__home.PAY.HERDS, res = {};
    for (const q of H.values()) { if (!['apiary', 'garden', 'coop', 'firepit'].includes(q.type)) continue; const pd = { apiary: 1, garden: 2, coop: 5, firepit: 1 }[q.type], b = [q.x0 + pd, q.z0 + pd, q.x1 - pd, q.z1 - pd]; let inn = 0, ring = 0;
      for (let i = 0; i < im.count; i++) { im.getMatrixAt(i, m); p.setFromMatrixPosition(m); const ins = p.x > b[0] && p.x < b[2] && p.z > b[1] && p.z < b[3]; if (ins) inn++; else if (p.x > b[0] - 3 && p.x < b[2] + 3 && p.z > b[1] - 3 && p.z < b[3] + 3) ring++; }
      res[q.type] = { inn, ring }; }
    return res; });
  const yard = Q.find(q => q.type === 'apiary');
  await stand([yard.x + 2.5, yard.z + 6, yard.x, yard.z]); await settle(yard.x + 2.5, yard.z + 6);
  const c1 = await count(); console.log(JSON.stringify(c1));
  ok(c1.apiary && c1.apiary.inn === 0 && c1.apiary.ring > 10, 'no grass inside the bee yard, grass right up round it ' + JSON.stringify(c1.apiary));
  await shot('G0-bee-yard');
  for (const t of ['garden', 'coop', 'firepit']) {
    const q = Q.find(q => q.type === t); await stand([q.x + 3, q.z + 7, q.x, q.z]); await settle(q.x + 3, q.z + 7);
    const c = await count(); ok(c[t] && c[t].inn === 0 && c[t].ring > 10, `no grass inside the ${t}, grass round it ` + JSON.stringify(c[t]));
    await shot('G-' + t);
  }
  console.log('errors', errs.length ? errs.join('\n') : 'none');
  console.log(fail.length ? `FAILED ${fail.length}` : 'ALL OK');
  await b.close(); process.exit(fail.length || errs.length ? 1 : 0);
})();
