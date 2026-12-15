// Chain drape shots (2026-12-15): wear chains and photograph the neck from several sides, for any looks.
// S = folder with npm/node_modules/three (three@0.128.0), OUT = shots, ROOT = game folder (default this repo), SET = chain:preset,..., LENS = [inches,...],
// LOOK = starting look JSON, LOOKS = [{n, ...look}], VIEWS = prof,front,34,back,wide,side. Logs "jewel drape ms ... len ... want ..." per chain.
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const path = require('path'), fs = require('fs');
const S = process.env.S, OUT = process.env.OUT || '.', ROOT = process.env.ROOT || path.resolve(__dirname, '..');
const TYPES = { html: 'text/html', js: 'application/javascript', json: 'application/json', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', m4a: 'audio/mp4', mp3: 'audio/mpeg', css: 'text/css', svg: 'image/svg+xml', glb: 'model/gltf-binary' };
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null, on = k => !ONLY || ONLY.includes(k);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] });
  const ctx = await b.newContext({ viewport: { width: +(process.env.VW || 844), height: +(process.env.VH || 390) }, hasTouch: true, isMobile: true, deviceScaleFactor: +(process.env.DPR || 1) });
  const X = +(process.env.X || 600), Z = +(process.env.Z || -150);
  const save = { v: 1, made: true, name: 'Kimari', cash: 400000, bank: 2000000, car: { id: 'chevrolet_caprice_classic_box_chevy_1986', color: '#14161c', cond: { body: 100, lights: 100, tires: 100, engine: 100, trans: 100 }, fuel: 1, oil: 100, mods: {} }, at: { x: X, z: Z, yaw: 0, foot: true, fx: X + 3, fz: Z, fyaw: 0 }, wear: { top: 'tee_white', bottom: 'jeans_blue', hat: '', shoes: '' } };
  await ctx.addInitScript(s => { try { localStorage.setItem('mw3d.save.v1', s); } catch (e) {} }, JSON.stringify(save));
  const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 600)));
  pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|supabase/i.test(m.text())) errs.push('console ' + m.text().slice(0, 300)); if (/jewel|bench/i.test(m.text())) console.log('page:', m.text().slice(0, 300)); });
  await pg.route(/cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/(.*)$/, (r, req) => { const p = req.url().split('three@0.128.0/')[1]; r.fulfill({ path: S + '/npm/node_modules/three/' + p, contentType: 'application/javascript' }); });
  await pg.route(/supabase/, r => r.abort());
  const fcache = {};
  await pg.route(/fonts\.(googleapis|gstatic)\.com/, (r, req) => {
    try { const u = req.url(); const body = fcache[u] || (fcache[u] = execFileSync('curl', ['-s', '-A', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36', u], { maxBuffer: 1 << 24 }));
      r.fulfill({ body, contentType: /googleapis/.test(u) ? 'text/css' : 'font/woff2', headers: { 'access-control-allow-origin': '*' } }); } catch (e) { r.abort(); }
  });
  await pg.route(/^http:\/\/game\.test\/(.*)$/, (r, req) => {
    const p = decodeURIComponent(new URL(req.url()).pathname).replace(/^\/+/, '') || 'index.html', f = path.join(ROOT, p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ path: f, contentType: TYPES[path.extname(f).slice(1)] || 'application/octet-stream' });
  });
  await ctx.addInitScript(l => { window.__jwDebug = 1; window.__LENS = l; }, JSON.parse(process.env.LENS || 'null')); await pg.goto('http://game.test/index.html?test=1&net=local');
  await pg.waitForFunction(() => window.__map && window.__map.ready && window.__jewel && window.__photo, null, { timeout: 400000, polling: 1000 });
  const ev = (f, a) => pg.evaluate(f, a), wait = ms => pg.waitForTimeout(ms);
  const shot = async (n, ms = 2500) => { await wait(ms); await pg.screenshot({ path: path.join(OUT, (process.env.TAG || '') + n + '.png'), timeout: 120000 }); console.log('shot', n); };
  const fail = []; const ok = (c, m) => { if (!c) fail.push(m); console.log(c ? 'ok  ' : 'FAIL', m); };
  await ev(() => { const M = window.__map; try { M.closeCreator(); } catch (e) {} if (window.__cops) window.__cops.COP.noPop = true; });
  await wait(4000);
  const J = () => window.__jewel;
  // places
  const pl = await ev(() => { const D = window.__jewel.data(); const all = D ? D.P : []; return all.filter(p => p.type === 'jeweler').map(p => p.name + '@' + p.x + ',' + p.z); }).catch(() => []);
  console.log('jewelers', pl); ok(pl.length === 2, 'two jewelers on the map');
  const benchWait = () => pg.waitForFunction(() => { const B = window.__jewel.JB; return B.on && !B.busy && (B.item || B.tab === 'mine'); }, null, { timeout: 180000, polling: 300 });
  // ---- fit close-ups: wear a full set, aim the photo camera at each piece ----
  const SET = process.env.SET || 'chain:2,chain:0,watch:0,more:0,more:3,more:5,more:6';
  if (process.env.LOOK) await ev(l => { const S = window.__guns.S, L = JSON.parse(l); if (L.top) { S.wear.top = L.top; delete L.top; } S.look = Object.assign(S.look || {}, L); }, process.env.LOOK);
  await ev(set => { const W = window.__jewel, JW = W.JW, S = window.__guns.S; S.jewels = set.split(',').map((t, i) => { const [k, p] = t.split(':'); const o = { ...JW.DEF[k], ...JW.PRESETS[k][+p][1] }; if (k === 'chain' && window.__LENS) o.length = window.__LENS[i] || o.length; return { id: 'f' + i, k, o, name: t, price: 1 }; }); S.wear.jw = []; for (const j of S.jewels) W.jwWear(j.id, true); }, SET);
  await wait(1500);
  await ev(async () => { await window.__guns.ME.upper.userData.jwReady; const P = window.__photo; P.pmOpen(); P.PM.pose = 0; });
  const aim = async (n, find, yaw, dist, pitch, bare) => {
    if (process.env.FIT && !n.includes(process.env.FIT)) return;
    await ev(([find, yaw, dist, pitch, bare, hide]) => {
      const M = window.__guns.ME, P = window.__photo, f = window.__guns.foot; M.root.updateMatrixWorld(true);
      let o = null; M.root.traverse(x => { if (!o && x.name === find) o = x; });
      if (!o && find === 'jw:grillz') { const mo = M.head.userData.mouth; if (mo) { o = new THREE.Object3D(); o.position.set(0, mo.seam, mo.zs); M.head.add(o); o.updateMatrixWorld(true); } }
      if (hide) hide.split(',').forEach(i => { const c = M.head.children[+i]; if (c) c.visible = false; });
      const c = new THREE.Vector3(); if (o) { new THREE.Box3().setFromObject(o).getCenter(c); if (!o.children.length && !o.isMesh) o.getWorldPosition(c); }
      if (find === 'EarringR' && o) o.getWorldPosition(c);
      const h = f.holder.position; P.PM.off.set(c.x - h.x, 0, c.z - h.z); P.PM.lift = c.y - h.y - 1.45;
      P.PM.yaw = f.yaw + Math.PI + yaw; P.PM.dist = dist * 3.5; P.PM.pitch = pitch; P.PM.fov = 9; /* camera near plane is 0.5 m: back off and zoom in */
      M.upper.children[0].visible = !bare;
    }, [find, yaw, dist, pitch, !!bare, process.env.HIDE || '']);
    await wait(2600); await pg.screenshot({ path: path.join(OUT, (process.env.TAG || '') + n + '.png'), timeout: 120000 }); console.log('shot', n);
  };
  const prof = async (n, yaw, dist, pitch, liftAdj = 0) => {
    await ev(([yaw, dist, pitch, liftAdj]) => {
      const M = window.__guns.ME, P = window.__photo, f = window.__guns.foot; M.root.updateMatrixWorld(true);
      let o = null; M.root.traverse(x => { if (!o && x.name === 'jw:neck') o = x; });
      const c = new THREE.Vector3(); new THREE.Box3().setFromObject(o).getCenter(c);
      const h = f.holder.position; P.PM.off.set(c.x - h.x, 0, c.z - h.z); P.PM.lift = c.y - h.y - 1.45 + liftAdj;
      P.PM.yaw = f.yaw + Math.PI + yaw; P.PM.dist = dist * 3.5; P.PM.pitch = pitch; P.PM.fov = 9;
    }, [yaw, dist, pitch, liftAdj]);
    await wait(2600); await pg.screenshot({ path: path.join(OUT, (process.env.TAG || '') + n + '.png'), timeout: 120000 }); console.log('shot', n);
  };
  const LOOKS = JSON.parse(process.env.LOOKS || '[{"n":"base"}]'), VIEWS = (process.env.VIEWS || 'front,side,34,back').split(',');
  const VV = { front: [0, 0.75, 0.05], side: [Math.PI / 2, 0.75, 0.0], 34: [0.7, 0.75, 0.1], back: [Math.PI * 0.85, 0.75, 0.25], wide: [0.9, 2.0, 0.1, -0.3], prof: [-Math.PI / 2, 0.9, 0.0, -0.05] };
  for (const L of LOOKS) {
    const t0 = await ev(async L => { const W = window.__jewel, S = window.__guns.S; L = { ...L }; delete L.n; if (L.top) { S.wear.top = L.top; delete L.top; } S.look = Object.assign(S.look || {}, L); const t = performance.now(); for (const j of S.jewels) { W.jwWear(j.id, false); } for (const j of S.jewels) W.jwWear(j.id, true); await new Promise(r => setTimeout(r, 300)); await window.__guns.ME.upper.userData.jwReady; return performance.now() - t; }, L);
    console.log('look', L.n, 'built in', Math.round(t0), 'ms');
    for (const v of VIEWS) await prof(L.n + '-' + v, ...VV[v]);
  }
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
