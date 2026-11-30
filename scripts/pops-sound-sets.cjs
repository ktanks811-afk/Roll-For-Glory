// The ECU pop maps (Pops & flames tab) side by side: same car, same run, each overrun map (+ limiter flames)
const hell = 'dodge_charger_srt_hellcat_widebody_2020', mus = 'ford_mustang_gt_2019', m5 = 'bmw_m5_g90_2025';
const pops = (m, x) => Object.assign({ m, l: 70, d: 0, lo: 2500, sh: 1, lim: 1, als: 1 }, x || {});
module.exports = [
  { id: 'hellcat-factory', car: hell, eb: { cats: 'off', exh: 'perf' }, label: 'Hellcat, catless, factory map' },
  { id: 'hellcat-burble', car: hell, eb: { cats: 'off', exh: 'perf', pops: pops('burble') }, label: 'Hellcat, Burble map' },
  { id: 'hellcat-crackle', car: hell, eb: { cats: 'off', exh: 'perf', pops: pops('crackle') }, label: 'Hellcat, Crackle map' },
  { id: 'hellcat-bang', car: hell, eb: { cats: 'off', exh: 'perf', pops: pops('bang') }, label: 'Hellcat, Pops & bangs map' },
  { id: 'hellcat-flame', car: hell, eb: { cats: 'off', exh: 'perf', pops: pops('flame') }, label: 'Hellcat, Flame map' },
  { id: 'hellcat-flame-cats', car: hell, eb: { pops: pops('flame') }, label: 'Hellcat, Flame map on factory cats' },
  { id: 'mustang-crackle', car: mus, eb: { cats: 'off', hdr: 'longtube', exh: 'xpipe', pops: pops('crackle') }, label: 'Mustang GT, long tubes, X-pipe, Crackle map' },
  { id: 'm5-burble', car: m5, eb: { pops: pops('burble') }, label: 'M5 G90, Burble map (factory cats)' },
  // pass 2: the flamethrower kit (held during the idle, the limiter and the coast), the limiter styles, cutouts open
  { id: 'hellcat-flamethrower', car: hell, eb: { pops: pops('off', { lim: 0, sh: 0, fk: 1 }) }, fk: [[2.5, 4.2], [10, 11.8], [24, 25.5]], label: 'Hellcat, factory cats, flamethrower kit held three times' },
  { id: 'hellcat-limiter-bounce', car: hell, eb: { cats: 'off', exh: 'perf', pops: pops('flame', { ls: 'bounce' }) }, label: 'Hellcat, Flame map, bouncing limiter' },
  { id: 'hellcat-limiter-soft', car: hell, eb: { cats: 'off', exh: 'perf', pops: pops('flame', { ls: 'soft' }) }, label: 'Hellcat, Flame map, soft-cut limiter' },
  { id: 'hellcat-cutouts-closed', car: hell, eb: { pops: pops('crackle', { cut: 1, co: 0 }) }, label: 'Hellcat, factory cats, Crackle map, cutouts closed' },
  { id: 'hellcat-cutouts-open', car: hell, eb: { pops: pops('crackle', { cut: 1, co: 1 }) }, label: 'Hellcat, factory cats, Crackle map, cutouts open' },
];
