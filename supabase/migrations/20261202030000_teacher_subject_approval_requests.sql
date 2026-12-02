create table if not exists public.teacher_subject_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id),
  unique (user_id, subject_id)
);
alter table public.teacher_subject_requests enable row level security;
drop policy if exists "Users can view own subject requests" on public.teacher_subject_requests;
create policy "Users can view own subject requests" on public.teacher_subject_requests
for select to authenticated using (user_id = (select auth.uid()) or public.is_study_hub_admin());
drop policy if exists "Users can submit own subject requests" on public.teacher_subject_requests;
create policy "Users can submit own subject requests" on public.teacher_subject_requests
for insert to authenticated with check (user_id = (select auth.uid()) and status = 'pending' and reviewed_at is null and reviewed_by is null);
drop policy if exists "Admins manage subject requests" on public.teacher_subject_requests;
create policy "Admins manage subject requests" on public.teacher_subject_requests
for all to authenticated using (public.is_study_hub_admin()) with check (public.is_study_hub_admin());
grant select, insert on public.teacher_subject_requests to authenticated;
comment on table public.teacher_subject_requests is 'Teacher access requests scoped to individual subjects; approvals are administered by user-admin edge function.';
