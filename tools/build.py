#!/usr/bin/env python3
"""Build the public Shardborn site.
Usage: python3 -I build.py [main.html] [out_dir]
Takes the main game file, replaces any Shardborn Online module block in it with
online/online-module.html (the source of truth), and writes out_dir/index.html."""
import re, sys, os
here = os.path.dirname(os.path.abspath(__file__))
main = sys.argv[1] if len(sys.argv) > 1 else os.path.join(here, '..', '..', 'index.html')
out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(here, 'dist')
src = open(main, encoding='utf-8').read()
mod = open(os.path.join(here, 'online-module.html'), encoding='utf-8').read().strip()
pat = re.compile(r'<!-- ===== Shardborn Online module.*?<!-- ===== end Shardborn Online module ===== -->', re.S)
n = len(pat.findall(src))
if n > 1: sys.exit('more than one online module block in main file')
src = pat.sub(lambda m: mod, src) if n else src.replace('</body>', mod + '\n</body>', 1)
assert src.count('Shardborn Online module (') == 1
os.makedirs(out, exist_ok=True)
open(os.path.join(out, 'index.html'), 'w', encoding='utf-8').write(src)
print('built', os.path.join(out, 'index.html'), len(src), 'bytes', '(replaced module)' if n else '(appended module)')
