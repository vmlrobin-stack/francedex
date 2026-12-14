-- Bourgade v6 · Ta commune, événement de la semaine, statistiques anonymes. À exécuter après market.sql. Idempotent.

-- ---------- Ta commune ----------
alter table public.players
  add column if not exists home_set_at timestamptz,
  add column if not exists home_gift boolean not null default false;

-- Choisir sa commune : la carte est offerte la première fois ; changement possible tous les 30 jours.
create or replace function public.set_home(p_code text) returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := fdx.me(); pl players; gift boolean := false;
begin
  select * into pl from players where id = uid for update;
  if not exists (select 1 from communes where code = p_code) then raise exception 'Commune inconnue.'; end if;
  if pl.home_commune = p_code then return jsonb_build_object('home', p_code, 'gift', false); end if;
  if pl.home_set_at is not null and pl.home_set_at > now() - interval '30 days' then
    raise exception 'Tu pourras changer de commune à partir du %.', to_char((pl.home_set_at + interval '30 days') at time zone 'Europe/Paris', 'DD/MM/YYYY'); end if;
  if not pl.home_gift and not exists (select 1 from collection where player = uid and code = p_code and qty > 0) then
    insert into collection (player, code, finish, qty) values (uid, p_code, 0, 1) on conflict (player, code, finish) do update set qty = collection.qty + 1;
    gift := true;
  end if;
  update players set home_commune = p_code, home_set_at = now(), home_gift = true where id = uid;
  perform fdx.refresh_owned(uid);
  return jsonb_build_object('home', p_code, 'gift', gift);
end $$;

-- ---------- Événement de la semaine ----------
-- Une région de métropole par semaine (lundi -> dimanche, heure de Paris), même rotation que le jeu (src/core.js, EVREGS).
create or replace function fdx.event_week() returns date language sql stable as $$
  select fdx.today() - (extract(isodow from fdx.today())::int - 1) $$;
create or replace function fdx.event_reg(p_week date default null) returns text language sql stable as $$
  select (array['53','93','44','84','11','28','76','27','52','32','75','94','24'])[((((coalesce(p_week, fdx.event_week()) - date '2026-01-05') / 7) % 13 + 13) % 13) + 1] $$;

create table if not exists public.event_claims (player uuid not null references public.players on delete cascade, week date not null, k text not null,
  at timestamptz not null default now(), primary key (player, week, k));
alter table public.event_claims enable row level security;
revoke all on public.event_claims from anon, authenticated;

create or replace function fdx.event_state(uid uuid) returns jsonb language sql stable set search_path = public, extensions as $$
  with w as (select fdx.event_week() wk, fdx.event_reg() rg),
  p as (select o.zone, e from w, pack_openings o, jsonb_array_elements(o.cards) e
        where o.player = uid and o.created_at >= (w.wk::timestamp at time zone 'Europe/Paris')),
  opens as (select count(*) n from w, pack_openings o
            where o.player = uid and o.created_at >= (w.wk::timestamp at time zone 'Europe/Paris')
              and (o.zone = 'reg:' || w.rg or (o.zone like 'dep:%' and exists (select 1 from communes c where c.dep = split_part(o.zone, ':', 2) and c.reg = w.rg)))),
  cards as (select (p.e->>'new')::boolean nw, (p.e->>'tier')::int tier from p join communes c on c.code = p.e->>'code', w where c.reg = w.rg),
  pr as (select (select n from opens) o, (select count(*) from cards where nw) d, (select count(*) from cards where tier >= 3) e)
  select jsonb_build_object('week', w.wk, 'reg', w.rg, 'missions', (select jsonb_agg(jsonb_build_object('k', m.k, 'goal', m.goal, 'b', m.b, 'f', m.f,
      'prog', least(m.goal, case m.k when 'e1' then pr.o when 'e2' then pr.d else pr.e end),
      'claimed', exists (select 1 from event_claims c where c.player = uid and c.week = w.wk and c.k = m.k)) order by m.k)
    from (values ('e1', 10, 3, 200), ('e2', 20, 5, 400), ('e3', 1, 5, 500)) m(k, goal, b, f)),
    'trophies', (select coalesce(jsonb_agg(jsonb_build_object('week', week, 'reg', fdx.event_reg(week)) order by week), '[]'::jsonb)
                 from (select week from event_claims where player = uid group by week having count(*) = 3) t))
  from w, pr $$;

create or replace function public.claim_event(p_k text) returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := fdx.me(); ev jsonb; m jsonb;
begin
  perform 1 from players where id = uid for update;
  ev := fdx.event_state(uid);
  select v into m from jsonb_array_elements(ev->'missions') as x(v) where v->>'k' = p_k;
  if m is null or (m->>'prog')::int < (m->>'goal')::int then raise exception 'Défi de l''événement non terminé.'; end if;
  if (m->>'claimed')::boolean then raise exception 'Récompense déjà récupérée.'; end if;
  insert into event_claims (player, week, k) values (uid, (ev->>'week')::date, p_k);
  update players set bonus_packs = bonus_packs + (m->>'b')::int, francs = francs + (m->>'f')::int where id = uid;
  insert into ledger (player, delta, reason) values (uid, (m->>'f')::int, 'événement ' || (ev->>'reg') || ' ' || p_k);
  return jsonb_build_object('b', (m->>'b')::int, 'f', (m->>'f')::int,
    'trophy', (select count(*) = 3 from event_claims where player = uid and week = (ev->>'week')::date));
end $$;

-- ---------- Statistiques anonymes : compteurs par jour, sans identifiant ni cookie ----------
create table if not exists public.stats_daily (day date not null, ev text not null, n bigint not null default 0, primary key (day, ev));
alter table public.stats_daily enable row level security;
revoke all on public.stats_daily from anon, authenticated;

create or replace function public.track(p_ev text, p_n int default 1) returns void language plpgsql security definer set search_path = public, extensions as $$
begin
  if p_ev not in ('visite', 'nouveau', 'retour_j1', 'retour_j7', 'booster', 'inscription', 'partage', 'commune', 'pom') then return; end if;
  insert into stats_daily (day, ev, n) values (fdx.today(), p_ev, greatest(1, least(coalesce(p_n, 1), 10)))
    on conflict (day, ev) do update set n = stats_daily.n + excluded.n;
end $$;

create or replace function public.admin_stats(p_days int default 30) returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := fdx.me(); d0 date := fdx.today() - greatest(1, least(coalesce(p_days, 30), 365)) + 1;
begin
  if (select role from players where id = uid) <> 'admin' then raise exception 'Réservé à l''administrateur.'; end if;
  return jsonb_build_object(
    'days', (select coalesce(jsonb_agg(jsonb_build_object('day', d::date,
        'ev', (select coalesce(jsonb_object_agg(ev, n), '{}'::jsonb) from stats_daily s where s.day = d::date),
        'comptes', (select count(*) from players p where (p.created_at at time zone 'Europe/Paris')::date = d::date),
        'actifs', (select count(distinct player) from pack_openings o where (o.created_at at time zone 'Europe/Paris')::date = d::date),
        'boosters', (select count(*) from pack_openings o where (o.created_at at time zone 'Europe/Paris')::date = d::date)) order by d desc), '[]'::jsonb)
      from generate_series(d0, fdx.today(), interval '1 day') d),
    'total', jsonb_build_object('comptes', (select count(*) from players), 'boosters', (select count(*) from pack_openings),
      'ventes', (select count(*) from market where status = 'sold'), 'echanges', (select count(*) from trades where status = 'accepted'),
      'amities', (select count(*) / 2 from friends)));
end $$;
