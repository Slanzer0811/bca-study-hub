-- Add section targeting to assignments. NULL means visible to every section.
alter table public.assignments
  add column if not exists target_section text;

alter table public.assignments
  drop constraint if exists assignments_target_section_check;

alter table public.assignments
  add constraint assignments_target_section_check
  check (target_section is null or target_section in ('A', 'B', 'C'));

comment on column public.assignments.target_section is
  'Optional student section restriction. NULL applies to all sections.';

-- Enforce section targeting at the database layer, not only in the UI.
drop policy if exists "Published assignments are readable" on public.assignments;

create policy "Published assignments are readable"
on public.assignments
for select
to anon, authenticated
using (
  is_published = true
  and (
    target_section is null
    or public.is_study_hub_admin()
    or exists (
      select 1
      from public.study_hub_profiles p
      where p.user_id = (select auth.uid())
        and upper(p.section) = assignments.target_section
    )
  )
);
