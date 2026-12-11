#!/usr/bin/env python3
"""Phase out the early blocky car models (2026-12-11).
The first 8 hand-built cars (Caprice, Hellcat Charger, Camaro, F-150, C8, TRX, Scat Pack Charger, Tahoe) are boxy stand-ins next to
the real hero models. Nothing the world spawns uses them any more: parked cars, highway traffic, AI regulars, meets, street racers,
gang cars, city calls, cop cars, shop showrooms and 2D players' guessed cars all get the closest real model instead. A car a player
already owns keeps working, and the story's box Chevy (and the cheap one on Marketplace) stays until it's rebuilt.
When one of the 8 is rebuilt as a real model, take its id out of OLD_BOXY and it comes back everywhere.
Usage: python3 scripts/realcars/apply_realcars.py index.html   (refuses to run twice)"""
import sys, re
path = sys.argv[1]
src = open(path, encoding='utf-8').read()
if 'const OLD_BOXY' in src:
    sys.exit('already applied')

def sub(old, new, count=1):
    global src
    n = src.count(old)
    if n != count:
        sys.exit(f'expected {count} of: {old[:90]!r}, found {n}')
    src = src.replace(old, new)

BOXY = {
    'chevrolet_caprice_classic_box_chevy_1986': 'chevrolet_nova_1972',
    'dodge_charger_srt_hellcat_widebody_2020': 'dodge_challenger_rt_scat_pack_widebody_2019',
    'dodge_charger_scat_pack_2015': 'dodge_challenger_rt_scat_pack_widebody_2019',
    'chevrolet_camaro_ss_2016': 'ford_mustang_gt_2019',
    'chevrolet_corvette_stingray_c8_2020': 'chevrolet_corvette_z06_c7_2019',
    'ford_f_150_regular_cab_2021': 'mercedes_amg_g63_2019',
    'ram_1500_trx_2021': 'jeep_grand_cherokee_trackhawk_2018',
    'chevrolet_tahoe_2021': 'mercedes_maybach_gls600_2021',
}
js_map = ', '.join(f"{k}: '{v}'" for k, v in BOXY.items())

# 1. the list, the swap and the pool of real models, right after BUILT
sub("  function builtCars(all) {\n",
    "  // REAL-CARS (2026-12-11): the first 8 builds are blocky stand-ins. Nothing the world spawns uses them; each comes back when it's\n"
    "  // rebuilt as a real model (take it out of OLD_BOXY). Cars players already own, and the story's box Chevy, keep working.\n"
    f"  const REAL_FOR = {{ {js_map} }};\n"
    "  const OLD_BOXY = new Set(Object.keys(REAL_FOR));\n"
    "  const realCar = id => (OLD_BOXY.has(id) ? REAL_FOR[id] : id);\n"
    "  const REAL_BUILT = BUILT.filter(id => !OLD_BOXY.has(id));\n"
    "  const sellable = id => !OLD_BOXY.has(id) || id === BUILT[0];   // the cheap box Chevy stays on Marketplace and at Rusty's for now\n"
    "  function builtCars(all) {\n")

# 2. Marketplace and dealers stop listing the other 7
sub("    const list = [], ids = G.cars.map(c => c.id);\n    // a couple of cheap box Chevys always",
    "    const list = [], ids = G.cars.map(c => c.id).filter(sellable);   // REAL-CARS\n    // a couple of cheap box Chevys always")
sub("    if (p.makes) return G.cars.filter(c => p.makes.includes(c.make) && c.y >= 2014);\n    return G.cars;\n",
    "    if (p.makes) return G.cars.filter(c => p.makes.includes(c.make) && c.y >= 2014 && sellable(c.id));\n    return G.cars.filter(c => sellable(c.id));   // REAL-CARS\n")

# 3. parked cars + highway traffic + Yello Belly lot: same weights, real models
sub("  const pkPick = (L, h) =>",
    "  for (const L of [PK_CARS, PK_TRUCKS]) for (const e of L) e[0] = realCar(e[0]);   // REAL-CARS\n  const pkPick = (L, h) =>")

# 4. shop showroom cars (perf shop dyno, paint booth)
sub("BUILT[Math.floor(rnd() * BUILT.length)]", "REAL_BUILT[Math.floor(rnd() * REAL_BUILT.length)]", 2)

# 5. AI regulars / opps
sub("const racer = STREET3D[Math.floor(R() * 7)], id = BUILT[Math.floor(R() * BUILT.length)]",
    "const racer = STREET3D[Math.floor(R() * 7)], id = REAL_BUILT[Math.floor(R() * REAL_BUILT.length)]")

# 6. gang war cars (online ones too)
sub("const carId = BUILT.includes(d.c) ? d.c : BUILT[0]", "const carId = realCar(BUILT.includes(d.c) ? d.c : REAL_BUILT[0])")
sub("c: BUILT[Math.floor(hRnd() * BUILT.length)]", "c: REAL_BUILT[Math.floor(hRnd() * REAL_BUILT.length)]")

# 7. car meets: the lighter real models first on a phone, two of them (hero files are heavier than the old blocks)
m = re.search(r"  const MT_LIGHT = \[[^\]]*\];\n", src)
if not m: sys.exit('MT_LIGHT not found')
src = src.replace(m.group(0), "  const MT_LIGHT = ['ford_mustang_gt_2019', 'chevrolet_nova_1972', 'mercedes_amg_g63_2019', 'dodge_challenger_rt_scat_pack_widebody_2019'];   // REAL-CARS\n")
sub("const MT_CAP = phone ? { cars: 10, models: 3, fans: 4 }", "const MT_CAP = phone ? { cars: 10, models: 2, fans: 4 }")
sub("const pool = (phone ? MT_LIGHT : BUILT).slice();", "const pool = (phone ? MT_LIGHT : REAL_BUILT).slice();")
sub(".filter(q => q.car).length)].id || BUILT[0] });", ".filter(q => q.car).length)].id || REAL_BUILT[0] });")

# 8. city calls (the phone uses the first 4: the lightest real ones)
m = re.search(r"  const CC_CARS = \[[^\]]*\];\n", src)
if not m: sys.exit('CC_CARS not found')
src = src.replace(m.group(0), "  const CC_CARS = ['ford_mustang_gt_2019', 'chevrolet_nova_1972', 'mercedes_amg_g63_2019', 'dodge_challenger_rt_scat_pack_widebody_2019', 'kia_stinger_gt2_2022', 'bmw_m5_g90_2025', 'jeep_grand_cherokee_trackhawk_2018', 'mercedes_maybach_gls600_2021'];   // REAL-CARS\n")

# 9. highway traffic (instanced parked LODs)
m = re.search(r"ids: \['chevrolet_caprice_classic_box_chevy_1986', 'chevrolet_tahoe_2021'[^\]]*\]", src)
if not m: sys.exit('HT ids not found')
src = src.replace(m.group(0), "ids: ['ford_mustang_gt_2019', 'chevrolet_nova_1972', 'mercedes_amg_g63_2019', 'dodge_challenger_rt_scat_pack_widebody_2019', 'jeep_grand_cherokee_trackhawk_2018', 'kia_stinger_gt2_2022', 'bmw_m5_g90_2025']")
sub("truck = /tahoe|f_150|ram/.test(id);", "truck = /tahoe|f_150|ram|g63|gls600|trackhawk/.test(id);")

# 10. cop cars: base kinds + every department's fleet
sub("    charger: { id: 'dodge_charger_scat_pack_2015', liv: 'bw'", "    charger: { id: 'dodge_challenger_rt_scat_pack_widebody_2019', liv: 'bw'")
sub("    tahoe: { id: 'chevrolet_tahoe_2021', liv: 'bw', bar: true, name: 'Tahoe PPV', unit: 'Tahoe' },",
    "    tahoe: { id: 'jeep_grand_cherokee_trackhawk_2018', liv: 'bw', bar: true, name: 'Grand Cherokee PPV', unit: 'Jeep' },")
sub("    hellcat: { id: 'dodge_charger_srt_hellcat_widebody_2020', liv: 'slick'", "    hellcat: { id: 'dodge_challenger_rt_scat_pack_widebody_2019', liv: 'slick'")
sub("const pfModels = () => BUILT.filter(id => !/hayabusa/.test(id));",
    "const pfModels = () => REAL_BUILT.filter(id => !/hayabusa/.test(id));\n"
    "  // REAL-CARS: a department's Charger/Tahoe/F-150 favorites carry over to the real models closest to them\n"
    "  const PF_FAV_REAL = { charger: 'challenger', tahoe: 'trackhawk', f_150: 'g63', ram_1500: 'trackhawk', camaro: 'mustang', c8: 'z06' };")
sub("for (const [k, x] of Object.entries(D[8])) if (id.includes(k)) v = x;",
    "for (const [k, x] of Object.entries(D[8])) if (id.includes(k) || (PF_FAV_REAL[k] && id.includes(PF_FAV_REAL[k]))) v = Math.max(v, x);")

# 11. street race rosters (data rows: name, crew, car id, ...)
ids_re = '|'.join(BOXY)
src, n = re.subn(r"^(\s*\['[^']*', '[^']*', ')(" + ids_re + r")(')", lambda m: m.group(1) + BOXY[m.group(2)] + m.group(3), src, flags=re.M)
if n < 20: sys.exit(f'roster rows: only {n}')
print('roster rows', n)

# 12. a 2D player's car: only an exact 3D id keeps a blocky model; guesses go to the real ones
sub("    for (const [k, v] of Object.entries(TO_2D)) if (v === id) return k;\n    const s = String(id || '');",
    "    for (const [k, v] of Object.entries(TO_2D)) if (v === id) return realCar(k);\n    return realCar(model3dGuess(id));   // REAL-CARS\n  }\n  function model3dGuess(id) {\n    const s = String(id || '');")

# 13. the story's broken-down Hollis car on I-30
sub("wreck = putCar(scene, 'dodge_charger_scat_pack_2015', '#0b0b0d')", "wreck = putCar(scene, realCar('dodge_charger_scat_pack_2015'), '#0b0b0d')")

# 14. tests can see the lists
sub("ready: false, CARS3D, BUILT, syncCarModel,", "ready: false, CARS3D, BUILT, REAL_BUILT, OLD_BOXY, realCar, syncCarModel,")

open(path, 'w', encoding='utf-8').write(src)
print('ok')
