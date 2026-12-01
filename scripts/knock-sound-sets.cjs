// Stage 19: the same Scat Pack on 93 and on 87 (it wants 91+): listen for the ping under load on 87
const scat = 'dodge_charger_scat_pack_2015', hell = 'dodge_charger_srt_hellcat_widebody_2020';
module.exports = [
  { id: 'scat-93', car: scat, tune: { fuel: '93' }, label: 'Charger Scat Pack on 93 (clean)' },
  { id: 'scat-87', car: scat, tune: { fuel: '87' }, label: 'Charger Scat Pack on 87 (pings under load)' },
  { id: 'hellcat-87', car: hell, tune: { fuel: '87' }, label: 'Hellcat on 87 (pings harder)' },
];
