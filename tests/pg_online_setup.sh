#!/bin/bash
# Base PostgreSQL 16 locale qui reproduit Supabase (rôles, auth.uid(), extensions) avec schema + online + seed.
# Laisse le serveur tourner sur le port 5498 (socket /tmp/pgo). Utilisé par test_online.sh et test_online_ui.py.
set -e; set -o pipefail
BIN=/usr/lib/postgresql/16/bin; D=/tmp/pgo/db; R=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
pkill -u postgres -f "pgo/db" 2>/dev/null || true; sleep 0.5
rm -rf /tmp/pgo; mkdir -p /tmp/pgo; chown postgres:postgres /tmp/pgo
su postgres -c "$BIN/initdb -D $D -A trust >/dev/null && $BIN/pg_ctl -D $D -o '-p 5498 -k /tmp/pgo' -l /tmp/pgo/log start >/dev/null"
P="psql -h /tmp/pgo -p 5498 -U postgres -q -v ON_ERROR_STOP=1"
cp "$R/data/communes.tsv" /tmp/pgo/communes.tsv; chmod 644 /tmp/pgo/communes.tsv
$P <<'SQL'
create schema auth; create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
create role anon nologin; create role authenticated nologin;
grant usage on schema public, auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
create schema extensions; grant usage on schema extensions to anon, authenticated;
create extension pgcrypto with schema extensions;
-- extension http simulée : lit le fichier local au lieu de GitHub
create function extensions.http_get(url text) returns table (content text) language sql as $$ select pg_read_file('/tmp/pgo/communes.tsv') $$;
create function extensions.http_set_curlopt(k text, v text) returns boolean language sql as $$ select true $$;
alter database postgres set search_path = public, extensions;
SQL
$P -f "$R/supabase/schema.sql"
$P -f "$R/supabase/online.sql"
$P -f "$R/supabase/market.sql"
$P -f "$R/supabase/v6.sql"
$P -f "$R/supabase/pom.sql"
grep -v "create extension if not exists http" "$R/supabase/seed.sql" > /tmp/pgo/seed.sql; $P -f /tmp/pgo/seed.sql
$P -f "$R/supabase/grants.sql"
