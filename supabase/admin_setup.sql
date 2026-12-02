-- =====================================================================
-- RENON DASHBOARD  |  One time administrator setup
-- Run this AFTER the four migrations AND after you have created your own
-- user in Supabase (Authentication > Users > Add user).
--
-- BEFORE RUNNING: replace REPLACE_WITH_YOUR_LOGIN_EMAIL below with the
-- exact email you use to sign in. Keep the quote marks.
-- =====================================================================

do $$
declare
  v_rows integer;
begin
  update public.profiles
     set is_admin = true,
         is_active = true
   where lower(email) = lower('owolabilola26@gmail.com');

  get diagnostics v_rows = row_count;

  if v_rows <> 1 then
    raise exception 'No profile was found for that email. Check the spelling, and make sure you created the user under Authentication > Users first.';
  end if;
end;
$$;

-- Check the result: exactly one row should show is_admin = true.
select id, full_name, email, is_admin, is_active
from public.profiles
order by created_at;
