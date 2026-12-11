// Police fleet test (headless Chromium + Playwright; the repo is served by Playwright's router).
// S = folder with npm/node_modules/three (three@0.128.0). OUT = folder for screenshots. ONLY = 1..7 to run some stages.
// 1. fleets: every department has 8 cars, the same on every screen; over time every 3D car shows up as a cop car
// 2. every car model as a marked unit with its kit fitted (light bar, push bar, livery), a picture of each
// 3. one car through its four build stages (rims, stance, aero, motor) and different departments' liveries
// 4. built units run faster than stock ones
// 5. no-chase law: over 100 mph for 4 s the pursuit is called off, warrant goes out, no new chase for the same thing
// 6. skip jail time: button in the cell, Skip to release, bunk menu row
// 7. online: the unit's car key rides on the packet and the other screen draws the same car
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const S = process.env.S, OUT = process.env.OUT || '.', ROOT = path.resolve(__dirname, '..'), ONLY = process.env.ONLY || '';
const TYPES = { html: 'text/html', js: 'application/javascript', json: 'application/json', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', m4a: 'audio/mp4', mp3: 'audio/mpeg', css: 'text/css', svg: 'image/svg+xml', glb: 'model/gltf-binary' };
const log = o => console.log(JSON.stringify(o));
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
  const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const save = { v: 1, made: true, name: 'Kimari', cash: 4200, bank: 9000, car: { id: 'chevrolet_caprice_classic_box_chevy_1986', color: '#b3121b', cond: { body: 100, lights: 100, tires: 100, engine: 100, trans: 100 }, fuel: 1, oil: 100, mods: {} }, at: { x: 600, z: -150, yaw: 0, foot: true, fx: 600, fz: -150, fyaw: 0 } };
  await ctx.addInitScript(s => { if (!localStorage.getItem('mw3d.save.v1')) localStorage.setItem('mw3d.save.v1', s); }, JSON.stringify(save));
  const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 600)));
  pg.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && /city calls|police|hood|scenes|fleet|cop /i.test(m.text())) errs.push('console ' + m.text().slice(0, 400)); });
  await pg.route(/cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/(.*)$/, (r, req) => { const p = req.url().split('three@0.128.0/')[1]; r.fulfill({ path: S + '/npm/node_modules/three/' + p, contentType: 'application/javascript' }); });
  await pg.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ body: '', contentType: 'text/css' }));
  await pg.route(/supabase/, r => r.fulfill({ body: 'export const createClient=()=>({channel:()=>({on(){return this},subscribe(){return this},send(){},track(){} }),rpc:async()=>({data:null})});', contentType: 'application/javascript' }));
  await pg.route(/^http:\/\/game\.test\/(.*)$/, (r, req) => {
    const p = decodeURIComponent(new URL(req.url()).pathname).replace(/^\/+/, '') || 'index.html', f = path.join(ROOT, p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ path: f, contentType: TYPES[path.extname(f).slice(1)] || 'application/octet-stream' });
  });
  await pg.goto('http://game.test/index.html?test=1');
  await pg.waitForFunction(() => window.__map && window.__map.ready, null, { timeout: 300000, polling: 1000 });
  const ev = (f, a) => pg.evaluate(f, a);
  const shot = async n => { await pg.waitForTimeout(400); await pg.screenshot({ path: path.join(OUT, n + '.png'), timeout: 240000 }); log({ shot: n }); };
  const snap = async (n, f, a) => { const u = await ev(f, a); if (u) { fs.writeFileSync(path.join(OUT, n + '.jpg'), Buffer.from(u.split(',')[1], 'base64')); log({ snap: n }); } };
  // the game's own loop keeps running too; this pushes extra frames of the hood, police and the calls
  const pump = (n, dt = 0.05) => ev(([n, dt]) => { for (let i = 0; i < n; i++) { window.__jail.jPump(1, dt); window.__citycalls.ccStep(dt); } }, [n, dt]);
  await ev(() => { try { window.__map.closeCreator(); } catch (e) {} });
  await pg.waitForFunction(() => { window.__hood.tick(0.05); return window.__hood.HOOD.ready; }, null, { timeout: 120000, polling: 500 });
  if (!(await ev(() => !!window.__fleet))) { log({ FAIL: 'no __fleet' }); process.exit(1); }
  await ev(() => { window.__citycalls.CC.off = true; });
  let fails = 0; const check = (ok, what, o) => { if (!ok) fails++; log(Object.assign({ [ok ? 'PASS' : 'FAIL']: what }, o || {})); };
  const quiet = () => ev(() => { const C = window.__cops; for (const u of C.COP.units.slice()) C.copKill(u); C.COP.phase = 'none'; C.COP.calls = []; C.COP.call = null; C.COP.noPop = true; window.__map.S.heat = 0; });
  const goTo = (x, z) => ev(([x, z]) => { const f = window.__map.foot; f.x = x; f.z = z; f.holder.position.set(x, 0, z); }, [x, z]);


  const kill = () => ev(() => { const C = window.__cops; for (const u of C.COP.units.slice()) C.copKill(u); C.COP.phase = 'none'; C.COP.calls = []; C.COP.call = null; C.COP.noPop = true; window.__map.S.heat = 0; });
  // a key for a unit of this model (and role) at this department, from the fleet around now
  const keyFor = (id, dk, role, stage) => ev(([id, dk, role, stage]) => { const F = window.__fleet; for (let d = 0; d < 400; d++) for (const g0 of [d, -d]) for (let s = 0; s < 8; s++) { const g = F.pfGen(s) + g0; const K = F.pfSpec(dk, s, g); if (K.id === id && (!role || K.role === role) && (stage == null || K.stage === stage)) return K.key; } return null; }, [id, dk, role, stage]);
  const spawn = (key, x, z, yaw, num) => ev(([key, x, z, yaw, num]) => { const C = window.__cops; const u = C.copUnit(key, x, z, yaw, 'park', num || 412); return u.kind; }, [key, x, z, yaw, num]);
  const loaded = () => pg.waitForFunction(() => window.__cops.COP.units.every(u => u.model && u.model.userData.cop), null, { timeout: 180000, polling: 500 });
  const P0 = await ev(() => { const f = window.__map.foot; return [f.x, f.z]; });

  if (!ONLY || ONLY.includes('1')) {
    const r = await ev(() => {
      const F = window.__fleet, out = {}, seen = new Set(), now = {};
      for (const dk of Object.keys(F.PF_DEPTS)) { const L = F.pfFleet(dk); now[dk] = L.map(K => `${K.slot}:${K.id.split('_').slice(1, 3).join('_')}:${K.unit}:${K.stageN}:${K.hp}hp`); }
      const a = JSON.stringify(Object.keys(F.PF_DEPTS).map(dk => F.pfFleet(dk).map(K => [K.key, K.id, K.hp, K.lines]))); F.PFL.spec.clear();
      const b = JSON.stringify(Object.keys(F.PF_DEPTS).map(dk => F.pfFleet(dk).map(K => [K.key, K.id, K.hp, K.lines])));
      for (const dk of Object.keys(F.PF_DEPTS)) for (let s = 0; s < 8; s++) for (let g = 0; g < 60; g++) { const K = F.pfSpec(dk, s, F.pfGen(s) + g); seen.add(K.id); F.PFL.spec.delete(K.key); }
      const all = (window.__map.REAL_BUILT || window.__map.BUILT), miss = all.filter(id => !seen.has(id));
      const depts = { fw: F.pfDept(600, -150), dallas: F.pfDept(5925, -1637), arl: F.pfDept(4187, 375) };
      return { same: a === b, miss, n: seen.size, fw: now.fw, so: now.so, depts };
    });
    check(r.same, '1a. same fleet every time (every screen works it out the same)');
    check(!r.miss.length, '1b. every 3D car a player can own shows up as a cop car', { n: r.n, miss: r.miss });
    check(r.depts.fw === 'fw' && r.depts.dallas === 'dl' && r.depts.arl === 'ar', '1c. the department that works the area', r.depts);
    log({ fwpd: r.fw, sheriff: r.so });
  }

  if (!ONLY || ONLY.includes('2')) {
    await kill();
    const ids = (await ev(() => window.__map.REAL_BUILT || window.__map.BUILT)).filter(id => !process.env.MODELS || new RegExp(process.env.MODELS).test(id));
    const res = [];
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i]; await kill();
      const role = /copperhead/.test(id) ? 'int' : 'pat', key = await keyFor(id, 'fw', role, 2);
      if (!key) { res.push([id, 'nokey']); continue; }
      await spawn(key, P0[0] + 8, P0[1], Math.PI / 2, 100 + i);
      await loaded(); await pump(6, 0.05); await pg.waitForTimeout(500);
      const st = await ev(() => { const u = window.__cops.COP.units[0], m = u.model, C = m.userData.cop; const kit = C.inner.getObjectByName('copkit'); return { id: u.K.id, liv: u.K.liv, bar: u.K.bar, kids: kit ? kit.children.length : 0, hp: u.K.hp, px: Object.keys(u.K.c.px || {}).length, rims: !!u.K.c.rims, P: C.P && [C.P.roofY, C.P.barX, C.P.front, C.P.rear].map(v => Math.round(v * 100) / 100) }; });
      res.push(st);
      await snap('pf-model-' + String(i + 1).padStart(2, '0') + '-' + id.split('_').slice(1, 3).join('-'), p => window.__map.snap(p[0] + 8 - 5.2, 2.6, p[1] + 5.4, p[0] + 8, 0.8, p[1]), P0);
    }
    check(res.every(s => s && s.kids > 6 && (s.bar || s.liv !== 'bw' || /copperhead/.test(s.id))), '2. every model is a cop car with its kit fitted', { n: res.length });
    for (const s of res) log({ model: s });
  }

  if (!ONLY || ONLY.includes('3')) {
    const id = process.env.CAR || 'dodge_charger_scat_pack_2015';
    for (let st = 0; st < 4; st++) {
      await kill(); const key = await keyFor(id, 'fw', 'pat', st); if (!key) { log({ skip: 'stage ' + st }); continue; }
      await spawn(key, P0[0] + 8, P0[1], Math.PI / 2, 300 + st); await loaded(); await pump(6, 0.05); await pg.waitForTimeout(800);
      const K = await ev(() => { const K = window.__cops.COP.units[0].K; return { key: K.key, stage: K.stageN, hp: K.hp, lines: K.lines }; });
      log({ stage: K });
      await snap('pf-stage-' + st, p => window.__map.snap(p[0] + 8 - 4.4, 1.7, p[1] + 4.2, p[0] + 8, 0.7, p[1]), P0);
    }
    // liveries: a car from each of four departments side by side
    await kill(); let x = -9;
    for (const [dk, idd] of [['dl', 'chevrolet_tahoe_2021'], ['so', 'ford_f_150_regular_cab_2021'], ['dps', 'dodge_charger_scat_pack_2015'], ['fw', 'ram_1500_trx_2021']]) { const key = await keyFor(idd, dk, 'pat'); if (key) await spawn(key, P0[0] + x, P0[1] + 10, 0, 500 + x); x += 6; }
    // an unmarked and a slicktop
    const k1 = await keyFor('bmw_m5_g90_2025', 'fw', 'int'), k2 = await keyFor('chevrolet_corvette_z06_c7_2019', 'dps', 'int');
    if (k1) await spawn(k1, P0[0] - 9, P0[1] - 6, 0, 601); if (k2) await spawn(k2, P0[0] - 3, P0[1] - 6, 0, 602);
    await loaded(); await pump(6, 0.05); await pg.waitForTimeout(800);
    log({ lineup: await ev(() => window.__cops.COP.units.map(u => [u.K.name, u.K.unit, u.K.hp])) });
    await snap('pf-departments', p => window.__map.snap(p[0] - 1.5, 4.5, p[1] + 25, p[0] - 1.5, 0.8, p[1] + 10), P0);
    await snap('pf-unmarked-slick', p => window.__map.snap(p[0] - 6, 3, p[1] + 3, p[0] - 6, 0.8, p[1] - 6), P0);
    const board = await ev(() => { const M = window.__map.MENUS.police.call(window.__map.MENUS); const row = M.rows.find(r => r.t === 'Motor pool'); return { has: !!row, board: window.__fleet.pfBoard('fw') }; });
    check(board.has && board.board.rows.length === 8, '3. Front desk has the motor pool board', { sub: board.board.sub, first: board.board.rows[0] });
  }

  if (!ONLY || ONLY.includes('4')) {
    const r = await ev(() => { const F = window.__fleet; let lo = null, hi = null; for (let g = 0; g < 400; g++) { const K = F.pfSpec('fw', 0, F.pfGen(0) + g); if (K.stage === 0 && (!lo || K.top < lo.top)) lo = K; if (K.stage === 3 && (!hi || K.top > hi.top)) hi = K; } return { lo: [lo.car, lo.hp, Math.round(lo.top), Math.round(lo.acc * 10) / 10], hi: [hi.car, hi.hp, Math.round(hi.top), Math.round(hi.acc * 10) / 10] }; });
    check(r.hi[2] > r.lo[2] && r.hi[3] > r.lo[3], '4. a full-build unit runs and pulls harder than a stock one', r);
  }

  if (!ONLY || ONLY.includes('5')) {
    await kill();
    await ev(() => { const M = window.__map; if (M.foot.on) M.getIn && M.getIn(); });
    const r = await ev(() => {
      const C = window.__cops, F = window.__fleet, M = window.__map, T = M.TIRE;
      const was = { foot: M.foot.on };
      M.foot.on = false; C.COP.noPop = true;
      M.S.heat = 2; C.copChase('Suspect failed to stop.');
      const ph0 = C.COP.phase;
      T.vx = 0; T.vz = -50;   // 112 mph
      for (let i = 0; i < 60; i++) F.pfNcStep(0.1);
      const ph1 = C.COP.phase, until = F.PFL.ncUntil;
      C.copChase('Units have eyes on a wanted suspect.'); const ph2 = C.COP.phase;
      C.copChase('Shots fired! Officers saw the shooter.'); const ph3 = C.COP.phase;
      C.copEnd(''); T.vz = -30;
      F.PFL.ncUntil = -1e9; C.copChase('Suspect failed to stop.'); for (let i = 0; i < 60; i++) F.pfNcStep(0.1); const ph4 = C.COP.phase;
      C.copEnd(''); T.vz = 0; M.foot.on = was.foot; M.S.heat = 0;
      return { ph0, ph1, held: until > 0, ph2, ph3, under100: ph4, warrant: !!(M.S.jail && M.S.jail.warrant) };
    });
    check(r.ph0 === 'chase' && /cool|none/.test(r.ph1) && r.held, '5a. over 100 mph: supervisor terminates the pursuit', r);
    check(r.ph2 !== 'chase', '5b. no new chase for the same thing right after', r);
    check(r.ph3 === 'chase', '5c. a new crime still starts a chase', r);
    check(r.under100 === 'chase', '5d. under 100 mph they keep chasing', r);
  }

  if (!ONLY || ONLY.includes('6')) {
    const r = await ev(() => {
      const M = window.__map, F = window.__fleet, S = M.S; S.jail = S.jail || {}; const j = S.jail;
      Object.assign(j, { in: true, stage: 'cell', until: Date.now() + 25 * 60000, days: 25, ch: ['evade_veh'], n: 7, rec: j.rec || [], npcs: j.npcs || [], open: [] });
      const before = j.until - Date.now(); F.pfSkipJail(); const after = j.until - Date.now();
      j.in = false; j.stage = ''; j.until = 0;
      return { before: Math.round(before / 1000), after: Math.round(after / 1000), skipped: j.skipped };
    });
    check(r.before > 1000 && r.after <= 0 && r.skipped === 1, '6. skip jail time: straight to time served', r);
  }

  if (!ONLY || ONLY.includes('7')) {
    await kill();
    const key = await ev(() => window.__fleet.pfFleet('fw')[5].key);
    const r = await ev(key => {
      const C = window.__cops, F = window.__fleet, f = window.__map.foot;
      const u = C.copUnit(key, f.x + 20, f.z, 0, 'patrol', 777); u.nid = 'x:peer:1';
      const a = F.copPack(u); C.copKill(u);
      const saveOn = window.__map.netOn;
      C.copIn({ id: 'peer' }, a, performance.now() / 1000);
      const r = C.CNET.rem.get('x:peer:1');
      const out = { len: a.length, ki: a[5], key: a[12], remKind: r && r.kind, same: r && r.kind === key };
      if (r) { C.CNET.rem.delete('x:peer:1'); C.copKill(r); }
      // an old client's packet (no key): still draws a cop car of the same kind
      const b = a.slice(0, 8); b[0] = 'x:peer:2'; C.copIn({ id: 'peer' }, b, performance.now() / 1000); const r2 = C.CNET.rem.get('x:peer:2'); out.old = r2 && r2.kind; if (r2) { C.CNET.rem.delete('x:peer:2'); C.copKill(r2); }
      return out;
    }, key);
    check(r.same && r.len === 13, '7a. online: same car on the other screen', r);
    check(!!r.old, '7b. an old packet without the key still works', r);
  }

  check(!errs.length, 'no errors', { errs: errs.slice(0, 6) });
  log({ done: true, fails });
  await b.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
