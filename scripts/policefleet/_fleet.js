  // ==== police fleet (begin) ====
  // Every department builds its own cars. A unit can be any car a player can own (all the 3D models), and the department
  // works on it the way you would: rims, stance, Engine Lab parts, tunes, crate swaps and aero cut for that body. Each
  // department runs 8 cars; every car moves up one build stage every 6 real hours (stock pursuit package, bolt-ons,
  // stage 2 with aero, full build), then gets replaced by a new car, so the fleet keeps changing. The motor pool shows the
  // car being worked on (hood up) and the Front desk lists the fleet. Everything comes from the server's shared clock and
  // a hash, so every screen has the same fleet and the same car on the same unit number with nothing sent.
  // Units are keys "<dept>.<car>.<generation>" (u.kind). The old names (charger, tahoe, hellcat) still work as roles.
  // Also here: the no-chase law (units have to back off a pursuit over 100 mph) and skipping jail time.
  const PFL = { spec: new Map(), cell: new Map(), mp: phone ? 3 : 6, gens: {}, told: new Set(), ncT: 0, ncUntil: -1e9, ncMph: 100, ncHold: 4 };
  const PF_GEN_MS = 6 * 3600 * 1000;
  const PF_ROLES = ['pat', 'pat', 'pat', 'pat', 'pat', 'slick', 'int', 'int'];
  const PF_TALL = /tahoe|f_150|ram_1500|g63|gls600|trackhawk/;
  const PF_NOBAR = /copperhead/;   // a roadster: no roof for a light bar or the lettering, it only runs unmarked
  // [top line, big word, short name, base paint, two-tone, ink, stripe, badge, likes (model id part -> weight)]
  const PF_DEPTS = {
    fw: ['FORT WORTH', 'POLICE', 'FWPD', '#f1f2f0', '#0b0c0f', '#0b0c10', '#1f4fa8', '#c9a23a', { charger: 3, tahoe: 3, f_150: 1.5, challenger: 1.5 }],
    dl: ['DALLAS', 'POLICE', 'Dallas PD', '#f1f2f0', '#14306e', '#14306e', '#c8102e', '#c9a23a', { tahoe: 3, charger: 2, m5: 1.5, stinger: 1.5 }],
    ar: ['ARLINGTON', 'POLICE', 'Arlington PD', '#f1f2f0', '#0b0c0f', '#0b0c10', '#1d7a46', '#c9a23a', { charger: 2, camaro: 2, mustang: 2, tahoe: 2 }],
    dn: ['DENTON', 'POLICE', 'Denton PD', '#f1f2f0', '#0b0c0f', '#0b0c10', '#2a62b8', '#c9a23a', { tahoe: 3, f_150: 2, mustang: 1.5 }],
    so: ['COUNTY', 'SHERIFF', 'Sheriff', '#f1f2f0', '#1f3b2a', '#1f3b2a', '#c9a23a', '#d8b04a', { f_150: 3, ram_1500: 3, tahoe: 3, trackhawk: 2, g63: 1 }],
    dps: ['TEXAS HIGHWAY PATROL', 'TROOPER', 'Texas DPS', '#f1f2f0', '#0b0c0f', '#0b0c10', '#c9a23a', '#c9a23a', { charger: 3, tahoe: 3, trackhawk: 2, mustang: 2, z06: 1.5 }],
    co: ['DENVER', 'POLICE', 'Denver PD', '#f1f2f0', '#16243f', '#16243f', '#2a62b8', '#c9a23a', { tahoe: 3, trackhawk: 2, g63: 1.5, f_150: 1.5 }],
    ga: ['ATLANTA', 'POLICE', 'Atlanta PD', '#f1f2f0', '#1b2a5c', '#1b2a5c', '#d23a3a', '#c9a23a', { charger: 3, tahoe: 2, challenger: 2, camaro: 1.5 }],
    ca: ['LOS ANGELES', 'POLICE', 'LAPD', '#f1f2f0', '#0b0c0f', '#0b0c10', '#c9a23a', '#c9a23a', { charger: 3, tahoe: 2, c8: 1.2, m5: 1.5 }],
    fl: ['MIAMI-DADE', 'POLICE', 'Miami-Dade PD', '#f1f2f0', '#1f6b3a', '#1f6b3a', '#c9a23a', '#c9a23a', { charger: 3, tahoe: 2, gls600: 1.2, c8: 1.2 }],
  };
  const PF_CITY = { dallas: 'dl', northdallas: 'dl', eastdallas: 'dl', cedarhill: 'dl', carrollton: 'dl', arlington: 'ar', grandprairie: 'ar', mansfield: 'ar', denton: 'dn', lewisville: 'dn', sanger: 'dn' };
  const PF_CIVIL = ['#0d0e11', '#121214', '#2a2c31', '#4a4e54', '#ece9e2', '#1c2c4a', '#24502e', '#5a5d63'];
  function pfRand(key) { let sd = 0; for (const ch of String(key)) sd = (sd * 31 + ch.charCodeAt(0)) % 2147483646; sd = sd || 7; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647; R(); R(); return R; }
  const pfPick = (R, a) => a[Math.floor(R() * a.length) % a.length];
  // which department works this spot: the city of the nearest place, the state you're in, or the highway patrol out in the country
  function pfDept(x, z) {
    const ck = Math.round(x / 400) + ',' + Math.round(z / 400); let d = PFL.cell.get(ck); if (d) return d;
    let best = null, bd = 1e12;
    for (const p of DATA.P) { const dd = (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z); if (dd < bd) { bd = dd; best = p; } }
    const st = best && (best.state || (best.city && best.city.slice(0, 3).replace(/_$/, '')));
    if (best && best.state && PF_DEPTS[best.state]) d = best.state;
    else if (best && best.city && /^(co|ga|ca|fl)(_|$)/.test(best.city)) d = best.city.slice(0, 2);
    else if (Math.sqrt(bd) > 2600) d = 'dps';
    else if (best && best.city) d = PF_CITY[best.city] || 'so';
    else d = Math.hypot(x, z) < 4200 ? 'fw' : 'so';
    void st; PFL.cell.set(ck, d); return d;
  }
  const pfGen = slot => Math.floor((hNow() + slot * PF_GEN_MS / 8) / PF_GEN_MS);
  const pfModels = () => BUILT.filter(id => !/hayabusa/.test(id));
  // ---------- one car: the model, the paint, the livery and the department's build on it ----------
  function pfSpec(dk, slot, gen) {
    const key = `${dk}.${slot}.${gen}`; let K = PFL.spec.get(key); if (K) return K;
    const D = PF_DEPTS[dk] || PF_DEPTS.fw, role = PF_ROLES[slot] || 'pat', life = Math.floor(gen / 4), stage = ((gen % 4) + 4) % 4;
    const R = pfRand(`${dk}:${slot}:${life}`), B = pfRand(`${dk}:${slot}:${gen}:build`);
    // the car: the department's favorites come up more, but any car a player can own can end up a cop car
    let pool = pfModels().filter(id => role === 'int' || !PF_NOBAR.test(id));
    const w = pool.map(id => { let v = 1; for (const [k, x] of Object.entries(D[8])) if (id.includes(k)) v = x; return v; });
    let t = R() * w.reduce((a, b) => a + b, 0), id = pool[0]; for (let i = 0; i < pool.length; i++) { t -= w[i]; if (t <= 0) { id = pool[i]; break; } }
    const tall = PF_TALL.test(id), liv = role === 'pat' ? 'bw' : role === 'slick' ? (R() < 0.5 ? 'bw' : 'slick') : (PF_NOBAR.test(id) || R() < 0.55 ? 'none' : 'slick');
    const paint = liv === 'bw' ? D[3] : liv === 'slick' ? '#0d0e11' : pfPick(R, PF_CIVIL);
    const c = newCar(id, paint), lines = [];
    // ---- the build, one stage at a time ----
    const truck = tall, M = (FORGED.ALL || []).filter(r => !r.wire && !/spinner|swang|elbow|vogue/i.test((r.name || '') + r.id)), rim = M.length ? M[Math.floor(R() * M.length)] : null;
    const fin = liv === 'none' ? pfPick(R, ['black', 'gun', 'milled', 'black']) : pfPick(R, ['black', 'black', 'gun', 'milled']);
    const d1 = truck ? pfPick(R, [22, 22, 24]) : pfPick(R, [20, 20, 21]); let dia = truck ? 20 : 19; if (stage >= 1) dia = d1; if (stage >= 3) dia = Math.min(truck ? 26 : 22, d1 + (truck ? 2 : 1));
    if (/caprice|nova/.test(id)) dia = Math.max(dia, stage >= 2 ? 22 : 20);
    if (rim) { c.rims = { id: rim.id, fin, dia }; lines.push(`${dia} in. ${rim.name || rim.id} wheels (${(RIM_FIN[fin] || ['black'])[0].toLowerCase()})`); }
    if (stage >= 1) { c.mods.intake = true; c.mods.tune = true; lines.push('Cold air intake + pursuit tune'); if (liv !== 'bw') c.tint = true; }
    if (stage >= 2) { c.mods.hot = true; c.tparts = ['ecu', 'gears']; c.tune = Object.assign({}, TUNE_PRESETS[truck ? 'Street' : pfPick(B, ['Street', 'Grip'])]); lines.push('Stage 2 cam + headers, ECU tune, gears'); c.look = { cal: pfPick(B, ['#c8161d', '#1f4fa8', '#d8a93a', '#0c0c0f']) }; }
    let swap = '';
    if (stage >= 3) {
      c.tparts = ['ecu', 'e85', 'gears', 'coils', 'diff']; c.tune = Object.assign({}, TUNE_PRESETS[truck ? 'Street' : 'Grip']);
      const mk = /dodge|ram_|jeep/.test(id) ? ['hemi62sc', 'hemi62rd', 'hellephant'] : /chevrolet/.test(id) ? ['lt4', 'ls7', 'ls3sc'] : /ford/.test(id) ? ['coyote3sc', 'godzilla'] : [];
      if (mk.length && B() < 0.6) { swap = pfPick(B, mk); c.engX = swap; const cr = (typeof CRATES !== 'undefined' ? CRATES : []).find(q => q[0] === swap); lines.push(`Crate swap: ${(ENG_DB[swap] && ENG_DB[swap].name) || (cr && cr[2]) || swap}`); }
      else { c.engK = Math.round((1.25 + B() * 0.4) * 100) / 100; lines.push(`Built motor (+${Math.round((c.engK - 1) * 100)}% over stock)`); }
      c.mods.nitrous = B() < 0.35; if (c.mods.nitrous) lines.push('Nitrous kit');
      lines.push('E85, coilovers, limited slip');
    }
    // aero cut for this body (the same parts you buy in the custom bay)
    if (stage >= 2) try {
      const P = window.__px; const cat = P && P.PX_CARS && P.PX_CARS[id] ? P.pxCatalog(id) : [];
      const want = (phone ? 1 : 2) + (stage >= 3 ? 1 : 0), slots = ['spl', 'spo', 'skt', 'hod', 'dif', 'can'], px = {};
      for (const s of slots.sort(() => B() - 0.5)) { if (Object.keys(px).length >= want) break; const L = cat.filter(p => p.slot === s && !(p.req || []).some(r => !px[r])); if (!L.length) continue; const p = pfPick(B, L); px[s] = [p.id, p.fins.includes('carbon') ? 'carbon' : p.fins[0]]; lines.push(p.n); }
      if (Object.keys(px).length) c.px = px;
    } catch (e) {}
    let rh = 0; if (stage >= 2) rh = truck ? (B() < 0.4 ? 0.04 : 0) : -0.015 - B() * 0.02; if (rh) lines.push(rh > 0 ? 'Leveled and lifted' : 'Lowered on coilovers');
    let hp = 0, top = 47, acc = 10; try { hp = carHp(c); const p = perfOf(c); top = clamp(p.top * 0.92, 38, 74); acc = clamp(p.acc * 0.62, 6.5, 18); } catch (e) {}
    const m = carOf(id), car = carLabel(m);
    const stageN = ['Pursuit package', 'Stage 1', 'Stage 2', 'Full build'][stage];
    K = { key, dk, D, slot, gen, stage, stageN, role, id, liv, bar: liv === 'bw' && role === 'pat' && !PF_NOBAR.test(id), tall, paint, c, rh, hp, top, acc, lines, swap,
      car, name: `${D[2]} ${car}`, unit: liv === 'none' ? 'Unmarked' : liv === 'slick' ? 'Slicktop' : 'Marked', dept: { top: D[0], word: D[1], base: D[3], two: D[4], ink: D[5], band: D[6], badge: D[7], k: dk } };
    PFL.spec.set(key, K); if (PFL.spec.size > 160) PFL.spec.delete(PFL.spec.keys().next().value);
    return K;
  }
  // the department's fleet right now (8 cars)
  function pfFleet(dk) { const out = []; for (let s = 0; s < 8; s++) out.push(pfSpec(dk, s, pfGen(s))); return out; }
  const PF_KEY = /^([a-z]{2,3})\.(\d)\.(-?\d{1,7})$/;
  function pfOk(k) { const m = typeof k === 'string' && PF_KEY.exec(k); if (!m || !PF_DEPTS[m[1]] || +m[2] > 7) return false; return Math.abs(+m[3] - pfGen(+m[2])) <= 3; }
  // what a unit is (old names still work: they're a role at the Fort Worth department)
  function copK(kind) {
    if (typeof kind === 'string') { const K = PFL.spec.get(kind); if (K) return K; const m = PF_KEY.exec(kind); if (m && PF_DEPTS[m[1]]) return pfSpec(m[1], +m[2], +m[3]); }
    return copK(copFleetKind(kind, 101, 0, 0));
  }
  function copLegacy(kind) { const K = copK(kind); return K.role === 'int' ? 'hellcat' : K.tall ? 'tahoe' : 'charger'; }
  // pick a car of the right kind from the department that works this spot; on a phone, keep to models already in memory
  function copFleetKind(kind, num, x, z) {
    if (typeof kind === 'string' && PF_KEY.test(kind) && PF_DEPTS[kind.split('.')[0]]) return kind;
    const dk = pfDept(x || 0, z || 0), F = pfFleet(dk), R = pfRand(`${dk}:${num}:${kind}`);
    let L = F.filter(K => kind === 'hellcat' ? K.role !== 'pat' : K.role !== 'int');
    if (kind === 'tahoe' && L.some(K => K.tall) && R() < 0.6) L = L.filter(K => K.tall);
    if (!L.length) L = F;
    const used = new Set(); try { for (const u of [...COP.units, ...CNET.rem.values(), ...ccUnits()]) if (!u.gone && u.K) used.add(u.K.id); } catch (e) {}
    if (used.size >= PFL.mp) { const L2 = L.filter(K => used.has(K.id)), L3 = F.filter(K => used.has(K.id)); L = L2.length ? L2 : L3.length ? L3 : L; }
    return pfPick(R, L).key;
  }
  // put the department's build on the model once it's loaded: rims, stance, motor, tint, aero, calipers
  function copDress(m, K, u) {
    try { applyRims(m, K.c); } catch (e) {}
    try { applyMotor(m, K.c); } catch (e) {}
    try { applyLook(m, K.c); } catch (e) { console.warn('cop look: ' + e.message); }
    try { if (K.rh) peerRide(m, K.rh); } catch (e) {}
    // the motor pool: the car that just came back from the shop sits with its hood up at the precinct for a while
    try { if (u && u.mode === 'park' && m.userData.panels && m.userData.panels.hood && hNow() - (K.gen * PF_GEN_MS - K.slot * PF_GEN_MS / 8) < 50 * 60000) m.userData.panels.hood.want = 1; } catch (e) {}
  }
  // ---------- the Front desk: the motor pool board ----------
  function pfBoard(dk) {
    const D = PF_DEPTS[dk] || PF_DEPTS.fw, F = pfFleet(dk), now = hNow();
    const next = F.map(K => (K.gen + 1) * PF_GEN_MS - K.slot * PF_GEN_MS / 8 - now).reduce((a, b) => Math.min(a, b), 1e12);
    return { title: `${D[2]} motor pool`, sub: `${F.length} cars · the shop finishes another build in ${Math.max(1, Math.round(next / 60000))} min`, rows: F.map(K => ({
      t: `Car ${K.slot + 1} · ${K.car}`, s: `${K.unit} · ${K.stageN} · ${K.hp ? K.hp.toLocaleString() + ' hp · ' : ''}${K.lines.join(' · ')}`, btn: K.stage >= 3 ? '🔥' : '🔧', off: true, act: () => {} })) };
  }
  try {
    const _pfDesk = MENUS.police;
    MENUS.police = function () {
      const m = _pfDesk.apply(this, arguments), p = IN && IN.place, dk = p ? pfDept(p.x, p.z) : 'fw';
      m.rows = (m.rows || []).concat([{ t: 'Motor pool', s: 'See the cars this department built: motors, swaps, wheels, aero', btn: 'Look', act: () => openMenu(() => pfBoard(dk)) }]);
      return m;
    };
  } catch (e) { console.warn('fleet desk: ' + e.message); }
  // a build rolls out of the shop: it hits the Gossip feed (the department near you only)
  function pfNews() {
    const [mx, mz] = copMe(), dk = pfDept(mx, mz);
    for (let s = 0; s < 8; s++) {
      const g = pfGen(s), k = dk + '.' + s, was = PFL.gens[k]; PFL.gens[k] = g; if (was == null || was === g) continue;
      const K = pfSpec(dk, s, g), txt = K.stage === 0 ? `${K.D[2]} put a new ${K.car} on the road (${K.unit.toLowerCase()}).` : `${K.D[2]} motor pool finished ${K.stageN.toLowerCase()} on their ${K.car}: ${K.hp.toLocaleString()} hp${K.swap ? ', crate swap' : ''}.`;
      try { if (typeof addGossip === 'function') addGossip({ kind: 'news', icon: '🚓', text: txt }); } catch (e) {}
    }
  }
  // the unit on you: who they are and what they're driving
  function pfTell(u) {
    if (!u || !u.K || PFL.told.has(u.id)) return; PFL.told.add(u.id); if (PFL.told.size > 200) PFL.told.clear();
    const K = u.K; toast(`🚓 ${K.D[2]} unit ${u.num}: ${K.unit.toLowerCase()} ${K.car}${K.hp ? `, ${K.hp.toLocaleString()} hp` : ''}${K.stage >= 2 ? ` (${K.stageN.toLowerCase()})` : ''}`, 'bad');
  }

  // ---------- the no-chase law: over 100 mph the supervisor calls it off ----------
  // Like real pursuit policies: past the limit the danger to the public outweighs the catch. The units kill their lights
  // and back off; with charges on you, a warrant goes out instead (the jail system's warrant), and for the next 90 s
  // nobody chases you again for the same thing. A new crime (shots, ramming) still starts a new chase.
  const pfNoChase = () => cNow() < PFL.ncUntil;
  const PF_NEW = /Shots fired|at a unit|rammed|go down|Armed suspect|refused to drop|robbery|saw it go down/i;
  const _pfChase = copChase;
  copChase = function (why) { if (pfNoChase() && !PF_NEW.test(why || '')) return; return _pfChase.apply(this, arguments); };
  const _pfNotice = copNotice;
  copNotice = function () { if (pfNoChase()) return; return _pfNotice.apply(this, arguments); };
  function pfNcStep(dt) {
    if (COP.phase !== 'chase' || foot.on || jBusy()) { PFL.ncT = Math.max(0, PFL.ncT - dt); return; }
    const mph = Math.hypot(TIRE.vx, TIRE.vz) * 2.237;
    if (mph > PFL.ncMph) { if (PFL.ncT === 0) toast(`📻 Supervisor: units, the suspect is over ${PFL.ncMph}. Stand by to terminate.`, 'bad'); PFL.ncT += dt; }
    else PFL.ncT = Math.max(0, PFL.ncT - dt * 0.5);
    if (PFL.ncT < PFL.ncHold) return;
    PFL.ncT = 0; PFL.ncUntil = cNow() + 90;
    const charges = JL.inc && JL.inc.size;
    copEnd('lost');
    toast(`📻 Supervisor: TERMINATE the pursuit. Speeds over ${PFL.ncMph} mph, no-chase policy. All units back off.${charges ? ' They ran your plate: expect a warrant.' : ''}`, 'good');
  }
  const _pfBar = copBar;
  copBar = function () {
    _pfBar.apply(this, arguments);
    try { if (COP.pill && COP.phase === 'chase' && PFL.ncT > 0) { const sp = COP.pill.querySelector('span'); if (sp && !sp.querySelector('.nc')) sp.insertAdjacentHTML('beforeend', ` <span class="nc" style="color:#7fd1ff">· no-chase in ${Math.max(0, Math.ceil(PFL.ncHold - PFL.ncT))}s</span>`); } } catch (e) {}
  };
  const _pfStep = copStep;
  copStep = function (dt) {
    _pfStep.apply(this, arguments);
    try {
      if (!HOOD.ready || !S || !worldOn || !driving || inside) return;
      pfNcStep(dt);
      if ((frame & 255) === 0) pfNews();
      if (COP.phase === 'chase') { const [mx, mz] = copMe(); for (const u of COP.units) if (u.mode === 'chase' && u.K && Math.hypot(u.x - mx, u.z - mz) < 90 && copSees(u, mx, mz, 90)) { pfTell(u); break; } }
    } catch (e) { if (!PFL.err) { PFL.err = 1; console.warn('police fleet: ' + e.message, e.stack); } }
  };

  // ---------- skip jail time ----------
  // A button in the cell block (county or TDCJ): skip to the end of your sentence. The auto release walks you out.
  function pfSkipJail() {
    const j = S && S.jail; if (!j || !j.in || j.stage !== 'cell') return;
    const left = jLeft(); if (left <= 0) return;
    j.until = Date.now(); j.skipped = (j.skipped || 0) + 1; save();
    toast(`⏩ Skipped ${jClock(left)} (${Math.ceil(left / JDAY)} day${Math.ceil(left / JDAY) > 1 ? 's' : ''}). Time served, a CO is walking you out.`, 'good');
    try { jHud(); } catch (e) {}
  }
  function pfSkipBtn() {
    let b = document.getElementById('jlskiptime');
    const on = !!(S && jIn() && inside && IN.place && jIsJail(IN.place) && S.jail.stage === 'cell' && jLeft() > 0);
    if (!b && !on) return;
    if (!b) {
      const st = document.createElement('style'); st.textContent = '#jlskiptime{position:fixed;right:calc(env(safe-area-inset-right,0px) + 12px);top:calc(env(safe-area-inset-top,0px) + 62px);z-index:31;font:800 14px var(--body);border-radius:12px;border:2px solid #ffd23f;padding:8px 13px;background:rgba(14,14,20,0.9);color:#ffd23f;cursor:pointer}#jlskiptime[hidden]{display:none}body.phoning #jlskiptime{display:none}';
      document.head.append(st); b = document.createElement('button'); b.id = 'jlskiptime'; b.textContent = '⏩ Skip time'; document.body.append(b);
      b.onclick = () => openMenu(() => { const left = jLeft(); return { title: 'Skip your time', sub: `${yUnitName()} · ${jClock(left)} left (${Math.ceil(left / JDAY)} days)`, rows: [
        { t: 'Skip to release', s: 'Time served right now. You walk out with your property.', btn: 'Skip', act: () => { closeMenu(); pfSkipJail(); } },
        { t: 'Stay and do the time', s: 'Work trusty, fight in the yard, sell in the dayroom', btn: 'Stay', act: () => closeMenu() }] }; });
    }
    if (b.hidden === on) b.hidden = !on;
  }
  setInterval(() => { try { pfSkipBtn(); } catch (e) {} }, 700);
  try {
    const _pfBunk = jBunkMenu;
    jBunkMenu = function () { const m = _pfBunk.apply(this, arguments); try { if (jLeft() > 0 && S.jail.stage === 'cell') m.rows.push({ t: 'Skip your time', s: 'Go straight to time served', btn: '⏩ Skip', act: () => { closeMenu(); pfSkipJail(); } }); } catch (e) {} return m; };
  } catch (e) {}
  window.__fleet = { PFL, copPack, copDress, PF_DEPTS, pfDept, pfSpec, pfFleet, pfGen, pfBoard, copK, copFleetKind, copLegacy, pfOk, pfSkipJail, pfNcStep, pfNews };
  // ==== police fleet (end) ====
