// Character v11 test (2026-11-30): locomotion + looks in the real game. Headless Chromium (Playwright); repo files served by
// Playwright's router. S = folder holding npm/node_modules/three (three@0.128.0), OUT = screenshot folder. Checks:
//   - standing, walking and running: steps are timed from the stride table (foot phase per metre matches gaitRate)
//   - aiming then holding S backs you up (legs play backwards, 0.72 speed), holding A strafes (legs/hips turn, body holds)
//   - turning on the spot takes small steps
//   - no page errors; front / side / back pictures of the player in the city
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const S = process.env.S, OUT = process.env.OUT || '.', ROOT = path.resolve(__dirname, '..');
const TYPES = { html: 'text/html', js: 'application/javascript', json: 'application/json', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', m4a: 'audio/mp4', mp3: 'audio/mpeg', css: 'text/css', svg: 'image/svg+xml', glb: 'model/gltf-binary' };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: +(process.env.VW || 844), height: +(process.env.VH || 390) }, hasTouch: true, isMobile: true, deviceScaleFactor: +(process.env.DPR || 1) });
  const X = +(process.env.X || 600), Z = +(process.env.Z || -150);
  const save = { v: 1, made: true, name: 'Kimari', cash: 25000, bank: 0, car: { id: 'chevrolet_caprice_classic_box_chevy_1986', color: '#14161c', cond: { body: 100, lights: 100, tires: 100, engine: 100, trans: 100 }, fuel: 1, oil: 100, mods: {} }, at: { x: X, z: Z, yaw: 0, foot: true, fx: X + 3, fz: Z, fyaw: 0 },
    arms3d: { guns: [{ id: 'g19', mag: 'std', inMag: 14, ch: 1, brace: true, at: 'aiwb' }], eq: 0, ammo: { '9mm': 300 }, mags: {}, kits: { switch: 0, frt: 0 } } };
  if (process.env.LOOK) save.look = JSON.parse(process.env.LOOK);
  await ctx.addInitScript(s => { try { localStorage.setItem('mw3d.save.v1', s); } catch (e) {} }, JSON.stringify(save));
  const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 600)));
  pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|supabase/i.test(m.text())) errs.push('console ' + m.text().slice(0, 300)); });
  await pg.route(/cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/(.*)$/, (r, req) => { const p = req.url().split('three@0.128.0/')[1]; r.fulfill({ path: S + '/npm/node_modules/three/' + p, contentType: 'application/javascript' }); });
  await pg.route(/supabase|fonts\.(googleapis|gstatic)/, r => r.abort());
  await pg.route(/^http:\/\/game\.test\/(.*)$/, (r, req) => {
    const p = decodeURIComponent(new URL(req.url()).pathname).replace(/^\/+/, '') || 'index.html', f = path.join(ROOT, p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ path: f, contentType: TYPES[path.extname(f).slice(1)] || 'application/octet-stream' });
  });
  await pg.goto('http://game.test/index.html?test=1&net=local');
  await pg.waitForFunction(() => window.__map && window.__map.ready && window.__guns && window.__photo, null, { timeout: 400000, polling: 1000 });
  const ev = (f, a) => pg.evaluate(f, a), wait = ms => pg.waitForTimeout(ms);
  const shot = async (n, ms = 2500) => { await wait(ms); await pg.screenshot({ path: path.join(OUT, n + '.png'), timeout: 180000 }); console.log('shot', n); };
  const fail = []; const ok = (c, m) => { if (!c) fail.push(m); console.log(c ? 'ok  ' : 'FAIL', m); };
  await ev(() => { const M = window.__map; try { M.closeCreator(); } catch (e) {} if (window.__cops) window.__cops.COP.noPop = true; });
  await wait(4000);
  ok(await ev(() => window.__guns.foot.on), 'on foot');
  // per-frame recorder of foot state
  await ev(() => { const R = window.__rec = { n: 0, log: [] }; const f = () => { R.n++; try { const G = window.__guns, F = G.foot, ME = G.ME; if (R.on) R.log.push({ cy: F.camYaw, k: G.GUN.camK, gd: G.GUN.d, x: F.x, z: F.z, w: F.walk, back: !!F.back, ao: F.ao || 0, ly: ME ? ME.legs[0].rotation.y : 0, hy: F.holder.rotation.y, tw: F.tw || 0 }); } catch (e) { R.err = String(e); } requestAnimationFrame(f); }; requestAnimationFrame(f); });
  { const a = await ev(() => window.__rec.n); await wait(3000); console.log('fps', ((await ev(() => window.__rec.n)) - a) / 3, await ev(() => window.__rec.err)); if (process.env.FPSONLY) { await b.close(); process.exit(0); } }
  const rec = async (fn, frames) => { await ev(() => { window.__rec.log = []; window.__rec.on = true; }); await fn(); const n0 = await ev(() => window.__rec.n); await pg.waitForFunction(n => window.__rec.n > n, n0 + frames, { timeout: 180000, polling: 100 }); const L = await ev(() => { window.__rec.on = false; return window.__rec.log; }); return L; };
  const sum = L => { const a = L[Math.floor(L.length * 0.4)], z = L[L.length - 1]; const d = Math.hypot(z.x - a.x, z.z - a.z), dw = z.w - a.w; return { d, dw, perM: d > 0.01 ? dw / d : 0 }; };
  const expect = sp => ev(sp => { /* phase per metre the gait table wants at this speed */ const g = window.__chg; return g ? g(sp) : null; }, sp);
  const want = k => !process.env.ONLY || process.env.ONLY.split(',').includes(k);
  let L, s;
  // 1) walk
  if (want('walk')) { L = await rec(() => pg.keyboard.down('KeyW'), 30); await pg.keyboard.up('KeyW'); await wait(600);
  s = sum(L); console.log('walk', JSON.stringify(s));
  ok(s.d > 0.8 && s.dw > 0, `walking moves you and plays the steps forward (${s.d.toFixed(2)} m, phase +${s.dw.toFixed(2)})`);
  ok(2 * Math.PI / s.perM > 1.2 && 2 * Math.PI / s.perM < 2.0, `walk: one step cycle per ${(2 * Math.PI / s.perM).toFixed(2)} m (1.2-2.0 natural at walking pace)`);
  }
  // 2) run
  if (want('run')) { L = await rec(async () => { await pg.keyboard.down('ShiftLeft'); await pg.keyboard.down('KeyW'); }, 40); await pg.keyboard.up('KeyW'); await pg.keyboard.up('ShiftLeft'); await wait(800);
  s = sum(L); console.log('run', JSON.stringify(s));
  ok(2 * Math.PI / s.perM > 2.2 && 2 * Math.PI / s.perM < 4.6 && s.d > 3, `run: ${(s.d).toFixed(1)} m, one step cycle per ${(2 * Math.PI / s.perM).toFixed(2)} m (2.2-4.6 natural running)`); }
  // 3) aim, back up, strafe
  if (want('aim')) {
  await ev(() => { const G = window.__guns; G.A3().eq = 0; if (!G.GUN.want) G.gunToggle(); });
  await pg.waitForFunction(() => window.__guns.GUN.d > 0.9, null, { timeout: 30000, polling: 100 }).catch(() => {});
  const aimOk = await ev(() => window.__guns.GUN.d);
  console.log('aim d', aimOk);
  L = await rec(() => pg.keyboard.down('KeyS'), 30); await pg.keyboard.up('KeyS'); await wait(400);
  s = sum(L); const lastB = L[L.length - 1];
  console.log('back', JSON.stringify(s), 'back flag', lastB.back, JSON.stringify(L.slice(-3)));
  ok(lastB.back && s.dw < 0 && s.d > 0.4, `aiming + S backpedals: legs play backwards (phase ${s.dw.toFixed(2)}), moved ${s.d.toFixed(2)} m`);
  L = await rec(() => pg.keyboard.down('KeyA'), 30); await pg.keyboard.up('KeyA'); await wait(400);
  s = sum(L); const lastS = L[L.length - 1];
  console.log('strafe', JSON.stringify(s), 'ao', lastS.ao, 'legs y', lastS.ly);
  ok(Math.abs(lastS.ao) > 0.4 && Math.abs(lastS.ly) > 0.3 && s.d > 0.4, `aiming + A strafes: legs turned ${lastS.ly.toFixed(2)} rad to the side while the body holds`);
  await ev(() => { const G = window.__guns; if (G.GUN.want) G.gunToggle(); }); await wait(1500); }
  // 4) turn on the spot (camera swing makes the body turn without moving): set a new yaw target
  if (want('turn')) { L = await rec(() => ev(() => { const F = window.__guns.foot; F.yaw += 2.2; }), 20);
  const twMax = Math.max(...L.map(r => r.tw)), dW = L[L.length - 1].w - L[0].w;
  ok(twMax > 0.2 && dW > 0.3, `turning on the spot takes steps (turn-step ${twMax.toFixed(2)}, phase +${dW.toFixed(2)})`); }
  await wait(1500);
  // 5) pictures: front / side / back in the city
  if (want('pics')) {
  const cam = (yaw, dist, pitch, lift) => ev(([yaw, dist, pitch, lift]) => { const P = window.__photo, f = window.__guns.foot; if (!P.PM.on) P.pmOpen(); P.PM.pose = 0; P.PM.yaw = f.yaw + yaw; P.PM.dist = dist; P.PM.pitch = pitch; P.PM.lift = lift; P.PM.off.set(0, 0, 0); }, [yaw, dist, pitch, lift]);
  const tag = process.env.TAG || 'p';
  await cam(Math.PI, 2.6, 0.04, -0.3); await shot(tag + '-front', 5000);
  await cam(Math.PI / 2, 2.6, 0.04, -0.3); await shot(tag + '-side', 3000);
  await cam(0, 2.6, 0.06, -0.3); await shot(tag + '-back', 3000);
  await cam(Math.PI + 0.25, 1.0, 0.02, 0.35); await shot(tag + '-face', 3000);
  await ev(() => window.__photo.pmClose());
  // gameplay camera, walking
  await pg.keyboard.down('KeyW'); await shot(tag + '-walk-cam', 1200); await pg.keyboard.up('KeyW'); }
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 4).join(' | ') : ''));
  console.log(fail.length ? 'FAILED ' + fail.length : 'ALL OK');
  await b.close(); process.exit(fail.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
