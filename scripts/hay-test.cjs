// Hay meadow + tractor (2026-11-30). Headless Chromium on the real game, files served from disk (no server).
// S = a folder holding npm/node_modules/three (three@0.128.0), OUT = dir for screenshots.
// Put a hay meadow down, climb on the tractor with the mower, mow the field into windrows, bale them, sell/feed bales, regrow.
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
  ok(await put('meadow'), 'hay meadow put down');
  await ev(() => window.__home.RANCH.planClose());
  const q = await ev(() => { const q = [...window.__home.PAY.HERDS.values()].find(h => h.type === 'meadow'); return q && { id: q.id, x: q.x, z: q.z, nx: q.nx, nz: q.nz, w: q.w, d: q.d }; });
  ok(q && q.nx === 19 && q.nz === 14, 'the meadow is a place with a 19x14 grid ' + JSON.stringify(q));
  const W = (lx, lz) => ev(([id, lx, lz]) => window.__hay.world(window.__home.PAY.HERDS.get(id), lx, lz), [q.id, lx, lz]);
  const [sx, sz] = await W(-q.w / 2 - 3, -q.d / 2 + 4);
  await ev(([x, z]) => { const M = window.__map; M.startDrive(x, z); M.getOut(); const f = M.foot; f.x = x; f.z = z; f.target = null; }, [sx, sz]);
  await wait(1500);
  const st = await ev(id => { const H = window.__hay.hayS(window.__home.PAY.HERDS.get(id)); return { stand: (H.c.match(/0/g) || []).length, shed: (H.c.match(/x/g) || []).length }; }, q.id);
  ok(st.stand > 200 && st.shed > 0, 'the meadow starts tall (shed corner left out) ' + JSON.stringify(st));
  const menu = id => ev(id => window.__map.MENUS.meadow(window.__home.PAY.HERDS.get(id)).rows.map(r => r.t + ' | ' + r.btn), id);
  const m0 = await menu(q.id); ok(/100% standing/.test(m0[0]) && m0.some(t => /Mow the meadow \| Mow/.test(t)), 'meadow card ' + JSON.stringify(m0));
  const on = await ev(id => { const M = window.__map, q = window.__home.PAY.HERDS.get(id); M.MENUS.meadow(q).rows.find(r => /Mow the meadow/.test(r.t)).act(); const f = M.foot; return { on: window.__hay.TRC.on, tool: window.__hay.TRC.tool, hbk: window.__hbk }; }, q.id);
  ok(on.on && on.tool === 'mow', 'on the tractor with the mower ' + JSON.stringify(on));
  // drive it for real a little: face down the field and push
  const drove = await ev(([id, yaw]) => { const M = window.__map, f = M.foot; f.yaw = f.camYaw = yaw; f.holder.rotation.y = yaw; let w0 = window.__hay.TRC.worked; for (let i = 0; i < 40; i++) { f.vx = -Math.sin(yaw) * 3; f.vz = -Math.cos(yaw) * 3; f.x += f.vx * 0.05; f.z += f.vz * 0.05; f.holder.position.set(f.x, 0, f.z); window.__motion.foot(0.05); } return window.__hay.TRC.worked - w0; }, [q.id, await ev(([x, z, tx, tz]) => Math.atan2(x - tx, z - tz), [sx, sz, ...(await W(0, -q.d / 2 + 4))])]);
  ok(drove > 0, 'driving the tractor mows the hay behind it ' + drove);
  // the rest of the field, row by row (half of it for the picture)
  const mowRows = (from, to) => ev(([id, from, to]) => { const Hy = window.__hay, q = window.__home.PAY.HERDS.get(id); let n = 0;
    for (let lz = -q.d / 2 + 2 + from * 2.6; lz < -q.d / 2 + 2 + to * 2.6 && lz < q.d / 2 - 1; lz += 2.6) for (let lx = -q.w / 2 + 1; lx < q.w / 2 - 1; lx += 0.5) { const [x, z] = Hy.world(q, lx, lz); n += Hy.work(q, x, z, 'mow'); } return n; }, [q.id, from, to]);
  await mowRows(0, 5);
  const [mx, mz] = await W(2, 0);
  await ev(([x, z, yaw]) => { const f = window.__map.foot; f.x = x; f.z = z; f.yaw = f.camYaw = yaw; f.holder.position.set(x, 0, z); f.holder.rotation.y = yaw; f.vx = f.vz = 0; }, [mx, mz, Math.PI / 2 + 0.6]);
  await ev(() => { window.__hay.sync(); for (let i = 0; i < 6; i++) window.__motion.foot(0.05); }); await wait(800); await shot('T1-mowing');
  await mowRows(5, 20);
  const cut = await ev(id => { const H = window.__hay.hayS(window.__home.PAY.HERDS.get(id)); return { stand: (H.c.match(/0/g) || []).length, cut: (H.c.match(/1/g) || []).length, day: H.cutDay }; }, q.id);
  ok(cut.stand === 0 && cut.cut > 200, 'the whole meadow mowed into windrows ' + JSON.stringify(cut));
  // swap to the baler and bale it
  const bl = await ev(id => { const M = window.__map, Hy = window.__hay, q = window.__home.PAY.HERDS.get(id); Hy.off(true); M.MENUS.meadow(q).rows.find(r => /Bale the windrows/.test(r.t)).act(); const tool = Hy.TRC.tool;
    for (let lz = -q.d / 2 + 1.6; lz < q.d / 2 - 1; lz += 1.6) for (let lx = -q.w / 2 + 1; lx < q.w / 2 - 1; lx += 0.5) { const [x, z] = Hy.world(q, lx, lz); Hy.work(q, x, z, 'bale'); }
    const H = Hy.hayS(q); return { tool, left: (H.c.match(/1/g) || []).length, baled: (H.c.match(/2/g) || []).length, bales: H.bales.length, acc: H.acc }; }, q.id);
  ok(bl.tool === 'bale' && bl.left === 0 && bl.bales === Math.floor(bl.baled / 6), 'baled every windrow, a bale per six cells ' + JSON.stringify(bl));
  await ev(([x, z, yaw]) => { const f = window.__map.foot; f.x = x; f.z = z; f.yaw = f.camYaw = yaw; f.holder.position.set(x, 0, z); f.holder.rotation.y = yaw; }, [mx, mz, Math.PI / 2 + 0.6]);
  await ev(() => { window.__hay.sync(); for (let i = 0; i < 6; i++) window.__motion.foot(0.05); }); await wait(800); await shot('T2-baled');
  const fd = await ev(id => { const M = window.__map, Hy = window.__hay, q = window.__home.PAY.HERDS.get(id); Hy.off(true); const b0 = Hy.hayS(q).bales.length; const ok1 = Hy.feed(q); return { ok1, used: b0 - Hy.hayS(q).bales.length, fed: (M.S.ranchFed || {})[q.land] === M.S.day, again: Hy.feed(q) }; }, q.id);
  ok(fd.ok1 && fd.used === 2 && fd.fed && !fd.again, 'two bales feed the herd once a day ' + JSON.stringify(fd));
  const sl = await ev(id => { const M = window.__map, q = window.__home.PAY.HERDS.get(id), n = window.__hay.hayS(q).bales.length, c0 = M.S.cash; M.MENUS.meadow(q).rows.find(r => /Round bales/.test(r.t)).act(); return { n, got: M.S.cash - c0, left: window.__hay.hayS(q).bales.length }; }, q.id);
  ok(sl.got === sl.n * 35 && sl.left === 0, 'sold the bales ' + JSON.stringify(sl));
  const rg = await ev(id => { const P = window.__home.PAY, q = P.HERDS.get(id), H = () => window.__hay.hayS(q); P.sleep(); const a = (H().c.match(/0/g) || []).length; P.sleep(); P.sleep(); return { after1: a, after3: (H().c.match(/0/g) || []).length }; }, q.id);
  ok(rg.after1 === 0 && rg.after3 === st.stand, 'grows back three days after the cut ' + JSON.stringify(rg));
  await ev(([x, z, tx, tz]) => { const f = window.__map.foot; f.x = x; f.z = z; f.yaw = f.camYaw = Math.atan2(x - tx, z - tz); f.holder.position.set(x, 0, z); f.holder.rotation.y = f.yaw; }, [...(await W(-15, 8)), q.x + 4, q.z - 2]);
  await ev(id => { const M = window.__map, q = window.__home.PAY.HERDS.get(id); M.MENUS.meadow(q).rows.find(r => /Mow the meadow/.test(r.t)).act(); window.__hay.sync(); for (let i = 0; i < 6; i++) window.__motion.foot(0.05); }, q.id); await wait(800); await shot('T0-tall');
  const off = await ev(() => { window.__hay.off(); const M = window.__map; return { on: window.__hay.TRC.on, hbk: window.__hbk || 0, btn: document.getElementById('trbtn').style.display }; });
  ok(!off.on && !off.hbk && off.btn === 'none', 'park the tractor ' + JSON.stringify(off));
  console.log('errors', errs.length ? errs.join('\n') : 'none');
  console.log(fail.length ? `FAILED ${fail.length}` : 'ALL OK');
  await b.close(); process.exit(fail.length || errs.length ? 1 : 0);
})();
