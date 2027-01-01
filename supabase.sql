-- Run once in the Supabase SQL editor. Each signed-in person gets one watchlist only they can touch.
create table public.watchlists (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  cards jsonb not null default '{}'::jsonb
    check (jsonb_typeof(cards) = 'object' and octet_length(cards::text) <= 30000)
);

alter table public.watchlists enable row level security;
revoke all on public.watchlists from anon, authenticated;
grant select, insert, update, delete on public.watchlists to authenticated;

create policy "Read own watchlist" on public.watchlists
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Create own watchlist" on public.watchlists
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Change own watchlist" on public.watchlists
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Delete own watchlist" on public.watchlists
  for delete to authenticated using ((select auth.uid()) = user_id);

-- "Delete my account" on the site. Removes only the caller; their watchlist goes with them.
create function public.delete_my_account() returns void
  language sql security definer set search_path = ''
  as $$ delete from auth.users where id = (select auth.uid()); $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- The daily price job calls this so the free project isn't paused for inactivity.
create function public.ping() returns integer language sql set search_path = '' as $$ select 1; $$;
grant execute on function public.ping() to anon;
