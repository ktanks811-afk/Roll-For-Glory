// Fire pit (2026-11-30). Headless Chromium on the real game, files served from disk (no server).
// S = a folder holding npm/node_modules/three (three@0.128.0), OUT = dir for screenshots.
// Put a fire pit down, light it, sit on a log (energy comes back), roast s'mores, add a log, let it burn out, get up.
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
  ok(await put('firepit'), 'fire pit put down');
  await ev(() => window.__home.RANCH.planClose());
  const q = await ev(() => { const q = [...window.__home.PAY.HERDS.values()].find(h => h.type === 'firepit'); return q && { id: q.id, x: q.x, z: q.z, seats: q.seats, poles: q.poles }; });
  ok(q && q.seats.length === 3 && q.poles.length === 4, 'the fire pit is a place with 3 seats and 4 poles ' + JSON.stringify(q && q.seats));
  const stand = ([x, z, tx, tz]) => ev(([x, z, tx, tz]) => { const M = window.__map, f = M.foot; if (!f.on) { M.startDrive(x, z); M.getOut(); } f.x = x; f.z = z; f.target = null; f.yaw = f.camYaw = Math.atan2(x - tx, z - tz); f.holder.position.set(x, 0, z); f.holder.rotation.y = f.yaw; }, [x, z, tx, tz]);
  await stand([q.x + 3, q.z + 7, q.x, q.z]); await wait(1500); await stand([q.x + 3, q.z + 7, q.x, q.z]); await wait(1200);
  const menu = id => ev(id => window.__map.MENUS.firepit(window.__home.PAY.HERDS.get(id)).rows.map(r => r.t + ' | ' + r.btn), id);
  const m0 = await menu(q.id); ok(/Light the fire \| \$4/.test(m0[0]) && /Sit by the fire/.test(m0[1]) && /\$3/.test(m0[2]), 'fire pit card ' + JSON.stringify(m0));
  const lit = await ev(id => { const M = window.__map, q = window.__home.PAY.HERDS.get(id), c0 = M.S.cash; M.MENUS.firepit(q).rows[0].act(); try { document.getElementById('menu').hidden = true; } catch (e) {} window.__fire.sync(0.05); const v = window.__fire.FPV.get(id); return { paid: c0 - M.S.cash, left: window.__fire.fpS(id).left, flames: v && v.flames.every(f => f.m.visible) }; }, q.id);
  ok(lit.paid === 4 && lit.left > 230 && lit.flames, 'lit the fire, flames up ' + JSON.stringify(lit));
  await ev(() => { for (let i = 0; i < 20; i++) window.__fire.sync(0.05); }); await wait(600); await shot('F0-lit');
  const sit = await ev(id => { const M = window.__map, q = window.__home.PAY.HERDS.get(id); M.MENUS.firepit(q).rows[1].act(); M.S.energy = 40; const f = M.foot, [sx, sz] = q.seats[window.__fire.SIT.i]; return { on: window.__fire.SIT.on, at: +Math.hypot(f.x - sx, f.z - sz).toFixed(2), hbk: window.__hbk }; }, q.id);
  ok(sit.on && sit.at < 0.05 && sit.hbk < 0.01, 'sat down on a log ' + JSON.stringify(sit));
  const en = await ev(() => { const M = window.__map; for (let i = 0; i < 40; i++) window.__motion.foot(0.05); const e0 = M.S.energy; window.__fire.sync(20); return { e0, e1: M.S.energy, still: window.__fire.SIT.on }; });
  ok(en.still && en.e1 > en.e0 + 5, 'energy comes back by the fire ' + JSON.stringify(en));
  const sm = await ev(id => { const M = window.__map, q = window.__home.PAY.HERDS.get(id); M.S.hunger = 30; M.MENUS.firepit(q).rows[2].act(); return M.S.hunger; }, q.id);
  ok(sm === 40, 's\'mores: food +10 ' + sm);
  await ev(() => window.__map.setTime('night')); await wait(400);
  await ev(id => { const M = window.__map, f = M.foot; const q = window.__home.PAY.HERDS.get(id); f.camYaw = f.yaw + 0.5; for (let i = 0; i < 20; i++) window.__motion.foot(0.05); window.__fire.sync(0.05); }, q.id);
  await wait(800); await shot('F1-night-sitting');
  const lg = await ev(id => { const M = window.__map, q = window.__home.PAY.HERDS.get(id), F = window.__fire.fpS(id), l0 = F.left; M.MENUS.firepit(q).rows[0].act(); return { l0: Math.round(l0), l1: Math.round(F.left) }; }, q.id);
  ok(lg.l1 >= lg.l0 + 119, 'another log on ' + JSON.stringify(lg));
  const out = await ev(id => { window.__fire.sync(400); window.__fire.sync(400); const v = window.__fire.FPV.get(id); return { left: window.__fire.fpS(id).left, flames: v.flames.some(f => f.m.visible) }; }, q.id);
  ok(out.left === 0 && !out.flames, 'it burns out ' + JSON.stringify(out));
  const up = await ev(() => { window.__fire.up(); return { on: window.__fire.SIT.on, hbk: window.__hbk || 0, btn: document.getElementById('fpbtn').style.display }; });
  ok(!up.on && !up.hbk && up.btn === 'none', 'got up ' + JSON.stringify(up));
  await ev(() => window.__map.setTime('day'));
  console.log('errors', errs.length ? errs.join('\n') : 'none');
  console.log(fail.length ? `FAILED ${fail.length}` : 'ALL OK');
  await b.close(); process.exit(fail.length || errs.length ? 1 : 0);
})();
