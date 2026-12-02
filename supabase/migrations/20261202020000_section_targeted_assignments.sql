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
