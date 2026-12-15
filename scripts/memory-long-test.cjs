// Long play session memory check for the 3D game (MW Test): the iPhone kills the tab ("A problem repeatedly occurred")
// when memory keeps climbing while you play. This plays the same loop over and over (fast drive across towns, the
// drive-in custom bay with rim pictures and paint previews, on foot downtown, a car swap) and snapshots memory after each
// loop: JS heap, GPU buffers/textures (counted by wrapping WebGL uploads/deletes), three.js geometry/texture counts and
// scene object count. Anything that keeps going up loop after loop is a leak. Serves the repo straight from disk.
// S = folder that holds npm/node_modules/three (three@0.128.0). LOOPS (default 5). Q = extra query string.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), S = process.env.S, LOOPS = +(process.env.LOOPS || 5);
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.webmanifest': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.woff2': 'font/woff2' };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--js-flags=--expose-gc'] });
  const ctx = await b.newContext({ viewport: { width: +(process.env.VW || 640), height: +(process.env.VH || 296) }, isMobile: true, hasTouch: true, deviceScaleFactor: +(process.env.DSF || 1),
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' });
  const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 400))); pg.on('console', m => { if (m.type() === 'error' || /\[mem\]/.test(m.text())) errs.push(m.type() + ': ' + m.text().slice(0, 300)); if (process.env.LOG) console.log('[page] ' + m.text().slice(0, 300)); });
  await pg.route(/cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/(.*)$/, (r, req) => { const p = req.url().split('three@0.128.0/')[1]; r.fulfill({ path: S + '/npm/node_modules/three/' + p, contentType: 'application/javascript' }); });
  await pg.route(/supabase/, (r, req) => { if (/supabase-js|esm|jsdelivr/.test(req.url())) return r.fulfill({ body: 'export const createClient=()=>({channel:()=>({on(){return this},subscribe(){return this},send(){},track(){} }),from:()=>({select(){return this},eq(){return this},upsert:async()=>({}),insert:async()=>({}),then(f){f({data:[]})}}),auth:{getSession:async()=>({data:{}}),onAuthStateChange(){} } });', contentType: 'application/javascript' }); r.fulfill({ status: 200, body: '[]', contentType: 'application/json' }); });
  await pg.route(/^http:\/\/mw\.test\/(.*)$/, (r, req) => { const p = decodeURIComponent(new URL(req.url()).pathname.slice(1) || 'index.html'), f = path.join(ROOT, p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' }); r.fulfill({ path: f, contentType: TYPES[path.extname(f)] || 'application/octet-stream' }); });
  await pg.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
  await pg.addInitScript(() => {
    if (window.name !== 'x') window.__texList = new Map(); const G = window.__gpu = { buf: 0, tex: 0, ctx: 0 }, size = new WeakMap(), bound = new WeakMap(), tb = new WeakMap();
    const BPP = { 6408: 4, 6407: 3, 6409: 1, 6406: 1, 6410: 2, 33326: 4, 34836: 16, 34842: 8, 6402: 4 }, TY = { 5126: 4, 5131: 2, 36193: 2 };
    const gc = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k) { const c = gc.apply(this, arguments); if (c && /webgl/.test(k) && !c.__n) { c.__n = 1; G.ctx++; } return c; };
    for (const C of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) { if (!C) continue; const P = C.prototype;
      const bb = P.bindBuffer; P.bindBuffer = function (t, x) { let m = bound.get(this); if (!m) bound.set(this, m = {}); m[t] = x; return bb.call(this, t, x); };
      const bd = P.bufferData; P.bufferData = function (t, d) { const x = (bound.get(this) || {})[t]; const n = typeof d === 'number' ? d : d ? d.byteLength : 0; if (x) { G.buf += n - (size.get(x) || 0); size.set(x, n); } return bd.apply(this, arguments); };
      const db = P.deleteBuffer; P.deleteBuffer = function (x) { if (x && size.has(x)) { G.buf -= size.get(x); size.delete(x); } return db.call(this, x); };
      const bt = P.bindTexture; P.bindTexture = function (t, x) { let m = tb.get(this); if (!m) tb.set(this, m = {}); m[t] = x; return bt.call(this, t, x); };
      const ti = P.texImage2D; P.texImage2D = function (t, lvl) { let w, h, ty, fmt; if (arguments.length >= 8) { w = arguments[3]; h = arguments[4]; fmt = arguments[6]; ty = arguments[7]; } else { const s = arguments[5]; w = s.videoWidth || s.width; h = s.videoHeight || s.height; fmt = arguments[3]; ty = arguments[4]; }
        const x = (tb.get(this) || {})[t === 3553 ? 3553 : 34067]; if (x && lvl === 0) { const n = w * h * (BPP[fmt] || 4) * (TY[ty] || 1) * 1.33; if (t === 3553) { G.tex += n - (size.get(x) || 0); size.set(x, n); } else { G.tex += n; size.set(x, (size.get(x) || 0) + n); }
          if (window.__texList) window.__texList.set(x, [w, h, Math.round(size.get(x) / 1e5) / 10, new Error().stack.split('\n').filter(l => /index\.html/.test(l)).slice(0, 5).map(l => l.trim().split(':').slice(-2, -1)[0]).join('<')]); } return ti.apply(this, arguments); };
      const dt = P.deleteTexture; P.deleteTexture = function (x) { if (window.__texList) window.__texList.delete(x); if (x && size.has(x)) { G.tex -= size.get(x); size.delete(x); } return dt.call(this, x); };
      const lc = P.getExtension; P.getExtension = function (n) { const e = lc.apply(this, arguments); if (n === 'WEBGL_lose_context' && e && !e.__w) { e.__w = 1; const lo = e.loseContext; e.loseContext = function () { G.ctx--; return lo.apply(this, arguments); }; } return e; };
    }
  });
  const cdp = await ctx.newCDPSession(pg);
  const ev = (f, a) => pg.evaluate(f, a), wait = ms => pg.waitForTimeout(ms);
  const rows = [];
  const snap = async name => { await wait(2500); try { await cdp.send('HeapProfiler.collectGarbage'); } catch (e) {} await wait(400);
    const hu = await cdp.send('Runtime.getHeapUsage');
    const r = await ev(() => { const g = window.__gpu, M = window.__map, m = M.rnd().info.memory; let objs = 0; M.scn().traverse(() => objs++);
      const imgs = document.images.length, dom = document.getElementsByTagName('*').length, mem = M.MEM || {};
      return { gpuBuf: Math.round(g.buf / 1e6), gpuTex: Math.round(g.tex / 1e6), ctx: g.ctx, geos: m.geometries, tex: m.textures, objs, dom, imgs, rimPics: M.RIMPIC ? M.RIMPIC.cache.size : 0, swept: window.__sweep ? window.__sweep.freedG + '/' + window.__sweep.freedT : null }; });
    r.heap = Math.round(hu.usedSize / 1e6); r.ext = Math.round(((hu.embedderHeapUsedSize || 0) + (hu.backingStorageSize || 0)) / 1e6); r.total = r.heap + r.ext + r.gpuBuf + r.gpuTex;
    rows.push({ step: name, ...r }); console.log(JSON.stringify({ step: name, ...r })); };
  // peaks: page memory (JS heap + array buffers) and GPU bytes, sampled every 300 ms, kept per phase
  let phase = 'boot', polling = true; const peaks = {};
  const poll = (async () => { while (polling) { try { const hu = await cdp.send('Runtime.getHeapUsage'); const g = await pg.evaluate(() => window.__gpu ? window.__gpu.buf + window.__gpu.tex : 0);
    const page = hu.usedSize + (hu.embedderHeapUsedSize || 0) + (hu.backingStorageSize || 0), P = peaks[phase] || (peaks[phase] = { page: 0, gpu: 0, total: 0 });
    P.page = Math.max(P.page, Math.round(page / 1e6)); P.gpu = Math.max(P.gpu, Math.round(g / 1e6)); P.total = Math.max(P.total, Math.round((page + g) / 1e6)); } catch (e) {} await new Promise(r => setTimeout(r, 300)); } })();
  const t0 = Date.now();
  await pg.goto('http://mw.test/index.html?test=1' + (process.env.Q || ''));
  await pg.waitForFunction(() => window.__map && window.__map.ready, null, { timeout: 300000 });
  console.log('booted in', Date.now() - t0, 'ms');
  await ev(() => { const M = window.__map; M.S.cash = 1e8; M.S.rep = 9999; try { M.closeCreator(); } catch (e) {} });
  const drive = async (x, z, yaw, id) => {
    await ev(`(() => { const M = window.__map; M.foot.on = false; if (!M.S.car || ${JSON.stringify(id || '')}) { M.S.car = M.newCar(${JSON.stringify(id || 'dodge_charger_srt_hellcat_widebody_2020')}); } M.S.car.fuel = 100; if (M.foot.on) M.getIn(); M.gbMode(false); M.startDrive(${x}, ${z}); })()`);
    for (let k = 0; k < 30; k++) { const ok = await ev(() => { const M = window.__map; if (M.foot.on) M.getIn(); const o = M.carObj(); return !!(o && o.userData.model); }); if (ok) break; await wait(1000); }
    await ev(`(() => { const M = window.__map, d = M.drvS(); Object.assign(d, { x: ${x}, z: ${z}, yaw: ${yaw}, v: 0 }); M.physReset(); })()`);
  };
  await drive(1516, -560, 0);
  // DIAG=1: remember every geometry the renderer uploads (and when), so leftovers can be named at the end
  if (process.env.DIAG) await ev(() => { const T = window.__map.ELAB.THREE, live = window.__geoLive = new Map(), ae = T.EventDispatcher.prototype.addEventListener;
    T.BufferGeometry.prototype.addEventListener = function (t, f) { if (t === 'dispose' && !live.has(this)) { live.set(this, window.__loopN || 0); const g = this; ae.call(this, 'dispose', () => live.delete(g)); } return ae.apply(this, arguments); };
    T.InstancedBufferGeometry && (T.InstancedBufferGeometry.prototype.addEventListener = T.BufferGeometry.prototype.addEventListener);
    const sa = T.BufferGeometry.prototype.setAttribute; T.BufferGeometry.prototype.setAttribute = function () { if (!this.__st) this.__st = new Error().stack.split('\n').slice(2, 7).map(l => { const m = l.match(/at (\S+).*:(\d+):\d+\)?$/); return m ? m[1].replace(/^Object\./, '') + ':' + m[2] : ''; }).join('<'); return sa.apply(this, arguments); }; });
  await snap('boot, driving in Stop Six');
  if (process.env.EVAL) console.log(await ev(fs.readFileSync(process.env.EVAL, 'utf8')));
  const towns = await ev(() => { const P = window.__map.places().filter(p => p.type !== 'land' && p.type !== 'property' && Math.abs(p.x) < 25000 && Math.abs(p.z) < 25000); const out = []; for (let k = 0; k < 40; k++) out.push(P[Math.floor((k * 7919) % P.length)]); return out.map(p => [p.x, p.z, p.name]); });
  const cars = await ev(() => window.__map.BUILT.slice());
  const shop = await ev(() => { const p = window.__ks.places().find(p => p.type === 'rims') || window.__ks.places().find(p => p.type === 'visual'); return p && p.id; });
  for (let L = 1; L <= LOOPS; L++) {
    // 1) fast drive: hop through 6 places, ~3 s each at 65 m/s (about 145 mph) so the city streams in and out
    phase = 'fast drive'; for (let k = 0; k < 6; k++) { const [x, z] = towns[(L * 6 + k) % towns.length]; await drive(x, z, k, k === 0 ? cars[(L * 3) % cars.length] : null); await ev(() => { window.__map.drvS().v = 65; }); await wait(3000); }
    // 2) the custom bay at a rim shop: rim menu pictures, paint previews, then drive out
    phase = 'custom bay'; if (shop) { const p = await ev(id => window.__ks.places().find(q => q.id === id), shop); await drive(p.x, p.z, 0);
      const ok = await ev(id => { const K = window.__ks; return K.ksOpen(K.places().find(q => q.id === id)); }, shop);
      if (!ok) console.log('  bay did not open', JSON.stringify(p).slice(0, 200), await ev(() => JSON.stringify({ foot: window.__map.foot.on, car: !!window.__map.carObj(), sc: !!window.__map.S.car, inside: !!(window.__map.IN && window.__map.IN.on), strip: window.__map.STRIP.on, roll: window.__map.ROLL.on }))); if (ok) { await wait(1500); await ev(() => window.__ks.ksSkip()); await wait(800);
        // every section of the menu: open it, step down through the picks (each one previews on the car), go one level deeper, back out
        const pages = await ev(() => window.__ks.KS.rows.filter(x => x.go).map(x => x.t));
        for (const t of pages) { await ev(t => { const K = window.__ks; const i = K.KS.rows.findIndex(x => x.t === t); if (i < 0) return; K.KS.sel = i; K.ksActivate();
            for (let n = 0; n < 4; n++) K.ksMove(1); const j = K.KS.rows.findIndex(x => x.go); if (j >= 0) { K.KS.sel = j; K.ksActivate(); for (let n = 0; n < 4; n++) K.ksMove(1); } }, t);
          await wait(1200); await ev(() => { const K = window.__ks; while (K.KS.stack.length > 1) K.ksBack(); }); }
        console.log('  bay pages: ' + pages.length + ', rim pictures cached: ' + await ev(() => window.__map.RIMPIC.cache.size));
        await ev(() => window.__ks.ksBack());
        for (let k = 0; k < 20; k++) { const on = await ev(() => window.__ks.KS.on); if (!on) break; await wait(500); }
      } phase = 'after the bay'; await ev(() => { window.__map.drvS().v = 30; }); await wait(6000); }
    // 3) on foot downtown
    phase = 'on foot downtown'; await drive(-60, 260, 0); await ev(() => { try { window.__map.getOut(); } catch (e) {} }); await wait(5000);
    phase = 'snapshot'; await snap('loop ' + L); await ev(L => { window.__loopN = L; }, L);
  }
  if (process.env.SETTLE) { phase = 'idle'; await drive(1516, -560, 0); await wait(+process.env.SETTLE); await snap('idle ' + process.env.SETTLE / 1000 + ' s in Stop Six'); }
  if (process.env.FINAL_EVAL) console.log(await ev(fs.readFileSync(process.env.FINAL_EVAL, 'utf8')));
  polling = false; await poll; console.log('peaks (MB): ' + JSON.stringify(peaks));
  const a = rows[1], z = rows[rows.length - 1], n = rows.length - 2;
  console.log('per loop growth (loop 1 -> loop ' + (n + 1) + '): ' + ['heap', 'ext', 'gpuBuf', 'gpuTex', 'geos', 'tex', 'objs', 'dom', 'ctx', 'total'].map(k => k + ' ' + ((z[k] - a[k]) / Math.max(1, n)).toFixed(1)).join(', '));
  if (process.env.DIAG) console.log(await ev(() => {
    // the top-level things holding geometries uploaded after loop 1: what they are and how far from you
    const M = window.__map, sc = M.scn(), cp = M.cam().position, tops = new Map();
    sc.traverse(o => { if (!o.geometry || !(window.__geoLive.get(o.geometry) >= 1)) return; let top = o; while (top.parent && top.parent !== sc) top = top.parent; const t = tops.get(top) || { n: 0, v: 0 }; t.n++; t.v += o.geometry.attributes.position ? o.geometry.attributes.position.count : 0; tops.set(top, t); });
    return [...tops].sort((a, b) => b[1].v - a[1].v).slice(0, 25).map(([o, t]) => { const p = new (M.ELAB.THREE.Vector3)(); o.getWorldPosition(p); let vis = o.visible; for (let q = o; q; q = q.parent) vis = vis && q.visible;
      return t.n + ' geos ' + Math.round(t.v / 1000) + 'k v | ' + (o.name || o.type) + ' kids ' + o.children.length + ' ud ' + Object.keys(o.userData).slice(0, 8).join(',') + ' | child0 ' + (o.children[0] ? (o.children[0].name || o.children[0].type) + ' ud ' + Object.keys(o.children[0].userData).slice(0, 8).join(',') : '') + ' | ' + Math.round(p.distanceTo(cp)) + ' m away, visible ' + vis; }).join('\n'); }));
  if (process.env.DIAG) console.log(await ev(() => {
    // geometries uploaded after loop 1 that are still alive: where are they (in the scene under what, or nowhere)
    const M = window.__map, sc = M.scn(), where = new Map(), out = {};
    sc.traverse(o => { if (o.geometry) { let top = o; const path = []; while (top.parent && top.parent !== sc) { path.push(top.name || top.type); top = top.parent; } where.set(o.geometry, (top.name || top.type) + ' > ' + path.reverse().slice(0, 3).join(' > ')); } });
    for (const [g, n] of window.__geoLive) { if (n < 1) continue; const vc = g.attributes && g.attributes.position ? g.attributes.position.count : 0; const k = (where.get(g) ? 'in scene' : 'NOT IN SCENE') + ' | ' + g.type + (g.name ? ':' + g.name : '') + ' | ' + (g.__st || '?'); const e = out[k] || (out[k] = [0, 0]); e[0]++; e[1] += vc; }
    return Object.entries(out).sort((a, b) => b[1][1] - a[1][1]).slice(0, 40).map(([k, v]) => v[0] + ' geos, ' + Math.round(v[1] / 1000) + 'k verts  ' + k).join('\n'); }));
  if (process.env.TEXLIST) console.log('biggest textures (w h MB made-at-lines):\n' + await ev(() => [...window.__texList.values()].sort((a, b) => b[2] - a[2]).slice(0, 30).map(t => '  ' + t.join(' ')).join('\n')));
  console.log('errors: ' + errs.length); for (const e of errs.slice(0, 15)) console.log('  ' + e);
  await b.close();
})();
