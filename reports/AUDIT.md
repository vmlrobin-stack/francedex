# FranceDex · audit du 13 décembre 2026

Version auditée : v3 en ligne (https://vmlrobin-stack.github.io/francedex/). Les corrections faites pendant l'audit sont publiées.

## Méthode
- Données : contrôle des 34 958 communes, des 34 203 photos collectées (fichiers partagés, noms de fichiers, licences, auteurs, liens) et des 34 958 centres et contours.
- Fonctionnel : un robot a ouvert les 15 pages sur ordinateur (1366 × 860) et sur mobile (390 × 844), cliqué chaque bouton et vérifié les erreurs JavaScript, les débordements d'écran et les boutons sans effet ; ouverture complète d'un booster aux gestes (glisser pour déchirer, glisser pour passer).
- Progression : simulation de joueurs (occasionnel, régulier, assidu, régulier qui vise ses départements) jusqu'à la collection complète, avec niveaux, récompense du jour, missions, succès, albums et recyclage.
- Technique : poids et temps de chargement mesurés sur le site en ligne, 115 photos réelles tirées au hasard dans 16 départements, 24 vues aériennes, mode hors ligne, échappement des textes venant de Wikimedia, contraste des textes.
- Tests : `tests/test_game.py` 21/21, `tests/test_progression.py` 12/12, `tests/test_complete.py` (34 958/34 958), `tests/test_supabase.sh` (PostgreSQL 16).

## Résultats
| Domaine | Constat |
|---|---|
| Erreurs JavaScript | 0 sur les 15 pages, ordinateur et mobile |
| Débordement horizontal | 0 page |
| Ouverture aux gestes | OK ordinateur et mobile |
| Chargement (site en ligne) | page prête en 0,35 s, catalogue 639 Ko compressé en 0,32 s ; 0 requête vers Wikidata |
| Photos réelles | 115/115 affichées ; vues aériennes 21/24 en moins de 20 s (les autres plus lentes) |
| Hors ligne | fonctionne dans Chrome ; le navigateur intégré de l'app Claude n'accepte pas ce mode (sans effet pour les joueurs) |
| Sécurité des textes | auteurs, licences et noms de fichiers toujours échappés |
| Progression (jours pour 10 % / 25 % / 50 % / 100 %) | occasionnel 12 / 60 / 168 / 471 ; régulier 7 / 34 / 99 / 283 ; assidu 6 / 34 / 98 / 279 ; régulier qui vise ses départements 1 / 35 / 105 / 249 |

## Problèmes trouvés et corrigés
1. **Photos d'une autre commune** : 30 fichiers étaient utilisés par 2 communes ; 115 autres photos portaient le nom d'une autre commune du département (erreurs de Wikidata, ex. Montvert dans le Cantal illustré par Le Pont-de-Montvert en Lozère). Règle appliquée à l'import : une photo partagée n'est gardée que pour la commune que son nom désigne ; une photo nommant une autre commune est écartée (sauf dédicaces d'églises « Saint-… »). Papeete : la photo Wikidata montrait la marina Taina, à Punaauia ; remplacée par une photo du port de Papeete.
2. **302 photos de panneaux d'entrée de ville** et 66 sujets anecdotiques (boîtes à livres…) : remplacés par la vue aérienne IGN de la commune (sauf panneaux des villages détruits de Verdun, gardés).
3. **Liens de licence manquants** : ajoutés pour les licences Creative Commons, CC0, Art Libre et GFDL (reste : domaine public, sans lien nécessaire).
4. **Bouton de niveau de l'en-tête sans effet** sur l'accueil : il ouvre maintenant le détail du niveau, des prochaines récompenses et des règles d'XP.
5. **Page Administration accessible à tous** avec des boutons de triche (+50 boosters, +5 000 F) et le réglage des probabilités : masquée, accessible seulement avec `?admin` dans l'adresse.
6. **Texte secondaire peu lisible** (contraste 3,4 : 1) : porté à 5,9 : 1.
7. **Cadre des cartes dépendant d'une technique CSS récente** (masques) : refait sans masque, pour les anciens iPhone.
8. **Collection** : un joueur qui a des cartes voit d'abord les siennes, plus 34 000 cases vides.
9. **Panneau photo de l'administration** obsolète : affiche maintenant le catalogue publié.

Résultat : 33 746 communes avec une photo Wikimedia vérifiée, 1 212 avec la vue aérienne IGN, 0 sans photographie réelle.

## À décider ou à faire
- **Sauvegarde locale uniquement** sur le site : changer de téléphone ou vider le navigateur efface la progression (l'export/import dans Paramètres existe). Les comptes (Phase 3, Supabase) règlent ce point ; c'est le principal risque pour un jeu « addictif ».
- **Joueurs assidus** : venir 3 fois par jour n'accélère pas la progression (le stock de boosters gratuits limite) ; idées : petits défis horaires, booster bonus à la 3e visite.
- **Contrôle visuel** des 309 photos venant des catégories Commons et des 144 venant de Wikipédia (fiables mais choisies automatiquement).
- **Succès côté serveur** et marché/échanges : Phase 3.
- **Anecdotes de la Phase 1** (54) : à relire avant le lancement public.
