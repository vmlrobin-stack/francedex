# Bourgade (ex-Patelin, ex-FranceDex) — consignes pour reprendre le projet

Nom : « Bourgade · toutes les communes de France en cartes » (14/12/2026). Patelin a été abandonné car patelin.io est un jeu de collection des communes déjà existant. Les clés de stockage locales gardent le préfixe `patelin.` (session, cosmétiques) pour ne déconnecter personne, et le projet Supabase garde son nom interne « patelin » : ne pas les renommer.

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
bash tests/test_online.sh                                             # serveur en ligne : 151 vérifications SQL (PostgreSQL 16 local)
python3 tests/test_online_ui.py                                       # comptes, amis, échanges, marché, commune, stats, plus ou moins de bout en bout (55 vérifications)
python3 tests/test_v6.py                                              # partie invitée : ta commune, événement, image de partage, prestige (21 vérifications)
python3 tests/test_pom.py                                             # plus ou moins : suite identique navigateur/serveur, partie invitée, entraînement (32)
python3 scripts/import_zonages.py                                     # drapeaux Littoral (4096) et Montagne (8192) depuis data/zonages.json, après import_cog
python3 scripts/make_seed.py <commit>                                 # régénère supabase/seed.sql (catalogue lu sur GitHub à ce commit)
```
Domaines réseau nécessaires : query.wikidata.org, commons.wikimedia.org, upload.wikimedia.org, geo.api.gouv.fr, www.insee.fr, static.data.gouv.fr.

## Architecture
- `src/core.js` : données, sauvegarde v2 (+ migration v1), tirages, missions, albums, objet `Backend` (partie invitée locale).
- `src/online.js` : mode en ligne (v4). Authentification GoTrue et appels RPC PostgREST en `fetch` simple, `Backend` asynchrone qui bascule vers le serveur quand un compte est connecté (S devient un miroir de l'état serveur ; `save()` n'écrit plus que favoris/vitrine sous `patelin.cos.<id>`). Pages Compte (#compte), Amis (#amis, #echanges, #classements), album d'un ami (#album-ami), échange (#echange). Lien d'invitation `#ami=CODE`.
- `src/v6.js` : ta commune (sélecteur, tuile d'accueil), événement de la semaine (tuile, défis), image de partage (canvas 1080×1350 avec crédit photo), statistiques anonymes (`track`, page #stats réservée au rôle admin).
- `src/pom.js` : « Plus ou moins » du jour (v7), page #pom, tuile d'accueil, entraînement local sans gain.
- `src/ui.js` : rendu, cartes, grilles virtualisées (`vgrid`, `vlist`), ouverture des boosters, pages, administration, simulation JS.
- `src/v8.css` (v8, 14/12 soir) : style « jeu mobile » choisi par Robin, inspiré des panneaux routiers (bleu autoroute, vert nationale, panneau d'entrée de ville blanc/rouge pour le logo, jaune borne pour les boutons), police Lilita One pour titres et boutons, boutons épais qui s'enfoncent. Chargé en dernier par build.py.
- `src/v1_*.js`, `src/style.css`, `src/template.html` : effets, sons, icônes, tracé de la France, styles. `build.py` concatène tout dans un bloc unique.
- `data/` : catalogue généré (`communes.tsv`, `zones.json`, `history.json`, `curated.json`, `meta.json`, `photos/<dep>.json`, `geo/<dep>.json`).
- `docs/` : sortie publiée, ne pas éditer à la main. `?test` dans l'URL expose `window.__fdx` pour les tests.
- `supabase/schema.sql` (base) + `supabase/online.sql` (v4 : get_state, open_packs, missions, albums, succès, mission ciblée, amis, échanges, classements, suppression de compte) + `supabase/market.sql` (v5 : marché) + `supabase/v6.sql` (ta commune, événement, statistiques) + `supabase/pom.sql` (v7 : plus ou moins) + `supabase/seed.sql` (catalogue via l'extension http) + `supabase/grants.sql` (tous les droits, en dernier). Ordre d'installation : schema, online, market, v6, pom, seed, grants. Fonctions internes dans le schéma `fdx`, non exposé. Seule `pseudo_available` est appelable sans compte.
- `sim/sim.c` : simulation de progression (profils occasionnel / régulier / assidu).

## Serveur en ligne (14 décembre 2026, v4)
- Projet Supabase gratuit « patelin » (organisation « Patelin » du compte GitHub de Robin), ref `jzksymrhldlrjbyplyli`, URL https://jzksymrhldlrjbyplyli.supabase.co, clé publique dans `src/online.js` (publishable, faite pour le navigateur). Inscription e-mail + mot de passe, confirmation par e-mail désactivée (l'envoi d'e-mails gratuit de Supabase est réservé à l'équipe), URL du site réglée sur GitHub Pages.
- Installation / mise à jour : dans l'éditeur SQL de Supabase, exécuter le petit script qui lit `schema.sql`, `online.sql` et `seed.sql` dans le dépôt à un commit figé (voir README, section Supabase). Les scripts sont idempotents. Vérifié le 14/12 : 34 958 communes, seule `pseudo_available` ouverte aux anonymes, aucune table modifiable par le client, RLS partout, schéma `fdx` inaccessible.
- Boosters et albums Littoral (1 174 communes, loi Littoral) et Montagne (5 577, loi Montagne) : listes officielles 2026 de l'Observatoire des territoires (ANCT, DGALN-SIDAUH) dans `data/zonages.json`, récupérées par le navigateur intégré (fichiers xlsx décompressés dans la page). Vitrine (5 cartes) enregistrée sur le serveur et visible dans l'album des amis.
- Marché (v5, 14/12) : vente et achat en Francs uniquement ; la carte mise en vente part en dépôt (retirée de l'album, numéro compris) ; prix minimum = valeur de recyclage, maximum 1 000 000 F ; taxe 5 % détruite ; 30 annonces au plus ; 7 jours puis retour automatique ; le vendeur est prévenu à sa connexion (`market_news` dans get_state). Pages : #marche (Acheter / Mes ventes), bouton « Vendre » dans la fiche d'une carte.
- v6 (14/12) : « Ta commune » (carte offerte une fois, changement tous les 30 jours, classement 'dep' sur la commune déclarée) ; événement de la semaine = une région de métropole par semaine, rotation fixe EVREGS identique client/serveur (cette semaine du 14/12 : Nouvelle-Aquitaine), XP ×2 sur ses communes, 3 défis (e1 10 boosters de la région, e2 20 nouvelles communes, e3 une Épique ou mieux), trophée si les 3 ; partage d'une carte en image (bouton dans la fiche et à la fin d'une ouverture) ; statistiques anonymes `track()` (visite une fois par jour et par appareil, nouveau, retour J+1/J+7, boosters, inscription, partage, commune), coupées en mode ?test, aperçu et localhost. Pour voir la page Statistiques : `update players set role = 'admin' where pseudo = '…'` dans l'éditeur SQL.
- Boosters de prestige (14/12 soir) : une zone dont la carte moyenne vaut plus de 1,5 fois celle d'un booster normal (cote `value` 10/20/50/150/500/2500 F, cotes `rarity` renormalisées sur les raretés présentes) ne s'ouvre pas avec les boosters gratuits et s'achète `ceil(5 × cote moyenne / 100) × 100` F. Concerne Patrimoine (1 400 F, que des Épiques ou mieux) et Paris (12 500 F, une seule commune Mythique). Même calcul dans `zoneOf` (core.js) et `fdx.open_one` (online.sql). Paris reste obtenable gratuitement par les boosters national et Île-de-France.
- v7 « Plus ou moins » du jour (14/12 soir, en réponse à « le jeu est fade ») : deux communes, la seconde a-t-elle plus ou moins d'habitants ? 30 duels de plus en plus serrés (écart minimal 400 %, 250 %, 160 %, 125 %), 10 s par réponse (13 s tolérées par le serveur ; le chrono continue si on quitte la page), une partie par jour, la même pour tous (n° 1 = 14/12/2026). Suite de 31 communes : LCG mod 2^31 semé par la date de Paris, pools population ≥ 100 et ≥ 5000 triés par code INSEE en ordre "C" ; identique dans `fdx.pom_chain` et `pomChain` (src/pom.js), vérifié par tests/test_pom.py. Gains : 10 F par bonne réponse, 1 booster bonus toutes les 4 (5 au plus). Partage texte façon Wordle (carrés verts/rouges), classement du jour entre amis et France (`pom_board`), résumé `pom` dans get_state. Entraînement : partie locale au hasard, sans gain ni classement. Les populations étant publiques, un joueur peut les chercher : le chrono de 10 s limite cet avantage.
- v8 accueil épuré (14/12 soir, Robin : « pas sexy, pas instinctif ») : un gros booster avec rayons tournants, un bouton « Ouvrir », puis 2 panneaux seulement : Plus ou moins (vert) et un panneau contextuel (cadeau du jour s'il est à prendre, sinon choix de ta commune, sinon défis de la semaine). Cadeau du jour et carte de ta commune aussi sur la page Missions ; succès réduits aux 4 plus proches (bouton « Voir les 28 succès »). Robin n'a pas retenu : premiers pas guidés, boosters plus rares, petites collections.
- Piège PostgreSQL corrigé : une fonction `stable` (fdx.player_json) appelée dans la même instruction qu'une mise à jour ne voit pas cette mise à jour. Toujours mettre à jour dans une instruction précédente (cf. open_packs et les récompenses de niveau).
- Limites connues : pas de réinitialisation du mot de passe par e-mail (il faudrait un SMTP), pas de modération des pseudos hormis le format, propositions d'échange sans expiration automatique.

## État (13 décembre 2026, v3, toujours valable)
- Catalogue intégral : 34 958 communes. Photos publiées avec le site : 33 746 photos Wikimedia (33 290 image Wikidata, 309 catégorie Commons, 144 article Wikipédia, 3 vues Wikidata) ; les 1 212 autres affichent la vue aérienne IGN (photos partagées entre communes, nommant une autre commune ou montrant un panneau d'entrée écartées à l'audit du 13/12) (BD ORTHO, Licence Ouverte) calculée depuis le centre et la superficie. Contours et centres : 34 958/34 958.
- Collecte : `tools/harvest.js` dans le navigateur (le réseau de l'espace de travail bloque Wikimedia et geo.api.gouv.fr), export `francedex-harvest.json` puis `python3 scripts/import_harvest.py fichier.json`. Avec le catalogue publié, le jeu ne joint plus Wikidata (mode « catalogue »).
- Attention : Wikimedia renvoie les miniatures sur thumb.wikimedia.org avec des paramètres utm_ (géré partout).
- v3 : cartes plein cadre (src/v3.css), ouverture animée (déchirer, révéler, récapitulatif), accueil, niveaux et XP, récompense du jour (série de 7 jours), 28 succès, Légendaire garantie tous les 30 boosters (aussi dans supabase/schema.sql, testé : `bash tests/test_supabase.sh`), carte des 35 000 points, application installable (assets/).
- v3.1 (13/12 soir) : fluidité (pas de filtre ni de flou animés, fond étoilé fixe sur téléphone, grille qui garde ses cartes au défilement, pas d'effets permanents sur les vignettes) et typographie des cartes par requêtes de conteneur (Outfit partout, Cinzel seulement pour le logo). Mesure : `python3 tests/perf_mobile.py apres` (téléphone lent simulé) ; résultats dans reports/fluidite_*.json.
- iPhone (WebKit) ignore parfois backface-visibility : les faces se masquent par `visibility` au passage par la tranche (v3.css, fin). Ne pas retirer. Dans l'app Claude, un écran de lancement renvoie vers le site (photos bloquées dans l'app).
- Aperçu : `docs/apercu/` (même jeu, sauvegarde séparée) pour tester avant publication.
- Prochaines étapes : duels de cartes (Robin trouve l'idée bonne mais à repenser), meilleures photos (Robin les trouve « pas bonnes » : défi du jour écarté pour cette raison), base Mérimée, réinitialisation du mot de passe (SMTP gratuit à brancher).
