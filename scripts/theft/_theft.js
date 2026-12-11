  // ==== steal cars (begin) ====
  // Steal NPC cars (2026-12-11, Kimari: "Make it where you can steal npc cars"). On foot you can:
  //  - break into a parked car on the street (window + hotwire takes a few seconds, some have alarms), or
  //  - pull a driver out of a slowed or stopped car (a carjacking; with your gun out they never argue).
  // The stolen car is a "hot" car: S.car is swapped for it and your own car stays parked where you left it
  // (it waits in S.garage tagged _out, so a reload never loses it; walk back to it and get in to switch back).
  // Witnesses and the owner call 911, the plate comes back stolen once it's reported, and the charges follow you to
  // jail (UUMV / robbery / aggravated robbery). Marchetti Salvage chops it or gives it a new VIN so you keep it.
  const TH = { tgt: null, work: null, own: null, dump: null, gone: [], pad: false, key: '', alarm: null, seen: 0, ownSlot: null, ownKey: '', recvGone: new Map(), at: 0 };
  {
    const J = window.__jail;
    if (J && J.CHG) Object.assign(J.CHG, { uumv: ['SJ', 'Unauthorized use of a motor vehicle'], carjack: ['F2', 'Robbery (carjacking)'], agg_rob: ['F1', 'Aggravated robbery (armed carjacking)'] });
  }
  const thArmed = () => { try { const G = window.__guns; return !!(G && G.GUN && G.GUN.want && G.GUN.d > 0.5); } catch (e) { return false; } };
  const thHex = c => '#' + c.clone().convertLinearToSRGB().getHexString();
  const thKey = s => Math.round(s.x * 10) + ',' + Math.round(s.z * 10);
  // a parked spot that's stolen (by you, or by a friend on the server) doesn't draw
  { const prev = PK.skip; PK.skip = s => !!s.gone || (TH.recvGone.size > 0 && thPeerGone(s)) || (prev ? prev(s) : false); }
  function thPeerGone(s) { const k = thKey(s); for (const [, L] of TH.recvGone) if (L.has(k)) return true; return false; }
  // the parking box a spot sits in (one box per car, or one box for a row nose to tail)
  function thBox(s) { for (const b of solids.at(s.x, s.z)) if (b.park && s.x >= b.x0 - 0.2 && s.x <= b.x1 + 0.2 && s.z >= b.z0 - 0.2 && s.z <= b.z1 + 0.2) return b; return null; }
  function thInBox(b) { let n = 0; for (const s of PK.spots) if (!s.gone && s.x >= b.x0 - 0.2 && s.x <= b.x1 + 0.2 && s.z >= b.z0 - 0.2 && s.z <= b.z1 + 0.2) n++; return n; }

  // ---------- what's close enough to steal ----------
  function thFind() {
    if (!foot.on || inside || menuFn || TH.work) return null;
    const x = foot.x, z = foot.z; let best = null, bd = 3.3;
    // somebody behind the wheel, rolling slow or stopped (stand in front of them and they stop)
    if (HOOD.ready) for (const e of HOOD.ents) {
      if (e.gone || e.down || e.hide || e.kind !== 'reg' || e.meet || e.ride || e.war || e.jk || (e.own && e.own !== 'me') || HOOD.racing === e || (HOOD.ride && HOOD.ride.e === e)) continue;
      if (e.inCar) { if (e.mode === 'slide' || Math.abs(e.sp || 0) > 5) continue; const d = Math.hypot(e.x - x, e.z - z); if (d < bd + 0.6) { bd = d - 0.6; best = { k: 'jack', e, x: e.x, z: e.z, yaw: e.yaw, id: e.carId, col: e.color }; } }
      else if (e.parked && e.mode === 'hang') { const d = Math.hypot(e.parked.x - x, e.parked.z - z); if (d < bd) { bd = d; best = { k: 'owned', e, x: e.parked.x, z: e.parked.z, yaw: e.parked.yaw, id: e.carId, col: e.color }; } }
    }
    if (best && best.k === 'jack') return best;   // a driver right there beats the cars parked at the curb
    // parked on the street
    if (PK.spots.length) {
      const ci = Math.floor(x / PK_CELL), cj = Math.floor(z / PK_CELL);
      for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
        const L = PK.grid.get(i * 100003 + j); if (!L) continue;
        for (const s of L) { if (s.gone || (PK.skip && PK.skip(s))) continue; const d = Math.hypot(s.x - x, s.z - z); if (d < bd) { bd = d; best = { k: 'parked', s, x: s.x, z: s.z, yaw: s.yaw, id: s.id, col: thHex(s.col) }; } }
      }
    }
    if (best && typeof carOf === 'function' && !carOf(best.id)) return null;
    return best;
  }
  function thLabel(t) { try { return carLabel(carOf(t.id)).replace(/^\d{4} /, ''); } catch (e) { return 'car'; } }

  // ---------- the prompt (same spot as "Your car · Get in") ----------
  const _thCarPrompt = carPrompt;
  carPrompt = function (on) {
    if (!on && foot.on && TH.own && Math.hypot(foot.x - TH.own.x, foot.z - TH.own.z) < 3.8) { thShow('own', '<span>Your car</span><button class="btn go" id="p-use">Get in <small>E</small></button>', thReclaim); return; }
    if (!on && foot.on && TH.work) { const w = TH.work, k = Math.min(1, w.t / w.T), n = Math.round(k * 10); thShow('work:' + n, `<span>${w.alarm && w.t > 0.6 ? '🚨 Alarm! ' : ''}${w.t < w.T * 0.4 ? 'Breaking the window' : 'Hotwiring'}…</span><b style="font-family:monospace;letter-spacing:1px">${'▮'.repeat(n)}${'▯'.repeat(10 - n)}</b>`, null); return; }
    if (!on && foot.on && TH.tgt) { const t = TH.tgt, a = thArmed(); thShow('st:' + t.k + ':' + (t.e ? t.e.id : thKey(t.s)) + a, `<span>${t.k === 'jack' ? (a ? '🔫 ' : '') + esc(t.e.name || 'Driver') + ' · ' + esc(thLabel(t)) : esc(thLabel(t))}</span><button class="btn go" id="p-use">${t.k === 'jack' ? 'Carjack' : 'Steal it'} <small>T</small></button>`, thStart); return; }
    if (String(foot.pkey || '').startsWith('th:')) foot.pkey = '';
    return _thCarPrompt.apply(this, arguments);
  };
  function thShow(key, html, fn) {
    if (foot.pkey === 'th:' + key) return; foot.pkey = 'th:' + key; foot.nearCar = false;
    const el = $('prompt'); el.innerHTML = html; el.hidden = false; const b = $('p-use'); if (b) b.onclick = fn;
  }

  // ---------- doing it ----------
  function thStart() {
    const t = TH.tgt; if (!t || !foot.on || TH.work) return;
    if (t.k === 'jack') { thTake(t); return; }
    // a parked car: break the window, then hotwire it; an owner standing by it sees all of it
    const alarm = t.k === 'parked' ? hRnd() < 0.35 : hRnd() < 0.6;
    TH.work = { t: 0, t0: performance.now(), T: 3.2, tgt: t, x: foot.x, z: foot.z, alarm, glass: false };
    foot.target = null;
    if (t.k === 'owned') thOwnerMad(t.e, false);
  }
  function thWorkStep(dt) {
    const w = TH.work; if (!w) return;
    if (!foot.on || inside || Math.hypot(foot.x - w.x, foot.z - w.z) > 1.6) { TH.work = null; toast('You walked off. Left it alone.'); return; }
    w.t = (performance.now() - w.t0) / 1000;   // real seconds, whatever the frame rate
    if (!w.glass && w.t > 0.5) { w.glass = true; try { crCrunch(0.35, 'metal', w.tgt.x, w.tgt.z); } catch (e) {} if (w.alarm) thAlarm(w.tgt.x, w.tgt.z); thHeard(w.tgt, w.alarm ? 0.55 : 0.18); }
    if (w.t >= w.T) { TH.work = null; thTake(w.tgt); }
  }
  // the car alarm: a horn beeping for a while (people turn and look, some call it in)
  function thAlarm(x, z) {
    const ac = typeof audioCtx === 'function' ? audioCtx() : null; TH.alarm = { x, z, t: 0, T: 14 };
    if (!ac || ac.state !== 'running') return;
    const t0 = ac.currentTime, g = ac.createGain(); g.gain.value = 0; g.connect(ac.destination); TH.alarm.g = g;
    for (const f of [415, 520]) { const o = ac.createOscillator(); o.type = 'square'; o.frequency.value = f; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800; o.connect(lp); lp.connect(g); o.start(t0); o.stop(t0 + 14); }
    for (let i = 0; i < 28; i++) { g.gain.setValueAtTime(0, t0 + i * 0.5); g.gain.setValueAtTime(0.06, t0 + i * 0.5 + 0.02); g.gain.setValueAtTime(0, t0 + i * 0.5 + 0.28); }
  }
  function thAlarmStep(dt) {
    const A = TH.alarm; if (!A) return; A.t += dt;
    if (A.t > A.T) TH.alarm = null;
  }
  // who saw it: a cop with eyes on it lights you up right now; otherwise people on the street may call 911
  function thHeard(t, p) {
    const C = window.__cops; if (!C) return;
    try { lvReactAll(t.x, t.z, 30, 'shock'); } catch (e) {}
    try {
      const e = C.copEyes(timeName === 'night' ? 60 : 95, t.x, t.z);
      if (e && C.COP.phase !== 'chase') { if (e.rem) C.copTake(e.u); thCharge(t.k === 'jack' ? (thArmed() ? 'agg_rob' : 'carjack') : 'uumv'); C.copChase(t.k === 'jack' ? 'Officers watched a carjacking go down' : 'Officers saw you break into a car'); TH.seen = 1; return; }
      C.copWitnessCall(t.x, t.z, t.k === 'jack' ? 'a carjacking' : 'somebody breaking into a car', t.k === 'jack' ? 60 : 40, true, p,
        { units: t.k === 'jack' ? 2 : 1, pri: t.k === 'jack' ? 2 : 1, lines: t.k === 'jack' ? ['they just took that man car!', "I'm calling 911", 'yeah 911? carjacking!'] : ['ay that ain\'t his car', "I'm calling the police", 'yeah 911? somebody breaking in a car'] });
    } catch (e) {}
  }
  function thCharge(k) { try { const J = window.__jail; if (J && J.JL && J.JL.inc && J.CHG[k]) J.JL.inc.add(k); } catch (e) {} }
  // the owner standing by their car: they come at you, or they back off and call it in
  function thOwnerMad(e, jacked) {
    if (!e || e.gone) return; hClaim(e);
    const armed = thArmed(), temper = (e.pr && e.pr.temper) || 0.5;
    if (!armed && temper > (jacked ? 0.82 : 0.7) && e.gunId) { e.mode = 'fight'; e.jk = null; hSay(e, hPick(['you got me messed up!', 'get out my car!', 'nah you ain\'t taking my car', 'that\'s MY car!']), true); return; }
    e.jk = { t: 0, x: foot.x, z: foot.z, called: false }; e.mode = 'jk'; e.gd = 0;
    hSay(e, hPick(armed ? ['ok ok ok take it!', 'don\'t shoot man!', 'it\'s yours bro, it\'s yours', 'please man I got kids'] : jacked ? ['aye what the hell!', 'that\'s my car!', 'somebody call 911!', 'bro really?!'] : ['AYE! that\'s my car!', 'get away from my car!', 'I\'m calling the police!']), true);
  }
  // stolen: swap S.car for the hot car, your own waits where you left it
  function thTake(t) {
    if (!foot.on) return;
    const C = window.__cops, armed = thArmed();
    // the car you were in stays put: your own car (kept in the garage list as _out), or a hot one you're done with
    if (S.car && S.car.hot) { if (foot.park) thDumpAt(S.car, foot.park); }
    else if (S.car) {
      const o = S.car; if (foot.park) { o._out = 1; S.garage.unshift(o); S.th = { x: foot.park.x, z: foot.park.z, yaw: foot.park.yaw }; } else S.garage.unshift(o);
    }
    // the hot car itself
    const c = newCar(t.id, t.col, t.k === 'parked' ? 55 + Math.floor(hRnd() * 40) : 70 + Math.floor(hRnd() * 30)); c.fuel = 0.25 + hRnd() * 0.6;
    c.hot = { k: t.k === 'owned' ? 'parked' : t.k, at: Date.now(), armed: armed && t.k === 'jack', rep: 0, repAt: Date.now() + (t.k === 'jack' ? 20000 + hRnd() * 15000 : 60000 + hRnd() * 120000), x: t.x, z: t.z };
    S.car = c;
    if (t.k === 'parked') {
      const s = t.s; s.gone = Date.now(); TH.gone.push(s); PK.dirty = true;
      const b = thBox(s); if (b) { if (thInBox(b) === 0) { b.stolenOut = 1; s.box = b; } else TH.ign = b; }
    } else if (t.k === 'jack') {
      const e = t.e; hClaim(e); e.inCar = false; e.parked = null; e.sp = 0; e.want = 0;
      // the driver gets yanked out on the driver's side and lands on the street
      const lx = -Math.cos(e.yaw), lz = Math.sin(e.yaw); e.x += lx * 1.9; e.z += lz * 1.9;
      thOwnerMad(e, true); thCharge(armed ? 'agg_rob' : 'carjack');
      c.hot.victim = e.id;
    } else if (t.k === 'owned') { const e = t.e; e.parked = null; if (e.home) e.home = null; }
    foot.park = { x: t.x, z: t.z, yaw: t.yaw };
    try { physReset(); } catch (e) {}
    syncCarModel(); if (car) { car.position.set(t.x, 0.12, t.z); car.rotation.y = t.yaw; car.visible = true; }
    TH.tgt = null; foot.pkey = '';
    getIn();
    TH.at = performance.now();
    if (t.k === 'jack') thHeard(t, 0.75);
    else if (!TH.seen) thHeard(t, 0.12);
    TH.seen = 0;
    toast(t.k === 'jack' ? `🚗 Carjacked a ${thLabel(t)}. It's hot: they'll call it in.` : `🚗 Hotwired a ${thLabel(t)}. Owner will report it soon. Ditch it, or take it to Marchetti Salvage.`, 'bad');
    try { S.log.unshift(t.k === 'jack' ? `Carjacked a ${thLabel(t)}` : `Stole a ${thLabel(t)}`); } catch (e) {}
    thSyncOwn(); save(); refreshStats();
  }
  // back into your own car: the hot one stays where you left it
  function thReclaim() {
    const i = S.garage.findIndex(c => c && c._out); if (i < 0 || !TH.own) return;
    const o = S.garage.splice(i, 1)[0]; delete o._out;
    if (S.car && S.car.hot && foot.park) thDumpAt(S.car, foot.park);
    else if (S.car && !S.car.hot) S.garage.push(S.car);
    S.car = o; foot.park = { x: TH.own.x, z: TH.own.z, yaw: TH.own.yaw }; S.th = null; thSyncOwn();
    try { physReset(); } catch (e) {}
    syncCarModel(); if (car) { car.position.set(foot.park.x, 0.12, foot.park.z); car.rotation.y = foot.park.yaw; car.visible = true; }
    foot.pkey = ''; getIn(); save(); refreshStats();
  }

  // ---------- cars standing still that aren't the one you're in: yours waiting, a hot one you dumped ----------
  function thStatic(id, color, p) {
    const g = new THREE.Group(); g.position.set(p.x, 0.12, p.z); g.rotation.y = p.yaw; scene.add(g);
    const slot = putCar(g, id, color, m => { m.position.y = 0; }); return { g, slot, x: p.x, z: p.z, yaw: p.yaw };
  }
  function thDrop(o) { if (!o) return; if (o.slot && o.slot.userData) o.slot.userData.dead = true; if (o.g.parent) o.g.parent.remove(o.g); }
  function thDumpAt(c, p) { thDrop(TH.dump); TH.dump = thStatic(c.id, c.color, p); }
  function thSyncOwn() {
    const o = S.garage.find(c => c && c._out), k = o && S.th ? o.id + o.color + S.th.x + ',' + S.th.z : '';
    if (k === TH.ownKey) return; TH.ownKey = k; thDrop(TH.own); TH.own = null;
    if (k) TH.own = thStatic(o.id, o.color, S.th);
  }

  // ---------- every frame ----------
  function thTick(dt) {
    if (!S) return;
    if (!TH.boot) { TH.boot = 1; thBoot(); }
    // a hot car never goes in the garage
    if (S.garage.some(c => c && c.hot)) S.garage = S.garage.filter(c => !(c && c.hot));
    // your own car got used some other way (garage swap, jail): it isn't waiting on the street anymore
    if (S.car && S.car._out) { delete S.car._out; S.th = null; }
    if (S.th && !S.garage.some(c => c && c._out)) S.th = null;
    thSyncOwn();
    if (TH.dump && Math.hypot(TH.dump.x - drv.x, TH.dump.z - drv.z) > 220) { thDrop(TH.dump); TH.dump = null; }
    // the city puts parked cars back once you're far off
    if (TH.gone.length && (frame & 63) === 0) TH.gone = TH.gone.filter(s => { if (Math.hypot(s.x - drv.x, s.z - drv.z) > 320 && Date.now() - s.gone > 60000) { s.gone = 0; if (s.box) { s.box.stolenOut = 0; s.box = null; } PK.dirty = true; return false; } return true; });
    if (TH.ign && (foot.on || Math.hypot(drv.x - (TH.ign.x0 + TH.ign.x1) / 2, drv.z - (TH.ign.z0 + TH.ign.z1) / 2) > Math.max(TH.ign.x1 - TH.ign.x0, TH.ign.z1 - TH.ign.z0) / 2 + 4)) { if (!foot.on) { TH.ign.stolenOut = 0; TH.ign = null; } else TH.ign.stolenOut = 1; }
    else if (TH.ign) TH.ign.stolenOut = 1;
    if (TH.recvGone.size && (frame & 127) === 0) for (const [k] of TH.recvGone) if (!NET.peers.has(k)) { TH.recvGone.delete(k); PK.dirty = true; }
    thWorkStep(dt); thAlarmStep(dt);
    if ((frame & 3) === 0) TH.tgt = thFind();
    // pad X on foot steals
    if (foot.on && navigator.getGamepads) { let x = false; for (const p of navigator.getGamepads()) if (p && p.buttons[2] && p.buttons[2].pressed) x = true; if (x && !TH.pad && !menuFn && TH.tgt) thStart(); TH.pad = x; }
    // a regular on the shared clock that you walk right up to stops (from here on it drives itself, like standing in its lane)
    if (foot.on && HOOD.ready && (frame & 1) === 0) for (const e of HOOD.ents) if (!e.gone && !e.own && e.kind === 'reg' && e.inCar && e.mode === 'cruise' && e.sn != null && Math.hypot(e.x - foot.x, e.z - foot.z) < 5.2) hClaim(e);
    // the drivers you pulled out: they run off, then call it in
    if (HOOD.ready) for (const e of HOOD.ents) if (e.jk && !e.gone && !e.down) thVictim(e, dt);
    // the hot car gets reported; once it's on the hot sheet any cop who runs the plate lights you up
    const c = S.car, C = window.__cops;
    if (c && c.hot && C) {
      if (!c.hot.rep && Date.now() > c.hot.repAt) {
        c.hot.rep = 1; S.heat = Math.max(1, S.heat || 0); C.COP.heat0 = S.heat; refreshStats(); save();
        toast(`📻 Your ${thLabel({ id: c.id })} just got reported stolen. Plate's on the hot sheet.`, 'bad');
      }
      const COP = C.COP, incar = !foot.on;
      if (c.hot.rep && incar && (frame & 7) === 0 && (COP.phase === 'none' || COP.phase === 'cool')) {
        for (const u of COP.units) if (!u.gone && u.mode !== 'park' && Math.hypot(u.x - drv.x, u.z - drv.z) < 55) { try { if (C.copEyes(55)) { thCharge('uumv'); C.copNotice(u, 'That plate came back stolen'); } } catch (e) {} break; }
      }
      if (COP.phase !== 'none' && COP.phase !== 'cool' && incar) { thCharge('uumv'); if (c.hot.k === 'jack') thCharge(c.hot.armed ? 'agg_rob' : 'carjack'); }
    }
    // booked in a stolen car: it goes back to its owner, not to impound on your dime
    const Jj = S.jail; if (Jj && Jj.in && S.car && S.car.hot) { S.car = null; Jj.tow = false; foot.park = null; if (car) car.visible = false; syncCarModel(); save(); }
  }
  function thVictim(e, dt) {
    const J = e.jk; J.t += dt; e.mode = 'jk';
    const [mx, mz] = hMe(), d = Math.hypot(e.x - mx, e.z - mz);
    if (J.t < 7) { const ax = e.x - J.x, az = e.z - J.z, l = Math.hypot(ax, az) || 1; hFootMove(e, e.x + ax / l * 6, e.z + az / l * 6, dt, true); }
    else { if (d < 12) hFace(e, mx, mz, dt); if (!J.called) { J.called = true; hSay(e, hPick(['yeah 911? somebody just took my car', 'hello police? I been carjacked', 'they took my whole car bro']), d < 60); const C = window.__cops; if (C && C.COP.phase !== 'chase') try { C.copReport(J.x, J.z, 'a carjacking, the owner reports', { units: 2, pri: 2, delay: 6, who: 'the owner reports' }); } catch (er) {} } }
    if (d > 160 || J.t > 120) hKill(e);
  }
  // somebody on foot right at the car: the driver stops and waits (that's how you walk up on a car to jack it)
  const thWaits = (e, d) => foot.on && e.kind === 'reg' && e.inCar && e.mode === 'cruise' && !e.opp && !e.meet && !e.ride && HOOD.racing !== e && d < 5.2;
  { const _thReg = hRegBrain; hRegBrain = function (e, dt, mx, mz, d) {
    if (e.jk) return;
    if (thWaits(e, d)) { e.sp = Math.max(0, (e.sp || 0) - 11 * dt); e.brk = true; if (e.sp > 0.05) { e.x -= Math.sin(e.yaw) * e.sp * dt; e.z -= Math.cos(e.yaw) * e.sp * dt; } if (!e.honkT || performance.now() - e.honkT > 12000) { e.honkT = performance.now(); if (hRnd() < 0.5) hSay(e, hPick(['you good?', 'move bro', 'aye watch out', 'you lost?'])); } return; }
    return _thReg.apply(this, arguments);
  }; }
  // a reload in the middle of it: the hot car is gone (owner got it back), your car is still where you left it
  function thBoot() {
    if (S.car && S.car.hot && Date.now() - S.car.hot.at > 30 * 60000) { S.car = null; foot.park = null; if (car) car.visible = false; syncCarModel(); }
    if (S.th && !S.car) { thSyncOwn(); }
  }

  // ---------- Marchetti Salvage: chop it, or a new VIN and plates so it's yours ----------
  { const _thChop = MENUS.chop; MENUS.chop = function (p) {
    const m = _thChop.apply(this, arguments); const c = S.car; if (!c || !c.hot || !m) return m;
    const v = carValue(c), cut = Math.round(v * 0.3 / 50) * 50, vin = Math.round(Math.max(1500, v * 0.22) / 50) * 50;
    m.sub = `Hot ${thLabel({ id: c.id })}. Junior don't ask.`;
    m.rows = [
      { t: 'Chop it for parts', s: 'Gone in 20 minutes. Clears the stolen car off you', btn: '+' + money(cut), act: () => { S.car = null; foot.park = null; if (car) car.visible = false; syncCarModel(); earn(cut, 'Chop shop'); toast(`Junior's crew had it in pieces. ${S.th ? 'Your own car is still where you left it.' : ''}`, 'good'); closeMenu(); } },
      { t: 'New VIN + plates, keep it', s: 'Clean title. It goes in your garage for good', btn: money(vin), act: () => { if (!spend(vin, 'VIN swap')) return; delete c.hot; c.vin = 1; const o = S.garage.find(q => q && q._out); if (o) { delete o._out; S.th = null; thSyncOwn(); } save(); refreshStats(); toast(`It's yours now. ${o ? 'Your other car got brought to your garage.' : ''}`, 'good'); closeMenu(); } },
      ...m.rows.filter(r => !/VIN/.test(r.t))];
    return m;
  }; }

  // ---------- keys: T steals, E too when that's the prompt; the E for "Your car" while you're in a hot one ----------
  addEventListener('keydown', e => {
    if (e.repeat || !foot.on || inside || menuFn || (e.target && e.target.tagName === 'INPUT')) return;
    const own = TH.own && Math.hypot(foot.x - TH.own.x, foot.z - TH.own.z) < 3.8 && !foot.nearCar;
    if ((e.code === 'KeyE' || e.code === 'KeyF') && own) { e.stopImmediatePropagation(); thReclaim(); return; }
    if ((e.code === 'KeyT' || (e.code === 'KeyE' && !foot.nearCar)) && TH.tgt && !TH.work) { e.stopImmediatePropagation(); thStart(); }
  }, true);

  // ---------- online: friends don't see a car in the spot you stole it from ----------
  NET_HOOK.state.push(() => ({ pkg: TH.gone.slice(-8).map(thKey).join(';') }));
  NET_HOOK.recv.push((p, m) => { if (m.k !== 's') return; const s = typeof m.pkg === 'string' ? m.pkg.slice(0, 200) : ''; const prev = TH.recvGone.get(p.id); const key = s; if (prev && prev.key === key) return; const L = new Set(s ? s.split(';').filter(x => /^-?\d+,-?\d+$/.test(x)) : []); L.key = key; if (L.size) TH.recvGone.set(p.id, L); else TH.recvGone.delete(p.id); PK.dirty = true; });

  { const _thSS = stepStreet; stepStreet = function (t) { _thSS.apply(this, arguments); const n = performance.now(), dt = Math.min(0.05, (n - (TH.last || n)) / 1000); TH.last = n; try { thTick(dt); } catch (er) { if (!TH.err) { TH.err = 1; console.error('steal cars', er); } } }; }
  window.__th = { TH, PK, HOOD, find: thFind, start: thStart, take: thTake, reclaim: thReclaim, tick: thTick, chop: p => MENUS.chop(p), get car() { return car; }, get drv() { return drv; }, get foot() { return foot; } };
  // ==== steal cars (end) ====
