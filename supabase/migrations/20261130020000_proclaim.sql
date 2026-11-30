-- The Proclaim tab: the leaderboard (by character name, which is why those names are kept clean), where a traveller stands, the places that have a picture (for the progress of each realm) and the top contributors of pictures.
-- Only a character name, points and a count of places leave the database: never an email, a serf number or an address.

create or replace function public.board_rows() returns table (uid uuid, name text, points numeric, places bigint, rank bigint)
language sql security definer set search_path = public stable as $$
  with t as (
    select p.user_id as uid, p.character_name as name,
      coalesce((select sum(d.points) from discoveries d where d.user_id = p.user_id), 0) + coalesce((select c.tenths from combat_xp c where c.user_id = p.user_id), 0) / 10.0 as points,
      (select count(*) from discoveries d where d.user_id = p.user_id) as places
    from profiles p where p.character_name is not null and char_length(p.character_name) > 1
  )
  select t.uid, t.name, floor(t.points)::numeric, t.places, row_number() over (order by t.points desc, t.places desc, t.name) from t
$$;

create or replace function public.board_top(p_limit integer default 100) returns table (rank bigint, name text, points numeric, places bigint, mine boolean)
language sql security definer set search_path = public stable as $$
  select b.rank, b.name, b.points, b.places, (b.uid = auth.uid()) from board_rows() b order by b.rank limit least(coalesce(p_limit, 100), 200)
$$;

create or replace function public.board_me() returns table (rank bigint, name text, points numeric, places bigint)
language sql security definer set search_path = public stable as $$
  select b.rank, b.name, b.points, b.places from board_rows() b where b.uid = auth.uid()
$$;

create or replace function public.render_spots() returns table (lat double precision, lng double precision)
language sql security definer set search_path = public stable as $$
  select r.lat, r.lng from renders r where r.status = 'ready' and r.lat is not null and r.lng is not null limit 60000
$$;

create or replace function public.top_contributors(p_limit integer default 50) returns table (name text, n bigint)
language sql security definer set search_path = public stable as $$
  select p.character_name, count(*) from renders r join profiles p on p.user_id = r.discovered_by
  where r.status = 'ready' and p.character_name is not null group by p.character_name order by count(*) desc, p.character_name limit least(coalesce(p_limit, 50), 100)
$$;

revoke all on function public.board_rows() from public, anon, authenticated;
grant execute on function public.board_top(integer), public.board_me(), public.render_spots(), public.top_contributors(integer) to anon, authenticated;
