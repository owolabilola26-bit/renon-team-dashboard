-- =====================================================================
-- RENON DASHBOARD  |  Security verification for migration 7 (self sign-up)
-- Creates pretend people, rolls back at the end. Run after migration 7.
-- Success: ALL MIGRATION 7 SECURITY CHECKS PASSED.
-- =====================================================================
begin;
create schema rls_test;
grant usage on schema rls_test to authenticated, anon;
create function rls_test.expect_error(p_sql text, p_pattern text, p_label text)
returns void language plpgsql as $$
declare v_err text;
begin
  begin
    execute p_sql;
  exception when others then
    v_err := sqlerrm;
  end;
  if v_err is null then
    raise exception 'FAILED [%]: this should have been blocked but was allowed.', p_label;
  end if;
  if v_err not ilike p_pattern then
    raise exception 'FAILED [%]: blocked, but for an unexpected reason: %', p_label, v_err;
  end if;
end $$;

-- Two statements run one after the other (the first sets the scene); the SECOND must be blocked.
-- Both are undone afterwards.
create function rls_test.expect_error_after(p_setup_sql text, p_sql text, p_pattern text, p_label text)
returns void language plpgsql as $$
declare v_err text;
begin
  begin
    execute p_setup_sql;
    execute p_sql;
  exception when others then
    v_err := sqlerrm;
  end;
  if v_err is null then
    raise exception 'FAILED [%]: this should have been blocked but was allowed.', p_label;
  end if;
  if v_err not ilike p_pattern then
    raise exception 'FAILED [%]: blocked, but for an unexpected reason: %', p_label, v_err;
  end if;
end $$;

-- The statement runs, and then the "end of save" checks (such as the required
-- primary partner) are forced to run immediately. It MUST be refused at that point.
create function rls_test.expect_commit_error(p_sql text, p_pattern text, p_label text)
returns void language plpgsql as $$
declare v_err text;
begin
  begin
    execute p_sql;
    execute 'set constraints all immediate';
  exception when others then
    v_err := sqlerrm;
  end;
  execute 'set constraints all deferred';
  if v_err is null then
    raise exception 'FAILED [%]: this should have been refused when saving, but was allowed.', p_label;
  end if;
  if v_err not ilike p_pattern then
    raise exception 'FAILED [%]: refused, but for an unexpected reason: %', p_label, v_err;
  end if;
end $$;

-- The statement runs, and the "end of save" checks MUST pass.
create function rls_test.expect_commit_ok(p_sql text, p_label text)
returns void language plpgsql as $$
begin
  begin
    execute p_sql;
    execute 'set constraints all immediate';
  exception when others then
    raise exception 'FAILED [%]: this should have been allowed but was refused: %', p_label, sqlerrm;
  end;
  execute 'set constraints all deferred';
end $$;

-- A query must return exactly this number as its single value.
create function rls_test.expect_count(p_sql text, p_expected bigint, p_label text)
returns void language plpgsql as $$
declare v_actual bigint;
begin
  execute p_sql into v_actual;
  if v_actual is distinct from p_expected then
    raise exception 'FAILED [%]: expected %, got %.', p_label, p_expected, v_actual;
  end if;
end $$;

-- A query must return at least this number.
create function rls_test.expect_at_least(p_sql text, p_min bigint, p_label text)
returns void language plpgsql as $$
declare v_actual bigint;
begin
  execute p_sql into v_actual;
  if v_actual is null or v_actual < p_min then
    raise exception 'FAILED [%]: expected at least %, got %.', p_label, p_min, v_actual;
  end if;
end $$;

-- A write must run without error but change exactly this many rows.
create function rls_test.expect_rows_changed(p_sql text, p_expected integer, p_label text)
returns void language plpgsql as $$
declare v_rows integer;
begin
  execute p_sql;
  get diagnostics v_rows = row_count;
  if v_rows <> p_expected then
    raise exception 'FAILED [%]: expected % row(s) changed, but % changed.', p_label, p_expected, v_rows;
  end if;
end $$;


-- An active admin and an active member already exist; a stranger signs up (trigger creates the profile).
insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-0000000000a1', 'test-admin@renon-test.invalid'),
  ('a0000000-0000-0000-0000-0000000000a2', 'test-member@renon-test.invalid');
update public.profiles set is_admin = true, is_active = true where id = 'a0000000-0000-0000-0000-0000000000a1';
update public.profiles set is_active = true where id = 'a0000000-0000-0000-0000-0000000000a2';

-- A new sign-up that TRIES to make itself an admin through the sign-up form data
insert into auth.users (id, email, raw_user_meta_data) values
  ('a0000000-0000-0000-0000-0000000000a9', 'stranger@renon-test.invalid',
   '{"full_name":"Pretend Stranger","is_admin":true,"is_active":true}'::jsonb);

select rls_test.expect_count($q$select count(*) from public.profiles where id = 'a0000000-0000-0000-0000-0000000000a9' and not is_active and not is_admin and full_name = 'Pretend Stranger'$q$, 1, 'A new sign-up is pending, not admin, and keeps the name they typed');
select rls_test.expect_count($q$select count(*) from public.profiles where id in ('a0000000-0000-0000-0000-0000000000a1','a0000000-0000-0000-0000-0000000000a2') and is_active$q$, 2, 'Accounts that were already active stay active');

insert into public.monthly_goals (id, title, expected_outcome, month, deadline) values
  ('c0000000-0000-0000-0000-0000000000c1', 'TEST goal', 'x', '2026-12-01', '2026-12-31');
insert into public.tasks (id, title, expected_deliverable, owner_id, due_date) values
  ('b0000000-0000-0000-0000-0000000000b1', 'TEST task', 'x', 'a0000000-0000-0000-0000-0000000000a2', '2026-12-10');
insert into public.task_followers (task_id, user_id, slot) values ('b0000000-0000-0000-0000-0000000000b1', 'a0000000-0000-0000-0000-0000000000a1', 1);

-- The pending stranger, signed in, sees nothing
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-0000000000a9","role":"authenticated"}', true);
set local role authenticated;
select rls_test.expect_count($q$select count(*) from public.profiles$q$, 1, 'Pending person sees only their own profile, not the team');
select rls_test.expect_count($q$select count(*) from public.tasks$q$, 0, 'Pending person sees no tasks');
select rls_test.expect_count($q$select count(*) from public.monthly_goals$q$, 0, 'Pending person sees no goals');
select rls_test.expect_count($q$select count(*) from public.task_activity$q$, 0, 'Pending person sees no history');
select rls_test.expect_error($q$select * from public.get_team_progress()$q$, '%Not allowed%', 'Pending person cannot read team progress');
select rls_test.expect_rows_changed($q$update public.profiles set is_active = true where id = 'a0000000-0000-0000-0000-0000000000a9'$q$, 0, 'Pending person cannot approve themselves');
select rls_test.expect_rows_changed($q$update public.profiles set is_admin = true where id = 'a0000000-0000-0000-0000-0000000000a9'$q$, 0, 'Pending person cannot make themselves admin');
select rls_test.expect_count($q$select count(*) from public.profiles where id = 'a0000000-0000-0000-0000-0000000000a9' and not is_active and not is_admin$q$, 1, 'The pending person is still pending and not admin');
select rls_test.expect_rows_changed($q$update public.profiles set full_name = 'x' where id = 'a0000000-0000-0000-0000-0000000000a2'$q$, 0, 'Pending person cannot edit someone else');
select rls_test.expect_error($q$insert into public.task_updates (task_id, note) values ('b0000000-0000-0000-0000-0000000000b1', 'hi')$q$, '%row-level security%', 'Pending person cannot post updates');
reset role;

-- The admin approves, and the person gains normal member access
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
set local role authenticated;
select rls_test.expect_rows_changed($q$update public.profiles set is_active = true where id = 'a0000000-0000-0000-0000-0000000000a9'$q$, 1, 'Admin can approve a pending account');
reset role;

select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-0000000000a9","role":"authenticated"}', true);
set local role authenticated;
select rls_test.expect_at_least($q$select count(*) from public.profiles$q$, 3, 'Approved person now sees the team');
select rls_test.expect_count($q$select count(*) from public.tasks$q$, 0, 'Approved member still only sees tasks they own or follow');
select rls_test.expect_at_least($q$select count(*) from public.monthly_goals$q$, 1, 'Approved member sees monthly goals');
reset role;

rollback;
select 'ALL MIGRATION 7 SECURITY CHECKS PASSED. The test data has been removed; nothing was saved.' as result;
