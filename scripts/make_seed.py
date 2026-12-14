#!/usr/bin/env python3
"""Génère supabase/seed.sql : charge le catalogue des communes dans Supabase depuis GitHub
(extension http de PostgreSQL), sans rien coller à la main dans l'éditeur SQL.

    python3 scripts/make_seed.py [référence git]   # par défaut : main
"""
import json, sys
from pathlib import Path

R = Path(__file__).resolve().parent.parent
ref = sys.argv[1] if len(sys.argv) > 1 else 'main'
zones = json.loads((R / 'data/zones.json').read_text(encoding='utf-8'))
pairs = ', '.join(f"('{d}', '{v['reg']}')" for d, v in sorted(zones['deps'].items()))
n = sum(1 for _ in open(R / 'data/communes.tsv', encoding='utf-8')) - 1
url = f'https://raw.githubusercontent.com/vmlrobin-stack/francedex/{ref}/data/communes.tsv'
sql = f"""-- Bourgade · chargement du catalogue ({n} communes, COG 2026) dans Supabase. Généré par scripts/make_seed.py.
-- Source : {url}
create extension if not exists http with schema extensions;
select extensions.http_set_curlopt('CURLOPT_TIMEOUT', '120');
drop table if exists _src;
create temp table _src as select content from extensions.http_get('{url}');
do $$ begin if (select length(content) from _src) < 1000000 then raise exception 'catalogue illisible'; end if; end $$;
insert into public.communes (code, nom, dep, reg, population, tier, flags)
select a[1], a[2], a[3], d.reg, nullif(a[4], '')::int, a[5]::smallint, a[6]::int
from (select string_to_array(l, E'\\t') a, n from _src, string_to_table(_src.content, E'\\n') with ordinality s(l, n)) x
join (values {pairs}) d(dep, reg) on d.dep = x.a[3]
where x.n > 1 and x.a[1] ~ '^[0-9AB]{{5}}$'
on conflict (code) do update set nom = excluded.nom, dep = excluded.dep, reg = excluded.reg, population = excluded.population,
  tier = excluded.tier, flags = excluded.flags;
do $$ begin if (select count(*) from public.communes) <> {n} then raise exception 'catalogue incomplet : % communes', (select count(*) from public.communes); end if; end $$;
drop table if exists _src;
"""
(R / 'supabase/seed.sql').write_text(sql, encoding='utf-8')
print(f'supabase/seed.sql : {n} communes, référence {ref}')
