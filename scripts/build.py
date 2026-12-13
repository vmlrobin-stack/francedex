#!/usr/bin/env python3
"""Assemble le jeu : docs/ (site publié par GitHub Pages : index.html + data/) et dist/FranceDex.html (fichier autonome)."""
import json, os, shutil, pathlib
R = pathlib.Path(__file__).resolve().parent.parent
src, data = R / 'src', R / 'data'
t = (src / 'template.html').read_text(encoding='utf-8')
js = '\n'.join((src / f).read_text(encoding='utf-8') for f in ['core.js', 'v1_geo.js', 'v1_icons.js', 'v1_fx.js', 'ui.js'])
simref = (R / 'reports' / 'simulation_c.json').read_text(encoding='utf-8').strip() if (R / 'reports' / 'simulation_c.json').exists() else 'null'
page = t.replace('/*CSS*/', (src / 'style.css').read_text(encoding='utf-8') + '\n' + (src / 'v3.css').read_text(encoding='utf-8')).replace('/*SIMREF*/', simref).replace('/*APP*/', js)
site = R / 'docs'
if site.exists(): shutil.rmtree(site)
(site / 'data').mkdir(parents=True)
for f in ['communes.tsv', 'zones.json', 'history.json', 'curated.json', 'meta.json']: shutil.copy(data / f, site / 'data' / f)
for sub in ['photos', 'geo']:
    d = data / sub
    if d.exists() and (d / 'summary.json').exists():
        (site / 'data' / sub).mkdir()
        for f in d.glob('*.json'):
            if not f.name.startswith('_'): shutil.copy(f, site / 'data' / sub / f.name)
(site / 'index.html').write_text(page.replace('<!--EMBED-->', ''), encoding='utf-8')
(site / '.nojekyll').write_text('', encoding='utf-8')
(site / 'apercu').mkdir()
(site / 'apercu' / 'index.html').write_text(page.replace('<!--EMBED-->', '').replace("window.FDX_SIMREF=", "window.FDX_BASE='../';window.FDX_PREVIEW=1;window.FDX_SIMREF="), encoding='utf-8')
for f in (R / 'assets').glob('*'): shutil.copy(f, site / f.name)
(site / 'outils').mkdir()
for f in (R / 'tools').glob('*.js'): shutil.copy(f, site / 'outils' / f.name)
emb = []
for name in ['communes.tsv', 'zones.json', 'history.json', 'curated.json', 'meta.json', 'photos/summary.json', 'geo/summary.json']:
    p = data / name
    if p.exists():
        emb.append(f'<script type="text/plain" id="fd-{name.replace("/", "-").replace(".", "-")}">' + p.read_text(encoding='utf-8').replace('</', '<\\/') + '</script>')
(R / 'dist').mkdir(exist_ok=True)
(R / 'dist' / 'FranceDex.html').write_text(page.replace('<!--EMBED-->', '\n'.join(emb)), encoding='utf-8')
print('docs/index.html', (site / 'index.html').stat().st_size, '· dist/FranceDex.html', (R / 'dist' / 'FranceDex.html').stat().st_size)
