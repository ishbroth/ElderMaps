-- ElderMaps: AUTO-DISCOVER on or off is remembered for a signed-in traveller.
alter table public.profiles add column if not exists auto_discover boolean not null default false;
