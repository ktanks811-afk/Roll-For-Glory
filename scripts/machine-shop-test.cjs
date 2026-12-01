// Machine shop tests (Engine Lab "Machine shop" tab): overbore, stroker cranks, decking, head milling, finish work,
// the real compression / quench / rod ratio math, block limits, pricing, teardown wear reset, factory cars unchanged.
// Serve the repo on http://localhost:8765 and set S to a folder that holds npm/node_modules/three (three@0.128.0).
// SHOTS=1 OUT=dir saves phone-size screenshots. Prints one JSON line per check; ERR lists page errors.
const { chromium } = require('playwright');
const S = process.env.S, OUT = process.env.OUT || '.';
const SCAT = 'dodge_charger_scat_pack_2015', HELL = 'dodge_charger_srt_hellcat_widebody_2020', MUS = 'ford_mustang_gt_2019', BOX = 'chevrolet_caprice_classic_box_chevy_1986';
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
  await ev(() => { const M = window.__map; M.S.cash = 1e7; try { M.closeCreator(); } catch (e) {} window.__car = (id, eb) => { M.S.cash = 1e7; const c = M.newCar(id); c.fuel = 100; c.eb = Object.assign({}, eb || {}); M.S.car = c; return c; }; });

  // 1. factory cars and an old stroker install (no machine work) make what they did before
  log(await ev(([a, b2, c3]) => { const M = window.__map, out = { test: 'unchanged without machine work' }; for (const id of [a, b2, c3]) out[id.slice(0, 24)] = M.carHp(window.__car(id)) + ' hp';
    out['scat old stroker'] = M.carHp(window.__car(a, { crank: 'stroker', pistons: 'forged0' })) + ' hp'; return out; }, [SCAT, HELL, MUS]));

  // 2. the math on a 392: overbore, stroker, deck, mill
  log(await ev(SCAT => { const M = window.__map, X = window.__mx, out = { test: '392 machine math' };
    const R = eb => { const c = window.__car(SCAT, eb), r = M.engOf(c), s = X.mxSpec(r); return `${s.disp.toFixed(2)} L ${Math.round(s.ci)} ci, ${s.cr.toFixed(2)}:1, q ${s.q.toFixed(3)}, rr ${s.rr.toFixed(2)}, ${s.ps.toFixed(1)} m/s, ${Math.round(r.hp)} hp ${Math.round(r.tq / 1.3558)} lb-ft red ${r.red}${r.warn.length ? ' ⚠' + r.warn.length : ''}`; };
    out.stock = R({}); out['+.030'] = R({ mx: { ob: 0.03 } }); out['+.060'] = R({ mx: { ob: 0.06 } });
    out['stroker .25 (old part)'] = R({ crank: 'stroker', pistons: 'forged0' }); out['stroker .25 (machine)'] = R({ crank: 'stroker', pistons: 'forged0', mx: { st: 0.25 } });
    out['426: +.030 x .375'] = R({ crank: 'stroker', pistons: 'forged0', mx: { ob: 0.03, st: 0.375 } }); out['.5 stroke'] = R({ crank: 'stroker', pistons: 'forged0', mx: { st: 0.5 } });
    out['deck .010'] = R({ mx: { dk: 0.01 } }); out['mill .030'] = R({ mx: { hm: 0.03 } }); out['deck .020 + mill .030'] = R({ mx: { dk: 0.02, hm: 0.03 } });
    out['finish (bal, hone, line, pm)'] = R({ mx: { f: { bal: 1, hone: 1, line: 1, pm: 1 } } });
    out['st without a stroker crank (ignored)'] = R({ mx: { st: 0.375 } });
    return out; }, SCAT));

  // 2b. head work on a 392: porting, valve job, oversize valves (and on CNC heads a hand port finds less)
  log(await ev(SCAT => { const M = window.__map, X = window.__mx, out = { test: '392 head work' };
    const R = eb => { const c = window.__car(SCAT, eb), r = M.engOf(c); return `${Math.round(r.hp)} hp ${Math.round(r.tq / 1.3558)} lb-ft @ ${r.nT}, ${Math.round(X.mxCfm(r, 0.6))} cfm @ .600`; };
    out.stock = R({}); out.bowl = R({ mx: { pt: 'bowl' } }); out.full = R({ mx: { pt: 'full' } }); out['5-angle'] = R({ mx: { vj: 'a5' } }); out['+.060 valves'] = R({ mx: { vs: 0.06 } });
    out['all + s2 cam + cnc'] = R({ heads: 'cnc', cam: 's2', mx: { pt: 'full', vj: 'a5', vs: 0.06 } }); out['cnc + s2 only'] = R({ heads: 'cnc', cam: 's2' });
    return out; }, SCAT));

  // 2c. degree the cam on a 392 (no phasers) and a rotary's ports / apex seals (13B-REW swapped into a box Chevy)
  log(await ev(([SCAT, BOX]) => { const M = window.__map, out = { test: 'cam degree + rotary' };
    const R = (id, eb, x) => { const c = window.__car(id, eb); if (x) c.engX = x; const r = M.engOf(c); return `${Math.round(r.hp)} hp ${Math.round(r.tq / 1.3558)} lb-ft @ ${r.nT}, peak @ ${r.nP}, idle ${r.idle} vac ${r.vac.toFixed(1)} red ${r.red}`; };
    out['392 straight'] = R(SCAT, {}); out['392 +4 adv'] = R(SCAT, { mx: { cd: 4 } }); out['392 -4 ret'] = R(SCAT, { mx: { cd: -4 } });
    for (const [k, mx] of [['13B stock', null], ['street', { rp: 'street' }], ['bridge', { rp: 'bridge' }], ['pp', { rp: 'pp' }], ['bridge + iannetti + bal', { rp: 'bridge', ap: 'ian', f: { bal: 1 } }]]) out[k] = R(BOX, mx ? { mx } : {}, '13brew');
    const c = window.__car(BOX, { mx: { ap: 'ian' } }); c.engX = '13brew'; const c0 = window.__car(BOX); c0.engX = '13brew';
    out.apex = window.__bp.bpCalc(c0, M.engOf(c0)).s.sPist.toFixed(2) + ' -> ' + window.__bp.bpCalc(c, M.engOf(c)).s.sPist.toFixed(2);
    M.S.car = c; M.ELAB.elOpen('mach'); const el = document.getElementById('englab'); el.querySelector('[data-mx="rp"][data-v="bridge"]').click(); out.rotaryTab = (el.querySelector('.eldraft') || {}).textContent + ' | ' + [...el.querySelectorAll('[data-mx="rp"]')].map(x => x.textContent).join(', ');
    return out; }, [SCAT, BOX]));

  // 3. block limits: aluminum Coyote vs iron 392, sleeves
  log(await ev(([MUS, SCAT]) => { const M = window.__map, X = window.__mx, out = { test: 'block limits' };
    const D1 = M.engDefOf(window.__car(MUS)), D2 = M.engDefOf(window.__car(SCAT));
    out.coyote = X.mxMaxOb(D1, {}) + ' iron ' + X.mxIron(D1); out['coyote sleeved'] = X.mxMaxOb(D1, { block: 'sleeve' }); out.hemi392 = X.mxMaxOb(D2, {}) + ' iron ' + X.mxIron(D2);
    const c0 = window.__car(MUS), bp0 = window.__bp.bpCalc(c0, M.engOf(c0)).s, c = window.__car(MUS, { mx: { ob: 0.06 } }), bp = window.__bp.bpCalc(c, M.engOf(c)).s;
    out['coyote +.060 unsleeved walls'] = `sPist ${bp0.sPist.toFixed(2)} -> ${bp.sPist.toFixed(2)}, sGask ${bp0.sGask.toFixed(2)} -> ${bp.sGask.toFixed(2)}`; return out; }, [MUS, SCAT]));

  // 4. the tab: open it, the buttons, the draft, pricing, install pays and tears down
  log(await ev(SCAT => { const M = window.__map, E = M.ELAB, X = window.__mx, c = window.__car(SCAT), out = { test: 'machine shop tab' };
    c.wr = { pist: 40, valv: 55, gask: 60, brg: 35, fi: 100, clutch: 100 };
    E.elOpen('build'); const el = document.getElementById('englab'); E.elGo('mach');
    out.title = (el.querySelector('.elhd h2') || {}).textContent; out.tabs = [...el.querySelectorAll('[data-elt]')].map(x => x.textContent).join(',');
    out.bore = [...el.querySelectorAll('[data-mx="ob"]')].map(x => x.textContent + (x.disabled ? '(off)' : '')).join(' | ');
    out.stroke = [...el.querySelectorAll('[data-mx="st"]')].map(x => x.textContent + (x.disabled ? '(off)' : '')).join(' | ');
    el.querySelector('[data-mx="ob"][data-v="0.03"]').click(); el.querySelector('[data-mxpist]').click(); el.querySelector('[data-mx="st"][data-v="0.375"]').click();
    el.querySelector('[data-mx="dk"][data-v="0.01"]').click(); el.querySelector('[data-mxf="bal"]').click(); el.querySelector('[data-mxf="hone"]').click();
    out.draft = (el.querySelector('.eldraft') || {}).textContent; out.warn = [...el.querySelectorAll('.warn')].map(x => x.textContent.slice(0, 70));
    out.spec = [...el.querySelectorAll('.g .s')].slice(0, 10).map(x => x.textContent).join(' / ');
    const cash = M.S.cash, hp0 = M.carHp(c); el.querySelector('[data-elinst]').click();
    out.install = `paid ${cash - M.S.cash}, ${hp0} -> ${M.carHp(c)} hp, eb ${JSON.stringify({ mx: c.eb.mx, crank: c.eb.crank, pistons: c.eb.pistons })}, wear ${JSON.stringify(c.wr)}, draft left ${E.elDraft(c).n}`;
    E.elGo('build'); out.buildTab = [...el.querySelectorAll('.g .s')].slice(0, 4).map(x => x.textContent).join(' / ');
    return out; }, SCAT));

  // 5. hellcat + stroker: torque against the bottom end, drag test
  log(await ev(HELL => { const M = window.__map, c = window.__car(HELL), out = { test: 'hellcat stroker' }; const t0 = M.tuneRun(c, c.tune || {});
    c.eb = { crank: 'stroker', pistons: 'forged0', mx: { ob: 0.03, st: 0.375, f: { bal: 1 } } }; M.VEH_CACHE && M.VEH_CACHE.clear && M.VEH_CACHE.clear(); const t1 = M.tuneRun(c, c.tune || {}); out.psi = M.engOf(c).psi.toFixed(1) + ' psi (stock ' + M.engOf(window.__car(HELL)).psi.toFixed(1) + ')';
    const B = window.__bp.bpCalc(c, M.engOf(c)); out.run = `${t0.hp} hp ${t0.et && t0.et.toFixed(2)} s -> ${t1.hp} hp ${t1.et && t1.et.toFixed(2)} s @ ${Math.round(t1.trap)}`; out.bp = B.label + ' ' + B.score + ' weak ' + (B.weak ? B.weak.name : '-');
    return out; }, HELL));

  if (process.env.SHOTS) {
    await ev(SCAT => { const M = window.__map, c = window.__car(SCAT); M.ELAB.elOpen('mach'); }, SCAT); await pg.waitForTimeout(400); await pg.screenshot({ path: `${OUT}/mach-01-stock.png`, timeout: 120000 });
    await ev(() => { const el = document.getElementById('englab'); el.querySelector('[data-mx="ob"][data-v="0.03"]').click(); el.querySelector('[data-mxpist]').click(); el.querySelector('[data-mx="st"][data-v="0.375"]').click(); el.querySelector('[data-mx="dk"][data-v="0.01"]').click(); el.querySelector('[data-mx="hm"][data-v="0.02"]').click(); el.querySelector('[data-mxf="bal"]').click(); el.scrollTop = 0; });
    await pg.waitForTimeout(300); await pg.screenshot({ path: `${OUT}/mach-02-426-draft.png`, timeout: 120000 });
    await ev(() => { const el = document.getElementById('englab'); el.scrollTop = el.querySelector('#labdyno').offsetTop - 60; }); await pg.waitForTimeout(200); await pg.screenshot({ path: `${OUT}/mach-03-dyno.png`, timeout: 120000 });
    await ev(() => { const el = document.getElementById('englab'); el.scrollTop = [...el.querySelectorAll('.cat')][0].offsetTop - 60; }); await pg.waitForTimeout(200); await pg.screenshot({ path: `${OUT}/mach-04-bore-stroke.png`, timeout: 120000 });
    await ev(() => { const el = document.getElementById('englab'); el.scrollTop = [...el.querySelectorAll('.cat')][2].offsetTop - 60; }); await pg.waitForTimeout(200); await pg.screenshot({ path: `${OUT}/mach-05-deck-finish.png`, timeout: 120000 });
    await ev(() => { const el = document.getElementById('englab'); el.scrollTop = el.querySelector('.bpbox').offsetTop - 60; }); await pg.waitForTimeout(200); await pg.screenshot({ path: `${OUT}/mach-06-strength.png`, timeout: 120000 });
    await ev(() => { const el = document.getElementById('englab'); el.querySelector('[data-mx="pt"][data-v="full"]').click(); el.querySelector('[data-mx="vj"][data-v="a5"]').click(); el.querySelector('[data-mx="vs"][data-v="0.06"]').click(); el.scrollTop = el.querySelector('#mxflow').offsetTop - 160; }); await pg.waitForTimeout(300); await pg.screenshot({ path: `${OUT}/mach-08-flow-bench.png`, timeout: 120000 });
    await ev(() => { const el = document.getElementById('englab'); el.scrollTop = el.querySelector('#mxflow').offsetTop + 120; }); await pg.waitForTimeout(200); await pg.screenshot({ path: `${OUT}/mach-09-head-work.png`, timeout: 120000 });
    await ev(MUS => { const M = window.__map; window.__car(MUS); M.ELAB.elOpen('mach'); const el = document.getElementById('englab'); el.scrollTop = [...el.querySelectorAll('.cat')][0].offsetTop - 60; }, MUS); await pg.waitForTimeout(300); await pg.screenshot({ path: `${OUT}/mach-07-coyote-aluminum.png`, timeout: 120000 });
  }
  log({ ERR: errs });
  await b.close();
})();
