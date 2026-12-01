// Datalogs: the tuner logs full-throttle street pulls (c.dlog), ECU -> Datalogs chart + tuner notes.
// Serve on :8765, S = folder with npm/node_modules/three. SHOTS=1 OUT=dir for screenshots.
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
  const HELL = 'dodge_charger_srt_hellcat_widebody_2020';
  // a real pull on the physics: launch, full throttle through the gears for ~7 s, then lift
  await ev(() => { const M = window.__map; window.__pull = (c, secs) => { const P = M.carPerf(); M.physReset(); window.__dl.DL.cur = null; const h = 1 / 120; let t = 0;
    for (; t < secs; t += h) { M.physStep({ gas: 1, brake: 0, steer: 0, hb: 0 }, P, h); M.TIRE.thr = 1; }
    for (let k = 0; k < 80; k++) { M.TIRE.thr = 0; M.physStep({ gas: 0, brake: 0, steer: 0, hb: 0 }, P, h); M.TIRE.thr = 0; }
    return c.dlog && c.dlog[0]; }; });
  log(await ev(([SCAT, HELL]) => { const M = window.__map, DL = window.__dl, out = { test: 'logged pulls' };
    const run = (id, eb, tp, secs) => { const c = window.__car(id, eb); c.tparts = tp || []; c.dlog = []; c.wr = null; const L = window.__pull(c, secs || 7);
      if (!L) return 'no log'; const sm = DL.dlSum(L); return `${L.s.length} samples, gears ${sm.gears}, ${sm.mph} mph, peak ${sm.hp} hp ${sm.psi.toFixed(1)} psi, AFR ${sm.afr}, knock ${sm.kn} | ` + DL.dlNotes(L).map(n => n.lv + ':' + n.t).join(' / '); };
    out.scatStock = run(SCAT, {}, ['ecu']);
    out.scatHot = run(SCAT, { ecu: { tm: [6, 6, 6, 6, 6, 6, 6], lam: [0.95, 0.95, 0.95, 0.95, 0.95, 0.95, 0.95], ks: 1 } }, ['ecu']);
    out.hellcat = run(HELL, {}, ['ecu']);
    out.hellPulley = run(HELL, { power: 'pulley', ecu: { tm: [0, 0, 0, 0, 0, 0, 0], lam: [0.86, 0.86, 0.86, 0.86, 0.86, 0.86, 0.86], ks: 1 } }, ['ecu']);
    out.short = (() => { const c = window.__car(SCAT, {}); c.tparts = ['ecu']; c.dlog = []; window.__pull(c, 1.2); return (c.dlog || []).length + ' logs (too short)'; })();
    out.saved = (() => { const c = window.__car(SCAT, {}); c.tparts = ['ecu']; c.dlog = []; window.__pull(c, 6); window.__pull(c, 6); window.__pull(c, 6); window.__pull(c, 6); return c.dlog.length + ' kept, ' + JSON.stringify(c.dlog).length + ' bytes'; })();
    return out; }, [SCAT, HELL]));
  // fix it from the log, pull again, repeat: it should converge on a clean map
  log(await ev(([SCAT, HELL]) => { const M = window.__map, DL = window.__dl, out = { test: 'fix from log, 3 rounds' };
    const go = (id, eb) => { const c = window.__car(id, eb); c.tparts = ['ecu']; c.dlog = []; const r = [];
      for (let k = 0; k < 4; k++) { const L = window.__pull(c, 7), sm = DL.dlSum(L), n = DL.dlNotes(L).filter(x => (x.k === 'kn' || x.k === 'afr')).map(x => x.lv + ':' + x.t.split(':')[0]).join('+') || 'clean';
        r.push(`${M.carHp(c)} hp knock ${sm.kn} AFR ${sm.afr} [${n}]`); if (k < 3) { const F = DL.dlFix(c, L); if (!F) break; } }
      return r.join(' => '); };
    out.scatHot = go(SCAT, { ecu: { tm: [6, 6, 6, 6, 6, 6, 6], lam: [0.95, 0.95, 0.95, 0.95, 0.95, 0.95, 0.95], ks: 1 } });
    out.hellPulley = go(HELL, { power: 'pulley', ecu: { tm: [0, 0, 0, 0, 0, 0, 0], lam: [0.86, 0.86, 0.86, 0.86, 0.86, 0.86, 0.86], ks: 1 } });
    out.scatRich = go(SCAT, { ecu: { tm: [0, 0, 0, 0, 0, 0, 0], lam: [0.74, 0.74, 0.74, 0.74, 0.74, 0.74, 0.74], ks: 1 } });
    return out; }, [SCAT, HELL]));
  // the ECU tab
  log(await ev(([SCAT]) => { const M = window.__map, c = window.__car(SCAT, { ecu: { tm: [6, 6, 6, 6, 6, 6, 6], lam: [0.95, 0.95, 0.95, 0.95, 0.95, 0.95, 0.95], ks: 1 } }); c.tparts = ['ecu']; c.dlog = []; window.__pull(c, 7);
    const F = window.__dl.dlFix(c, c.dlog[0]); window.__pull(c, 7); window.__dl.DLU.cmp = true;
    window.__dl.DLU.ch = 'kn'; M.ELAB.elOpen('ecu'); document.querySelector('#englab [data-tab="log"]').click(); const t = document.querySelector('#dltab');
    return { test: 'ECU Datalogs tab', tab: !!t, canvas: !!document.querySelector('#dlcv'), text: t ? t.innerText.replace(/\s+/g, ' ').slice(0, 500) : '' }; }, [SCAT]));
  if (process.env.SHOTS) { await pg.evaluate(() => document.querySelector('#dltab').scrollIntoView()); await pg.waitForTimeout(400); await pg.screenshot({ path: OUT + '/dl-01-knock.png', timeout: 120000 }); const cmp = await pg.evaluate(() => { const b = document.querySelector('#englab [data-dlcmp]'); return b ? b.parentElement.innerText : 'none'; }); log({ cmp });
    await pg.evaluate(() => document.querySelector('#englab [data-dlch="afr"]').click()); await pg.waitForTimeout(300); await pg.evaluate(() => document.querySelector('#dltab').scrollIntoView()); await pg.screenshot({ path: OUT + '/dl-02-afr.png', timeout: 120000 });
    await pg.evaluate(() => document.querySelector('#englab [data-dlfix]').scrollIntoView({ block: 'center' })); await pg.waitForTimeout(300); await pg.screenshot({ path: OUT + '/dl-03-fix.png', timeout: 120000 }); }
  log({ ERR: errs }); await b.close();
})();
