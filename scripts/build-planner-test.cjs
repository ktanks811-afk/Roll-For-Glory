// Build planner: goal hp + budget -> cheapest parts by hp per dollar, bulletproof fixes, loads into the draft.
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
  log(await ev(([SCAT, HELL]) => { const M = window.__map, PLX = window.__pl, out = { test: 'planner' };
    const run = (id, t, bud, safe) => { const c = window.__car(id, {}); const r = PLX.plRun(c, t, bud, safe);
      return `${r.from} -> ${r.hp} hp (${r.hit ? 'hit' : 'short'}) ${'$'}${r.spent} worst ${r.w.toFixed(2)} in ${PLX.PL.ms} ms: ` + r.steps.map(s => s.cat + ':' + s.id + '+' + s.g + (s.fx.length ? '[' + s.fx.map(f => f.join(':')).join(',') + ']' : '')).join(' '); };
    out.scat550 = run(SCAT, 550, 15000, true);
    out.scat700safe = run(SCAT, 700, 40000, true);
    out.scat700unsafe = run(SCAT, 700, 40000, false);
    out.hell900 = run(HELL, 900, 40000, true);
    out.tight = run(SCAT, 700, 2000, true);
    return out; }, [SCAT, HELL]));
  log(await ev(([SCAT]) => { const M = window.__map, c = window.__car(SCAT, {}); M.ELAB.elOpen('build'); const PLX = window.__pl; PLX.PL.t = 600; PLX.PL.bud = 25000; PLX.PL.res = Object.assign(PLX.plRun(c, 600, 25000, true), { car: c }); M.labRender ? M.labRender() : M.ELAB.elGo('build');
    const bx = document.querySelector('#englab .plbox'); const ld = bx && bx.querySelector('[data-plload]'); if (ld) ld.click(); const d = M.LAB.draft;
    return { test: 'Build tab', box: !!bx, text: bx ? bx.innerText.replace(/\s+/g, ' ').slice(0, 400) : '', draftKeys: Object.keys(d).filter(k => d[k] && d[k] !== 'stock').join(',') }; }, [SCAT]));
  if (process.env.SHOTS) { await pg.evaluate(() => document.querySelector('#englab .plbox').scrollIntoView()); await pg.waitForTimeout(400); await pg.screenshot({ path: OUT + '/pl-01-plan.png', timeout: 120000 }); }
  log({ ERR: errs }); await b.close();
})();
