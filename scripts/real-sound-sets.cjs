// The cars the "sound like real life" pass compares (2026-12-21): a cammed V8, factory V8s, turbo motors, a bike,
// diesels (Cummins, Duramax) and rotaries (stock and peripheral-ported). x = a swap motor id (c.engX).
const nova = 'chevrolet_nova_1972', f150 = 'ford_f_150_regular_cab_2021';
module.exports = [
  { id: 'nova-chop', car: nova, eb: { cam: 'chop', hdr: 'longtube', exh: 'xpipe' }, label: 'Nova 350, chop cam, long tubes, X-pipe' },
  { id: 'mustang', car: 'ford_mustang_gt_2019', label: 'Mustang GT Coyote, stock' },
  { id: 'c7z06', car: 'chevrolet_corvette_z06_c7_2019', label: 'Corvette Z06 LT4, stock' },
  { id: 'm5', car: 'bmw_m5_g90_2025', label: 'BMW M5 G90 biturbo V8, stock' },
  { id: 'stinger', car: 'kia_stinger_gt2_2022', label: 'Stinger 3.3TT V6, stock' },
  { id: 'hayabusa', car: 'suzuki_hayabusa_2025', label: 'Hayabusa 1340 inline four, stock' },
  { id: 'cummins12v', car: f150, x: 'cum12v', label: 'F-150 with a Cummins 5.9 12-valve swap' },
  { id: 'duramax', car: f150, x: 'dmaxl5p', label: 'F-150 with a Duramax L5P swap' },
  { id: 'rotary-stock', car: nova, x: '13bmsp', label: 'Nova with a Renesis 13B (stock ports)' },
  { id: 'rotary-pp', car: nova, x: '13bpp', label: 'Nova with a peripheral-port 13B' },
];
