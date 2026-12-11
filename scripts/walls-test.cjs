// Invisible walls test (2026-12-11). On foot you should only bump into what's drawn. Headless Chromium (Playwright), repo
// files served by Playwright's router. S = folder holding npm/node_modules/three (three@0.128.0). OUT = screenshot folder.
// Checks:
//   - city houses: the lot block is swapped for the pieces you can see; side yards / back yards are open on foot, the
//     whole lot stays solid for cars only (walk flag); you can actually walk down a side yard
//   - banks / Vega / rim shops: the lot-wide block is cut to the design; the door is reachable and most of the lot is open
//   - parked cars: a box only counts while its car is drawn (cleared for a meet / stolen -> not solid)
//   - water towers: open between the legs
//   - every walk-in door (real places + generic store doors) can be reached on foot from the street
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const S = process.env.S, OUT = process.env.OUT || '.', ROOT = path.resolve(__dirname, '..');
const TYPES = { html: 'text/html', js: 'application/javascript', json: 'application/json', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', m4a: 'audio/mp4', mp3: 'audio/mpeg', css: 'text/css', svg: 'image/svg+xml', glb: 'model/gltf-binary' };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 600)));
  pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|supabase/i.test(m.text())) errs.push('console ' + m.text().slice(0, 300)); if (/lmSolids/.test(m.text())) errs.push(m.text()); });
  await pg.route(/cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/(.*)$/, (r, req) => { const p = req.url().split('three@0.128.0/')[1]; r.fulfill({ path: S + '/npm/node_modules/three/' + p, contentType: 'application/javascript' }); });
  await pg.route(/supabase|fonts\.(googleapis|gstatic)/, r => r.abort());
  await pg.route(/^http:\/\/game\.test\/(.*)$/, (r, req) => {
    const p = decodeURIComponent(new URL(req.url()).pathname).replace(/^\/+/, '') || 'index.html', f = path.join(ROOT, p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ path: f, contentType: TYPES[path.extname(f).slice(1)] || 'application/octet-stream' });
  });
  await pg.goto('http://game.test/index.html?test=1&net=local');
  await pg.waitForFunction(() => window.__map && window.__map.ready && window.__uq && window.__moves && window.__walls, null, { timeout: 600000, polling: 1000 });
  const ev = (f, a) => pg.evaluate(f, a), wait = ms => pg.waitForTimeout(ms);
  const fail = []; const ok = (c, m) => { if (!c) fail.push(m); console.log(c ? 'ok  ' : 'FAIL', m); };
  await ev(() => { try { window.__map.closeCreator(); } catch (e) {} if (window.__cops) window.__cops.COP.noPop = true; });
  await wait(1500);
  // in-page helpers: the same push-out on-foot movement uses (walk-flagged strips and empty parking spots don't count)
  await ev(() => {
    const W = window.__walls;
    window.__wt = {
      free(x, z, R = 0.35) { return !W.solids.at(x, z).some(b => !b.walk && !W.pkOff(b) && x > b.x0 - R && x < b.x1 + R && z > b.z0 - R && z < b.z1 + R); },
      tp(x, z) { const M = window.__map, f = M.foot; f.x = x; f.z = z; f.vx = f.vz = 0; f.target = null; f.holder.position.set(x, 0, z); M.drv.x = x; M.drv.z = z; },
      // BFS on a 0.5 m grid from the edge of an 80 m window: how close to (x, z) can you get on foot
      reach(x, z) { const Sx = 0.5, N = 160, ox = x - 40, oz = z - 40, st = new Uint8Array(N * N), q = []; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (!this.free(ox + i * Sx, oz + j * Sx)) st[i * N + j] = 2;
        for (let i = 0; i < N; i++) for (const j of [0, N - 1]) for (const [a, c] of [[i, j], [j, i]]) if (!st[a * N + c]) { st[a * N + c] = 1; q.push(a * N + c); }
        let best = 1e9; while (q.length) { const k = q.pop(), i = (k / N) | 0, j = k % N, d = Math.hypot(ox + i * Sx - x, oz + j * Sx - z); if (d < best) best = d; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, c = j + dj; if (a < 0 || c < 0 || a >= N || c >= N) continue; const kk = a * N + c; if (!st[kk]) { st[kk] = 1; q.push(kk); } } }
        return best; }
    };
  });

  // 1) city houses around Weatherford East: wait for the cells, then look at each built house
  await ev(() => window.__wt.tp(-4130, -680));
  await pg.waitForFunction(() => window.__uq.HS.list.filter(H => H.solidDone && Math.hypot(H.cx + 4130, H.cz + 680) < 120).length >= 8, null, { timeout: 180000, polling: 500 }).catch(() => {});
  const hs = await ev(() => {
    const W = window.__walls, U = window.__uq, out = { n: 0, lotSolid: 0, sideOpen: 0, sideTried: 0, carLot: 0, pieces: 0 };
    for (const H of U.HS.list) {
      if (!H.solidDone || Math.hypot(H.cx + 4130, H.cz + 680) > 160) continue; out.n++;
      const r = U.recipe(H), list = W.solids.at(H.cx, H.cz).filter(b => b.x0 <= H.cx + 0.01 && b.x1 >= H.cx - 0.01 && b.z0 <= H.cz + 0.01 && b.z1 >= H.cz - 0.01);
      const lw = r.lw, ld = r.ld, cs = Math.cos(H.ry), sn = Math.sin(H.ry), L = (x, z) => [H.cx + x * cs + z * sn, H.cz - x * sn + z * cs];
      if (list.some(b => b.walk && b.k === 'lot')) out.carLot++;
      if (list.some(b => !b.walk && Math.abs((b.x1 - b.x0) * (b.z1 - b.z0) - lw * ld) < 0.5)) out.lotSolid++;
      // the side yard: just inside the lot edge, halfway back, on whichever side is wider than a person
      const half = (lw - r.bw) / 2; if (half > 1.6) { out.sideTried++; for (const sx of [1, -1]) { const [x, z] = L(sx * (lw / 2 - 0.45), 0); if (window.__wt.free(x, z)) { out.sideOpen++; break; } } }
    }
    out.pieces = 0; const seen = new Set(); for (const l of W.solids.m.values()) for (const b of l) if (!seen.has(b)) { seen.add(b); if (b.k === 'house') out.pieces++; }
    return out;
  });
  console.log('houses', JSON.stringify(hs));
  ok(hs.n >= 8, `city houses built near the player: ${hs.n}`);
  ok(hs.lotSolid === 0, `no house keeps a solid block over its whole lot (${hs.lotSolid})`);
  ok(hs.carLot === hs.n, `each lot is still solid for cars only (${hs.carLot}/${hs.n})`);
  ok(hs.sideTried === 0 || hs.sideOpen / hs.sideTried > 0.8, `side yards open on foot: ${hs.sideOpen}/${hs.sideTried}`);
  // really walk it: stand in a side yard and hold up along the house
  const walk = await ev(async () => {
    const U = window.__uq; let pick = null;
    for (const H of U.HS.list) { if (!H.solidDone || Math.hypot(H.cx + 4130, H.cz + 680) > 160) continue; const r = U.recipe(H); if ((r.lw - r.bw) / 2 > 2 && !r.privacy && !r.fence) { pick = { H, r }; break; } }
    if (!pick) return null;
    const { H, r } = pick, cs = Math.cos(H.ry), sn = Math.sin(H.ry), L = (x, z) => [H.cx + x * cs + z * sn, H.cz - x * sn + z * cs];
    let sx = 1; for (const s of [1, -1]) { const [x, z] = L(s * (r.lw / 2 - 0.6), -r.ld / 2 + 1); if (window.__wt.free(x, z)) { sx = s; break; } }
    const [x0, z0] = L(sx * (r.lw / 2 - 0.6), -r.ld / 2 + 1), [x1, z1] = L(sx * (r.lw / 2 - 0.6), r.ld / 2 - 1);
    window.__wt.tp(x0, z0); const f = window.__map.foot; f.target = new (window.__map.ELAB.THREE.Vector3)(x1, 0, z1);
    // headless runs at a frame or two a second: keep going while you're still getting closer
    let last = 1e9; for (let t = 0; t < 90; t++) { await new Promise(res => setTimeout(res, 3000)); const d = Math.hypot(f.x - x1, f.z - z1); if (d < 1 || d > last - 0.05) break; last = d; if (!f.target) f.target = new (window.__map.ELAB.THREE.Vector3)(x1, 0, z1); }
    return { want: Math.hypot(x1 - x0, z1 - z0), got: Math.hypot(f.x - x0, f.z - z0), left: Math.hypot(f.x - x1, f.z - z1) };
  });
  console.log('side-yard walk', JSON.stringify(walk));
  ok(!walk || walk.left < 1.5, `walked the length of a side yard (${walk ? walk.got.toFixed(1) + ' of ' + walk.want.toFixed(1) + ' m' : 'no wide yard here'})`);
  if (OUT) await pg.screenshot({ path: path.join(OUT, 'walls-side-yard.png') });

  // 2) banks / Vega / rim shops
  await pg.waitForFunction(() => window.__walls.LM.solidN > 0, null, { timeout: 120000, polling: 500 }).catch(() => {});
  const lm = await ev(() => {
    const W = window.__walls, P = window.__map.places(), out = { spots: W.LM.spots.length, n: W.LM.solidN || 0, left: 0, frac: [], doors: [] };
    for (const S of W.LM.spots) {
      if (S.so) out.left++;
      if (!S.rs) continue;
      const a = S.rs.reduce((t, o) => t + (o.x1 - o.x0) * (o.z1 - o.z0), 0); out.frac.push(a / (S.lw * S.ld));
    }
    for (const p of P) if (p.type === 'bank' || p.type === 'rims') { if (Math.hypot(p.x, p.z) > 1200) continue; out.doors.push([p.id, +window.__wt.reach(p.x, p.z).toFixed(1)]); }
    return out;
  });
  const avg = lm.frac.reduce((t, x) => t + x, 0) / Math.max(1, lm.frac.length);
  console.log('landmarks', lm.spots, 'solids', lm.n, 'avg lot share', avg.toFixed(2), 'doors', JSON.stringify(lm.doors.slice(0, 8)));
  ok(lm.n > 0 && lm.left === 0, `bank/shop lot blocks cut to the design (${lm.n} pieces, ${lm.left} left whole)`);
  ok(avg < 0.75, `banks and shops leave their lots open: ${(avg * 100).toFixed(0)}% of the lot is solid on average`);
  ok(lm.doors.every(d => d[1] < 6), `bank and rim shop doors reachable on foot (${lm.doors.filter(d => d[1] >= 6).map(d => d[0]).join(', ') || 'all'})`);
  await ev(() => window.__wt.tp(225, 530)); await wait(4000);
  if (OUT) await pg.screenshot({ path: path.join(OUT, 'walls-bank.png') });

  // 3) parked cars: box only while the car is drawn
  const pk = await ev(() => {
    const W = window.__walls, seen = new Set(), boxes = []; for (const l of W.solids.m.values()) for (const b of l) if (b.park && !seen.has(b)) { seen.add(b); boxes.push(b); }
    const linked = boxes.filter(b => b.sp && b.sp.length).length, on0 = boxes.filter(b => !W.pkOff(b)).length;
    const prev = W.PK.skip; W.PK.skip = () => true; const onSkip = boxes.filter(b => b.sp && b.sp.length && !W.pkOff(b)).length; W.PK.skip = prev;
    return { boxes: boxes.length, linked, on0, onSkip };
  });
  console.log('parked', JSON.stringify(pk));
  ok(pk.linked > pk.boxes * 0.9, `parked boxes tied to the car drawn there: ${pk.linked}/${pk.boxes}`);
  ok(pk.onSkip === 0, `a spot cleared for a meet (or stolen) is not solid (${pk.onSkip} still solid)`);

  // 4) water towers
  const wt = await ev(() => { const W = window.__walls, seen = new Set(), legs = []; for (const l of W.solids.m.values()) for (const b of l) if (b.k === 'watertower' && !seen.has(b)) { seen.add(b); legs.push(b); } return { legs: legs.length, big: legs.filter(b => b.x1 - b.x0 > 1).length, center: window.__wt.free(-55.5, 1994.5) }; });
  console.log('water towers', JSON.stringify(wt));
  ok(wt.big === 0 && wt.center, `water towers: ${wt.legs} legs, no block under the tank, open in the middle`);

  // 5) every walk-in door reachable from the street
  const dr = await ev(() => {
    const P = window.__map.places(), all = [...P], seen = new Set(P); for (const g of window.__bld.gen) if (!seen.has(g)) all.push(g);
    const T = new Set(['repair', 'perf', 'visual', 'rims', 'chop', 'gas', 'corner', 'food', 'clothing', 'mall', 'pawn', 'dispensary', 'plug', 'trap', 'bank', 'property', 'studio', 'hospital', 'police', 'court', 'realty', 'dealer', 'usedlot']);
    const bad = []; let n = 0;
    for (const p of all) { if (!p.gen && !T.has(p.type)) continue; n++; const lim = p.gen ? 6 : 24, d = window.__wt.reach(p.x, p.z); if (d > lim - 0.5) bad.push([p.id, p.name, Math.round(p.x), Math.round(p.z), +d.toFixed(1)]); }
    return { n, bad };
  });
  console.log('doors', dr.n, 'unreachable', JSON.stringify(dr.bad.slice(0, 10)));
  ok(dr.bad.length === 0, `all ${dr.n} walk-in doors reachable on foot (${dr.bad.length} not)`);

  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  console.log(fail.length ? `\n${fail.length} FAILED` : '\nPASS');
  await b.close(); process.exit(fail.length ? 1 : 0);
})();
