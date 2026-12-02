-- ElderMaps: experience for making things (weapons, rooms, furniture, each paid once), and the Enchanted fifth tier of the sword, the greatsword and the bow.
--   xp_awards       what has been paid already (one row per thing: each weapon tier once; each room or piece built, every time it is built, under the save's version), so the same award is never paid twice for one action
--   award_xp        pays a thing once: it adds the tenths of a point to the same pool the fights pay into (combat_xp), which the leaderboard and the page already add up
--   arsenal.tier    now 1 to 5 (5 is the Enchanted weapon)
--   arsenal.enchant the enchantment picked for an Enchanted weapon: fire, frost or shock (null until picked)

create table if not exists public.xp_awards (
  user_id uuid not null references auth.users (id) on delete cascade,
  key text not null,
  tenths integer not null,
  created_at timestamptz not null default now(),
  primary key (user_id, key)
);
alter table public.xp_awards enable row level security; -- no policies: only the server's own key reaches it

create or replace function public.award_xp(p_user uuid, p_key text, p_tenths integer) returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if p_tenths is null or p_tenths <= 0 then return 0; end if;
  insert into xp_awards (user_id, key, tenths) values (p_user, p_key, p_tenths) on conflict (user_id, key) do nothing;
  get diagnostics n = row_count;
  if n = 0 then return 0; end if;
  perform add_combat_xp(p_user, p_tenths);
  return p_tenths;
end $$;
revoke all on function public.award_xp(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.award_xp(uuid, text, integer) to service_role;

do $$
declare c text;
begin
  for c in select conname from pg_constraint where conrelid = 'public.arsenal'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%tier%' loop
    execute format('alter table public.arsenal drop constraint %I', c);
  end loop;
end $$;
alter table public.arsenal add constraint arsenal_tier_check check (tier between 1 and 5);
alter table public.arsenal add column if not exists enchant text check (enchant in ('fire', 'frost', 'shock'));
