alter table public.semesters add column if not exists is_locked boolean not null default false;
alter table public.subjects add column if not exists is_locked boolean not null default false;
alter table public.units add column if not exists is_locked boolean not null default false;

drop policy if exists "Admins can update semester locks" on public.semesters;
create policy "Admins can update semester locks" on public.semesters for update to authenticated
using ((select public.is_study_hub_admin())) with check ((select public.is_study_hub_admin()));
drop policy if exists "Admins can update subject locks" on public.subjects;
create policy "Admins can update subject locks" on public.subjects for update to authenticated
using ((select public.is_study_hub_admin())) with check ((select public.is_study_hub_admin()));
drop policy if exists "Admins can update unit locks" on public.units;
create policy "Admins can update unit locks" on public.units for update to authenticated
using ((select public.is_study_hub_admin())) with check ((select public.is_study_hub_admin()));

drop policy if exists "Published semesters are readable" on public.semesters;
create policy "Published semesters are readable" on public.semesters for select to anon, authenticated
using (not is_locked or (select public.is_study_hub_admin()));
drop policy if exists "Subjects are readable" on public.subjects;
create policy "Subjects are readable" on public.subjects for select to anon, authenticated
using ((select public.is_study_hub_admin()) or (not is_locked and exists (select 1 from public.semesters sem where sem.id=semester_id and not sem.is_locked)));
drop policy if exists "Units are readable" on public.units;
create policy "Units are readable" on public.units for select to anon, authenticated
using ((select public.is_study_hub_admin()) or (not is_locked and exists (select 1 from public.subjects s join public.semesters sem on sem.id=s.semester_id where s.id=subject_id and not s.is_locked and not sem.is_locked)));
drop policy if exists "Published lessons are readable" on public.lessons;
create policy "Published lessons are readable" on public.lessons for select to anon, authenticated
using (is_published=true and exists (select 1 from public.units u join public.subjects s on s.id=u.subject_id join public.semesters sem on sem.id=s.semester_id where u.id=unit_id and not u.is_locked and not s.is_locked and not sem.is_locked));
