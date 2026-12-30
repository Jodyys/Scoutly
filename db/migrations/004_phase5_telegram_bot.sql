-- Scoutly Phase 5: Two-Way Telegram Bot Idempotent Event Log

create table if not exists public.telegram_events (
  id uuid primary key default gen_random_uuid(),
  update_id bigint not null unique,
  callback_query_id text,
  chat_id text not null check (char_length(chat_id) <= 64),
  event_type text not null check (event_type in ('command', 'callback', 'ignored')),
  command_or_action text not null default '' check (char_length(command_or_action) <= 120),
  status text not null default 'ok' check (status in ('ok', 'unauthorized', 'error')),
  created_at timestamptz not null default now()
);

create index if not exists telegram_events_recent on public.telegram_events (created_at desc);
