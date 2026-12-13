#!/bin/bash
# Teste supabase/schema.sql sur un PostgreSQL 16 local (base jetable) : garantie Légendaire, XP, récompense du jour.
set -e; set -o pipefail
BIN=/usr/lib/postgresql/16/bin; D=/tmp/pgt/db; R=$(cd "$(dirname "$0")/.." && pwd)
rm -rf $D; mkdir -p /tmp/pgt; chown postgres:postgres /tmp/pgt
su postgres -c "$BIN/initdb -D $D -A trust >/dev/null && $BIN/pg_ctl -D $D -o '-p 5499 -k /tmp/pgt' -l /tmp/pgt/log start >/dev/null"
P="psql -h /tmp/pgt -p 5499 -U postgres -q -v ON_ERROR_STOP=1"
$P -c "create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as \$\$ select nullif(current_setting('request.uid', true), '')::uuid \$\$; create role authenticated; create role anon;"
$P -f $R/supabase/schema.sql
python3 - "$R" > /tmp/pgt/communes.csv <<'PY'
import csv, sys
zones = __import__('json').load(open(sys.argv[1] + '/data/zones.json', encoding='utf-8'))
w = csv.writer(sys.stdout)
for r in csv.DictReader(open(sys.argv[1] + '/data/communes.tsv', encoding='utf-8'), delimiter='\t'):
    w.writerow([r['code'], r['nom'], r['dep'], zones['deps'][r['dep']]['reg'], r['pop'], r['tier'], r['flags']])
PY
$P -c "\copy public.communes(code,nom,dep,reg,population,tier,flags) from '/tmp/pgt/communes.csv' csv"
U=11111111-1111-1111-1111-111111111111
$P -c "insert into auth.users values ('$U'); set request.uid = '$U'; select public.create_player('Testeur'); update players set bonus_packs = 2000 where id = '$U'; update game_config set max_packs_per_minute = 100000;"
echo "--- garantie : 200 boosters nationaux, plus longue série sans Légendaire ni Mythique (attendu <= 29)"
$P -t -c "set request.uid = '$U'; do \$\$ declare k int; c jsonb; gap int := 0; mx int := 0; begin for k in 1..200 loop c := public.open_pack('nat'); if exists (select 1 from jsonb_array_elements(c) e where (e->>'tier')::int >= 4) then gap := 0; else gap := gap + 1; end if; mx := greatest(mx, gap); end loop; raise notice 'ecart_max=%', mx; if mx > 29 then raise exception 'garantie non respectée'; end if; end \$\$;" 2>&1 | grep -o "ecart_max=[0-9]*"
echo "--- garantie au seuil : 20 boosters avec compteur à 29 contiennent tous une Légendaire ou Mythique"
$P -t -c "set request.uid = '$U'; do \$\$ declare k int; c jsonb; n int := 0; begin for k in 1..20 loop update players set pity = 29 where id = '$U'; c := public.open_pack('dep:48'); if exists (select 1 from jsonb_array_elements(c) e where (e->>'tier')::int >= 4) and (select pity from players where id = '$U') = 0 and not exists (select 1 from jsonb_array_elements(c) e where left(e->>'code', 2) <> '48') then n := n + 1; end if; end loop; raise notice 'ok=%/20', n; if n < 20 then raise exception 'échec'; end if; end \$\$;" 2>&1 | grep -o "ok=[0-9]*/20"
echo "--- XP cumulée"
$P -t -c "select 'xp=' || xp from players where id = '$U'"
echo "--- récompense du jour : 1re ok, 2e refusée, série après la veille"
$P -t -c "set request.uid = '$U'; select public.claim_daily();"
$P -t -c "set request.uid = '$U'; select public.claim_daily();" 2>&1 | grep -o "déjà récupérée aujourd'hui" || true
$P -t -c "update players set day_last = current_date - 1, day_streak = 4 where id = '$U'; set request.uid = '$U'; select public.claim_daily();"
echo "--- un joueur ne peut pas modifier son compteur lui-même"
$P -t -c "set role authenticated; set request.uid = '$U'; update players set pity = 29;" 2>&1 | grep -o "permission denied[^.]*" || true
su postgres -c "$BIN/pg_ctl -D $D stop -m fast >/dev/null"
