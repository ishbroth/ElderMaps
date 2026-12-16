-- The Gazetteer's rendered neighbourhoods (map tiles) are kept in a public bucket, read by anyone, written only with the project's own key.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('gazetteer', 'gazetteer', true, 5242880, array['image/webp', 'image/png', 'application/json'])
on conflict (id) do update set public = true;
