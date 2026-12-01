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
  log(await ev(([SCAT]) => { const M = window.__map, V = window.__sv, out = { test: 'wear over miles' };
    const run = (eb, miles) => { const c = window.__car(SCAT, eb); c.odo = 10000; c.svc = null; const hp0 = M.carHp(c), rate = V.svRate(c); const row = [`fresh ${hp0} hp`];
      for (const m of miles) { c.odo += m; V.svStep(c, m); const R = M.engOf(c); row.push(`+${m} mi: ${M.carHp(c)} hp, gap +${Math.floor(c.svc.pg)}${R.sg && R.sg.n1 ? ' BLOWOUT ' + R.sg.n1 : ''}`); }
      V.svFresh(c, 'all'); row.push(`tune-up: ${M.carHp(c)} hp`); return `rate ${rate.toFixed(2)}/100mi | ` + row.join(' | '); };
    out.na = run({}, [500, 1000]); out.turbo = run({ power: 'turbo1', gap: 'g025' }, [300, 300, 300]); out.turboIridium = run({ power: 'turbo1', gap: 'g025', plugs: 'cold' }, [300, 300, 300]);
    return out; }, [SCAT]));
  log(await ev(([SCAT]) => { const M = window.__map, V = window.__sv; const c = window.__car(SCAT, { power: 'turbo1', gap: 'g025' }); c.odo = 10000; c.svc = null; V.svOf(c); c.odo += 700; V.svStep(c, 700); M.ELAB.elOpen('health');
    const bx = document.querySelector('#englab .svbox'); const t0 = bx ? bx.innerText.replace(/\s+/g, ' ') : 'missing'; const cash = M.S.cash, hp0 = M.carHp(c);
    const b = bx && bx.querySelector('[data-svdo="all"]'); if (b) b.click();
    return { test: 'Health tab', box: t0, paid: cash - M.S.cash, hp: `${hp0} -> ${M.carHp(c)}`, eb: JSON.stringify(c.eb) }; }, [SCAT]));
  if (process.env.SHOTS) { await pg.evaluate(() => { const M = window.__map, V = window.__sv, c = M.S.car; c.odo += 700; V.svStep(c, 700); M.ELAB.elGo('health'); const el = document.querySelector('#englab'), bx = el.querySelector('.svbox'); el.scrollTop = bx.offsetTop - 150; }); await pg.waitForTimeout(400); await pg.screenshot({ path: OUT + '/sv-01-health.png', timeout: 120000 }); }
  log({ ERR: errs }); await b.close();
})();
