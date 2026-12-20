-- Hearth numbers are only a personal lock (four digits: many people share one); only the email is unique. Same rule as WastelandMaps (vault_numbers_not_unique).
do $$
declare c record;
begin
  for c in select con.conname, con.conrelid::regclass as tbl from pg_constraint con
           join pg_attribute a on a.attrelid = con.conrelid and a.attnum = any(con.conkey)
           where con.contype = 'u' and a.attname = 'hearth_number' and array_length(con.conkey, 1) = 1 loop
    execute format('alter table %s drop constraint %I', c.tbl, c.conname);
  end loop;
end $$;
drop index if exists public.user_home_hearth_number_key;
