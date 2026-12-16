-- Realm progress: which pre-plotted places have a finished picture (any traveller's), and the top contributors of one city.
-- Only place ids and character names leave the database, as with the other Proclaim functions.
create or replace function public.rendered_place_ids() returns table (place_id text)
language sql security definer set search_path = public stable as $$
  select r.place_id from renders r where r.status = 'ready' limit 100000
$$;

create or replace function public.top_contributors_metro(p_metro text, p_limit integer default 20) returns table (name text, n bigint)
language sql security definer set search_path = public stable as $$
  select p.character_name, count(*) from renders r join profiles p on p.user_id = r.discovered_by
  where r.status = 'ready' and r.metro_id = p_metro and p.character_name is not null
  group by p.character_name order by count(*) desc, p.character_name limit least(coalesce(p_limit, 20), 50)
$$;

grant execute on function public.rendered_place_ids(), public.top_contributors_metro(text, integer) to anon, authenticated;
