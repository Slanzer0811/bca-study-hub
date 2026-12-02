create or replace function public.protect_study_hub_profile_role()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is not null and not public.is_study_hub_admin() then
    if tg_op = 'INSERT' then
      new.account_type := 'student';
      new.is_active := true;
    else
      new.account_type := old.account_type;
      new.is_active := old.is_active;
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists protect_study_hub_profile_role on public.study_hub_profiles;
create trigger protect_study_hub_profile_role
before insert or update on public.study_hub_profiles
for each row execute function public.protect_study_hub_profile_role();
