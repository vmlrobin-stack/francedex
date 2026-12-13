#!/usr/bin/env python3
"""Intègre au catalogue le fichier produit par la collecte dans le navigateur (tools/harvest.js, format fdx-harvest-1).

Écrit :
  data/photos/<dep>.json   {code: [fichier, chemin miniature, largeur, hauteur, auteur, licence, lien licence, QID, source]}
  data/photos/summary.json compteurs exacts (avec photo, sans photo exploitable, par source)
  data/photos/_state.json  état compatible avec scripts/fetch_photos.py (--report, reprise)
  data/geo/<dep>.json      {code: [lon, lat, superficie_ha, tracé SVG, largeur, hauteur]}
  data/geo/summary.json
Chaque photo est revérifiée : licence libre (NC/ND exclues), nom de fichier, chemin Wikimedia, taille minimale.
Usage : python3 scripts/import_harvest.py francedex-harvest.json && python3 scripts/build.py
"""
import csv, json, os, re, sys, time, unicodedata
from collections import Counter, defaultdict

OK_LIC = re.compile(r'^(cc0|cc[ -]?by(-sa)?([ -]\d(\.\d)?)?( [a-z-]+)?|public domain|domaine public|pd([ -].*)?|gfdl.*|attribution|fal|licence art libre|free art license)$', re.I)
BAD_LIC = re.compile(r'\b(nc|nd)\b|non[- ]commercial|no deriv', re.I)
BAD_NAME = re.compile(r'(blason|armoiries|coat[ _]of[ _]arms|logo|flag|drapeau|locator|location[ _]map|carte|map|plan[ _]|svg$|\.pdf$|signature)', re.I)
PATH = re.compile(r'^([0-9a-f]/[0-9a-f]{2}/[^/]+/[^/]*\d+px-[^/]+|o:[0-9a-f]/[0-9a-f]{2}/[^/]+)$')
# Photos trouvées seulement dans la catégorie Commons : on écarte les sujets anecdotiques (la vue aérienne IGN fera mieux).
WEAK_CAT = re.compile(r'(bo[iî]te[ _-]?(à|a)[ _-]?livres|book ?box|panneau|signpost|road ?sign|motocross|plaque|enseigne|poubelle|bo[iî]te aux lettres|mailbox|affiche|parking|chantier|travaux|accident|voiture|car show)', re.I)
# Panneaux d'entrée de ville et boîtes à livres : vrais clichés de la commune, mais la vue aérienne IGN est plus parlante.
SIGN = re.compile(r'(panneau|city[ _-]?limit|town[ _-]?sign|village[ _-]?sign|ortsschild|entr[ée]e[ _](de|du|d)|bo[iî]te[ _]?(à|a)[ _]?livres)', re.I)
DEDIC = re.compile(r'(eglise|église|chapelle|church|chapel|abbaye|basilique|cathédrale|cathedrale|prieuré|calvaire|fontaine|pardon)', re.I)
def norm(t): return re.sub(r'[^a-z0-9]+', ' ', unicodedata.normalize('NFD', t).encode('ascii', 'ignore').decode().lower()).strip()
SOURCES = {'p18': 'image Wikidata', 'aer': 'vue aérienne Wikidata', 'pan': 'vue panoramique Wikidata', 'nig': 'vue de nuit Wikidata',
           'wp': 'image de l\'article Wikipédia', 'cat': 'catégorie Commons de la commune'}


def lic_url(lic):
    """Lien officiel de la licence quand Commons ne le fournit pas (attribution complète)."""
    m = re.match(r'^cc[ -]?(by(?:-sa)?)[ -](\d\.\d)(?: ([a-z]{2}))?$', (lic or '').strip(), re.I)
    if m: return f"https://creativecommons.org/licenses/{m.group(1).lower()}/{m.group(2)}/" + (m.group(3).lower() + '/' if m.group(3) else '')
    if re.match(r'^cc0', lic or '', re.I): return 'https://creativecommons.org/publicdomain/zero/1.0/'
    if re.match(r'^(fal|licence art libre|free art license)', lic or '', re.I): return 'https://artlibre.org/licence/lal/'
    if re.match(r'^gfdl', lic or '', re.I): return 'https://www.gnu.org/licenses/fdl-1.3.html'
    return ''


def main():
    if len(sys.argv) < 2: sys.exit(__doc__)
    src = json.load(open(sys.argv[1], encoding='utf-8'))
    if src.get('format') != 'fdx-harvest-1': sys.exit('fichier non reconnu (format attendu : fdx-harvest-1)')
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
    rows = {r['code']: r for r in csv.DictReader(open(os.path.join(root, 'communes.tsv'), encoding='utf-8'), delimiter='\t')}
    part = src.get('part') or ('geo' if '--geo' in sys.argv else 'photos' if '--photos' in sys.argv else 'all')
    pdir, gdir = os.path.join(root, 'photos'), os.path.join(root, 'geo')
    os.makedirs(pdir, exist_ok=True); os.makedirs(gdir, exist_ok=True)

    if part == 'geo': return import_geo(src, rows, gdir)
    by, state, reasons, srcs, rejected = defaultdict(dict), {}, Counter(), Counter(), Counter()
    for code, r in src.get('photos', {}).items():
        if code not in rows: rejected['code inconnu'] += 1; continue
        f, path, w, h, a, lic, url, qid, s = (r + [''] * 9)[:9]
        why = ''
        if not isinstance(f, str) or BAD_NAME.search(f): why = 'nom de fichier exclu'
        elif not lic or BAD_LIC.search(lic) or not OK_LIC.match(lic): why = 'licence ' + str(lic)
        elif not PATH.match(path or ''): why = 'chemin invalide'
        elif min(int(w or 0), int(h or 0)) < 300: why = 'trop petite'
        elif s == 'cat' and WEAK_CAT.search(f): why = 'sujet anecdotique (catégorie)'
        if why:
            rejected[why] += 1; state[code] = {'status': 'rejected', 'why': why, 'file': f, 'qid': qid, 't': time.time()}; continue
        if url and not re.match(r'^https://', url): url = ''
        if not url: url = lic_url(lic)
        by[rows[code]['dep']][code] = [f, path, int(w), int(h), (a or 'Auteur non indiqué')[:120], lic, url, qid, s]
        srcs[s] += 1
        thumb = ('https://upload.wikimedia.org/wikipedia/commons/' + path[2:]) if path.startswith('o:') else ('https://upload.wikimedia.org/wikipedia/commons/thumb/' + path)
        state[code] = {'status': 'ok', 'file': f, 'thumb': thumb, 'w': int(w), 'h': int(h), 'artist': a, 'license': lic, 'licenseUrl': url, 'qid': qid, 'source': s, 't': time.time()}
    # Une photo = une commune : un fichier partagé par plusieurs communes n'est gardé que pour celles que son nom désigne ;
    # un fichier dont le nom désigne une autre commune du département (et pas la sienne) est écarté.
    bydep = defaultdict(list)
    for c, r in rows.items(): bydep[r['dep']].append((c, norm(r['nom'])))
    files = defaultdict(list)
    for dep, m in by.items():
        for c, rec in m.items(): files[rec[0]].append(c)
    def drop(c, why):
        dep = rows[c]['dep']; rec = by[dep].pop(c); srcs[rec[8]] -= 1; rejected[why] += 1
        state[c] = {'status': 'rejected', 'why': why, 'file': rec[0], 'qid': rec[7], 't': time.time()}
    # décisions vérifiées à la main (lieu réel de la photo)
    MANUAL = {'98738': 'keep', '98735': 'drop'}   # « Papeete - Marina Taina » : la marina Taina est à Punaauia
    # photos choisies à la main quand la photo Wikidata est fausse (catégorie « Port de Papeete », image de l'article Wikipédia)
    MANUAL_PHOTO = {'98735': ['FP-papeete-hafen-1.jpg', 'b/b2/FP-papeete-hafen-1.jpg/500px-FP-papeete-hafen-1.jpg', 4928, 3264, 'Balou46', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/', 'Q130800', 'wp']}
    for c, act in MANUAL.items():
        if c in rows and rows[c]['dep'] in by and c in by[rows[c]['dep']] and act == 'drop': drop(c, 'vérification manuelle : photo d\'une autre commune')
    for f, cs in files.items():
        cs = [c for c in cs if c in by[rows[c]['dep']]]
        if any(MANUAL.get(c) == 'keep' for c in cs): continue
        fn = ' ' + norm(os.path.splitext(f)[0]) + ' '
        if SIGN.search(f) and not re.search(r'd[ée]truit', f, re.I):   # les panneaux des villages détruits (Verdun) sont gardés
            for c in cs:
                if rows[c]['dep'] != '987': drop(c, "panneau ou boîte à livres (vue aérienne à la place)")   # pas de vue IGN en Polynésie
            continue
        named = [c for c in cs if ' ' + norm(rows[c]['nom']) + ' ' in fn]
        for c in cs:
            if len(cs) > 1 and c not in named: drop(c, 'photo partagée avec une autre commune'); continue
            if c in named: continue
            own = norm(rows[c]['nom'])
            other = [n for c2, n in bydep[rows[c]['dep']] if c2 != c and len(n) >= 7 and ' ' + n + ' ' in fn and n not in own and own not in n
                     and not (re.match(r'^(saint|sainte|st|ste) ', n) and DEDIC.search(f))]
            if other and rows[c]['dep'] != '987': drop(c, 'nom de fichier désignant une autre commune')
    for c, rec in MANUAL_PHOTO.items():
        if c in rows and c not in by[rows[c]['dep']]:
            by[rows[c]['dep']][c] = rec; srcs[rec[8]] += 1
            state[c] = {'status': 'ok', 'file': rec[0], 'thumb': 'https://upload.wikimedia.org/wikipedia/commons/thumb/' + rec[1], 'w': rec[2], 'h': rec[3], 'artist': rec[4], 'license': rec[5], 'licenseUrl': rec[6], 'qid': rec[7], 'source': 'manuel', 't': time.time()}
    for code, why in src.get('none', {}).items():
        if code in rows and code not in state: state[code] = {'status': 'none', 'why': why, 't': time.time()}; reasons[why] += 1
    for f in os.listdir(pdir):
        if f.endswith('.json') and f not in ('summary.json', '_state.json'): os.remove(os.path.join(pdir, f))
    for dep, m in by.items():
        json.dump(m, open(os.path.join(pdir, dep + '.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    json.dump(state, open(os.path.join(pdir, '_state.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    n_ok = sum(len(m) for m in by.values())
    summary = {'total': len(rows), 'avec_photo': n_ok, 'sans_photo_exploitable': len(rows) - n_ok - sum(1 for c in rows if c not in state),
               'restant_a_traiter': sum(1 for c in rows if c not in state),
               'par_source': {SOURCES.get(k, k): v for k, v in srcs.most_common()}, 'refusees_a_l_import': dict(rejected),
               'raisons_sans_photo': dict(reasons), 'collecte': src.get('exported'), 'maj': time.strftime('%Y-%m-%d %H:%M')}
    json.dump(summary, open(os.path.join(pdir, 'summary.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

    geo = import_geo(src, rows, gdir) if part == 'all' and src.get('geo') else None
    print(json.dumps({'photos': summary, 'contours': geo}, ensure_ascii=False, indent=1))


def import_geo(src, rows, gdir):
    nc = ng = 0
    for f in os.listdir(gdir):
        if f.endswith('.json') and f != 'summary.json': os.remove(os.path.join(gdir, f))
    for dep, m in src.get('geo', {}).items():
        m = {c: v for c, v in m.items() if c in rows}
        if not m: continue
        json.dump(m, open(os.path.join(gdir, dep + '.json'), 'w', encoding='utf-8'), separators=(',', ':'))
        ng += len(m); nc += sum(1 for v in m.values() if len(v) > 3 and v[3])
    res = {'total': len(rows), 'avec_centre': ng, 'avec_contour': nc, 'maj': time.strftime('%Y-%m-%d %H:%M')}
    json.dump(res, open(os.path.join(gdir, 'summary.json'), 'w'), indent=1)
    if src.get('part') == 'geo': print(json.dumps({'contours': res}, ensure_ascii=False))
    return res


if __name__ == '__main__':
    main()
