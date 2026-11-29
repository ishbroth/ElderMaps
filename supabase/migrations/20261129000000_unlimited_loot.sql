-- ElderMaps: one account (the maker's) has unlimited loot. Nothing it builds, furnishes or buys at the forge takes loot from its bag, demolishing gives nothing back, and its bag is kept full
-- (9,999 of every kind) so every "can I afford it" check in the page passes too. Every other account is unchanged.

create or replace function public.has_unlimited_loot(p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from auth.users where id = p_user and lower(email) = 'isaac.wiley99@gmail.com')
$$;
revoke all on function public.has_unlimited_loot(uuid) from public, anon, authenticated;
grant execute on function public.has_unlimited_loot(uuid) to service_role;

-- Fills the bag of every kind of loot (the page shows the bag, so this is what makes everything affordable there).
create or replace function public.fill_loot_bag(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare k text;
begin
  foreach k in array array['wood','stone','leather','iron','dwarven','gold','ebony','tundra_cotton','blisterwort','canis_root','snowberry','nirnroot','ash_yam','comberry','hist_sap','moon_sugar','sand_lily','glow_cap','tusk_thistle','dream_blossom'] loop
    insert into loot_bag (user_id, loot_id, qty) values (p_user, k, 9999) on conflict (user_id, loot_id) do update set qty = greatest(loot_bag.qty, 9999);
  end loop;
end $$;
revoke all on function public.fill_loot_bag(uuid) from public, anon, authenticated;
grant execute on function public.fill_loot_bag(uuid) to service_role;

-- The forge and the alchemist: nothing is taken for the unlimited account.
create or replace function public.spend_loot(p_user uuid, p_cost jsonb, p_herbs integer, p_herb_ids text[]) returns boolean
language plpgsql security definer set search_path = public as $$
declare k text; v integer; need integer; r record;
begin
  if has_unlimited_loot(p_user) then perform fill_loot_bag(p_user); return true; end if;
  for k, v in select key, (value)::integer from jsonb_each_text(coalesce(p_cost, '{}'::jsonb)) loop
    if coalesce((select qty from loot_bag where user_id = p_user and loot_id = k for update), 0) < v then return false; end if;
  end loop;
  if p_herbs > 0 then
    if coalesce((select sum(qty) from loot_bag where user_id = p_user and loot_id = any (p_herb_ids)), 0) < p_herbs then return false; end if;
  end if;
  for k, v in select key, (value)::integer from jsonb_each_text(coalesce(p_cost, '{}'::jsonb)) loop
    update loot_bag set qty = qty - v where user_id = p_user and loot_id = k;
  end loop;
  need := coalesce(p_herbs, 0);
  if need > 0 then
    for r in select loot_id, qty from loot_bag where user_id = p_user and loot_id = any (p_herb_ids) and qty > 0 order by qty desc for update loop
      exit when need <= 0;
      update loot_bag set qty = qty - least(r.qty, need) where user_id = p_user and loot_id = r.loot_id;
      need := need - least(r.qty, need);
    end loop;
  end if;
  return true;
end $$;

-- The house: building and furnishing cost the unlimited account nothing.
create or replace function public.house_commit(p_user uuid, p_state jsonb, p_cost jsonb, p_version integer, p_key text default 'home') returns jsonb
language plpgsql security definer set search_path = public as $$
declare k text; have integer; v integer; free boolean := has_unlimited_loot(p_user);
begin
  select version into have from home_house where user_id = p_user and house_key = p_key for update;
  if have is null then
    if p_version <> 0 then return jsonb_build_object('ok', false, 'reason', 'stale'); end if;
  elsif have <> p_version then
    return jsonb_build_object('ok', false, 'reason', 'stale');
  end if;
  if free then perform fill_loot_bag(p_user); else
    for k in select jsonb_object_keys(p_cost) loop
      if coalesce((select qty from loot_bag where user_id = p_user and loot_id = k), 0) < (p_cost ->> k)::integer then
        return jsonb_build_object('ok', false, 'reason', 'loot');
      end if;
    end loop;
    for k in select jsonb_object_keys(p_cost) loop
      update loot_bag set qty = qty - (p_cost ->> k)::integer where user_id = p_user and loot_id = k;
    end loop;
  end if;
  v := coalesce(have, 0) + 1;
  insert into home_house (user_id, house_key, state, version) values (p_user, p_key, p_state, v)
    on conflict (user_id, house_key) do update set state = excluded.state, version = excluded.version, updated_at = now();
  return jsonb_build_object('ok', true, 'version', v);
end $$;

-- Demolishing: no refund for the unlimited account (its bag is already full).
create or replace function public.house_demolish(p_user uuid, p_state jsonb, p_refund jsonb, p_version integer, p_key text default 'home') returns jsonb
language plpgsql security definer set search_path = public as $$
declare k text; have integer; v integer;
begin
  select version into have from home_house where user_id = p_user and house_key = p_key for update;
  if have is null then
    if p_version <> 0 then return jsonb_build_object('ok', false, 'reason', 'stale'); end if;
  elsif have <> p_version then
    return jsonb_build_object('ok', false, 'reason', 'stale');
  end if;
  if not has_unlimited_loot(p_user) then
    for k in select jsonb_object_keys(p_refund) loop
      insert into loot_bag (user_id, loot_id, qty) values (p_user, k, least(99, greatest(0, (p_refund ->> k)::integer)))
        on conflict (user_id, loot_id) do update set qty = least(99, loot_bag.qty + greatest(0, (p_refund ->> k)::integer));
    end loop;
  end if;
  v := coalesce(have, 0) + 1;
  insert into home_house (user_id, house_key, state, version) values (p_user, p_key, p_state, v)
    on conflict (user_id, house_key) do update set state = excluded.state, version = excluded.version, updated_at = now();
  return jsonb_build_object('ok', true, 'version', v);
end $$;

-- Loot picked up is not added on top of a full bag.
create or replace function public.add_loot(p_user uuid, p_loot jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare k text; v integer;
begin
  if has_unlimited_loot(p_user) then perform fill_loot_bag(p_user); return; end if;
  for k, v in select key, (value)::integer from jsonb_each_text(p_loot) loop
    if v > 0 then
      insert into loot_bag (user_id, loot_id, qty) values (p_user, k, v) on conflict (user_id, loot_id) do update set qty = loot_bag.qty + v;
    end if;
  end loop;
end $$;

-- and the bag is filled now
select public.fill_loot_bag(id) from auth.users where lower(email) = 'isaac.wiley99@gmail.com';
