#!/usr/bin/env python3
"""Inject the neon night garage into the MW Test index.html (idempotent). Usage: build.py <repo>/index.html"""
import sys, os, re
p = sys.argv[1]; s = open(p, encoding='utf-8').read()
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '_ng.js'), encoding='utf-8').read().rstrip('\n') + '\n'
B, E = '  // ==== neon night garage (begin) ====', '  // ==== neon night garage (end) ====\n'
if B in s:
    i = s.index(B); j = s.index(E, i) + len(E); s = s[:i] + s[j:]
A = '  // ---------- assemble ----------'
assert s.count(A) == 1
s = s.replace(A, src + A)
HOOK = "    if (NG.on) { ngStep(dt); if (NG.on && NG.scene) { ngReflect(); r2(NG.scene, NG.cam); return; } }\n"
K = "    if (KS.on) { ksStep(dt);"
if HOOK not in s:
    assert s.count(K) == 1
    s = s.replace(K, HOOK + K)
open(p, 'w', encoding='utf-8').write(s)
print('ok', len(s))
