#!/usr/bin/env python3
"""Inject scripts/carlights/_carlights.js into index.html just before the assemble step (idempotent)."""
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
html_p = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'index.html')
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '_carlights.js'), encoding='utf-8').read().rstrip('\n') + '\n'
s = open(html_p, encoding='utf-8').read()
B, E = '  // ==== car lights (begin) ====', '  // ==== car lights (end) ====\n'
if B in s:
    a = s.index(B); b = s.index(E, a) + len(E); s = s[:a] + src + s[b:]
else:
    anchor = '  // ---------- assemble ----------\n'
    assert s.count(anchor) == 1, 'assemble marker missing or repeated'
    i = s.index(anchor); s = s[:i] + src + s[i:]
open(html_p, 'w', encoding='utf-8').write(s)
print('car lights injected')
