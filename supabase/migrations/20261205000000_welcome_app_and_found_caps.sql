-- 1. The welcome gift (500 septims = 5 credits) works the way WastelandMaps' does: it is given in the phone APP only (the server checks the request came from the app), once per EMAIL (gmail dots and
--    +tags do not make a new one; only a hash is kept), once per DEVICE (an id that survives reinstalling), and it is given back with the account if it was never touched. It used to be given by a trigger
--    the moment a home was saved, on the website too; that trigger is gone. Everyone who already had the gift is on the lists.
-- 2. Caps found in the loot: see grant_found_caps below.

drop trigger if exists welcome_bonus on public.user_home;

create table if not exists public.welcome_bonus (user_id uuid primary key references auth.users (id) on delete cascade, created_at timestamptz not null default now());
alter table public.welcome_bonus enable row level security; -- no policies: only the server touches it
create table if not exists public.welcome_bonus_emails (email_hash text primary key, created_at timestamptz not null default now());
alter table public.welcome_bonus_emails enable row level security;
create table if not exists public.welcome_bonus_devices (device_hash text primary key, granted_to uuid, created_at timestamptz not null default now());
alter table public.welcome_bonus_devices enable row level security;

create or replace function public.welcome_email_hash(p_email text) returns text
language sql immutable as $$
  select encode(sha256(convert_to(
    case when split_part(lower(trim(p_email)), '@', 2) in ('gmail.com', 'googlemail.com')
      then replace(split_part(split_part(lower(trim(p_email)), '@', 1), '+', 1), '.', '') || '@gmail.com'
      else split_part(split_part(lower(trim(p_email)), '@', 1), '+', 1) || '@' || split_part(lower(trim(p_email)), '@', 2)
    end, 'UTF8')), 'hex')
$$;

-- everyone who has had the gift already
insert into public.welcome_bonus (user_id) select user_id from public.bonus_given on conflict do nothing;
insert into public.welcome_bonus_emails (email_hash)
select public.welcome_email_hash(u.email) from public.bonus_given b join auth.users u on u.id = b.user_id where u.email is not null on conflict do nothing;

-- Has this person (or this email, from an account deleted before) had the gift?
create or replace function public.welcome_bonus_taken(p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from welcome_bonus where user_id = p_user)
      or exists (select 1 from auth.users u join welcome_bonus_emails e on e.email_hash = public.welcome_email_hash(u.email) where u.id = p_user)
$$;

-- Gives the gift: the device and the email are each claimed with an insert whose result is checked, so two requests at once cannot both be paid.
create or replace function public.grant_welcome_bonus(p_user uuid, p_amount integer, p_device text default null) returns boolean
language plpgsql security definer set search_path = public as $$
declare mail text; dh text; eh text;
begin
  if p_device is null then return false; end if;
  select email into mail from auth.users where id = p_user;
  if mail is null then return false; end if;
  dh := encode(sha256(convert_to(p_device, 'UTF8')), 'hex');
  eh := public.welcome_email_hash(mail);
  insert into welcome_bonus_devices (device_hash, granted_to) values (dh, p_user) on conflict do nothing;
  if not found then insert into welcome_bonus (user_id) values (p_user) on conflict do nothing; return false; end if;
  insert into welcome_bonus_emails (email_hash) values (eh) on conflict do nothing;
  if not found then
    delete from welcome_bonus_devices where device_hash = dh and granted_to = p_user;
    insert into welcome_bonus (user_id) values (p_user) on conflict do nothing;
    return false;
  end if;
  insert into welcome_bonus (user_id) values (p_user) on conflict do nothing;
  insert into credits (user_id, balance) values (p_user, p_amount)
    on conflict (user_id) do update set balance = credits.balance + p_amount, updated_at = now();
  return true;
end $$;

-- Called just before an account is deleted: if the gift is untouched (nothing bought, nothing unlocked, no level reward, the balance exactly the gift) the email and device are released.
create or replace function public.release_welcome_bonus_if_untouched(p_user uuid, p_amount integer default 5) returns boolean
language plpgsql security definer set search_path = public as $$
declare mail text; untouched boolean;
begin
  select email into mail from auth.users where id = p_user;
  untouched := coalesce((select balance from credits where user_id = p_user), 0) = p_amount
    and exists (select 1 from welcome_bonus where user_id = p_user)
    and not exists (select 1 from credit_purchases where user_id = p_user)
    and not exists (select 1 from unlocks where user_id = p_user);
  if untouched and mail is not null then
    delete from welcome_bonus_emails where email_hash = public.welcome_email_hash(mail);
    delete from welcome_bonus_devices where granted_to = p_user;
  else
    update welcome_bonus_devices set granted_to = null where granted_to = p_user;
  end if;
  return untouched;
end $$;

-- ---- septims found in the loot
-- A few septims are sometimes found with the loot of a cleared place (decided on the server; the amounts are small and by the place's worth). The balance is in whole credits (100 septims each), so the
-- loose septims below a hundred are kept beside it and roll over into a credit when they reach a hundred.
alter table public.credits add column if not exists loose integer not null default 0 check (loose >= 0 and loose < 100);

create or replace function public.grant_found_caps(p_user uuid, p_caps integer) returns integer
language plpgsql security definer set search_path = public as $$
declare total integer;
begin
  if p_caps is null or p_caps <= 0 then return 0; end if;
  insert into credits (user_id, balance, loose) values (p_user, p_caps / 100, p_caps % 100)
    on conflict (user_id) do update set
      balance = credits.balance + (credits.loose + p_caps) / 100,
      loose = (credits.loose + p_caps) % 100,
      updated_at = now();
  return p_caps;
end $$;

revoke all on function public.grant_welcome_bonus(uuid, integer, text) from public, anon, authenticated;
grant execute on function public.grant_welcome_bonus(uuid, integer, text) to service_role;
revoke all on function public.welcome_bonus_taken(uuid) from public, anon, authenticated;
grant execute on function public.welcome_bonus_taken(uuid) to service_role;
revoke all on function public.release_welcome_bonus_if_untouched(uuid, integer) from public, anon, authenticated;
grant execute on function public.release_welcome_bonus_if_untouched(uuid, integer) to service_role;
revoke all on function public.grant_found_caps(uuid, integer) from public, anon, authenticated;
grant execute on function public.grant_found_caps(uuid, integer) to service_role;

