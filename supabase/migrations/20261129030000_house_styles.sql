-- ElderMaps: the styles a house may be built in. A style is bought once (400 septims = 4 credits); the one free choice of a traveller whose home and shield are both imperial is a row with cost 0.
create table if not exists public.house_styles (
  user_id uuid not null references auth.users (id) on delete cascade,
  style_id text not null,
  cost integer not null default 4,
  created_at timestamptz not null default now(),
  primary key (user_id, style_id)
);
alter table public.house_styles enable row level security;
drop policy if exists "own styles" on public.house_styles;
create policy "own styles" on public.house_styles for select to authenticated using (user_id = auth.uid());

-- Buys a style: 'already' (nothing charged), 'spent', or 'no_credits'. One atomic step.
create or replace function public.unlock_style(p_user uuid, p_style text, p_cost integer) returns text
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from house_styles where user_id = p_user and style_id = p_style) then return 'already'; end if;
  if p_cost > 0 then
    update credits set balance = balance - p_cost, updated_at = now() where user_id = p_user and balance >= p_cost;
    if not found then return 'no_credits'; end if;
  end if;
  insert into house_styles (user_id, style_id, cost) values (p_user, p_style, p_cost) on conflict do nothing;
  return 'spent';
end $$;
revoke all on function public.unlock_style(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.unlock_style(uuid, text, integer) to service_role;
