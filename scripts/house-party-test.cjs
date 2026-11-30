// House parties (2026-11-29). Two players on ?net=local (BroadcastChannel). Kimari builds a house on her land and
// throws a party from its menu ($2,500): the house fills up (dancers + people mingling), Lawrence gets a party invite,
// goes over and sees the party too. Sleeping ends it.
// PORT (default 8790, a static server on the repo), S = folder with npm/node_modules/three, OUT = screenshots.
const { chromium } = require('playwright');
const PORT = process.env.PORT || 8790, S = process.env.S, OUT = process.env.OUT;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
  const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  await ctx.route(/cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/(.*)$/, r => { const p = r.request().url().split('three@0.128.0/')[1]; r.fulfill({ path: S + '/npm/node_modules/three/' + p, contentType: 'application/javascript' }); });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ body: '', contentType: 'text/css' }));
  const LAND = 'land_bluebonnet';
  const errs = [], fail = [], T0 = Date.now(), ok = (c, m) => { if (!c) fail.push(m); console.log(c ? 'ok  ' : 'FAIL', m, '@' + ((Date.now() - T0) / 1000 | 0) + 's'); };
  const open = async (tag, name, own) => {
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(tag + ' ' + e.message)); p.on('crash', () => console.log(tag, 'CRASHED')); p.on('close', () => console.log(tag, 'closed')); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|supabase/i.test(m.text())) errs.push(tag + ' console ' + m.text().slice(0, 300)); });
    await p.goto(`http://localhost:${PORT}/index.html?net=local&test=1`); await p.waitForFunction(() => window.__map && window.__map.ready, null, { timeout: 300000, polling: 1000 });
    await p.evaluate(([name, own, id]) => { const M = window.__map; try { M.closeCreator(); } catch (e) {} M.S.name = name; M.S.uid = 'u' + name.toLowerCase(); M.S.props = M.S.props.filter(x => x !== id); M.S.homes = {}; M.S.lots = {}; if (own) M.S.props.push(id); M.S.cash = 2e6; }, [name, own, LAND]);
    await p.evaluate(() => window.__net.netJoin('eastgate'));
    await p.waitForFunction(() => window.__net.NET.status === 'on', null, { timeout: 120000, polling: 500 });
    await p.evaluate(() => setInterval(() => { for (const q of window.__net.NET.peers.values()) q.seen = Math.max(q.seen, performance.now() / 1000 - 1); }, 200));
    return p;
  };
  const pump = async (pages, n) => { for (let i = 0; i < n; i++) for (const p of pages) await p.evaluate(() => { for (let k = 0; k < 4; k++) { window.__net.netTick(0.05); window.__hn.tick(0.05); window.__est.tick(0.05); } }); };
  const shot = async (p, n) => { if (!OUT) return; try { await p.bringToFront(); await p.waitForTimeout(2500); await p.screenshot({ path: `${OUT}/${n}.png`, timeout: 90000 }); } catch (e) { console.log('shot failed', n, e.message.split('\n')[0]); } };
  const A = await open('A', 'Kimari', true), B = await open('B', 'Lawrence', false);
  await pump([A, B], 20);
  // Kimari's house on her land
  await A.evaluate(id => window.__map.enter(id), LAND); await A.waitForTimeout(1500);
  await A.evaluate(() => { const h = window.__home; if (!h.DECO.on) h.decoStart(); h.buildMode(); h.usePreset('one'); h.usePreset('one'); h.decoEnd(); });
  await A.evaluate(() => window.__map.leave()); await A.waitForTimeout(500);
  const m0 = await A.evaluate(id => { const M = window.__map, p = M.places().find(q => q.id === id), m = M.MENUS.buyProp(p); return m.rows.map(r => r.t + ' | ' + r.btn); }, LAND);
  ok(m0.some(r => /Throw a house party \| Party \$2,500/.test(r)), 'house menu has Throw a house party ' + JSON.stringify(m0));
  const thrown = await A.evaluate(id => { const M = window.__map, p = M.places().find(q => q.id === id), c0 = M.S.cash, m = M.MENUS.buyProp(p), r = m.rows.find(x => /Throw a house party/.test(x.t)); r.act(); return { paid: c0 - M.S.cash, on: window.__home.PARTY.partyAt(p) }; }, LAND);
  ok(thrown.paid === 2500 && thrown.on, 'party thrown for $2,500 ' + JSON.stringify(thrown));
  await pump([A, B], 30); await B.waitForTimeout(1000); await pump([A, B], 10);
  const inv = await B.evaluate(() => { const m = document.getElementById('menu'); return { open: m && !m.hidden && getComputedStyle(m).display !== 'none', t: m ? m.textContent.slice(0, 200) : '' }; });
  ok(/house party/.test(inv.t) && /Go over/.test(inv.t), 'Lawrence gets the party invite ' + JSON.stringify(inv));
  // Kimari goes in: the house is full
  await A.evaluate(id => window.__map.enter(id), LAND);
  await A.waitForFunction(() => { const IN = window.__home.IN; return IN.people && IN.people.filter(q => q.P).length >= 6; }, null, { timeout: 90000, polling: 500 }).catch(() => {});
  const inA = await A.evaluate(() => { const IN = window.__home.IN; return { dance: IN.people.filter(q => q.kind === 'dance').length, walk: IN.people.filter(q => q.kind === 'walk').length, shown: IN.people.filter(q => q.P).length, near: IN.people.filter(q => Math.hypot(q.x - IN.pos.x, q.z - IN.pos.z) < 12).length }; });
  ok(inA.dance === 5 && inA.walk === 3 && inA.near >= 6, 'Kimari\'s house is full: 5 dancing, 3 mingling ' + JSON.stringify(inA));
  await A.evaluate(() => { const IN = window.__home.IN; window.__home.LOOK.pitch = 1.0; }); await shot(A, '90-house-party-host');
  // Lawrence goes over
  await B.evaluate(() => { const b = [...document.querySelectorAll('#menu button')].find(x => /Go/.test(x.textContent)); if (b) b.click(); });
  await B.waitForFunction(() => window.__home.H.on, null, { timeout: 20000, polling: 250 }).catch(() => {});
  await B.waitForFunction(() => { const IN = window.__home.IN; return IN.people && IN.people.filter(q => q.P).length >= 6; }, null, { timeout: 90000, polling: 500 }).catch(() => {});
  const inB = await B.evaluate(() => { const IN = window.__home.IN, h = window.__home; return { visit: !!h.H.visit, who: h.H.visit && h.H.visit.name, dance: (IN.people || []).filter(q => q.kind === 'dance').length }; });
  ok(inB.visit && inB.who === 'Kimari' && inB.dance === 5, 'Lawrence is at the party too ' + JSON.stringify(inB));
  await B.evaluate(() => { window.__home.LOOK.pitch = 1.0; }); await shot(B, '91-house-party-guest');
  // sleeping ends it
  const after = await A.evaluate(id => { const M = window.__map, p = M.places().find(q => q.id === id); window.__home.PAY.sleep(); return window.__home.PARTY.partyAt(p); }, LAND);
  ok(!after, 'the party ends when you sleep');
  console.log('errors', errs.length ? errs.join('\n') : 'none');
  console.log(fail.length ? `FAILED ${fail.length}` : 'ALL OK');
  await b.close(); process.exit(fail.length || errs.length ? 1 : 0);
})();
