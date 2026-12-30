-- Scoutly Phase 4: Application Prep Documents & Platform Policy Engine

create table if not exists public.application_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  job_id uuid not null references public.jobs(id) on delete cascade,
  doc_type text not null check (doc_type in ('tailored_cv', 'cover_letter')),
  title text not null check (char_length(title) <= 200),
  content_markdown text not null check (char_length(content_markdown) <= 40000),
  highlights text[] not null default '{}',
  tailoring_notes text not null default '' check (char_length(tailoring_notes) <= 2000),
  model_used text not null check (char_length(model_used) <= 120),
  prompt_version text not null default 'v1' check (char_length(prompt_version) <= 40),
  fallback_used boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default clock_timestamp(),
  unique (user_id, job_id, doc_type)
);

create index if not exists application_documents_user_job on public.application_documents (user_id, job_id, updated_at desc);

drop trigger if exists application_documents_updated_at on public.application_documents;
create trigger application_documents_updated_at before update on public.application_documents
  for each row execute function public.touch_updated_at();

create table if not exists public.platform_policies (
  id uuid primary key default gen_random_uuid(),
  domain text not null unique check (char_length(domain) between 3 and 160),
  policy text not null check (policy in ('AUTO_APPLY_ALLOWED', 'ASSISTED_APPLY', 'MANUAL_ONLY', 'DISABLED')),
  requires_user_review boolean not null default true,
  notes text not null default '' check (char_length(notes) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default clock_timestamp()
);

drop trigger if exists platform_policies_updated_at on public.platform_policies;
create trigger platform_policies_updated_at before update on public.platform_policies
  for each row execute function public.touch_updated_at();

insert into public.platform_policies (domain, policy, requires_user_review, notes) values
  ('linkedin.com', 'MANUAL_ONLY', true, 'Gunakan dokumen yang disiapkan Scoutly lalu kirim lamaran secara manual di LinkedIn.'),
  ('glints.com', 'MANUAL_ONLY', true, 'Siapkan CV & surat lamaran di Scoutly, lalu ajukan secara manual di Glints.'),
  ('jobstreet.com', 'MANUAL_ONLY', true, 'Kirim lamaran secara manual di JobStreet menggunakan dokumen hasil persiapan Scoutly.'),
  ('kalibrr.com', 'MANUAL_ONLY', true, 'Kirim lamaran secara manual di Kalibrr.'),
  ('remotive.com', 'ASSISTED_APPLY', true, 'Buka tautan sumber untuk mengisi lamaran dengan bantuan dokumen terarah.'),
  ('arbeitnow.com', 'ASSISTED_APPLY', true, 'Buka tautan sumber untuk mengajukan lamaran dengan review manual.'),
  ('remoteok.com', 'ASSISTED_APPLY', true, 'Buka tautan sumber untuk mengajukan lamaran dengan review manual.')
on conflict (domain) do nothing;
