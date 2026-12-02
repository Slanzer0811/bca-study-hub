alter table public.assignments
  add column if not exists target_sections text[];

update public.assignments
set target_sections = case
  when target_section is null then array['A','B','C']::text[]
  else array[upper(target_section)]::text[]
end
where target_sections is null;

drop policy if exists "Published assignments are readable" on public.assignments;

create policy "Published assignments are readable"
on public.assignments
for select
to authenticated
using (
  is_published = true
  and (
    is_study_hub_admin()
    or target_sections is null
    or cardinality(target_sections) = 0
    or exists (
      select 1
      from public.study_hub_profiles p
      where p.user_id = (select auth.uid())
        and upper(p.section) = any(assignments.target_sections)
    )
  )
);
