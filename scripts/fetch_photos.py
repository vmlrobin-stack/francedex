#!/usr/bin/env python3
"""FranceDex - constitution progressive du catalogue de photographies.

Pour chaque commune (code INSEE) :
 1. Wikidata : l'élément dont le « code commune INSEE » (P374) est ce code, et son image (P18).
    Seule l'image de la commune elle-même est retenue ; jamais celle d'une autre commune.
 2. Wikimedia Commons : métadonnées de l'image (auteur, licence, page source, miniature).
    Sont refusées : licences NC/ND ou inconnues, cartes, blasons, logos, drapeaux, fichiers non photo.

Le résultat est un catalogue persistant (data/photos/<dep>.json) et un journal de reprise
(data/photos/_state.json) : relancer le script ne refait que ce qui reste à traiter.
Aucune image n'est téléchargée par défaut : le jeu affiche les miniatures officielles
(upload.wikimedia.org) en chargement différé. --thumbs télécharge des miniatures pour un
hébergement autonome (Cloudflare R2, etc.).

Respect des conditions d'utilisation :
 - User-Agent identifiant le projet (obligatoire chez Wikimedia) ;
 - une seule requête à la fois, pause entre requêtes, maxlag=5 sur l'API Commons ;
 - gestion des réponses 429/503 (Retry-After) avec attente progressive.

Usage :
  python3 scripts/fetch_photos.py                    # tout le catalogue, reprise automatique
  python3 scripts/fetch_photos.py --deps 17,29       # quelques départements
  python3 scripts/fetch_photos.py --refresh-older 90 # revoir les fiches de plus de 90 jours
  python3 scripts/fetch_photos.py --report           # afficher les compteurs
Bibliothèque standard Python 3.9+ uniquement.
"""
import argparse, csv, json, os, re, sys, time, html, urllib.parse, urllib.request, urllib.error
from collections import defaultdict

WDQS = os.environ.get('FDX_WDQS', 'https://query.wikidata.org/sparql')
COMMONS = os.environ.get('FDX_COMMONS', 'https://commons.wikimedia.org/w/api.php')
UA = os.environ.get('FDX_UA', 'FranceDexPhotoBot/2.0 (jeu de cartes non commercial sur les communes ; https://github.com/ ; contact : voir README)')
OK_LICENSE = re.compile(r'^(cc0|cc[ -]?by(-sa)?([ -]\d(\.\d)?)?( [a-z-]+)?|public domain|domaine public|pd([ -].*)?|gfdl.*|attribution|fal|licence art libre|free art license)$', re.I)
BAD_LICENSE = re.compile(r'\b(nc|nd)\b|non[- ]commercial|no deriv', re.I)
BAD_NAME = re.compile(r'(blason|armoiries|coat[ _]of[ _]arms|logo|flag|drapeau|locator|location[ _]map|carte|map|plan[ _]|svg$|\.pdf$|signature)', re.I)
BAD_CATEGORY = re.compile(r'(coats? of arms|blasons|logos|flags of|locator maps|maps of|location maps|cartes de)', re.I)
OK_MIME = {'image/jpeg', 'image/png', 'image/webp', 'image/tiff'}


def http(url, data=None, accept='application/json', tries=6):
    body = urllib.parse.urlencode(data).encode() if data is not None else None
    wait = 5
    for t in range(tries):
        req = urllib.request.Request(url, data=body, headers={'User-Agent': UA, 'Accept': accept,
                                                              **({'Content-Type': 'application/x-www-form-urlencoded'} if body else {})})
        try:
            with urllib.request.urlopen(req, timeout=90) as r:
                return json.loads(r.read().decode('utf-8'))
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 502, 503, 504):
                ra = e.headers.get('Retry-After')
                pause = int(ra) if ra and ra.isdigit() else wait
                print(f'    HTTP {e.code}, nouvelle tentative dans {pause} s'); time.sleep(pause); wait = min(wait * 2, 300); continue
            raise
        except (urllib.error.URLError, TimeoutError) as e:
            print(f'    réseau : {e}, nouvelle tentative dans {wait} s'); time.sleep(wait); wait = min(wait * 2, 300)
    raise RuntimeError('échec répété : ' + url)


def strip_html(s):
    s = re.sub(r'<(script|style)[^>]*>.*?</\1>', ' ', s or '', flags=re.S | re.I)
    s = re.sub(r'<[^>]+>', ' ', s)
    return re.sub(r'\s+', ' ', html.unescape(s)).strip()


def wikidata_images(codes):
    """Retourne {code: [(qid, label, fichier|None, dissoute)]} pour un lot de codes INSEE."""
    values = ' '.join(f'"{c}"' for c in codes)
    q = f"""SELECT ?insee ?item ?itemLabel ?image ?end WHERE {{
  VALUES ?insee {{ {values} }}
  ?item wdt:P374 ?insee .
  OPTIONAL {{ ?item wdt:P18 ?image }}
  OPTIONAL {{ ?item wdt:P576 ?end }}
  SERVICE wikibase:label {{ bd:serviceParam wikibase:language "fr". }}
}}"""
    j = http(WDQS, {'query': q, 'format': 'json'}, accept='application/sparql-results+json')
    out = defaultdict(list)
    for b in j['results']['bindings']:
        img = b.get('image', {}).get('value')
        f = urllib.parse.unquote(img.rsplit('/', 1)[-1]).replace('_', ' ') if img else None
        out[b['insee']['value']].append((b['item']['value'].rsplit('/', 1)[-1], b.get('itemLabel', {}).get('value', ''), f, 'end' in b))
    return out


def commons_info(files):
    j = http(COMMONS, {'action': 'query', 'format': 'json', 'formatversion': '2', 'maxlag': '5', 'prop': 'imageinfo',
                       'iiprop': 'url|extmetadata|size|mime', 'iiurlwidth': '500',
                       'iiextmetadatafilter': 'Artist|LicenseShortName|LicenseUrl|Categories|Credit',
                       'titles': '|'.join('File:' + f for f in files)})
    if 'error' in j and j['error'].get('code') == 'maxlag':
        time.sleep(5); return commons_info(files)
    q = j.get('query', {}); norm = {n['to']: n['from'] for n in q.get('normalized', [])}
    out = {}
    for p in q.get('pages', []):
        name = norm.get(p['title'], p['title']).replace('File:', '', 1).replace('_', ' ')
        if p.get('missing') or not p.get('imageinfo'): out[name] = {'status': 'rejected', 'why': 'fichier absent'}; continue
        ii = p['imageinfo'][0]; m = ii.get('extmetadata', {})
        lic = strip_html(m.get('LicenseShortName', {}).get('value', ''))
        cats = m.get('Categories', {}).get('value', '')
        why = None
        if ii.get('mime') not in OK_MIME: why = 'format ' + str(ii.get('mime'))
        elif not lic or BAD_LICENSE.search(lic) or not OK_LICENSE.match(lic): why = 'licence ' + (lic or 'inconnue')
        elif BAD_CATEGORY.search(cats) or BAD_NAME.search(name): why = 'pas une photographie'
        elif min(ii.get('width', 0), ii.get('height', 0)) < 300: why = 'trop petite'
        if why: out[name] = {'status': 'rejected', 'why': why}; continue
        # Miniatures servies par upload.wikimedia.org ou thumb.wikimedia.org (paramètres utm_ ignorés) ;
        # pour une image d'origine plus petite que 500 px, on garde l'original (préfixe « o: »).
        th = re.match(r'^https://(?:upload|thumb)\.wikimedia\.org/wikipedia/commons/thumb/(.+)$', ii.get('thumburl', '').split('?')[0])
        og = re.match(r'^https://upload\.wikimedia\.org/wikipedia/commons/([0-9a-f]/[0-9a-f]{2}/[^/]+)$', ii.get('url', '').split('?')[0])
        if not th and not og: out[name] = {'status': 'rejected', 'why': 'miniature absente'}; continue
        thumb = 'https://upload.wikimedia.org/wikipedia/commons/thumb/' + th.group(1) if th else 'https://upload.wikimedia.org/wikipedia/commons/' + og.group(1)
        out[name] = {'status': 'ok', 'file': name, 'thumb': thumb, 'page': ii.get('descriptionurl', ''), 'w': ii.get('width'), 'h': ii.get('height'),
                     'artist': strip_html(m.get('Artist', {}).get('value', ''))[:120] or 'Auteur non indiqué', 'license': lic,
                     'licenseUrl': m.get('LicenseUrl', {}).get('value', '')}
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--data', default='data')
    ap.add_argument('--deps', default='')
    ap.add_argument('--batch', type=int, default=250)
    ap.add_argument('--sleep', type=float, default=1.5)
    ap.add_argument('--limit', type=int, default=0)
    ap.add_argument('--refresh-older', type=int, default=0, help='revoir les fiches de plus de N jours')
    ap.add_argument('--report', action='store_true')
    ap.add_argument('--thumbs', default='', help='dossier où télécharger les miniatures (facultatif)')
    a = ap.parse_args()
    pdir = os.path.join(a.data, 'photos'); os.makedirs(pdir, exist_ok=True)
    spath = os.path.join(pdir, '_state.json')
    state = json.load(open(spath, encoding='utf-8')) if os.path.exists(spath) else {}
    rows = list(csv.DictReader(open(os.path.join(a.data, 'communes.tsv'), encoding='utf-8'), delimiter='\t'))
    names = {r['code']: r['nom'] for r in rows}; depof = {r['code']: r['dep'] for r in rows}
    deps = set(a.deps.split(',')) if a.deps else None
    now = time.time()

    def todo(c):
        s = state.get(c)
        if not s: return True
        return a.refresh_older and now - s.get('t', 0) > a.refresh_older * 86400

    def save():
        tmp = spath + '.tmp'; json.dump(state, open(tmp, 'w', encoding='utf-8'), ensure_ascii=False); os.replace(tmp, spath)
        by = defaultdict(dict)
        for c, s in state.items():
            if s.get('status') == 'ok' and c in depof:
                by[depof[c]][c] = [s['file'], (s['thumb'].replace('https://upload.wikimedia.org/wikipedia/commons/thumb/', '') if '/commons/thumb/' in s['thumb'] else 'o:' + s['thumb'].replace('https://upload.wikimedia.org/wikipedia/commons/', '')), s['w'], s['h'], s['artist'], s['license'], s['licenseUrl'], s.get('qid', '')]
        for d, m in by.items(): json.dump(m, open(os.path.join(pdir, d + '.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
        counts = defaultdict(int)
        for c in names: counts[state.get(c, {}).get('status', 'pending')] += 1
        summary = {'total': len(names), 'avec_photo': counts['ok'], 'sans_photo_exploitable': counts['none'] + counts['rejected'],
                   'restant_a_traiter': counts['pending'], 'detail': dict(counts), 'maj': time.strftime('%Y-%m-%d %H:%M')}
        json.dump(summary, open(os.path.join(pdir, 'summary.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        return summary

    if a.report: print(json.dumps(save(), ensure_ascii=False, indent=1)); return
    codes = [r['code'] for r in rows if (not deps or r['dep'] in deps) and todo(r['code'])]
    if a.limit: codes = codes[:a.limit]
    print(f'{len(codes)} communes à traiter')
    for i in range(0, len(codes), a.batch):
        lot = codes[i:i + a.batch]
        wd = wikidata_images(lot); time.sleep(a.sleep)
        pick = {}
        for c in lot:
            cands = [x for x in wd.get(c, []) if not x[3]] or []
            if not cands: state[c] = {'status': 'none', 'why': 'aucun élément Wikidata actif', 't': now}; continue
            withimg = [x for x in cands if x[2]]
            if not withimg: state[c] = {'status': 'none', 'why': 'pas d\'image P18', 'qid': cands[0][0], 't': now}; continue
            best = sorted(withimg, key=lambda x: x[1] != names[c])[0]
            pick[c] = best
        files = sorted({x[2] for x in pick.values()})
        info = {}
        for k in range(0, len(files), 50):
            info.update(commons_info(files[k:k + 50])); time.sleep(a.sleep / 2)
        for c, (qid, label, f, _) in pick.items():
            r = info.get(f) or {'status': 'rejected', 'why': 'métadonnées absentes'}
            state[c] = dict(r, qid=qid, t=now) if r['status'] == 'ok' else {'status': 'rejected', 'why': r['why'], 'file': f, 'qid': qid, 't': now}
        s = save()
        print(f"  {min(i + a.batch, len(codes))}/{len(codes)} · photos : {s['avec_photo']} · sans : {s['sans_photo_exploitable']} · restant : {s['restant_a_traiter']}")
    if a.thumbs:
        os.makedirs(a.thumbs, exist_ok=True)
        for c, s in state.items():
            if s.get('status') != 'ok': continue
            dest = os.path.join(a.thumbs, c + '.jpg')
            if os.path.exists(dest): continue
            req = urllib.request.Request(s['thumb'], headers={'User-Agent': UA})
            try:
                with urllib.request.urlopen(req, timeout=60) as r, open(dest, 'wb') as f: f.write(r.read())
            except Exception as e: print('  miniature', c, e)
            time.sleep(1)
    print(json.dumps(save(), ensure_ascii=False, indent=1))


if __name__ == '__main__':
    main()
