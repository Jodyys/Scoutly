insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('resumes', 'resumes', false, 3145728, array['application/pdf']);

create policy resumes_storage_read on storage.objects for select to authenticated
  using (bucket_id = 'resumes' and (storage.foldername(name))[1] = (select auth.uid()::text));
create policy resumes_storage_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'resumes' and (storage.foldername(name))[1] = (select auth.uid()::text));
create policy resumes_storage_remove on storage.objects for delete to authenticated
  using (bucket_id = 'resumes' and (storage.foldername(name))[1] = (select auth.uid()::text));

create table public.resumes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  file_path text not null unique check (file_path ~ ('^' || user_id::text || '/[0-9a-f-]{36}\.pdf$')),
  file_name text not null check (char_length(file_name) between 5 and 180),
  file_size integer not null check (file_size between 6 and 3145728),
  mime_type text not null default 'application/pdf' check (mime_type = 'application/pdf'),
  label text not null check (char_length(btrim(label)) between 1 and 100),
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  uploaded_at timestamptz not null default now()
);
create index resumes_owner_uploaded on public.resumes (user_id, uploaded_at desc);
create unique index resumes_owner_default on public.resumes (user_id) where is_default;

create table public.resume_file_cleanup (
  user_id uuid not null,
  file_path text primary key check (file_path ~ ('^' || user_id::text || '/[0-9a-f-]{36}\.pdf$'))
);

alter table public.resumes enable row level security;
alter table public.resume_file_cleanup enable row level security;
revoke all on public.resumes, public.resume_file_cleanup from public, anon, authenticated;
grant select, insert, update, delete on public.resumes to authenticated;
grant select, insert, delete on public.resume_file_cleanup to authenticated;
create policy resumes_owner on public.resumes for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy resume_file_cleanup_owner on public.resume_file_cleanup for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create function public.queue_previous_resume_file() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if old.user_id = auth.uid() and (tg_op = 'DELETE' or old.file_path is distinct from new.file_path) then
    insert into public.resume_file_cleanup (user_id, file_path) values (old.user_id, old.file_path) on conflict do nothing;
  end if;
  return null;
end;
$$;
revoke all on function public.queue_previous_resume_file() from public, anon, authenticated;
create trigger queue_previous_resume_file after update of file_path or delete on public.resumes
  for each row execute function public.queue_previous_resume_file();

create function public.set_default_resume(p_id uuid) returns void
language plpgsql security invoker set search_path = '' as $$
declare owner_id uuid := auth.uid();
begin
  perform pg_advisory_xact_lock(hashtextextended(owner_id::text, 712));
  update public.resumes set is_default = false where user_id = owner_id and is_default and id <> p_id;
  update public.resumes set is_default = true where user_id = owner_id and id = p_id;
  if not found then raise exception 'Resume missing' using errcode = 'P0002'; end if;
end;
$$;
revoke all on function public.set_default_resume(uuid) from public, anon, authenticated;
grant execute on function public.set_default_resume(uuid) to authenticated;
