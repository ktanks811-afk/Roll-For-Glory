// Oiling: oil grades and pans as parts (friction in the engine model, protection in the wear model) + oil starvation
// in long hard corners / stops with a wet sump. Serve on :8765, S = folder with npm/node_modules/three.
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
  log(await ev(() => { const M = window.__map, DB = M.ELAB.ENG_DB, SB = M.PCAT.ENG_STOCK_BUILD; let n = 0, bad = [], low = 9, lowId = '';
    for (const id in DB) { const D = DB[id]; if (D.diesel) continue; const R = M.engModel(D, SB, '93'); n++; if (R.sg && R.sg.n1) bad.push(id); if (R.sg && R.sg.m < low) { low = R.sg.m; lowId = id; } }
    return { test: 'factory motors', engines: n, misfire: bad.length, tightest: lowId + ' ' + low.toFixed(3) }; }));
  log(await ev(([SCAT, HELL, Z06]) => { const M = window.__map, out = { test: 'builds' };
    const run = (id, eb) => { const c = window.__car(id, eb); const R = M.engOf(c), G = R.sg; return `${M.carHp(c)} hp, reserve ${((G.m - 1) * 100).toFixed(0)}%${G.n1 ? ', misfire from ' + G.n1 + ' (-' + Math.round(G.lost) + ')' : ''}`; };
    out.hellStock = run(HELL, {}); out.hellPulley = run(HELL, { power: 'pulley' }); out.hellPulleyGap25 = run(HELL, { power: 'pulley', gap: 'g025' }); out.hellPulleyCoils = run(HELL, { power: 'pulley', ign: 'coils' });
    out.scatTurbo = run(SCAT, { power: 'turbo1' }); out.scatTurboGap = run(SCAT, { power: 'turbo1', gap: 'g025' }); out.scatTurboRace = run(SCAT, { power: 'turbo1', gap: 'g028', ign: 'race' });
    out.scatNA = run(SCAT, {}); out.scatNAgap22 = run(SCAT, { gap: 'g022' }); out.z06Stock = run(Z06, {}); out.z06Pulley = run(Z06, { power: 'pulley' });
    return out; }, [SCAT, HELL, Z06]));
  log(await ev(([SCAT]) => { const M = window.__map, c = window.__car(SCAT, { power: 'turbo1' }), R = M.engOf(c), DLX = window.__dl;
    const s = []; for (let i = 0; i < 60; i++) { const r = 2500 + i * 70; const row = new Array(DLX.DL_CH.length + 1).fill(0); row[0] = r; row[1] = 30 + i; row[2] = 2; row[3] = 100; row[5] = 11.8; row[8] = 90; row[9] = 100; s.push(row); }
    const notes = window.__sg.dlNotes({ s, boost: 1, turbo: 0, nP: R.nP, red: R.red }); const P = window.__pl.plRun(c, 650, 20000, false);
    return { test: 'datalog + planner', notes: notes.map(n => n.k + ': ' + n.t).join(' | '), plan: `${P.from} -> ${P.hp}: ` + P.steps.map(x => x.cat + ':' + x.id + '+' + x.g).join(' ') }; }, [SCAT]));
  log(await ev(([SCAT]) => { const M = window.__map; const c = window.__car(SCAT, { power: 'turbo1' }); M.ELAB.elOpen('build'); const bx = document.querySelector('#englab .sgbox'); const t0 = bx ? bx.innerText.replace(/\s+/g, ' ').slice(0, 260) : '';
    const g = bx && bx.querySelector('[data-sggap="g028"]'); if (g) g.click(); const bx2 = document.querySelector('#englab .sgbox');
    return { test: 'Build tab', before: t0, draftGap: M.ELAB.LAB.draft.gap, after: bx2 ? bx2.querySelector('.dmt').innerText.replace(/\s+/g, ' ') : '' }; }, [SCAT]));
  log(await ev(([SCAT]) => { const M = window.__map, X = window.__ea, MW = X.MWGenFactory(), out = { test: 'sound: misfires drop cylinders' };
    for (const gap of ['stock', 'g028']) { const c = M.newCar(SCAT); c.eb = { power: 'turbo1', gap }; const cfg = X.eaCfgOf(c), g = new MW(44100); g.config(cfg.gen); g.mode = 'run'; const St = { hot: 0, dfcoT: 0, lastThr: 0, spool: 0, vk: null };
      const L = new Float32Array(735); let dead = 0, tot = 0, mis = 0;
      for (let i = 0; i < 120; i++) { const P = window.__sg.ea(1 / 60, cfg, { rpm: 5800, thr: 1, psi: 13, boost: 1 }, St); mis = P.p.mis; g.set(P.p); if (!i) g.ws = g.w = 5800 * Math.PI / 30; g.process(L, L.slice(), L.slice(), 735); for (const b of g.burn) { tot++; if (b === 0) dead++; } }
      out[gap] = `mis ${mis.toFixed(2)}, dead burns ${dead}/${tot}`; }
    return out; }, [SCAT]));
  if (process.env.SHOTS) { await pg.evaluate(() => { const M = window.__map; M.ELAB.LAB.draft.gap = 'stock'; M.ELAB.elGo('build'); const el = document.querySelector('#englab'), bx = el.querySelector('.sgbox'); el.scrollTop = bx.offsetTop - 150; }); await pg.waitForTimeout(400); await pg.screenshot({ path: OUT + '/sg-01-blowout.png', timeout: 120000 }); }
  log({ ERR: errs }); await b.close();
})();
