-- Scoutly Phase 3: AI Match Evaluations & LLM Gateway Audit Log

create table if not exists public.match_evaluations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  job_id uuid not null references public.jobs(id) on delete cascade,
  rule_score integer check (rule_score is null or rule_score between 0 and 100),
  ai_score integer not null check (ai_score between 0 and 100),
  verdict text not null check (verdict in ('strong_match', 'good_match', 'partial_match', 'weak_match')),
  summary text not null check (char_length(summary) <= 2000),
  strengths text[] not null default '{}',
  gaps text[] not null default '{}',
  recommended_actions text[] not null default '{}',
  model_used text not null check (char_length(model_used) <= 120),
  prompt_version text not null default 'v1' check (char_length(prompt_version) <= 40),
  fallback_used boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default clock_timestamp(),
  unique (user_id, job_id)
);

create index if not exists match_evaluations_user_recent on public.match_evaluations (user_id, updated_at desc);

drop trigger if exists match_evaluations_updated_at on public.match_evaluations;
create trigger match_evaluations_updated_at before update on public.match_evaluations
  for each row execute function public.touch_updated_at();

create table if not exists public.llm_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users(id) on delete set null,
  task_type text not null check (char_length(task_type) <= 60),
  model text not null check (char_length(model) <= 120),
  provider_url text not null check (char_length(provider_url) <= 255),
  status text not null check (status in ('ok', 'error', 'fallback')),
  latency_ms integer not null default 0 check (latency_ms >= 0),
  prompt_tokens integer,
  completion_tokens integer,
  error_message text check (error_message is null or char_length(error_message) <= 500),
  created_at timestamptz not null default now()
);

create index if not exists llm_requests_user_recent on public.llm_requests (user_id, created_at desc);
