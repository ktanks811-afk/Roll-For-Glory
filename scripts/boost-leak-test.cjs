// Boost leaks (stage 22): couplers work loose on boost and sometimes blow off; clamps hold better; Health tab smoke test.
// Serve on :8765, S = folder with npm/node_modules/three.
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
  const HELL = 'dodge_charger_srt_hellcat_widebody_2020', TB = { power: 'turbo1', gap: 'g025' };
  log(await ev(([SCAT, HELL, TB]) => { const M = window.__map, L = window.__bl, out = { test: 'what a leak costs' };
    const run = (id, eb) => { const c = window.__car(id, eb), row = []; for (const lk of [0, 0.05, 0.1, 0.2, 0.45]) { L.leakOf(c).lk = lk; L.leakFix; c.blk.lk = lk; const pc = Math.floor(lk * 100); c.eb = Object.assign({}, c.eb); if (pc) c.eb.bl = pc; else delete c.eb.bl; row.push(`${pc}%: ${M.carHp(c)} hp ${M.engOf(c).psi.toFixed(1)} psi`); } return row.join(' | '); };
    out.scatTurbo = run(SCAT, TB); out.hellcat = run(HELL, {}); { const c = window.__car(SCAT, {}); out.scatNA = L.leakKind(c) ? 'has boost?!' : 'NA: no leaks'; }
    return out; }, [SCAT, HELL, TB]));
  log(await ev(([SCAT, TB]) => { const L = window.__bl, out = { test: 'wear: 600 s at full boost (10 sims), per clamp' };
    for (const cl of ['stock', 'tbolt', 'vband']) { let lk = 0, pops = 0; for (let s = 0; s < 10; s++) { const c = window.__car(SCAT, Object.assign({}, TB, { clamps: cl })); c.blk = null; for (let t = 0; t < 600; t += 0.5) L.leakStep(c, 0.5, 12); lk += c.blk.lk; pops += c.blk.pop; }
      out[cl] = `avg leak ${(lk / 10 * 100).toFixed(1)}%, popped in ${pops}/10`; }
    return out; }, [SCAT, TB]));
  log(await ev(([SCAT, TB]) => { const M = window.__map, L = window.__bl; const c = window.__car(SCAT, TB); c.blk = { lk: 0.47, pop: 1 }; c.eb.bl = 47; M.ELAB.elOpen('health');
    const bx = document.querySelector('#englab .blbox'); const t0 = bx ? bx.innerText.replace(/\s+/g, ' ') : 'missing'; const cash = M.S.cash, hp0 = M.carHp(c); const b = bx && bx.querySelector('[data-blfix]'); if (b) b.click();
    return { test: 'Health tab', box: t0, paid: cash - M.S.cash, hp: `${hp0} -> ${M.carHp(c)}`, eb: JSON.stringify(c.eb) }; }, [SCAT, TB]));
  log(await ev(([SCAT, TB]) => { const M = window.__map; const c = window.__car(SCAT, {}); M.ELAB.elOpen('build'); const na = [...document.querySelectorAll('#englab *')].find(x => x.children.length === 0 && x.textContent === 'Charge pipe clamps');
    const c2 = window.__car(SCAT, TB); M.ELAB.elOpen('build'); const t = [...document.querySelectorAll('#englab *')].find(x => x.children.length === 0 && x.textContent === 'Charge pipe clamps');
    return { test: 'Parts row', naShown: !!na, turboRow: t ? t.parentElement.innerText.replace(/\s+/g, ' ').slice(0, 200) : 'missing' }; }, [SCAT, TB]));
  if (process.env.SHOTS) { await pg.evaluate(([SCAT, TB]) => { const M = window.__map; const c = window.__car(SCAT, TB); c.blk = { lk: 0.47, pop: 1 }; c.eb.bl = 47; M.ELAB.elOpen('health'); const el = document.querySelector('#englab'), bx = el.querySelector('.blbox'); el.scrollTop = bx.offsetTop - 150; }, [SCAT, { power: 'turbo1', gap: 'g025' }]); await pg.waitForTimeout(400); await pg.screenshot({ path: OUT + '/bl-01-health.png', timeout: 120000 }); }
  log({ ERR: errs }); await b.close();
})();
