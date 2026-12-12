// Android long-press test (2026-12-12). On a Pixel, holding GAS popped up Chrome's page menu (Back/Reload/Print/Share)
// and let go of the gas. Emulates a Pixel 7 in headless Chromium, holds each driving control with a real CDP touch for
// 1.6 s, and checks: no contextmenu gets through (all default-prevented), the control stays held the whole time
// (no pointercancel), and it lets go on lift. BASE=1 strips the fix to show the bug. S = folder with npm/node_modules/three.
const { chromium, devices } = require('playwright');
const path = require('path'), fs = require('fs');
const S = process.env.S, ROOT = path.resolve(__dirname, '..'), BASE = !!process.env.BASE, DEV = process.env.DEV || 'Pixel 7';
const TYPES = { html: 'text/html', js: 'application/javascript', json: 'application/json', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', m4a: 'audio/mp4', mp3: 'audio/mpeg', css: 'text/css', svg: 'image/svg+xml', glb: 'model/gltf-binary' };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const d = devices[DEV]; const ctx = await b.newContext({ ...d, viewport: { width: d.viewport.height, height: d.viewport.width } });
  const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 600)));
  await pg.route(/cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/(.*)$/, (r, req) => { const p = req.url().split('three@0.128.0/')[1]; r.fulfill({ path: S + '/npm/node_modules/three/' + p, contentType: 'application/javascript' }); });
  await pg.route(/supabase|fonts\.(googleapis|gstatic)/, r => r.abort());
  await pg.route(/^http:\/\/game\.test\/(.*)$/, (r, req) => {
    const p = decodeURIComponent(new URL(req.url()).pathname).replace(/^\/+/, '') || 'index.html', f = path.join(ROOT, p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    if (BASE && p === 'index.html') { let s = fs.readFileSync(f, 'utf8'); s = s.replace(/<style>\n\/\* ==== NO-LONGPRESS[\s\S]*?<\/script>\n/, ''); return r.fulfill({ body: s, contentType: 'text/html' }); }
    r.fulfill({ path: f, contentType: TYPES[path.extname(f).slice(1)] || 'application/octet-stream' });
  });
  await pg.goto('http://game.test/index.html?test=1&net=local');
  await pg.waitForFunction(() => window.__map && window.__map.ready && window.__steer, null, { timeout: 600000, polling: 1000 });
  const ev = (f, a) => pg.evaluate(f, a), wait = ms => pg.waitForTimeout(ms);
  await ev(() => { try { window.__map.closeCreator(); } catch (e) {} if (window.__cops) window.__cops.COP.noPop = true; });
  await wait(1000);
  await ev(() => { const M = window.__map; M.S.car = M.newCar('bmw_m5_g90_2025'); M.S.car.fuel = 100; M.foot.on = false; M.startDrive(7056.5, 1300); });
  await wait(2500);
  await ev(() => { const M = window.__map; if (M.foot.on) M.getIn(); });
  await wait(1500);
  await ev(() => { window.__lp = { cm: 0, cmOpen: 0, cancel: 0 };
    document.addEventListener('contextmenu', e => { window.__lp.cm++; if (!e.defaultPrevented) window.__lp.cmOpen++; });   // bubble: runs after the game's own handlers
    document.addEventListener('pointercancel', () => window.__lp.cancel++, true);
    document.addEventListener('touchstart', e => { window.__lp.tsPrev = e.defaultPrevented; }); });
  const cdp = await ctx.newCDPSession(pg);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1, radiusX: 8, radiusY: 8, force: 1 }] });
  const fail = []; const ok = (c, m) => { if (!c) fail.push(m); console.log(c ? 'ok  ' : 'FAIL', m); };
  console.log('device', DEV, BASE ? '(fix stripped)' : '', await ev(() => JSON.stringify(window.__nolp || null)));
  const holdK = { 'b-gas': 'gas', 'b-brake': 'brake', 'b-hb': 'hb', 'b-left': 'left', 'b-right': 'right' };
  for (const id of ['b-gas', 'b-brake', 'b-left', 'b-right', 'b-hb', '#stage canvas']) {
    const r = await ev(s => { const el = s[0] === '#' ? document.querySelector(s) : document.getElementById(s); if (!el) return null; const q = el.getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2, w: q.width }; }, id);
    if (!r || !r.w) { ok(false, id + ' not on screen'); continue; }
    await ev(() => { window.__lp.cm = window.__lp.cmOpen = window.__lp.cancel = 0; });
    await touch('touchStart', r.x, r.y); await wait(300);
    // headless Chromium has no long-press gesture, so also fire the contextmenu Android Chrome sends at ~500 ms
    await ev(([x, y]) => { const t = document.elementFromPoint(x, y); t.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: x, clientY: y })); }, [r.x, r.y]);
    const k = holdK[id]; const h0 = k ? await ev(k => !!window.__map.hold[k], k) : true;
    await wait(1300);
    const mid = await ev(k => ({ held: k ? !!window.__map.hold[k] : true, ...window.__lp }), k);
    await touch('touchEnd'); await wait(200);
    const h2 = k ? await ev(k => !!window.__map.hold[k], k) : false;
    console.log(id, JSON.stringify({ h0, ...mid, after: h2 }));
    ok(mid.cmOpen === 0, `${id}: no browser menu (contextmenu fired ${mid.cm}x, ${mid.cmOpen} not blocked)`);
    if (k) ok(h0 && mid.held && !h2, `${id}: held for 1.6 s and let go on lift`);
    ok(mid.cancel === 0, `${id}: touch not cancelled`);
  }
  // text fields still get the normal menu (paste etc.)
  const inp = await ev(() => { const i = document.createElement('input'); i.id = 'lp-in'; i.style.cssText = 'position:fixed;left:200px;top:120px;width:200px;height:40px;z-index:999'; document.body.append(i); const q = i.getBoundingClientRect(); return { x: q.left + 50, y: q.top + 20 }; });
  await ev(() => { window.__lp.cm = window.__lp.cmOpen = 0; });
  await touch('touchStart', inp.x, inp.y); await wait(300);
  await ev(() => document.getElementById('lp-in').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })));
  await wait(1300); await touch('touchEnd'); await wait(200);
  const ti = await ev(() => window.__lp); console.log('text field', JSON.stringify(ti));
  if (ti.cm) ok(ti.cmOpen === ti.cm, 'text field keeps its long-press menu');
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  console.log(fail.length ? `FAIL (${fail.length})` : 'PASS');
  await b.close(); process.exit(fail.length ? 1 : 0);
})();
