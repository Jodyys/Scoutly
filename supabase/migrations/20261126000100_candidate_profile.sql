create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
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

create table public.educations (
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

create table public.experiences (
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

create table public.skills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  position integer not null default 0 check (position >= 0),
  created_at timestamptz not null default now()
);

create index educations_user_position on public.educations (user_id, position);
create index experiences_user_position on public.experiences (user_id, position);
create unique index skills_user_name on public.skills (user_id, lower(btrim(name)));

alter table public.profiles enable row level security;
alter table public.educations enable row level security;
alter table public.experiences enable row level security;
alter table public.skills enable row level security;

revoke all on public.profiles, public.educations, public.experiences, public.skills from public, anon, authenticated;
grant select, insert, update, delete on public.profiles, public.educations, public.experiences, public.skills to authenticated;

create policy profiles_owner on public.profiles for all to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy educations_owner on public.educations for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy experiences_owner on public.experiences for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy skills_owner on public.skills for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create function public.set_profile_updated_at() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  new.updated_at := greatest(clock_timestamp(), old.updated_at + interval '1 microsecond');
  return new;
end;
$$;

revoke all on function public.set_profile_updated_at() from public, anon, authenticated;
create trigger profile_updated_at before update on public.profiles
  for each row execute function public.set_profile_updated_at();

create function public.get_candidate_profile() returns jsonb
language sql stable security invoker set search_path = '' as $$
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
  ) from public.profiles p where p.id = (select auth.uid());
$$;

create function public.save_candidate_profile(p_profile jsonb, p_expected_version timestamptz) returns timestamptz
language plpgsql security invoker set search_path = '' as $$
declare
  owner_id uuid := auth.uid();
  new_version timestamptz;
begin
  if owner_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_expected_version is null then
    insert into public.profiles (id, full_name) values (owner_id, p_profile->>'fullName')
      on conflict (id) do nothing returning updated_at into p_expected_version;
  end if;

  update public.profiles set
    full_name = p_profile->>'fullName',
    phone = nullif(p_profile->>'phone', ''), city = nullif(p_profile->>'city', ''), province = nullif(p_profile->>'province', ''),
    linkedin_url = nullif(p_profile->>'linkedinUrl', ''), portfolio_url = nullif(p_profile->>'portfolioUrl', ''),
    summary = nullif(p_profile->>'summary', ''), experience_level = nullif(p_profile->>'experienceLevel', ''),
    languages = array(select jsonb_array_elements_text(p_profile->'languages')),
    certifications = array(select jsonb_array_elements_text(p_profile->'certifications'))
  where id = owner_id and updated_at = p_expected_version returning updated_at into new_version;

  if new_version is null then
    raise exception 'Profile version has changed' using errcode = '40001';
  end if;

  delete from public.educations where user_id = owner_id;
  insert into public.educations (user_id, institution, degree, major, start_year, end_year, position)
    select owner_id, item->>'institution', nullif(item->>'degree', ''), nullif(item->>'major', ''),
      nullif(item->>'startYear', '')::integer, nullif(item->>'endYear', '')::integer, ordinal - 1
    from jsonb_array_elements(p_profile->'educations') with ordinality as entries(item, ordinal);

  delete from public.experiences where user_id = owner_id;
  insert into public.experiences (user_id, company, job_title, location, start_date, end_date, is_current, description, position)
    select owner_id, item->>'company', item->>'jobTitle', nullif(item->>'location', ''),
      nullif(item->>'startDate', '')::date, nullif(item->>'endDate', '')::date, (item->>'isCurrent')::boolean,
      nullif(item->>'description', ''), ordinal - 1
    from jsonb_array_elements(p_profile->'experiences') with ordinality as entries(item, ordinal);

  delete from public.skills where user_id = owner_id;
  insert into public.skills (user_id, name, position)
    select owner_id, name, ordinal - 1
    from jsonb_array_elements_text(p_profile->'skills') with ordinality as entries(name, ordinal);

  return new_version;
end;
$$;

revoke all on function public.get_candidate_profile() from public, anon, authenticated;
revoke all on function public.save_candidate_profile(jsonb, timestamptz) from public, anon, authenticated;
grant execute on function public.get_candidate_profile() to authenticated;
grant execute on function public.save_candidate_profile(jsonb, timestamptz) to authenticated;
