# FranceDex

Jeu de cartes à collectionner : toutes les communes françaises (COG 2026 de l'INSEE), soit 34 958 cartes.

## Jouer
- `dist/FranceDex.html` : fichier autonome, à ouvrir dans un navigateur (le catalogue est inclus).
- `docs/` : le site publié par GitHub Pages (`index.html` charge `data/` en différé). Ne pas modifier à la main : il est régénéré par `scripts/build.py`.

## Mettre à jour les données (Python 3.9+, aucune dépendance)
```
python3 scripts/import_cog.py --sources sources/cog2026 --out data   # ou --download (insee.fr / dépôt Etalab)
python3 scripts/import_geo.py                                         # centres, superficies, contours (geo.api.gouv.fr)
python3 scripts/fetch_photos.py                                       # photos Wikidata + Commons, reprise automatique
python3 scripts/fetch_photos.py --report                              # compteurs : avec photo / sans / restant
python3 scripts/build.py                                              # reconstruit docs/ et dist/
```

## Structure
- `src/core.js` : catalogue, sauvegarde (migration Phase 1 incluse), tirages, missions, albums, couche `Backend` (à remplacer par les appels Supabase).
- `src/ui.js` : interface, cartes, grilles virtualisées, ouverture des boosters, pages.
- `src/v1_*.js`, `src/style.css` : sons, particules, icônes, tracé de la France, style (repris de la Phase 1).
- `data/` : catalogue généré (`communes.tsv`, `communes_2026.csv` pour tableur, `zones.json`, `history.json`, `curated.json`, `meta.json`, `photos/`, `geo/`).
- `supabase/schema.sql` : tables, RLS, fonctions atomiques `open_pack`, `craft_card`, `recycle_duplicates`.
- `sim/sim.c` : simulation de progression (`gcc -O3 -o sim sim.c -lm && ./sim simdata.txt`).
- `tests/` : tests navigateur (Playwright), complétion totale, API simulées.
- `reports/RAPPORT.md` : rapport de livraison et des tests.

Données : INSEE (Licence Ouverte). Photos : Wikimedia Commons, auteur et licence conservés par image.
