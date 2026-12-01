-- The building outlines of map tiles (see the building-tile function): a public bucket, so a tile is read once from OpenStreetMap and then served to everyone from the cache.
insert into storage.buckets (id, name, public) values ('bldg', 'bldg', true) on conflict (id) do update set public = true;
