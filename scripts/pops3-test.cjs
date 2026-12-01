// Pops & flames pass 3 tests: kit flame colors + patterns, the sound meter, the Flame-off at a meet, the ECU tab.
// Serve the repo on http://localhost:8765, S = folder with npm/node_modules/three (three@0.128.0), OUT = pictures.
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
  await pg.waitForFunction(() => window.__map && window.__map.ready && window.__pf3, null, { timeout: 240000 });
  const ev = (f, a) => pg.evaluate(f, a), log = o => console.log(JSON.stringify(o));
  const save = (name, url) => fs.writeFileSync(`${OUT}/${name}.jpg`, Buffer.from(url.split(',')[1], 'base64'));

  // 1. kit patterns in the generator, and the sound meter on a few builds
  log(await ev(() => {
    const M = window.__map, X = window.__ea, P3 = window.__pf3, MW = X.MWGenFactory(), out = { test: 'patterns + meter' };
    for (const fp of ['burst', 'mg', 'long']) {
      const c = M.newCar('dodge_charger_srt_hellcat_widebody_2020'); c.eb = { pops: { m: 'off', fk: 1, fp } }; const cfg = X.eaCfgOf(c), g = new MW(44100); g.config(cfg.gen); g.mode = 'run';
      const St = { hot: 0, dfcoT: 0, lastThr: 0, spool: 0, vk: null }, L = new Float32Array(735); let n = 0, big = 0;
      for (let i = 0; i < 120; i++) { const P = X.eaParams(1 / 60, cfg, { rpm: 3500, thr: 0.4, fk: true }, St); g.set(P.p); if (!i) g.ws = g.w = 3500 * Math.PI / 30; g.process(L, L.slice(), L.slice(), 735); for (const q of g.pq) { n++; big += q[2]; } g.pq = []; }
      out[fp] = `${(n / 2).toFixed(1)}/s, big ${Math.round(100 * big / Math.max(1, n))}%`;
    }
    const db = (eb, id) => { const c = M.newCar(id || 'dodge_charger_srt_hellcat_widebody_2020'); c.eb = eb; const r = P3.pfDb(c); return r.wot + '/' + r.pop; };
    out.dB = { stock: db({}), 'straight pipes': db({ cats: 'off', exh: 'straight' }), 'flame map + kit, cats off': db({ cats: 'off', exh: 'perf', pops: { m: 'flame', fk: 1, lim: 1 } }), 'cutouts open': db({ pops: { cut: 1, co: 1 } }), 'M5 stock': db({}, 'bmw_m5_g90_2025') };
    return out;
  }));

  // 2. kit flames in every color (Hellcat, night)
  const shots = await ev(async () => {
    const M = window.__map, F = window.__pf, P3 = window.__pf3, THREE = M.ELAB.THREE, R = M.rnd(), id = 'dodge_charger_srt_hellcat_widebody_2020';
    const sc = new THREE.Scene(); sc.background = new THREE.Color('#0b0d16'); sc.add(new THREE.HemisphereLight('#8090b0', '#202020', 0.5));
    const slot = M.putCar(sc, id, '#1d1f24'); for (let i = 0; i < 300 && !slot.userData.model; i++) await new Promise(r => setTimeout(r, 100));
    const m = slot.userData.model, T = M.CARS3D.done[id], rz = -T.box[0][0], cam = new THREE.PerspectiveCamera(36, R.domElement.width / R.domElement.height, 0.05, 100), out = {};
    for (const k of Object.keys(P3.FLAME_COL)) {
      const orig = Math.random; Math.random = () => 0.3; F.flameKicks(m, id, { fl: 0.3, flN: 0.1, fpN: 1, fcol: k === 'orange' ? null : P3.FLAME_COL[k] }, [[2.4, 0, 1, 5], [2.4, 1, 1, 5]]); Math.random = orig; F.flamesStep(0.02, m);
      cam.position.set(2.2, 0.6, rz + 2.6); cam.lookAt(0, 0.35, rz - 0.6); cam.updateProjectionMatrix(); R.render(sc, cam); out[k] = R.domElement.toDataURL('image/jpeg', 0.85); F.flamesStep(1, m);
    }
    slot.userData.dead = true; return out;
  });
  for (const [k, u] of Object.entries(shots)) save('kit-' + k, u);
  log({ test: 'colors rendered', n: Object.keys(shots).length });

  // 3. the Flame-off: a fake meet with two local cars, your turn scored off real flame counts, payout
  log(await ev(async () => {
    const M = window.__map, P3 = window.__pf3, PF = window.__pf.PF, W = window.__meet, THREE = M.ELAB.THREE, sc = new THREE.Scene();
    const c = M.newCar('dodge_charger_srt_hellcat_widebody_2020'); c.eb = { cats: 'off', exh: 'perf', pops: { m: 'flame', fk: 1, lim: 1 } }; M.S.car = c; M.S.cash = 5000;
    const ents = []; for (const id of ['ford_mustang_gt_2019', 'chevrolet_camaro_ss_2016']) { const s = M.putCar(sc, id, '#555'); for (let i = 0; i < 300 && !s.userData.model; i++) await new Promise(r => setTimeout(r, 100)); ents.push({ mk: { car: true }, model: s.userData.model, carId: id, name: id.split('_')[1], gone: false }); }
    const keep = W.MT.live; W.MT.live = { key: 'test-meet', lot: { cx: M.drv.x, cz: M.drv.z }, ents };
    const canBefore = P3.foCan(true, c); const cash0 = M.S.cash; P3.foStart();
    const toasts = []; const tEl = () => { const t = document.querySelector('#toast, .toast'); return t ? t.textContent : ''; };
    let guard = 0, npcFlames = 0;
    while (PF.fo && guard++ < 2000) { const ph = PF.fo.ph; P3.foStep(1 / 30, ph === 'you' ? [[1.5, 0, 1, 1], [1.2, 1, 0, 5]] : [], ph === 'you' ? 3 : 0); if (ph === 'npc') npcFlames += ents.filter(e => e.model.userData.flm && e.model.userData.flm.list.some(f => f.k > 0.02)).length; const t = tEl(); if (t && toasts[toasts.length - 1] !== t) toasts.push(t); }
    const canAfter = P3.foCan(true, c); W.MT.live = keep;
    return { test: 'flame-off', canBefore, canAfter, cashChange: M.S.cash - cash0, npcFlameFrames: npcFlames, lastToasts: toasts.slice(-3) };
  }));

  // 4. the tab: meter, pattern, colors (buy blue)
  log(await ev(() => { const M = window.__map; M.S.cash = 1e7; try { M.closeCreator(); } catch (e) {} const c = M.newCar('dodge_charger_srt_hellcat_widebody_2020'); c.tparts = ['ecu']; c.eb = { cats: 'off', pops: { m: 'flame', lim: 1, fk: 1, cut: 1 } }; M.S.car = c; M.ECU.ECL.tab = 'pops'; M.ECU.ecuOpen(); return { test: 'tab 3', has: !!document.querySelector('#popstab3'), cols: document.querySelectorAll('[data-pfcl]').length }; }));
  await ev(() => document.querySelector('[data-pfcl="blue"]').click()); await pg.waitForTimeout(100);
  await ev(() => document.querySelector('[data-pffp="long"]').click()); await pg.waitForTimeout(100);
  log(await ev(() => { const c = window.__map.S.car, X = window.__ea; return { test: 'after clicks', pops: JSON.stringify(c.eb.pops), pmCol: !!X.eaCfgOf(c).pm.fcol, fpN: X.eaCfgOf(c).pm.fpN }; }));
  await ev(() => { const el = document.querySelector('#popstab3'); if (el) el.scrollIntoView(); }); await pg.screenshot({ path: OUT + '/ecu-pops-tab3.png' });
  log({ test: 'errors', errs: errs.slice(0, 6) });
  await b.close();
})();
