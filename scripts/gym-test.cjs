// Home gym (2026-11-30). Headless Chromium on the real game, files served from disk (no server).
// S = a folder holding npm/node_modules/three (three@0.128.0), OUT = dir for screenshots.
// Put the gym down, bench a set (good reps on the lockout), squat, the heavy bag, XP makes you bigger, energy and the daily cap.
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
  ok(await put2('gym', 60, 60), 'gym put down');
  await ev(() => window.__home.RANCH.planClose());
  await ev(() => { window.__map.setTime('day'); const W = window.__wx; if (W) { W.want = 'clear'; if (W.snap) W.snap(); W.rain = 0; } });
  const q = await ev(() => { const q = [...window.__home.PAY.HERDS.values()].find(h => h.type === 'hgym'); return q && { id: q.id, x: q.x, z: q.z }; });
  ok(q, 'the gym is a place');
  const m0 = await ev(id => window.__map.MENUS.hgym(window.__home.PAY.HERDS.get(id)).rows.map(r => r.btn), q.id);
  ok(m0.join() === 'Lift,Lift,Box', 'gym card ' + JSON.stringify(m0));
  await ev(id => { const M = window.__map, f = M.foot, q = window.__home.PAY.HERDS.get(id); if (!f.on) { M.startDrive(q.x + 2, q.z + 2); M.getOut(); } f.x = q.x + 2; f.z = q.z + 2; f.holder.position.set(f.x, 0, f.z); }, q.id);
  await wait(2000);
  const st = await ev(id => { const M = window.__map, G = window.__gym, q = window.__home.PAY.HERDS.get(id); M.S.energy = 100; M.S.look.mus = 0.5; const r = G.start(q, 'bench'); G.GYS.freeze = true; return { r, lb: G.GYM.plates[G.GYS.wi], props: G.GYP.size, zone: +G.zone().toFixed(2) }; }, q.id);
  ok(st.r && st.lb === 135 && st.props >= 1 && st.zone > 0.1, 'on the bench with 135 ' + JSON.stringify(st));
  // a set: lock out perfectly on 8 reps, early on 1, never on 1
  const set = await ev(() => { const G = window.__gym, S = G.GYS, M = window.__map, e0 = M.S.energy; G.press(); let pic = null;
    for (let i = 0; i < 2000 && S.st === 'lift'; i++) { const rep = S.rep; if (S.dir > 0 && !S.locked) { if (rep === 3 && S.p > 0.3 && S.p < 0.5) G.press(); else if (rep !== 5 && rep !== 3 && S.p > 0.97) G.press(); } if (rep === 2 && S.dir < 0 && S.p < 0.05 && !pic) pic = 1; G.step(0.02, true); }
    return { st: S.st, good: S.good, miss: S.miss, rep: S.rep, used: e0 - M.S.energy, res: S.res }; });
  ok(set.st === 'done' && set.good === 8 && set.miss === 2 && set.used === 5, 'a bench set: 8 good, 2 missed ' + JSON.stringify(set));
  // picture mid-rep, bar near the chest
  await ev(() => { const G = window.__gym, S = G.GYS; G.press(); for (let i = 0; i < 400 && !(S.dir < 0 && S.p < 0.25); i++) G.step(0.02, true); });
  await wait(1200); await shot('G0-bench-press');
  await ev(() => { const G = window.__gym, S = G.GYS; for (let i = 0; i < 3000 && S.st === 'lift'; i++) { if (S.dir > 0 && !S.locked && S.p > 0.97) G.press(); G.step(0.02, true); } });
  // squats, heavier
  const sq = await ev(id => { const G = window.__gym, q = window.__home.PAY.HERDS.get(id); G.off(true); G.start(q, 'squat'); G.GYS.freeze = true; const z0 = G.zone(); G.GYS.wi = 3; return { lb: G.GYM.plates[G.GYS.wi], z0: +z0.toFixed(2), z1: +G.zone().toFixed(2) }; }, q.id);
  ok(sq.lb === 275 && sq.z1 < sq.z0, 'heavier = smaller green ' + JSON.stringify(sq));
  await ev(() => { const G = window.__gym, S = G.GYS; G.press(); for (let i = 0; i < 400 && !(S.dir > 0 && S.p > 0.1 && S.p < 0.2); i++) G.step(0.02, true); });
  await wait(1200); await shot('G1-squat');
  const sq2 = await ev(() => { const G = window.__gym, S = G.GYS; for (let i = 0; i < 3000 && S.st === 'lift'; i++) { if (S.dir > 0 && !S.locked && S.p > 0.96) G.press(); G.step(0.02, true); } return { good: S.good, res: S.res, squat: G.gymS().squat }; });
  ok(sq2.good >= 9 && sq2.squat === 275, 'squat set, new max ' + JSON.stringify(sq2));
  // heavy bag
  const bg = await ev(id => { const G = window.__gym, q = window.__home.PAY.HERDS.get(id); G.off(true); G.start(q, 'bag'); G.GYS.freeze = true; const S = G.GYS; G.press(); let sw = 0;
    for (let i = 0; i < 1200 && S.st === 'bag'; i++) { if (i % 6 === 0) G.punch(); G.step(0.02, true); sw = Math.max(sw, Math.abs(S.P.sw)); if (i === 300) break; } return { punches: S.punches, sw: +sw.toFixed(2), st: S.st }; }, q.id);
  ok(bg.punches >= 25 && bg.sw > 0.05, 'punching the bag swings it ' + JSON.stringify(bg));
  await ev(() => { const G = window.__gym; G.punch(); G.step(0.08, true); });
  await wait(1000); await shot('G2-heavy-bag');
  const bg2 = await ev(() => { const G = window.__gym, S = G.GYS; for (let i = 0; i < 1200 && S.st === 'bag'; i++) { if (i % 6 === 0) G.punch(); G.step(0.02, true); } return { st: S.st, res: S.res, sets: G.gymS().sets }; });
  ok(bg2.st === 'done' && bg2.sets === 4, 'round over, 4 sets today ' + JSON.stringify(bg2));
  // you got bigger (XP crossed the line) and a 5th set pays nothing
  const big = await ev(() => { const G = window.__gym, M = window.__map; return { mus: M.S.look.mus, xp: Math.round(G.gymS().xp) }; });
  ok(big.mus > 0.5, 'XP made you bigger ' + JSON.stringify(big));
  const cap = await ev(() => { const G = window.__gym, S = G.GYS; G.press(); for (let i = 0; i < 1200 && S.st === 'bag'; i++) { if (i % 6 === 0) G.punch(); G.step(0.02, true); } return S.res; });
  ok(cap && cap.xp === 0, 'a 5th set pays no XP ' + JSON.stringify(cap));
  const tired = await ev(() => { const G = window.__gym, S = G.GYS, M = window.__map; M.S.energy = 2; G.press(); return { st: S.st, last: S.last }; });
  ok(tired.st === 'done' && /tired/i.test(tired.last), 'too tired to lift ' + JSON.stringify(tired));
  const off = await ev(() => { const G = window.__gym; G.off(); return { on: G.GYS.on, hbk: window.__hbk }; });
  ok(!off.on && off.hbk === undefined, 'done, walking again');
  console.log('errors', errs.length ? errs.join('\n') : 'none');
  console.log(fail.length ? `FAILED ${fail.length}` : 'ALL OK');
  await b.close(); process.exit(fail.length || errs.length ? 1 : 0);
})();
