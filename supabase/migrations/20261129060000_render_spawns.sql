-- The spawn tags of a render: where the enemies come from in its picture, looked for once when the picture is made (see _shared/spawnVision.ts).
alter table public.renders add column if not exists spawns jsonb;
