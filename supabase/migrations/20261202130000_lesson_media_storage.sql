-- Public lesson images; writes are limited to admins and teachers assigned to the subject.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'lesson-media',
  'lesson-media',
  true,
  8388608,
  array['image/png','image/jpeg','image/webp','image/gif']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Lesson images are publicly readable" on storage.objects;
create policy "Lesson images are publicly readable"
on storage.objects for select
to anon, authenticated
using (bucket_id = 'lesson-media');

drop policy if exists "Admins and assigned teachers upload lesson images" on storage.objects;
create policy "Admins and assigned teachers upload lesson images"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'lesson-media'
  and (
    public.is_study_hub_admin()
    or private.is_study_hub_teacher_for_subject(((storage.foldername(name))[1])::uuid)
  )
);

drop policy if exists "Admins and assigned teachers update lesson images" on storage.objects;
create policy "Admins and assigned teachers update lesson images"
on storage.objects for update
to authenticated
using (
  bucket_id = 'lesson-media'
  and (
    public.is_study_hub_admin()
    or private.is_study_hub_teacher_for_subject(((storage.foldername(name))[1])::uuid)
  )
)
with check (
  bucket_id = 'lesson-media'
  and (
    public.is_study_hub_admin()
    or private.is_study_hub_teacher_for_subject(((storage.foldername(name))[1])::uuid)
  )
);

drop policy if exists "Admins and assigned teachers delete lesson images" on storage.objects;
create policy "Admins and assigned teachers delete lesson images"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'lesson-media'
  and (
    public.is_study_hub_admin()
    or private.is_study_hub_teacher_for_subject(((storage.foldername(name))[1])::uuid)
  )
);
