#!/bin/bash
# Teste le mode en ligne (supabase/schema.sql + online.sql + seed.sql) sur un PostgreSQL 16 local jetable,
# en reproduisant Supabase : rôles anon/authenticated, auth.uid(), extensions dans le schéma « extensions ».
set -e; set -o pipefail
source "$(dirname "$0")/pg_online_setup.sh"
BIN=/usr/lib/postgresql/16/bin; D=/tmp/pgo/db; R=$(cd "$(dirname "$0")/.." && pwd); P="psql -h /tmp/pgo -p 5498 -U postgres -q -v ON_ERROR_STOP=1"
A=aaaaaaaa-0000-0000-0000-000000000001; B=bbbbbbbb-0000-0000-0000-000000000002; C=cccccccc-0000-0000-0000-000000000003
$P -c "insert into auth.users values ('$A'), ('$B'), ('$C'); update game_config set max_packs_per_minute = 100000;"
OK=0; KO=0
as() { $P -t -A -c "set role authenticated; set request.uid = '$1'; $2" 2>&1; }
check() { if echo "$2" | grep -q -- "$3"; then OK=$((OK+1)); echo "ok   $1"; else KO=$((KO+1)); echo "ÉCHEC $1 → $(echo "$2" | head -c 400)"; fi; }
nocheck() { if echo "$2" | grep -q -- "$3"; then KO=$((KO+1)); echo "ÉCHEC $1 → $(echo "$2" | head -c 400)"; else OK=$((OK+1)); echo "ok   $1"; fi; }

check "catalogue chargé depuis seed.sql (34 958)" "$($P -t -A -c 'select count(*) from communes')" "^34958$"
check "régions renseignées" "$($P -t -A -c "select count(distinct reg) from communes")" "^19$"
check "anonyme : pseudo libre" "$($P -t -A -c "set role anon; select pseudo_available('Robin')")" "^t$"
check "anonyme : pas d'accès au jeu" "$($P -t -A -c "set role anon; select get_state()" 2>&1)" "permission denied"
check "sans pseudo : état vide" "$(as $A "select get_state()")" '"player": null'
check "création du joueur A" "$(as $A "select create_player('Robin')->'player'->>'pseudo'")" "^Robin$"
check "pseudo déjà pris (casse ignorée)" "$(as $B "select create_player('robin')")" "déjà pris"
check "pseudo invalide refusé" "$(as $B "select create_player('a b')")" "3 à 20"
check "création du joueur B" "$(as $B "select create_player('Camille')->'player'->>'pseudo'")" "^Camille$"
as $C "select create_player('Zoé')" >/dev/null
ST=$(as $A "select get_state()")
check "départ : 48 gratuits + 10 bonus" "$ST" '"free_packs": 48.*"bonus_packs": 10'
check "code ami de 8 caractères" "$(as $A "select get_state()->'player'->>'friend_code'")" "^[A-Z2-9]\{8\}$"
check "deux missions ciblées le premier jour" "$ST" '"tokens": 2'

T0=$(date +%s%N); R10=$(as $A "select jsonb_array_length(open_packs('nat', 'free', 10)->'packs')"); T1=$(date +%s%N)
check "10 boosters nationaux d'un coup" "$R10" "^10$"; echo "     (durée : $(( (T1 - T0) / 1000000 )) ms)"
T0=$(date +%s%N); RD=$(as $A "select jsonb_array_length(open_packs('dep:17', 'free', 5)->'packs')"); T1=$(date +%s%N)
check "5 boosters départementaux" "$RD" "^5$"; echo "     (durée : $(( (T1 - T0) / 1000000 )) ms)"
G=$($P -t -A -c "do \$\$ declare k int; c jsonb; n int := 0; begin for k in 1..20 loop update players set pity = 29 where id = '$A'; perform set_config('request.uid', '$A', true); c := fdx.open_one('$A', 'dep:48', 'free'); if exists (select 1 from jsonb_array_elements(c->'cards') e where (e->>'tier')::int >= 4) then n := n + 1; end if; end loop; raise notice 'garantie=%', n; end \$\$" 2>&1)
check "garantie Légendaire : 20 boosters sur 20 au seuil" "$G" "garantie=20"
$P -c "update players set bonus_packs = bonus_packs + 20 where id = '$A'"
check "11 boosters refusés" "$(as $A "select open_packs('nat', 'free', 11)")" "De 1 à 10"
check "booster inconnu refusé" "$(as $A "select open_packs('nat; drop table players', 'free', 1)")" "Booster inconnu"
check "compteurs : 35 boosters ouverts" "$(as $A "select get_state()->'player'")" '"packs_opened": 35'
check "XP et niveau calculés" "$(as $A "select (p->>'xp')::int > 0 and (p->>'level')::int >= 1 from (select get_state()->'player' p) x")" "^t$"
check "propriété comptée (owned)" "$(as $A "select (get_state()->'player'->>'owned')::int = (select count(distinct code) from collection where player = '$A' and qty > 0)")" "^t$"
check "niveaux récompensés une fois" "$($P -t -A -c "select lv_rewarded = fdx.level(xp) from players where id = '$A'")" "^t$"

LV=$($P -t -A -c "update players set xp = xp + 5000 where id = '$A' returning fdx.level(xp) - lv_rewarded")
RLV=$(as $A "create temp table rr as select open_packs('nat', 'free', 1) r; select (r->'player'->>'francs')::bigint = (select francs from players where id = '$A') and (r->'player'->>'bonus_packs')::int = (select bonus_packs from players where id = '$A') and jsonb_array_length(r->'ups') > 0 from rr")
check "montée de niveau : récompense incluse dans la réponse ($LV niveaux)" "$RLV" "^t$"
check "mission « 3 boosters » récupérée" "$(as $A "select claim_mission('open')")" '"b": 1'
check "mission déjà récupérée" "$(as $A "select claim_mission('open')")" "déjà récupérée"
check "mission « booster ciblé » récupérée" "$(as $A "select claim_mission('zone')")" '"b": 1'
check "mission inconnue refusée" "$(as $A "select claim_mission('xyz')")" "non terminée"
check "récompense du jour" "$(as $A "select claim_daily()")" '"streak": 1'
check "récompense du jour : une seule fois" "$(as $A "select claim_daily()")" "Déjà récupérée"
check "succès 10 boosters" "$(as $A "select claim_achievement('o10')")" '"b": 1'
check "succès non débloqué refusé" "$(as $A "select claim_achievement('o1000')")" "non débloqué"
check "succès déjà récupéré" "$(as $A "select claim_achievement('o10')")" "déjà récupéré"

# Album : on complète Saint-Pierre-et-Miquelon (2 communes) côté serveur pour le test
$P -c "insert into collection (player, code, finish, qty) select '$A', code, 0, 1 from communes where dep = '975' on conflict do nothing"
check "album Saint-Pierre-et-Miquelon récupéré" "$(as $A "select claim_album('d:975')")" '"b": 3, "f": 60'
check "album : une seule fois" "$(as $A "select claim_album('d:975')")" "déjà récupérée"
check "album incomplet refusé" "$(as $A "select claim_album('r:84')")" "incomplet"
check "album inconnu refusé" "$(as $A "select claim_album('d:00')")" "inconnu"
check "succès Outre-mer" "$(as $A "select claim_achievement('om')")" '"b": 2'

# Mission ciblée : une commune Commune (tier 0) de l'Ain non possédée → 2 boosters de l'Ain
TC=$($P -t -A -c "select code from communes c where dep = '01' and tier = 0 and not exists (select 1 from collection x where x.player = '$A' and x.code = c.code) order by code desc limit 1")
check "mission ciblée lancée" "$(as $A "select set_target('$TC')")" "\"target_code\": \"$TC\""
check "une seule mission ciblée à la fois" "$(as $A "select set_target('01001')")" "déjà en cours"
R1=$(as $A "select open_packs('dep:01', 'free', 1)->'target'")
if echo "$R1" | grep -q '"already"'; then echo "     (la commune est sortie dans le booster : mission rendue)"; OK=$((OK+1)); else
check "mission ciblée : progression 1/2" "$R1" '"prog": 1'
check "mission ciblée : commune obtenue" "$(as $A "select open_packs('dep:01', 'free', 1)->'target'")" '"done": true'; fi
check "commune ciblée dans l'album" "$($P -t -A -c "select count(*) from collection where player = '$A' and code = '$TC' and qty > 0")" "^1$"

# Atelier et recyclage
CC=$($P -t -A -c "select code from communes c where tier = 0 and not exists (select 1 from collection x where x.player = '$A' and x.code = c.code) limit 1")
$P -c "update players set francs = 1000 where id = '$A'"
check "atelier : commune créée" "$(as $A "select craft_card('$CC')")" '"francs": 985'
check "atelier : déjà possédée" "$(as $A "select craft_card('$CC')")" "Déjà possédée"
$P -c "insert into collection (player, code, finish, qty) values ('$A', '$CC', 0, 4) on conflict (player, code, finish) do update set qty = 4"
check "recyclage ciblé (garde 1 exemplaire)" "$(as $A "select recycle_cards('[[\"$CC\", 0, 10]]')")" '"recycled": 3'
check "dernier exemplaire conservé" "$($P -t -A -c "select qty from collection where player = '$A' and code = '$CC' and finish = 0")" "^1$"
check "recyclage général" "$(as $A "select recycle_duplicates()")" '"recycled"'

# Vitrine
VC=$($P -t -A -c "select code || ',' || finish from collection where player = '$A' and qty > 0 limit 1"); VCc=${VC%,*}; VCf=${VC#*,}
check "vitrine enregistrée" "$(as $A "select set_showcase('[[\"$VCc\", $VCf]]')")" "^$"
check "vitrine : carte non possédée refusée" "$(as $A "select set_showcase('[[\"75056\", 5]]')")" "ne t'appartient pas"
check "thèmes Littoral et Montagne sur le serveur" "$($P -t -A -c "select string_agg(k, ',' order by k) from themes where k in ('littoral', 'montagne')")" "^littoral,montagne$"
check "drapeaux : 1 174 communes littorales, 5 577 de montagne" "$($P -t -A -c "select count(*) filter (where flags & 4096 <> 0) || '/' || count(*) filter (where flags & 8192 <> 0) from communes")" "^1174/5577$"
check "booster Montagne : cartes de montagne uniquement" "$(as $A "select bool_and((select flags & 8192 <> 0 from communes where code = c->>'code')) from jsonb_array_elements(open_packs('thm:8192', 'free', 2)->'packs'->0) c")" "^t$"

# Amis
CA=$(as $A "select get_state()->'player'->>'friend_code'")
check "son propre code refusé" "$(as $A "select add_friend('$CA')")" "propre code"
check "code inconnu refusé" "$(as $B "select add_friend('ZZZZZZZZ')")" "Aucun joueur"
check "B ajoute A (code avec tiret et minuscules)" "$(as $B "select add_friend('$(echo ${CA:0:4} | tr A-Z a-z)-${CA:4}')")" '"pseudo": "Robin"'
check "amitié réciproque" "$(as $A "select my_friends()")" '"pseudo": "Camille"'
check "déjà amis" "$(as $B "select add_friend('$CA')")" "déjà dans tes amis"
check "classement des amis" "$(as $B "select jsonb_array_length(leaderboard('friends')->'top')")" "^2$"
check "classement général : 3 joueurs" "$(as $C "select leaderboard('global')->>'total'")" "^3$"
check "album d'un ami visible" "$(as $B "select (jsonb_array_length(friend_profile('$A')->'own') > 0)::text")" "^true$"
check "vitrine de l'ami visible" "$(as $B "select jsonb_array_length(friend_profile('$A')->'showcase')")" "^1$"
check "album d'un inconnu refusé" "$(as $C "select friend_profile('$A')")" "pas dans tes amis"

# Échanges
as $B "select open_packs('nat', 'free', 2)" >/dev/null
GA=$($P -t -A -c "select code from collection x where player = '$A' and finish = 0 and qty = 1 and not exists (select 1 from collection y where y.player = '$B' and y.code = x.code) limit 1")
WB=$($P -t -A -c "select code || ',' || finish from collection x where player = '$B' and finish <= 2 and qty >= 1 and not exists (select 1 from collection y where y.player = '$A' and y.code = x.code) limit 1")
WBc=${WB%,*}; WBf=${WB#*,}
check "échange avec un non-ami refusé" "$(as $C "select propose_trade('$A', '[]', '[[\"$GA\", 0]]')")" "ses amis"
check "carte numérotée refusée" "$(as $A "select propose_trade('$B', '[[\"$GA\", 3]]', '[]')")" "Standard, Argent et Holo"
check "carte non possédée refusée" "$(as $A "select propose_trade('$B', '[[\"$WBc\", $WBf]]', '[]')")" "ne possèdes plus"
check "6 cartes refusées" "$(as $A "select propose_trade('$B', '[[\"01001\",0],[\"01002\",0],[\"01003\",0],[\"01004\",0],[\"01005\",0],[\"01006\",0]]', '[]')")" "Au plus 5"
T1=$(as $A "select propose_trade('$B', '[[\"$GA\", 0]]', '[[\"$WBc\", $WBf]]')->>'id'")
T2=$(as $A "select propose_trade('$B', '[[\"$GA\", 0]]', '[]')->>'id'")
check "proposition envoyée" "$T1" "^[0-9]\+$"
check "B voit les propositions" "$(as $B "select jsonb_array_length(my_trades())")" "^2$"
check "A ne peut pas accepter sa propre offre" "$(as $A "select respond_trade($T1, true)")" "introuvable"
check "B accepte l'échange" "$(as $B "select respond_trade($T1, true)")" "\"new\": \[\"$GA\"\]"
check "carte transférée à B" "$($P -t -A -c "select qty from collection where player = '$B' and code = '$GA' and finish = 0")" "^1$"
check "carte retirée à A" "$($P -t -A -c "select qty from collection where player = '$A' and code = '$GA' and finish = 0")" "^0$"
check "carte de B reçue par A" "$($P -t -A -c "select qty > 0 from collection where player = '$A' and code = '$WBc' and finish = $WBf")" "^t$"
check "double cession impossible" "$(as $B "select respond_trade($T2, true)")" "plus disponible"
check "statut « échoué » conservé" "$($P -t -A -c "select status from trades where id = $T2")" "^failed$"
T3=$(as $B "select propose_trade('$A', '[[\"$GA\", 0]]', '[]')->>'id'")
check "annulation par l'auteur" "$(as $B "select cancel_trade($T3)")" "^$"
check "refus après annulation" "$(as $A "select respond_trade($T3, true)")" "plus en attente"

# Boosters de prestige (Patrimoine, Paris)
check "prestige : Patrimoine refusé avec un booster gratuit" "$(as $A "select open_packs('thm:768', 'free', 1)")" "1400 F"
check "prestige : Paris refusé avec un booster gratuit" "$(as $A "select open_packs('dep:75', 'free', 1)")" "12500 F"
$P -c "update players set francs = 1500 where id = '$A'"
as $A "select open_packs('thm:768', 'francs', 1)" >/dev/null
check "prestige : Patrimoine acheté 1 400 F" "$($P -t -A -c "select delta from ledger where player = '$A' and reason = 'achat booster thm:768' order by id desc limit 1")" "^-1400$"
$P -c "update players set francs = 1000 where id = '$A'"; as $A "select open_packs('nat', 'francs', 1)" >/dev/null
check "prestige : booster national toujours à 100 F" "$($P -t -A -c "select delta from ledger where player = '$A' and reason = 'achat booster nat' order by id desc limit 1")" "^-100$"
check "prestige : Charente-Maritime reste un booster normal" "$(as $A "select jsonb_array_length(open_packs('dep:17', 'free', 1)->'packs')")" "^1$"

# Marché
MK=$($P -t -A -c "select x.code || ',' || x.finish from collection x join communes c using (code) where x.player = '$A' and x.finish <= 2 and x.qty >= 1 and c.tier <= 3 and x.code not in (select code from collection where player = '$B' and qty > 0) limit 1"); MKc=${MK%,*}; MKf=${MK#*,}
QA0=$($P -t -A -c "select qty from collection where player = '$A' and code = '$MKc' and finish = $MKf")
check "marché : prix trop bas refusé" "$(as $A "select market_list('$MKc', $MKf, null, 0)")" "Prix trop bas"
check "marché : carte non possédée refusée" "$(as $C "select market_list('$MKc', $MKf, null, 200)")" "ne possèdes pas"
LID=$(as $A "select market_list('$MKc', $MKf, null, 200)->>'id'")
check "marché : carte mise en vente" "$LID" "^[0-9]\+$"
check "marché : carte en dépôt (retirée de l'album)" "$($P -t -A -c "select qty from collection where player = '$A' and code = '$MKc' and finish = $MKf")" "^$((QA0-1))$"
check "marché : visible dans la recherche" "$(as $B "select market_search(array['$MKc'])->>'total'")" "^1$"
check "marché : filtre « qui me manquent »" "$(as $B "select market_search(null, 0, null, true)->'items'")" "$MKc"
check "marché : pas d'achat de sa propre annonce" "$(as $A "select market_buy($LID)")" "propre annonce"
$P -c "update players set francs = 100 where id = '$B'"
check "marché : Francs insuffisants" "$(as $B "select market_buy($LID)")" "Pas assez de Francs"
$P -c "update players set francs = 1000 where id = '$B'"; FA0=$($P -t -A -c "select francs from players where id = '$A'")
check "marché : achat" "$(as $B "select market_buy($LID)")" '"new": true'
check "marché : acheteur débité de 200 F" "$($P -t -A -c "select francs from players where id = '$B'")" "^800$"
check "marché : vendeur crédité de 190 F (taxe 5 %)" "$($P -t -A -c "select francs - $FA0 from players where id = '$A'")" "^190$"
check "marché : carte chez l'acheteur" "$($P -t -A -c "select qty from collection where player = '$B' and code = '$MKc' and finish = $MKf")" "^1$"
check "marché : pas de double achat" "$(as $B "select market_buy($LID)")" "plus en vente"
check "marché : vendeur prévenu de la vente" "$(as $A "select get_state()->'market_news'")" '"net": 190'
check "marché : prévenu une seule fois" "$(as $A "select get_state()->'market_news'")" '^\[\]$'
check "marché : historique des deux côtés" "$(as $B "select market_mine()->'done'")" '"dir": "achat"'
MK2=$($P -t -A -c "select x.code || ',' || x.finish from collection x join communes c using (code) where x.player = '$A' and x.finish <= 2 and x.qty >= 1 and c.tier <= 3 offset 1 limit 1"); M2c=${MK2%,*}; M2f=${MK2#*,}
Q2=$($P -t -A -c "select qty from collection where player = '$A' and code = '$M2c' and finish = $M2f")
L2=$(as $A "select market_list('$M2c', $M2f, null, 300)->>'id'")
check "marché : retrait d'une annonce" "$(as $A "select market_cancel($L2)")" "$M2c"
check "marché : carte rendue après retrait" "$($P -t -A -c "select qty from collection where player = '$A' and code = '$M2c' and finish = $M2f")" "^$Q2$"
L3=$(as $A "select market_list('$M2c', $M2f, null, 300)->>'id'")
$P -c "update market set expires_at = now() - interval '1 minute' where id = $L3"
as $B "select market_search()" >/dev/null
check "marché : annonce expirée rendue" "$($P -t -A -c "select status || ':' || (select qty from collection where player = '$A' and code = '$M2c' and finish = $M2f) from market where id = $L3")" "^expired:$Q2$"
$P -c "insert into numbered_cards (code, finish, serial, owner) values ('75056', 4, 49, '$A'); insert into collection (player, code, finish, qty) values ('$A', '75056', 4, 1) on conflict (player, code, finish) do update set qty = collection.qty + 1"
check "marché : mauvais numéro refusé" "$(as $A "select market_list('75056', 4, 12, 10000)")" "ne t'appartient pas"
L4=$(as $A "select market_list('75056', 4, 49, 10000)->>'id'")
check "marché : carte numérotée en dépôt" "$($P -t -A -c "select coalesce(owner::text, 'dépôt') from numbered_cards where code = '75056' and finish = 4 and serial = 49")" "^dépôt$"
$P -c "update players set francs = 11000 where id = '$B'"
as $B "select market_buy($L4)" >/dev/null
check "marché : numéro transmis à l'acheteur" "$($P -t -A -c "select owner from numbered_cards where code = '75056' and finish = 4 and serial = 49")" "^$B$"
$P -c "update game_config set market_max_active = 1"
as $A "select market_list('$M2c', $M2f, null, 300)" >/dev/null
check "marché : nombre d'annonces limité" "$(as $A "select market_list('$M2c', $M2f, null, 300)")" "déjà 1 cartes"
$P -c "update game_config set market_max_active = 30"
check "marché : table inaccessible directement" "$(as $A "update market set price = 1")" "permission denied"

# Ta commune
HC=$($P -t -A -c "select code from communes c where dep = '17' and tier <= 2 and not exists (select 1 from collection x where x.player = '$A' and x.code = c.code and x.qty > 0) limit 1")
check "ta commune : choisie, carte offerte" "$(as $A "select set_home('$HC')")" '"gift": true'
check "ta commune : carte dans l'album" "$($P -t -A -c "select qty from collection where player = '$A' and code = '$HC' and finish = 0")" "^1$"
check "ta commune : changement bloqué 30 jours" "$(as $A "select set_home('17300')")" "pourras changer"
check "ta commune : commune inconnue refusée" "$(as $B "select set_home('00000')")" "inconnue"
$P -c "update players set home_set_at = now() - interval '31 days' where id = '$A'"
check "ta commune : changement après 30 jours, sans nouvelle carte" "$(as $A "select set_home('$HC')")" '"gift": false'
as $B "select set_home('17300')" >/dev/null
check "classement du département : 2 joueurs" "$(as $A "select leaderboard('dep')->>'total'")" "^2$"
check "classement du département : commune affichée" "$(as $A "select leaderboard('dep')->'top'")" '"home": "17300"'
check "sans commune : classement du département vide" "$(as $C "select leaderboard('dep')->>'total'")" "^0$"

# Événement de la semaine
ER=$($P -t -A -c "select fdx.event_reg()")
check "événement : région de la semaine" "$(as $A "select get_state()->'event'->>'reg'")" "^$ER$"
EVX=$(as $A "select bool_and((c->>'ev')::boolean) from jsonb_array_elements(open_packs('reg:$ER', 'free', 1)->'packs'->0) c")
check "événement : XP doublée sur les cartes de la région" "$EVX" "^t$"
check "événement : défi non terminé refusé" "$(as $A "select claim_event('e1')")" "non terminé"
$P -c "update players set bonus_packs = bonus_packs + 20 where id = '$A'"
as $A "select open_packs('reg:$ER', 'free', 10)" >/dev/null
check "événement : progression des boosters de la région" "$(as $A "select get_state()->'event'->'missions'->0->>'prog'")" "^10$"
check "événement : défi récupéré" "$(as $A "select claim_event('e1')")" '"b": 3'
check "événement : une seule fois" "$(as $A "select claim_event('e1')")" "déjà récupérée"

# Statistiques anonymes
check "statistiques : un visiteur sans compte peut compter sa visite" "$($P -t -A -c "set role anon; select track('visite'); select track('visite'); select track('n_importe_quoi'); reset role; select n from stats_daily where ev = 'visite'" 2>&1 | tail -1)" "^2$"
check "statistiques : événement inconnu ignoré" "$($P -t -A -c "select count(*) from stats_daily where ev = 'n_importe_quoi'")" "^0$"
check "statistiques : réservées à l'administrateur" "$(as $A "select admin_stats()")" "Réservé"
$P -c "update players set role = 'admin' where id = '$A'"
check "statistiques : tableau de bord de l'administrateur" "$(as $A "select admin_stats(7)->'total'->>'comptes'")" "^[0-9]\+$"
$P -c "update players set role = 'player' where id = '$A'"
check "statistiques : table illisible directement" "$($P -t -A -c "set role anon; select count(*) from stats_daily" 2>&1)" "permission denied\|^0$"

# Plus ou moins du jour
ans() { $P -t -A -c "select (fdx.pom_pop(ch[r.step + 2]) > fdx.pom_pop(ch[r.step + 1]))::text from pom_runs r, fdx.pom_chain(r.day) ch where r.player = '$1' and r.day = fdx.today()"; }
check "plus ou moins : refusé sans compte" "$($P -t -A -c "set role anon; select pom_start()" 2>&1)" "permission denied"
check "plus ou moins : pas encore joué" "$(as $A "select pom_state()->>'played'")" "^false$"
check "plus ou moins : suite de 31 communes distinctes" "$($P -t -A -c "select count(distinct c) from unnest(fdx.pom_chain(fdx.today())) c")" "^31$"
G0=$($P -t -A -c "select francs || ' ' || bonus_packs from players where id = '$A'")
check "plus ou moins : la population à deviner reste cachée" "$(as $A "select (pom_start()->'right') ? 'pop'")" "^f$"
check "plus ou moins : la première commune montre sa population" "$(as $A "select pom_state()->'left'->>'pop'")" "^[0-9]\+$"
for k in 1 2 3 4; do as $A "select pom_answer($(ans $A))" >/dev/null; done
check "plus ou moins : 4 bonnes réponses" "$(as $A "select pom_state()->>'score'")" "^4$"
check "plus ou moins : une erreur termine la partie" "$(as $A "select pom_answer(not $(ans $A))->>'why'")" "^erreur$"
check "plus ou moins : gains 40 F et 1 booster" "$($P -t -A -c "select (francs - ${G0% *}) || ' ' || (bonus_packs - ${G0#* }) from players where id = '$A'")" "^40 1$"
check "plus ou moins : une seule partie par jour" "$(as $A "select pom_start()->>'score'")" "^4$"
check "plus ou moins : plus de réponse après la fin" "$(as $A "select pom_answer(true)")" "Pas de partie en cours"
check "plus ou moins : communes vues révélées à la fin" "$(as $A "select jsonb_array_length(pom_state()->'seen')")" "^6$"
check "plus ou moins : résumé d'accueil dans get_state" "$(as $A "select get_state()->'pom'->>'score'")" "^4$"
as $B "select pom_start()" >/dev/null; $P -c "update pom_runs set q_at = now() - interval '20 seconds' where player = '$B'"
check "plus ou moins : réponse après 13 s refusée" "$(as $B "select pom_answer($(ans $B))->>'why'")" "^temps$"
as $C "select pom_start()" >/dev/null
for k in $(seq 1 30); do as $C "select pom_answer($(ans $C))" >/dev/null; done
check "plus ou moins : 30 sur 30 = parfait, 5 boosters et 300 F" "$(as $C "select pom_state()->>'why', pom_state()->>'b', pom_state()->>'f'")" "^parfait|5|300$"
check "plus ou moins : classement entre amis (B et A)" "$(as $B "select jsonb_array_length(pom_board()->'friends')")" "^2$"
check "plus ou moins : classement France, C premier" "$(as $B "select pom_board()->'top'->0->>'pseudo', pom_board()->>'total'")" "^Zoé|3$"
check "plus ou moins : parties illisibles directement" "$(as $A "select count(*) from pom_runs" 2>&1)" "permission denied"
check "plus ou moins : parties comptées dans les statistiques" "$($P -t -A -c "select n from stats_daily where ev = 'pom' and day = fdx.today()")" "^3$"

# Sécurité
check "écriture directe du solde refusée" "$(as $A "update players set francs = 999999")" "permission denied"
check "ajout direct de carte refusé" "$(as $A "insert into collection values ('$A', '75056', 5, 1)")" "permission denied"
check "fonctions internes inaccessibles" "$(as $A "select fdx.open_one('$A', 'nat', 'free')")" "permission denied"
check "lecture des autres joueurs impossible" "$(as $A "select count(*) from players")" "^1$"
check "lecture des échanges directe impossible" "$(as $A "select count(*) from trades")" "^0$\|permission denied"
check "aucun échange visible par un tiers" "$(as $C "select my_trades()")" "^\[\]$"

# Suppression de compte
check "suppression du compte C" "$(as $C "select delete_my_account()")" "^$"
check "joueur C effacé" "$($P -t -A -c "select count(*) from players where id = '$C'")" "^0$"
check "utilisateur C effacé" "$($P -t -A -c "select count(*) from auth.users where id = '$C'")" "^0$"

echo "--- $OK vérifications réussies, $KO échecs"
su postgres -c "$BIN/pg_ctl -D $D stop -m fast >/dev/null"
[ "$KO" = 0 ]
