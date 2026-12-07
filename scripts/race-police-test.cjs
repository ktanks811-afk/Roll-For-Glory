// Street racing scene vs police (2026-12-07, Kimari: "Police are lowkey wayyy to hot on the street racing scene").
// Headless Chromium + Playwright, the repo served by Playwright's router. S = folder with npm/node_modules/three (three@0.128.0).
// 1. race spots (roll/sprint/drag spots, meets, Yello Belly) count as the scene; a plain street doesn't
// 2. at a race spot a patrol watching you do 100 mph doesn't light you up
// 3. on a plain street it takes a ~2 s pace before a stop (forced coin flip), and then 4 min of no speed stops
// 4. a race (roll race flag) keeps speed stops off while it's on and for 45 s after
// 5. the coin flip: about half the clockings turn into a stop
// 6. a clean record speed stop can end in a warning; a warrant never does
// 7. fewer patrols at a race spot
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const S = process.env.S, ROOT = path.resolve(__dirname, '..'), ONLY = process.env.ONLY || '';
const TYPES = { html: 'text/html', js: 'application/javascript', json: 'application/json', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', m4a: 'audio/mp4', mp3: 'audio/mpeg', css: 'text/css', svg: 'image/svg+xml', glb: 'model/gltf-binary' };
const log = o => console.log(JSON.stringify(o));
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
  const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 600)));
  await pg.route(/cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/(.*)$/, (r, req) => { const p = req.url().split('three@0.128.0/')[1]; r.fulfill({ path: S + '/npm/node_modules/three/' + p, contentType: 'application/javascript' }); });
  await pg.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ body: '', contentType: 'text/css' }));
  await pg.route(/supabase/, r => r.fulfill({ body: 'export const createClient=()=>({channel:()=>({on(){return this},subscribe(){return this},send(){},track(){} }),rpc:async()=>({data:null}),from:()=>({select(){return this},eq(){return this},upsert:async()=>({}),insert:async()=>({}),then(f){f({data:[]})}}),auth:{getSession:async()=>({data:{}}),onAuthStateChange(){} } });', contentType: 'application/javascript' }));
  await pg.route(/^http:\/\/game\.test\/(.*)$/, (r, req) => {
    const p = decodeURIComponent(new URL(req.url()).pathname).replace(/^\/+/, '') || 'index.html', f = path.join(ROOT, p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ path: f, contentType: TYPES[path.extname(f).slice(1)] || 'application/octet-stream' });
  });
  await pg.goto('http://game.test/index.html?test=1');
  await pg.waitForFunction(() => window.__map && window.__map.ready, null, { timeout: 300000, polling: 1000 });
  const ev = (f, a) => pg.evaluate(f, a);
  await ev(() => { const M = window.__map; M.S.cash = 1e6; try { M.closeCreator(); } catch (e) {} });
  await pg.waitForFunction(() => { window.__hood.tick(0.05); return window.__hood.HOOD.ready; }, null, { timeout: 120000, polling: 500 });
  await ev(() => { if (window.__citycalls) window.__citycalls.CC.off = true; });
  let fails = 0; const check = (ok, what, o) => { if (!ok) fails++; log(Object.assign({ [ok ? 'PASS' : 'FAIL']: what }, o || {})); };
  const C0 = await ev(() => !!(window.__cops && window.__cops.rsScene));
  if (!C0) { log({ FAIL: 'no rsScene on __cops' }); process.exit(1); }
  // a plain town street away from every race spot, and a race spot
  const spots = await ev(() => {
    const C = window.__cops, M = window.__map, P = (window.DATA || M.DATA || {}).P || [];
    let plain = null;
    for (let r = 300; r < 1400 && !plain; r += 40) for (let a = 0; a < 24 && !plain; a++) { const x = Math.cos(a / 24 * 6.283) * r, z = Math.sin(a / 24 * 6.283) * r; if (!C.rsScene(x, z)) plain = [Math.round(x), Math.round(z)]; }
    return { plain, inA: C.rsScene(312, 650), yb: C.rsScene(7056, 900), meet: C.rsScene(225, 613), nP: P.length };
  });
  log(spots);
  // drive at a point; a patrol sits 25 m off and watches; step the police with your speed pinned at v (m/s)
  const setup = (x, z) => ev(([x, z]) => {
    const M = window.__map, C = window.__cops; M.S.heat = 0; if (M.S.jail) M.S.jail.warrant = null;
    for (const u of C.COP.units.slice()) C.copKill(u); C.COP.phase = 'none'; C.COP.calls = []; C.COP.call = null; C.COP.noPop = true; C.COP.coolT = 0;
    C.RS.graceT = -1e9; C.RS.coolT = -1e9; C.RS.clockT = 0;
    if (!M.S.car) M.S.car = M.newCar('dodge_charger_srt_hellcat_widebody_2020'); M.S.car.fuel = 100; M.foot.on = false; M.startDrive(x, z);
    const u = C.copUnit('charger', x + 25, z, 0, 'park', 431); u.nid = 'test'; return u.id;
  }, [x, z]);
  const run = (n, v, o = {}) => ev(async ([n, v, o]) => {
    const M = window.__map, C = window.__cops, T = M.TIRE, Y = window.__yb; let first = null; const t0 = performance.now();
    for (let i = 0; i < n; i++) {
      if (o.rr != null && Y && Y.rr) Y.rr.on = i < o.rr;
      T.vx = v; T.vz = 0;
      const d = M.drvS(), u = C.COP.units[0]; if (u && C.COP.phase === 'none') { u.x = d.x + 25; u.z = d.z; u.g.position.set(u.x, 0.12, u.z); }
      C.step(o.dt || 0.1);
      if (C.COP.phase === 'notice' && first == null) first = (i + 1) * (o.dt || 0.1);
      await new Promise(r => requestAnimationFrame(r));
    }
    if (Y && Y.rr && o.rr != null) Y.rr.on = false;
    const u = C.COP.units[0]; return { phase: C.COP.phase, first, why: C.COP.why, grace: C.RS.graceT - performance.now() / 1000, dbg: { seen: C.COP.seen, T: C.COP.T, sawT: u && u.sawT, d: u && Math.hypot(u.x - M.drvS().x, u.z - M.drvS().z), clock: C.RS.clockT, me: [M.drvS().x, M.drvS().z], ms: Math.round(performance.now() - t0) } };
  }, [n, v, o]);

  if (!ONLY || ONLY.includes('1')) check(spots.plain && spots.inA && spots.yb && spots.meet, '1. race spots are the scene, a plain street is not', spots);

  if (!ONLY || ONLY.includes('2')) {
    await setup(312, 650); await ev(() => { window.__cops.RS.P = 1; });
    const r = await run(40, 45);
    check(r.phase === 'none', '2. 100 mph at a race spot with a cop watching: no stop', r);
  }
  if (!ONLY || ONLY.includes('3')) {
    await setup(...spots.plain); await ev(() => { window.__cops.RS.P = 1; });
    const r = await run(40, 45);
    check(r.phase === 'notice' && r.first >= 1.5, '3a. plain street: lit up only after a ~2 s pace', r);
    await setup(...spots.plain); await ev(() => { const C = window.__cops; C.RS.coolT = performance.now() / 1000 + 200; });
    const r2 = await run(40, 45);
    check(r2.phase === 'none', '3b. right after a speed stop they leave speed alone', r2);
    await setup(...spots.plain);
    const r3 = await run(40, 30);
    check(r3.phase === 'none', '3c. 67 mph in town: nothing', r3);
  }
  if (!ONLY || ONLY.includes('4')) {
    await setup(...spots.plain); await ev(() => { window.__cops.RS.P = 1; });
    const r = await run(45, 45, { rr: 5 });   // race on, then 4 s of 100 mph right after
    check(r.phase === 'none' && r.grace > 0, '4. after a race: 45 s grace, no speed stop', r);
  }
  if (!ONLY || ONLY.includes('5')) {
    const r = await ev(() => {
      const C = window.__cops, now = () => performance.now() / 1000; C.RS.P = 0.5; let stops = 0, n = 400;
      const [x, z] = [window.__map.drvS().x, window.__map.drvS().z];
      for (let i = 0; i < n; i++) { C.RS.graceT = -1e9; C.RS.coolT = -1e9; C.RS.clockT = 0; let got = false; for (let k = 0; k < 40; k++) { if (C.rsSpeedStop(x, z, 45, 0.05)) { got = true; break; } if (C.RS.coolT > now()) break; } if (got) stops++; }
      return { stops, n };
    });
    check(r.stops > r.n * 0.35 && r.stops < r.n * 0.65, '5. about half the clockings turn into a stop', r);
  }
  if (!ONLY || ONLY.includes('6')) {
    const r = await ev(() => {
      const C = window.__cops, M = window.__map; C.RS.WARN = 1; const out = {};
      const mk = (why) => { C.COP.phase = 'stop'; const u = C.copUnit('charger', M.drvS().x + 9, M.drvS().z, 0, 'stop', 432); C.COP.stop = { why, u, step: 'approach', parked: true, x: M.drvS().x, z: M.drvS().z, px: 0, pz: 0, yaw: 0, t: 0, fine: 250 }; return C.COP.stop; };
      try { M.closeMenu && M.closeMenu(); } catch (e) {}
      M.S.heat = 0; let st = mk('101 in a 45'); C.rsTicket ? C.rsTicket(st) : null;
      out.cleanPhase = C.COP.phase;
      M.S.heat = 1; st = mk('Your plate came back with a warrant'); C.rsTicket && C.rsTicket(st); out.warrantStep = st.step;
      C.RS.WARN = 0.4; M.S.heat = 0; C.COP.phase = 'none'; C.COP.stop = null; try { M.closeMenu && M.closeMenu(); } catch (e) {}
      return out;
    });
    check(r.cleanPhase === 'none' && r.warrantStep === 'ticket', '6. warning on a clean speed stop; a warrant still gets the ticket', r);
  }
  if (!ONLY || ONLY.includes('7')) {
    const r = await ev(([plain]) => {
      const C = window.__cops, count = (x, z) => { for (const u of C.COP.units.slice()) C.copKill(u); C.COP.noPop = false; C.COP.phase = 'none'; for (let i = 0; i < 12; i++) C.populate(x, z); const n = C.COP.units.filter(u => u.mode === 'patrol').length; C.COP.noPop = true; return n; };
      let best = 0; for (const [x, z] of [plain, [-300, -300], [900, 300], [-900, 900], [300, -900], [1200, 0]]) if (!C.rsScene(x, z)) best = Math.max(best, count(x, z));
      return { scene: count(312, 650), plain: best };
    }, [spots.plain]);
    check(r.scene < r.plain, '7. one patrol less at a race spot', r);
  }
  log({ errs: errs.slice(0, 5) });
  log({ done: true, fails });
  await b.close(); process.exit(fails || errs.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
