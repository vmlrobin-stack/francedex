"""Serveur local imitant les réponses de Wikidata, Commons et geo.api.gouv.fr (tests hors ligne uniquement)."""
import json, re, sys, urllib.parse, csv, math
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
rows = {r['code']: r for r in csv.DictReader(open(sys.argv[2], encoding='utf-8'), delimiter='\t')}
class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def send(self, obj, code=200):
        b = json.dumps(obj).encode(); self.send_response(code); self.send_header('Content-Type', 'application/json'); self.send_header('Content-Length', str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_POST(self):
        body = urllib.parse.parse_qs(self.rfile.read(int(self.headers['Content-Length'])).decode())
        if self.path.startswith('/sparql'):
            assert 'FranceDex' in self.headers['User-Agent']
            codes = re.findall(r'"(\w+)"', body['query'][0].split('VALUES')[1].split('}')[0])
            b = []
            for i, c in enumerate(codes):
                n = rows[c]['nom']
                if i % 7 == 0: continue                      # pas d'élément Wikidata
                if i % 11 == 0: b.append({'insee': {'value': c}, 'item': {'value': 'http://www.wikidata.org/entity/Q9' + c}, 'itemLabel': {'value': n + ' (ancienne)'}, 'image': {'value': 'http://commons.wikimedia.org/wiki/Special:FilePath/Ancienne%20' + c + '.jpg'}, 'end': {'value': '2016'}})
                it = {'insee': {'value': c}, 'item': {'value': 'http://www.wikidata.org/entity/Q1' + c}, 'itemLabel': {'value': n}}
                if i % 5 == 0: it['image'] = {'value': 'http://commons.wikimedia.org/wiki/Special:FilePath/Blason%20' + c + '.svg'}
                elif i % 3 != 0: it['image'] = {'value': 'http://commons.wikimedia.org/wiki/Special:FilePath/Vue%20de%20' + urllib.parse.quote(n.replace(' ', '_')) + '.jpg'}
                b.append(it)
            return self.send({'results': {'bindings': b}})
        if self.path.startswith('/w/api.php'):
            titles = body['titles'][0].split('|'); pages = []
            for k, t in enumerate(titles):
                name = t[5:]
                if name.endswith('.svg'): pages.append({'title': t, 'imageinfo': [{'mime': 'image/svg+xml', 'width': 600, 'height': 700, 'url': 'x', 'thumburl': 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/x/500px-x.png', 'extmetadata': {'LicenseShortName': {'value': 'CC BY-SA 3.0'}}}]}); continue
                lic = 'CC BY-NC 2.0' if k % 9 == 4 else ('CC0' if k % 2 else 'CC BY-SA 4.0')
                fn = name.replace(' ', '_')
                pages.append({'title': t, 'imageinfo': [{'mime': 'image/jpeg', 'width': 4000, 'height': 3000, 'url': 'https://upload.wikimedia.org/wikipedia/commons/a/ab/' + fn,
                    'thumburl': 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/' + fn + '/500px-' + fn, 'descriptionurl': 'https://commons.wikimedia.org/wiki/File:' + fn,
                    'extmetadata': {'Artist': {'value': '<a href="//commons.wikimedia.org/wiki/User:Test">Jeanne Test</a>'}, 'LicenseShortName': {'value': lic}, 'LicenseUrl': {'value': 'https://creativecommons.org/licenses/by-sa/4.0'}, 'Categories': {'value': 'Villages in France'}}}]})
            return self.send({'query': {'pages': pages}})
        self.send({'error': 'unknown'}, 404)
    def do_GET(self):
        u = urllib.parse.urlparse(self.path); q = urllib.parse.parse_qs(u.query)
        m = re.match(r'/departements/(\w+)/communes', u.path)
        if m:
            codes = [c for c, r in rows.items() if r['dep'] == m.group(1)]
            pt = lambda c: (2 + (int(c[-3:]) % 50) / 25, 46 + (int(c[-3:]) % 40) / 20)
            if q.get('format') == ['geojson']:
                feats = []
                for c in codes:
                    x, y = pt(c); ring = [[x + .05 * math.cos(t / 10 * 6.283) * (1 + .3 * math.sin(t)), y + .04 * math.sin(t / 10 * 6.283)] for t in range(10)]; ring.append(ring[0])
                    feats.append({'type': 'Feature', 'properties': {'code': c}, 'geometry': {'type': 'Polygon', 'coordinates': [ring]}})
                return self.send({'type': 'FeatureCollection', 'features': feats})
            return self.send([{'code': c, 'surface': 1234.5, 'centre': {'type': 'Point', 'coordinates': list(pt(c))}} for c in codes])
        self.send([], 200)
ThreadingHTTPServer(('127.0.0.1', int(sys.argv[1])), H).serve_forever()
