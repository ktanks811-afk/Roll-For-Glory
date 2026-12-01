// Saved engine builds (Build tab): save the draft, put it back on the draft (same and another motor), share codes.
const { chromium } = require('playwright');
const S = process.env.S, OUT = process.env.OUT || '.';
const SCAT = 'dodge_charger_scat_pack_2015', MUS = 'ford_mustang_gt_2019', HELL = 'dodge_charger_srt_hellcat_widebody_2020';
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
  await ev(() => { const M = window.__map; M.S.cash = 1e7; M.S.ebSaved = []; try { M.closeCreator(); } catch (e) {} window.__car = (id, eb) => { M.S.cash = 1e7; const c = M.newCar(id); c.fuel = 100; c.eb = Object.assign({}, eb || {}); M.S.car = c; return c; }; });
  log(await ev(([SCAT, MUS, HELL]) => { const M = window.__map, E = M.ELAB, out = { test: 'saved builds' };
    window.__car(SCAT); E.elOpen('build'); const el = document.getElementById('englab'), L = M.ELAB.LAB || window.__mx && null;
    const q = s => el.querySelector(s);
    q('[data-cat="hdr"][data-id="longtube"]').click(); q('[data-cat="cam"][data-id="s2"]').click(); q('[data-cat="heads"][data-id="cnc"]').click(); q('[data-cat="pistons"][data-id="forged0"]').click();
    E.elGo('mach'); q('[data-mx="ob"][data-v="0.03"]').click(); q('[data-mx="st"][data-v="0.25"]').click(); E.elGo('build');
    q('[data-sbname]').value = '426 street'; q('[data-sbsave]').click();
    out.saved = JSON.stringify(M.S.ebSaved[0]).slice(0, 300); out.boxTxt = q('.sbbox').textContent.slice(0, 200);
    q('[data-sbshare]').click(); const code = q('[data-sbout]').value; out.code = code.slice(0, 40) + '... (' + code.length + ' chars)';
    // the same build on a fresh Scat Pack
    window.__car(SCAT); E.elOpen('build'); q('[data-sbin]').value = code; q('[data-sbimp]').click(); out.n = M.S.ebSaved.length;
    q('[data-sbload]').click(); out.scat = (q('.sbbox .note[style]') || {}).textContent + ' | draft ' + (q('.eldraft') || {}).textContent;
    // on a Coyote (aluminum block, DOHC): what's skipped
    window.__car(MUS); E.elOpen('build'); q('[data-sbload]').click(); out.coyote = (q('.sbbox .note[style]') || {}).textContent + ' | draft ' + (q('.eldraft') || {}).textContent;
    out.bad = !!window.__sb.sbParse('nope') + ' ' + !!window.__sb.sbParse('MWB1.e30=');
    return out; }, [SCAT, MUS, HELL]));
  if (process.env.SHOTS) { await ev(() => { const el = document.getElementById('englab'); el.scrollTop = el.querySelector('.sbbox').offsetTop - 180; }); await pg.waitForTimeout(300); await pg.screenshot({ path: `${OUT}/sb-01-saved.png`, timeout: 120000 }); }
  log({ ERR: errs }); await b.close();
})();
