-- ElderMaps: the herbs are three slots (herb_a, herb_b, herb_c), the same three in every region; only their names change with the region (in the page). The thirteen old herbs are folded into them.

create or replace function public.herb_slot_of(p_id text) returns text language sql immutable as $$
  select case
    when p_id in ('tundra_cotton','snowberry','nirnroot','moon_sugar') then 'herb_a'
    when p_id in ('canis_root','comberry','hist_sap','sand_lily') then 'herb_b'
    when p_id in ('blisterwort','ash_yam','glow_cap','tusk_thistle','dream_blossom') then 'herb_c'
    else p_id end
$$;

insert into loot_bag (user_id, loot_id, qty)
select user_id, public.herb_slot_of(loot_id), least(99, sum(qty)) from loot_bag
 where loot_id in ('tundra_cotton','snowberry','nirnroot','moon_sugar','canis_root','comberry','hist_sap','sand_lily','blisterwort','ash_yam','glow_cap','tusk_thistle','dream_blossom')
 group by user_id, public.herb_slot_of(loot_id)
on conflict (user_id, loot_id) do update set qty = least(99, loot_bag.qty + excluded.qty);
delete from loot_bag where loot_id in ('tundra_cotton','snowberry','nirnroot','moon_sugar','canis_root','comberry','hist_sap','sand_lily','blisterwort','ash_yam','glow_cap','tusk_thistle','dream_blossom');

-- loot paid later (held with a place) may still name an old herb: it goes into the slot
create or replace function public.add_loot(p_user uuid, p_loot jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare k text; v integer;
begin
  if has_unlimited_loot(p_user) then perform fill_loot_bag(p_user); return; end if;
  for k, v in select key, (value)::integer from jsonb_each_text(p_loot) loop
    if v > 0 then
      insert into loot_bag (user_id, loot_id, qty) values (p_user, public.herb_slot_of(k), v) on conflict (user_id, loot_id) do update set qty = loot_bag.qty + v;
    end if;
  end loop;
end $$;

create or replace function public.fill_loot_bag(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare k text;
begin
  foreach k in array array['wood','stone','leather','iron','dwarven','gold','ebony','herb_a','herb_b','herb_c'] loop
    insert into loot_bag (user_id, loot_id, qty) values (p_user, k, 9999) on conflict (user_id, loot_id) do update set qty = greatest(loot_bag.qty, 9999);
  end loop;
end $$;
select public.fill_loot_bag(id) from auth.users where lower(email) = 'isaac.wiley99@gmail.com';
delete from loot_bag where loot_id in ('tundra_cotton','snowberry','nirnroot','moon_sugar','canis_root','comberry','hist_sap','sand_lily','blisterwort','ash_yam','glow_cap','tusk_thistle','dream_blossom');
