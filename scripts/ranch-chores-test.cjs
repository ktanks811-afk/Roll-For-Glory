// Ranch chores (2026-11-29). Headless Chromium on the real game, files served from disk (no server).
// S = a folder holding npm/node_modules/three (three@0.128.0), OUT = dir for screenshots.
// Walk up to your cattle: the Pasture card. Feed them (paid, or free with your own hay) and every animal on the land
// pays 25% more that night. Hire a ranch hand: fed every day, $150 a day off the top; can not pay, they quit.
const { chromium } = require('playwright');
const S = process.env.S, OUT = process.env.OUT;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] });
  const pg = await b.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const errs = []; pg.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 600)));
  pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|supabase/i.test(m.text())) errs.push('console ' + m.text().slice(0, 300)); if (m.type() === 'warning' && /roll|strip|ranch/i.test(m.text())) errs.push('warn ' + m.text().slice(0, 300)); });
  await pg.route(/cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/(.*)$/, (r, req) => { const p = req.url().split('three@0.128.0/')[1]; r.fulfill({ path: S + '/npm/node_modules/three/' + p, contentType: 'application/javascript' }); });
  await pg.route(/supabase/, r => r.fulfill({ body: 'export const createClient=()=>({channel:()=>({on(){return this},subscribe(){return this},send(){},track(){} }),from:()=>({select(){return this},eq(){return this},upsert:async()=>({}),insert:async()=>({}),then(f){f({data:[]})}}),auth:{getSession:async()=>({data:{}}),onAuthStateChange(){} } });', contentType: 'application/javascript' }));
  const path = require('path'), fs = require('fs'), ROOT = process.env.ROOT || path.join(__dirname, '..');
  const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.m4a': 'audio/mp4', '.mp3': 'audio/mpeg', '.webmanifest': 'application/manifest+json', '.css': 'text/css' };
  await pg.route(/^http:\/\/mw\.local\//, r => { const u = new URL(r.request().url()), f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' }); r.fulfill({ path: f, contentType: TYPES[path.extname(f)] || 'application/octet-stream' }); });
  await pg.goto('http://mw.local/index.html?test=1');
  await pg.waitForFunction(() => window.__map && window.__map.ready, null, { timeout: 300000, polling: 1000 });
  const ev = (f, a) => pg.evaluate(f, a), wait = ms => pg.waitForTimeout(ms);
  const shot = async n => { if (!OUT) return; await ev(() => { let st = document.getElementById('t3dhide'); if (!st) { st = document.createElement('style'); st.id = 't3dhide'; document.head.appendChild(st); } st.textContent = '#toast{display:none!important}'; }); for (let i = 0; i < 3; i++) { try { await pg.screenshot({ path: `${OUT}/${n}.png`, timeout: 60000 }); return; } catch (e) { console.log('retry shot', n); } } };
  const fail = []; const ok = (c, m) => { if (!c) fail.push(m); console.log(c ? 'ok  ' : 'FAIL', m); };


  const land = await ev(() => { const M = window.__map; try { M.closeCreator(); } catch (e) {} M.S.cash = 5e7; M.S.uid = M.S.uid || 'me-test';
    const L = M.places().filter(p => p.type === 'land' && p.lot).map(p => ({ p, a: (p.lot.x1 - p.lot.x0) * (p.lot.z1 - p.lot.z0) })).sort((a, b) => b.a - a.a);
    const p = L[0].p; M.S.props.push(p.id); return p.id; });
  await ev(id => window.__home.RANCH.planOpen(window.__map.places().find(q => q.id === id)), land); await wait(400);
  const put = (k) => ev(k => { const R = window.__home.RANCH, LP = R.LP, p = LP.p, L = R.lotOfLand(p); LP.pick = k; LP.ghost = { k, x: 0, z: 0, r: 0 };
    for (let z = -L.hd + 40; z < L.hd - 4; z += 8) for (let x = -L.hw + 40; x < L.hw - 4; x += 8) if (!R.lotFits(p, LP.plan, { k, x, z, r: 0 })) { R.planPut(x, z); return true; } return false; }, k);
  for (const k of ['cattle', 'horses', 'coop', 'pumpjack']) ok(await put(k), k + ' put down');
  await ev(() => window.__home.RANCH.planClose());
  const P = () => ev(id => { const r = window.__home.PAY.ranchPay(window.__map.places().find(p => p.id === id)); return { total: r.total, fed: r.fed, hand: r.hand }; }, land);
  const base = await P();
  ok(base.total === 650 + 400 + 25 + 1800 && !base.fed, 'unfed: ' + JSON.stringify(base));
  ok(await ev(() => window.__home.PAY.HERDS.size) === 2, 'a pasture place for the cattle and the horses');
  // walk up to the cattle
  const at = await ev(() => { const q = [...window.__home.PAY.HERDS.values()].find(h => h.k === 'cattle'); return [q.x, q.z1 - 1]; });
  await ev(([x, z]) => { const M = window.__map; M.startDrive(x, z + 8); M.getOut(); const f = M.foot; f.x = x; f.z = z; f.target = null; }, at);
  await pg.waitForFunction(() => !document.getElementById('card').hidden && document.getElementById('c-type').textContent === 'Pasture', null, { timeout: 30000, polling: 250 }).catch(() => {});
  const card = await ev(() => ({ shown: !document.getElementById('card').hidden, type: document.getElementById('c-type').textContent, name: document.getElementById('c-name').textContent }));
  ok(card.shown && card.type === 'Pasture', 'walk up to the cattle and the Pasture card shows ' + JSON.stringify(card));
  await shot('80-pasture-card');
  const m0 = await ev(() => { const M = window.__map, q = [...window.__home.PAY.HERDS.values()].find(h => h.k === 'cattle'); const m = M.MENUS.herd(q); M.openMenu(() => M.MENUS.herd(q)); return m.rows.map(r => r.t + ' | ' + r.btn); });
  ok(/Feed the herd \| Feed \$120/.test(m0[0]) && /Hire a ranch hand/.test(m0[1]), 'menu: feed ($60 a pen) and hire a hand ' + JSON.stringify(m0));
  await wait(500); await shot('81-pasture-menu');
  // feed
  const fd = await ev(() => { const M = window.__map, c0 = M.S.cash; document.querySelector('#menu .row button, #menu button.btn') ; const q = [...window.__home.PAY.HERDS.values()].find(h => h.k === 'cattle'); const ok = window.__home.PAY.feedHerd(M.places().find(p => p.id === q.land)); return { ok, paid: c0 - M.S.cash }; });
  ok(fd.ok && fd.paid === 120, 'fed the herd for $120 ' + JSON.stringify(fd));
  const fed = await P();
  ok(fed.fed && fed.total === Math.round(650 * 1.25) + 400 * 1.25 + Math.round(25 * 1.25) + 1800, 'fed: animals +25% ' + JSON.stringify(fed));
  ok(!(await ev(id => window.__home.PAY.feedHerd(window.__map.places().find(p => p.id === id)), land)), 'can\'t feed twice in a day');
  await ev(() => { const M = window.__map, q = [...window.__home.PAY.HERDS.values()].find(h => h.k === 'cattle'); M.openMenu(() => M.MENUS.herd(q)); }); await wait(400); await shot('82-pasture-fed');
  // sleep: the fed pay comes in, then the next day they're hungry again
  const sl = await ev(() => { const M = window.__map, c0 = M.S.cash; window.__home.PAY.sleep(); return { got: M.S.cash - c0, last: M.S.ranchLast && M.S.ranchLast.total }; });
  ok(sl.last === fed.total, 'sleeping pays the fed rate ' + JSON.stringify(sl));
  ok(!(await P()).fed, 'next day they need feeding again');
  // hay on the land: feed is free
  await ev(id => window.__home.RANCH.planOpen(window.__map.places().find(q => q.id === id)), land); ok(await put('hay'), 'hay put down'); await ev(() => window.__home.RANCH.planClose());
  ok(await ev(id => window.__home.PAY.feedCost(window.__map.places().find(p => p.id === id)), land) === 0, 'your own hay: free feed');
  // a ranch hand
  await ev(id => window.__home.PAY.hireHand(window.__map.places().find(p => p.id === id), true), land);
  const hd = await P();
  ok(hd.hand && hd.fed && hd.total === Math.round(650 * 1.25) + 400 * 1.25 + Math.round(25 * 1.25) + 1800 + 60 - 150, 'hand: fed every day, $150 off the top ' + JSON.stringify(hd));
  await ev(id => { window.__home.RANCH.planOpen(window.__map.places().find(q => q.id === id)); window.__home.RANCH.LP.ledger = true; window.__home.RANCH.planUI(); }, land); await wait(500);
  const led = await ev(() => document.getElementById('lp-foot').innerText);
  ok(/Ranch hand/.test(led) && /\+25%/.test(led), 'ledger shows the hand and the feed bonus');
  await shot('83-ledger-hand'); await ev(() => window.__home.RANCH.planClose());
  // broke with only a hand to pay: they quit
  const broke = await ev(id => { const M = window.__map, h = window.__home, p = M.places().find(q => q.id === id); M.S.lots[id].items = M.S.lots[id].items.filter(i => i.k === 'hay'); h.RANCH.ranchSync(id); M.S.cash = -5000; h.PAY.sleep(); return { hand: !!(M.S.ranchHand || {})[id], cash: M.S.cash }; }, land);
  ok(!broke.hand, 'can\'t pay the hand: they quit ' + JSON.stringify(broke));
  console.log('errors', errs.length ? errs.join('\n') : 'none');
  console.log(fail.length ? `FAILED ${fail.length}` : 'ALL OK');
  await b.close(); process.exit(fail.length || errs.length ? 1 : 0);
})();
