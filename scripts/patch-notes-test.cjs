// Patch notes / What's new alerts (2026-12-08, Kimari: "Add patch note alerts to the game"). Headless Chromium on the real game.
// Serves this repo itself through Playwright (no web server needed). S = a folder holding npm/node_modules/three (three@0.128.0).
// OUT=dir saves screenshots. Checks: a brand-new player gets no card; a player from before patch notes gets the last 3 updates;
// dismissing remembers it; a player who missed two updates sees just those; Settings → Patch notes opens all of them with NEW tags;
// a newer patch-notes.json on the server shows the "New update is out" banner and Update saves and reloads into it.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), S = process.env.S, OUT = process.env.OUT, BASE = 'http://localhost:8790/';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const pg = await ctx.newPage();
  const errs = [], fail = [], ok = (c, m) => { if (!c) fail.push(m); console.log(c ? 'ok  ' : 'FAIL', m); };
  pg.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 600)));
  pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|supabase/i.test(m.text())) errs.push('console ' + m.text().slice(0, 300)); });
  let serverNotes = null; // when set, patch-notes.json on the "server" is this instead of the file
  const types = { '.html': 'text/html', '.js': 'application/javascript', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.mp3': 'audio/mpeg', '.webmanifest': 'application/manifest+json' };
  await ctx.route(/cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/(.*)$/, (r, req) => { const p = req.url().split('three@0.128.0/')[1]; r.fulfill({ path: S + '/npm/node_modules/three/' + p, contentType: 'application/javascript' }); });
  await ctx.route(/supabase/, r => r.fulfill({ body: 'export const createClient=()=>({channel:()=>({on(){return this},subscribe(){return this},send(){},track(){} }),from:()=>({select(){return this},eq(){return this},upsert:async()=>({}),insert:async()=>({}),then(f){f({data:[]})}}),auth:{getSession:async()=>({data:{}}),onAuthStateChange(){} } });', contentType: 'application/javascript' }));
  await ctx.route(/fonts\.(googleapis|gstatic)/, r => r.fulfill({ body: '', contentType: 'text/css' }));
  await ctx.route(u => u.href.startsWith(BASE), (r, req) => {
    const u = new URL(req.url()); let p = decodeURIComponent(u.pathname.slice(1)) || 'index.html';
    if (p === 'patch-notes.json' && serverNotes) return r.fulfill({ body: JSON.stringify(serverNotes), contentType: 'application/json' });
    const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ path: f, contentType: types[path.extname(f)] || 'application/octet-stream' });
  });
  const ev = (f, a) => pg.evaluate(f, a), wait = ms => pg.waitForTimeout(ms), shot = async n => { if (OUT) await pg.screenshot({ path: `${OUT}/${n}.png` }); };
  const open = async (q = '?test=1&patch=1') => { await pg.goto(BASE + 'index.html' + q); await pg.waitForFunction(() => window.__map && window.__map.ready && window.__pn, null, { timeout: 300000, polling: 1000 }); };
  const card = () => ev(() => { const el = document.getElementById('pn'); return el ? { title: el.querySelector('h2').textContent, ups: [...el.querySelectorAll('.pn-up h3')].map(h => h.firstChild.textContent), nw: el.querySelectorAll('.pn-up h3 i').length } : null; });
  const N = JSON.parse(fs.readFileSync(path.join(ROOT, 'patch-notes.json'), 'utf8')).notes;

  // 1. brand-new player: nothing shows, newest marked seen
  await open(); await wait(4000);
  ok(!(await card()), 'a brand-new player gets no What\'s new card');
  ok(await ev(() => localStorage.getItem('mw3d.patchSeen')) === N[0].id, 'and the newest update is marked seen');
  ok(await ev(n => window.__pn.BUILD === n, N[0].id), 'the game carries the same notes as patch-notes.json');

  // 2. a player from before patch notes (has a save, never saw notes): last 3 updates
  await ev(() => { try { window.__map.closeCreator(); } catch (e) {} localStorage.setItem('mw3d.save.v1', JSON.stringify(window.__map.S)); localStorage.removeItem('mw3d.patchSeen'); });
  await open(); await pg.waitForSelector('#pn.on', { timeout: 20000 }).catch(() => {}); await wait(500);
  let c = await card(); console.log(JSON.stringify(c)); await shot('01-whats-new');
  ok(c && c.title === "What's new" && c.ups.length === Math.min(3, N.length) && c.ups[0] === N[0].title, 'returning player sees What\'s new with the last 3 updates');
  ok(await ev(() => { const r = document.querySelector('#pn .pn-card').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1 && r.left >= 0 && r.right <= innerWidth + 1; }), 'the card fits on a landscape phone');
  await pg.click('#pn [data-pn]'); await wait(500);
  ok(!(await card()) && await ev(n => localStorage.getItem('mw3d.patchSeen') === n, N[0].id), "Let's ride closes it and remembers");
  await open(); await wait(4000);
  ok(!(await card()), 'no card the next time you open');

  // 3. missed two updates: shows just those
  await ev(id => localStorage.setItem('mw3d.patchSeen', id), N[2].id);
  await open(); await pg.waitForSelector('#pn.on', { timeout: 20000 }).catch(() => {}); await wait(400);
  c = await card(); ok(c && c.ups.length === 2 && c.ups[1] === N[1].title, 'missed two updates: the card shows those two');
  await pg.click('#pn [data-pn]'); await wait(400);

  // 4. Settings → Patch notes
  await ev(id => localStorage.setItem('mw3d.patchSeen', id), N[1].id);
  await pg.click('#phonebtn'); await wait(500); await pg.click('#ph-screen .app[data-id="settings"]'); await wait(400);
  const row = await ev(() => { const r = document.querySelector('[data-pnr]'); return r && r.textContent; });
  ok(row && /Patch notes/.test(row) && /1 new/.test(row), 'Settings has a Patch notes row with the new count: ' + row);
  await shot('02-settings'); await pg.click('[data-pnr]'); await wait(500);
  c = await card(); await shot('03-all-notes');
  ok(c && c.title === 'Patch notes' && c.ups.length === Math.min(15, N.length) && c.nw === 1, 'Patch notes lists every update with a NEW tag on the unseen one');
  await pg.click('#pn [data-pn]'); await wait(400);

  // 5. an update drops while you play: banner, Update saves and reloads into it
  serverNotes = { notes: [{ id: '2099-01-01.1', date: 'Jan 1, 2099', title: 'Test drop', items: ['Something new'] }].concat(N) };
  await ev(() => { window.__map.S.cash = 424242; });
  const got = await ev(() => window.__pn.check(true)); await wait(600); await shot('04-update-banner');
  ok(got === '2099-01-01.1' && await ev(() => !!document.querySelector('#pnbar.on') && /Test drop/.test(document.querySelector('#pnbar').textContent)), 'a newer update on the server shows the banner');
  const nav = pg.waitForRequest(r => r.isNavigationRequest() && /index\.html/.test(r.url()), { timeout: 60000 });
  await pg.click('#pnbar [data-b="up"]'); const url = (await nav).url();
  ok(/[?&]u=2099-01-01\.1/.test(url), 'Update reloads the game at a fresh address: ' + url);
  await pg.waitForFunction(() => window.__map && window.__map.ready && window.__pn, null, { timeout: 300000, polling: 1000 });
  ok(await ev(() => JSON.parse(localStorage.getItem('mw3d.save.v1')).cash === 424242), 'the game saved before reloading');
  ok(!/[?&]u=/.test(await ev(() => location.search)), 'the ?u= is tidied off the address');
  // Later snoozes it for the session
  await pg.waitForSelector('#pnbar.on', { timeout: 20000 }).catch(() => {});
  await ev(() => window.__pn.check(true)); await wait(500);
  if (await ev(() => !!document.querySelector('#pnbar'))) { await pg.click('#pnbar [data-b="later"]'); await wait(500); }
  await ev(() => window.__pn.check(true)); await wait(500);
  ok(!(await ev(() => !!document.querySelector('#pnbar'))), 'Later hides it until next time');
  serverNotes = null; await ev(() => window.__pn.check(true)); await wait(300);
  ok(!(await ev(() => !!document.querySelector('#pnbar'))), 'no banner when the server has the same update');

  console.log(fail.length ? 'FAIL ' + fail.length : 'PASS', 'ERR', errs.join('\n').slice(0, 2000) || 'none'); await b.close(); process.exit(fail.length || errs.length ? 1 : 0);
})();
