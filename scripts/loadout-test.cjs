// Loadout test (2026-11-29). Headless Chromium (Playwright), repo served by Playwright's router.
// S = folder holding npm/node_modules/three (three@0.128.0), OUT = screenshot folder. ONLY=pose|ui|logic|net
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const S = process.env.S, OUT = process.env.OUT || '.', ROOT = path.resolve(__dirname, '..'), ONLY = process.env.ONLY || '', want = k => !ONLY || ONLY.split(',').includes(k);
const TYPES = { html: 'text/html', js: 'application/javascript', json: 'application/json', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', m4a: 'audio/mp4', mp3: 'audio/mpeg', css: 'text/css', svg: 'image/svg+xml', glb: 'model/gltf-binary' };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] });
  const ctx = await b.newContext({ viewport: { width: +(process.env.VW || 844), height: +(process.env.VH || 390) }, hasTouch: true, isMobile: true, deviceScaleFactor: +(process.env.DPR || 1) });
  const X = +(process.env.X || 600), Z = +(process.env.Z || -150);
  const guns = [
    { id: 'g19', mag: 'std', inMag: 14, ch: 1, brace: true, draw: 'waist' },
    { id: 'g43x', mag: 'std', inMag: 9, ch: 1, brace: true },
    { id: 'arp', mag: 'm30', inMag: 29, ch: 1, brace: true, optic: true },
    { id: 'g21', mag: 'std', inMag: 12, ch: 1, brace: true },
    { id: 'g17', mag: 'x30', inMag: 29, ch: 1, brace: true, sw: true },
    { id: 'g26', mag: 'std', inMag: 9, ch: 1, brace: true },
  ];
  const save = { v: 1, made: true, name: 'Kimari', cash: 25000, bank: 0, car: { id: 'chevrolet_caprice_classic_box_chevy_1986', color: '#14161c', cond: { body: 100, lights: 100, tires: 100, engine: 100, trans: 100 }, fuel: 1, oil: 100, mods: {} }, at: { x: X, z: Z, yaw: 0, foot: true, fx: X + 3, fz: Z, fyaw: 0 },
    arms3d: { guns, eq: 0, ammo: { '9mm': 300, '10mm': 0, '5.56': 300, '.40': 0, '.45': 100 }, mags: { mag30: true }, kits: { switch: 0, frt: 0 } } };
  await ctx.addInitScript(s => { try { localStorage.setItem('mw3d.save.v1', s); } catch (e) {} }, JSON.stringify(save));
  const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 600)));
  pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|supabase/i.test(m.text())) errs.push('console ' + m.text().slice(0, 300)); });
  await pg.route(/cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/(.*)$/, (r, req) => { const p = req.url().split('three@0.128.0/')[1]; r.fulfill({ path: S + '/npm/node_modules/three/' + p, contentType: 'application/javascript' }); });
  await pg.route(/supabase|fonts\.(googleapis|gstatic)/, r => r.abort());
  await pg.route(/^http:\/\/game\.test\/(.*)$/, (r, req) => {
    const p = decodeURIComponent(new URL(req.url()).pathname).replace(/^\/+/, '') || 'index.html', f = path.join(ROOT, p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ path: f, contentType: TYPES[path.extname(f).slice(1)] || 'application/octet-stream' });
  });
  await pg.goto('http://game.test/index.html?test=1&net=local');
  await pg.waitForFunction(() => window.__map && window.__map.ready && window.__lo && window.__photo, null, { timeout: 400000, polling: 1000 });
  const ev = (f, a) => pg.evaluate(f, a), wait = ms => pg.waitForTimeout(ms);
  const shot = async (n, ms = 2500) => { await wait(ms); await pg.screenshot({ path: path.join(OUT, n + '.png'), timeout: 180000 }); console.log('shot', n); };
  const fail = []; const ok = (c, m) => { if (!c) fail.push(m); console.log(c ? 'ok  ' : 'FAIL', m); };
  await ev(() => { const M = window.__map; try { M.closeCreator(); } catch (e) {} if (window.__cops) window.__cops.COP.noPop = true; });
  await wait(4000);
  ok(await ev(() => window.__guns.foot.on), 'on foot');
  const st = await ev(() => { const a = window.__guns.A3(); return a.guns.map(g => g.id + '@' + g.at).join(' ') + ' eq ' + a.eq; });
  ok(/g19@aiwb/.test(st) && /g43x@safe/.test(st), 'old save migrated: equipped g19 (waist style) -> appendix, the rest in the safe: ' + st);
  // put guns on: everything everywhere
  const setAt = (m) => ev(m => { const a = window.__guns.A3(); for (const [i, at] of Object.entries(m)) a.guns[i].at = at; window.__lo.loMig(); return a.guns.map(g => g.id + '@' + g.at).join(' '); }, m);
  const cam = (yaw, dist, pitch, lift, off) => ev(([yaw, dist, pitch, lift, off]) => { const P = window.__photo, f = window.__guns.foot; if (!P.PM.on) P.pmOpen(); P.PM.pose = 0; P.PM.yaw = f.yaw + yaw; P.PM.dist = dist; P.PM.pitch = pitch; P.PM.lift = lift; P.PM.off.set(off || 0, 0, 0); }, [yaw, dist, pitch, lift, off]);
  if (want('pose')) {
    console.log(await setAt({ 0: 'hip', 1: 'ankle', 2: 'sling', 3: 'shoulder', 4: 'aiwb', 5: 'sob' }));
    await ev(() => { window.__guns.A3().eq = 0; window.__guns.S.wear = Object.assign({}, window.__guns.S.wear, { top: 'tee_white' }); try { window.__map.wearMe && window.__map.wearMe(); } catch (e) {} });
    await cam(Math.PI + 0.35, 2.4, 0.05, -0.35); await shot('01-front-right', 5000);
    await cam(Math.PI - 0.6, 2.4, 0.05, -0.35); await shot('02-front-left', 3000);
    await cam(0.35, 2.4, 0.08, -0.35); await shot('03-back', 3000);
    await cam(Math.PI / 2 + Math.PI, 2.0, -0.05, -0.75); await shot('04-side-low', 3000);
    console.log(await setAt({ 0: 'waistL', 1: 'purse', 2: 'bag1', 3: 'safe', 4: 'safe', 5: 'bag2' }));
    await cam(Math.PI + 0.35, 2.4, 0.05, -0.35); await shot('05-xdraw-front', 3000);
    await cam(0.35, 2.6, 0.12, -0.3); await shot('06-backpack', 3000);
    await ev(() => window.__photo.pmClose());
  }
  if (want('draw')) {
    console.log(await setAt({ 0: 'hip', 1: 'ankle', 2: 'sling', 3: 'shoulder', 4: 'safe', 5: 'sob' }));
    for (const [i, nm] of [[1, 'ankle'], [3, 'shoulder'], [5, 'sob']]) {
      await ev(i => { const G = window.__guns; G.GUN.want = false; G.GUN.d = 0; G.A3().eq = i; }, i); await wait(800);
      await ev(() => { window.__drawFreeze = 0.18; window.__guns.GUN.want = true; }); await cam(Math.PI + 1.0, 2.4, 0.05, -0.4); await shot('10-draw-' + nm + '-reach', 3000);
      await ev(() => { window.__drawFreeze = 0.55; }); await shot('11-draw-' + nm + '-pull', 2000);
      await ev(() => { window.__drawFreeze = null; window.__guns.GUN.want = false; window.__photo.pmClose(); }); await wait(1500);
    }
  }
  if (want('ui') || want('logic')) {
    console.log(await setAt({ 0: 'hip', 1: 'ankle', 2: 'sling', 3: 'safe', 4: 'safe', 5: 'safe' }));
    // switching guns through the strip
    await ev(() => { const G = window.__guns; G.A3().eq = 0; G.GUN.want = false; G.GUN.d = 0; });
    await wait(1500);
    ok(await ev(() => document.getElementById('lo-strip').classList.contains('on') && document.querySelectorAll('#lo-strip button').length === 3), 'gun strip shows the 3 guns on you');
    await shot('20-strip', 500);
    await ev(() => window.__lo.loSwitch(2)); await pg.waitForFunction(() => window.__guns.A3().eq === 2 && window.__guns.GUN.d > 0.98, null, { timeout: 90000, polling: 500 }).catch(() => {});
    const sw = await ev(() => { const G = window.__guns; return { eq: G.A3().eq, want: G.GUN.want, d: +G.GUN.d.toFixed(2) }; });
    ok(sw.eq === 2 && sw.want, 'switched to the AR: ' + JSON.stringify(sw));
    await shot('21-ar-out', 500);
    await ev(() => window.__lo.loSwitch(0)); await pg.waitForFunction(() => window.__guns.A3().eq === 0 && window.__guns.GUN.d > 0.98, null, { timeout: 120000, polling: 500 }).catch(() => {});
    ok(await ev(() => window.__guns.A3().eq === 0 && window.__guns.GUN.want), 'switched back to the Glock 19');
    // spare mags: none = slow reload
    const rl = await ev(() => { const G = window.__guns, g = G.eqGun(); g.spC = 0; g.sp = 0; g.inMag = 3; window.__lo.reload(); const d1 = G.GUN.reload && G.GUN.reload.dur; return d1; });
    ok(rl > 3, 'no spare mag: slow hand reload ' + rl);
    await pg.waitForFunction(() => !window.__guns.GUN.reload, null, { timeout: 180000, polling: 500 }).catch(() => {});
    const rl2 = await ev(() => { const G = window.__guns, g = G.eqGun(); g.spC = 2; g.sp = 2; g.inMag = 3; G.GUN.reload = null; window.__lo.reload(); return [G.GUN.reload && G.GUN.reload.dur, g.sp]; });
    ok(rl2[0] < 1.5, 'with a spare mag: normal reload ' + rl2[0]);
    await pg.waitForFunction(() => !window.__guns.GUN.reload, null, { timeout: 120000, polling: 500 }).catch(() => {});
    ok(await ev(() => window.__guns.eqGun().sp === 1), 'reload used one spare mag');
    // weight + print
    const wp = await ev(() => ({ kg: +window.__lo.loKg().toFixed(2), spd: +window.__lo.spd(1).toFixed(3), print: +window.__lo.loPrint().toFixed(2) }));
    ok(wp.kg > 4 && wp.spd < 1 && wp.print >= 0.75, 'G19 + 43X + AR: weight/speed/print ' + JSON.stringify(wp));
    await ev(() => { window.__guns.GUN.want = false; }); await wait(1500);
  }
  if (want('logic')) {
    // booking: per gun charges, safe guns stay
    const bk = await ev(() => {
      const G = window.__guns, a = G.A3(); a.guns.forEach((g, i) => g.at = ['hip', 'ankle', 'sling', 'safe', 'aiwb', 'trunk'][i]); window.__lo.loMig();
      G.S.jail = Object.assign(G.S.jail || {}, { rec: [{ n: 'x', ch: ['robbery'], days: 40 }] });
      const ch = ['unl_carry', 'switch', 'evade']; const r = window.__lo.book(ch, { inCar: false });
      const kept = a.guns.map(g => g.id + '@' + g.at); const ev = [...r.ev].map(g => g.id); a.guns.push(...r.stash);
      return { ch, kept, ev, stash: r.stash.map(g => g.id + '@' + g.at) };
    });
    console.log(JSON.stringify(bk));
    ok(bk.ch.filter(k => /^lo_felon_/.test(k)).length === 4 && bk.ch.includes('lo_sw_g17') && bk.ch.filter(k => /^lo_ucw_/.test(k)).length === 3 && !bk.ch.includes('switch') && !bk.ch.includes('unl_carry'), 'felon with 4 guns on him: 4 felon counts, 1 machine gun, 3 handgun UCWs');
    ok(bk.stash.length === 2 && bk.stash.some(s => /safe/.test(s)) && bk.stash.some(s => /trunk/.test(s)), 'safe + trunk guns not searched when arrested on foot');
    const days = await ev(ch => window.__jail.jDays(ch), bk.ch); console.log('days', days);
    // traffic stop question
    const stp = await ev(() => { const st = { why: 'Speeding', fine: 200 }; const m = window.__lo.stopMenu(st); return m && m.sub; });
    ok(/Any weapons/.test(stp || ''), 'traffic stop asks about weapons: ' + stp);
    await ev(() => { window.__guns.S.jail.rec = []; });
  }
  if (want('ui')) {
    await ev(() => { const G = window.__guns; G.S.jail = { rec: [] }; const pb = document.getElementById('phonebtn'); if (pb) pb.click(); });
    await wait(1500); await ev(() => { const a = document.querySelector('.app[data-id="amazin"]'); if (a) a.click(); });
    await wait(1000);
    await ev(() => { document.querySelectorAll('.az-tab').forEach(b => { if (b.dataset.tab === 'load') b.click(); }); });
    await shot('30-loadout-tab', 2500);
    await ev(() => { const el = document.querySelector('.ph-body'); if (el) el.scrollTop = 600; }); await shot('31-loadout-tab-scroll', 800);
    await ev(() => { window.__lo.LO.pick = 'aiwb'; window.__guns.azRender(); }); await shot('32-pick-appendix', 1200);
    await ev(() => { const x = document.querySelector('#phone .ph-close, #phonebtn'); if (x) x.click(); });
  }
  if (want('net')) {
    await ev(() => window.__net.netJoin('eastgate'));
    await pg.waitForFunction(() => window.__net.NET.status === 'on', null, { timeout: 60000, polling: 500 });
    await ev(() => {
      const ch = new BroadcastChannel('rfg:eastgate'), NET = window.__net.NET, f = window.__guns.foot, t0 = Date.now();
      const F = window.__fake = { ch, q: 0, got: [] };
      const look = { skin: '#6b4429', hair: '#111111', hairStyle: 'locs', top: 'tee_white', bottom: 'jeans_black', shoes: 'mk_jordan_bred', hat: 'no_hat', facialHair: 'goatee', extras: [] };
      const x = f.x + 1.6, z = f.z + 0.2;
      F.timer = setInterval(() => {
        ch.postMessage({ k: '_p', id: 'F2', t: t0 });
        if (!F.said || Date.now() - F.said > 3000) { F.said = Date.now(); ch.postMessage({ k: 'h', id: 'F2', n: 'Lawrence', m: 'chevrolet_caprice_classic_box_chevy_1986', m3: 'chevrolet_caprice_classic_box_chevy_1986', v: { paint: '#6a1fb3' }, l: {}, t: 1, lk: look, gn: { id: 'g19', m: 'std' }, gs: 'aiwb', lo: [[{ id: 'arp', m: 'm30', o: 1 }, 'sling'], [{ id: 'g21', m: 'std' }, 'hip'], [{ id: 'g26', m: 'std' }, 'sob']], bp: 0 }); }
        ch.postMessage({ k: 's', id: 'F2', q: ++F.q, x, z, h: -f.yaw, v: 0, r: 0, a: 0, c: 0, f: 0 });
        const q = NET.peers.get('F2'); if (q) q.seen = performance.now() / 1000 + 1e5;
      }, 100);
      ch.onmessage = e => { if (e.data && e.data.k === 'h' && e.data.lo) F.got.push(JSON.stringify({ gs: e.data.gs, lo: e.data.lo.map(x => x[1]), bp: e.data.bp })); };
    });
    await pg.waitForFunction(() => { const q = window.__net.NET.peers.get('F2'); return q && q.view && q.view.lo && q.view.lo.size >= 3; }, null, { timeout: 120000, polling: 500 }).catch(() => {});
    const peer = await ev(() => { const q = window.__net.NET.peers.get('F2'); return q ? { gs: q.gs, lo: (q.lo || []).map(g => g.id + '@' + g.at), drawn: q.view && q.view.lo ? q.view.lo.size : -1 } : null; });
    ok(peer && peer.gs === 'aiwb' && peer.lo.length === 3 && peer.drawn >= 3, 'friend\'s guns on their body: ' + JSON.stringify(peer));
    await cam(Math.PI + 0.9, 3.4, 0.08, -0.3, 0.8); await shot('40-online-friend', 5000);
    await ev(() => window.__photo.pmClose());
    const got = await ev(() => window.__fake.got.slice(-1)[0]); console.log('my hello', got);
    ok(!!got, 'my loadout goes out in my hello');
  }
  console.log('errors', errs.length ? errs.slice(0, 8).join('\n') : 'none');
  console.log(fail.length ? 'FAILED ' + fail.length + ': ' + fail.join(' | ') : 'ALL OK');
  await b.close();
})();
