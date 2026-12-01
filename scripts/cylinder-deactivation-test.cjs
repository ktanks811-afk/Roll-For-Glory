// Cylinder deactivation (stage 21): which motors have it, mpg with and without, live cruise, the V4 drone in the sound, Build tab.
// Serve on :8765, S = folder with npm/node_modules/three. SOUND=dir writes mds-cruise.wav/.mp3 (V8, V4 mode, V8).
const { chromium } = require('playwright');
const S = process.env.S, OUT = process.env.OUT || '.';
const SCAT = 'dodge_charger_scat_pack_2015', BOX = 'chevrolet_caprice_classic_box_chevy_1986', Z06 = 'chevrolet_corvette_z06_c7_2019';
const log = o => console.log(JSON.stringify(o));
(async () => {
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: process.env.SHOTS ? 2 : 1 });
  const errs = []; pg.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 600)));
  await pg.route(/cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/(.*)$/, (r, req) => { const p = req.url().split('three@0.128.0/')[1]; r.fulfill({ path: S + '/npm/node_modules/three/' + p, contentType: 'application/javascript' }); });
  await pg.route(/supabase/, r => r.fulfill({ body: 'export const createClient=()=>({channel:()=>({on(){return this},subscribe(){return this},send(){},track(){} }),from:()=>({select(){return this},eq(){return this},single(){return Promise.resolve({})},upsert(){return Promise.resolve({})},insert(){return Promise.resolve({})}}),auth:{getSession:()=>Promise.resolve({data:{}})}})', contentType: 'application/javascript' }));
  await pg.goto('http://localhost:8765/index.html?test=1');
  await pg.waitForFunction(() => window.__map && window.__map.ready, null, { timeout: 180000 });
  const ev = (f, a) => pg.evaluate(f, a);
  await ev(() => { const M = window.__map; M.S.cash = 1e7; M.S.dmgOff = false; try { M.closeCreator(); } catch (e) {} window.__car = (id, eb) => { M.S.cash = 1e7; const c = M.newCar(id); c.fuel = 100; c.eb = Object.assign({}, eb || {}); M.S.car = c; return c; }; });
  const HELL = 'dodge_charger_srt_hellcat_widebody_2020', CAM = 'chevrolet_camaro_ss_2016', G63 = 'mercedes_amg_g63_2019', TAH = 'chevrolet_tahoe_2021', TRK = 'ford_f_150_regular_cab_2021';
  log(await ev((ids) => { const M = window.__map, D = window.__mds, F = window.__fe, out = { test: 'which motors, mpg (city/hwy) on vs tuned out' };
    for (const id of ids) { const c = window.__car(id, {}); const m = D.mdsOf(c); const on = M.ELAB ? null : null; const e1 = D.est(c); c.mdsOff = true; const e0 = D.est(c); c.mdsOff = false;
      out[id.split('_').slice(1, 3).join(' ')] = m ? `${m.name} (${m.k}): ${e1.city}/${e1.hwy} on, ${e0.city}/${e0.hwy} off` : `none: ${e1.city}/${e1.hwy}`; }
    return out; }, [SCAT, HELL, CAM, Z06, G63, TAH, TRK]));
  log(await ev(([SCAT]) => { const M = window.__map, CL = window.__cl, F = window.__fe, D = window.__mds, out = { test: 'live 60 mph cruise, 90 s' };
    const run = off => { const c = window.__car(SCAT, {}); c.mdsOff = off; c.fuel = 1; c.wr = { pist: 100, valv: 100, gask: 100, brg: 100, fi: 100, clutch: 100 }; const E = M.ENGT, P = M.carPerf(); M.physReset(); F.FE.id = null; D.MDS.sec = 0; D.MDS.n = 0; D.MDS.on = 0;
      const h = 1 / 60; let gasT = 0; for (let t = 0; t < 90; t += h) { const v = M.drvS() ? M.drvS().v : 0; const gas = t > 60 && t < 62 ? 1 : Math.max(0, Math.min(1, v < 26.8 ? (26.8 - v) * 0.4 + 0.12 : 0.1)); const I = { gas, brake: 0, steer: 0, hb: 0 }; E.id = c.id; E.T = 90; CL.step(h, c); M.physStep(I, P, h); }
      return `${F.FE.mi.toFixed(2)} mi, ${(F.FE.mi / Math.max(1e-6, F.FE.gal)).toFixed(1)} mpg, V4 mode ${D.MDS.sec.toFixed(0)} s, woke up ${D.MDS.n}x`; };
    out.on = run(false); out.tunedOut = run(true); return out; }, [SCAT]));
  const snd = await ev(([SCAT]) => { const M = window.__map, X = window.__ea, K = window.__kn, D = window.__mds, MW = X.MWGenFactory(); const c = window.__car(SCAT, {}); const cfg = X.eaCfgOf(c), g = new MW(44100); g.config(cfg.gen); g.mode = 'run';
    const St = { hot: 0, dfcoT: 0, lastThr: 0, spool: 0, vk: null }, rpm = 1800, L = new Float32Array(735), all = [], segs = [[0, 5], [1, 6], [0, 4]], E = {};
    let first = true; for (const [on, secs] of segs) { D.MDS.force = on; let lo = 0, hi = 0, n = 0;
      for (let i = 0; i < secs * 60; i++) { const P = K.ea(1 / 60, cfg, { rpm, thr: 0.14, psi: 0, boost: 1 }, St); g.set(P.p); if (first) { g.ws = g.w = rpm * Math.PI / 30; first = false; } g.process(L, L.slice(), L.slice(), 735);
        // energy at half the V8 firing rate (60 Hz: what a V4 fires at) and at the V8 firing rate (120 Hz)
        for (let k = 0; k < 735; k += 1) { const t = (all.length + k) / 44100; lo += L[k] * Math.sin(2 * Math.PI * 60 * t); hi += L[k] * Math.sin(2 * Math.PI * 120 * t); } n++;
        for (let k = 0; k < 735; k++) all.push(L[k]); }
      E[(on ? 'V4' : 'V8') + '_' + Object.keys(E).length] = `60Hz ${Math.abs(lo / n).toFixed(1)} vs 120Hz ${Math.abs(hi / n).toFixed(1)}`; }
    D.MDS.force = 0; let pk = 0; for (const x of all) pk = Math.max(pk, Math.abs(x)); return { E, pcm: all.map(x => Math.round(x / Math.max(1e-6, pk) * 0.9 * 32767)) }; }, [SCAT]);
  log({ test: 'sound at 1,800 rpm cruise (Scat Pack)', E: snd.E });
  if (process.env.SOUND) { const fs = require('fs'), { execFileSync } = require('child_process'), n = snd.pcm.length, buf = Buffer.alloc(44 + n * 2);
    buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(44100, 24); buf.writeUInt32LE(88200, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
    for (let i = 0; i < n; i++) buf.writeInt16LE(snd.pcm[i], 44 + i * 2); const f = process.env.SOUND + '/mds-cruise'; fs.writeFileSync(f + '.wav', buf); try { execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', f + '.wav', '-b:a', '160k', f + '.mp3']); fs.unlinkSync(f + '.wav'); } catch (e) { } }
  log(await ev(([SCAT]) => { const M = window.__map; const c = window.__car(SCAT, {}); M.ELAB.elOpen('build'); const bx = document.querySelector('#englab .mdsbox'); const t0 = bx ? bx.innerText.replace(/\s+/g, ' ') : 'missing';
    const cash = M.S.cash; const b = bx && bx.querySelector('[data-mdsdo]'); if (b) b.click(); const b2 = document.querySelector('#englab .mdsbox'); const t1 = b2 ? b2.innerText.replace(/\s+/g, ' ') : 'missing'; const paid = cash - M.S.cash, off = c.mdsOff;
    const b3 = b2 && b2.querySelector('[data-mdsdo]'); if (b3) b3.click(); return { test: 'Build tab', on: t0, paid, off, tunedOut: t1, backOn: !c.mdsOff }; }, [SCAT]));
  if (process.env.SHOTS) { await pg.evaluate(() => { const el = document.querySelector('#englab'), bx = el.querySelector('.mdsbox'); el.scrollTop = bx.offsetTop - 150; }); await pg.waitForTimeout(400); await pg.screenshot({ path: OUT + '/mds-01-build.png', timeout: 120000 }); }
  log({ ERR: errs }); await b.close();
})();
