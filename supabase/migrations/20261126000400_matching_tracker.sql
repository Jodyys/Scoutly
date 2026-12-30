create table public.job_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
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

create type public.application_status as enum ('saved','ready','applied','interview','rejected','offer','accepted','withdrawn');

alter table public.jobs add constraint jobs_owned_id unique (user_id, id);
alter table public.resumes add constraint resumes_owned_id unique (user_id, id);

create table public.applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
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
create index applications_owner_status on public.applications (user_id, status);
create index applications_owner_followup on public.applications (user_id, follow_up_at) where follow_up_at is not null;
create index applications_owner_recent on public.applications (user_id, updated_at desc, id desc);
create index applications_owner_resume on public.applications (user_id, resume_id) where resume_id is not null;

create table public.application_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  application_id uuid not null,
  old_status public.application_status,
  new_status public.application_status not null,
  created_at timestamptz not null default clock_timestamp(),
  foreign key (user_id, application_id) references public.applications (user_id, id) on delete cascade
);
create index application_events_owner_recent on public.application_events (user_id, created_at desc, id desc);
create index application_events_by_application on public.application_events (user_id, application_id, created_at desc);

alter table public.job_preferences enable row level security;
alter table public.applications enable row level security;
alter table public.application_events enable row level security;
revoke all on public.job_preferences, public.applications, public.application_events from public, anon, authenticated;
grant select, insert, update, delete on public.job_preferences, public.applications to authenticated;
grant select on public.application_events to authenticated;
create policy preferences_owner on public.job_preferences for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy applications_owner on public.applications for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy application_events_owner on public.application_events for select to authenticated
  using (user_id = (select auth.uid()));

create trigger preferences_updated_at before update on public.job_preferences for each row execute function public.touch_updated_at();
create trigger applications_updated_at before update on public.applications for each row execute function public.touch_updated_at();

create function public.record_application_status() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and old.status is not distinct from new.status then return null; end if;
  insert into public.application_events (user_id, application_id, old_status, new_status)
    values (new.user_id, new.id, case when tg_op = 'UPDATE' then old.status end, new.status);
  return null;
end;
$$;
revoke all on function public.record_application_status() from public, anon, authenticated;
create trigger record_application_status after insert or update of status on public.applications
  for each row execute function public.record_application_status();

create function public.search_applications(p_query text, p_status public.application_status, p_from date, p_to date)
returns table (id uuid, job_id uuid, title text, company text, status public.application_status, applied_at date, follow_up_at date, updated_at timestamptz)
language sql stable security invoker set search_path = '' as $$
  select a.id, a.job_id, j.title, j.company, a.status, a.applied_at, a.follow_up_at, a.updated_at
  from public.applications a join public.jobs j on (j.user_id, j.id) = (a.user_id, a.job_id)
  where a.user_id = (select auth.uid())
    and (p_query is null or strpos(lower(concat_ws(' ', j.title, j.company)), lower(p_query)) > 0)
    and (p_status is null or a.status = p_status)
    and (p_from is null or a.applied_at >= p_from)
    and (p_to is null or a.applied_at <= p_to);
$$;
revoke all on function public.search_applications(text, public.application_status, date, date) from public, anon, authenticated;
grant execute on function public.search_applications(text, public.application_status, date, date) to authenticated;

create function public.application_dashboard(p_due date) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'ready', count(*) filter (where status = 'ready'),
    'applied', count(*) filter (where status = 'applied'),
    'interview', count(*) filter (where status = 'interview'),
    'offers', count(*) filter (where status in ('offer', 'accepted')),
    'followups', coalesce((select jsonb_agg(to_jsonb(entry) order by entry.follow_up_at, entry.id) from (
      select a.id, j.title, j.company, a.follow_up_at from public.applications a
      join public.jobs j on (j.user_id, j.id) = (a.user_id, a.job_id)
      where a.user_id = (select auth.uid()) and a.follow_up_at <= p_due and a.status not in ('rejected','accepted','withdrawn')
      order by a.follow_up_at, a.id limit 5
    ) entry), '[]'),
    'recent', coalesce((select jsonb_agg(to_jsonb(entry) order by entry.created_at desc, entry.id desc) from (
      select e.id, e.application_id, j.title, e.new_status, e.created_at from public.application_events e
      join public.applications a on (a.user_id, a.id) = (e.user_id, e.application_id)
      join public.jobs j on (j.user_id, j.id) = (a.user_id, a.job_id)
      where e.user_id = (select auth.uid()) order by e.created_at desc, e.id desc limit 5
    ) entry), '[]')
  ) from public.applications where user_id = (select auth.uid());
$$;
revoke all on function public.application_dashboard(date) from public, anon, authenticated;
grant execute on function public.application_dashboard(date) to authenticated;
