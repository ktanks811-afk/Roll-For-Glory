// Direct-injection fuel upgrades: high-pressure pump, DI injectors, port injection kits (and port injectors / lift pumps
// fitting once a kit is on). Serve the repo on :8765, S = folder with npm/node_modules/three. Prints JSON lines.
const { chromium } = require('playwright');
const S = process.env.S, OUT = process.env.OUT || '.';
const STING = 'kia_stinger_gt2_2022', Z06 = 'chevrolet_corvette_z06_c7_2019', MUS = 'ford_mustang_gt_2019', SCAT = 'dodge_charger_scat_pack_2015', M5 = 'bmw_m5_g90_2025';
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
  await ev(() => { const M = window.__map; M.S.cash = 1e7; try { M.closeCreator(); } catch (e) {} window.__car = (id, eb, fuel) => { M.S.cash = 1e7; const c = M.newCar(id); c.fuel = 100; c.eb = Object.assign({}, eb || {}); if (fuel) { c.tparts = (c.tparts || []).concat(fuel); c.tune = Object.assign({}, c.tune || {}, { fuel }); } M.S.car = c; return c; }; });
  log(await ev(ids => { const M = window.__map, out = { test: 'factory unchanged' }; for (const id of ids) out[id.slice(0, 22)] = M.carHp(window.__car(id)) + ' hp'; return out; }, [STING, Z06, MUS, SCAT, M5]));
  log(await ev(([STING, Z06, MUS, SCAT]) => { const M = window.__map, out = { test: 'DI fuel' };
    const R = (id, eb, fuel) => { const c = window.__car(id, eb, fuel), r = M.engOf(c); return `${Math.round(r.hp)} hp, fuel good to ${Math.round(r.fuelHp)}${r.warn.some(w => /Fuel system/.test(w)) ? ' (fuel-limited)' : ''}`; };
    const big = { fi: { target: 26, bc: true } };
    out['stinger stock'] = R(STING, {}); out['stinger 26 psi'] = R(STING, big); out['+ hpfp s1'] = R(STING, Object.assign({ hpfp: 's1' }, big)); out['+ hpfp s1 + inj'] = R(STING, Object.assign({ hpfp: 's1', dinj: 'up' }, big));
    out['26 psi E85'] = R(STING, big, 'e85'); out['26 psi E85 + port kit'] = R(STING, Object.assign({ pinj: 'kit', hpfp: 's2', dinj: 'race' }, big), 'e85');
    const f = (id, eb, k, v) => M.PCAT.engFits ? '' : ''; const D = M.engDefOf(window.__car(STING)), D2 = M.engDefOf(window.__car(SCAT)), D3 = M.engDefOf(window.__car(MUS));
    out.fits = ['inj', 'pump', 'pinj', 'hpfp'].map(k => k + ': ' + (window.__bp.fits(D, {}, k, k === 'inj' ? 'i80' : k === 'pump' ? 'p450' : k === 'pinj' ? 'kit' : 's1') || 'ok')).join(' | ') + ' || with kit inj: ' + (window.__bp.fits(D, { pinj: 'kit' }, 'inj', 'i80') || 'ok');
    out.fitsPort = 'scat hpfp: ' + (window.__bp.fits(D2, {}, 'hpfp', 's1') || 'ok') + ' | coyote pinj: ' + (window.__bp.fits(D3, {}, 'pinj', 'kit') || 'ok') + ' | coyote hpfp: ' + (window.__bp.fits(D3, {}, 'hpfp', 's1') || 'ok');
    out.catalog = ['hpfp', 'dinj', 'pinj'].map(k => k + ' ' + M.PCAT.PC.filter(x => x.cat === k).length).join(', ');
    return out; }, [STING, Z06, MUS, SCAT]));
  if (process.env.SHOTS) { await ev(STING => { const M = window.__map; window.__car(STING, { fi: { target: 26, bc: true } }, 'e85'); M.ELAB.elOpen('build'); const el = document.getElementById('englab'); el.querySelector('[data-cat="hpfp"][data-id="s2"]').click(); el.querySelector('[data-cat="dinj"][data-id="race"]').click(); el.querySelector('[data-cat="pinj"][data-id="kit"]').click(); const h = [...el.querySelectorAll('h4.elg')].find(x => /Fuel/.test(x.textContent)); el.scrollTop = h.offsetTop - 150; }, STING); await pg.waitForTimeout(400); await pg.screenshot({ path: `${OUT}/di-01-build-fuel.png`, timeout: 120000 });
    await ev(() => { const el = document.getElementById('englab'); el.scrollTop = el.querySelector('#labdyno').offsetTop - 200; }); await pg.waitForTimeout(300); await pg.screenshot({ path: `${OUT}/di-02-dyno.png`, timeout: 120000 }); }
  log({ ERR: errs }); await b.close();
})();
