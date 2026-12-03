-- The board of the alchemist: three ways to pay for a health potion and three for a shout, each bought once until the board changes (every four hours).
create table if not exists public.trade_purchases (
  user_id uuid not null references auth.users (id) on delete cascade,
  item text not null,
  trade_id text not null,
  window_no bigint not null,
  primary key (user_id, item, trade_id, window_no)
);
alter table public.trade_purchases enable row level security;
drop policy if exists "own trade purchases" on public.trade_purchases;
create policy "own trade purchases" on public.trade_purchases for select to authenticated using (user_id = auth.uid());
