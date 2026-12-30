create table public.telegram_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  enabled boolean not null default false,
  minimum_score smallint not null default 70 check (minimum_score between 1 and 100)
);
alter table public.telegram_preferences enable row level security;
revoke all on public.telegram_preferences from public, anon, authenticated;
grant select, insert, update on public.telegram_preferences to authenticated;
create policy telegram_preferences_owner on public.telegram_preferences for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
