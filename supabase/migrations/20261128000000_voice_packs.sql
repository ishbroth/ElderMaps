-- ElderMaps: the voice pack for the road's guide (one purchase, every race's voice), at the price of a Town Legend (44 credits, 4,400 septims).

create table if not exists public.voice_unlocks (
  user_id uuid not null references auth.users (id) on delete cascade,
  voice_id text not null,
  cost integer not null default 44,
  created_at timestamptz not null default now(),
  primary key (user_id, voice_id)
);
alter table public.voice_unlocks enable row level security;
drop policy if exists "own voices" on public.voice_unlocks;
create policy "own voices" on public.voice_unlocks for select to authenticated using (user_id = auth.uid());

-- Buys a voice pack: 'already' (nothing charged), 'spent', or 'no_credits'. One atomic step.
create or replace function public.unlock_voice(p_user uuid, p_voice text, p_cost integer) returns text
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from voice_unlocks where user_id = p_user and voice_id = p_voice) then return 'already'; end if;
  update credits set balance = balance - p_cost, updated_at = now() where user_id = p_user and balance >= p_cost;
  if not found then return 'no_credits'; end if;
  insert into voice_unlocks (user_id, voice_id, cost) values (p_user, p_voice, p_cost) on conflict do nothing;
  return 'spent';
end $$;
revoke all on function public.unlock_voice(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.unlock_voice(uuid, text, integer) to service_role;
