// Profiles PEOPLE.build (making one new person) in the 3D game: top functions by self time over N builds.
// S = folder with npm/node_modules/three (three@0.128.0). N = builds (default 4).
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'); const ROOT = path.resolve(__dirname, '..'), S = process.env.S;
(async () => {
  const b = await chromium.launch(); const pg = await (await b.newContext({ viewport: { width: 422, height: 195 } })).newPage();
  await pg.route(/three@0\.128\.0\/(.*)$/, (r, q) => r.fulfill({ path: S + '/npm/node_modules/three/' + q.url().split('three@0.128.0/')[1], contentType: 'application/javascript' }));
  await pg.route(/supabase|fonts\./, r => r.fulfill({ body: '[]' }));
  await pg.route(/^http:\/\/mw\.test\/(.*)$/, (r, q) => { const f = path.join(ROOT, decodeURIComponent(new URL(q.url()).pathname.slice(1) || 'index.html')); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' }); r.fulfill({ path: f }); });
  await pg.goto('http://mw.test/index.html?test=1'); await pg.waitForFunction(() => window.__map && window.__map.ready, null, { timeout: 300000 });
  const cdp = await pg.context().newCDPSession(pg);
  const N = +(process.env.N || 4);
  const warm = await pg.evaluate(() => { const P = window.__map.PEOPLE, t = performance.now(); P.build((() => { let sd = 9973; return P.randomLook(() => (sd = (sd * 16807) % 2147483647) / 2147483647, false); })(), 1); return performance.now() - t; });
  await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); await cdp.send('Profiler.start');
  const times = await pg.evaluate(N => { const P = window.__map.PEOPLE, out = []; for (let i = 0; i < N; i++) { const t = performance.now(); P.build((() => { let sd = 9973 * (i + 7); return P.randomLook(() => (sd = (sd * 16807) % 2147483647) / 2147483647, i % 2 === 1); })(), 1); out.push(Math.round(performance.now() - t)); } return out; }, N);
  const { profile } = await cdp.send('Profiler.stop');
  const self = new Map(), byId = new Map(profile.nodes.map(n => [n.id, n])); let tot = 0;
  profile.samples.forEach((s, i) => { const f = byId.get(s).callFrame, k = (f.functionName || '(anon)') + ':' + (f.lineNumber + 1) + (/three/.test(f.url) ? ' [three]' : ''); const d = profile.timeDeltas[i] || 0; tot += d; self.set(k, (self.get(k) || 0) + d); });
  console.log(JSON.stringify({ warm: Math.round(warm), times, keys: await pg.evaluate(() => Object.keys(window.__map.PEOPLE)) }));
  // inclusive time per function (a function's own time plus everything it called)
  const parent = new Map(); profile.nodes.forEach(n => (n.children || []).forEach(c => parent.set(c, n.id)));
  const incl = new Map(); profile.samples.forEach((s, i) => { const seen = new Set(); let id = s; const d = profile.timeDeltas[i] || 0; while (id != null) { const f = byId.get(id).callFrame, k = (f.functionName || '(anon)') + ':' + (f.lineNumber + 1); if (!seen.has(k)) { seen.add(k); incl.set(k, (incl.get(k) || 0) + d); } id = parent.get(id); } });
  console.log('--- inclusive'); [...incl.entries()].sort((a, b) => b[1] - a[1]).slice(0, 40).forEach(([k, v]) => console.log((100 * v / tot).toFixed(1) + '%  ' + k));
  console.log('--- self');
  [...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, 30).forEach(([k, v]) => console.log((100 * v / tot).toFixed(1) + '%  ' + k));
  await b.close();
})();
