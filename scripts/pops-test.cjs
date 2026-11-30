// Pops & flames (ECU pop maps) tests: headless Chromium + Playwright, the real engine-sound generator and car models.
// Serve the repo on http://localhost:8765 and set S to a folder that holds npm/node_modules/three (three@0.128.0).
// OUT=dir saves pictures: each car's tailpipes with markers (tips-*.jpg), flames at night (flame-*.jpg), the ECU tab.
// Prints one JSON line per check. CARS=comma list limits the cars.
const { chromium } = require('playwright');
const fs = require('fs'), S = process.env.S, OUT = process.env.OUT || '.';
const ALL = ['dodge_charger_srt_hellcat_widebody_2020', 'ford_mustang_gt_2019', 'bmw_m5_g90_2025', 'chevrolet_corvette_z06_c7_2019', 'chevrolet_corvette_stingray_c8_2020', 'mercedes_amg_g63_2019',
  'chevrolet_nova_1972', 'dodge_challenger_rt_scat_pack_widebody_2019', 'kia_stinger_gt2_2022', 'mercedes_maybach_gls600_2021', 'jeep_grand_cherokee_trackhawk_2018', 'ford_f_150_regular_cab_2021',
  'chevrolet_tahoe_2021', 'ram_1500_trx_2021', 'chevrolet_caprice_classic_box_chevy_1986', 'dodge_copperhead_1997', 'chevrolet_camaro_ss_2016', 'suzuki_hayabusa_2025', 'dodge_charger_scat_pack_2015'];
const CARS = process.env.CARS ? process.env.CARS.split(',') : ALL;
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const pg = await b.newPage({ viewport: { width: 900, height: 500 } });
  const errs = []; pg.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 500))); pg.on('console', m => { if (/flames|pops tab|engine sound/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await pg.route(/cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/(.*)$/, (r, req) => { const p = req.url().split('three@0.128.0/')[1]; r.fulfill({ path: S + '/npm/node_modules/three/' + p, contentType: 'application/javascript' }); });
  await pg.route(/supabase/, r => r.fulfill({ body: 'export const createClient=()=>({channel:()=>({on(){return this},subscribe(){return this},send(){},track(){} }),from:()=>({select(){return this},eq(){return this},single(){return Promise.resolve({data:null})},upsert(){return Promise.resolve({})}}),auth:{getSession:()=>Promise.resolve({data:{}}),onAuthStateChange(){}}})', contentType: 'application/javascript' }));
  await pg.goto('http://localhost:8765/index.html?test=1');
  await pg.waitForFunction(() => window.__map && window.__map.ready && window.__pf, null, { timeout: 240000 });
  const ev = (f, a) => pg.evaluate(f, a), log = o => console.log(JSON.stringify(o));
  const save = (name, url) => fs.writeFileSync(`${OUT}/${name}.jpg`, Buffer.from(url.split(',')[1], 'base64'));

  // 1. the generator: pops per second off the gas for each map (Hellcat, catless), limiter flames, flat-shift, anti-lag
  log(await ev(() => {
    const M = window.__map, X = window.__ea, out = { test: 'pops per second (Hellcat catless, 3 s lift from 6,000 rpm)' };
    const MW = X.MWGenFactory();
    for (const m of ['off', 'burble', 'crackle', 'bang', 'flame']) {
      const c = M.newCar('dodge_charger_srt_hellcat_widebody_2020'); c.eb = { cats: 'off', exh: 'perf', pops: { m, l: 70, lo: 2500, sh: 1, lim: 1, als: 1 } };
      const cfg = X.eaCfgOf(c), g = new MW(44100); g.config(cfg.gen); g.mode = 'run'; const St = { hot: 0, dfcoT: 0, lastThr: 0, spool: 0, vk: null };
      const L = new Float32Array(735), Rr = new Float32Array(735), I = new Float32Array(735), run = (secs, f) => { let n = 0, big = 0, srcs = {}; for (let i = 0; i < secs * 60; i++) { const P = X.eaParams(1 / 60, cfg, f(i / 60), St); g.set(P.p); if (i === 0) g.ws = g.w = P.p.rpm * Math.PI / 30; g.process(L, Rr, I, 735); for (const q of g.pq) { n++; big += q[2]; srcs[q[3]] = (srcs[q[3]] || 0) + 1; } g.pq = []; } return { n, big, srcs }; };
      run(2, t => ({ rpm: 2500 + 1750 * t, thr: 1 }));
      const lift = run(3, t => ({ rpm: Math.max(1200, 6000 - 1400 * t), thr: 0 }));
      const lim = run(1, t => ({ rpm: 6200, thr: 1, cut: Math.floor(t * 20) % 2 === 0 }));
      const fc = run(0.5, t => ({ rpm: 5800, thr: 1, fc: t < 0.13 }));
      out[m] = `lift ${(lift.n / 3).toFixed(1)}/s (big ${lift.big}), limiter ${lim.n}/s, flat-shift ${fc.n} in one shift, flames ${Math.round(cfg.pm.fl * 100)}%, sound ${Math.round(cfg.pm.A * 100)}%`;
    }
    const c = M.newCar('ford_f_150_regular_cab_2021'); c.eng = 'eb'; c.eb = { pops: { m: 'off', als: 2 } }; const cfg = X.eaCfgOf(c), g = new MW(44100); g.config(cfg.gen); g.mode = 'run'; const St = { hot: 0, dfcoT: 0, lastThr: 0, spool: 0, vk: null };
    const L = new Float32Array(735); let n = 0; for (let i = 0; i < 120; i++) { const P = X.eaParams(1 / 60, cfg, { rpm: 3500, thr: 0, als: true }, St); g.set(P.p); if (!i) g.ws = g.w = 3500 * Math.PI / 30; g.process(L, L.slice(), L.slice(), 735); n += g.pq.length; g.pq = []; }
    out['EcoBoost anti-lag hard, off the gas'] = `${(n / 2).toFixed(1)} bangs/s`;
    const v = M.newCar('dodge_charger_srt_hellcat_widebody_2020'); v.eb = { cats: 'off', pops: { m: 'flame', l: 100 } }; v.ecuM = { on: 0, valet: true, s: [null, null, null] }; out['valet map'] = X.eaCfgOf(v).pm.m;
    return out;
  }));

  // 2. each car's tailpipes (markers) and its flames at night
  for (const id of CARS) {
    const r = await ev(async id => {
      const M = window.__map, F = window.__pf, THREE = M.ELAB.THREE, R = M.rnd();
      const sc = new THREE.Scene(); sc.background = new THREE.Color('#0b0d16'); sc.add(new THREE.HemisphereLight('#8090b0', '#202020', 0.5)); const dl = new THREE.DirectionalLight('#c0c8ff', 0.35); dl.position.set(3, 5, 6); sc.add(dl);
      const slot = M.putCar(sc, id, '#3a3d44'); for (let i = 0; i < 300 && !slot.userData.model; i++) await new Promise(r => setTimeout(r, 100));
      const m = slot.userData.model; if (!m) return { id, err: 'no model' };
      const T = M.CARS3D.done[id], tips = F.tipsOf(id), rz = -T.box[0][0], side = tips.some(t => t.side);
      const W = R.domElement.width, H = R.domElement.height, cam = new THREE.PerspectiveCamera(36, W / H, 0.05, 100), shots = [];
      const views = side ? [[3.4, 0.5, -tips[0].x + 0.4, 0, 0.4, -tips[0].x], [2.6, 0.7, rz + 2.6, 0, 0.4, rz - 1]] : [[0, 0.45, rz + 2.8, 0, 0.35, rz], [1.9, 0.55, rz + 2.3, 0, 0.35, rz - 0.3]];
      // markers
      const dots = tips.map(t => { const s = new THREE.Mesh(new THREE.SphereGeometry(Math.max(0.02, t.r * 0.6), 10, 8), new THREE.MeshBasicMaterial({ color: '#ff2a2a', depthTest: false })); s.renderOrder = 9; s.position.set(t.z, t.y, -t.x); sc.add(s); return s; });
      sc.background = new THREE.Color('#5a6070'); sc.children[1].intensity = 1.2;
      cam.position.set(...views[0].slice(0, 3)); cam.lookAt(...views[0].slice(3)); cam.updateProjectionMatrix(); R.render(sc, cam); shots.push(R.domElement.toDataURL('image/jpeg', 0.85));
      dots.forEach(d => sc.remove(d)); sc.background = new THREE.Color('#0b0d16'); sc.children[1].intensity = 0.5;
      // flames: a big bang on both banks, half a frame of burn
      const pm = { fl: 1, flN: 1 }; const orig = Math.random; Math.random = () => 0.3; F.flameKicks(m, id, pm, [[2.2, 0, 1, 1], [2.2, 1, 1, 1]]); Math.random = orig; F.flamesStep(0.02, m);
      for (const v of views) { cam.position.set(...v.slice(0, 3)); cam.lookAt(...v.slice(3)); cam.updateProjectionMatrix(); R.render(sc, cam); shots.push(R.domElement.toDataURL('image/jpeg', 0.85)); }
      const lit = m.userData.flm.list.filter(f => f.g.visible).length; F.flamesStep(1, m); const after = m.userData.flm.list.filter(f => f.g.visible).length;
      slot.userData.dead = true; return { id, tips: tips.map(t => [t.x, t.y, t.z].map(v => +v.toFixed(2))), lit, after, shots };
    }, id);
    if (r.shots) { save('tips-' + id.slice(0, 24), r.shots[0]); save('flame-' + id.slice(0, 24), r.shots[1]); save('flame34-' + id.slice(0, 24), r.shots[2]); }
    log({ test: 'tips + flames', id, tips: r.tips, lit: r.lit, outAfter1s: r.after, err: r.err });
  }

  // 3. the ECU tab
  log(await ev(() => { const M = window.__map; M.S.cash = 1e7; try { M.closeCreator(); } catch (e) {} const c = M.newCar('dodge_charger_srt_hellcat_widebody_2020'); c.tparts = ['ecu']; c.eb = { cats: 'off' }; M.S.car = c; M.ECU.ECL.tab = 'pops'; M.ECU.ecuOpen(); return { test: 'ECU tab', has: !!document.querySelector('#popstab'), maps: [...document.querySelectorAll('[data-popm]')].map(b => b.textContent) }; }));
  await ev(() => document.querySelector('[data-popm="flame"]').click()); await pg.waitForTimeout(200);
  log(await ev(() => ({ test: 'pick Flame map', saved: JSON.stringify(window.__map.S.car.eb.pops), on: document.querySelector('[data-popm].on').textContent })));
  await pg.screenshot({ path: OUT + '/ecu-pops-tab.png' });
  log({ test: 'errors', errs: errs.slice(0, 6) });
  await b.close();
})();
