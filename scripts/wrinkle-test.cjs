// Tire wrinkle on launches (2026-12-15, Kimari: "let's up the realism, I'm talking tire wrinkles when launching").
// Headless Chromium, Playwright. Serve the repo on http://localhost:8765 and set S to a folder that holds
// npm/node_modules/three (three@0.128.0). Each case launches on the Ironline strip with LAUNCH (transbrake), steps the
// run at 240 Hz by hand and logs the rear sidewall: twist (deg), how hard it buckles (wrinkle 0-1), squash, mph, feet.
// SHOTS=1 also renders close-ups of the rear tire at rest, at the hit and when it's let go, each with a "before" copy
// (the same frame with the wrinkle turned off). CLIP=1 saves 8x slow-mo frames of the hit (after and before) for ffmpeg.
// OUT = folder for the pictures. ONLY=idx,idx picks cases.
// PASS: the soft low-pressure tires wrinkle hard on the hit, stiffer/higher-pressure ones less, street tires never, and
// it's all let go by about 60 ft.
const { chromium } = require('playwright'); const fs = require('fs');
const S = process.env.S, OUT = process.env.OUT || '.', SHOTS = !!process.env.SHOTS, CLIP = !!process.env.CLIP, ONLY = process.env.ONLY ? process.env.ONLY.split(',').map(Number) : null;
const HELL = 'dodge_charger_srt_hellcat_widebody_2020', NOVA = 'chevrolet_nova_1972';
const SUSP = { shocks: true, bars: true, wbar: false, ext: 0, comp: 0, asT: 2, conv: true, stall: 2, twostep: true, lcr: 3 };
const CASES = [
  { n: 'hellcat-street-tires', car: HELL, pack: null, psi: 35 },
  { n: 'hellcat-drag-radials-18psi', car: HELL, pack: 'nittor', psi: 18 },
  { n: 'hellcat-slicks-14psi', car: HELL, pack: 'rts', psi: 14 },
  { n: 'hellcat-slicks-24psi', car: HELL, pack: 'rts', psi: 24 },
  { n: 'nova-1400hp-slicks-12psi', car: NOVA, pack: 'hoosierb', psi: 12, engK: 4, color: '#f0c419' },
  { n: 'nova-1400hp-noprep-12psi', car: NOVA, pack: 'np315', psi: 12, engK: 4, color: '#f0c419' },
];
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = []; pg.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 600)));
  await pg.route(/cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/(.*)$/, (r, req) => { const p = req.url().split('three@0.128.0/')[1]; r.fulfill({ path: S + '/npm/node_modules/three/' + p, contentType: 'application/javascript' }); });
  await pg.route(/supabase/, r => r.fulfill({ body: 'export const createClient=()=>({channel:()=>({on(){return this},subscribe(){return this},send(){},track(){} }),from:()=>({select(){return this},eq(){return this},upsert:async()=>({}),insert:async()=>({}),then(f){f({data:[]})}}),auth:{getSession:async()=>({data:{}}),onAuthStateChange(){} } });', contentType: 'application/javascript' }));
  await pg.goto('http://localhost:8765/index.html?test=1');
  await pg.waitForFunction(() => window.__map && window.__map.ready, null, { timeout: 180000, polling: 1000 });
  await pg.evaluate(() => { const M = window.__map; M.S.cash = 1e7; try { M.closeCreator(); } catch (e) {} });
  const res = []; let fail = 0;
  for (const [ci, c] of CASES.entries()) {
    if (ONLY && !ONLY.includes(ci)) continue;
    await pg.evaluate(({ c, SUSP }) => { const M = window.__map; const car = M.S.car = M.newCar(c.car); car.fuel = 100; car.color = c.color || '#1d2a44'; car.cond && (car.cond.engine = 100); if (c.engK) car.engK = c.engK;
      if (c.pack) { const k = M.DRAG_PACKS.find(x => x.id === c.pack); car.drag = { size: k.size || '', pack: k.id, rim: k.rim, front: k.rim, fin: k.fin, bead: true, susp: { ...SUSP } }; }
      car.tune = Object.assign({}, car.tune, { psiR: c.psi }); car.tcOff = true; M.foot.on = false; M.gbMode(false); M.startDrive(7056.5, 1300); }, { c, SUSP });
    await pg.waitForTimeout(1500);
    const got = await pg.evaluate(async ({ c, SHOTS, CLIP }) => {
      const M = window.__map, X = window.__strip, T = M.TIRE, L = M.PCAT.LCB, tap = M.PCAT.lcbTap; if (M.foot.on) M.getIn();
      if (L.arm) tap(); X.open({ name: 'Ironline' }, null, 0); const R0 = X.STRIP();
      const fr = () => new Promise(r => requestAnimationFrame(() => r())); for (let i = 0; i < 40 && !(R0.me && R0.me.userData.model); i++) await fr();
      const me = R0.me.userData.model, cam = R0.cam, R = M.rnd(), sc = R0.scene, THREE = M.ELAB.THREE;
      const rears0 = me.userData.wheels.filter(w => w.userData.wrk), rears = rears0.length ? rears0 : me.userData.wheels, Ks = rears.map(w => w.userData.wrk).filter(Boolean);
      const shots = {};
      // a close-up of the rear tire facing the camera (camera off to the car's left), and the same frame with the wrinkle off
      const clip = [];
      const shoot = (nm) => {
        sc.updateMatrixWorld(true); const ps = rears.map(w => w.getWorldPosition(new THREE.Vector3())), p = ps.sort((a, b) => a.x - b.x)[0];
        const views = [['close', p, -1.35, 0.12, 0.75, 0, 0], ['wide', p, -4.6, 0.7, 2.2, 0.35, -1.3]];
        for (const [v, at, ox, oy, oz, ly, lz] of views) {
          cam.position.set(at.x + ox, at.y + oy, at.z + oz); cam.lookAt(at.x, at.y + ly, at.z + lz); cam.updateMatrixWorld();
          R.render(sc, cam); shots[nm + '-' + v] = R.domElement.toDataURL('image/jpeg', 0.92);
          if (Ks.length) {   // "before": this build's tire with the wrinkle turned off, same instant
            const keep = Ks.map(K => [K.u.uA.value, K.u.uTw.value, K.u.uB.value, K.rim && K.rim.rotation.z]);
            Ks.forEach(K => { K.u.uA.value = K.u.uTw.value = K.u.uB.value = 0; if (K.rim) K.rim.rotation.z = 0; });
            R.render(sc, cam); shots[nm + '-' + v + '-before'] = R.domElement.toDataURL('image/jpeg', 0.92);
            Ks.forEach((K, i) => { [K.u.uA.value, K.u.uTw.value, K.u.uB.value] = keep[i]; if (K.rim) K.rim.rotation.z = keep[i][3]; });
          }
        }
      };
      R0.t = 0; tap(); R0.btn = 1; let k = 0;
      while (R0.st === 'stage' && k++ < 600) { X.step(1 / 60); if (T.vd) T.vd.tT = [72, 72, 72, 72]; }
      for (let i = 0; i < 6; i++) X.step(1 / 60);
      const K0 = Ks[0], rest = K0 ? { sq: +K0.b.toFixed(2) } : null;
      if (SHOTS) shoot('1-staged');
      tap();
      const log = []; let peak = { tw: 0 }, letGo = null, s0 = R0.s || 0, shotPeak = false;
      for (let i = 0; i < 240 * 3 && R0.st === 'run'; i++) {
        X.step(1 / 240);
        const t = (i + 1) / 240, mph = M.drvS().v * 2.237, ft = ((R0.s || 0) - s0) * 3.281, vd = T.vd;
        const tw = K0 ? Math.abs(K0.phi) * 57.3 : 0, wr = K0 ? K0.u.uA.value / 0.075 : 0, Fx = vd ? (vd.fx[2] + vd.fx[3]) / 2 : 0;
        if (i % 12 === 11) log.push([+t.toFixed(2), Math.round(mph), Math.round(ft), +tw.toFixed(1), +wr.toFixed(2), Math.round(Fx)]);
        if (tw > peak.tw) peak = { tw: +tw.toFixed(1), wr: +wr.toFixed(2), t: +t.toFixed(3), mph: Math.round(mph), ft: Math.round(ft), Fx: Math.round(Fx), Kt: K0 ? Math.round(M.wrkTarget(M.S.car, Fx, 4000, vd.V.R[2], M.drvS().v).Kt) : 0 };
        if (CLIP && t <= 0.9 && i % 2 === 1) { const n0 = Object.keys(shots).length; shoot('clip'); clip.push([shots['clip-close'], shots['clip-close-before']]); for (const k of Object.keys(shots)) if (k.startsWith('clip')) delete shots[k]; }
        if (SHOTS && !shotPeak && peak.tw > 0 && t > peak.t + 0.004 && t > 0.03) { shotPeak = true; shoot('2-hit'); }
        if (peak.tw > 0 && letGo == null && wr < 0.05 && t > peak.t + 0.1) { letGo = { t: +t.toFixed(2), mph: Math.round(mph), ft: Math.round(ft) }; if (SHOTS) shoot('3-let-go'); }
        if (ft > 330) break;
      }
      // online: a packet with their twist (milliradians) and squash drives the same sidewall spring on our screen
      let online = null;
      if (K0) {
        const H = window.__net.NET_HOOK, p = { inCar: true, buildKey: 'x' }, v = { model: me, bm: me, bk: 'x' };   // (bm/bk: the build hook leaves this model's wheels alone)
        H.recv.forEach(f => f(p, { k: 's', tw: [120, 118, 40] }, 0)); for (let i = 0; i < 30; i++) H.draw.forEach(f => { try { f(p, v, 1 / 30, 0); } catch (e) {} });
        online = { twistDeg: +(Math.abs(K0.phi) * 57.3).toFixed(1), wrinkle: +(K0.u.uA.value / 0.075).toFixed(2), sq: +K0.b.toFixed(2) };
      }
      R0.st = 'end'; if (L.arm) tap();
      return { online, n: c.n, wrk: Ks.length, rest, peak, letGo, log, shots, clip };
    }, { c, SHOTS, CLIP });
    if (SHOTS) for (const [k, v] of Object.entries(got.shots)) fs.writeFileSync(`${OUT}/${c.n}-${k}.jpg`, Buffer.from(v.split(',')[1], 'base64'));
    if (CLIP && got.clip.length) { fs.mkdirSync(`${OUT}/${c.n}-clip`, { recursive: true }); got.clip.forEach(([a, b], i) => { const nn = String(i).padStart(3, '0'); fs.writeFileSync(`${OUT}/${c.n}-clip/a${nn}.jpg`, Buffer.from(a.split(',')[1], 'base64')); if (b) fs.writeFileSync(`${OUT}/${c.n}-clip/b${nn}.jpg`, Buffer.from(b.split(',')[1], 'base64')); }); }
    delete got.shots; delete got.clip; res.push(got);
    console.log(JSON.stringify({ n: got.n, wrkTires: got.wrk, rest: got.rest, peak: got.peak, letGo: got.letGo, online: got.online }));
    if (process.env.LOG) console.log('  t s, mph, ft, twist deg, wrinkle, Fx N: ' + JSON.stringify(got.log));
  }
  // the checks
  const by = n => res.find(r => r.n === n), ok = (cond, msg) => { if (!cond) { fail++; console.log('FAIL ' + msg); } };
  const st = by('hellcat-street-tires'); if (st) ok(st.wrk === 0 && !st.peak.tw, 'street tires must not wrinkle');
  const s14 = by('hellcat-slicks-14psi'), s24 = by('hellcat-slicks-24psi'), rad = by('hellcat-drag-radials-18psi');
  if (s14) ok(s14.peak.wr > 0.4, 'low-psi slicks should wrinkle hard on the hit');
  if (s14 && s24) ok(s24.peak.tw < s14.peak.tw, 'more air = less twist');
  if (s14 && rad) ok(rad.peak.tw < s14.peak.tw, 'drag radials twist less than slicks');
  for (const r of res) if (r.online) ok(Math.abs(r.online.twistDeg - 6.8) < 0.6 && r.online.wrinkle > 0.3, r.n + ' online twist should follow the packet');
  for (const r of res) if (r.peak.wr > 0.05) ok(r.letGo && r.letGo.ft < 120, r.n + ' should let go by ~60-120 ft');
  console.log('ERR', errs.join('\n').slice(0, 1200) || 'none'); console.log(fail ? `${fail} FAIL` : 'PASS');
  await b.close(); process.exit(fail || errs.length ? 1 : 0);
})();
