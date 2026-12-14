# Patelin (ex-FranceDex) — consignes pour reprendre le projet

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

## État (13 décembre 2026, v3)
- Catalogue intégral : 34 958 communes. Photos publiées avec le site : 33 746 photos Wikimedia (33 290 image Wikidata, 309 catégorie Commons, 144 article Wikipédia, 3 vues Wikidata) ; les 1 212 autres affichent la vue aérienne IGN (photos partagées entre communes, nommant une autre commune ou montrant un panneau d'entrée écartées à l'audit du 13/12) (BD ORTHO, Licence Ouverte) calculée depuis le centre et la superficie. Contours et centres : 34 958/34 958.
- Collecte : `tools/harvest.js` dans le navigateur (le réseau de l'espace de travail bloque Wikimedia et geo.api.gouv.fr), export `francedex-harvest.json` puis `python3 scripts/import_harvest.py fichier.json`. Avec le catalogue publié, le jeu ne joint plus Wikidata (mode « catalogue »).
- Attention : Wikimedia renvoie les miniatures sur thumb.wikimedia.org avec des paramètres utm_ (géré partout).
- v3 : cartes plein cadre (src/v3.css), ouverture animée (déchirer, révéler, récapitulatif), accueil, niveaux et XP, récompense du jour (série de 7 jours), 28 succès, Légendaire garantie tous les 30 boosters (aussi dans supabase/schema.sql, testé : `bash tests/test_supabase.sh`), carte des 35 000 points, application installable (assets/).
- v3.1 (13/12 soir) : fluidité (pas de filtre ni de flou animés, fond étoilé fixe sur téléphone, grille qui garde ses cartes au défilement, pas d'effets permanents sur les vignettes) et typographie des cartes par requêtes de conteneur (Outfit partout, Cinzel seulement pour le logo). Mesure : `python3 tests/perf_mobile.py apres` (téléphone lent simulé) ; résultats dans reports/fluidite_*.json.
- iPhone (WebKit) ignore parfois backface-visibility : les faces se masquent par `visibility` au passage par la tranche (v3.css, fin). Ne pas retirer. Dans l'app Claude, un écran de lancement renvoie vers le site (photos bloquées dans l'app).
- Aperçu : `docs/apercu/` (même jeu, sauvegarde séparée) pour tester avant publication.
- Prochaines étapes : boosters Littoral et Montagne (listes officielles), base Mérimée, Phase 3 Supabase (comptes, marché, échanges), succès côté serveur.
