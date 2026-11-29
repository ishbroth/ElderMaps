-- ElderMaps: a piece of loot a traveller is short of can be paid for in septims, 400 each (4 credits), when they agree to it. take_loot takes what is asked from the bag and, only when p_pay_short is true,
-- covers every missing piece with credits; otherwise it does nothing and answers 'loot' if the bag is short.
create or replace function public.take_loot(p_user uuid, p_cost jsonb, p_pay_short boolean default false) returns text
language plpgsql security definer set search_path = public as $$
declare k text; v integer; h integer; short integer := 0;
begin
  if has_unlimited_loot(p_user) then perform fill_loot_bag(p_user); return 'ok'; end if;
  for k, v in select key, (value)::integer from jsonb_each_text(coalesce(p_cost, '{}'::jsonb)) loop
    select qty into h from loot_bag where user_id = p_user and loot_id = k for update;
    short := short + greatest(0, v - coalesce(h, 0));
  end loop;
  if short > 0 then
    if not p_pay_short then return 'loot'; end if;
    update credits set balance = balance - 4 * short, updated_at = now() where user_id = p_user and balance >= 4 * short;
    if not found then return 'no_credits'; end if;
  end if;
  for k, v in select key, (value)::integer from jsonb_each_text(coalesce(p_cost, '{}'::jsonb)) loop
    update loot_bag set qty = qty - least(qty, v) where user_id = p_user and loot_id = k;
  end loop;
  return 'ok';
end $$;
revoke all on function public.take_loot(uuid, jsonb, boolean) from public, anon, authenticated;
grant execute on function public.take_loot(uuid, jsonb, boolean) to service_role;

create or replace function public.spend_loot(p_user uuid, p_cost jsonb, p_herbs integer, p_herb_ids text[], p_pay_short boolean default false) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  return public.take_loot(p_user, p_cost, p_pay_short) = 'ok';
end $$;
revoke all on function public.spend_loot(uuid, jsonb, integer, text[], boolean) from public, anon, authenticated;
grant execute on function public.spend_loot(uuid, jsonb, integer, text[], boolean) to service_role;

create or replace function public.house_commit(p_user uuid, p_state jsonb, p_cost jsonb, p_version integer, p_key text default 'home', p_pay boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare have integer; v integer; took text;
begin
  select version into have from home_house where user_id = p_user and house_key = p_key for update;
  if have is null then
    if p_version <> 0 then return jsonb_build_object('ok', false, 'reason', 'stale'); end if;
  elsif have <> p_version then
    return jsonb_build_object('ok', false, 'reason', 'stale');
  end if;
  took := public.take_loot(p_user, p_cost, p_pay);
  if took <> 'ok' then return jsonb_build_object('ok', false, 'reason', 'loot'); end if;
  v := coalesce(have, 0) + 1;
  insert into home_house (user_id, house_key, state, version) values (p_user, p_key, p_state, v)
    on conflict (user_id, house_key) do update set state = excluded.state, version = excluded.version, updated_at = now();
  return jsonb_build_object('ok', true, 'version', v);
end $$;
revoke all on function public.house_commit(uuid, jsonb, jsonb, integer, text, boolean) from public, anon, authenticated;
grant execute on function public.house_commit(uuid, jsonb, jsonb, integer, text, boolean) to service_role;
drop function if exists public.house_commit(uuid, jsonb, jsonb, integer, text); drop function if exists public.spend_loot(uuid, jsonb, integer, text[]);
