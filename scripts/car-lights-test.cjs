// Car lights test (2026-12-15): headlights, taillights, brakes, reverse, signals, bulbs, wet streaks, AI cars, online bits.
// Headless Chromium (Playwright), files served by Playwright's router.
// S= folder holding npm/node_modules/three (three@0.128.0). OUT= folder for screenshots (SHOTS=1 to take them). GFX=low to test Low graphics.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const S = process.env.S, OUT = process.env.OUT || '.', ROOT = path.resolve(__dirname, '..'), SHOTS = !!process.env.SHOTS;
const TYPES = { html: 'text/html', js: 'application/javascript', json: 'application/json', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', m4a: 'audio/mp4', mp3: 'audio/mpeg', css: 'text/css', svg: 'image/svg+xml', glb: 'model/gltf-binary' };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: +(process.env.VW || 844), height: +(process.env.VH || 390) }, hasTouch: true, isMobile: true, deviceScaleFactor: +(process.env.DPR || 1) });
  const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 600)));
  pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|supabase/i.test(m.text())) errs.push('console ' + m.text().slice(0, 300)); if (/car lights/.test(m.text())) errs.push(m.text()); });
  await pg.route(/cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/(.*)$/, (r, req) => { const p = req.url().split('three@0.128.0/')[1]; r.fulfill({ path: S + '/npm/node_modules/three/' + p, contentType: 'application/javascript' }); });
  await pg.route(/supabase|fonts\.(googleapis|gstatic)/, r => r.abort());
  await pg.route(/^http:\/\/game\.test\/(.*)$/, (r, req) => {
    const p = decodeURIComponent(new URL(req.url()).pathname).replace(/^\/+/, '') || 'index.html', f = path.join(ROOT, p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ path: f, contentType: TYPES[path.extname(f).slice(1)] || 'application/octet-stream' });
  });
  if (process.env.GFX) await pg.addInitScript(g => { try { localStorage.setItem('mw3d.gfx', g); } catch (e) {} }, process.env.GFX);
  await pg.goto('http://game.test/index.html?test=1&net=local');
  await pg.waitForFunction(() => window.__map && window.__map.ready && window.__carlights, null, { timeout: 400000, polling: 1000 });
  const ev = (f, a) => pg.evaluate(f, a), wait = ms => pg.waitForTimeout(ms);
  const fail = [], out = {}; const ok = (c, m) => { if (!c) fail.push(m); console.log(c ? 'ok  ' : 'FAIL', m); };
  // pictures straight from the renderer, from around your car (forward is -z turned by the car's heading)
  const snap = async (name, views) => { if (!SHOTS) return; const r = await ev(views => { const M = window.__map, d = M.drvS(), fx = -Math.sin(d.yaw), fz = -Math.cos(d.yaw), o = {};
      const V = { rear: [-fx * 9, 2.6, -fz * 9, fx * 6, 0.6, fz * 6], front: [fx * 40, 1.6, fz * 40, 0, 0.8, 0], high: [-fx * 6, 9, -fz * 6, fx * 22, 0, fz * 22], driver: [-fx * 5, 1.9, -fz * 5, fx * 30, 0, fz * 30] };
      for (const n of views) { const v = V[n]; o[n] = M.snap(d.x + v[0], v[1], d.z + v[2], d.x + v[3], v[4], d.z + v[5]); } return o; }, views);
    for (const [k, u] of Object.entries(r)) fs.writeFileSync(path.join(OUT, name + '-' + k + '.jpg'), Buffer.from(u.split(',')[1], 'base64')); };
  const step = () => ev(() => { const C = window.__carlights; C.CL.gatherF = -99; C.clStep(0.016); return C.stats(); });
  await ev(() => { const M = window.__map; try { M.closeCreator(); } catch (e) {} if (window.__cops) window.__cops.COP.noPop = true;
    M.S.car = M.newCar('bmw_m5_g90_2025'); M.S.car.fuel = 100; M.foot.on = false; M.startDrive(-700, -100); M.setTime('night'); window.__wx.set('clear'); window.__wx.snap(); window.__carlights.clSetMode('auto'); });
  await pg.waitForFunction(() => { const c = window.__map.car; return c && c.userData && c.userData.model && c.userData.model.userData.lamps; }, null, { timeout: 180000, polling: 1000 });
  await wait(6000);
  out.boot = await ev(() => { const C = window.__carlights; return { meshes: Object.values(C.CLD).filter(o => !!o.parent).length, tier: window.__gfx ? window.__gfx.tier : null }; });
  ok(out.boot.meshes === 4, 'four instanced light draws in the scene');
  const low = out.boot.tier === 'low';
  // 1) night, low beams
  out.night = await ev(() => { const C = window.__carlights; C.CL.gatherF = -99; C.clStep(0.016); const m = window.__map.car.userData.model, L = m.userData.lamps, h = window.__map.car.userData.head;
    return { st: C.stats(), me: C.CL.me, head: L.head.every(g => g.visible), lens: L.head[0].children.some(o => o.material.userData.clLens), spot: h.intensity, A: C.CL.anchors.get('bmw_m5_g90_2025#me') }; });
  ok(out.night.me.head && out.night.head, 'night: headlights on by themselves (Auto), lamp lenses lit');
  ok(out.night.st.glow >= 4 && out.night.st.pool >= 1, 'night: lens glows + beam on the road');
  ok(out.night.spot > 0 && out.night.spot < 1.2, 'night: the real spotlight is on and not blowing out walls');
  ok(out.night.A && out.night.A.heads.length === 2 && out.night.A.heads[0].p[2] < -2 && out.night.A.tails.length === 2 && out.night.A.tails[0].p[2] > 2, 'lamps found up front and at the back');
  ok(!!out.night.A.chmsl, 'third brake light found');
  ok(low ? out.night.st.cone === 0 : out.night.st.cone >= 2, low ? 'Low: no light shafts' : 'light shafts from both headlamps');
  await snap('01-night-low-beams', ['rear', 'front', 'high']);
  // 2) high beams
  await ev(() => { window.__map.LFX.high = true; }); await wait(1500);
  out.high = await ev(() => { const C = window.__carlights; C.clStep(0.016); return { me: C.CL.me, spot: window.__map.car.userData.head.distance, hi: window.__map.car.userData.model.userData.lamps.high.every(g => g.visible) }; });
  ok(out.high.me.high && out.high.hi && out.high.spot > 120, 'high beams: lamps, longer reach');
  await snap('02-night-high-beams', ['rear', 'high']);
  await ev(() => { window.__map.LFX.high = false; });
  // 3) brakes, third brake light, reverse, signals
  await ev(() => { window.__drvIn = () => ({ gas: 0, brake: 1, steer: 0, hb: 0 }); }); await wait(1500);
  out.brake = await ev(() => { const C = window.__carlights; C.clStep(0.016); const L = window.__map.car.userData.model.userData.lamps, mt = L.brake[0].children[0].material; return { me: C.CL.me, st: C.stats(), lit: L.brake.every(g => g.visible), hdr: Math.max(mt.color.r, mt.color.g, mt.color.b), post: !!(window.__real && window.__real.RL.post) }; });
  ok(out.brake.me.brk && out.brake.lit, 'brakes: brake lamps lit');
  ok(!out.brake.post || out.brake.hdr > 1.5, 'brakes: lens in HDR so the bloom catches it');
  ok(out.brake.st.glow > out.night.st.glow, 'brakes: third brake light glows too');
  await snap('03-night-brakes', ['rear']);
  await ev(() => { window.__drvIn = null; });
  out.rev = await ev(() => { const M = window.__map, d = M.drvS(), v0 = d.v; d.v = -2; const s = window.__carlights.clMine(performance.now() / 1000); d.v = v0; return s; });
  ok(out.rev.rev && !out.rev.brk, 'reverse lamps when backing up');
  out.sig = await ev(() => { const M = window.__map; M.BLINK.mode = 'L'; M.BLINK.t = 0.1; const a = window.__carlights.clMine(performance.now() / 1000); M.BLINK.t = 0.6; const b = window.__carlights.clMine(performance.now() / 1000); M.BLINK.mode = 'H'; M.BLINK.t = 0.1; const c = window.__carlights.clMine(performance.now() / 1000); M.BLINK.mode = ''; return { a, b, c, bits: window.__carlights.clBits(c) }; });
  ok(out.sig.a.sL && !out.sig.a.sR && !out.sig.b.sL, 'left signal blinks');
  ok(out.sig.c.sL && out.sig.c.sR && (out.sig.bits & 48) === 48, 'hazards: both sides, both bits online');
  // 4) bulbs: by year, and your pick
  out.bulb = await ev(() => { const C = window.__carlights; return [C.clBulbOf('chevrolet_nova_1972'), C.clBulbOf('chevrolet_caprice_classic_box_chevy_1986'), C.clBulbOf('chevrolet_camaro_ss_2008'), C.clBulbOf('bmw_m5_g90_2025'), C.clBulbOf('bmw_m5_g90_2025', 'hal')]; });
  ok(out.bulb.join() === 'hal,hal,hid,led,hal', 'bulbs: halogen on old cars, HID mid-2000s, LED new, your pick wins');
  // 5) headlight switch Off / On and the Car panel rows
  out.sw = await ev(() => { const C = window.__carlights, M = window.__map; C.clSetMode('off'); const a = C.clMine(performance.now() / 1000).head; C.clSetMode('auto');
    const el = document.getElementById('carpanel'), was = el.hidden; el.hidden = false; M.carPanel(); const rows = ['clh', 'clb'].map(k => !!el.querySelector('[data-' + k + ']')); el.hidden = was; return { offHead: a, rows }; });
  ok(!out.sw.offHead && out.sw.rows.every(Boolean), 'headlight switch Off works; Car panel has Headlights + Bulbs rows');
  // 6) other cars: AI-style cars moving near you, one parked
  await ev(() => { const M = window.__map, d = M.drvS(), sc = window.__real.scene, fx = -Math.sin(d.yaw), fz = -Math.cos(d.yaw), rx = -fz, rz = fx;
    const g = new THREE.Group(); sc.add(g); window.__tc = [];
    const add = (id, along, side, dir, v) => { const s = M.putCar(g, id, '#8a8f99'); window.__tc.push({ s, along, side, dir, v }); };
    add('chevrolet_camaro_ss_2016', 22, -1.8, -1, 6); add('chevrolet_caprice_classic_box_chevy_1986', 45, -1.8, -1, 6); add('chevrolet_camaro_ss_2016', 30, 4.5, 1, 0);
    const t0 = performance.now();
    window.__tcT = setInterval(() => { const t = (performance.now() - t0) / 1000; for (const c of window.__tc) { const u = c.along + c.v * Math.sin(t * 0.7) * 0.5 * c.dir; c.s.position.set(d.x + fx * u + rx * c.side, 0.12, d.z + fz * u + rz * c.side); c.s.rotation.y = d.yaw + (c.dir < 0 ? Math.PI : 0); } }, 16); });
  await wait(15000);
  out.ai = await ev(() => { const C = window.__carlights, tc = window.__tc, now = performance.now() / 1000;
    const st = tc.map(c => c.s.userData.model ? C.clState(c.s, c.s.userData.model, 0.016, now, true) : null), A = C.CL.anchors.get('chevrolet_camaro_ss_2016');
    return { st, A, loaded: tc.map(c => !!c.s.userData.model) }; });
  ok(out.ai.loaded[0] && out.ai.st[0] && out.ai.st[0].run && out.ai.st[0].head, 'AI car driving at night: headlights on');
  ok(out.ai.loaded[2] && out.ai.st[2] && !out.ai.st[2].run && !out.ai.st[2].head, 'parked car stays dark');
  ok(out.ai.A && out.ai.A.heads.length === 2 && Math.abs(out.ai.A.heads[0].p[0]) > 0.5 && out.ai.A.heads[0].p[2] < -2, 'lamps found on a car without lamp groups (from its lens materials)');
  // 7) rain: wet streaks
  await ev(() => { window.__wx.set('rain'); window.__wx.snap(); }); await wait(4000);
  out.rain = await step();
  ok(out.rain.wet >= 4, 'rain: lights streak on the wet road');
  await snap('04-night-rain', ['rear', 'front', 'high']);
  // 8) online: another player's lamps from their state bits
  out.net = await ev(() => { const C = window.__carlights, c = window.__tc[0], m = c.s.userData.model; m.userData.clNet = 1 | 2 | 4 | 32 | (1 << 6); const s = C.clState(c.s, m, 0.016, 0.1, false); m.userData.clNet = undefined;
    const H = window.__net && window.__net.NET_HOOK; return { s, hooks: !!H && H.state.length > 0 }; });
  ok(out.net.s.head && out.net.s.high && out.net.s.brk && out.net.s.sR && !out.net.s.sL && out.net.s.bulb === 'hal', 'online: their headlights, high beams, brakes, signal and bulbs come through');
  // 9) day: no beams on the road, brakes still show
  await ev(() => { window.__wx.set('clear'); window.__wx.snap(); window.__map.setTime('day'); window.__drvIn = () => ({ gas: 0, brake: 1, steer: 0, hb: 0 }); }); await wait(2500);
  out.day = await step();
  ok(out.day.pool === 0 && out.day.glow >= 2, 'day: no headlight beams; brake lights still glow');
  await snap('05-day-brakes', ['rear']);
  await ev(() => { window.__drvIn = null; clearInterval(window.__tcT); });
  out.errors = errs.slice(0, 8); ok(!errs.length, 'no page errors');
  console.log(JSON.stringify(out, null, 1).slice(0, 4000));
  console.log(fail.length ? 'FAIL: ' + fail.join('; ') : 'PASS: car lights');
  await b.close(); process.exit(fail.length ? 1 : 0);
})();
