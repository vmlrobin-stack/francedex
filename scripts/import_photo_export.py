#!/usr/bin/env python3
"""Intègre au catalogue du site un export « Exporter le catalogue photo » fait depuis le jeu (Administration).
Usage : python3 scripts/import_photo_export.py francedex-photos.json   puis   python3 scripts/build.py"""
import json, os, sys, time
src = json.load(open(sys.argv[1], encoding='utf-8'))
assert src.get('format') == 'fdx-photos-1', 'fichier non reconnu'
pdir = os.path.join(os.path.dirname(__file__), '..', 'data', 'photos'); os.makedirs(pdir, exist_ok=True)
spath = os.path.join(pdir, '_state.json'); state = json.load(open(spath, encoding='utf-8')) if os.path.exists(spath) else {}
added = 0
for dep, m in src['deps'].items():
    p = os.path.join(pdir, dep + '.json'); cur = json.load(open(p, encoding='utf-8')) if os.path.exists(p) else {}
    for code, rec in m.items():
        if code not in cur: added += 1
        cur[code] = rec
        state[code] = {'status': 'ok', 'file': rec[0], 'thumb': 'https://upload.wikimedia.org/wikipedia/commons/thumb/' + rec[1], 'w': rec[2], 'h': rec[3], 'artist': rec[4], 'license': rec[5], 'licenseUrl': rec[6], 'qid': rec[7], 't': time.time()}
    json.dump(cur, open(p, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
json.dump(state, open(spath, 'w', encoding='utf-8'), ensure_ascii=False)
print(f'{added} photos ajoutées ; lance maintenant : python3 scripts/fetch_photos.py --report && python3 scripts/build.py')
