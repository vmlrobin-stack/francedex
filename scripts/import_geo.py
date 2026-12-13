#!/usr/bin/env python3
"""FranceDex - centres, superficies et contours des communes (geo.api.gouv.fr, données IGN ADMIN EXPRESS).

Pour chaque département (métropole et DROM), deux requêtes :
  /departements/<dep>/communes?fields=code,surface,centre            -> centre et superficie (ha)
  /departements/<dep>/communes?fields=code&format=geojson&geometry=contour -> contour
Les communes des collectivités d'outre-mer sont demandées une par une (/communes?code=...).
Les contours sont simplifiés (Douglas-Peucker) puis convertis en tracé SVG prêt à dessiner
dans une boîte 0..1000, ce qui évite tout calcul géographique dans le navigateur.

Sortie : data/geo/<dep>.json  {code: [lon, lat, surface_ha, "M..Z", largeur, hauteur]}
         data/geo/summary.json
Usage : python3 scripts/import_geo.py [--deps 17,29] [--sleep 0.3]
"""
import argparse, csv, json, math, os, time, urllib.request, urllib.error

API = os.environ.get('FDX_GEOAPI', 'https://geo.api.gouv.fr')
UA = 'FranceDex-import/2.0 (jeu non commercial)'


def get(path, tries=5):
    wait = 3
    for _ in range(tries):
        try:
            req = urllib.request.Request(API + path, headers={'User-Agent': UA, 'Accept': 'application/json'})
            with urllib.request.urlopen(req, timeout=120) as r:
                return json.loads(r.read().decode('utf-8'))
        except urllib.error.HTTPError as e:
            if e.code == 404: return None
            if e.code in (429, 500, 502, 503, 504): time.sleep(wait); wait *= 2; continue
            raise
        except urllib.error.URLError: time.sleep(wait); wait *= 2
    raise RuntimeError('échec ' + path)


def dp(pts, eps):
    """Douglas-Peucker itératif."""
    if len(pts) < 4: return pts
    keep = [False] * len(pts); keep[0] = keep[-1] = True; stack = [(0, len(pts) - 1)]
    while stack:
        i, j = stack.pop(); (x1, y1), (x2, y2) = pts[i], pts[j]; dx, dy = x2 - x1, y2 - y1; L = math.hypot(dx, dy) or 1e-12
        best, bi = -1, -1
        for k in range(i + 1, j):
            d = abs(dy * (pts[k][0] - x1) - dx * (pts[k][1] - y1)) / L
            if d > best: best, bi = d, k
        if best > eps: keep[bi] = True; stack += [(i, bi), (bi, j)]
    return [p for p, k in zip(pts, keep) if k]


def dp_ring(pts, eps):
    """Simplifie un anneau fermé : coupe au point le plus éloigné du premier puis simplifie chaque moitié."""
    if pts and pts[0] == pts[-1]: pts = pts[:-1]
    if len(pts) < 4: return pts + pts[:1]
    m = max(range(len(pts)), key=lambda k: (pts[k][0] - pts[0][0]) ** 2 + (pts[k][1] - pts[0][1]) ** 2)
    a = dp(pts[:m + 1], eps); b = dp(pts[m:] + [pts[0]], eps)
    return a[:-1] + b


def ring_area(r):
    return abs(sum(r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1] for i in range(len(r) - 1))) / 2


def to_path(geom):
    polys = geom['coordinates'] if geom['type'] == 'MultiPolygon' else [geom['coordinates']]
    rings = [p[0] for p in polys]  # anneaux extérieurs
    lat0 = sum(pt[1] for r in rings for pt in r) / sum(len(r) for r in rings)
    k = math.cos(math.radians(lat0))
    proj = [[(x * k, -y) for x, y in r] for r in rings]
    xs = [p[0] for r in proj for p in r]; ys = [p[1] for r in proj for p in r]
    x0, y0, w, h = min(xs), min(ys), max(xs) - min(xs), max(ys) - min(ys)
    s = 1000 / max(w, h, 1e-9)
    big = max(ring_area(r) for r in proj)
    out = []
    for r in sorted(proj, key=ring_area, reverse=True)[:12]:
        if ring_area(r) < big * 0.002: continue
        pts = [((x - x0) * s, (y - y0) * s) for x, y in r]
        pts = dp_ring(pts, 3.5)
        if len(pts) < 4: continue
        d = 'M' + ' '.join(f'{round(x)},{round(y)}' for x, y in pts[:-1]) + 'Z'
        out.append(d)
    return ''.join(out), round(w * s), round(h * s)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--data', default='data'); ap.add_argument('--deps', default=''); ap.add_argument('--sleep', type=float, default=0.3)
    a = ap.parse_args()
    gdir = os.path.join(a.data, 'geo'); os.makedirs(gdir, exist_ok=True)
    rows = list(csv.DictReader(open(os.path.join(a.data, 'communes.tsv'), encoding='utf-8'), delimiter='\t'))
    bydep = {}
    for r in rows: bydep.setdefault(r['dep'], []).append(r['code'])
    deps = a.deps.split(',') if a.deps else sorted(bydep)
    done = 0
    for dep in deps:
        out = {}
        if dep in ('975', '987', '988'):
            for c in bydep[dep]:
                j = get(f'/communes?code={c}&fields=code,surface,centre,contour')
                if j:
                    x = j[0]; ce = (x.get('centre') or {}).get('coordinates')
                    if ce: out[c] = [round(ce[0], 5), round(ce[1], 5), x.get('surface')]
                    if x.get('contour'): out.setdefault(c, [None, None, x.get('surface')]); out[c] += list(to_path(x['contour']))
                time.sleep(a.sleep)
        else:
            j = get(f'/departements/{dep}/communes?fields=code,surface,centre') or []; time.sleep(a.sleep)
            for x in j:
                ce = (x.get('centre') or {}).get('coordinates')
                if ce: out[x['code']] = [round(ce[0], 5), round(ce[1], 5), x.get('surface')]
            g = get(f'/departements/{dep}/communes?fields=code&format=geojson&geometry=contour') or {}; time.sleep(a.sleep)
            for f in g.get('features', []):
                c = f['properties'].get('code')
                if c in out and f.get('geometry'): out[c] += list(to_path(f['geometry']))
        json.dump(out, open(os.path.join(gdir, dep + '.json'), 'w', encoding='utf-8'), separators=(',', ':'))
        done += len(out); print(f'  {dep} : {len(out)}/{len(bydep.get(dep, []))} communes')
    files = [f for f in os.listdir(gdir) if f.endswith('.json') and f != 'summary.json']
    n = sum(len(json.load(open(os.path.join(gdir, f)))) for f in files)
    nc = sum(sum(1 for v in json.load(open(os.path.join(gdir, f))).values() if len(v) > 3) for f in files)
    json.dump({'total': len(rows), 'avec_centre': n, 'avec_contour': nc, 'maj': time.strftime('%Y-%m-%d %H:%M')}, open(os.path.join(gdir, 'summary.json'), 'w'), indent=1)
    print('centres :', n, '· contours :', nc, '/', len(rows))


if __name__ == '__main__':
    main()
