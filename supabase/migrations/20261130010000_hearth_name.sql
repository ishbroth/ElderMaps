-- The name a traveller gives their hearthstile (only they see it), and a guard on the character name, which shows on the leaderboard.
alter table public.user_home add column if not exists hearth_name text;
alter table public.user_home drop constraint if exists user_home_hearth_name_len;
alter table public.user_home add constraint user_home_hearth_name_len check (hearth_name is null or char_length(hearth_name) <= 40);

create or replace function public.name_is_clean(n text) returns boolean language plpgsql immutable as $$
declare
  s text;
  w text;
  longs text[] := array['fuck','shit','cunt','bitch','cock','dick','pussy','whore','slut','bastard','asshole','arsehole','wank','twat','nigg','fagg','retard','rapist','nazi','hitler','kike','chink','tranny','jizz','penis','vagina','porn','molest'];
  shorts text[] := array['spic','gook','coon','paki','dyke','cum','tits','anus','pedo'];
begin
  s := translate(lower(coalesce(n, '')), '0134578@$!+', 'oieasbtasit');
  foreach w in array longs loop
    if regexp_replace(s, '[^a-z]', '', 'g') like '%' || w || '%' then return false; end if;
  end loop;
  foreach w in array shorts loop
    if exists (select 1 from regexp_split_to_table(s, '[^a-z]+') t where t = w or t = w || 's') then return false; end if;
  end loop;
  return true;
end $$;

create or replace function public.check_character_name() returns trigger language plpgsql as $$
begin
  if new.character_name is not null and not public.name_is_clean(new.character_name) then
    raise exception 'foul_name' using errcode = '22023';
  end if;
  return new;
end $$;

drop trigger if exists profiles_clean_name on public.profiles;
create trigger profiles_clean_name before insert or update of character_name on public.profiles for each row execute function public.check_character_name();
