-- Bourgade (ex-Bourgade, ex-FranceDex) · schéma Supabase (PostgreSQL 15+) — à compléter par online.sql (v4) et seed.sql
-- Catalogue public en lecture ; inventaires, soldes et tirages modifiables UNIQUEMENT par des fonctions
-- serveur (SECURITY DEFINER) : aucun client ne peut écrire directement dans les tables de jeu.
create extension if not exists pgcrypto;

-- ---------- Catalogue ----------
create table if not exists public.communes (
  code        text primary key,                       -- code INSEE (identifiant unique)
  nom         text not null,
  dep         text not null,
  reg         text not null,
  population  integer,
  tier        smallint not null check (tier between 0 and 5),
  flags       integer not null default 0,
  cog_year    smallint not null default 2026
);
create index if not exists communes_dep_tier on public.communes (dep, tier);
create index if not exists communes_reg_tier on public.communes (reg, tier);
create index if not exists communes_tier on public.communes (tier);

create table if not exists public.commune_photos (
  code text primary key references public.communes on delete cascade,
  file text not null, thumb_path text not null, width int, height int,
  artist text not null, license text not null, license_url text, wikidata text, checked_at timestamptz not null default now());

create table if not exists public.commune_geo (
  code text primary key references public.communes on delete cascade,
  lon double precision, lat double precision, surface_ha double precision, path text, w int, h int);

create table if not exists public.game_config (
  id smallint primary key default 1 check (id = 1),
  rarity numeric[] not null default '{50,28,15,5,1.9,0.1}',
  finish numeric[] not null default '{86,8,4,1.5,0.45,0.05}',
  finish_limit int[] not null default '{0,0,0,500,50,1}',
  per_pack int not null default 5, guarantee int not null default 2,
  free_every interval not null default '1 hour', free_max int not null default 48,
  pack_price int not null default 100,
  recycle int[] not null default '{1,2,5,15,50,200}', finish_mult int[] not null default '{1,2,4,10,40,250}',
  craft int[] not null default '{15,30,80,250,800,3000}',
  max_packs_per_minute int not null default 60,
  pity int not null default 30,                       -- Légendaire ou Mythique garantie au plus tard au N-ième booster
  xp_tier int[] not null default '{4,7,14,30,70,200}', xp_finish int[] not null default '{0,4,8,20,50,150}',
  daily_b int[] not null default '{2,0,3,0,4,0,6}', daily_f int[] not null default '{0,150,0,300,0,500,800}',
  updated_at timestamptz not null default now());
insert into public.game_config (id) values (1) on conflict do nothing;
-- mise à niveau d'une base existante (v3 : garantie, XP, récompense du jour)
alter table public.game_config add column if not exists pity int not null default 30, add column if not exists xp_tier int[] not null default '{4,7,14,30,70,200}',
  add column if not exists xp_finish int[] not null default '{0,4,8,20,50,150}', add column if not exists daily_b int[] not null default '{2,0,3,0,4,0,6}',
  add column if not exists daily_f int[] not null default '{0,150,0,300,0,500,800}';

-- ---------- Joueurs et inventaires ----------
create table if not exists public.players (
  id uuid primary key references auth.users on delete cascade,
  pseudo text unique check (char_length(pseudo) between 3 and 24),
  home_commune text references public.communes,
  francs bigint not null default 0 check (francs >= 0),
  free_packs int not null default 48 check (free_packs >= 0),
  free_t timestamptz not null default now(),
  bonus_packs int not null default 10 check (bonus_packs >= 0),
  role text not null default 'player' check (role in ('player', 'admin')),
  banned boolean not null default false,
  xp bigint not null default 0 check (xp >= 0), pity int not null default 0 check (pity >= 0),
  day_last date, day_streak int not null default 0,
  created_at timestamptz not null default now());
alter table public.players add column if not exists xp bigint not null default 0, add column if not exists pity int not null default 0,
  add column if not exists day_last date, add column if not exists day_streak int not null default 0;

create table if not exists public.collection (
  player uuid not null references public.players on delete cascade,
  code text not null references public.communes,
  finish smallint not null check (finish between 0 and 5),
  qty int not null check (qty >= 0),
  first_at timestamptz not null default now(),
  primary key (player, code, finish));
create index if not exists collection_player on public.collection (player) where qty > 0;

create table if not exists public.serial_counters (code text references public.communes, finish smallint, issued int not null default 0, primary key (code, finish));
create table if not exists public.numbered_cards (
  code text not null, finish smallint not null, serial int not null, owner uuid references public.players on delete set null,
  issued_at timestamptz not null default now(), primary key (code, finish, serial));

create table if not exists public.pack_openings (id bigserial primary key, player uuid not null references public.players on delete cascade, zone text not null, paid text not null, cards jsonb not null, created_at timestamptz not null default now());
create index if not exists pack_openings_player_time on public.pack_openings (player, created_at desc);
create table if not exists public.ledger (id bigserial primary key, player uuid not null references public.players on delete cascade, delta bigint not null, reason text not null, created_at timestamptz not null default now());

-- ---------- Sécurité : RLS ----------
alter table public.communes enable row level security;
alter table public.commune_photos enable row level security;
alter table public.commune_geo enable row level security;
alter table public.game_config enable row level security;
alter table public.players enable row level security;
alter table public.collection enable row level security;
alter table public.serial_counters enable row level security;
alter table public.numbered_cards enable row level security;
alter table public.pack_openings enable row level security;
alter table public.ledger enable row level security;

drop policy if exists communes_read on public.communes; create policy communes_read on public.communes for select using (true);
drop policy if exists photos_read on public.commune_photos; create policy photos_read on public.commune_photos for select using (true);
drop policy if exists geo_read on public.commune_geo; create policy geo_read on public.commune_geo for select using (true);
drop policy if exists config_read on public.game_config; create policy config_read on public.game_config for select using (true);
drop policy if exists players_self on public.players; create policy players_self on public.players for select using (id = auth.uid());
drop policy if exists collection_self on public.collection; create policy collection_self on public.collection for select using (player = auth.uid());
drop policy if exists numbered_read on public.numbered_cards; create policy numbered_read on public.numbered_cards for select using (true);
drop policy if exists openings_self on public.pack_openings; create policy openings_self on public.pack_openings for select using (player = auth.uid());
drop policy if exists ledger_self on public.ledger; create policy ledger_self on public.ledger for select using (player = auth.uid());
-- Aucune politique INSERT/UPDATE/DELETE : les clients ne peuvent rien écrire directement.
revoke insert, update, delete on all tables in schema public from anon, authenticated;

-- ---------- Fonctions de jeu ----------
create or replace function public.fdx_rand() returns double precision language sql volatile as $$
  select ('x' || encode(gen_random_bytes(6), 'hex'))::bit(48)::bigint / 281474976710656.0 $$;

create or replace function public.fdx_pick(weights numeric[]) returns int language plpgsql volatile as $$
declare total numeric := 0; x numeric; i int;
begin
  for i in 1..array_length(weights, 1) loop total := total + weights[i]; end loop;
  if total <= 0 then return null; end if;
  x := fdx_rand() * total;
  for i in 1..array_length(weights, 1) loop x := x - weights[i]; if x < 0 then return i - 1; end if; end loop;
  return array_length(weights, 1) - 1;
end $$;

-- Une zone : 'nat', 'reg:<code>', 'dep:<code>', 'thm:<masque de flags>'
create or replace function public.fdx_in_zone(c public.communes, zone text) returns boolean language sql immutable as $$
  select case split_part(zone, ':', 1)
    when 'nat' then true
    when 'reg' then c.reg = split_part(zone, ':', 2)
    when 'dep' then c.dep = split_part(zone, ':', 2)
    when 'thm' then (c.flags & split_part(zone, ':', 2)::int) <> 0
    else false end $$;

create or replace function public.open_pack(p_zone text, p_paid text default 'free')
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare
  uid uuid := auth.uid(); cfg game_config; pl players; k int; t int; w numeric[]; f int; s int;
  pick_code text; cards jsonb := '[]'::jsonb; taken text[] := '{}'; is_new boolean; recent int; regen int;
  has_l boolean := false; ct int; xp_gain int := 0; forced boolean;
begin
  if uid is null then raise exception 'authentification requise'; end if;
  if p_zone !~ '^(nat|reg:[0-9A-Z]{2,3}|dep:[0-9AB]{2,3}|thm:[0-9]{1,5})$' then raise exception 'zone invalide'; end if;
  select * into cfg from game_config where id = 1;
  select * into pl from players where id = uid for update;          -- verrou : pas d'ouverture concurrente
  if not found then raise exception 'joueur inconnu'; end if;
  if pl.banned then raise exception 'compte suspendu'; end if;
  select count(*) into recent from pack_openings where player = uid and created_at > now() - interval '1 minute';
  if recent >= cfg.max_packs_per_minute then raise exception 'trop de boosters ouverts, réessaie dans une minute'; end if;
  -- recharge des boosters gratuits
  if pl.free_packs < cfg.free_max then
    regen := floor(extract(epoch from now() - pl.free_t) / extract(epoch from cfg.free_every));
    if regen > 0 then
      pl.free_packs := least(cfg.free_max, pl.free_packs + regen);
      pl.free_t := case when pl.free_packs >= cfg.free_max then now() else pl.free_t + regen * cfg.free_every end;
    end if;
  end if;
  if p_paid = 'free' then
    if pl.free_packs > 0 then
      if pl.free_packs >= cfg.free_max then pl.free_t := now(); end if;
      pl.free_packs := pl.free_packs - 1;
    elsif pl.bonus_packs > 0 then pl.bonus_packs := pl.bonus_packs - 1;
    else raise exception 'aucun booster disponible'; end if;
  elsif p_paid = 'francs' then
    if pl.francs < cfg.pack_price then raise exception 'Francs insuffisants'; end if;
    pl.francs := pl.francs - cfg.pack_price;
    insert into ledger (player, delta, reason) values (uid, -cfg.pack_price, 'achat booster ' || p_zone);
  else raise exception 'paiement invalide'; end if;
  update players set francs = pl.francs, free_packs = pl.free_packs, free_t = pl.free_t, bonus_packs = pl.bonus_packs where id = uid;

  for k in 1..cfg.per_pack loop
    pick_code := null;
    if k > cfg.per_pack - cfg.guarantee then   -- garantie de nouveauté
      select array_agg(case when m.n > 0 then cfg.rarity[g.t + 1] else 0 end order by g.t) into w
      from generate_series(0, 5) g(t)
      left join lateral (select count(*) n from communes c where c.tier = g.t and fdx_in_zone(c, p_zone)
        and c.code <> all(taken) and not exists (select 1 from collection x where x.player = uid and x.code = c.code and x.qty > 0)) m on true;
      t := fdx_pick(w);
      if t is not null then
        select c.code into pick_code from communes c where c.tier = t and fdx_in_zone(c, p_zone) and c.code <> all(taken)
          and not exists (select 1 from collection x where x.player = uid and x.code = c.code and x.qty > 0)
          order by random() limit 1;
      end if;
    end if;
    forced := false;
    if k = cfg.per_pack and not has_l and pl.pity + 1 >= cfg.pity then   -- garantie Légendaire / Mythique
      select array_agg(case when g.t >= 4 and m.n > 0 then cfg.rarity[g.t + 1] else 0 end order by g.t) into w
      from generate_series(0, 5) g(t) left join lateral (select count(*) n from communes c where c.tier = g.t and fdx_in_zone(c, p_zone)) m on true;
      t := fdx_pick(w);
      if t is not null then
        select c.code into pick_code from communes c where c.tier = t and fdx_in_zone(c, p_zone) and c.code <> all(taken)
          order by (exists (select 1 from collection x where x.player = uid and x.code = c.code and x.qty > 0)), random() limit 1;
        forced := pick_code is not null;
      end if;
    end if;
    if pick_code is null then
      select array_agg(case when m.n > 0 then cfg.rarity[g.t + 1] else 0 end order by g.t) into w
      from generate_series(0, 5) g(t) left join lateral (select count(*) n from communes c where c.tier = g.t and fdx_in_zone(c, p_zone)) m on true;
      t := fdx_pick(w);
      if t is null then raise exception 'zone vide'; end if;
      select c.code into pick_code from communes c where c.tier = t and fdx_in_zone(c, p_zone)
        offset floor(fdx_rand() * (select count(*) from communes c2 where c2.tier = t and fdx_in_zone(c2, p_zone))) limit 1;
    end if;
    f := fdx_pick(cfg.finish); s := null;
    if cfg.finish_limit[f + 1] > 0 then        -- numérotation mondiale, atomique
      insert into serial_counters (code, finish) values (pick_code, f) on conflict do nothing;
      update serial_counters set issued = issued + 1 where code = pick_code and finish = f and issued < cfg.finish_limit[f + 1] returning issued into s;
      if s is null then f := 2; else insert into numbered_cards (code, finish, serial, owner) values (pick_code, f, s, uid); end if;
    end if;
    select c.tier into ct from communes c where c.code = pick_code; t := ct; if ct >= 4 then has_l := true; end if;
    is_new := not exists (select 1 from collection x where x.player = uid and x.code = pick_code and x.qty > 0);
    xp_gain := xp_gain + cfg.xp_tier[ct + 1] * (case when is_new then 2 else 1 end) + cfg.xp_finish[f + 1];
    insert into collection (player, code, finish, qty) values (uid, pick_code, f, 1)
      on conflict (player, code, finish) do update set qty = collection.qty + 1;
    taken := taken || pick_code;
    cards := cards || jsonb_build_object('code', pick_code, 'finish', f, 'serial', s, 'new', is_new, 'tier', t, 'pity', forced);
  end loop;
  update players set pity = case when has_l then 0 else pl.pity + 1 end, xp = xp + xp_gain where id = uid;
  insert into pack_openings (player, zone, paid, cards) values (uid, p_zone, p_paid, cards);
  return cards;
end $$;

-- Récompense quotidienne : série de jours consécutifs, cycle de 7 jours (mêmes montants que le jeu).
create or replace function public.claim_daily() returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := auth.uid(); cfg game_config; pl players; n int; d int; b int; fr int;
begin
  if uid is null then raise exception 'authentification requise'; end if;
  select * into cfg from game_config where id = 1;
  select * into pl from players where id = uid for update;
  if pl.day_last = current_date then raise exception 'déjà récupérée aujourd''hui'; end if;
  n := case when pl.day_last = current_date - 1 then pl.day_streak + 1 else 1 end;
  d := ((n - 1) % 7) + 1; b := cfg.daily_b[d]; fr := cfg.daily_f[d];
  update players set day_last = current_date, day_streak = n, bonus_packs = bonus_packs + b, francs = francs + fr where id = uid;
  if fr > 0 then insert into ledger (player, delta, reason) values (uid, fr, 'récompense du jour ' || d); end if;
  return jsonb_build_object('streak', n, 'boosters', b, 'francs', fr);
end $$;

create or replace function public.craft_card(p_code text) returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := auth.uid(); cost int; francs bigint;
begin
  if uid is null then raise exception 'authentification requise'; end if;
  select (g.craft)[c.tier + 1] into cost from communes c, game_config g where c.code = p_code and g.id = 1;
  if cost is null then raise exception 'commune inconnue'; end if;
  if exists (select 1 from collection where player = uid and code = p_code and qty > 0) then raise exception 'déjà possédée'; end if;
  update players set francs = players.francs - cost where id = uid and players.francs >= cost returning players.francs into francs;
  if not found then raise exception 'Francs insuffisants'; end if;
  insert into collection (player, code, finish, qty) values (uid, p_code, 0, 1) on conflict (player, code, finish) do update set qty = collection.qty + 1;
  insert into ledger (player, delta, reason) values (uid, -cost, 'atelier ' || p_code);
  return jsonb_build_object('code', p_code, 'francs', francs);
end $$;

create or replace function public.recycle_duplicates() returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := auth.uid(); gain bigint := 0; n int := 0;
begin
  if uid is null then raise exception 'authentification requise'; end if;
  perform 1 from players where id = uid for update;
  with best as (select code, max(finish) bf from collection where player = uid and qty > 0 group by code),
  cand as (
    select x.code, x.finish, x.qty - case when x.finish = b.bf then 1 else 0 end as extra, c.tier
    from collection x join best b using (code) join communes c using (code)
    where x.player = uid and x.finish <= 2),
  upd as (
    update collection x set qty = x.qty - cand.extra from cand
    where x.player = uid and x.code = cand.code and x.finish = cand.finish and cand.extra > 0
    returning cand.extra, cand.tier, cand.finish)
  select coalesce(sum(u.extra * g.recycle[u.tier + 1] * g.finish_mult[u.finish + 1]), 0), coalesce(sum(u.extra), 0) into gain, n
  from upd u, game_config g where g.id = 1;
  if gain > 0 then
    update players set francs = francs + gain where id = uid;
    insert into ledger (player, delta, reason) values (uid, gain, 'recyclage de ' || n || ' doublons');
  end if;
  return jsonb_build_object('recycled', n, 'gain', gain);
end $$;

drop function if exists public.create_player(text);   -- online.sql (v4) la redéfinit avec un autre type de retour
create or replace function public.create_player(p_pseudo text) returns void language plpgsql security definer set search_path = public, extensions as $$
begin
  if auth.uid() is null then raise exception 'authentification requise'; end if;
  insert into players (id, pseudo) values (auth.uid(), p_pseudo) on conflict (id) do nothing;
end $$;

revoke all on function public.open_pack(text, text), public.craft_card(text), public.recycle_duplicates(), public.create_player(text), public.claim_daily() from public, anon;
grant execute on function public.open_pack(text, text), public.craft_card(text), public.recycle_duplicates(), public.create_player(text), public.claim_daily() to authenticated;
grant select on public.communes, public.commune_photos, public.commune_geo, public.game_config, public.numbered_cards to anon, authenticated;
grant select on public.players, public.collection, public.pack_openings, public.ledger to authenticated;
