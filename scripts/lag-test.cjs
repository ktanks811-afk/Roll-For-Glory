// Lag check for the 3D game (MW Test): serves the repo straight from disk through Playwright (no web server),
// on an iPhone-sized landscape screen with the CPU slowed SLOW times (default 4, about an iPhone vs this sandbox).
// For each scene it prints frame JS time (p50/p95/worst), hitches (frames over 50 ms of JS), draw calls, triangles and
// the top functions by self time (PROF=1). It also reads the in-game lag reporter (window.__lag) so you can check it works.
// S = folder that holds npm/node_modules/three (three@0.128.0). SCENES=world,day,foot,fast,ranch picks scenes.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), S = process.env.S, SLOW = +(process.env.SLOW || 4), SEC = +(process.env.SEC || 6);
const SCENES = (process.env.SCENES || 'world,day,foot,fast').split(',');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.webmanifest': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.woff2': 'font/woff2' };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--enable-precise-memory-info'] });
  const ctx = await b.newContext({ viewport: { width: +(process.env.VW || 844), height: +(process.env.VH || 390) }, isMobile: true, hasTouch: true, deviceScaleFactor: +(process.env.DSF || 2),
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' });
  const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 500))); pg.on('console', m => { if (m.type() === 'error') errs.push('error: ' + m.text().slice(0, 300)); if (process.env.LOG) console.log('[page] ' + m.text().slice(0, 300)); });
  const sent = [];
  await pg.route(/cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/(.*)$/, (r, req) => { const p = req.url().split('three@0.128.0/')[1]; r.fulfill({ path: S + '/npm/node_modules/three/' + p, contentType: 'application/javascript' }); });
  await pg.route(/supabase/, (r, req) => {
    if (req.method() === 'POST' && /rfg_lag_report/.test(req.url())) { sent.push(req.postData()); return r.fulfill({ status: 201, body: '' }); }
    if (/supabase-js|esm|jsdelivr/.test(req.url())) return r.fulfill({ body: 'export const createClient=()=>({channel:()=>({on(){return this},subscribe(){return this},send(){},track(){} }),from:()=>({select(){return this},eq(){return this},upsert:async()=>({}),insert:async()=>({}),then(f){f({data:[]})}}),auth:{getSession:async()=>({data:{}}),onAuthStateChange(){} } });', contentType: 'application/javascript' });
    r.fulfill({ status: 200, body: '[]', contentType: 'application/json' });
  });
  await pg.route(/^http:\/\/mw\.test\/(.*)$/, (r, req) => {
    let p = decodeURIComponent(new URL(req.url()).pathname.slice(1) || 'index.html'); const f = path.join(ROOT, p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ path: f, contentType: TYPES[path.extname(f)] || 'application/octet-stream' });
  });
  await pg.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
  await pg.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window); window.__ft = []; window.__ftOn = false;
    // one entry per animation frame: every callback that ran for that frame added together
    let curT = -1;
    window.requestAnimationFrame = f => raf(t => { const a = performance.now(); try { f(t); } finally { if (window.__ftOn) { const d = performance.now() - a; if (t === curT) window.__ft[window.__ft.length - 1] += d; else { curT = t; window.__ft.push(d); } } } });
  });
  const cdp = await ctx.newCDPSession(pg);
  const t0 = Date.now();
  await pg.goto('http://mw.test/index.html?test=1' + (process.env.Q || ''));
  await pg.waitForFunction(() => window.__map && window.__map.ready, null, { timeout: 300000 });
  const boot = Date.now() - t0; console.log('booted', boot);
  const ev = (f, a) => pg.evaluate(f, a), wait = ms => pg.waitForTimeout(ms);
  await ev(() => { const M = window.__map; M.S.cash = 1e7; M.S.rep = 9999; try { M.closeCreator(); } catch (e) {} });
  await wait(1500);
  await ev(() => { const r = window.__map.rnd(); r.info.autoReset = false; const raf = window.requestAnimationFrame; window.__ri = [];
    const tick = () => { if (window.__ftOn) window.__ri.push([r.info.render.calls, r.info.render.triangles]); r.info.reset(); raf(tick); }; raf(tick); });
  const results = [];
  const sample = async (name, setup, during) => {
    await setup(); await wait(2500);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: SLOW });
    if (process.env.PROF) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 400 }); await cdp.send('Profiler.start'); }
    await ev(() => { window.__ft = []; window.__ri = []; window.__ftOn = true; if (window.__lag) window.__lag.reset(); });
    if (during) await during(); else await wait(SEC * 1000);
    await ev(() => { window.__ftOn = false; });
    let top = null;
    if (process.env.PROF) { const { profile } = await cdp.send('Profiler.stop'); const self = new Map(), byId = new Map(profile.nodes.map(n => [n.id, n])); const dts = profile.timeDeltas; let tot = 0;
      for (let i = 0; i < profile.samples.length; i++) { const n = byId.get(profile.samples[i]), f = n.callFrame, k = (f.functionName || '(anon)') + ':' + (f.lineNumber + 1) + (/three/.test(f.url) ? ' [three]' : ''); const d = dts[i] || 0; tot += d; self.set(k, (self.get(k) || 0) + d); }
      top = [...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, +(process.env.TOP || 25)).map(([k, v]) => k + ' ' + (100 * v / tot).toFixed(1) + '%'); }
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    const r = await ev(() => { const ft = window.__ft.slice().sort((a, b) => a - b), ri = window.__ri, q = p => ft.length ? +ft[Math.min(ft.length - 1, Math.floor(ft.length * p))].toFixed(1) : null;
      const calls = ri.map(x => x[0]).sort((a, b) => a - b), tris = ri.map(x => x[1]).sort((a, b) => a - b);
      const mean = ft.reduce((a, b) => a + b, 0) / Math.max(1, ft.length);
      return { frames: ft.length, jsMs: { mean: +mean.toFixed(1), p50: q(0.5), p95: q(0.95), worst: q(1) }, hitches: ft.filter(x => x > 50).length, calls: calls[calls.length >> 1], tris: tris[tris.length >> 1], heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : null }; });
    const lg = await ev(() => { const L = window.__lag; if (!L) return null; const d = L.pack(L.m); return { fps: d.fps, frameMs: d.frameMs, gameJs: d.jsMs, sec: d.sec, sub: d.sub, cbs: d.cbs, hitches: d.hitches, worst: d.worstHitches.slice(0, 2).map(h => ({ ms: h.ms, js: h.js, why: h.why, sec: h.sec, sub: h.sub, mode: h.mode, place: h.place })) }; });
    const o = { scene: name, slow: SLOW + 'x', ...r, lag: lg, top }; results.push(o); console.log(JSON.stringify(o));
  };
  const drive = async (x, z, yaw, time) => {
    await ev(`(() => { const M = window.__map; if (!M.S.car) { M.S.car = M.newCar('dodge_charger_srt_hellcat_widebody_2020'); } M.S.car.fuel = 100; M.foot.on = false; M.gbMode(false); M.startDrive(${x}, ${z}); M.setTime('${time || 'night'}'); })()`);
    for (let k = 0; k < 20; k++) { const ok = await ev(() => { const M = window.__map; if (M.foot.on) M.getIn(); const o = M.carObj(); return !!(o && o.userData.model); }); if (ok) break; await wait(1000); }
    await ev(`(() => { const M = window.__map, d = M.drvS(); Object.assign(d, { x: ${x}, z: ${z}, yaw: ${yaw}, v: 0 }); M.physReset(); })()`);
  };
  const hold = (gas) => ev(g => { window.__drvIn = () => ({ gas: g, brake: 0, steer: 0, hb: 0 }); }, gas);
  if (process.env.WARM) { await drive(1505, -700, 0, 'day'); await wait(+process.env.WARM * 1000); }
  if (SCENES.includes('world')) await sample('Stop Six at night, parked', () => drive(1516, -560, 0));
  if (SCENES.includes('day')) await sample('Stop Six by day, cruising', async () => { await drive(1505, -700, 0, 'day'); await hold(0.35); });
  if (SCENES.includes('fast')) await sample('Downtown by day, driving fast (streaming new blocks)', async () => { await drive(0, 400, Math.PI, 'day'); await hold(1); });
  if (SCENES.includes('foot')) await sample('On foot in Stop Six by day', async () => { await ev(() => { window.__drvIn = null; }); await drive(1505, -700, 0, 'day'); await ev(() => { const M = window.__map; M.getOut(); }); });
  await ev(() => { window.__drvIn = null; });
  // the reporter: with ?lagsend=1 it posts a minute (and the device row) to the server like a real phone would
  if (/lagsend=1/.test(process.env.Q || '')) { await ev(() => { window.__lag.roll(true); window.__lag.report('test note from lag-test'); }); await wait(3000); }
  const lag = await ev(() => window.__lag ? { stats: window.__lag.stats(), queue: window.__lag.queue.length, sample: window.__lag.queue.slice(0, 2) } : null);
  console.log(JSON.stringify({ bootMs: boot, lagReporter: lag && { queue: lag.queue, sql: lag.stats.sql }, postedReports: sent.length, posted: sent.map(x => { try { return JSON.parse(x).p_rows.map(r => r.kind + ':' + JSON.stringify(r.data).length + 'B'); } catch (e) { return x.slice(0, 80); } }), ERR: errs.slice(0, 8) }));
  if (process.env.OUT) fs.writeFileSync(process.env.OUT, JSON.stringify({ boot, results, lag, errs }, null, 1));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
