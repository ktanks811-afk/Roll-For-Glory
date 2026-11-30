// Pops & flames pass 2 tests (cutouts, flamethrower kit, limiter styles, rev-match, tip glow + smoke, cat wear, noise
// stops, the HUD buttons, the ECU tab). Headless Chromium + Playwright, the real engine-sound generator and car models.
// Serve the repo on http://localhost:8765 and set S to a folder that holds npm/node_modules/three (three@0.128.0).
// OUT=dir saves pictures. Prints one JSON line per check.
const { chromium } = require('playwright');
const fs = require('fs'), S = process.env.S, OUT = process.env.OUT || '.';
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const pg = await b.newPage({ viewport: { width: 900, height: 500 } });
  const errs = []; pg.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 500))); pg.on('console', m => { if (/flames|pops tab|engine sound/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await pg.route(/cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/(.*)$/, (r, req) => { const p = req.url().split('three@0.128.0/')[1]; r.fulfill({ path: S + '/npm/node_modules/three/' + p, contentType: 'application/javascript' }); });
  await pg.route(/supabase/, r => r.fulfill({ body: 'export const createClient=()=>({channel:()=>({on(){return this},subscribe(){return this},send(){},track(){} }),from:()=>({select(){return this},eq(){return this},single(){return Promise.resolve({data:null})},upsert(){return Promise.resolve({})}}),auth:{getSession:()=>Promise.resolve({data:{}}),onAuthStateChange(){}}})', contentType: 'application/javascript' }));
  await pg.goto('http://localhost:8765/index.html?test=1');
  await pg.waitForFunction(() => window.__map && window.__map.ready && window.__pf2, null, { timeout: 240000 });
  const ev = (f, a) => pg.evaluate(f, a), log = o => console.log(JSON.stringify(o));
  const save = (name, url) => fs.writeFileSync(`${OUT}/${name}.jpg`, Buffer.from(url.split(',')[1], 'base64'));

  // 1. the generator: flamethrower kit pops/s, the limiter styles' pops, cutouts open vs closed
  log(await ev(() => {
    const M = window.__map, X = window.__ea, P2 = window.__pf2, MW = X.MWGenFactory(), out = { test: 'generator' };
    const runner = c => { const cfg = X.eaCfgOf(c), g = new MW(44100); g.config(cfg.gen); g.mode = 'run'; const St = { hot: 0, dfcoT: 0, lastThr: 0, spool: 0, vk: null }, L = new Float32Array(735);
      return { cfg, run: (secs, f) => { let n = 0, big = 0, srcs = {}; for (let i = 0; i < secs * 60; i++) { const P = X.eaParams(1 / 60, cfg, f(i / 60), St); g.set(P.p); if (i === 0) g.ws = g.w = P.p.rpm * Math.PI / 30; g.process(L, L.slice(), L.slice(), 735); for (const q of g.pq) { n++; big += q[2]; srcs[q[3]] = (srcs[q[3]] || 0) + 1; } g.pq = []; } return { n, big, srcs }; } }; };
    const h = M.newCar('dodge_charger_srt_hellcat_widebody_2020'); h.eb = { cats: 'stock', pops: { m: 'off', fk: 1 } };
    let r = runner(h); const idle = r.run(2, () => ({ rpm: 900, thr: 0, fk: true })), rev = r.run(2, () => ({ rpm: 3500, thr: 0.5, fk: true })), none = r.run(2, () => ({ rpm: 900, thr: 0 }));
    out.kit = `idle ${(idle.n / 2).toFixed(1)}/s (big ${idle.big}), 3,500 rpm ${(rev.n / 2).toFixed(1)}/s, button up ${(none.n / 2).toFixed(1)}/s, src ${JSON.stringify(rev.srcs)}`;
    for (const ls of ['hard', 'soft', 'bounce']) { const c = M.newCar('dodge_charger_srt_hellcat_widebody_2020'); c.eb = { cats: 'off', pops: { m: 'off', lim: 1, ls } }; const q = runner(c); const lim = q.run(2, t => ({ rpm: 6200, thr: 1, cut: Math.floor(t * 20) % 2 === 0 })); out['limiter ' + ls] = `${(lim.n / 2).toFixed(1)} pops/s, lf ${q.cfg.pm.lfK}`; }
    const cc = M.newCar('dodge_charger_srt_hellcat_widebody_2020'); cc.eb = { cats: 'stock', pops: { m: 'crackle', cut: 1, co: 0 } }; const a = X.eaCfgOf(cc); cc.eb.pops.co = 1; const o = X.eaCfgOf(cc);
    out.cutouts = `closed: muffler ${Math.round(a.ex.open.lp)} Hz, level ${a.ex.open.g.toFixed(2)}, flames ${Math.round(a.pm.fl * 100)}% | open: ${Math.round(o.ex.open.lp)} Hz, level ${o.ex.open.g.toFixed(2)}, flames ${Math.round(o.pm.fl * 100)}%, new sound key ${a.key !== o.key}`;
    return out;
  }));

  // 2. the limiter styles in the free-revving motor: how far it bounces
  log(await ev(() => {
    const M = window.__map, X = window.__ea, P2 = window.__pf2, out = { test: 'limiter bounce (free rev, WOT)' };
    const c = M.newCar('dodge_charger_srt_hellcat_widebody_2020'), R = X.eaCfgOf(c).R;
    for (const ls of ['hard', 'soft', 'bounce']) { P2.PF_LIM.h = P2.LIM_STY[ls].h; P2.PF_LIM.o = P2.LIM_STY[ls].o; X.stepEngFree(0.1, R, 0, false); X.ENGFREE.on = false; let lo = 1e9, hi = 0, cuts = 0, was = false;
      for (let i = 0; i < 240; i++) { const F = X.stepEngFree(1 / 60, R, 1, true); if (i > 120) { lo = Math.min(lo, F.rpm); hi = Math.max(hi, F.rpm); if (F.cut && !was) cuts++; was = F.cut; } }
      out[ls] = `${Math.round(lo)}-${Math.round(hi)} rpm (redline ${R.red}), ${cuts} cuts/2 s`; }
    P2.PF_LIM.h = 180; P2.PF_LIM.o = 0; return out;
  }));

  // 3. rev-match: a downshift off the gas blips the throttle
  log(await ev(() => {
    const M = window.__map, P2 = window.__pf2, c = M.newCar('dodge_charger_srt_hellcat_widebody_2020'); c.eb = { pops: { m: 'burble', rm: 1 } };
    const T = M.TIRE, G = M.GBX, keep = [T.vd, G.man, G.g]; T.vd = { g: 4 }; G.man = false; const L = [];
    for (let i = 0; i < 30; i++) { if (i === 5) T.vd.g = 3; L.push(P2.pfBlip(1 / 60, true, 0, c)); }
    const offC = Object.assign({}, c, { eb: { pops: { m: 'burble', rm: 0 } } }); T.vd.g = 4; P2.pfBlip(1 / 60, true, 0, offC); T.vd.g = 3; const off = P2.pfBlip(1 / 60, true, 0, offC);
    [T.vd, G.man, G.g] = keep; return { test: 'rev-match blip', peak: +Math.max(...L).toFixed(2), frames: L.filter(v => v > 0.05).length, off };
  }));

  // 4. cats cook on a flame map and melt
  log(await ev(() => {
    const M = window.__map, X = window.__ea, P2 = window.__pf2, c = M.newCar('dodge_charger_srt_hellcat_widebody_2020'); c.eb = { cats: 'stock', pops: { m: 'flame', l: 80 } }; M.S.car = c;
    const cfg = X.eaCfgOf(c); X.EA.cfg = cfg; const fl0 = cfg.pm.fl; let lifts = 0;
    while ((c.catH == null || c.catH > 0) && lifts < 2000) { lifts++; P2.pfOwn(1 / 60, c, Array.from({ length: 84 }, () => [1, 0, 0, 1]), 3); }
    const after = X.eaCfgOf(c); return { test: 'cat wear', liftsToMelt: lifts, catH: c.catH, flamesBefore: Math.round(fl0 * 100) + '%', flamesMelted: Math.round(after.pm.fl * 100) + '%', cat: after.pm.cat };
  }));

  // 5. a patrol unit close by hears it
  log(await ev(() => {
    const M = window.__map, C = window.__cops, P2 = window.__pf2, c = M.newCar('dodge_charger_srt_hellcat_widebody_2020'); c.eb = { pops: { m: 'flame', cut: 1, co: 1 } }; M.S.car = c;
    const d = M.drv, u = { mode: 'patrol', x: d.x + 20, z: d.z, lights: false, siren: false }; C.COP.units.push(u); C.COP.phase = 'none';
    const r0 = Math.random; Math.random = () => 0.1; let stopped = false;
    try { for (let i = 0; i < 40 && !stopped; i++) { P2.pfCops(0.1, c, 1); stopped = C.COP.phase === 'notice'; } } finally { Math.random = r0; }
    const why = C.COP.why; C.COP.units.splice(C.COP.units.indexOf(u), 1); C.COP.phase = 'none'; C.COP.unitStop = null;
    return { test: 'noise stop', stopped, why };
  }));

  // 6. flames on the kit, hot tips, smoke at night (Hellcat)
  const shot = await ev(async () => {
    const M = window.__map, F = window.__pf, P2 = window.__pf2, THREE = M.ELAB.THREE, R = M.rnd(), id = 'dodge_charger_srt_hellcat_widebody_2020';
    const sc = new THREE.Scene(); sc.background = new THREE.Color('#0b0d16'); sc.add(new THREE.HemisphereLight('#8090b0', '#202020', 0.5)); const dl = new THREE.DirectionalLight('#c0c8ff', 0.35); dl.position.set(3, 5, 6); sc.add(dl);
    const slot = M.putCar(sc, id, '#1d1f24'); for (let i = 0; i < 300 && !slot.userData.model; i++) await new Promise(r => setTimeout(r, 100));
    const m = slot.userData.model, T = M.CARS3D.done[id], rz = -T.box[0][0], cam = new THREE.PerspectiveCamera(36, R.domElement.width / R.domElement.height, 0.05, 100), shots = [];
    const pm = { fl: 0.3, flN: 0.1 }; const orig = Math.random; Math.random = () => 0.3; F.flameKicks(m, id, pm, [[2.4, 0, 1, 5], [2.4, 1, 1, 5]]); Math.random = orig; F.flamesStep(0.02, m);
    const Fl = m.userData.flm; Fl.heat = 1; P2.pfHeatStep(0, m);
    for (const v of [[0, 0.45, rz + 3.4, 0, 0.35, rz - 0.5], [2.2, 0.6, rz + 2.6, 0, 0.35, rz - 0.6]]) { cam.position.set(...v.slice(0, 3)); cam.lookAt(...v.slice(3)); cam.updateProjectionMatrix(); R.render(sc, cam); shots.push(R.domElement.toDataURL('image/jpeg', 0.88)); }
    // the glow by itself once the flames are out
    F.flamesStep(1, m); cam.position.set(0.9, 0.42, rz + 1.2); cam.lookAt(0, 0.35, rz - 0.2); cam.updateProjectionMatrix(); R.render(sc, cam); shots.push(R.domElement.toDataURL('image/jpeg', 0.88));
    const glow = Fl.glow ? Fl.glow.list.length : 0; slot.userData.dead = true; return { glow, shots };
  });
  log({ test: 'kit flames + glow', glowRings: shot.glow }); save('kit-flames-rear', shot.shots[0]); save('kit-flames-34', shot.shots[1]); save('hot-tips', shot.shots[2]);

  // 7. the ECU tab: buy the hardware, pick a limiter style, rev-match
  log(await ev(() => { const M = window.__map; M.S.cash = 1e7; try { M.closeCreator(); } catch (e) {} const c = M.newCar('dodge_charger_srt_hellcat_widebody_2020'); c.tparts = ['ecu']; c.eb = { cats: 'stock', pops: { m: 'flame', lim: 1 } }; c.catH = 37; M.S.car = c; M.ECU.ECL.tab = 'pops'; M.ECU.ecuOpen(); return { test: 'ECU tab 2', has: !!document.querySelector('#popstab2'), buy: [...document.querySelectorAll('[data-pfbuy]')].map(b => b.textContent) }; }));
  await ev(() => { document.querySelector('[data-pfbuy="cut"]').click(); }); await pg.waitForTimeout(100);
  await ev(() => { document.querySelector('[data-pfbuy="fk"]').click(); }); await pg.waitForTimeout(100);
  await ev(() => { document.querySelector('[data-pfls="bounce"]').click(); }); await pg.waitForTimeout(100);
  await ev(() => { document.querySelector('[data-pfrm]').click(); }); await pg.waitForTimeout(100);
  log(await ev(() => ({ test: 'after clicks', pops: JSON.stringify(window.__map.S.car.eb.pops), on: [...document.querySelectorAll('#popstab2 .on')].map(b => b.textContent) })));
  await ev(() => { const el = document.querySelector('#popstab2'); if (el) el.scrollIntoView(); });
  await pg.screenshot({ path: OUT + '/ecu-pops-tab2.png' });
  // 8. the HUD buttons
  log(await ev(() => { const M = window.__map, P2 = window.__pf2, c = M.S.car; document.getElementById('englab') && (document.getElementById('englab').hidden = true); try { M.ECU.ecuClose && M.ECU.ecuClose(); } catch (e) {}
    P2.pfHud(true, c); const fb = document.getElementById('pffk'), cb = document.getElementById('pfcut');
    fb.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); const held = window.__pf.PF.kit; fb.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    cb.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); P2.pfHud(true, c);
    return { test: 'HUD', cutShown: getComputedStyle(cb).display, kitShown: getComputedStyle(fb).display, kitHeld: held, kitAfter: window.__pf.PF.kit, cutOpen: c.eb.pops.co, label: cb.textContent }; }));
  // in the car for real: the buttons show next to NOS on the driving pad
  await pg.keyboard.press('KeyE'); await pg.waitForTimeout(3000);
  log(await ev(() => ({ test: 'in car', driving: document.body.classList.contains('pfcut-ok') && document.body.classList.contains('pffk-ok') })));
  await pg.screenshot({ path: OUT + '/hud-buttons.png' });
  log({ test: 'errors', errs: errs.slice(0, 6) });
  await b.close();
})();
