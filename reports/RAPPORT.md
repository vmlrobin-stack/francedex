# FranceDex · rapport de livraison · catalogue intégral

Date : 13 décembre 2026 · Version : v3 (catalogue intégral avec photos, refonte visuelle et progression, mode solo local, architecture multijoueur prête)

## 0. Version 3 (13 décembre 2026) : ce qui a changé

**Photos.** La collecte a été faite dans le navigateur intégré de l'ordinateur de Robin (le réseau de l'espace de travail bloque Wikimedia) avec `tools/harvest.js`, en série et avec en-tête d'identification : 175 requêtes Wikidata, environ 700 requêtes Commons, 23 requêtes Wikipédia, 1 069 requêtes de catégories, 285 requêtes geo.api.gouv.fr. Chaque photo est celle de la commune elle-même (code INSEE → élément Wikidata actif → image), avec fichier, auteur, licence, lien de licence et source. Refusées : licences NC/ND ou non libres, formats non photographiques, images de moins de 300 px, blasons, cartes, logos ; à l'import, 66 photos « anecdotiques » trouvées seulement dans une catégorie (boîtes à livres, panneaux…) ont été écartées au profit de la vue aérienne. Un contrôle sur 115 photos tirées au hasard dans 16 départements (dont l'outre-mer) : 115 s'affichent.
Les 755 communes sans photo libre affichent la **vue aérienne réelle de l'IGN** (orthophotographie BD ORTHO, Licence Ouverte 2.0) centrée sur la commune et cadrée selon sa superficie ; aucune n'est en Polynésie française (seul territoire sans couverture IGN). Contrôle : 21 vues sur 24 chargées en moins de 20 s, les 3 autres plus lentes (le jeu affiche l'illustration en attendant).

**Jeu.** Cartes plein cadre (grande photo, cadre métallisé par rareté, reflets Argent/Holo/Or/Diamant/Unique qui suivent le doigt) ; ouverture refaite (on glisse pour déchirer, les cartes sortent du booster, tension et vibration avant une Épique, Légendaire ou Mythique, retournement 3D, particules, récapitulatif avec XP) ; accueil centré sur le booster à ouvrir ; niveaux (XP par carte, double si nouvelle) avec récompenses ; récompense du jour en série de 7 jours ; 28 succès récompensés ; Légendaire ou Mythique garantie au plus tard tous les 30 boosters ; carte de France des 34 958 points (les communes possédées brillent) ; application installable sur téléphone, jouable hors ligne après une visite ; en-tête et filtres mobiles compacts.

**Tests v3** : `tests/test_game.py` 21/21, `tests/test_progression.py` 12/12 (XP, passage de niveau, récompense du jour et série cassée, garantie au seuil 25/25, écart maximal 29 sur 600 boosters, succès), `tests/test_complete.py` (34 958/34 958 en 17 040 boosters), `tests/test_photos_fallback.py` (mode catalogue : aucune requête Wikidata), `tests/test_supabase.sh` sur PostgreSQL 16 (garantie : écart maximal 29 sur 200 boosters, 20/20 au seuil dans un département, XP, récompense du jour, modification directe refusée). Vérification réelle sur le site en ligne dans le navigateur : photos et vues aériennes affichées, 0 requête Wikidata.

## 1. Chiffres exacts

| Élément | Nombre |
|---|---|
| **Communes intégrées et jouables** | **34 958** |
| dont communes du COG 2026 (métropole et DROM) | 34 875 |
| · métropole | 34 746 |
| · départements et régions d'outre-mer | 129 (Guadeloupe 32, Martinique 34, Guyane 22, La Réunion 24, Mayotte 17) |
| dont communes des collectivités d'outre-mer | 83 (Saint-Pierre-et-Miquelon 2, Polynésie française 48, Nouvelle-Calédonie 33) |
| Départements et collectivités jouables | 104 (101 départements + 975, 987, 988) |
| Communes avec population légale | 34 958 (aucune manquante) |
| **Communes avec une photographie Wikimedia vérifiée** | **33 746** (96,5 %) |
| · image Wikidata (P18) | 33 290 |
| · photo de la catégorie Commons de la commune | 309 |
| · image de l'article Wikipédia de la commune | 144 |
| · vue de nuit (2) ou aérienne (1) Wikidata | 3 |
| **Communes affichant la vue aérienne IGN** | **1 212** (689 sans photo libre, 523 écartées à l'audit : photo partagée ou nommant une autre commune, panneau d'entrée, sujet anecdotique) |
| Communes sans aucune photographie | 0 |
| Centres, superficies et contours officiels | 34 958 sur 34 958 |

Non comptés comme communes, conformément à la demande : 45 arrondissements municipaux, 2 105 communes déléguées, 471 communes associées. Sont aussi exclus Saint-Barthélemy et Saint-Martin (collectivités sans communes), Wallis-et-Futuna (3 circonscriptions), les TAAF (5 districts) et Clipperton. Le code INSEE est l'identifiant unique de chaque carte.

## 2. Sources

- INSEE, Code officiel géographique 2026 (https://www.insee.fr/fr/information/8740222) : `v_commune`, `v_departement`, `v_region`, `v_arrondissement`, `v_mvt_commune`.
- INSEE, populations légales en vigueur au 1er janvier 2026 (millésime 2023) ; Mayotte : recensement 2017 ; collectivités d'outre-mer : populations INSEE.
- Ces fichiers ont été lus dans le dépôt officiel Etalab/DINUM `datagouv/decoupage-administratif` (commit `07692a7`, version 6.1.0), qui publie les sources INSEE et alimente geo.api.gouv.fr. Copie dans `sources/cog2026/`. Licence Ouverte.
- Faits affichés sur les cartes : historique officiel du COG (fusions, communes nouvelles, changements de nom : 3 087 communes concernées), statuts (préfecture, sous-préfecture, chef-lieu), rang de population. Les 54 anecdotes de la Phase 1 sont conservées ; elles sont rédigées et restent à relire avant le lancement.

## 3. Photographies et contours : état réel

Fait le 13 décembre 2026 (voir section 0) : 34 203 photos Wikimedia vérifiées et 755 vues aériennes IGN, soit une vraie photographie pour chacune des 34 958 communes ; 34 958 centres et contours. Le catalogue est publié avec le site (`data/photos/<dep>.json`, `data/geo/<dep>.json`, compteurs dans `summary.json`, détail par commune dans `data/photos/_state.json`). Les joueurs ne sollicitent plus Wikidata : seules les miniatures sont chargées, carte par carte.
Pour actualiser : relancer `tools/harvest.js` dans un navigateur ouvert sur le site (reprise automatique), puis `python3 scripts/import_harvest.py francedex-harvest.json` et `python3 scripts/build.py`. Les scripts `fetch_photos.py` et `import_geo.py` restent utilisables depuis une machine qui a accès à ces serveurs.

## 4. Raretés

La rareté est fixée une fois pour toutes par commune, par un tirage pondéré reproductible (clé d'Efraimidis-Spirakis). Le poids de départ vaut 1. Il augmente avec le patrimoine (sélection éditoriale de 138 communes et les 6 villages détruits de Verdun), une population exceptionnelle (très grande ou minuscule), le statut (chef-lieu, préfecture, sous-préfecture) et l'insularité ou l'outre-mer. Le tirage de série, dérivé du code INSEE, garde à chaque commune une chance d'être très rare.

| Rareté | Communes | Chance par carte | Une commune précise (booster national) |
|---|---|---|---|
| Commune | 13 998 | 50 % | 1 sur 27 996 |
| Peu commune | 8 500 | 28 % | 1 sur 30 357 |
| Rare | 6 500 | 15 % | 1 sur 43 333 |
| Épique | 3 700 | 5 % | 1 sur 74 000 |
| Légendaire | 1 960 | 1,9 % | 1 sur 103 158 |
| Mythique | 300 | 0,1 % | 1 sur 300 000 |

Vérifications : parmi les 3 400 communes de moins de 100 habitants, 44 sont Mythiques et 222 Légendaires. Les 42 villes de plus de 100 000 habitants sont réparties sur 5 raretés : 9 seulement sont Mythiques. Paris, Le Mont-Saint-Michel et les 6 villages morts pour la France sont Mythiques par décision éditoriale.

Finitions : Standard 86 %, Argent 8 %, Holographique 4 %, Or 1,5 % (500 exemplaires numérotés par commune), Diamant 0,45 % (50), Édition unique 0,05 % (1). La version standard reste illimitée et fabricable : les finitions limitées n'empêchent jamais de compléter la collection.

## 5. Progression et simulation

Mécanismes : un booster gratuit par heure (stock de 48, soit deux jours sans rien perdre) ; 2 cartes sur 5 garanties nouvelles tant qu'il manque des communes dans la zone ; 3 missions quotidiennes cumulables ; une mission ciblée par jour (une commune choisie, obtenue après 2 à 10 boosters de son département ou de sa région) ; atelier de fabrication ; recyclage des doublons ; récompenses de département (3 boosters et 60 F), de région (25 boosters et 1 500 F) et de collection thématique (10 boosters et 500 F).

Simulation (`sim/sim.c`, 60 joueurs par profil, catalogue complet, aucun achat), en jours, valeurs médianes :

| Profil | 1er département | 1re région | 25 % | 50 % | 100 % |
|---|---|---|---|---|---|
| Occasionnel (1 visite tous les 3 jours, boosters nationaux) | 481 | 604 | 112 | 247 | 622 |
| Régulier (1 visite par jour, boosters de son département) | 4 | 50 | 90 | 178 | 342 |
| Assidu (3 visites par jour) | 3 | 67 | 90 | 179 | 342 |

Se connecter plusieurs fois par jour n'apporte rien de plus qu'une visite quotidienne : aucune mécanique punitive. L'occasionnel tarde à finir un premier département parce qu'il ouvre des boosters nationaux. Le jeu l'oriente vers les boosters départementaux et les missions. Avant ces réglages, la simulation donnait 805 jours (régulier) et 1 977 jours (occasionnel) pour tout compléter.

## 6. Tests

### Navigateur (Chromium, `tests/test_game.py`, `tests/test_complete.py`) : tous réussis
- Chargement du catalogue complet : 34 958 communes en 0,23 s (serveur local) ; fichier autonome de 2,3 Mo.
- Recherche : « rochelle » → 2 communes dont La Rochelle ; code 97411 → Saint-Denis (La Réunion) ; filtre « saint » → 4 440 résultats en 4 ms.
- Virtualisation : 30 cartes dans le DOM à l'affichage de l'album, 48 après un défilement profond.
- 40 boosters de Lozère : 200 cartes, toutes du département 48.
- Booster thématique outre-mer : uniquement des communes d'outre-mer.
- Territoire de Belfort (101 communes) complété en 34 boosters, récompense versée.
- **Complétion totale : en ouvrant les boosters de chaque département, les 104 départements et collectivités sont complétés, soit 34 958 communes sur 34 958 (17 040 boosters). Chaque commune est donc réellement obtenable.**
- Atelier (fabrication d'une Mythique), mission ciblée (Légendaire du Finistère obtenue), ouverture animée complète, ouverture ×10 (50 cartes).
- Migration : une sauvegarde de la Phase 1 est convertie sans perte (cartes, finitions, numéros, favoris, vitrine, Francs).
- Sauvegarde compacte : environ 28 ko après l'ouverture d'environ 570 cartes.
- Desktop 1366 px et mobile 390 px : aucune erreur JavaScript.

### Base de données (`supabase/schema.sql` sur PostgreSQL 16 local, `reports/test_supabase.txt`) : tous réussis
- 34 958 communes chargées ; 30 boosters `dep:48` : toutes les cartes du 48.
- Modifier son solde ou insérer une carte directement : refusé (permission denied).
- Achat et fabrication sans Francs refusés ; double fabrication refusée.
- Recyclage : 45 doublons recyclés, chaque commune garde au moins un exemplaire.
- RLS : un joueur ne voit pas la collection d'un autre (0 ligne).
- Numérotation mondiale atomique (Édition unique : un seul exemplaire par commune).
- Limite de cadence (boosters par minute), zone invalide refusée (tentative d'injection).
- Un booster national prend 0,37 s côté serveur (à optimiser avant le lancement).

### Scripts de données
- `import_cog.py` : exécuté sur les fichiers officiels, contrôle d'unicité des codes INSEE.
- `fetch_photos.py` et `import_geo.py` : testés contre un serveur imitant Wikidata, Commons et geo.api.gouv.fr (`tests/mock_apis.py`). Les tests couvrent les filtres de licence et de format, la reprise sans retraitement et la simplification des contours. Ils n'ont pas tourné sur les vrais services.

## 7. Limites et suites
1. Photos et contours : lancer les deux scripts. Il faut soit autoriser query.wikidata.org, commons.wikimedia.org, upload.wikimedia.org et geo.api.gouv.fr dans les réglages réseau de Claude, soit les exécuter sur un ordinateur (Python 3, aucune dépendance), puis lancer `python3 scripts/build.py`.
2. Dans l'aperçu claude.ai, les images externes sont bloquées : les photos ne s'afficheront que sur un hébergement classique (Cloudflare Pages, GitHub Pages) ou si les miniatures sont copiées avec le site (`fetch_photos.py --thumbs`).
3. Boosters « Littoral » et « Montagne » : visibles mais désactivés. Ils attendent la liste officielle des communes littorales et le classement des communes de montagne.
4. Le mode est encore solo et local : tirages dans le navigateur, sauvegarde sur l'appareil (et sur le compte Claude dans la version hébergée). Le schéma Supabase fourni reproduit les mêmes règles côté serveur pour le multijoueur.
5. Le patrimoine pèse sur une sélection éditoriale de 144 communes. Un import des Monuments historiques (base Mérimée) l'étendra à toutes les communes.

## v4 — Patelin en ligne (14 décembre 2026)

- **Comptes joueurs** (Supabase, offre gratuite) : inscription par pseudo, e-mail et mot de passe ; partie en ligne entièrement tenue par le serveur (24 fonctions SQL, RLS sur toutes les tables, aucune écriture directe possible, schéma interne `fdx` non exposé). La partie invitée reste sur l'appareil.
- **Amis** : code ami de 8 caractères et lien d'invitation `#ami=CODE`, album et vitrine de chaque ami, retrait d'un ami.
- **Échanges** : jusqu'à 5 cartes de chaque côté (Standard, Argent, Holo), acceptation par le destinataire, vérification au moment de l'acceptation (pas de double cession), annulation.
- **Classements** entre amis et sur toute la France (communes différentes, puis expérience).
- **Boosters et albums Littoral (1 174 communes) et Montagne (5 577)** d'après les listes officielles 2026 de l'Observatoire des territoires (loi Littoral, loi Montagne).
- **Tests** : `tests/test_online.sh` 84/84 (PostgreSQL 16, rôles Supabase reproduits) ; `tests/test_online_ui.py` 39/39 (Chromium, deux joueurs, faux Supabase branché sur la vraie base) ; tests v3 inchangés (21/21 jeu, 12/12 progression).
- **Serveur en production vérifié** : 34 958 communes, 1 174 littorales, 5 577 de montagne, seule `pseudo_available` accessible sans compte ; appels anonymes au jeu refusés (401).
