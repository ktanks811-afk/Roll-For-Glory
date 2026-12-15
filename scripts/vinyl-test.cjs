// Vinyl editor (2026-12-15). Headless Chromium on the real game. Serve the repo on PORT (default 8790) and set S to a folder
// holding npm/node_modules/three (three@0.128.0). OUT=dir saves screenshots, PORTRAIT=1 runs at phone portrait size, CAR= picks the car.
// Drives into a custom bay, opens Vinyls & livery, adds presets, shapes, a logo and text, moves one by dragging on the car,
// pinches it, mirrors it, undoes, applies (pays), and checks: the wrap is saved on the car, it's on the street model's paint
// shader, it survives the online build round trip, the editor texture is freed, and a remote-style build gets a small texture.
const { chromium } = require('playwright');
const PORT = process.env.PORT || 8790, S = process.env.S, OUT = process.env.OUT, PT = !!process.env.PORTRAIT;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const pg = await b.newPage({ viewport: PT ? { width: 390, height: 844 } : { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const errs = []; pg.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 600)));
  pg.on('console', m => { const t = m.text(); if ((m.type() === 'error' && !/Failed to load resource|supabase/i.test(t)) || /vinyl|THREE\.WebGLProgram|ERROR: 0/i.test(t)) errs.push('console ' + t.slice(0, 600)); });
  await pg.route(/cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/(.*)$/, (r, req) => { const p = req.url().split('three@0.128.0/')[1]; r.fulfill({ path: S + '/npm/node_modules/three/' + p, contentType: 'application/javascript' }); });
  await pg.route(/supabase/, r => r.fulfill({ body: 'export const createClient=()=>({channel:()=>({on(){return this},subscribe(){return this},send(){},track(){} }),from:()=>({select(){return this},eq(){return this},upsert:async()=>({}),insert:async()=>({}),then(f){f({data:[]})}}),auth:{getSession:async()=>({data:{}}),onAuthStateChange(){} } });', contentType: 'application/javascript' }));
  await pg.goto(`http://localhost:${PORT}/index.html?test=1`);
  await pg.waitForFunction(() => window.__map && window.__map.ready, null, { timeout: 300000, polling: 1000 });
  const ev = (f, a) => pg.evaluate(f, a), wait = ms => pg.waitForTimeout(ms), shot = async n => { if (OUT) await pg.screenshot({ path: `${OUT}/${PT ? 'p-' : ''}${n}.png` }); };
  const CAR = process.env.CAR || 'dodge_challenger_rt_scat_pack_widebody_2019';
  const p = await ev(car => { const M = window.__map, K = window.__ks; try { M.closeCreator(); } catch (e) {} M.S.car = M.newCar(car); M.S.car.fuel = 100; M.S.cash = 500000; M.foot.on = false;
    const p = K.places().find(q => q.type === 'visual') || K.places().find(q => q.type === 'perf'); M.startDrive(p.x, p.z); return { id: p.id, name: p.name }; }, CAR);
  await wait(9000);
  await ev(id => { const K = window.__ks; return K.ksOpen(K.places().find(q => q.id === id)); }, p.id);
  await pg.waitForFunction(() => window.__ks.KS.phase === 'menu' && window.__ks.KS.model, null, { timeout: 60000, polling: 300 });
  await ev(() => window.__ks.ksSkip()); await wait(1500);
  const row = await ev(() => { const K = window.__ks, i = K.KS.rows.findIndex(r => r.t === 'Vinyls & livery'); K.ksSelect(i); return K.KS.rows[i] && K.KS.rows[i].s; });
  await wait(600); await shot('00-bay-row');
  await ev(() => window.__ks.ksActivate()); await wait(1500);
  const V = () => window.__vin;
  const open = await ev(() => ({ on: window.__vin.VIN.on, sub: window.__ks.KS.sub, B: window.__vin.VIN.B, tab: window.__vin.VIN.tab }));
  console.log('open', JSON.stringify(open));
  await shot('01-editor-add');
  // presets: racing stripes (top/front/rear) and the Glitch Racing side livery
  await ev(() => { const v = window.__vin; v.vinAct('pre', -1, String(v.VIN_PRE.findIndex(p => p[0] === 'Racing stripes'))); }); await wait(2500); await shot('02-stripes-top');
  await ev(() => { const v = window.__vin; v.vinView(3); }); await wait(2500); await shot('03-stripes-front');
  await ev(() => { const v = window.__vin; v.vinView(4); }); await wait(2500); await shot('04-stripes-rear');
  await ev(() => { const v = window.__vin; v.vinView(0); v.vinAct('pre', -1, String(v.VIN_PRE.findIndex(p => p[0] === 'Glitch Racing'))); }); await wait(2500); await shot('05-glitch-left');
  await ev(() => window.__vin.vinView(1)); await wait(2500); await shot('06-glitch-right-mirror');
  // a chrome star and text, by the panel
  await ev(() => { const v = window.__vin; v.VIN.tab = 'add'; v.VIN.cat = 'shapes'; v.vinRender(); }); await wait(500); await shot('07-add-shapes');
  await ev(() => { const v = window.__vin; v.vinAct('shape', -1, 'star'); v.vinAct('fin', v.VIN.sel, '3'); v.vinAct('col', v.VIN.sel, '#c9ccd1'); }); await wait(2000); await shot('08-chrome-star-edit');
  // drag it on the car (touch), then pinch-twist it
  const box = await ev(() => { const v = window.__vin, L = v.VIN.L[v.VIN.sel]; return { x: L.x, y: L.y, w: L.w, r: L.r }; });
  const center = { x: PT ? 195 : 330, y: PT ? 260 : 200 };
  const hit = await ev(c => !!window.__vin.vinHit(c.x, c.y), center);
  const cdp = await pg.context().newCDPSession(pg);
  const touch = async (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, i) => ({ x: p.x, y: p.y, id: i })) });
  await touch('touchStart', [center]); for (let i = 1; i <= 8; i++) { await touch('touchMove', [{ x: center.x - i * 6, y: center.y - i * 2 }]); await wait(40); } await touch('touchEnd', []); await wait(800);
  const moved = await ev(() => { const v = window.__vin, L = v.VIN.L[v.VIN.sel]; return { x: L.x, y: L.y }; });
  const a = { x: center.x - 40, y: center.y }, c2 = { x: center.x + 40, y: center.y };
  await touch('touchStart', [a, c2]); for (let i = 1; i <= 8; i++) { await touch('touchMove', [{ x: a.x - i * 4, y: a.y + i * 2 }, { x: c2.x + i * 4, y: c2.y - i * 2 }]); await wait(40); } await touch('touchEnd', []); await wait(800);
  const pinched = await ev(() => { const v = window.__vin, L = v.VIN.L[v.VIN.sel]; return { w: L.w, r: L.r }; });
  await shot('09-dragged-pinched');
  // text with a border, mirrored
  await ev(() => { const v = window.__vin; v.VIN.tab = 'add'; v.VIN.cat = 'text'; v.vinRender(); const i = v.VIN.ui.querySelector('[data-nt]'); i.value = 'STOP SIX'; v.vinAct('font', -1, '5'); v.VIN.ui.querySelector('[data-nt]').value = 'STOP SIX'; v.vinAct('addtext'); const s = v.VIN.sel; v.vinAct('col', s, '#ffb636'); v.vinAct('bord', s); v.vinAct('mir', s); v.vinSlide('y', 0.3); v.vinRender(); });
  await wait(2500); await shot('10-text-edit');
  const nUndo = await ev(() => { const v = window.__vin, n = v.VIN.L.length; v.vinAct('dup', v.VIN.sel); const n2 = v.VIN.L.length; document.querySelector('#vin [data-k=undo]').click(); return [n, n2, v.VIN.L.length]; });
  await ev(() => { const v = window.__vin; v.VIN.tab = 'layers'; v.vinRender(); }); await wait(800); await shot('11-layers');
  const cost = await ev(() => window.__vin.vinCost()); const cash0 = await ev(() => window.__map.S.cash);
  await ev(() => document.querySelector('#vin .vin-apply').click()); await wait(2500);
  const after = await ev(() => { const M = window.__map, v = window.__vin, K = window.__ks, m = K.KS.model, u = m.userData.paint.userData.vinU; return { saved: (M.S.car.vny || []).length, cash: M.S.cash, on: v.VIN.on, sub: K.KS.sub, live: !!v.VIN.live, bayOn: u && u.vinOn.value, tex: v.VIN_TEX.size }; });
  await shot('12-after-apply-bay');
  // around the car in the bay with the menu
  for (const [az, el, n] of [[38, 12, '13-bay-front34'], [150, 14, '14-bay-rear34']]) { await ev(([az, el]) => { const K = window.__ks; K.KS_SHOTS.tmp = { az, el, d: 1.45, ty: 0.7 }; K.KS.shot = ''; K.KS.uAz = 0; window.__ks.KS.shot = 'tmp'; }, [az, el]); await wait(2500); await shot(n); }
  // online round trip
  const net = await ev(() => { const F = window.__fit, b = F.myBuild(), o = F.cleanBuild(JSON.parse(JSON.stringify(b))); return { n: (b.vn || []).length, back: (o.vny || []).length, bytes: JSON.stringify(b.vn || []).length, same: (() => { const A = o.vny || [], B = window.__vin.vinClean(window.__map.S.car.vny); return A.length === B.length && A.every((l, i) => l.tx === B[i].tx && l.id === B[i].id && l.c === B[i].c && Math.abs(l.x - B[i].x) < 0.002 && Math.abs(l.w - B[i].w) < 0.002 && Math.abs(l.r - B[i].r) <= 0.5); })() }; });
  // garbage in a build is dropped
  const bad = await ev(() => window.__fit.cleanBuild({ vn: [[0, 'nope', '', 0, 1, 1, 1, 1, 0, '#fff', '#000', 0, 0, 0, 100, 0, 0], [1, 2, '<img src=x>', 9, 500, 500, 100000, -5, 0, 'red', '#00ff00', 1, 99, 1, 50, 1, 1]] }).vny);
  await ev(() => window.__ks.ksLeave()); await pg.waitForFunction(() => !window.__ks.KS.on, null, { timeout: 30000, polling: 200 }); await wait(3000);
  const street = await ev(() => { const M = window.__map, m = M.carObj().userData.model, u = m && m.userData.paint.userData.vinU; return { on: !!(u && u.vinOn.value), key: !!m.userData.vinKey, AW: m.userData.vinT && m.userData.vinT.lay.AW }; });
  await shot('15-street');
  // a remote-style build (no car id) gets the smaller texture
  const remote = await ev(() => { const M = window.__map, v = window.__vin, b = window.__fit.cleanBuild(window.__fit.myBuild()), m = M.carObj().userData.model; m.userData.vinKey = ''; v.vinApply(m, b); const AW = m.userData.vinT.lay.AW; m.userData.vinKey = ''; v.vinApply(m, M.S.car); return { AW, back: m.userData.vinT.lay.AW }; });
  await wait(12000); const gc = await ev(() => { window.__vin.vinGC(); return window.__vin.VIN_TEX.size; });
  await ev(() => window.__map.setTime && window.__map.setTime('night')); await wait(3000); await shot('16-street-night');
  const res = { row, open, moved, box, hit, pinched, nUndo, cost, cash0, after, net, bad, street, remote, gc };
  console.log(JSON.stringify(res));
  const ok = open.on && open.sub && hit && (Math.abs(moved.x - box.x) > 0.01 || Math.abs(moved.y - box.y) > 0.01) && pinched.w !== box.w && pinched.r !== box.r && nUndo[1] === nUndo[0] + 1 && nUndo[2] === nUndo[0]
    && cost > 0 && after.saved >= 8 && after.cash === cash0 - cost && !after.on && !after.live && after.bayOn === 1 && net.n === after.saved && net.same && Array.isArray(bad) && bad.length === 1 && bad[0].tx === 'img src=x' && bad[0].z === 4
    && street.on && street.key && remote.AW < remote.back && !errs.length;
  console.log(ok ? 'PASS' : 'FAIL', 'ERR', errs.join('\n').slice(0, 3000) || 'none'); await b.close(); process.exit(ok ? 0 : 1);
})();
