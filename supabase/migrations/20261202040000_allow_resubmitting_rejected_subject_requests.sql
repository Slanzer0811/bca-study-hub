drop policy if exists "Users can resubmit rejected subject requests" on public.teacher_subject_requests;
create policy "Users can resubmit rejected subject requests" on public.teacher_subject_requests
for update to authenticated
using (user_id = (select auth.uid()) and status = 'rejected')
with check (user_id = (select auth.uid()) and status = 'pending' and reviewed_at is null and reviewed_by is null);
grant update on public.teacher_subject_requests to authenticated;
