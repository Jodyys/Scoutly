create table public.whatsapp_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  enabled boolean not null default false,
  phone text check (phone ~ '^[1-9][0-9]{7,14}$'),
  check (not enabled or phone is not null)
);
alter table public.whatsapp_preferences enable row level security;
revoke all on public.whatsapp_preferences from public, anon, authenticated;
grant select, insert, update, delete on public.whatsapp_preferences to authenticated;
create policy whatsapp_preferences_owner on public.whatsapp_preferences for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
