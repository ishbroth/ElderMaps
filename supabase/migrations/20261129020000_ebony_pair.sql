-- ElderMaps: the Ebony Pair, a last craft for the one-handed weapon: both hands may hold the ebony one-handed weapon.
alter table public.pack add column if not exists pair boolean not null default false;
