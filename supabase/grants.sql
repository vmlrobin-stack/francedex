-- Bourgade · droits d'accès, à exécuter EN DERNIER (après schema, online, market, v6, pom, seed).
-- Aucun client n'écrit dans les tables ; seules les fonctions de jeu ci-dessous sont appelables, par les joueurs connectés.
revoke all on all functions in schema public from public, anon, authenticated;
revoke all on all functions in schema fdx from public, anon, authenticated;
revoke insert, update, delete on all tables in schema public from anon, authenticated;
revoke all on public.market, public.trades, public.friends, public.event_claims, public.stats_daily, public.pom_days, public.pom_runs, public.mission_claims, public.album_claims, public.ach_claims from anon, authenticated;
grant execute on function public.pseudo_available(text), public.track(text, int) to anon, authenticated;
grant execute on function public.create_player(text), public.get_state(), public.open_packs(text, text, int), public.open_pack(text, text),
  public.claim_daily(), public.craft_card(text), public.recycle_duplicates(), public.recycle_cards(jsonb), public.claim_mission(text),
  public.claim_album(text), public.claim_achievement(text), public.set_target(text), public.cancel_target(),
  public.add_friend(text), public.remove_friend(uuid), public.my_friends(), public.friend_profile(uuid), public.leaderboard(text),
  public.propose_trade(uuid, jsonb, jsonb), public.respond_trade(bigint, boolean), public.cancel_trade(bigint), public.my_trades(),
  public.delete_my_account(), public.set_showcase(jsonb),
  public.market_list(text, int, int, int), public.market_cancel(bigint), public.market_buy(bigint),
  public.market_search(text[], int, int, boolean, text, int), public.market_mine(), public.market_prices(text, int),
  public.set_home(text), public.claim_event(text), public.admin_stats(int),
  public.pom_start(), public.pom_state(), public.pom_answer(boolean), public.pom_board() to authenticated;
grant select on public.communes, public.game_config, public.themes, public.achievements to anon, authenticated;
notify pgrst, 'reload schema';
