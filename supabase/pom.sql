-- Bourgade v7 : « Plus ou moins » du jour. Laquelle a le plus d'habitants ?
-- La suite de 31 communes du jour est la même pour tout le monde. Elle est calculée ici et dans le navigateur
-- (src/pom.js, partie invitée) par le même algorithme : générateur congruentiel (mod 2^31) semé par la date,
-- communes rangées par code INSEE (ordre "C"), écart de population exigé de plus en plus faible.
-- Le serveur ne révèle la population d'une commune qu'après la réponse, chronomètre chaque question
-- (10 s affichées, 13 s tolérées pour la latence) et verse seul les récompenses.
-- À exécuter après schema.sql, online.sql, market.sql et v6.sql. Idempotent. Droits : grants.sql.

create table if not exists public.pom_days (day date primary key, codes text[] not null);
create table if not exists public.pom_runs (
  player uuid not null references public.players on delete cascade,
  day date not null,
  step int not null default 0,                 -- question en cours (0 à 29)
  score int not null default 0,
  done boolean not null default false,
  why text,                                    -- 'erreur', 'temps' ou 'parfait'
  res text not null default '',                -- une lettre par question : V (bonne réponse) ou X
  q_at timestamptz,                            -- heure d'envoi de la question en cours
  ended_at timestamptz,
  b int not null default 0, f int not null default 0,
  primary key (player, day));
create index if not exists pom_runs_day on public.pom_runs (day, score desc);
alter table public.pom_days enable row level security;
alter table public.pom_runs enable row level security;
revoke all on public.pom_days, public.pom_runs from anon, authenticated;

create or replace function fdx.pom_num(p_day date) returns int language sql immutable as $$ select (p_day - date '2026-12-13')::int $$;

create or replace function fdx.pom_chain(p_day date) returns text[] language plpgsql set search_path = public, extensions as $$
declare
  ac text[]; ap int[]; bc text[]; bp int[]; na int; nb int; ch text[];
  s bigint := (((p_day - date '2026-01-01')::bigint * 7919 + 17) % 2147483648);
  prev int; k int; tries int; usebig boolean; i int; cd text; p int; r int;
begin
  select codes into ch from pom_days where day = p_day;
  if ch is not null then return ch; end if;
  select array_agg(code order by code collate "C"), array_agg(population order by code collate "C") into ac, ap from communes where population >= 100;
  select array_agg(code order by code collate "C"), array_agg(population order by code collate "C") into bc, bp from communes where population >= 5000;
  na := array_length(ac, 1); nb := array_length(bc, 1); ch := '{}';
  for k in 0..30 loop
    tries := 0;
    loop
      tries := tries + 1;
      s := (s * 1103515245 + 12345) % 2147483648; usebig := (s / 65536) % 2 = 0;
      s := (s * 1103515245 + 12345) % 2147483648;
      if usebig then i := (s / 128) % nb; cd := bc[i + 1]; p := bp[i + 1];
      else i := (s / 128) % na; cd := ac[i + 1]; p := ap[i + 1]; end if;
      exit when k = 0;
      r := case when k <= 3 then 400 when k <= 8 then 250 when k <= 15 then 160 else 125 end;   -- écart minimal en %
      exit when not (cd = any(ch)) and p <> prev
        and (greatest(p, prev)::bigint * 100 >= least(p, prev)::bigint * r or tries >= 500);
    end loop;
    ch := ch || cd; prev := p;
  end loop;
  insert into pom_days (day, codes) values (p_day, ch) on conflict (day) do nothing;
  return ch;
end $$;

create or replace function fdx.pom_pop(p_code text) returns int language sql stable set search_path = public, extensions as $$
  select population from communes where code = p_code $$;

-- état de la partie du jour, sans jamais révéler la population de la commune à deviner
create or replace function fdx.pom_json(uid uuid) returns jsonb language plpgsql set search_path = public, extensions as $$
declare d date := fdx.today(); ch text[] := fdx.pom_chain(d); r pom_runs; o jsonb; seen jsonb;
begin
  select * into r from pom_runs where player = uid and day = d;
  o := jsonb_build_object('day', d, 'num', fdx.pom_num(d), 'max', 30, 'played', r.player is not null,
    'step', coalesce(r.step, 0), 'score', coalesce(r.score, 0), 'done', coalesce(r.done, false), 'why', r.why,
    'res', coalesce(r.res, ''), 'b', coalesce(r.b, 0), 'f', coalesce(r.f, 0),
    'next_s', ceil(extract(epoch from (fdx.day_start() + interval '1 day' - now())))::int);
  if r.player is not null and not r.done then
    o := o || jsonb_build_object('left', jsonb_build_object('code', ch[r.step + 1], 'pop', fdx.pom_pop(ch[r.step + 1])),
      'right', jsonb_build_object('code', ch[r.step + 2]),
      'left_s', round(greatest(0, 10 - extract(epoch from now() - r.q_at)), 2));
  elsif r.done then
    -- partie finie : toutes les communes vues, avec leur population
    select jsonb_agg(jsonb_build_object('code', ch[k], 'pop', fdx.pom_pop(ch[k])) order by k) into seen
      from generate_series(1, least(31, r.step + 2)) k;
    o := o || jsonb_build_object('seen', seen);
  end if;
  return o;
end $$;

-- résumé pour l'accueil (get_state)
create or replace function fdx.pom_brief(uid uuid) returns jsonb language sql stable set search_path = public, extensions as $$
  select jsonb_build_object('num', fdx.pom_num(fdx.today()), 'played', r.player is not null, 'done', coalesce(r.done, false), 'score', coalesce(r.score, 0))
  from (select 1) x left join pom_runs r on r.player = uid and r.day = fdx.today() $$;

create or replace function fdx.pom_finish(uid uuid, p_why text) returns void language plpgsql set search_path = public, extensions as $$
declare r pom_runs; nb int; nf int;
begin
  select * into r from pom_runs where player = uid and day = fdx.today() for update;
  if r.player is null or r.done then return; end if;
  nb := least(5, r.score / 4); nf := 10 * r.score;
  update pom_runs set done = true, why = p_why, ended_at = now(), b = nb, f = nf,
    res = case when p_why = 'parfait' then res else res || 'X' end
    where player = uid and day = r.day;
  if nb > 0 or nf > 0 then
    update players set bonus_packs = bonus_packs + nb, francs = francs + nf where id = uid;
    insert into ledger (player, delta, reason) values (uid, nf, 'plus ou moins #' || fdx.pom_num(r.day));
  end if;
  perform public.track('pom');
end $$;

-- commencer ou reprendre la partie du jour (une seule par jour ; le chrono continue si on quitte la page)
create or replace function public.pom_start() returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := fdx.me(); r pom_runs;
begin
  perform fdx.pom_chain(fdx.today());
  select * into r from pom_runs where player = uid and day = fdx.today() for update;
  if r.player is null then
    insert into pom_runs (player, day, q_at) values (uid, fdx.today(), now());
  elsif not r.done and now() - r.q_at > interval '13 seconds' then
    perform fdx.pom_finish(uid, 'temps');
  end if;
  return fdx.pom_json(uid);
end $$;

create or replace function public.pom_state() returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := fdx.me(); r pom_runs;
begin
  select * into r from pom_runs where player = uid and day = fdx.today();
  if r.player is not null and not r.done and now() - r.q_at > interval '13 seconds' then perform fdx.pom_finish(uid, 'temps'); end if;
  return fdx.pom_json(uid);
end $$;

-- p_more : true = « plus », false = « moins », null = temps écoulé
create or replace function public.pom_answer(p_more boolean) returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := fdx.me(); r pom_runs; ch text[]; a int; b int; ok boolean; rc text;
begin
  select * into r from pom_runs where player = uid and day = fdx.today() for update;
  if r.player is null or r.done then raise exception 'Pas de partie en cours.'; end if;
  ch := fdx.pom_chain(r.day);
  a := fdx.pom_pop(ch[r.step + 1]); rc := ch[r.step + 2]; b := fdx.pom_pop(rc);
  if p_more is null or now() - r.q_at > interval '13 seconds' then
    perform fdx.pom_finish(uid, 'temps'); ok := false;
  else
    ok := (p_more and b > a) or (not p_more and b < a);
    if ok then
      update pom_runs set score = score + 1, step = step + 1, res = res || 'V', q_at = now() where player = uid and day = r.day;
      if r.step + 1 >= 30 then perform fdx.pom_finish(uid, 'parfait'); end if;
    else
      perform fdx.pom_finish(uid, 'erreur');
    end if;
  end if;
  return fdx.pom_json(uid) || jsonb_build_object('ok', ok, 'rev', jsonb_build_object('code', rc, 'pop', b));
end $$;

-- classements du jour : moi et mes amis, puis toute la France (parties terminées seulement)
create or replace function public.pom_board() returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := fdx.me(); d date := fdx.today(); fr jsonb; top jsonb; tot int; rk int; mine pom_runs;
begin
  select * into mine from pom_runs where player = uid and day = d;
  select coalesce(jsonb_agg(jsonb_build_object('pseudo', p.pseudo, 'score', r.score, 'me', p.id = uid) order by r.score desc, r.ended_at), '[]') into fr
    from pom_runs r join players p on p.id = r.player
    where r.day = d and r.done and not p.banned
      and (p.id = uid or exists (select 1 from friends f where f.player = uid and f.friend = p.id));
  select coalesce(jsonb_agg(x order by n), '[]') into top from (
    select row_number() over (order by r.score desc, r.ended_at) n, jsonb_build_object('pseudo', p.pseudo, 'score', r.score, 'me', p.id = uid) x
    from pom_runs r join players p on p.id = r.player where r.day = d and r.done and not p.banned order by r.score desc, r.ended_at limit 10) t;
  select count(*) into tot from pom_runs where day = d and done;
  if mine.done then select count(*) + 1 into rk from pom_runs where day = d and done and (score > mine.score or (score = mine.score and ended_at < mine.ended_at)); end if;
  return jsonb_build_object('num', fdx.pom_num(d), 'friends', fr, 'top', top, 'total', tot, 'rank', rk);
end $$;
