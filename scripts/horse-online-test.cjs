// Horses online (2026-11-30). Two players on ?net=local. Kimari saddles up and gallops past Lawrence: Lawrence sees
// her on the horse (same coat, gait from her speed, her in the saddle, name tag up high) and hears the hooves. When she
// gets off, the horse goes away on his screen too.
// Serves the repo from disk (http://mw.local). S = folder with npm/node_modules/three, OUT = screenshots.
const { chromium } = require('playwright');
const PORT = process.env.PORT || 8790, S = process.env.S, OUT = process.env.OUT;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  await ctx.route(/cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/(.*)$/, r => { const p = r.request().url().split('three@0.128.0/')[1]; r.fulfill({ path: S + '/npm/node_modules/three/' + p, contentType: 'application/javascript' }); });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ body: '', contentType: 'text/css' }));
  const path = require('path'), fs = require('fs'), ROOT = process.env.ROOT || path.join(__dirname, '..');
  const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.m4a': 'audio/mp4', '.mp3': 'audio/mpeg', '.webmanifest': 'application/manifest+json', '.css': 'text/css' };
  await ctx.route(/^http:\/\/mw\.local\//, r => { const u = new URL(r.request().url()), f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' }); r.fulfill({ path: f, contentType: TYPES[path.extname(f)] || 'application/octet-stream' }); });
  const LAND = 'land_bluebonnet';
  const errs = [], fail = [], T0 = Date.now(), ok = (c, m) => { if (!c) fail.push(m); console.log(c ? 'ok  ' : 'FAIL', m, '@' + ((Date.now() - T0) / 1000 | 0) + 's'); };
  const open = async (tag, name, own) => {
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(tag + ' ' + e.message)); p.on('crash', () => console.log(tag, 'CRASHED')); p.on('close', () => console.log(tag, 'closed')); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|supabase/i.test(m.text())) errs.push(tag + ' console ' + m.text().slice(0, 300)); });
    await p.goto('http://mw.local/index.html?net=local&test=1'); await p.waitForFunction(() => window.__map && window.__map.ready, null, { timeout: 300000, polling: 1000 });
    await p.evaluate(([name, own, id]) => { const M = window.__map; try { M.closeCreator(); } catch (e) {} M.S.name = name; M.S.uid = 'u' + name.toLowerCase(); M.S.props = M.S.props.filter(x => x !== id); M.S.homes = {}; M.S.lots = {}; if (own) M.S.props.push(id); M.S.cash = 2e6; }, [name, own, LAND]);
    await p.evaluate(() => window.__net.netJoin('eastgate'));
    await p.waitForFunction(() => window.__net.NET.status === 'on', null, { timeout: 120000, polling: 500 });
    await p.evaluate(() => setInterval(() => { for (const q of window.__net.NET.peers.values()) q.seen = Math.max(q.seen, performance.now() / 1000 - 1); }, 200));
    return p;
  };
  const pump = async (pages, n) => { for (let i = 0; i < n; i++) for (const p of pages) await p.evaluate(() => { for (let k = 0; k < 4; k++) { window.__net.netTick(0.05);  } }); };
  const shot = async (p, n) => { if (!OUT) return; try { await p.bringToFront(); await p.waitForTimeout(2500); await p.screenshot({ path: `${OUT}/${n}.png`, timeout: 90000 }); } catch (e) { console.log('shot failed', n, e.message.split('\n')[0]); } };
  const A = await open('A', 'Kimari', true), B = await open('B', 'Lawrence', false);
  const at = await A.evaluate(id => { const p = window.__map.places().find(q => q.id === id); return [p.x, p.z]; }, LAND);
  const put = (p, x, z, yaw) => p.evaluate(([x, z, yaw]) => { const M = window.__map; M.startDrive(x, z); M.getOut(); const f = M.foot; f.x = x; f.z = z; f.target = null; f.yaw = f.camYaw = yaw; f.holder.position.set(x, 0, z); f.holder.rotation.y = yaw; }, [x, z, yaw]);
  await put(A, at[0] + 14, at[1] - 12, Math.PI / 2); await put(B, at[0], at[1], 0);
  await pump([A, B], 20);
  const on = await A.evaluate(() => window.__horse.mount(2) && window.__horse.HRS.on);
  ok(on, 'Kimari saddles up');
  await pump([A, B], 15);
  const seen = await B.evaluate(() => { const q = [...window.__net.NET.peers.values()][0]; return { hrs: q && q.hrs, horse: !!(q && q.view && q.view.hrs && q.view.hrs.g.parent) }; });
  ok(seen.hrs === 3 && seen.horse, 'Lawrence sees her on the horse (coat 3) ' + JSON.stringify(seen));
  await B.evaluate(() => { const c = window.__horse.ctx(); if (c) c.resume(); });
  // she gallops past him
  const ride = async (n) => { for (let i = 0; i < n; i++) { await A.evaluate(() => { const j = window.__horse.joy; j.x = 0; j.y = -1; window.__map.foot.camYaw = Math.PI / 2; for (let k = 0; k < 4; k++) { window.__motion.foot(0.05); window.__net.netTick(0.05); } }); await B.evaluate(() => { for (let k = 0; k < 4; k++) window.__net.netTick(0.05); }); } };
  await shot(B, 'H0-friend-saddled-up');
  await ride(3); await shot(B, 'H1-friend-rides-by');
  await ride(22);
  const g = await B.evaluate(() => { const q = [...window.__net.NET.peers.values()][0], v = q.view; return { hsp: q.hsp, gait: v.hrs && v.hrs.gait, label: v.label && +v.label.position.y.toFixed(2), rootY: v.P && +v.P.root.position.y.toFixed(2), clops: window.__horse.SND.n || 0, d: +Math.hypot(q.x - window.__map.foot.x, q.z - window.__map.foot.z).toFixed(1) }; });
  ok(g.hsp > 9 && (g.gait === 'gallop' || g.gait === 'canter') && g.rootY > 0.6 && g.label > 3, 'on his screen she canters/gallops, sat up, name tag high ' + JSON.stringify(g));
  console.log('  hooves heard on B:', g.clops);
  const mine = await A.evaluate(() => window.__horse.SND.n || 0); console.log('  hooves heard on A:', mine);
  // she gets off
  await A.evaluate(() => { const j = window.__horse.joy; j.y = 0; window.__horse.off(); }); await pump([A, B], 15);
  const gone = await B.evaluate(() => { const q = [...window.__net.NET.peers.values()][0]; return { hrs: q.hrs, horse: !!(q.view && q.view.hrs), rootY: q.view && q.view.P && +q.view.P.root.position.y.toFixed(2) }; });
  ok(!gone.hrs && !gone.horse && gone.rootY < 0.1, 'she gets off: the horse is gone on his screen too ' + JSON.stringify(gone));
  console.log('errors', errs.length ? errs.join('\n') : 'none');
  console.log(fail.length ? `FAILED ${fail.length}` : 'ALL OK');
  await b.close(); process.exit(fail.length || errs.length ? 1 : 0);
})();
