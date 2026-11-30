-- The Shivering Isles house style, once called "ayleid" by mistake, is Oblivion (the real Ayleid style is the white-stone and gold of old Cyrodiil).
update public.house_styles set style_id = 'oblivion' where style_id = 'ayleid' and not exists (select 1 from public.house_styles h2 where h2.user_id = house_styles.user_id and h2.style_id = 'oblivion');
delete from public.house_styles where style_id = 'ayleid';
update public.home_house set state = replace(state::text, '"ayleid"', '"oblivion"')::jsonb where state::text like '%"ayleid"%';
