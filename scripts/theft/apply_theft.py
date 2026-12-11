#!/usr/bin/env python3
"""Steal NPC cars: break into parked cars, carjack drivers, hot cars + police (2026-12-11).
Injects _theft.js right before `// ==== patch notes (begin) ====` and lets a stolen car drive out of its parking box.
Usage: python3 scripts/theft/apply_theft.py index.html   (refuses to run twice)"""
import sys, os
path = sys.argv[1]
src = open(path, encoding='utf-8').read()
if '// ==== steal cars (begin) ====' in src:
    sys.exit('already applied')
block = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '_theft.js'), encoding='utf-8').read()

def sub(old, new, count=1):
    global src
    n = src.count(old)
    if n != count:
        sys.exit(f'expected {count} of: {old[:90]!r}, found {n}')
    src = src.replace(old, new)

# the parking box a stolen car came out of isn't a wall for it (or for you on foot) while it's gone
sub("    for (const b of _list) {\n      if (A.x + R < b.x0 || A.x - R > b.x1",
    "    for (const b of _list) {\n      if (b.stolenOut) continue;   // STEAL-CARS\n      if (A.x + R < b.x0 || A.x - R > b.x1")
sub("        if (b.walk) continue;   // porch strips: solid for cars, you walk on them (MOVES)",
    "        if (b.walk || b.stolenOut) continue;   // porch strips: solid for cars, you walk on them (MOVES); a stolen car's empty spot (STEAL-CARS)")
sub("  // ==== patch notes (begin) ====", block + "  // ==== patch notes (begin) ====")
open(path, 'w', encoding='utf-8').write(src)
print('ok')
