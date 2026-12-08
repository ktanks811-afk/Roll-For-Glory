#!/usr/bin/env python3
"""Patch notes for the 3D game (Murda Worth SR on MW Test).

Every update: add an entry at the TOP of patch-notes.json (id YYYY-MM-DD.N, higher than the one below it), then run
    python3 scripts/patch-notes.py
It checks the notes, puts the patch-notes block (scripts/patch-notes-block.js) into index.html right before the final boot()
if it isn't there yet (or refreshes it), and copies the notes into it. Players who open the game get a What's new card; players
who are already in the game see an "update is out" banner, because the game reads patch-notes.json from the server.
"""
import json, re, sys, pathlib

root = pathlib.Path(__file__).resolve().parent.parent
idx = root / 'index.html'
data = json.loads((root / 'patch-notes.json').read_text())
notes = data['notes']
ids = [n['id'] for n in notes]
for n in notes:
    assert re.fullmatch(r'\d{4}-\d{2}-\d{2}\.\d+', n['id']), 'bad id ' + n['id']
    assert n.get('title') and n.get('items'), 'note needs a title and items: ' + n['id']
assert ids == sorted(ids, reverse=True) and len(set(ids)) == len(ids), 'notes must be newest first with unique ids'

block = (root / 'scripts' / 'patch-notes-block.js').read_text()
payload = json.dumps([{k: n[k] for k in ('id', 'date', 'title', 'items') if k in n} for n in notes], ensure_ascii=False)
payload = payload.replace('</', '<\\/')
block = block.replace('/*PN_DATA*/[]/*PN_DATA_END*/', '/*PN_DATA*/' + payload + '/*PN_DATA_END*/')

s = idx.read_text()
B, E = '  // ==== patch notes (begin) ====', '  // ==== patch notes (end) ====\n'
if B in s:
    a = s.index(B); b = s.index(E, a) + len(E)
    s = s[:a] + block + s[b:]
else:
    tail = '  boot();\n})();\n</script>'
    k = s.rfind(tail)
    if k < 0:
        sys.exit('could not find the final boot() in index.html')
    s = s[:k] + block + s[k:]
idx.write_text(s)
print(f'patch notes: {len(notes)} updates, newest {ids[0]} ({notes[0]["title"]})')
