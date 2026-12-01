// Break-in + compression / leak-down test (Health tab). Serve the repo on http://localhost:8765, S = folder with
// npm/node_modules/three (three@0.128.0). SHOTS=1 OUT=dir saves phone screenshots. Prints JSON lines; ERR = page errors.
const { chromium } = require('playwright');
const S = process.env.S, OUT = process.env.OUT || '.';
const SCAT = 'dodge_charger_scat_pack_2015', BOX = 'chevrolet_caprice_classic_box_chevy_1986';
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
  await ev(() => { const M = window.__map; M.S.cash = 1e7; try { M.closeCreator(); } catch (e) {} window.__car = (id, eb) => { M.S.cash = 1e7; const c = M.newCar(id); c.fuel = 100; c.odo = 1000; c.eb = Object.assign({}, eb || {}); M.S.car = c; return c; }; });

  // 1. machine work starts a break-in; it runs soft; driving it varied vs beating on it vs idling
  log(await ev(SCAT => { const M = window.__map, E = M.ELAB, BI = window.__bi, out = { test: 'break-in' }; const c = window.__car(SCAT, { pistons: 'forged0' }), hp0 = M.carHp(c);
    E.elOpen('mach'); const el = document.getElementById('englab'); el.querySelector('[data-mx="ob"][data-v="0.03"]').click(); el.querySelector('[data-elinst]').click();
    out.started = JSON.stringify(c.bi) + ' bs ' + c.eb.bs + ' hp ' + hp0 + ' -> ' + M.carHp(c);
    const sim = (thr, rr, spd, secs) => { const R = M.engOf(c); window.__tv = { we: rr * R.red / (30 / Math.PI) }; for (let t = 0; t < secs; t += 0.1) { const T = BI.TIRE; T.vd = window.__tv; T.thr = thr; T.vx = spd; T.vz = 0; BI.biStep(0.1); } };
    const run = (name, thr, rr, spd) => { const k = window.__car(SCAT, { pistons: 'forged0', mx: { ob: 0.03 } }); BI.biStart(k, 'test'); sim(thr, rr, spd, name === 'idling' ? 600 : 1200); k.odo += 15.1; sim(thr, rr, spd, 0.2); return `${name}: bs ${k.eb.bs} bi ${k.bi ? 'still on' : 'done'} ${M.carHp(k)} hp`; };
    out.easy = run('varied part throttle', 0.5, 0.55, 20); out.hard = run('full throttle at the top', 1, 0.92, 40); out.mixed = (() => { const k = window.__car(SCAT, { pistons: 'forged0', mx: { ob: 0.03 } }); BI.biStart(k, 'test'); sim(0.5, 0.55, 20, 1100); sim(1, 0.92, 40, 30); k.odo += 15.1; sim(0.5, 0.55, 20, 0.2); return 'mostly easy + 3 hard pulls: bs ' + k.eb.bs; })(); out.idle = run('idling', 0, 0.12, 0);
    return out; }, SCAT));

  // 2. swaps start one; a dyno break-in; compression test on fresh vs worn motors
  log(await ev(([SCAT, BOX]) => { const M = window.__map, BI = window.__bi, out = { test: 'swap + compression' };
    const c = window.__car(BOX); M.ELAB.SWL.q = 'ls3'; M.ELAB.elOpen('swap'); const el = document.getElementById('englab'); let bt = el.querySelector('[data-sw="x:ls3"]'); if (bt) { bt.click(); el.querySelector('[data-sw="x:ls3"]').click(); }
    out.swap = `${c.engX} bi ${!!c.bi} bs ${c.eb.bs}`;
    const f = window.__car(SCAT); out.fresh = (r => `${r.verdict} ${r.cyl.map(q => q.psi + '/' + q.ld).join(' ')}`)(BI.ctRun(f));
    const w = window.__car(SCAT); w.wr = { pist: 55, valv: 40, gask: 45, brg: 70, fi: 100, clutch: 100 }; out.worn = (r => `${r.verdict} ${r.cyl.map(q => q.psi + '/' + q.ld + (q.where && q.ld >= 6 ? ' ' + q.where : '')).join(' | ')}`)(BI.ctRun(w));
    return out; }, [SCAT, BOX]));

  // 3. Health tab renders the cards
  log(await ev(SCAT => { const M = window.__map, c = window.__car(SCAT, { pistons: 'forged0', mx: { ob: 0.03 } }); window.__bi.biStart(c, 'machine work'); c.odo += 6; c.wr = { pist: 70, valv: 60, gask: 100, brg: 90, fi: 100, clutch: 100 };
    M.ELAB.elOpen('health'); const el = document.getElementById('englab'); el.querySelector('[data-ctrun]').click(); const bx = el.querySelector('.bibox'); return { test: 'health tab', box: !!bx, txt: bx && bx.textContent.slice(0, 300), cyl: el.querySelectorAll('.bibox .dmparts .dmp').length }; }, SCAT));
  if (process.env.SHOTS) { await ev(() => { const el = document.getElementById('englab'); el.scrollTop = el.querySelector('.bibox').offsetTop - 150; }); await pg.waitForTimeout(300); await pg.screenshot({ path: `${OUT}/bi-01-health.png`, timeout: 120000 });
    await ev(() => { const el = document.getElementById('englab'); el.scrollTop = el.querySelector('.bibox .dmparts').offsetTop - 200; }); await pg.waitForTimeout(200); await pg.screenshot({ path: `${OUT}/bi-02-leakdown.png`, timeout: 120000 }); }
  log({ ERR: errs });
  await b.close();
})();
