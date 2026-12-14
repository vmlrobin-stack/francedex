-- Bourgade v4 · mode en ligne : comptes, missions, albums, succès, mission ciblée, amis, échanges, classements.
-- À exécuter après schema.sql (puis seed.sql pour le catalogue). Idempotent : peut être relancé.
-- Règle d'or : aucun client n'écrit dans les tables. Toute modification passe par une fonction ci-dessous,
-- qui vérifie l'identité (auth.uid()), verrouille la ligne du joueur et contrôle chaque règle du jeu.

create schema if not exists fdx;                       -- fonctions internes : non exposées par l'API
revoke all on schema fdx from public;

-- ---------- Configuration complémentaire ----------
alter table public.game_config
  add column if not exists target_k int[] not null default '{2,2,3,4,6,10}',
  add column if not exists dep_reward int[] not null default '{3,60}',
  add column if not exists reg_reward int[] not null default '{25,1500}',
  add column if not exists theme_reward int[] not null default '{10,500}',
  add column if not exists max_friends int not null default 200,
  add column if not exists max_pending_trades int not null default 20,
  add column if not exists trade_max_cards int not null default 5,
  add column if not exists value int[] not null default '{10,20,50,150,500,2500}';   -- cote des cartes (booster de prestige)

create table if not exists public.themes (k text primary key, n text not null, mask int not null check (mask > 0));
insert into public.themes (k, n, mask) values
  ('patrimoine', 'Patrimoine', 768), ('grandes', 'Grandes villes', 64), ('villages', 'Petits villages', 128),
  ('iles', 'Îles', 8), ('outremer', 'Outre-mer', 48), ('littoral', 'Littoral', 4096), ('montagne', 'Montagne', 8192)
on conflict (k) do update set n = excluded.n, mask = excluded.mask;

create table if not exists public.achievements (k text primary key, goal int not null, b int not null, f int not null);
insert into public.achievements (k, goal, b, f) values
  ('c10', 10, 2, 0), ('c50', 50, 3, 0), ('c100', 100, 5, 200), ('c250', 250, 6, 300), ('c500', 500, 8, 500), ('c1000', 1000, 10, 800),
  ('c2500', 2500, 15, 1500), ('c5000', 5000, 20, 2500), ('c10000', 10000, 30, 5000), ('c20000', 20000, 40, 8000), ('c34958', 34958, 100, 20000),
  ('t3', 1, 1, 50), ('t4', 1, 3, 150), ('t5', 1, 10, 500), ('t4x10', 10, 8, 400),
  ('f2', 1, 1, 50), ('f3', 1, 2, 150), ('f4', 1, 5, 400), ('d1', 1, 5, 300), ('d10', 10, 15, 1500),
  ('reg', 0, 5, 300), ('om', 1, 2, 100),                 -- reg : objectif = nombre de régions du catalogue
  ('o10', 10, 1, 50), ('o50', 50, 3, 250), ('o200', 200, 6, 1000), ('o1000', 1000, 15, 5000),
  ('s7', 7, 5, 300), ('s30', 30, 20, 2000)
on conflict (k) do update set goal = excluded.goal, b = excluded.b, f = excluded.f;

-- ---------- Joueurs : colonnes du mode en ligne ----------
alter table public.players
  add column if not exists friend_code text,
  add column if not exists packs_opened int not null default 0,
  add column if not exists owned int not null default 0,
  add column if not exists lv_rewarded int not null default 1,
  add column if not exists tokens int not null default 1,
  add column if not exists tokens_day date,
  add column if not exists target_code text references public.communes,
  add column if not exists target_need int,
  add column if not exists target_prog int not null default 0,
  add column if not exists last_seen timestamptz not null default now(),
  add column if not exists showcase jsonb not null default '[]'::jsonb,
  add column if not exists home_set_at timestamptz,
  add column if not exists home_gift boolean not null default false;
create unique index if not exists players_friend_code on public.players (friend_code);
create unique index if not exists players_pseudo_ci on public.players (lower(pseudo));
create index if not exists players_rank on public.players (owned desc, xp desc) where not banned;

create table if not exists public.mission_claims (player uuid not null references public.players on delete cascade, day date not null, k text not null, primary key (player, day, k));
create table if not exists public.album_claims (player uuid not null references public.players on delete cascade, key text not null, at timestamptz not null default now(), primary key (player, key));
create table if not exists public.ach_claims (player uuid not null references public.players on delete cascade, k text not null references public.achievements, at timestamptz not null default now(), primary key (player, k));
create table if not exists public.friends (
  player uuid not null references public.players on delete cascade, friend uuid not null references public.players on delete cascade,
  at timestamptz not null default now(), primary key (player, friend), check (player <> friend));
create table if not exists public.trades (
  id bigserial primary key,
  from_p uuid not null references public.players on delete cascade, to_p uuid not null references public.players on delete cascade,
  give jsonb not null, want jsonb not null,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'cancelled', 'failed')),
  created_at timestamptz not null default now(), done_at timestamptz);
create index if not exists trades_to on public.trades (to_p, status);
create index if not exists trades_from on public.trades (from_p, status);

alter table public.themes enable row level security;
alter table public.achievements enable row level security;
alter table public.mission_claims enable row level security;
alter table public.album_claims enable row level security;
alter table public.ach_claims enable row level security;
alter table public.friends enable row level security;
alter table public.trades enable row level security;
drop policy if exists themes_read on public.themes; create policy themes_read on public.themes for select using (true);
drop policy if exists ach_read on public.achievements; create policy ach_read on public.achievements for select using (true);
-- Pas de politique sur les autres tables : lecture et écriture uniquement par les fonctions.

-- ---------- Outils internes ----------
create or replace function fdx.today() returns date language sql stable as $$ select (now() at time zone 'Europe/Paris')::date $$;
create or replace function fdx.day_start() returns timestamptz language sql stable as $$ select fdx.today()::timestamp at time zone 'Europe/Paris' $$;

create or replace function fdx.level(p_xp bigint) returns int language plpgsql immutable as $$
declare L int := 1; x bigint := coalesce(p_xp, 0);
begin
  while x >= 80 + 40 * (L - 1) loop x := x - (80 + 40 * (L - 1)); L := L + 1; end loop;
  return L;
end $$;

create or replace function public.fdx_rand() returns double precision language sql volatile set search_path = public, extensions as $$
  select ('x' || encode(gen_random_bytes(6), 'hex'))::bit(48)::bigint / 281474976710656.0 $$;

create or replace function fdx.new_code() returns text language plpgsql volatile set search_path = public, extensions as $$
declare a text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; b bytea; c text; i int;
begin
  loop
    b := gen_random_bytes(8); c := '';
    for i in 0..7 loop c := c || substr(a, (get_byte(b, i) % 32) + 1, 1); end loop;
    exit when not exists (select 1 from public.players where friend_code = c);
  end loop;
  return c;
end $$;

create or replace function fdx.me() returns uuid language plpgsql stable set search_path = public, extensions as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Connecte-toi pour jouer en ligne.'; end if;
  if not exists (select 1 from players where id = uid) then raise exception 'Choisis d''abord ton pseudo.'; end if;
  if exists (select 1 from players where id = uid and banned) then raise exception 'Compte suspendu.'; end if;
  return uid;
end $$;

create or replace function fdx.refresh_owned(uid uuid) returns int language sql set search_path = public, extensions as $$
  update players set owned = (select count(distinct code) from collection where player = uid and qty > 0) where id = uid returning owned $$;

-- Boosters gratuits rechargés (1 par heure, 48 au plus) et jetons de mission ciblée (1 par jour, 3 au plus).
create or replace function fdx.sync(uid uuid) returns void language plpgsql set search_path = public, extensions as $$
declare cfg game_config; pl players; regen int; gap int;
begin
  select * into cfg from game_config where id = 1;
  select * into pl from players where id = uid for update;
  if pl.free_packs < cfg.free_max then
    regen := floor(extract(epoch from now() - pl.free_t) / extract(epoch from cfg.free_every));
    if regen > 0 then
      pl.free_packs := least(cfg.free_max, pl.free_packs + regen);
      pl.free_t := case when pl.free_packs >= cfg.free_max then now() else pl.free_t + regen * cfg.free_every end;
    end if;
  end if;
  if pl.tokens_day is null or pl.tokens_day < fdx.today() then
    gap := case when pl.tokens_day is null then 1 else least(3, fdx.today() - pl.tokens_day) end;
    pl.tokens := least(3, pl.tokens + gap); pl.tokens_day := fdx.today();
  end if;
  update players set free_packs = pl.free_packs, free_t = pl.free_t, tokens = pl.tokens, tokens_day = pl.tokens_day, last_seen = now() where id = uid;
end $$;

-- Récompenses de niveau (mêmes montants que le jeu) : versées une seule fois par niveau atteint.
create or replace function fdx.level_sync(uid uuid) returns jsonb language plpgsql set search_path = public, extensions as $$
declare pl players; L1 int; L int; b int := 0; f int := 0; ups jsonb := '[]'::jsonb; rb int; rf int;
begin
  select * into pl from players where id = uid for update;
  L1 := fdx.level(pl.xp);
  if L1 <= pl.lv_rewarded then return ups; end if;
  for L in pl.lv_rewarded + 1 .. L1 loop
    if L % 10 = 0 then rb := 10; rf := 1000; elsif L % 5 = 0 then rb := 5; rf := 400; else rb := 2; rf := 100; end if;
    b := b + rb; f := f + rf; ups := ups || jsonb_build_object('L', L, 'b', rb, 'f', rf);
  end loop;
  update players set bonus_packs = bonus_packs + b, francs = francs + f, lv_rewarded = L1 where id = uid;
  insert into ledger (player, delta, reason) values (uid, f, 'niveau ' || L1);
  return ups;
end $$;

create or replace function fdx.missions(uid uuid) returns jsonb language sql stable set search_path = public, extensions as $$
  with t as (select zone, cards from pack_openings where player = uid and created_at >= fdx.day_start()),
  pr as (select count(*) o,
                coalesce(sum((select count(*) from jsonb_array_elements(t.cards) e where (e->>'new')::boolean)), 0) d,
                count(*) filter (where zone <> 'nat') z from t)
  select jsonb_agg(jsonb_build_object('k', m.k, 'goal', m.goal, 'b', m.b, 'f', m.f,
           'prog', least(m.goal, case m.k when 'open' then pr.o when 'disc' then pr.d else pr.z end),
           'claimed', exists (select 1 from mission_claims c where c.player = uid and c.day = fdx.today() and c.k = m.k)) order by m.ord)
  from pr, (values (1, 'open', 3, 1, 0), (2, 'disc', 8, 0, 40), (3, 'zone', 1, 1, 0)) m(ord, k, goal, b, f) $$;

create or replace function fdx.player_json(uid uuid) returns jsonb language sql stable set search_path = public, extensions as $$
  select jsonb_build_object('id', id, 'pseudo', pseudo, 'friend_code', friend_code, 'francs', francs, 'free_packs', free_packs,
    'free_t', (extract(epoch from free_t) * 1000)::bigint, 'bonus_packs', bonus_packs, 'xp', xp, 'level', fdx.level(xp), 'pity', pity,
    'day_last', day_last, 'day_streak', day_streak, 'packs_opened', packs_opened, 'owned', owned, 'tokens', tokens,
    'target_code', target_code, 'target_need', target_need, 'target_prog', target_prog, 'showcase', showcase,
    'home', home_commune, 'home_set_at', (extract(epoch from home_set_at) * 1000)::bigint, 'role', role)
  from players where id = uid $$;

-- Un booster : paiement, 5 cartes (nouveauté garantie, garantie Légendaire), numérotation, XP, mission ciblée.
create or replace function fdx.open_one(uid uuid, p_zone text, p_paid text) returns jsonb language plpgsql set search_path = public, extensions as $$
declare
  cfg game_config; pl players; k int; t int; w numeric[]; f int; s int;
  pick_code text; cards jsonb := '[]'::jsonb; taken text[] := '{}'; is_new boolean; recent int;
  has_l boolean := false; ct int; xp_gain int := 0; forced boolean; tg jsonb := null;
  zc int[] := '{0,0,0,0,0,0}'; nc int[]; r record; creg text; evreg text := fdx.event_reg(); xm int;
  ev_z numeric := 0; ev_n numeric := 0; sw numeric := 0; swn numeric := 0; price int; gi int;
begin
  if p_zone !~ '^(nat|reg:[0-9A-Z]{2,3}|dep:[0-9AB]{2,3}|thm:[0-9]{1,5})$' then raise exception 'Booster inconnu.'; end if;
  select * into cfg from game_config where id = 1;
  select count(*) into recent from pack_openings where player = uid and created_at > now() - interval '1 minute';
  if recent >= cfg.max_packs_per_minute then raise exception 'Trop de boosters ouverts : réessaie dans une minute.'; end if;
  select * into pl from players where id = uid for update;
  -- effectifs de la zone par rareté (une seule lecture du catalogue par booster)
  for r in select c.tier tt, count(*) n from communes c where fdx_in_zone(c, p_zone) group by c.tier loop zc[r.tt + 1] := r.n; end loop;
  -- booster de prestige (Patrimoine, Paris) : carte moyenne > 1,5 fois la normale -> en Francs seulement, au prix de son contenu
  for gi in 1..6 loop
    swn := swn + cfg.rarity[gi]; ev_n := ev_n + cfg.rarity[gi] * cfg.value[gi];
    if zc[gi] > 0 then sw := sw + cfg.rarity[gi]; ev_z := ev_z + cfg.rarity[gi] * cfg.value[gi]; end if;
  end loop;
  if sw = 0 then raise exception 'Ce booster est vide.'; end if;
  ev_z := ev_z / sw; ev_n := ev_n / swn; price := cfg.pack_price;
  if ev_z > 1.5 * ev_n then
    price := (ceil(cfg.per_pack * ev_z / 100) * 100)::int;
    if p_paid = 'free' then raise exception 'Booster de prestige : il s''achète % F, les boosters gratuits ne s''y appliquent pas.', price; end if;
  end if;
  if p_paid = 'free' then
    if pl.free_packs > 0 then
      if pl.free_packs >= cfg.free_max then pl.free_t := now(); end if;
      pl.free_packs := pl.free_packs - 1;
    elsif pl.bonus_packs > 0 then pl.bonus_packs := pl.bonus_packs - 1;
    else raise exception 'Pas assez de boosters disponibles.'; end if;
  elsif p_paid = 'francs' then
    if pl.francs < price then raise exception 'Pas assez de Francs.'; end if;
    pl.francs := pl.francs - price;
    insert into ledger (player, delta, reason) values (uid, -price, 'achat booster ' || p_zone);
  else raise exception 'Paiement invalide.'; end if;
  update players set francs = pl.francs, free_packs = pl.free_packs, free_t = pl.free_t, bonus_packs = pl.bonus_packs where id = uid;

  for k in 1..cfg.per_pack loop
    pick_code := null;
    if k > cfg.per_pack - cfg.guarantee then   -- garantie de nouveauté
      nc := '{0,0,0,0,0,0}';
      for r in select c.tier tt, count(*) n from communes c where fdx_in_zone(c, p_zone) and c.code <> all(taken)
          and not exists (select 1 from collection x where x.player = uid and x.code = c.code and x.qty > 0) group by c.tier loop nc[r.tt + 1] := r.n; end loop;
      select array_agg(case when nc[g + 1] > 0 then cfg.rarity[g + 1] else 0 end order by g) into w from generate_series(0, 5) g;
      t := fdx_pick(w);
      if t is not null then
        select c.code into pick_code from communes c where c.tier = t and fdx_in_zone(c, p_zone) and c.code <> all(taken)
          and not exists (select 1 from collection x where x.player = uid and x.code = c.code and x.qty > 0)
          order by random() limit 1;
      end if;
    end if;
    forced := false;
    if k = cfg.per_pack and not has_l and pl.pity + 1 >= cfg.pity then   -- garantie Légendaire / Mythique
      select array_agg(case when g >= 4 and zc[g + 1] > 0 then cfg.rarity[g + 1] else 0 end order by g) into w from generate_series(0, 5) g;
      t := fdx_pick(w);
      if t is not null then
        select c.code into pick_code from communes c where c.tier = t and fdx_in_zone(c, p_zone) and c.code <> all(taken)
          order by (exists (select 1 from collection x where x.player = uid and x.code = c.code and x.qty > 0)), random() limit 1;
        forced := pick_code is not null;
      end if;
    end if;
    if pick_code is null then
      select array_agg(case when zc[g + 1] > 0 then cfg.rarity[g + 1] else 0 end order by g) into w from generate_series(0, 5) g;
      t := fdx_pick(w);
      if t is null then raise exception 'Ce booster est vide.'; end if;
      select c.code into pick_code from communes c where c.tier = t and fdx_in_zone(c, p_zone) offset floor(fdx_rand() * zc[t + 1]) limit 1;
    end if;
    f := fdx_pick(cfg.finish); s := null;
    if cfg.finish_limit[f + 1] > 0 then        -- numérotation mondiale, atomique
      insert into serial_counters (code, finish) values (pick_code, f) on conflict do nothing;
      update serial_counters set issued = issued + 1 where code = pick_code and finish = f and issued < cfg.finish_limit[f + 1] returning issued into s;
      if s is null then f := 2; else insert into numbered_cards (code, finish, serial, owner) values (pick_code, f, s, uid); end if;
    end if;
    select c.tier, c.reg into ct, creg from communes c where c.code = pick_code; t := ct; if ct >= 4 then has_l := true; end if;
    xm := case when creg = evreg then 2 else 1 end;       -- événement de la semaine : XP doublée dans la région
    is_new := not exists (select 1 from collection x where x.player = uid and x.code = pick_code and x.qty > 0);
    xp_gain := xp_gain + (cfg.xp_tier[ct + 1] * (case when is_new then 2 else 1 end) + cfg.xp_finish[f + 1]) * xm;
    insert into collection (player, code, finish, qty) values (uid, pick_code, f, 1)
      on conflict (player, code, finish) do update set qty = collection.qty + 1;
    taken := taken || pick_code;
    cards := cards || jsonb_build_object('code', pick_code, 'finish', f, 'serial', s, 'new', is_new, 'tier', t, 'pity', forced,
      'xp', (cfg.xp_tier[ct + 1] * (case when is_new then 2 else 1 end) + cfg.xp_finish[f + 1]) * xm, 'ev', xm = 2);
  end loop;
  update players set pity = case when has_l then 0 else pl.pity + 1 end, xp = xp + xp_gain, packs_opened = packs_opened + 1, last_seen = now() where id = uid;

  -- mission ciblée : ouvrir N boosters du département (ou de la région) de la commune visée
  if pl.target_code is not null then
    if exists (select 1 from collection x where x.player = uid and x.code = pl.target_code and x.qty > 0) then
      update players set target_code = null, target_need = null, target_prog = 0, tokens = least(3, tokens + 1) where id = uid;
      tg := jsonb_build_object('code', pl.target_code, 'already', true);
    elsif split_part(p_zone, ':', 1) in ('dep', 'reg')
      and exists (select 1 from communes c where c.code = pl.target_code and fdx_in_zone(c, p_zone)) then
      if pl.target_prog + 1 >= pl.target_need then
        insert into collection (player, code, finish, qty) values (uid, pl.target_code, 0, 1)
          on conflict (player, code, finish) do update set qty = collection.qty + 1;
        update players set target_code = null, target_need = null, target_prog = 0 where id = uid;
        tg := jsonb_build_object('code', pl.target_code, 'done', true);
      else
        update players set target_prog = target_prog + 1 where id = uid;
        tg := jsonb_build_object('code', pl.target_code, 'prog', pl.target_prog + 1, 'need', pl.target_need);
      end if;
    end if;
  end if;
  insert into pack_openings (player, zone, paid, cards) values (uid, p_zone, p_paid, cards);
  return jsonb_build_object('cards', cards, 'target', tg);
end $$;

-- ---------- API publique (appelée par le jeu) ----------
create or replace function public.pseudo_available(p_pseudo text) returns boolean language sql stable security definer set search_path = public, extensions as $$
  select p_pseudo ~ '^[A-Za-z0-9À-ÖØ-öø-ÿ_.-]{3,20}$' and not exists (select 1 from players where lower(pseudo) = lower(p_pseudo)) $$;

drop function if exists public.create_player(text);   -- v3 renvoyait void
create or replace function public.create_player(p_pseudo text) returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Connecte-toi pour jouer en ligne.'; end if;
  if exists (select 1 from players where id = uid) then return public.get_state(); end if;
  p_pseudo := btrim(p_pseudo);
  if p_pseudo !~ '^[A-Za-z0-9À-ÖØ-öø-ÿ_.-]{3,20}$' then raise exception 'Pseudo : 3 à 20 lettres, chiffres, tirets ou points.'; end if;
  if exists (select 1 from players where lower(pseudo) = lower(p_pseudo)) then raise exception 'Ce pseudo est déjà pris.'; end if;
  insert into players (id, pseudo, friend_code) values (uid, p_pseudo, fdx.new_code());
  return public.get_state();
end $$;

create or replace function public.get_state() returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Connecte-toi pour jouer en ligne.'; end if;
  if not exists (select 1 from players where id = uid) then return jsonb_build_object('player', null); end if;
  perform fdx.sync(uid); perform fdx.level_sync(uid); perform fdx.refresh_owned(uid);
  return jsonb_build_object(
    'player', fdx.player_json(uid),
    'own', (select coalesce(jsonb_agg(jsonb_build_array(code, finish, qty, (extract(epoch from first_at) * 1000)::bigint)), '[]'::jsonb) from collection where player = uid and qty > 0),
    'lim', (select coalesce(jsonb_agg(jsonb_build_array(code, finish, serial, (extract(epoch from issued_at) * 1000)::bigint)), '[]'::jsonb) from numbered_cards where owner = uid),
    'albums', (select coalesce(jsonb_agg(key), '[]'::jsonb) from album_claims where player = uid),
    'ach', (select coalesce(jsonb_agg(k), '[]'::jsonb) from ach_claims where player = uid),
    'missions', fdx.missions(uid),
    'hist', (select coalesce(jsonb_agg(jsonb_build_object('t', (extract(epoch from h.created_at) * 1000)::bigint, 'zone', h.zone, 'cards', h.cards) order by h.id desc), '[]'::jsonb)
             from (select id, created_at, zone, cards from pack_openings where player = uid order by id desc limit 30) h),
    'trades_in', (select count(*) from trades where to_p = uid and status = 'pending'),
    'market_news', fdx.market_news(uid),             -- défini dans market.sql (installé juste après)
    'event', fdx.event_state(uid),                   -- défini dans v6.sql
    'pom', fdx.pom_brief(uid),                       -- défini dans pom.sql
    'today', fdx.today(), 'now', (extract(epoch from now()) * 1000)::bigint);
end $$;

create or replace function public.open_packs(p_zone text, p_paid text default 'free', p_n int default 1) returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := fdx.me(); xp0 bigint; packs jsonb := '[]'::jsonb; r jsonb; tg jsonb := null; k int; ups jsonb; own int;
begin
  if p_n is null or p_n < 1 or p_n > 10 then raise exception 'De 1 à 10 boosters à la fois.'; end if;
  perform fdx.sync(uid);
  select xp into xp0 from players where id = uid;
  for k in 1..p_n loop
    r := fdx.open_one(uid, p_zone, p_paid);
    packs := packs || jsonb_build_array(r->'cards');
    if r->'target' is not null and jsonb_typeof(r->'target') = 'object' then tg := r->'target'; end if;
  end loop;
  -- récompenses de niveau et compteurs AVANT de relire le joueur : une fonction « stable » appelée dans la même
  -- instruction ne verrait pas ces modifications (bonus de niveau absents de la réponse)
  ups := fdx.level_sync(uid); own := fdx.refresh_owned(uid);
  return jsonb_build_object('packs', packs, 'xp0', xp0, 'ups', ups, 'target', tg,
    'owned', own, 'player', fdx.player_json(uid), 'missions', fdx.missions(uid), 'event', fdx.event_state(uid));
end $$;

-- Ancienne entrée (un booster) conservée pour compatibilité : mêmes règles.
create or replace function public.open_pack(p_zone text, p_paid text default 'free') returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := fdx.me(); r jsonb;
begin
  perform fdx.sync(uid);
  r := fdx.open_one(uid, p_zone, p_paid); perform fdx.level_sync(uid); perform fdx.refresh_owned(uid);
  return r->'cards';
end $$;

create or replace function public.claim_daily() returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := fdx.me(); cfg game_config; pl players; n int; d int; b int; fr int;
begin
  select * into cfg from game_config where id = 1;
  select * into pl from players where id = uid for update;
  if pl.day_last = fdx.today() then raise exception 'Déjà récupérée aujourd''hui.'; end if;
  n := case when pl.day_last = fdx.today() - 1 then pl.day_streak + 1 else 1 end;
  d := ((n - 1) % 7) + 1; b := cfg.daily_b[d]; fr := cfg.daily_f[d];
  update players set day_last = fdx.today(), day_streak = n, bonus_packs = bonus_packs + b, francs = francs + fr where id = uid;
  if fr > 0 then insert into ledger (player, delta, reason) values (uid, fr, 'récompense du jour ' || d); end if;
  return jsonb_build_object('streak', n, 'boosters', b, 'francs', fr, 'day', fdx.today());
end $$;

create or replace function public.craft_card(p_code text) returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := fdx.me(); cost int; fr bigint;
begin
  select (g.craft)[c.tier + 1] into cost from communes c, game_config g where c.code = p_code and g.id = 1;
  if cost is null then raise exception 'Commune inconnue.'; end if;
  perform 1 from players where id = uid for update;
  if exists (select 1 from collection where player = uid and code = p_code and qty > 0) then raise exception 'Déjà possédée.'; end if;
  update players set francs = players.francs - cost where id = uid and players.francs >= cost returning players.francs into fr;
  if not found then raise exception 'Pas assez de Francs.'; end if;
  insert into collection (player, code, finish, qty) values (uid, p_code, 0, 1) on conflict (player, code, finish) do update set qty = collection.qty + 1;
  insert into ledger (player, delta, reason) values (uid, -cost, 'atelier ' || p_code);
  perform fdx.refresh_owned(uid);
  return jsonb_build_object('code', p_code, 'francs', fr);
end $$;

create or replace function public.recycle_duplicates() returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := fdx.me(); gain bigint := 0; n int := 0; fr bigint;
begin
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
  select francs into fr from players where id = uid;
  return jsonb_build_object('recycled', n, 'gain', gain, 'francs', fr);
end $$;

-- Recyclage ciblé : [[code, finition, nombre], …] ; le meilleur exemplaire de chaque commune est toujours conservé.
create or replace function public.recycle_cards(p_items jsonb) returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := fdx.me(); cfg game_config; e jsonb; c text; f int; want int; have int; bf int; tk int; tr int; gain bigint := 0; n int := 0; fr bigint;
begin
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 5000 then raise exception 'Liste invalide.'; end if;
  select * into cfg from game_config where id = 1;
  perform 1 from players where id = uid for update;
  for e in select * from jsonb_array_elements(p_items) loop
    c := e->>0; f := (e->>1)::int; want := (e->>2)::int;
    if f is null or f < 0 or f > 2 or want is null or want < 1 then continue; end if;
    select max(finish) into bf from collection where player = uid and code = c and qty > 0;
    select qty into have from collection where player = uid and code = c and finish = f;
    if have is null then continue; end if;
    tk := least(want, have - case when f = bf then 1 else 0 end);
    if tk <= 0 then continue; end if;
    select tier into tr from communes where code = c;
    update collection set qty = qty - tk where player = uid and code = c and finish = f;
    gain := gain + tk * cfg.recycle[tr + 1] * cfg.finish_mult[f + 1]; n := n + tk;
  end loop;
  if gain > 0 then
    update players set francs = francs + gain where id = uid;
    insert into ledger (player, delta, reason) values (uid, gain, 'recyclage de ' || n || ' cartes');
  end if;
  select francs into fr from players where id = uid;
  return jsonb_build_object('recycled', n, 'gain', gain, 'francs', fr);
end $$;

create or replace function public.claim_mission(p_k text) returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := fdx.me(); m jsonb;
begin
  perform 1 from players where id = uid for update;
  select e into m from jsonb_array_elements(fdx.missions(uid)) e where e->>'k' = p_k;
  if m is null or (m->>'prog')::int < (m->>'goal')::int then raise exception 'Mission non terminée.'; end if;
  if (m->>'claimed')::boolean then raise exception 'Mission déjà récupérée.'; end if;
  insert into mission_claims (player, day, k) values (uid, fdx.today(), p_k);
  update players set bonus_packs = bonus_packs + (m->>'b')::int, francs = francs + (m->>'f')::int where id = uid;
  if (m->>'f')::int > 0 then insert into ledger (player, delta, reason) values (uid, (m->>'f')::int, 'mission ' || p_k); end if;
  return jsonb_build_object('b', (m->>'b')::int, 'f', (m->>'f')::int);
end $$;

create or replace function public.claim_album(p_key text) returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := fdx.me(); cfg game_config; kind text := split_part(p_key, ':', 1); v text := split_part(p_key, ':', 2); zone text; rw int[]; total int; got int;
begin
  select * into cfg from game_config where id = 1;
  if kind = 'd' and exists (select 1 from communes where dep = v) then zone := 'dep:' || v; rw := cfg.dep_reward;
  elsif kind = 'r' and exists (select 1 from communes where reg = v) then zone := 'reg:' || v; rw := cfg.reg_reward;
  elsif kind = 't' then select 'thm:' || mask into zone from themes where k = v; rw := cfg.theme_reward;
  end if;
  if zone is null then raise exception 'Album inconnu.'; end if;
  perform 1 from players where id = uid for update;
  if exists (select 1 from album_claims where player = uid and key = p_key) then raise exception 'Récompense déjà récupérée.'; end if;
  select count(*), count(*) filter (where exists (select 1 from collection x where x.player = uid and x.code = c.code and x.qty > 0))
    into total, got from communes c where fdx_in_zone(c, zone);
  if total = 0 or got < total then raise exception 'Album incomplet.'; end if;
  insert into album_claims (player, key) values (uid, p_key);
  update players set bonus_packs = bonus_packs + rw[1], francs = francs + rw[2] where id = uid;
  insert into ledger (player, delta, reason) values (uid, rw[2], 'album ' || p_key);
  return jsonb_build_object('b', rw[1], 'f', rw[2]);
end $$;

create or replace function fdx.ach_have(uid uuid, p_k text) returns int language plpgsql stable set search_path = public, extensions as $$
declare n int;
begin
  if p_k ~ '^c[0-9]+$' then select count(distinct code) into n from collection where player = uid and qty > 0;
  elsif p_k in ('t3', 't4', 't5', 't4x10') then
    select count(distinct x.code) into n from collection x join communes c using (code)
    where x.player = uid and x.qty > 0 and c.tier = case p_k when 't3' then 3 when 't5' then 5 else 4 end;
  elsif p_k in ('f2', 'f3', 'f4') then select count(distinct code) into n from collection where player = uid and qty > 0 and finish = substr(p_k, 2)::int;
  elsif p_k in ('d1', 'd10') then
    select count(*) into n from (select c.dep from communes c left join (select distinct code from collection where player = uid and qty > 0) o using (code)
      group by c.dep having count(o.code) = count(*)) d;
  elsif p_k = 'reg' then select count(distinct c.reg) into n from collection x join communes c using (code) where x.player = uid and x.qty > 0;
  elsif p_k = 'om' then select count(*) into n from collection x join communes c using (code) where x.player = uid and x.qty > 0 and length(c.dep) = 3;
  elsif p_k ~ '^o[0-9]+$' then select packs_opened into n from players where id = uid;
  elsif p_k in ('s7', 's30') then select day_streak into n from players where id = uid;
  end if;
  return coalesce(n, 0);
end $$;

create or replace function public.claim_achievement(p_k text) returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := fdx.me(); a achievements; goal int;
begin
  select * into a from achievements where k = p_k;
  if not found then raise exception 'Succès inconnu.'; end if;
  perform 1 from players where id = uid for update;
  if exists (select 1 from ach_claims where player = uid and k = p_k) then raise exception 'Succès déjà récupéré.'; end if;
  goal := case when a.goal = 0 then (select count(distinct reg) from communes) else a.goal end;
  if fdx.ach_have(uid, p_k) < goal then raise exception 'Succès non débloqué.'; end if;
  insert into ach_claims (player, k) values (uid, p_k);
  update players set bonus_packs = bonus_packs + a.b, francs = francs + a.f where id = uid;
  if a.f > 0 then insert into ledger (player, delta, reason) values (uid, a.f, 'succès ' || p_k); end if;
  return jsonb_build_object('b', a.b, 'f', a.f);
end $$;

create or replace function public.set_target(p_code text) returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := fdx.me(); pl players; t int; need int;
begin
  perform fdx.sync(uid);
  select * into pl from players where id = uid for update;
  if pl.target_code is not null then raise exception 'Une mission ciblée est déjà en cours.'; end if;
  if pl.tokens < 1 then raise exception 'Aucune mission ciblée disponible aujourd''hui.'; end if;
  select tier into t from communes where code = p_code;
  if t is null then raise exception 'Commune inconnue.'; end if;
  if exists (select 1 from collection where player = uid and code = p_code and qty > 0) then raise exception 'Tu possèdes déjà cette commune.'; end if;
  select target_k[t + 1] into need from game_config where id = 1;
  update players set tokens = tokens - 1, target_code = p_code, target_need = need, target_prog = 0 where id = uid;
  return fdx.player_json(uid);
end $$;

create or replace function public.cancel_target() returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := fdx.me();
begin
  update players set target_code = null, target_need = null, target_prog = 0, tokens = least(3, tokens + 1) where id = uid and target_code is not null;
  return fdx.player_json(uid);
end $$;

-- Vitrine : 5 cartes possédées, visibles par les amis
create or replace function public.set_showcase(p_items jsonb) returns void language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := fdx.me();
begin
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 5 then raise exception 'Vitrine : 5 cartes au plus.'; end if;
  if exists (select 1 from jsonb_array_elements(p_items) e where (e->>1) !~ '^[0-5]$'
      or not exists (select 1 from collection x where x.player = uid and x.code = e->>0 and x.finish = (e->>1)::int and x.qty > 0)) then
    raise exception 'Une carte de la vitrine ne t''appartient pas.'; end if;
  update players set showcase = (select coalesce(jsonb_agg(jsonb_build_array(e->>0, (e->>1)::int)), '[]'::jsonb) from jsonb_array_elements(p_items) e) where id = uid;
end $$;

-- ---------- Amis ----------
create or replace function public.add_friend(p_code text) returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := fdx.me(); cfg game_config; o players; c text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
begin
  select * into cfg from game_config where id = 1;
  select * into o from players where friend_code = c and not banned;
  if not found then raise exception 'Aucun joueur avec ce code ami.'; end if;
  if o.id = uid then raise exception 'C''est ton propre code ami.'; end if;
  if exists (select 1 from friends where player = uid and friend = o.id) then raise exception '% est déjà dans tes amis.', o.pseudo; end if;
  if (select count(*) from friends where player = uid) >= cfg.max_friends or (select count(*) from friends where player = o.id) >= cfg.max_friends then
    raise exception 'Liste d''amis pleine (% au plus).', cfg.max_friends; end if;
  insert into friends (player, friend) values (uid, o.id), (o.id, uid) on conflict do nothing;
  return jsonb_build_object('id', o.id, 'pseudo', o.pseudo);
end $$;

create or replace function public.remove_friend(p_id uuid) returns void language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := fdx.me();
begin
  delete from friends where (player = uid and friend = p_id) or (player = p_id and friend = uid);
  update trades set status = 'cancelled', done_at = now() where status = 'pending' and ((from_p = uid and to_p = p_id) or (from_p = p_id and to_p = uid));
end $$;

create or replace function public.my_friends() returns jsonb language sql stable security definer set search_path = public, extensions as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'pseudo', p.pseudo, 'level', fdx.level(p.xp), 'owned', p.owned, 'packs', p.packs_opened,
           'seen', (p.last_seen at time zone 'Europe/Paris')::date, 'home', p.home_commune) order by p.owned desc, p.pseudo), '[]'::jsonb)
  from friends f join players p on p.id = f.friend where f.player = fdx.me() $$;

-- Album d'un ami (ou le sien) : nécessaire pour composer un échange.
create or replace function public.friend_profile(p_id uuid) returns jsonb language plpgsql stable security definer set search_path = public, extensions as $$
declare uid uuid := fdx.me(); p players;
begin
  if p_id <> uid and not exists (select 1 from friends where player = uid and friend = p_id) then raise exception 'Ce joueur n''est pas dans tes amis.'; end if;
  select * into p from players where id = p_id;
  return jsonb_build_object('id', p.id, 'pseudo', p.pseudo, 'level', fdx.level(p.xp), 'owned', p.owned, 'packs', p.packs_opened, 'showcase', p.showcase, 'home', p.home_commune,
    'own', (select coalesce(jsonb_agg(jsonb_build_array(code, finish, qty)), '[]'::jsonb) from collection where player = p_id and qty > 0));
end $$;

create or replace function public.leaderboard(p_scope text default 'global') returns jsonb language plpgsql stable security definer set search_path = public, extensions as $$
-- p_scope : 'global' (toute la France), 'friends' (moi et mes amis), 'dep' (joueurs dont la commune est dans mon département)
declare uid uuid := fdx.me(); me players; mydep text; top jsonb; rk int; tot int;
begin
  select * into me from players where id = uid;
  select dep into mydep from communes where code = me.home_commune;
  with pool as (
    select p.id, p.pseudo, p.xp, p.owned, p.created_at, p.home_commune from players p left join communes c on c.code = p.home_commune
    where not p.banned and p.pseudo is not null
      and (p_scope = 'global'
        or (p_scope = 'dep' and mydep is not null and c.dep = mydep)
        or (p_scope = 'friends' and (p.id = uid or exists (select 1 from friends f where f.player = uid and f.friend = p.id))))),
  ranked as (select row_number() over (order by owned desc, xp desc, created_at) n, * from pool)
  select (select coalesce(jsonb_agg(jsonb_build_object('n', n, 'id', id, 'pseudo', pseudo, 'level', fdx.level(xp), 'owned', owned, 'me', id = uid, 'home', home_commune) order by n), '[]'::jsonb)
            from ranked where n <= 50),
         (select n from ranked where id = uid),
         (select count(*) from pool)
    into top, rk, tot;
  return jsonb_build_object('top', top, 'rank', rk, 'total', tot, 'dep', mydep);
end $$;

-- ---------- Échanges entre amis (cartes Standard, Argent ou Holo ; 5 au plus de chaque côté) ----------
create or replace function fdx.items(p jsonb, maxn int) returns table (code text, finish int) language plpgsql stable set search_path = public, extensions as $$
declare n int; d int;
begin
  if p is null or jsonb_typeof(p) <> 'array' then raise exception 'Échange invalide.'; end if;
  if jsonb_array_length(p) > maxn then raise exception 'Au plus % cartes de chaque côté.', maxn; end if;
  select count(*), count(distinct (e->>0, e->>1)) into n, d from jsonb_array_elements(p) e;
  if n <> d then raise exception 'Une carte figure deux fois dans l''échange.'; end if;
  if exists (select 1 from jsonb_array_elements(p) e where (e->>1) !~ '^[0-2]$' or not exists (select 1 from communes c where c.code = e->>0)) then
    raise exception 'Seules les cartes Standard, Argent et Holo s''échangent.'; end if;
  return query select e->>0, (e->>1)::int from jsonb_array_elements(p) e;
end $$;

create or replace function fdx.owns_all(who uuid, p jsonb) returns boolean language sql stable set search_path = public, extensions as $$
  select coalesce(bool_and(exists (select 1 from collection x where x.player = who and x.code = i.code and x.finish = i.finish and x.qty >= 1)), true)
  from fdx.items(p, 1000) i $$;

create or replace function public.propose_trade(p_to uuid, p_give jsonb, p_want jsonb) returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := fdx.me(); cfg game_config; tid bigint;
begin
  select * into cfg from game_config where id = 1;
  if not exists (select 1 from friends where player = uid and friend = p_to) then raise exception 'On n''échange qu''avec ses amis.'; end if;
  perform 1 from fdx.items(p_give, cfg.trade_max_cards); perform 1 from fdx.items(p_want, cfg.trade_max_cards);
  if jsonb_array_length(p_give) + jsonb_array_length(p_want) = 0 then raise exception 'Choisis au moins une carte.'; end if;
  if (select count(*) from trades where from_p = uid and status = 'pending') >= cfg.max_pending_trades then
    raise exception 'Trop de propositions en attente (% au plus).', cfg.max_pending_trades; end if;
  if not fdx.owns_all(uid, p_give) then raise exception 'Tu ne possèdes plus une des cartes proposées.'; end if;
  if not fdx.owns_all(p_to, p_want) then raise exception 'Ton ami ne possède plus une des cartes demandées.'; end if;
  insert into trades (from_p, to_p, give, want) values (uid, p_to, p_give, p_want) returning id into tid;
  return jsonb_build_object('id', tid);
end $$;

create or replace function public.respond_trade(p_id bigint, p_accept boolean) returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := fdx.me(); t trades; newc jsonb;
begin
  select * into t from trades where id = p_id for update;
  if not found or t.to_p <> uid then raise exception 'Échange introuvable.'; end if;
  if t.status <> 'pending' then raise exception 'Cet échange n''est plus en attente.'; end if;
  if not p_accept then
    update trades set status = 'declined', done_at = now() where id = p_id;
    return jsonb_build_object('status', 'declined');
  end if;
  perform 1 from players where id in (t.from_p, t.to_p) order by id for update;   -- ordre fixe : pas d'interblocage
  if not fdx.owns_all(t.from_p, t.give) or not fdx.owns_all(t.to_p, t.want) then
    update trades set status = 'failed', done_at = now() where id = p_id;
    return jsonb_build_object('status', 'failed', 'error', 'Une des cartes n''est plus disponible : échange annulé.');
  end if;
  select coalesce(jsonb_agg(i.code), '[]'::jsonb) into newc from fdx.items(t.give, 1000) i
    where not exists (select 1 from collection x where x.player = uid and x.code = i.code and x.qty > 0);
  update collection x set qty = x.qty - 1 from fdx.items(t.give, 1000) i where x.player = t.from_p and x.code = i.code and x.finish = i.finish;
  update collection x set qty = x.qty - 1 from fdx.items(t.want, 1000) i where x.player = t.to_p and x.code = i.code and x.finish = i.finish;
  insert into collection (player, code, finish, qty) select t.to_p, i.code, i.finish, 1 from fdx.items(t.give, 1000) i
    on conflict (player, code, finish) do update set qty = collection.qty + 1;
  insert into collection (player, code, finish, qty) select t.from_p, i.code, i.finish, 1 from fdx.items(t.want, 1000) i
    on conflict (player, code, finish) do update set qty = collection.qty + 1;
  update trades set status = 'accepted', done_at = now() where id = p_id;
  perform fdx.refresh_owned(t.from_p); perform fdx.refresh_owned(t.to_p);
  return jsonb_build_object('status', 'accepted', 'new', newc);
end $$;

create or replace function public.cancel_trade(p_id bigint) returns void language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := fdx.me();
begin
  update trades set status = 'cancelled', done_at = now() where id = p_id and from_p = uid and status = 'pending';
  if not found then raise exception 'Échange introuvable.'; end if;
end $$;

create or replace function public.my_trades() returns jsonb language sql stable security definer set search_path = public, extensions as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'dir', case when t.from_p = fdx.me() then 'out' else 'in' end,
           'with', case when t.from_p = fdx.me() then t.to_p else t.from_p end, 'pseudo', p.pseudo,
           'give', t.give, 'want', t.want, 'status', t.status,
           't', (extract(epoch from coalesce(t.done_at, t.created_at)) * 1000)::bigint) order by (t.status = 'pending') desc, t.id desc), '[]'::jsonb)
  from (select * from trades where (from_p = fdx.me() or to_p = fdx.me()) and (status = 'pending' or done_at > now() - interval '30 days') order by id desc limit 60) t
  join players p on p.id = case when t.from_p = fdx.me() then t.to_p else t.from_p end $$;

-- ---------- Compte ----------
create or replace function public.delete_my_account() returns void language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Connecte-toi d''abord.'; end if;
  delete from players where id = uid;
  begin delete from auth.users where id = uid; exception when insufficient_privilege then null; end;
end $$;

-- Droits : voir grants.sql (exécuté en dernier).
