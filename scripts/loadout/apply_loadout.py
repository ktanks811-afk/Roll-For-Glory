# Loadout + gun upgrades (2026-11-29): injects _loadout.js into the MW Test index.html at the end of the guns block
# and adds the small hooks it needs in the guns core, draw styles, police, county jail and Amazin'. Safe to rerun.
import sys, re, os
here = os.path.dirname(os.path.abspath(__file__))
p = sys.argv[1] if len(sys.argv) > 1 else os.path.join(here, '..', '..', 'index.html')
s = open(p).read()
src = open(os.path.join(here, '_loadout.js')).read()
B, E = '  // ==== loadout (begin) ====\n', '  // ==== loadout (end) ====\n'
s = re.sub(re.escape(B) + '.*?' + re.escape(E), '', s, flags=re.S)
anchor = '  window.__guns.pv = { PV, pvHurt,'
assert s.count(anchor) == 1, 'pv anchor'
s = s.replace(anchor, B + src + E + anchor)

def patch(old, new, tag):
    global s
    if new in s:
        return
    assert s.count(old) == 1, tag + ': ' + str(s.count(old))
    s = s.replace(old, new)

# draw style: the carry spot picks how you draw
patch("const drawStyle = (g, D) => { const list = DRAW_STYLES[D.pistol ? 'pistol' : 'arp']; return (g && list.find(s => s.id === g.draw)) || list[0]; };",
      "const drawStyle = (g, D) => { const list = DRAW_STYLES[D.pistol ? 'pistol' : 'arp']; return (g && window.__lo && window.__lo.style(g, D, list)) || (g && list.find(s => s.id === g.draw)) || list[0]; };",
      'drawStyle')
m = re.search(r"  const restDefOf = \(D, st\) => st\.carry === 'waist' \?(.*?);\n", s)
if m and 'window.__lo' not in m.group(0):
    s = s.replace(m.group(0), "  const restDefOf = (D, st) => (st.carry && st.carry.startsWith('lo_') && window.__lo && window.__lo.rest(st.carry.slice(3), D)) || (st.carry === 'waist' ?" + m.group(1) + ");\n")
assert 'window.__lo.rest(st.carry.slice(3)' in s, 'restDefOf'
# other players' holstered gun sits where they carry it
patch("    poseAt(D.pistol ? POSE.pistolHip(D) : POSE.arpBack(D), PA); poseAt(D.pistol ? POSE.pistolAim(D) : POSE.arpAim(D), PB);",
      "    poseAt((window.__lo && window.__lo.restPeer(p, D, P)) || (D.pistol ? POSE.pistolHip(D) : POSE.arpBack(D)), PA); poseAt(D.pistol ? POSE.pistolAim(D) : POSE.arpAim(D), PB);",
      'pvDrawGun')
# what you carry slows you down
patch("    const sp = lerp(2.5, 7.2, foot.runB);\n",
      "    const sp = lerp(2.5, 7.2, foot.runB) * (window.__lo && S ? window.__lo.spd(foot.runB) : 1);\n",
      'speed')
# county jail: only the guns on you (and the trunk if you were in the car) get booked, one charge per gun
patch("    const A = S.arms3d; if (A && A.guns.some(g => g && g.sw)) ch.add('switch');",
      "    const A = S.arms3d; if (A && A.guns.some(g => g && g.sw && (!window.__lo || window.__lo.found(g, !foot.on)))) ch.add('switch');",
      'jlArrest switch')
patch("    const A = S.arms3d, guns = A ? A.guns.splice(0) : []; if (A) A.eq = -1;\n    const keep = guns.filter(g => !(g && g.sw && ch.includes('switch')));",
      "    const LOB = window.__lo && S.arms3d ? window.__lo.book(ch, st) : null;\n    const A = S.arms3d, guns = A ? A.guns.splice(0) : []; if (A) A.eq = -1;\n    const keep = guns.filter(g => !(g && g.sw && ch.includes('switch')) && !(LOB && LOB.ev.has(g)));\n    if (LOB && A) A.guns.push(...LOB.stash);",
      'jBook')
patch("    const A = S.arms3d; if (A && A.guns && A.guns.length && !(S.ltc)) jCharge('unl_carry');",
      "    const A = S.arms3d; if (A && A.guns && A.guns.some(g => !window.__lo || window.__lo.onMe(g)) && !(S.ltc)) jCharge('unl_carry');",
      'scCharge')
# traffic stop: "any weapons in the vehicle?"
patch("  function copTicketMenu() {\n    const st = COP.stop; if (!st) return null;\n",
      "  function copTicketMenu() {\n    const st = COP.stop; if (!st) return null;\n    if (window.__lo && S.arms3d) { const lm = window.__lo.stopMenu(st); if (lm) return lm; }\n",
      'copTicketMenu')
# Amazin': a Loadout tab, deliveries go on you, Equip only for guns on you
patch("['gear', 'My gear']];", "['gear', 'My gear'], ['load', 'Loadout']];", 'az tabs')
patch("    } else if (azPick >= 0 && a.guns[azPick]) {\n",
      "    } else if (azTab === 'load' && window.__lo) {\n      const R = window.__lo.rows(item, a); rows = R.rows; note = R.note;\n    } else if (azPick >= 0 && a.guns[azPick]) {\n",
      'az load branch')
patch("a.guns.push(g); if (a.eq < 0) a.eq = a.guns.length - 1; toast(`${D.name} delivered. It's in My gear.`, 'good');",
      "a.guns.push(g); if (window.__lo) window.__lo.delivered(g); else { if (a.eq < 0) a.eq = a.guns.length - 1; toast(`${D.name} delivered. It's in My gear.`, 'good'); }",
      'az deliver')
patch("a.eq === i ? 'Unequip' : 'Equip', () => set(() => { a.eq = a.eq === i ? -1 : i; }",
      "a.eq === i ? 'Unequip' : (window.__lo && !window.__lo.onMe(g) ? (g.at === 'trunk' ? 'In trunk' : 'In safe') : 'Equip'), () => (window.__lo && !window.__lo.onMe(g) && a.eq !== i) ? (azTab = 'load', azPick = -1, window.__lo.LO.pick = null, azRender()) : set(() => { a.eq = a.eq === i ? -1 : i; }",
      'gear equip')
patch("    sc.querySelectorAll('[data-tab]').forEach(el => el.onclick = () => { azTab = el.dataset.tab; azPick = -1; azRender(); });",
      "    sc.querySelectorAll('[data-tab]').forEach(el => el.onclick = () => { azTab = el.dataset.tab; azPick = -1; if (window.__lo) window.__lo.LO.pick = null; azRender(); });",
      'az tab click')
patch("    sc.querySelector('.ph-back').onclick = () => { if (azPick >= 0) { azPick = -1; azRender(); } else phoneHome(); };",
      "    sc.querySelector('.ph-back').onclick = () => { if (window.__lo && window.__lo.LO.pick) { window.__lo.LO.pick = null; azRender(); } else if (azPick >= 0) { azPick = -1; azRender(); } else phoneHome(); };",
      'az back')
open(p, 'w').write(s)
print('ok')
