// Wheelie screenshots in the real game (2026-11-30): a built car on a prepped surface, LAUNCH, real driving loop.
// Side and rear-quarter shots once the physics has the front up. OUT = folder for the PNGs.
const { chromium } = require('playwright'); const fs = require('fs'); const S = process.env.S, OUT = process.env.OUT || '.';
const CASES = [{ n: 'nova-1400hp', car: 'chevrolet_nova_1972', engK: 4, wbar: 0, color: '#f0c419' }, { n: 'nova-2000hp-no-bars', car: 'chevrolet_nova_1972', engK: 6, wbar: 0, color: '#f0c419' },
  { n: 'nova-2000hp-wheelie-bars', car: 'chevrolet_nova_1972', engK: 6, wbar: 1, color: '#f0c419' }];
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 960, height: 540 } }); pg.on('console', m => { if (/^SHOT/.test(m.text())) console.log(m.text()); });
  const errs = []; pg.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 600)));
  await pg.route(/cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/(.*)$/, (r, req) => { const p = req.url().split('three@0.128.0/')[1]; r.fulfill({ path: S + '/npm/node_modules/three/' + p, contentType: 'application/javascript' }); });
  await pg.route(/supabase/, r => r.fulfill({ body: 'export const createClient=()=>({channel:()=>({on(){return this},subscribe(){return this},send(){},track(){} }),from:()=>({select(){return this},eq(){return this},upsert:async()=>({}),insert:async()=>({}),then(f){f({data:[]})}}),auth:{getSession:async()=>({data:{}}),onAuthStateChange(){} } });', contentType: 'application/javascript' }));
  await pg.goto('http://localhost:8765/index.html?test=1');
  await pg.waitForFunction(() => window.__map && window.__map.ready, null, { timeout: 180000, polling: 1000 });
  await pg.evaluate(() => { const M = window.__map; M.S.cash = 1e7; try { M.closeCreator(); } catch (e) {} });
  for (const c of CASES) {
    await pg.evaluate(c => { const M = window.__map; const car = M.S.car = M.newCar(c.car); car.fuel = 100; car.color = c.color; car.engK = c.engK; car.cond && (car.cond.engine = 100);
      const k = M.DRAG_PACKS[7]; car.drag = { size: k.size || 's29', pack: k.id, rim: k.rim, front: k.rim, fin: k.fin, bead: true, susp: { shocks: true, bars: true, wbar: !!c.wbar, ext: 0, comp: 0, asT: 2, conv: true, stall: 2, twostep: true, lcr: 3 } };
      car.tune = Object.assign({}, car.tune, { psiR: 14 }); car.tcOff = true; M.foot.on = false; M.gbMode(false); M.startDrive(7056.5, 1300); }, c);
    await pg.waitForTimeout(1500);
    const got = await pg.evaluate(async c => {
      // on the Ironline strip (prepped, straight, no walls): stage with LAUNCH armed and floored, tap it on the green, then
      // step the run by hand at 60 Hz (the headless page only draws a frame every few seconds) to the top of the wheelie
      const M = window.__map, X = window.__strip, T = M.TIRE, L = M.PCAT.LCB, tap = M.PCAT.lcbTap; if (M.foot.on) M.getIn();
      if (L.arm) tap(); X.open({ name: 'Ironline' }, null, 0); const R0 = X.STRIP(); let k = 0, best = 0, prev = 0, slip = 0;
      const fr = () => new Promise(r => requestAnimationFrame(() => r())); for (let i = 0; i < 40 && !(R0.me && R0.me.userData.model); i++) await fr();   // the car model loads into the strip scene
      R0.t = 0;
      tap(); R0.btn = 1;
      while (R0.st === 'stage' && k++ < 600) { X.step(1 / 60); if (T.vd) T.vd.tT = [72, 72, 72, 72]; }
      for (let i = 0; i < 6; i++) X.step(1 / 60); tap();
      k = 0; while (k++ < 600 && R0.st === 'run') { X.step(1 / 60); const wa = T.vd && T.vd.wa || 0; slip = Math.max(slip, T.vd ? T.vd.kap[2] : 0); best = Math.max(best, wa);
        if (best > 0.02 && ((wa < prev && wa > best * 0.97) || wa < best * 0.8)) break; if (c.wbar && best > 0.02 && T.vd.bar > 0) { for (let i = 0; i < 3; i++) X.step(1 / 60); break; } prev = wa; }
      const atShot = { deg: +((T.vd.wa || 0) * 57.3).toFixed(1), mph: +(R0.me ? M.drvS().v * 2.237 : 0).toFixed(0), hp: Math.round(M.carHp(M.S.car)), slip: +slip.toFixed(2), bar: Math.round(T.vd.bar || 0) };
      const me = R0.me, cam = R0.cam, R = M.rnd(), sc = R0.scene, p = new M.ELAB.THREE.Vector3(); sc.updateMatrixWorld(true); me.getWorldPosition(p);
            const shots = {};
      // the strip runs down -z: side from the left, then the front and rear three-quarters
      for (const [nm, ox, oz, oy] of [['side', -7.5, 0, 0.8], ['front', -4.5, -6, 1.2], ['rear', -4, 6.5, 1.4]]) {
        cam.position.set(p.x + ox, p.y + oy, p.z + oz); cam.lookAt(p.x, p.y + 0.6, p.z); cam.updateMatrixWorld(); R.render(sc, cam); shots[nm] = R.domElement.toDataURL('image/png'); }
      R0.st = 'end'; if (L.arm) tap();
      return { deg: +(best * 57.3).toFixed(1), now: atShot, shots };
    }, c);
    for (const [k, v] of Object.entries(got.shots)) fs.writeFileSync(`${OUT}/${c.n}-${k}.png`, Buffer.from(v.split(',')[1], 'base64'));
    console.log(c.n, 'peak wheelie', got.deg, 'shot at', JSON.stringify(got.now));
  }
  console.log('ERR', errs.join('\n').slice(0, 1200) || 'none'); await b.close();
})();
