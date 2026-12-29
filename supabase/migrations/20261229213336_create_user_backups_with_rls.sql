-- Low Volume Tracker: one private backup row per authenticated user.
-- Row Level Security prevents users from reading or changing another account's backup.
create table if not exists public.user_backups (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null,
  schema_version integer not null default 1 check (schema_version >= 1),
  revision bigint not null default 1 check (revision >= 1),
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
alter table public.user_backups enable row level security;
drop policy if exists "Users can read their own backup" on public.user_backups;
drop policy if exists "Users can create their own backup" on public.user_backups;
drop policy if exists "Users can update their own backup" on public.user_backups;
drop policy if exists "Users can delete their own backup" on public.user_backups;
create policy "Users can read their own backup"
  on public.user_backups for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users can create their own backup"
  on public.user_backups for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users can update their own backup"
  on public.user_backups for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can delete their own backup"
  on public.user_backups for delete to authenticated using ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.user_backups to authenticated;
revoke all on public.user_backups from anon;
