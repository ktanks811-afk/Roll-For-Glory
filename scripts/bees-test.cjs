// Bee yard (2026-11-30). Headless Chromium on the real game, files served from disk (no server).
// S = a folder holding npm/node_modules/three (three@0.128.0), OUT = dir for screenshots.
// Put a bee yard (and a garden) down, bees fly to the flowers, nights fill the supers (+25% with the garden), get stung without smoke, smoke + harvest, jars sell, a hive swarms when left full.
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
  await ev(() => window.__home.RANCH.planClose());
  ok(await put('apiary'), 'bee yard put down');
  ok(await put('garden'), 'garden put down');
  await ev(() => window.__home.RANCH.planClose());
  await ev(() => { window.__map.setTime('day'); const W = window.__wx; if (W) { W.want = 'clear'; if (W.snap) W.snap(); W.rain = 0; } });
  const q = await ev(() => { const q = [...window.__home.PAY.HERDS.values()].find(h => h.type === 'apiary'); return q && { id: q.id, x: q.x, z: q.z, hives: q.hives, nf: q.flowers.length, land: q.land }; });
  ok(q && q.hives.length === 8 && q.nf === 10, 'the bee yard is a place with 8 hive stands and a flower patch');
  const stand = ([x, z, tx, tz]) => ev(([x, z, tx, tz]) => { const M = window.__map, f = M.foot; if (!f.on) { M.startDrive(x, z); M.getOut(); } f.x = x; f.z = z; f.target = null; f.yaw = f.camYaw = Math.atan2(x - tx, z - tz); f.holder.position.set(x, 0, z); f.holder.rotation.y = f.yaw; }, [x, z, tx, tz]);
  await stand([q.x + 2.5, q.z + 6, q.x, q.z]); await wait(1500); await stand([q.x + 2.5, q.z + 6, q.x, q.z]); await wait(1200);
  const menu = id => ev(id => window.__map.MENUS.apiary(window.__home.PAY.HERDS.get(id)).rows.map(r => r.t + ' | ' + r.btn), id);
  const m0 = await menu(q.id); ok(/Smoke the hives \| \$2/.test(m0[0]) && /0 lb of 120/.test(m0[1]) && /4 hives/.test(m0[2]) && /\$180/.test(m0[2]) && /veil/.test(m0[5]), 'bee yard card ' + JSON.stringify(m0));
  const fly = await ev(id => { for (let i = 0; i < 10; i++) window.__bees.sync(0.1); const v = window.__bees.BEV.get(id); return { n: v && v.inst.count, out: v && v.extra.children.length }; }, q.id);
  ok(fly.n === 48 && fly.out === 0, 'four hives of bees out working the flowers ' + JSON.stringify(fly));
  await wait(600); await shot('B0-bee-yard');
  // close up on the hives
  await stand([q.x + 1.6, q.z + 3.4, q.x - 0.6, q.z + 1.0]); await ev(() => { for (let i = 0; i < 10; i++) { window.__motion.foot(0.05); window.__bees.sync(0.05); } }); await wait(800); await shot('B1-hives-close');
  const nt = await ev(id => { const B = window.__bees, M = window.__map; B.night(M.S.day); B.night(M.S.day); return B.beeS(id).honey; }, q.id);
  ok(Math.abs(nt - 25) < 0.01, 'two nights, 4 hives, a garden on the land: 25 lb ' + nt);
  const st = await ev(([id, x, z]) => { const M = window.__map, f = M.foot; M.S.health = 100; f.x = x; f.z = z; f.holder.position.set(x, 0, z); window.__bees.sync(0.05); return M.S.health; }, [q.id, q.hives[1].ex, q.hives[1].ez]);
  ok(st === 96, 'walked up on an unsmoked hive: stung ' + st);
  const raw = await ev(id => { const M = window.__map, q = window.__home.PAY.HERDS.get(id), h0 = M.S.health; M.MENUS.apiary(q).rows[1].act(); return { dh: h0 - M.S.health, jars: window.__bees.jars() }; }, q.id);
  ok(raw.dh === 12 && raw.jars === 0, 'opening a hive with no smoke: stung all over, no honey ' + JSON.stringify(raw));
  const hv = await ev(id => { const M = window.__map, q = window.__home.PAY.HERDS.get(id), c0 = M.S.cash; M.MENUS.apiary(q).rows[0].act(); const paid = c0 - M.S.cash; for (let i = 0; i < 10; i++) window.__bees.sync(0.1); const v = window.__bees.BEV.get(id); const puffs = v.puffs.every(p => p.m.visible); M.MENUS.apiary(q).rows[1].act(); return { paid, puffs, jars: window.__bees.jars(), left: window.__bees.beeS(id).honey }; }, q.id);
  ok(hv.paid === 2 && hv.puffs && hv.jars === 25 && hv.left < 1, 'smoked, then pulled 25 jars ' + JSON.stringify(hv));
  await stand([q.x + 1.6, q.z + 3.4, q.x - 0.6, q.z + 1.0]); await ev(() => { for (let i = 0; i < 6; i++) { window.__motion.foot(0.05); window.__bees.sync(0.05); } }); await wait(600); await shot('B2-smoked');
  const by = await ev(id => { const M = window.__map, q = window.__home.PAY.HERDS.get(id), c0 = M.S.cash; M.MENUS.apiary(q).rows[2].act(); M.MENUS.apiary(q).rows[2].act(); window.__bees.sync(0.05); const v = window.__bees.BEV.get(id); return { paid: c0 - M.S.cash, hives: window.__bees.beeS(id).hives, extra: v.extra.children.length, n: v.inst.count }; }, q.id);
  ok(by.paid === 360 && by.hives === 6 && by.extra === 2 && by.n === 72, 'bought two hives, drawn on the back stands ' + JSON.stringify(by));
  const eat = await ev(id => { const M = window.__map, q = window.__home.PAY.HERDS.get(id); M.S.hunger = 30; const r = M.MENUS.apiary(q).rows; r[4].act(); return { food: M.S.hunger, jars: window.__bees.jars() }; }, q.id);
  ok(eat.food === 44 && eat.jars === 24, 'biscuits and honey ' + JSON.stringify(eat));
  const app = await ev(() => { const r = window.__ranchApp.menu().rows; return { goods: r[0].t + ' ' + r[0].s + ' | ' + r[0].btn, bee: (r.find(x => /Bee yard/.test(x.t)) || {}).s }; });
  ok(/24 🍯/.test(app.goods) && /\$288/.test(app.goods) && /6 hives/.test(app.bee || ''), 'the Ranch app shows the honey and the bee yard ' + JSON.stringify(app));
  const sell = await ev(id => { const M = window.__map, q = window.__home.PAY.HERDS.get(id), c0 = M.S.cash; M.MENUS.apiary(q).rows[3].act(); return { got: M.S.cash - c0, jars: window.__bees.jars() }; }, q.id);
  ok(sell.got === 288 && sell.jars === 0, 'sold the honey ' + JSON.stringify(sell));
  const sw = await ev(id => { const B = window.__bees, S = window.__map.S, b = B.beeS(id); b.honey = 180; const r1 = B.night(S.day), r2 = B.night(S.day); return { r1: r1.swarm, r2: r2.swarm, hives: b.hives }; }, q.id);
  ok(sw.r1 === 0 && sw.r2 === 1 && sw.hives === 5, 'full supers two nights: a hive swarmed ' + JSON.stringify(sw));
  const veil = await ev(([id, x, z]) => { const M = window.__map, f = M.foot, q = window.__home.PAY.HERDS.get(id); const r = M.MENUS.apiary(q).rows; r[r.length - 1].act(); M.S.health = 100; window.__bees.beeS(id).smoke = 0; f.x = x; f.z = z; f.holder.position.set(x, 0, z); for (let i = 0; i < 5; i++) window.__bees.sync(0.05); return { suit: M.S.beeSuit, h: M.S.health }; }, [q.id, q.hives[2].ex, q.hives[2].ez]);
  ok(veil.suit === 1 && veil.h === 100, 'with the veil on, no stings ' + JSON.stringify(veil));
  const night = await ev(id => { window.__map.setTime('night'); window.__bees.sync(0.05); return window.__bees.BEV.get(id).inst.count; }, q.id);
  ok(night === 0, 'the bees go in at night ' + night);
  await ev(() => window.__map.setTime('day'));
  console.log('errors', errs.length ? errs.join('\n') : 'none');
  console.log(fail.length ? `FAILED ${fail.length}` : 'ALL OK');
  await b.close(); process.exit(fail.length || errs.length ? 1 : 0);
})();
