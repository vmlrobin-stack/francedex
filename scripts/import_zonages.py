#!/usr/bin/env python3
"""Ajoute aux communes les drapeaux Littoral (4096) et Montagne (8192) à partir de data/zonages.json
(listes officielles de l'Observatoire des territoires, géographie 2026). À relancer après import_cog.py."""
import json
from pathlib import Path
R = Path(__file__).resolve().parent.parent
LIT, MON = 4096, 8192
z = json.loads((R / 'data/zonages.json').read_text(encoding='utf-8'))
lit, mon = set(z['littoral']), set(z['montagne'])
p = R / 'data/communes.tsv'; lines = p.read_text(encoding='utf-8').split('\n')
head = lines[0].split('\t'); fi = head.index('flags'); out = [lines[0]]; n = [0, 0]
for l in lines[1:]:
    if not l: continue
    a = l.split('\t'); f = int(a[fi]) & ~(LIT | MON)
    if a[0] in lit: f |= LIT; n[0] += 1
    if a[0] in mon: f |= MON; n[1] += 1
    a[fi] = str(f); out.append('\t'.join(a))
p.write_text('\n'.join(out) + '\n', encoding='utf-8')
missing = (lit | mon) - {l.split('\t')[0] for l in out[1:]}
print(f'littoral {n[0]}/{len(lit)} · montagne {n[1]}/{len(mon)} · codes inconnus : {len(missing)}')
