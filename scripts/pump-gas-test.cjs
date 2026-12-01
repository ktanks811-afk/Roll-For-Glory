// Pump gas grades: 87/91/93/100 on the engine model, octane booster, gas station grade picker, Build tab fuel row.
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
  const HELL = 'dodge_charger_srt_hellcat_widebody_2020', CIV = 'honda_civic_si_2019';
  log(await ev(([SCAT, HELL]) => { const M = window.__map, PGX = window.__pg, out = { test: 'grades on the engine model' };
    const run = (id, eb, tune) => { const c = window.__car(id, eb); c.tune = Object.assign({}, c.tune || {}, tune || {}); const N = PGX.pgNeed(c); return N ? `wants ${N.g}: ` + PGX.PG.map(g => g + ' ' + N.hp[g]).join(', ') : 'n/a'; };
    out.scat = run(SCAT, {}); out.hellcat = run(HELL, {}); out.hellPulley = run(HELL, { power: 'pulley' });
    const c = window.__car(SCAT, {}); c.tune = { fuel: '87' }; const a = M.carHp(c); c.obst = 1; M.VEH_CACHE ? M.VEH_CACHE.clear() : 0; const b2 = M.carHp(c); c.tune = { fuel: '93' }; c.obst = 0; const d = M.carHp(c);
    out.scatLive = `87: ${a} hp, 87 + booster: ${b2} hp, 93: ${d} hp`;
    return out; }, [SCAT, HELL]));
  log(await ev(([SCAT]) => { const M = window.__map, out = { test: 'gas station' }; const c = window.__car(SCAT, {}); c.fuel = 0.2; c.tune = { fuel: '93' }; const m = M.MENUS.fuel({ name: 'QT' });
    out.rows = m.rows.map(r => r.t + ' | ' + r.s + ' | ' + r.btn); const cash = M.S.cash; m.rows[0].act(); out.after = `fuel ${c.fuel} tank ${c.tune.fuel} paid ${Math.round(cash - M.S.cash)}`;
    c.fuel = 0.8; M.MENUS.fuel({ name: 'QT' }).rows[3].act(); out.topOff = `tank ${c.tune.fuel} (topped off with 100, still mostly 87)`; return out; }, [SCAT]));
  log(await ev(([SCAT]) => { const M = window.__map; const c = window.__car(SCAT, {}); c.tune = { fuel: '87' }; M.ELAB.elOpen('build'); const b = [...document.querySelectorAll('#englab [data-fuel]')].map(x => x.textContent + (x.classList.contains('on') ? '*' : '') + (x.disabled ? '(x)' : '')); const n = document.querySelector('#englab [data-fuel]').parentElement.innerText.replace(/\s+/g, ' ');
    return { test: 'Build tab', buttons: b.join(' '), row: n.slice(0, 300) }; }, [SCAT]));
  if (process.env.SHOTS) { await pg.evaluate(() => document.querySelector('#englab [data-fuel]').scrollIntoView({ block: 'center' })); await pg.waitForTimeout(300); await pg.screenshot({ path: OUT + '/pg-01-build.png', timeout: 120000 }); }
  log({ ERR: errs }); await b.close();
})();
