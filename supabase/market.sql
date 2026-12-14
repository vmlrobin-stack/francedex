-- Bourgade v5 · Marché entre joueurs : vente et achat de cartes contre des Francs (monnaie virtuelle du jeu,
-- jamais convertible en euros). À exécuter après online.sql. Idempotent.
-- La carte mise en vente quitte l'album du vendeur (dépôt) : elle ne peut plus être échangée, recyclée ni vendue deux fois.
-- 5 % du prix disparaissent en taxe à chaque vente (régulation de la monnaie). Annonce valable 7 jours, puis rendue.

alter table public.game_config
  add column if not exists market_fee_pct int not null default 5,
  add column if not exists market_max_active int not null default 30,
  add column if not exists market_max_price int not null default 1000000,
  add column if not exists market_days int not null default 7;

create table if not exists public.market (
  id bigserial primary key,
  seller uuid not null references public.players on delete cascade,
  buyer uuid references public.players on delete set null,
  code text not null references public.communes,
  finish smallint not null check (finish between 0 and 5),
  serial int,
  price int not null check (price > 0),
  fee int not null default 0,
  status text not null default 'active' check (status in ('active', 'sold', 'cancelled', 'expired')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  done_at timestamptz,
  notified boolean not null default false);
create index if not exists market_active on public.market (created_at desc) where status = 'active';
create index if not exists market_code on public.market (code, status);
create index if not exists market_seller on public.market (seller, status);
create index if not exists market_buyer on public.market (buyer);
alter table public.market enable row level security;   -- aucune politique : accès uniquement par les fonctions
revoke all on public.market from anon, authenticated;
revoke all on sequence public.market_id_seq from anon, authenticated;

-- Rend une carte en dépôt à son propriétaire (annulation, expiration)
create or replace function fdx.market_return(m public.market) returns void language plpgsql set search_path = public, extensions as $$
begin
  insert into collection (player, code, finish, qty) values (m.seller, m.code, m.finish, 1)
    on conflict (player, code, finish) do update set qty = collection.qty + 1;
  if m.serial is not null then update numbered_cards set owner = m.seller where code = m.code and finish = m.finish and serial = m.serial; end if;
  perform fdx.refresh_owned(m.seller);
end $$;

-- Annonces expirées : rendues à leur vendeur (balayage limité, appelé par les fonctions du marché)
create or replace function fdx.market_expire() returns void language plpgsql set search_path = public, extensions as $$
declare m public.market;
begin
  for m in update market set status = 'expired', done_at = now()
      where id in (select id from market where status = 'active' and expires_at < now() order by expires_at limit 200 for update skip locked)
      returning * loop
    perform fdx.market_return(m);
  end loop;
end $$;

create or replace function fdx.market_min(p_code text, p_finish int) returns int language sql stable set search_path = public, extensions as $$
  select greatest(1, (g.recycle)[c.tier + 1] * (g.finish_mult)[p_finish + 1]) from communes c, game_config g where c.code = p_code and g.id = 1 $$;

create or replace function public.market_list(p_code text, p_finish int, p_serial int, p_price int) returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := fdx.me(); cfg game_config; mn int; mid bigint;
begin
  select * into cfg from game_config where id = 1;
  perform 1 from players where id = uid for update;
  perform fdx.market_expire();
  if p_finish is null or p_finish < 0 or p_finish > 5 then raise exception 'Finition inconnue.'; end if;
  mn := fdx.market_min(p_code, p_finish);
  if mn is null then raise exception 'Commune inconnue.'; end if;
  if p_price is null or p_price < mn then raise exception 'Prix trop bas : % F au moins pour cette carte.', mn; end if;
  if p_price > cfg.market_max_price then raise exception 'Prix trop élevé : % F au plus.', cfg.market_max_price; end if;
  if (select count(*) from market where seller = uid and status = 'active') >= cfg.market_max_active then
    raise exception 'Tu as déjà % cartes en vente : attends une vente ou retire une annonce.', cfg.market_max_active; end if;
  if p_finish >= 3 then                                   -- carte numérotée : un exemplaire précis
    if p_serial is null or not exists (select 1 from numbered_cards where code = p_code and finish = p_finish and serial = p_serial and owner = uid) then
      raise exception 'Cet exemplaire numéroté ne t''appartient pas.'; end if;
  else p_serial := null; end if;
  update collection set qty = qty - 1 where player = uid and code = p_code and finish = p_finish and qty >= 1;
  if not found then raise exception 'Tu ne possèdes pas cette carte.'; end if;
  if p_serial is not null then update numbered_cards set owner = null where code = p_code and finish = p_finish and serial = p_serial; end if;
  insert into market (seller, code, finish, serial, price, expires_at) values (uid, p_code, p_finish, p_serial, p_price, now() + cfg.market_days * interval '1 day') returning id into mid;
  perform fdx.refresh_owned(uid);
  return jsonb_build_object('id', mid, 'fee', ceil(p_price * cfg.market_fee_pct / 100.0)::int);
end $$;

create or replace function public.market_cancel(p_id bigint) returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := fdx.me(); m public.market;
begin
  perform 1 from players where id = uid for update;
  select * into m from market where id = p_id for update;
  if not found or m.seller <> uid then raise exception 'Annonce introuvable.'; end if;
  if m.status <> 'active' then raise exception 'Cette annonce n''est plus en ligne.'; end if;
  update market set status = 'cancelled', done_at = now() where id = p_id;
  perform fdx.market_return(m);
  return jsonb_build_object('code', m.code, 'finish', m.finish, 'serial', m.serial);
end $$;

create or replace function public.market_buy(p_id bigint) returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := fdx.me(); cfg game_config; m public.market; v_fee int; fr bigint; was_new boolean;
begin
  select * into cfg from game_config where id = 1;
  select * into m from market where id = p_id for update;
  if not found then raise exception 'Annonce introuvable.'; end if;
  if m.status <> 'active' or m.expires_at < now() then raise exception 'Trop tard : cette carte n''est plus en vente.'; end if;
  if m.seller = uid then raise exception 'C''est ta propre annonce.'; end if;
  perform 1 from players where id in (uid, m.seller) order by id for update;   -- ordre fixe : pas d'interblocage
  select francs into fr from players where id = uid;
  if fr < m.price then raise exception 'Pas assez de Francs : il t''en manque %.', m.price - fr; end if;
  v_fee := ceil(m.price * cfg.market_fee_pct / 100.0)::int;
  was_new := not exists (select 1 from collection where player = uid and code = m.code and qty > 0);
  update players set francs = francs - m.price where id = uid;
  update players set francs = francs + m.price - v_fee where id = m.seller;
  insert into ledger (player, delta, reason) values (uid, -m.price, 'marché : achat ' || m.code), (m.seller, m.price - v_fee, 'marché : vente ' || m.code);
  insert into collection (player, code, finish, qty) values (uid, m.code, m.finish, 1)
    on conflict (player, code, finish) do update set qty = collection.qty + 1;
  if m.serial is not null then update numbered_cards set owner = uid where code = m.code and finish = m.finish and serial = m.serial; end if;
  update market set status = 'sold', buyer = uid, fee = v_fee, done_at = now() where id = p_id;
  perform fdx.refresh_owned(uid);
  return jsonb_build_object('code', m.code, 'finish', m.finish, 'serial', m.serial, 'price', m.price, 'new', was_new,
    'francs', (select francs from players where id = uid));
end $$;

-- Recherche : p_codes = communes correspondant au texte cherché (calculé par le jeu), p_tier = rareté minimale
create or replace function public.market_search(p_codes text[] default null, p_tier int default 0, p_finish int default null,
    p_missing boolean default false, p_sort text default 'recent', p_offset int default 0) returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := fdx.me(); res jsonb; tot int;
begin
  perform fdx.market_expire();
  with q as (
    select m.id, m.code, m.finish, m.serial, m.price, m.created_at, p.pseudo, c.tier, m.seller = uid as mine
    from market m join communes c using (code) join players p on p.id = m.seller
    where m.status = 'active' and m.expires_at > now()
      and (p_codes is null or m.code = any(p_codes))
      and c.tier >= coalesce(p_tier, 0)
      and (p_finish is null or m.finish = p_finish)
      and (not coalesce(p_missing, false) or not exists (select 1 from collection x where x.player = uid and x.code = m.code and x.qty > 0)))
  select (select count(*) from q),
         coalesce((select jsonb_agg(jsonb_build_object('id', id, 'code', code, 'finish', finish, 'serial', serial, 'price', price, 'seller', pseudo, 'mine', mine,
                    't', (extract(epoch from created_at) * 1000)::bigint) order by o) from (
             select q.*, row_number() over (order by case when p_sort = 'price' then price end asc nulls last,
                                                      case when p_sort = 'rare' then tier * 10 + finish end desc nulls last, created_at desc) o
             from q order by o offset greatest(0, coalesce(p_offset, 0)) limit 30) z), '[]'::jsonb)
    into tot, res;
  return jsonb_build_object('total', tot, 'items', res);
end $$;

-- Mes annonces, mes ventes et mes achats (30 derniers jours)
create or replace function public.market_mine() returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := fdx.me();
begin
  perform fdx.market_expire();
  return jsonb_build_object(
    'active', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'code', code, 'finish', finish, 'serial', serial, 'price', price,
                'exp', (extract(epoch from expires_at) * 1000)::bigint) order by created_at desc), '[]'::jsonb) from market where seller = uid and status = 'active'),
    'done', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'code', m.code, 'finish', m.finish, 'serial', m.serial, 'price', m.price, 'fee', m.fee,
                'status', m.status, 'dir', case when m.seller = uid then 'vente' else 'achat' end, 'who', p.pseudo,
                't', (extract(epoch from m.done_at) * 1000)::bigint) order by m.done_at desc), '[]'::jsonb)
             from (select * from market where (seller = uid or buyer = uid) and status <> 'active' and done_at > now() - interval '30 days' order by done_at desc limit 50) m
             left join players p on p.id = case when m.seller = uid then m.buyer else m.seller end));
end $$;

-- Repères de prix d'une commune : ventes récentes et annonce la moins chère
create or replace function public.market_prices(p_code text, p_finish int) returns jsonb language sql stable security definer set search_path = public, extensions as $$
  select jsonb_build_object(
    'min', fdx.market_min(p_code, p_finish),
    'cheapest', (select min(price) from market where code = p_code and finish = p_finish and status = 'active' and expires_at > now()),
    'sales', (select coalesce(jsonb_agg(price order by done_at desc), '[]'::jsonb) from
              (select price, done_at from market where code = p_code and finish = p_finish and status = 'sold' order by done_at desc limit 5) s),
    'fee_pct', (select market_fee_pct from game_config where id = 1)) $$;

-- Ventes conclues pendant l'absence du vendeur (pour le prévenir une fois)
create or replace function fdx.market_news(uid uuid) returns jsonb language sql set search_path = public, extensions as $$
  with n as (update market set notified = true where seller = uid and status in ('sold', 'expired') and not notified
             returning code, finish, price, fee, status)
  select coalesce(jsonb_agg(jsonb_build_object('code', code, 'finish', finish, 'price', price, 'net', price - fee, 'status', status)), '[]'::jsonb) from n $$;

revoke all on all functions in schema public from public, anon, authenticated;
revoke all on all functions in schema fdx from public, anon, authenticated;
grant execute on function public.pseudo_available(text) to anon, authenticated;
grant execute on function public.create_player(text), public.get_state(), public.open_packs(text, text, int), public.open_pack(text, text),
  public.claim_daily(), public.craft_card(text), public.recycle_duplicates(), public.recycle_cards(jsonb), public.claim_mission(text),
  public.claim_album(text), public.claim_achievement(text), public.set_target(text), public.cancel_target(),
  public.add_friend(text), public.remove_friend(uuid), public.my_friends(), public.friend_profile(uuid), public.leaderboard(text),
  public.propose_trade(uuid, jsonb, jsonb), public.respond_trade(bigint, boolean), public.cancel_trade(bigint), public.my_trades(),
  public.delete_my_account(), public.set_showcase(jsonb),
  public.market_list(text, int, int, int), public.market_cancel(bigint), public.market_buy(bigint),
  public.market_search(text[], int, int, boolean, text, int), public.market_mine(), public.market_prices(text, int) to authenticated;
notify pgrst, 'reload schema';
