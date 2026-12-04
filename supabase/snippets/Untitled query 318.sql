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
    raise exception 'No profile was found for that email.';
  end if;
end;
$$;

-- Verify:
select id, full_name, email, is_admin, is_active from profiles order by created_at;
