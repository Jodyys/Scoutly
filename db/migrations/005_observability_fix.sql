-- Scoutly Phase 6: Align system_events columns for collector & observability logs

alter table public.system_events
  alter column category set default 'system';

alter table public.system_events
  add column if not exists source text not null default 'system' check (char_length(source) between 1 and 60),
  add column if not exists event_type text not null default 'event' check (char_length(event_type) between 1 and 80);

create index if not exists system_events_user_source_recent on public.system_events (user_id, source, created_at desc);
