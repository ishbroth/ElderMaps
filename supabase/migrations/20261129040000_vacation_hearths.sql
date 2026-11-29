-- ElderMaps: vacation hearths (the second, third and fourth houses), by the rules of the vacation vaults of WastelandMaps. A place discovered in person, glimpsed and purged, outside the home metro, can become a hearth once the home
-- house has twelve rooms; up to four; no two in one metro; it costs a random mix of loot. Each has a house of its own (home_house, with the place's id as its key).
create table if not exists public.vacation_hearths (
  user_id uuid not null references auth.users (id) on delete cascade,
  place_id text not null,
  name text not null,
  lat double precision not null,
  lng double precision not null,
  metro_id text,
  created_at timestamptz not null default now(),
  primary key (user_id, place_id)
);
alter table public.vacation_hearths enable row level security;
drop policy if exists "own hearths" on public.vacation_hearths;
create policy "own hearths" on public.vacation_hearths for select to authenticated using (user_id = auth.uid());
