// Real-life sound pass (2026-12-21): renders the road / wind / drivetrain layer (rdBuild + rdSet) offline for a few
// situations so the levels can be checked and listened to: a speed sweep 0 -> 100 mph and back in the car on a dry road,
// the same outside the car, wet, off the pavement (gravel crunch), backing up (reverse whine), a race box (straight-cut
// whine) and on a bike (wind). Prints the level at 30 / 60 / 90 mph. S = folder with npm/node_modules/three. OUT = folder.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const ROOT = path.resolve(__dirname, '..'), S = process.env.S, OUT = process.env.OUT || 'real-sound';
const TYPES = { html: 'text/html', js: 'application/javascript', json: 'application/json', png: 'image/png', jpg: 'image/jpeg', mp3: 'audio/mpeg', css: 'text/css', webmanifest: 'application/json', svg: 'image/svg+xml', glb: 'model/gltf-binary', m4a: 'audio/mp4' };
const CASES = [
  { id: 'road-dry-incar', st: { inCar: true } }, { id: 'road-dry-outside', st: { inCar: false } }, { id: 'road-wet-incar', st: { inCar: true, wet: 1 } },
  { id: 'road-gravel-incar', st: { inCar: true, off: 1 }, top: 25 }, { id: 'reverse', st: { inCar: true, rev: true }, top: 8, rpm: true },
  { id: 'race-box', st: { inCar: true, race: true }, rpm: true }, { id: 'bike', st: { inCar: true, bike: true } },
];
function wav(file, L, sr) {
  const n = L.length, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i])) * 32767), 44 + i * 2);
  fs.writeFileSync(file, b);
}
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
  await ctx.route(/cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/(.*)$/, r => { const p = r.request().url().split('three@0.128.0/')[1]; r.fulfill({ path: S + '/npm/node_modules/three/' + p, contentType: 'application/javascript' }); });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ body: '', contentType: 'text/css' }));
  await ctx.route(/supabase/, r => r.fulfill({ body: 'export const createClient=()=>({channel:()=>({on(){return this},subscribe(){return this},send(){},track(){} }),from:()=>({select(){return this},eq(){return this},upsert:async()=>({}),insert:async()=>({}),then(f){f({data:[]})}}),auth:{getSession:async()=>({data:{}}),onAuthStateChange(){} } });', contentType: 'application/javascript' }));
  await ctx.route(/^http:\/\/localhost:8766\/(.*)$/, r => { const u = decodeURIComponent(new URL(r.request().url()).pathname).replace(/^\/+/, ''), f = path.join(ROOT, u);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ path: f, contentType: TYPES[path.extname(f).slice(1)] || 'application/octet-stream' }); });
  const pg = await ctx.newPage(); const errs = [];
  pg.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 600)));
  await pg.goto('http://localhost:8766/index.html?test=1');
  await pg.waitForFunction(() => window.__map && window.__map.ready && window.__rd, null, { timeout: 300000, polling: 1000 });
  for (const C of CASES) {
    const r = await pg.evaluate(async C => {
      const sr = 44100, secs = 16, off = new OfflineAudioContext(1, sr * secs, sr), n = window.__rd.rdBuild(off, off.destination), top = (C.top || 45);
      // up to top speed over 8 s, hold 2 s, back down
      for (let i = 0; i <= secs * 20; i++) { const t = i / 20, v = t < 8 ? top * t / 8 : t < 10 ? top : Math.max(0, top * (1 - (t - 10) / 6)), thr = t < 10 ? 0.7 : 0;
        window.__rd.rdSet(n, Object.assign({ v, thr, rpm: C.rpm ? 1000 + 5500 * v / top : 2000 }, C.st), t); }
      const buf = await off.startRendering(), L = buf.getChannelData(0), at = v => { const t = v / top * 8; let s2 = 0; for (let i = Math.floor((t - 0.25) * sr); i < (t + 0.25) * sr; i++) s2 += L[i] * L[i]; return +Math.sqrt(s2 / (0.5 * sr)).toFixed(4); };
      return { L: Array.from(L, v => Math.round(v * 32767)), sr, mph30: top >= 13.4 ? at(13.4) : null, mph60: top >= 26.8 ? at(26.8) : null, mph90: top >= 40.2 ? at(40.2) : null, top: at(top * 0.97) };
    }, C);
    const f = path.join(OUT, C.id); wav(f + '.wav', Float32Array.from(r.L, v => v / 32767), r.sr);
    try { execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', f + '.wav', '-b:a', '128k', f + '.mp3']); } catch (e) {}
    console.log(JSON.stringify({ id: C.id, mph30: r.mph30, mph60: r.mph60, mph90: r.mph90, top: r.top }));
  }
  if (errs.length) console.log('errors', errs.slice(0, 5));
  await b.close();
})();
