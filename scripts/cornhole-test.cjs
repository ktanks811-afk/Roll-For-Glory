// Cornhole (2026-11-30). Headless Chromium on the real game, files served from disk (no server).
// S = a folder holding npm/node_modules/three (three@0.128.0), OUT = dir for screenshots.
// Put the boards down, play Hank for $100: a bag in the hole, one on the board, one in the dirt, the meter, a whole game to 21.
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
  ok(await put2('cornhole', +(process.env.CZ || 60), +(process.env.CX || 60)), 'cornhole boards put down');
  await ev(() => window.__home.RANCH.planClose());
  await ev(() => { window.__map.setTime('day'); const W = window.__wx; if (W) { W.want = 'clear'; if (W.snap) W.snap(); W.rain = 0; } });
  const q = await ev(() => { const q = [...window.__home.PAY.HERDS.values()].find(h => h.type === 'chole'); return q && { id: q.id, x: q.x, z: q.z }; });
  ok(q, 'the boards are a place');
  const m0 = await ev(id => window.__map.MENUS.chole(window.__home.PAY.HERDS.get(id)).rows.map(r => r.t + ' | ' + r.btn), q.id);
  ok(m0.length === 2 && /\$100/.test(m0[1]), 'cornhole card ' + JSON.stringify(m0));
  await ev(id => { const M = window.__map, f = M.foot, q = window.__home.PAY.HERDS.get(id); if (!f.on) { M.startDrive(q.x + 2, q.z + 2); M.getOut(); } f.x = q.x + 2; f.z = q.z + 2; f.holder.position.set(f.x, 0, f.z); }, q.id);
  await wait(1500);
  const st = await ev(id => { const M = window.__map, C = window.__cornhole, q = window.__home.PAY.HERDS.get(id), c0 = M.S.cash; const r = C.start(q, 100); C.CHS.freeze = true; C.CHS.noise = false; return { r, paid: c0 - M.S.cash, ideal: +C.ideal('me').toFixed(3) }; }, q.id);
  ok(st.r && st.paid === 100 && st.ideal > 0.2 && st.ideal < 0.8, 'game on for $100 ' + JSON.stringify(st));
  // throw one and run it until it settles
  const pitch = (dp, aim) => ev(([dp, aim]) => { const C = window.__cornhole, S = C.CHS; for (let i = 0; i < 200 && !(S.st === 'ready' && S.turn === 'me'); i++) C.step(0.05, true);
    C.throw('me', C.ideal('me') + dp, aim); const b = S.cur; for (let i = 0; i < 200 && S.st === 'fly'; i++) C.step(0.02, true); return { sc: b.score, st: b.st, p: b.p.map(v => +v.toFixed(2)), n: S.n }; }, [dp, aim]);
  const h = await pitch(0, 0);
  ok(h.sc === 3, 'a perfect pitch drops in the hole ' + JSON.stringify(h));
  const sh = await pitch(-0.09, 0.02);
  ok(sh.sc === 1 || sh.sc === 3, 'a short one lands on the board ' + JSON.stringify(sh));
  const lg = await pitch(0.22, 0);
  ok(lg.sc === 0 && lg.p[2] < -5.2, 'a long one goes over into the dirt ' + JSON.stringify(lg));
  const ai = await ev(() => { const S = window.__cornhole.CHS; return S.bags.filter(b => b.who === 'ai').map(b => b.score); });
  ok(ai.length >= 2 && ai.every(s => s === 3), 'Hank threw between yours (no wobble = holes) ' + JSON.stringify(ai));
  await ev(() => { const C = window.__cornhole, S = C.CHS; for (let i = 0; i < 400 && !(S.st === 'ready' && S.turn === 'me'); i++) C.step(0.05, true); C.throw('me', C.ideal('me') - 0.03, 0.01); for (let i = 0; i < 200 && S.st === 'fly'; i++) C.step(0.02, true); });
  await wait(1200); await shot('C0-bags-on-the-boards');
  // the meter: tap, let it run, tap
  const tap = await ev(() => { const C = window.__cornhole, S = C.CHS; for (let i = 0; i < 400 && !(S.st === 'ready' && S.turn === 'me'); i++) C.step(0.05, true);
    C.press(); for (let i = 0; i < 9; i++) C.step(0.05, true); const m = S.m, st = S.st; return { m: +m.toFixed(2), st }; });
  ok(tap.st === 'power' && tap.m > 0.4 && tap.m < 0.6, 'the meter climbs ' + JSON.stringify(tap));
  await wait(900); await shot('C1-winding-up');
  const rel = await ev(() => { const C = window.__cornhole, S = C.CHS; C.press(); return { st: S.st, who: S.cur && S.cur.who }; });
  ok(rel.st === 'fly' && rel.who === 'me', 'tap again lets it go ' + JSON.stringify(rel));
  // play the rest out with a little wobble on both sides
  const g = await ev(() => { const C = window.__cornhole, S = C.CHS, M = window.__map, c0 = M.S.cash; S.noise = true; let inns = 0;
    for (let i = 0; i < 40000 && S.st !== 'over'; i++) { if (S.st === 'ready' && S.turn === 'me') C.throw('me', C.ideal('me') + (Math.random() - 0.5) * 0.12, (Math.random() - 0.5) * 0.03); C.step(0.05, true); }
    const K = C.choleS(); return { st: S.st, score: S.score, inn: S.inn, w: K.w, l: K.l, won: M.S.cash - c0, last: S.last }; });
  ok(g.st === 'over' && Math.max(g.score.me, g.score.ai) >= 21 && g.w + g.l === 1 && (g.w ? g.won === 200 : g.won === 0), 'a whole game to 21 ' + JSON.stringify(g));
  const off = await ev(() => { const C = window.__cornhole; C.off(); return { on: C.CHS.on, hbk: window.__hbk, bags: C.CHS.bags.length }; });
  ok(!off.on && off.hbk === undefined && off.bags === 0, 'bags picked up, walking again');
  console.log('errors', errs.length ? errs.join('\n') : 'none');
  console.log(fail.length ? `FAILED ${fail.length}` : 'ALL OK');
  await b.close(); process.exit(fail.length || errs.length ? 1 : 0);
})();
