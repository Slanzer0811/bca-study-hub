create table if not exists public.student_topic_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  unit_id uuid not null references public.units(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  topic_key text not null,
  topic_title text not null,
  content text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint student_topic_notes_user_lesson_topic_key unique (user_id, lesson_id, topic_key)
);
create index if not exists student_topic_notes_user_subject_idx
  on public.student_topic_notes (user_id, subject_id, unit_id);
alter table public.student_topic_notes enable row level security;
grant select, insert, update, delete on public.student_topic_notes to authenticated;
drop policy if exists "Students can read their own topic notes" on public.student_topic_notes;
create policy "Students can read their own topic notes" on public.student_topic_notes for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Students can create their own topic notes" on public.student_topic_notes;
create policy "Students can create their own topic notes" on public.student_topic_notes for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "Students can update their own topic notes" on public.student_topic_notes;
create policy "Students can update their own topic notes" on public.student_topic_notes for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "Students can delete their own topic notes" on public.student_topic_notes;
create policy "Students can delete their own topic notes" on public.student_topic_notes for delete to authenticated using ((select auth.uid()) = user_id);
