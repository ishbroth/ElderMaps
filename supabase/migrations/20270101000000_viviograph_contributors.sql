-- Top contributors count Viviographs too: a finished order counts for whoever paid to have it drawn. A square that is wiped or refunded loses its order, and so leaves the count.
create or replace function public.top_contributors(p_limit integer default 50) returns table (name text, n bigint)
language sql security definer set search_path = public stable as $$
  select p.character_name, count(*) from (
    select r.discovered_by as uid from renders r where r.status = 'ready'
    union all
    select j.requested_by from render_jobs j where j.status = 'done'
  ) x join profiles p on p.user_id = x.uid
  where p.character_name is not null group by p.character_name order by count(*) desc, p.character_name limit least(coalesce(p_limit, 50), 100)
$$;

create or replace function public.top_contributors_metro(p_metro text, p_limit integer default 20) returns table (name text, n bigint)
language sql security definer set search_path = public stable as $$
  select p.character_name, count(*) from (
    select r.discovered_by as uid from renders r where r.status = 'ready' and r.metro_id = p_metro
    union all
    select j.requested_by from render_jobs j where j.status = 'done' and j.metro = p_metro
  ) x join profiles p on p.user_id = x.uid
  where p.character_name is not null group by p.character_name order by count(*) desc, p.character_name limit least(coalesce(p_limit, 20), 50)
$$;
