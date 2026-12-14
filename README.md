# Bourgade

« Toutes les communes de France en cartes » (nom du projet avant le 14/12/2026 : FranceDex ; adresse et dépôt inchangés).

Jeu de cartes à collectionner : toutes les communes françaises (COG 2026 de l'INSEE), soit 34 958 cartes, avec de vraies photos.

## Jouer
- **En ligne** : https://vmlrobin-stack.github.io/francedex/ (installable sur téléphone : menu du navigateur › « Ajouter à l'écran d'accueil »).
- `dist/FranceDex.html` : fichier autonome, à ouvrir dans un navigateur (le catalogue est inclus, pas les photos).
- `docs/` : le site publié par GitHub Pages. Ne pas modifier à la main : il est régénéré par `scripts/build.py`.
  `docs/apercu/` est une copie de test du jeu (sauvegarde séparée) pour vérifier une version avant de la publier.

## Photos et contours des communes
Les serveurs de Wikimedia et de geo.api.gouv.fr acceptent les requêtes des navigateurs : la collecte se fait donc
dans un navigateur ouvert sur le site, avec `tools/harvest.js` (publié dans `docs/outils/`) :
1. Wikidata : image (P18), vue aérienne (P8592), vue panoramique (P4291), vue de nuit (P3451) de la commune ;
2. sinon l'image principale de l'article Wikipédia en français de la commune ;
3. sinon une photo rangée directement dans la catégorie Wikimedia Commons de la commune ;
4. centres, superficies et contours officiels : geo.api.gouv.fr (IGN ADMIN EXPRESS).

Chaque photo garde fichier, auteur, licence, lien de licence et source ; licences NC/ND exclues ; jamais la photo d'une autre commune.
Le fichier exporté (`francedex-harvest.json`) s'intègre avec :
```
python3 scripts/import_harvest.py francedex-harvest.json     # écrit data/photos/ et data/geo/ avec les compteurs exacts
python3 scripts/build.py
```
Une commune sans photo libre sur Wikimedia affiche la **vue aérienne réelle de l'IGN** (orthophotographie BD ORTHO,
Licence Ouverte 2.0) centrée sur la commune ; en Polynésie française, faute de couverture IGN, une illustration.

## Mettre à jour les données (Python 3.9+, aucune dépendance)
```
python3 scripts/import_cog.py --sources sources/cog2026 --out data   # ou --download (insee.fr / dépôt Etalab)
python3 scripts/import_geo.py                                         # alternative en ligne de commande pour les contours
python3 scripts/fetch_photos.py                                       # alternative en ligne de commande pour les photos (P18)
python3 scripts/fetch_photos.py --report                              # compteurs : avec photo / sans / restant
python3 scripts/build.py                                              # reconstruit docs/ et dist/
```

## Structure
- `src/core.js` : catalogue, sauvegarde (migrations incluses), tirages, garantie Légendaire, niveaux et XP, récompense quotidienne, succès, missions, albums, couche `Backend` (à remplacer par les appels Supabase).
- `src/ui.js` : interface, cartes, grilles virtualisées, ouverture des boosters, pages.
- `src/style.css` + `src/v3.css` : styles (v3 : cartes plein cadre, ouverture, accueil).
- `src/v1_*.js` : sons, particules, icônes, tracé de la France.
- `assets/` : icônes, manifeste et service worker (application installable, hors ligne).
- `tools/harvest.js` : collecte des photos et contours dans le navigateur.
- `data/` : catalogue généré (`communes.tsv`, `communes_2026.csv` pour tableur, `zones.json`, `history.json`, `curated.json`, `meta.json`, `photos/`, `geo/`).
- `src/online.js` : comptes joueurs et partie en ligne (Supabase), amis par code, échanges, classements.
- `supabase/schema.sql`, `supabase/online.sql`, `supabase/market.sql`, `supabase/seed.sql` : base de données, règles du jeu côté serveur (dont le marché) et catalogue.

## Comptes et serveur (Supabase, offre gratuite)

En ligne, chaque action (ouvrir un booster, récupérer une récompense, échanger) est une fonction SQL qui vérifie
l'identité du joueur et toutes les règles : aucun joueur ne peut modifier son inventaire ou son solde depuis son
navigateur. Installation ou mise à jour, dans l'éditeur SQL du projet Supabase (remplacer COMMIT par l'identifiant
du commit voulu) :

```sql
create extension if not exists http with schema extensions;
select extensions.http_set_curlopt('CURLOPT_TIMEOUT', '120');
do $$ declare f text; begin
  foreach f in array array['schema', 'online', 'market', 'v6', 'pom', 'seed', 'grants'] loop
    execute (select content from extensions.http_get('https://raw.githubusercontent.com/vmlrobin-stack/francedex/COMMIT/supabase/' || f || '.sql'));
  end loop; end $$;
```

Tests : `bash tests/test_online.sh` (78 vérifications sur PostgreSQL 16) et `python3 tests/test_online_ui.py`
(parcours complet dans Chromium : inscription, boosters, missions, ami, échange, classement, déconnexion, session
expirée, suppression de compte).
- `sim/sim.c` : simulation de progression (`gcc -O3 -o sim sim.c -lm && ./sim simdata.txt`).
- `tests/` : tests navigateur (Playwright) : jeu, progression, complétion totale, photos avec API simulées.
- `reports/RAPPORT.md` : rapport de livraison et des tests.

Données : INSEE (Licence Ouverte). Contours : IGN via geo.api.gouv.fr. Photos : Wikimedia Commons (auteur et licence par image) ;
vues aériennes : IGN BD ORTHO (Licence Ouverte 2.0).
