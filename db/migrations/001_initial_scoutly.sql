-- Scoutly PostgreSQL 17 Initial Schema (Zero Supabase dependency)

-- 1. Core Auth & Sessions
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (char_length(btrim(email)) between 3 and 254),
  password_hash text not null,
  email_verified_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default clock_timestamp()
);

create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists sessions_user_expires on public.sessions (user_id, expires_at);

-- Shared trigger helper
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := greatest(clock_timestamp(), old.updated_at + interval '1 microsecond');
  return new;
end;
$$;

drop trigger if exists users_updated_at on public.users;
create trigger users_updated_at before update on public.users
  for each row execute function public.touch_updated_at();

-- 2. Candidate Profile
create table if not exists public.profiles (
  id uuid primary key references public.users(id) on delete cascade,
  full_name text not null check (char_length(btrim(full_name)) between 2 and 120),
  phone text check (char_length(phone) <= 32),
  city text check (char_length(city) <= 100),
  province text check (char_length(province) <= 100),
  linkedin_url text check (char_length(linkedin_url) <= 500),
  portfolio_url text check (char_length(portfolio_url) <= 500),
  summary text check (char_length(summary) <= 2000),
  experience_level text check (experience_level in ('fresh-graduate', 'experienced')),
  languages text[] not null default '{}' check (cardinality(languages) <= 30),
  certifications text[] not null default '{}' check (cardinality(certifications) <= 30),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default clock_timestamp()
);

create table if not exists public.educations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  institution text not null check (char_length(btrim(institution)) between 1 and 160),
  degree text check (char_length(degree) <= 80),
  major text check (char_length(major) <= 120),
  start_year integer check (start_year between 1900 and 2100),
  end_year integer check (end_year between 1900 and 2100),
  position integer not null default 0 check (position >= 0),
  created_at timestamptz not null default now(),
  check (end_year >= start_year)
);

create table if not exists public.experiences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  company text not null check (char_length(btrim(company)) between 1 and 160),
  job_title text not null check (char_length(btrim(job_title)) between 1 and 120),
  location text check (char_length(location) <= 100),
  start_date date,
  end_date date,
  is_current boolean not null default false,
  description text check (char_length(description) <= 1000),
  position integer not null default 0 check (position >= 0),
  created_at timestamptz not null default now(),
  check (end_date >= start_date),
  check (not is_current or end_date is null)
);

create table if not exists public.skills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  position integer not null default 0 check (position >= 0),
  created_at timestamptz not null default now()
);

create index if not exists educations_user_position on public.educations (user_id, position);
create index if not exists experiences_user_position on public.experiences (user_id, position);
create unique index if not exists skills_user_name on public.skills (user_id, lower(btrim(name)));

drop trigger if exists profile_updated_at on public.profiles;
create trigger profile_updated_at before update on public.profiles
  for each row execute function public.touch_updated_at();

create or replace function public.get_candidate_profile(p_user_id uuid) returns jsonb
language sql stable as $$
  select jsonb_build_object(
    'version', p.updated_at,
    'fullName', p.full_name,
    'phone', coalesce(p.phone, ''), 'city', coalesce(p.city, ''), 'province', coalesce(p.province, ''),
    'linkedinUrl', coalesce(p.linkedin_url, ''), 'portfolioUrl', coalesce(p.portfolio_url, ''),
    'summary', coalesce(p.summary, ''), 'experienceLevel', coalesce(p.experience_level, ''),
    'languages', array_to_string(p.languages, ', '), 'certifications', array_to_string(p.certifications, ', '),
    'skills', coalesce((select string_agg(s.name, ', ' order by s.position, s.id)
      from public.skills s where s.user_id = p.id), ''),
    'educations', coalesce((select jsonb_agg(jsonb_build_object(
      'institution', e.institution, 'degree', coalesce(e.degree, ''), 'major', coalesce(e.major, ''),
      'startYear', coalesce(e.start_year::text, ''), 'endYear', coalesce(e.end_year::text, '')
    ) order by e.position, e.id) from public.educations e where e.user_id = p.id), '[]'),
    'experiences', coalesce((select jsonb_agg(jsonb_build_object(
      'company', e.company, 'jobTitle', e.job_title, 'location', coalesce(e.location, ''),
      'startDate', coalesce(to_char(e.start_date, 'YYYY-MM-DD'), ''), 'endDate', coalesce(to_char(e.end_date, 'YYYY-MM-DD'), ''),
      'isCurrent', e.is_current, 'description', coalesce(e.description, '')
    ) order by e.position, e.id) from public.experiences e where e.user_id = p.id), '[]')
  ) from public.profiles p where p.id = p_user_id;
$$;

create or replace function public.save_candidate_profile(p_user_id uuid, p_profile jsonb, p_expected_version timestamptz) returns timestamptz
language plpgsql as $$
declare
  new_version timestamptz;
begin
  if p_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_expected_version is null then
    insert into public.profiles (id, full_name) values (p_user_id, p_profile->>'fullName')
      on conflict (id) do nothing returning updated_at into p_expected_version;
  end if;

  update public.profiles set
    full_name = p_profile->>'fullName',
    phone = nullif(p_profile->>'phone', ''), city = nullif(p_profile->>'city', ''), province = nullif(p_profile->>'province', ''),
    linkedin_url = nullif(p_profile->>'linkedinUrl', ''), portfolio_url = nullif(p_profile->>'portfolioUrl', ''),
    summary = nullif(p_profile->>'summary', ''), experience_level = nullif(p_profile->>'experienceLevel', ''),
    languages = array(select jsonb_array_elements_text(p_profile->'languages')),
    certifications = array(select jsonb_array_elements_text(p_profile->'certifications'))
  where id = p_user_id and updated_at = p_expected_version returning updated_at into new_version;

  if new_version is null then
    raise exception 'Profile version has changed' using errcode = '40001';
  end if;

  delete from public.educations where user_id = p_user_id;
  insert into public.educations (user_id, institution, degree, major, start_year, end_year, position)
    select p_user_id, item->>'institution', nullif(item->>'degree', ''), nullif(item->>'major', ''),
      nullif(item->>'startYear', '')::integer, nullif(item->>'endYear', '')::integer, ordinal - 1
    from jsonb_array_elements(p_profile->'educations') with ordinality as entries(item, ordinal);

  delete from public.experiences where user_id = p_user_id;
  insert into public.experiences (user_id, company, job_title, location, start_date, end_date, is_current, description, position)
    select p_user_id, item->>'company', item->>'jobTitle', nullif(item->>'location', ''),
      nullif(item->>'startDate', '')::date, nullif(item->>'endDate', '')::date, (item->>'isCurrent')::boolean,
      nullif(item->>'description', ''), ordinal - 1
    from jsonb_array_elements(p_profile->'experiences') with ordinality as entries(item, ordinal);

  delete from public.skills where user_id = p_user_id;
  insert into public.skills (user_id, name, position)
    select p_user_id, name, ordinal - 1
    from jsonb_array_elements_text(p_profile->'skills') with ordinality as entries(name, ordinal);

  return new_version;
end;
$$;

-- 3. Resume / CV Manager (Local Volume Storage)
create table if not exists public.resumes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  file_path text not null unique check (file_path ~ ('^' || user_id::text || '/[0-9a-f-]{36}\.pdf$')),
  file_name text not null check (char_length(file_name) between 5 and 180),
  file_size integer not null check (file_size between 6 and 3145728),
  mime_type text not null default 'application/pdf' check (mime_type = 'application/pdf'),
  label text not null check (char_length(btrim(label)) between 1 and 100),
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  uploaded_at timestamptz not null default now(),
  unique (user_id, id)
);
create index if not exists resumes_owner_uploaded on public.resumes (user_id, uploaded_at desc);
create unique index if not exists resumes_owner_default on public.resumes (user_id) where is_default;

create table if not exists public.resume_file_cleanup (
  user_id uuid not null references public.users(id) on delete cascade,
  file_path text primary key check (file_path ~ ('^' || user_id::text || '/[0-9a-f-]{36}\.pdf$'))
);

create or replace function public.queue_previous_resume_file() returns trigger
language plpgsql as $$
begin
  if tg_op = 'DELETE' or old.file_path is distinct from new.file_path then
    insert into public.resume_file_cleanup (user_id, file_path) values (old.user_id, old.file_path) on conflict do nothing;
  end if;
  return null;
end;
$$;

drop trigger if exists queue_previous_resume_file on public.resumes;
create trigger queue_previous_resume_file after update of file_path or delete on public.resumes
  for each row execute function public.queue_previous_resume_file();

create or replace function public.set_default_resume(p_user_id uuid, p_id uuid) returns void
language plpgsql as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 712));
  update public.resumes set is_default = false where user_id = p_user_id and is_default and id <> p_id;
  update public.resumes set is_default = true where user_id = p_user_id and id = p_id;
  if not found then raise exception 'Resume missing' using errcode = 'P0002'; end if;
end;
$$;

-- 4. Job Sources & Platform Policy
do $$ begin
  create type public.apply_policy as enum ('AUTO_APPLY_ALLOWED', 'ASSISTED_APPLY', 'MANUAL_ONLY', 'DISABLED');
exception when duplicate_object then null; end $$;

create table if not exists public.job_sources (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  kind text not null check (kind in ('rss', 'api', 'career_page', 'manual')),
  base_url text check (base_url is null or base_url ~ '^https?://'),
  policy public.apply_policy not null default 'ASSISTED_APPLY',
  enabled boolean not null default false,
  scan_interval_minutes integer not null default 60 check (scan_interval_minutes between 5 and 1440),
  last_scanned_at timestamptz,
  last_status text check (last_status in ('ok', 'error', 'rate_limited')),
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default clock_timestamp(),
  unique (user_id, name)
);

drop trigger if exists job_sources_updated_at on public.job_sources;
create trigger job_sources_updated_at before update on public.job_sources
  for each row execute function public.touch_updated_at();

-- 5. Jobs & Deduplication
create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  source_id uuid references public.job_sources(id) on delete set null,
  source_job_id text check (char_length(source_job_id) <= 200),
  title text check (char_length(btrim(title)) between 1 and 160),
  company text check (char_length(btrim(company)) between 1 and 160),
  location text check (char_length(btrim(location)) between 1 and 140),
  source_name text not null check (char_length(source_name) between 1 and 253),
  source_url text check (octet_length(source_url) <= 2000 and source_url ~ '^https?://'),
  description text check (char_length(description) <= 20000),
  requirements text[] not null default '{}',
  skills text[] not null default '{}',
  employment_type text check (employment_type in ('full-time', 'part-time', 'contract', 'internship')),
  work_mode text check (work_mode in ('remote', 'hybrid', 'on-site')),
  salary_min bigint check (salary_min between 0 and 999999999999),
  salary_max bigint check (salary_max between 0 and 999999999999),
  salary_currency text check (char_length(salary_currency) <= 10),
  experience_requirement text check (experience_requirement in ('fresh-graduate', 'entry-level', 'mid-level', 'senior', 'any')),
  date_posted date,
  date_found date not null default current_date,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  notes text check (char_length(notes) <= 5000),
  is_saved boolean not null default false,
  is_skipped boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default clock_timestamp(),
  unique (user_id, id),
  check (title is not null or source_url is not null),
  check (salary_min <= salary_max)
);

create index if not exists jobs_owner_recent on public.jobs (user_id, created_at desc, id desc);
create index if not exists jobs_owner_saved_recent on public.jobs (user_id, created_at desc, id desc) where is_saved;
create unique index if not exists jobs_owner_url on public.jobs (user_id, source_url) where source_url is not null;
create unique index if not exists jobs_owner_source_external on public.jobs (user_id, source_id, source_job_id) where source_id is not null and source_job_id is not null;
create unique index if not exists jobs_owner_company_title_location on public.jobs (
  user_id,
  lower(btrim(regexp_replace(company, '[[:space:]]+', ' ', 'g'))),
  lower(btrim(regexp_replace(title, '[[:space:]]+', ' ', 'g'))),
  lower(btrim(regexp_replace(coalesce(location, ''), '[[:space:]]+', ' ', 'g')))
) where company is not null and title is not null;

drop trigger if exists jobs_updated_at on public.jobs;
create trigger jobs_updated_at before update on public.jobs
  for each row execute function public.touch_updated_at();

create or replace function public.search_job_inbox(
  p_user_id uuid,
  p_query text, p_location text, p_work_mode text, p_employment_type text,
  p_experience text, p_salary_min bigint, p_salary_max bigint, p_saved boolean
) returns setof public.jobs
language sql stable as $$
  select j.* from public.jobs j
  where j.user_id = p_user_id
    and (not p_saved or j.is_saved)
    and (p_query is null or strpos(lower(concat_ws(' ', j.title, j.company, j.description, j.source_name)), lower(p_query)) > 0)
    and (p_location is null or strpos(lower(j.location), lower(p_location)) > 0)
    and (p_work_mode is null or j.work_mode = p_work_mode)
    and (p_employment_type is null or j.employment_type = p_employment_type)
    and (p_experience is null or j.experience_requirement = p_experience)
    and (p_salary_min is null or coalesce(j.salary_max, j.salary_min) >= p_salary_min)
    and (p_salary_max is null or coalesce(j.salary_min, j.salary_max) <= p_salary_max);
$$;

-- 6. Job Preferences & Application Tracker
create table if not exists public.job_preferences (
  user_id uuid primary key references public.users(id) on delete cascade,
  keywords text[] not null default '{}' check (cardinality(keywords) <= 30),
  required_keywords text[] not null default '{}' check (cardinality(required_keywords) <= 30),
  excluded_keywords text[] not null default '{}' check (cardinality(excluded_keywords) <= 30),
  locations text[] not null default '{}' check (cardinality(locations) <= 30),
  work_modes text[] not null default '{}' check (work_modes <@ array['remote','hybrid','on-site']),
  employment_types text[] not null default '{}' check (employment_types <@ array['full-time','part-time','contract','internship']),
  min_salary bigint check (min_salary between 0 and 999999999999),
  max_salary bigint check (max_salary between 0 and 999999999999),
  experience_level text check (experience_level in ('fresh-graduate','entry-level','mid-level','senior')),
  weight_skills smallint not null default 40 check (weight_skills between 0 and 100),
  weight_title smallint not null default 25 check (weight_title between 0 and 100),
  weight_experience smallint not null default 15 check (weight_experience between 0 and 100),
  weight_location smallint not null default 10 check (weight_location between 0 and 100),
  weight_education smallint not null default 10 check (weight_education between 0 and 100),
  updated_at timestamptz not null default clock_timestamp(),
  check (min_salary <= max_salary)
);

drop trigger if exists preferences_updated_at on public.job_preferences;
create trigger preferences_updated_at before update on public.job_preferences
  for each row execute function public.touch_updated_at();

do $$ begin
  create type public.application_status as enum ('saved','ready','applied','interview','rejected','offer','accepted','withdrawn');
exception when duplicate_object then null; end $$;

create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  job_id uuid not null,
  resume_id uuid,
  status public.application_status not null default 'saved',
  applied_at date,
  follow_up_at date,
  notes text check (char_length(notes) <= 5000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default clock_timestamp(),
  unique (user_id, id),
  unique (user_id, job_id),
  constraint applications_owned_job foreign key (user_id, job_id) references public.jobs (user_id, id) deferrable initially deferred,
  constraint applications_owned_resume foreign key (user_id, resume_id) references public.resumes (user_id, id) on delete set null (resume_id)
);
create index if not exists applications_owner_status on public.applications (user_id, status);
create index if not exists applications_owner_followup on public.applications (user_id, follow_up_at) where follow_up_at is not null;
create index if not exists applications_owner_recent on public.applications (user_id, updated_at desc, id desc);
create index if not exists applications_owner_resume on public.applications (user_id, resume_id) where resume_id is not null;

create table if not exists public.application_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  application_id uuid not null,
  old_status public.application_status,
  new_status public.application_status not null,
  created_at timestamptz not null default clock_timestamp(),
  foreign key (user_id, application_id) references public.applications (user_id, id) on delete cascade
);
create index if not exists application_events_owner_recent on public.application_events (user_id, created_at desc, id desc);
create index if not exists application_events_by_application on public.application_events (user_id, application_id, created_at desc);

drop trigger if exists applications_updated_at on public.applications;
create trigger applications_updated_at before update on public.applications
  for each row execute function public.touch_updated_at();

create or replace function public.record_application_status() returns trigger
language plpgsql as $$
begin
  if tg_op = 'UPDATE' and old.status is not distinct from new.status then return null; end if;
  insert into public.application_events (user_id, application_id, old_status, new_status)
    values (new.user_id, new.id, case when tg_op = 'UPDATE' then old.status end, new.status);
  return null;
end;
$$;

drop trigger if exists record_application_status on public.applications;
create trigger record_application_status after insert or update of status on public.applications
  for each row execute function public.record_application_status();

create or replace function public.search_applications(p_user_id uuid, p_query text, p_status public.application_status, p_from date, p_to date)
returns table (id uuid, job_id uuid, title text, company text, status public.application_status, applied_at date, follow_up_at date, updated_at timestamptz)
language sql stable as $$
  select a.id, a.job_id, j.title, j.company, a.status, a.applied_at, a.follow_up_at, a.updated_at
  from public.applications a join public.jobs j on (j.user_id, j.id) = (a.user_id, a.job_id)
  where a.user_id = p_user_id
    and (p_query is null or strpos(lower(concat_ws(' ', j.title, j.company)), lower(p_query)) > 0)
    and (p_status is null or a.status = p_status)
    and (p_from is null or a.applied_at >= p_from)
    and (p_to is null or a.applied_at <= p_to);
$$;

create or replace function public.application_dashboard(p_user_id uuid, p_due date) returns jsonb
language sql stable as $$
  select jsonb_build_object(
    'ready', count(*) filter (where status = 'ready'),
    'applied', count(*) filter (where status = 'applied'),
    'interview', count(*) filter (where status = 'interview'),
    'offers', count(*) filter (where status in ('offer', 'accepted')),
    'followups', coalesce((select jsonb_agg(to_jsonb(entry) order by entry.follow_up_at, entry.id) from (
      select a.id, j.title, j.company, a.follow_up_at from public.applications a
      join public.jobs j on (j.user_id, j.id) = (a.user_id, a.job_id)
      where a.user_id = p_user_id and a.follow_up_at <= p_due and a.status not in ('rejected','accepted','withdrawn')
      order by a.follow_up_at, a.id limit 5
    ) entry), '[]'),
    'recent', coalesce((select jsonb_agg(to_jsonb(entry) order by entry.created_at desc, entry.id desc) from (
      select e.id, e.application_id, j.title, e.new_status, e.created_at from public.application_events e
      join public.applications a on (a.user_id, a.id) = (e.user_id, e.application_id)
      join public.jobs j on (j.user_id, j.id) = (a.user_id, a.job_id)
      where e.user_id = p_user_id order by e.created_at desc, e.id desc limit 5
    ) entry), '[]')
  ) from public.applications where user_id = p_user_id;
$$;

-- 7. Notification Preferences & Observability
create table if not exists public.whatsapp_preferences (
  user_id uuid primary key references public.users(id) on delete cascade,
  enabled boolean not null default false,
  phone text check (phone ~ '^[1-9][0-9]{7,14}$'),
  check (not enabled or phone is not null)
);

create table if not exists public.telegram_preferences (
  user_id uuid primary key references public.users(id) on delete cascade,
  enabled boolean not null default false,
  minimum_score smallint not null default 70 check (minimum_score between 1 and 100)
);

create table if not exists public.system_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users(id) on delete set null,
  category text not null check (char_length(category) between 1 and 60),
  level text not null default 'info' check (level in ('info', 'warn', 'error')),
  message text not null,
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists system_events_recent on public.system_events (created_at desc);
