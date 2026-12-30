create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text check (char_length(btrim(title)) between 1 and 160),
  company text check (char_length(btrim(company)) between 1 and 160),
  location text check (char_length(btrim(location)) between 1 and 140),
  source_name text not null check (char_length(source_name) between 1 and 253),
  source_url text check (octet_length(source_url) <= 2000 and source_url ~ '^https?://'),
  description text check (char_length(description) <= 20000),
  employment_type text check (employment_type in ('full-time', 'part-time', 'contract', 'internship')),
  work_mode text check (work_mode in ('remote', 'hybrid', 'on-site')),
  salary_min bigint check (salary_min between 0 and 999999999999),
  salary_max bigint check (salary_max between 0 and 999999999999),
  experience_requirement text check (experience_requirement in ('fresh-graduate', 'entry-level', 'mid-level', 'senior', 'any')),
  date_posted date,
  date_found date not null default current_date,
  notes text check (char_length(notes) <= 5000),
  is_saved boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default clock_timestamp(),
  check (title is not null or source_url is not null),
  check (salary_min <= salary_max)
);

create index jobs_owner_recent on public.jobs (user_id, created_at desc, id desc);
create index jobs_owner_saved_recent on public.jobs (user_id, created_at desc, id desc) where is_saved;
create unique index jobs_owner_url on public.jobs (user_id, source_url) where source_url is not null;
create unique index jobs_owner_company_title_location on public.jobs (
  user_id,
  lower(btrim(regexp_replace(company, '[[:space:]]+', ' ', 'g'))),
  lower(btrim(regexp_replace(title, '[[:space:]]+', ' ', 'g'))),
  lower(btrim(regexp_replace(coalesce(location, ''), '[[:space:]]+', ' ', 'g')))
) where company is not null and title is not null;

alter table public.jobs enable row level security;
revoke all on public.jobs from public, anon, authenticated;
grant select, insert, update, delete on public.jobs to authenticated;
create policy jobs_owner on public.jobs for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

alter function public.set_profile_updated_at() rename to touch_updated_at;
create trigger jobs_updated_at before update on public.jobs
  for each row execute function public.touch_updated_at();

create function public.search_job_inbox(
  p_query text, p_location text, p_work_mode text, p_employment_type text,
  p_experience text, p_salary_min bigint, p_salary_max bigint, p_saved boolean
) returns setof public.jobs
language sql stable security invoker set search_path = '' as $$
  select j.* from public.jobs j
  where j.user_id = (select auth.uid())
    and (not p_saved or j.is_saved)
    and (p_query is null or strpos(lower(concat_ws(' ', j.title, j.company, j.description, j.source_name)), lower(p_query)) > 0)
    and (p_location is null or strpos(lower(j.location), lower(p_location)) > 0)
    and (p_work_mode is null or j.work_mode = p_work_mode)
    and (p_employment_type is null or j.employment_type = p_employment_type)
    and (p_experience is null or j.experience_requirement = p_experience)
    and (p_salary_min is null or coalesce(j.salary_max, j.salary_min) >= p_salary_min)
    and (p_salary_max is null or coalesce(j.salary_min, j.salary_max) <= p_salary_max);
$$;

revoke all on function public.search_job_inbox(text, text, text, text, text, bigint, bigint, boolean) from public, anon, authenticated;
grant execute on function public.search_job_inbox(text, text, text, text, text, bigint, bigint, boolean) to authenticated;
