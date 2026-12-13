# FranceDex — consignes pour reprendre le projet

Jeu web de cartes à collectionner : les 34 958 communes françaises (COG 2026 de l'INSEE) en cartes.
Propriétaire : Robin (non développeur). Répondre et écrire l'interface en français.

## Contraintes du cahier des charges (impératives)
- Budget 0 € : aucun service payant sans autorisation. Pas de paiement réel, pas de cashprize, pas de conversion des Francs en euros, pas de crypto ni NFT.
- Aucune commune fictive, aucune photo inventée ou d'une autre commune. Conserver auteur, licence et source de chaque photo ; licences NC/ND exclues.
- Code INSEE = identifiant unique. Arrondissements municipaux et communes déléguées/associées ne sont pas des communes.
- Toute commune doit rester obtenable gratuitement ; les finitions limitées ne bloquent jamais la collection standard.
- Ne jamais présenter une fonction simulée côté client comme du multijoueur sécurisé. Pas de bouton décoratif présenté comme fonctionnel.
- Respecter les limites des API (Wikidata, Commons, geo.api.gouv.fr) : User-Agent, une requête à la fois, pauses, reprise.

## Commandes
```
python3 scripts/import_cog.py --sources sources/cog2026 --out data   # catalogue (ou --download)
python3 scripts/import_geo.py                                         # centres, superficies, contours (geo.api.gouv.fr)
python3 scripts/fetch_photos.py                                       # photos Wikidata P374 -> P18 -> Commons, reprise auto
python3 scripts/fetch_photos.py --report                              # compteurs photos
python3 scripts/build.py                                              # génère docs/ (GitHub Pages) et dist/FranceDex.html
python3 tests/test_game.py && python3 tests/test_complete.py          # tests navigateur (Playwright)
python3 tests/test_photos_browser.py                                  # photos côté navigateur (API simulées)
```
Domaines réseau nécessaires : query.wikidata.org, commons.wikimedia.org, upload.wikimedia.org, geo.api.gouv.fr, www.insee.fr, static.data.gouv.fr.

## Architecture
- `src/core.js` : données, sauvegarde v2 (+ migration v1), tirages, missions, albums, objet `Backend` (point de bascule vers Supabase).
- `src/ui.js` : rendu, cartes, grilles virtualisées (`vgrid`, `vlist`), ouverture des boosters, pages, administration, simulation JS.
- `src/v1_*.js`, `src/style.css`, `src/template.html` : effets, sons, icônes, tracé de la France, styles. `build.py` concatène tout dans un bloc unique.
- `data/` : catalogue généré (`communes.tsv`, `zones.json`, `history.json`, `curated.json`, `meta.json`, `photos/<dep>.json`, `geo/<dep>.json`).
- `docs/` : sortie publiée, ne pas éditer à la main. `?test` dans l'URL expose `window.__fdx` pour les tests.
- `supabase/schema.sql` : tables + RLS + fonctions atomiques (testé sur PostgreSQL 16).
- `sim/sim.c` : simulation de progression (profils occasionnel / régulier / assidu).

## État (13 décembre 2026)
- Photos côté navigateur : service SPARQL de Wikidata, repli automatique sur l'API Wikidata (haswbstatement:P374) puis Commons ; nouvel essai automatique en cas d'échec (30 s → 4 min) ; test : `python3 tests/test_photos_fallback.py`. Vérifié en vrai le 13/12/2026 : les photos s'affichent sur github.io. Attention, Wikimedia renvoie désormais les miniatures sur thumb.wikimedia.org avec des paramètres utm_ (géré).
- Catalogue intégral importé et jouable. Photos : 0 dans le catalogue du site (réseau bloqué jusqu'ici) ; le jeu les récupère dans le navigateur (IndexedDB). Contours : 0.
- Prochaines étapes : lancer fetch_photos.py et import_geo.py, publier le catalogue photo dans data/photos ; boosters Littoral et Montagne (listes officielles à importer) ; base Mérimée pour le patrimoine ; Phase 3 Supabase (comptes, marché, échanges).
