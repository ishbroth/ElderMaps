-- The Gazetteer renderer's queue: buying a neighbourhood that has no picture yet adds a job; a worker (_tools/render-worker.mjs) claims jobs one at a time, draws the picture (up to three tries,
-- each one checked), uploads it and marks the job done. A job that fails every try is held ('needs_look') and the buyer is refunded.
--   render_jobs     one row per neighbourhood waiting for, or being given, a picture (service role only: no policy lets anyone else read it)
--   claim_render_job()   takes the oldest queued job for the worker, atomically (two workers never take the same one)
--   refund_gazetteer()      gives a failed purchase back: the unlock row is removed and its cost returns to the buyer's balance

create table if not exists public.render_jobs (
  id bigint generated always as identity primary key,
  metro text not null,                 -- the city (metros-index id)
  hood_id text not null,               -- the neighbourhood's id in the city's list
  unlock_key text not null unique,     -- the key the purchase is kept under: '<metro>:<hood id>'
  requested_by uuid references auth.users (id) on delete set null,
  status text not null default 'queued' check (status in ('queued', 'working', 'done', 'needs_look', 'refunded')),
  attempt integer not null default 0,
  last_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.render_jobs enable row level security;   -- (no policies: the service role only)
create index if not exists render_jobs_queue on public.render_jobs (created_at) where status = 'queued';

create or replace function public.claim_render_job() returns public.render_jobs
language plpgsql security definer set search_path = public as $$
declare j public.render_jobs;
begin
  select * into j from render_jobs where status = 'queued' order by created_at for update skip locked limit 1;
  if not found then return null; end if;
  update render_jobs set status = 'working', attempt = 0, updated_at = now() where id = j.id returning * into j;
  return j;
end $$;
revoke all on function public.claim_render_job() from public, anon, authenticated;
grant execute on function public.claim_render_job() to service_role;

create or replace function public.refund_gazetteer(p_user uuid, p_unlock_key text) returns text
language plpgsql security definer set search_path = public as $$
declare c integer;
begin
  delete from metro_unlocks where user_id = p_user and metro_id = p_unlock_key returning cost into c;
  if not found then return 'none'; end if;
  update credits set balance = balance + c, updated_at = now() where user_id = p_user;
  return 'refunded';
end $$;
revoke all on function public.refund_gazetteer(uuid, text) from public, anon, authenticated;
grant execute on function public.refund_gazetteer(uuid, text) to service_role;
