-- =====================================================================
-- RENON DASHBOARD  |  Security verification for migration 6
-- (new profile fields + subtasks). Same method as rls_verification.sql:
-- it creates temporary pretend people, acts as each one, tries things they
-- must NOT be able to do, and ROLLS BACK at the end so nothing is kept.
--
-- Run AFTER migration 6. Paste the whole file into the Supabase SQL Editor and Run once.
-- Success: the last result says ALL MIGRATION 6 SECURITY CHECKS PASSED.
-- Failure: a red error starting with FAILED [...] naming the exact check.
--
-- Pretend people: A admin | B owner of Task 1 and Task 4 | C follow up partner |
--                 D owner of Task 2 (unrelated to B and C)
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


-- ---------- Pretend people and data (created as the trusted SQL editor) ----------
insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-0000000000a1', 'test-admin@renon-test.invalid'),
  ('a0000000-0000-0000-0000-0000000000a2', 'test-member-b@renon-test.invalid'),
  ('a0000000-0000-0000-0000-0000000000a3', 'test-member-c@renon-test.invalid'),
  ('a0000000-0000-0000-0000-0000000000a4', 'test-member-d@renon-test.invalid');
update public.profiles set is_admin = true, is_active = true where id = 'a0000000-0000-0000-0000-0000000000a1';
update public.profiles set is_active = true where id = 'a0000000-0000-0000-0000-0000000000a2';
update public.profiles set is_active = true where id = 'a0000000-0000-0000-0000-0000000000a3';
update public.profiles set is_active = true where id = 'a0000000-0000-0000-0000-0000000000a4';

insert into public.tasks (id, title, expected_deliverable, owner_id, due_date, is_deleted) values
  ('b0000000-0000-0000-0000-0000000000b1', 'TEST task 1 (owner B, partner C)', 'x', 'a0000000-0000-0000-0000-0000000000a2', '2026-12-10', false),
  ('b0000000-0000-0000-0000-0000000000b2', 'TEST task 2 (owner D, partner admin)', 'x', 'a0000000-0000-0000-0000-0000000000a4', '2026-12-11', false),
  ('b0000000-0000-0000-0000-0000000000b3', 'TEST task 3 (deleted, owner B)', 'x', 'a0000000-0000-0000-0000-0000000000a2', '2026-12-12', true),
  ('b0000000-0000-0000-0000-0000000000b4', 'TEST task 4 (owner B, partner C)', 'x', 'a0000000-0000-0000-0000-0000000000a2', '2026-12-13', false);
insert into public.task_followers (task_id, user_id, slot) values
  ('b0000000-0000-0000-0000-0000000000b1', 'a0000000-0000-0000-0000-0000000000a3', 1),
  ('b0000000-0000-0000-0000-0000000000b2', 'a0000000-0000-0000-0000-0000000000a1', 1),
  ('b0000000-0000-0000-0000-0000000000b3', 'a0000000-0000-0000-0000-0000000000a3', 1),
  ('b0000000-0000-0000-0000-0000000000b4', 'a0000000-0000-0000-0000-0000000000a3', 1);

insert into public.subtasks (id, task_id, title) values
  ('d0000000-0000-0000-0000-0000000000d1', 'b0000000-0000-0000-0000-0000000000b1', 'TEST subtask on task 1'),
  ('d0000000-0000-0000-0000-0000000000d2', 'b0000000-0000-0000-0000-0000000000b2', 'TEST subtask on task 2'),
  ('d0000000-0000-0000-0000-0000000000d3', 'b0000000-0000-0000-0000-0000000000b3', 'TEST subtask on deleted task 3');
-- 48 more on task 4 (so adding 2 more tests the cap of 50)
insert into public.subtasks (task_id, title)
  select 'b0000000-0000-0000-0000-0000000000b4', 'TEST filler ' || g from generate_series(1, 48) g;

-- =====================================================================
-- PART 1: Member B (owner of Tasks 1 and 4; owns deleted Task 3)
-- =====================================================================
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-0000000000a2","role":"authenticated"}', true);
set local role authenticated;

select rls_test.expect_count($q$select count(*) from public.subtasks where task_id = 'b0000000-0000-0000-0000-0000000000b1'$q$, 1, 'B sees subtasks of own task');
select rls_test.expect_count($q$select count(*) from public.subtasks where task_id = 'b0000000-0000-0000-0000-0000000000b2'$q$, 0, 'B cannot see subtasks of D''s task');
select rls_test.expect_count($q$select count(*) from public.subtasks where task_id = 'b0000000-0000-0000-0000-0000000000b3'$q$, 0, 'B cannot see subtasks of their own DELETED task');

select rls_test.expect_rows_changed($q$insert into public.subtasks (task_id, title, description, due_date) values ('b0000000-0000-0000-0000-0000000000b1', 'TEST B subtask', 'short note', '2026-12-09')$q$, 1, 'B can add a subtask to own task');
select rls_test.expect_count($q$select count(*) from public.subtasks where title = 'TEST B subtask' and created_by = 'a0000000-0000-0000-0000-0000000000a2'$q$, 1, 'created_by is set to B automatically');
select rls_test.expect_rows_changed($q$insert into public.subtasks (task_id, title, created_by) values ('b0000000-0000-0000-0000-0000000000b1', 'TEST forged creator', 'a0000000-0000-0000-0000-0000000000a3')$q$, 1, 'B can add a subtask while trying to forge the creator');
select rls_test.expect_count($q$select count(*) from public.subtasks where title = 'TEST forged creator' and created_by = 'a0000000-0000-0000-0000-0000000000a2'$q$, 1, 'A forged created_by is overwritten with B');
select rls_test.expect_error($q$insert into public.subtasks (task_id, title) values ('b0000000-0000-0000-0000-0000000000b2', 'TEST on D task')$q$, '%row-level security%', 'B cannot add a subtask to D''s task');
select rls_test.expect_error($q$insert into public.subtasks (task_id, title) values ('b0000000-0000-0000-0000-0000000000b3', 'TEST on deleted task')$q$, '%row-level security%', 'B cannot add a subtask to a deleted task');
select rls_test.expect_error($q$insert into public.subtasks (task_id, title) values ('b0000000-0000-0000-0000-0000000000b1', '   ')$q$, '%violates check constraint%', 'A blank subtask title is refused');
select rls_test.expect_error($q$insert into public.subtasks (task_id, title, status) values ('b0000000-0000-0000-0000-0000000000b1', 'x', 'invented')$q$, '%invalid input value%', 'An invented subtask status is refused');

-- completion indicator and history
select rls_test.expect_rows_changed($q$update public.subtasks set status = 'done' where id = 'd0000000-0000-0000-0000-0000000000d1'$q$, 1, 'B can complete a subtask');
select rls_test.expect_count($q$select count(*) from public.subtasks where id = 'd0000000-0000-0000-0000-0000000000d1' and completed_at is not null$q$, 1, 'Done subtasks get a completed time automatically');
select rls_test.expect_at_least($q$select count(*) from public.task_activity where task_id = 'b0000000-0000-0000-0000-0000000000b1' and action = 'subtask_completed'$q$, 1, 'Completing a subtask is written to the history');
select rls_test.expect_at_least($q$select count(*) from public.task_activity where task_id = 'b0000000-0000-0000-0000-0000000000b1' and action = 'subtask_created'$q$, 1, 'Creating a subtask is written to the history');
select rls_test.expect_rows_changed($q$update public.subtasks set status = 'todo' where id = 'd0000000-0000-0000-0000-0000000000d1'$q$, 1, 'B can reopen a subtask');
select rls_test.expect_count($q$select count(*) from public.subtasks where id = 'd0000000-0000-0000-0000-0000000000d1' and completed_at is null$q$, 1, 'Reopened subtasks lose their completed time');

-- protected columns
select rls_test.expect_error($q$update public.subtasks set task_id = 'b0000000-0000-0000-0000-0000000000b4' where id = 'd0000000-0000-0000-0000-0000000000d1'$q$, '%cannot be moved%', 'B cannot move a subtask to another of their own tasks');
select rls_test.expect_error($q$update public.subtasks set task_id = 'b0000000-0000-0000-0000-0000000000b2' where id = 'd0000000-0000-0000-0000-0000000000d1'$q$, '%cannot be moved%', 'B cannot move a subtask onto D''s task');
select rls_test.expect_error($q$update public.subtasks set created_by = 'a0000000-0000-0000-0000-0000000000a3' where id = 'd0000000-0000-0000-0000-0000000000d1'$q$, '%cannot be changed%', 'B cannot change who created a subtask');
select rls_test.expect_rows_changed($q$update public.subtasks set title = 'hacked' where id = 'd0000000-0000-0000-0000-0000000000d2'$q$, 0, 'B cannot edit D''s subtask');
select rls_test.expect_rows_changed($q$delete from public.subtasks where id = 'd0000000-0000-0000-0000-0000000000d2'$q$, 0, 'B cannot delete D''s subtask');
select rls_test.expect_rows_changed($q$delete from public.subtasks where title = 'TEST forged creator'$q$, 1, 'B can delete a subtask on own task');
select rls_test.expect_error($q$truncate public.subtasks$q$, '%permission denied%', 'B cannot empty the subtasks table');

-- cap of 50 per task (task 4 already has 48)
select rls_test.expect_rows_changed($q$insert into public.subtasks (task_id, title) values ('b0000000-0000-0000-0000-0000000000b4', 'TEST 49')$q$, 1, 'The 49th subtask is accepted');
select rls_test.expect_rows_changed($q$insert into public.subtasks (task_id, title) values ('b0000000-0000-0000-0000-0000000000b4', 'TEST 50')$q$, 1, 'The 50th subtask is accepted');
select rls_test.expect_error($q$insert into public.subtasks (task_id, title) values ('b0000000-0000-0000-0000-0000000000b4', 'TEST 51')$q$, '%at most 50%', 'The 51st subtask is refused');

-- task rules from migrations 1-5 are unchanged
select rls_test.expect_error($q$update public.tasks set status = 'completed' where id = 'b0000000-0000-0000-0000-0000000000b1'$q$, '%Only the administrator can mark a task Completed%', 'B still cannot mark a task Completed');
select rls_test.expect_error($q$update public.tasks set owner_id = 'a0000000-0000-0000-0000-0000000000a4' where id = 'b0000000-0000-0000-0000-0000000000b1'$q$, '%Only the administrator%', 'B still cannot change task ownership');

-- profile: what B MAY change on their own row
select rls_test.expect_rows_changed($q$update public.profiles set display_name = 'Bee', professional_role = 'Brand Designer', skills = 'Logos, packaging', bio = 'I design brands.', full_name = 'B Tester' where id = 'a0000000-0000-0000-0000-0000000000a2'$q$, 1, 'B can edit own display name, role, skills, bio and full name');
select rls_test.expect_rows_changed($q$update public.profiles set display_name = null, bio = null where id = 'a0000000-0000-0000-0000-0000000000a2'$q$, 1, 'B can clear optional profile fields');
-- profile: what B must NOT change
select rls_test.expect_error($q$update public.profiles set is_admin = true where id = 'a0000000-0000-0000-0000-0000000000a2'$q$, '%Only an administrator%', 'B cannot make themselves admin');
select rls_test.expect_error($q$update public.profiles set is_active = false where id = 'a0000000-0000-0000-0000-0000000000a2'$q$, '%Only an administrator%', 'B cannot change own active status');
select rls_test.expect_error($q$update public.profiles set email = 'new@evil.test' where id = 'a0000000-0000-0000-0000-0000000000a2'$q$, '%Only an administrator%', 'B cannot change own email');
select rls_test.expect_error($q$update public.profiles set created_at = '2000-01-01' where id = 'a0000000-0000-0000-0000-0000000000a2'$q$, '%Only an administrator%', 'B cannot change own created date');
select rls_test.expect_rows_changed($q$update public.profiles set display_name = 'hacked', professional_role = 'hacked', bio = 'hacked' where id = 'a0000000-0000-0000-0000-0000000000a4'$q$, 0, 'B cannot edit D''s display name, role or bio');
select rls_test.expect_error($q$update public.profiles set display_name = '' where id = 'a0000000-0000-0000-0000-0000000000a2'$q$, '%profiles_display_name_length%', 'A blank display name is refused (save as empty instead)');
select rls_test.expect_error($q$update public.profiles set display_name = repeat('a', 61) where id = 'a0000000-0000-0000-0000-0000000000a2'$q$, '%profiles_display_name_length%', 'A 61 character display name is refused');
select rls_test.expect_error($q$update public.profiles set professional_role = repeat('a', 101) where id = 'a0000000-0000-0000-0000-0000000000a2'$q$, '%profiles_professional_role_length%', 'A 101 character role is refused');
select rls_test.expect_error($q$update public.profiles set bio = repeat('a', 501) where id = 'a0000000-0000-0000-0000-0000000000a2'$q$, '%profiles_bio_length%', 'A 501 character bio is refused');
select rls_test.expect_error($q$update public.profiles set skills = repeat('a', 501) where id = 'a0000000-0000-0000-0000-0000000000a2'$q$, '%profiles_skills_length%', 'A 501 character skills value is refused');

reset role;

-- =====================================================================
-- PART 2: Member C (follow up partner on Tasks 1, 3 and 4) can READ but not change
-- =====================================================================
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-0000000000a3","role":"authenticated"}', true);
set local role authenticated;

select rls_test.expect_at_least($q$select count(*) from public.subtasks where task_id = 'b0000000-0000-0000-0000-0000000000b1'$q$, 1, 'C can read subtasks of a task they follow');
select rls_test.expect_count($q$select count(*) from public.subtasks where task_id = 'b0000000-0000-0000-0000-0000000000b2'$q$, 0, 'C cannot read subtasks of an unrelated task');
select rls_test.expect_count($q$select count(*) from public.subtasks where task_id = 'b0000000-0000-0000-0000-0000000000b3'$q$, 0, 'C cannot read subtasks of a deleted task');
select rls_test.expect_error($q$insert into public.subtasks (task_id, title) values ('b0000000-0000-0000-0000-0000000000b1', 'TEST C subtask')$q$, '%row-level security%', 'C (partner) cannot add subtasks');
select rls_test.expect_rows_changed($q$update public.subtasks set status = 'done' where id = 'd0000000-0000-0000-0000-0000000000d1'$q$, 0, 'C (partner) cannot change subtasks');
select rls_test.expect_rows_changed($q$delete from public.subtasks where id = 'd0000000-0000-0000-0000-0000000000d1'$q$, 0, 'C (partner) cannot delete subtasks');
select rls_test.expect_at_least($q$select count(*) from public.task_activity where task_id = 'b0000000-0000-0000-0000-0000000000b1' and action in ('subtask_created','subtask_completed')$q$, 1, 'C can see subtask events in the history of a task they follow');
select rls_test.expect_rows_changed($q$update public.profiles set display_name = 'Cee', professional_role = 'Developer' where id = 'a0000000-0000-0000-0000-0000000000a3'$q$, 1, 'C can edit own profile fields');

reset role;

-- =====================================================================
-- PART 3: Not signed in
-- =====================================================================
select set_config('request.jwt.claims', '', true);
set local role anon;
select rls_test.expect_error($q$select count(*) from public.subtasks$q$, '%permission denied%', 'Anonymous cannot read subtasks');
select rls_test.expect_error($q$insert into public.subtasks (task_id, title) values ('b0000000-0000-0000-0000-0000000000b1', 'x')$q$, '%permission denied%', 'Anonymous cannot add subtasks');
reset role;

-- =====================================================================
-- PART 4: Administrator
-- =====================================================================
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
set local role authenticated;

select rls_test.expect_at_least($q$select count(*) from public.subtasks where task_id = 'b0000000-0000-0000-0000-0000000000b3'$q$, 1, 'Admin sees subtasks even on deleted tasks');
select rls_test.expect_rows_changed($q$insert into public.subtasks (task_id, title) values ('b0000000-0000-0000-0000-0000000000b2', 'TEST admin subtask')$q$, 1, 'Admin can add a subtask to any task');
select rls_test.expect_rows_changed($q$update public.subtasks set status = 'in_progress' where id = 'd0000000-0000-0000-0000-0000000000d2'$q$, 1, 'Admin can edit any subtask');
select rls_test.expect_rows_changed($q$delete from public.subtasks where id = 'd0000000-0000-0000-0000-0000000000d3'$q$, 1, 'Admin can delete any subtask');
select rls_test.expect_error($q$update public.subtasks set task_id = 'b0000000-0000-0000-0000-0000000000b1' where id = 'd0000000-0000-0000-0000-0000000000d2'$q$, '%cannot be moved%', 'Even the admin cannot move a subtask to another task');
select rls_test.expect_rows_changed($q$update public.profiles set professional_role = 'Developer', display_name = 'Dee' where id = 'a0000000-0000-0000-0000-0000000000a4'$q$, 1, 'Admin can edit another member''s profile fields');
select rls_test.expect_rows_changed($q$update public.profiles set is_active = false where id = 'a0000000-0000-0000-0000-0000000000a3'$q$, 1, 'Admin can deactivate a member');
select rls_test.expect_error($q$update public.profiles set is_admin = false where id = 'a0000000-0000-0000-0000-0000000000a1'$q$, '%cannot remove your own administrator access%', 'Admin still cannot lock themselves out');

reset role;

-- =====================================================================
-- PART 5: Deactivated members lose subtask access too (C was just deactivated)
-- =====================================================================
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-0000000000a3","role":"authenticated"}', true);
set local role authenticated;
select rls_test.expect_count($q$select count(*) from public.subtasks$q$, 0, 'A deactivated member sees no subtasks');
reset role;

-- =====================================================================
-- PART 6: Structure checks (as the SQL editor)
-- =====================================================================
select rls_test.expect_count($q$select count(*) from pg_tables where schemaname = 'public' and tablename = 'subtasks' and rowsecurity$q$, 1, 'Row Level Security is ON for subtasks');
select rls_test.expect_count($q$select count(*) from pg_policies where schemaname = 'public' and tablename = 'subtasks'$q$, 4, 'subtasks has exactly four policies');
select rls_test.expect_count($q$select count(*) from information_schema.role_table_grants where table_schema = 'public' and table_name = 'subtasks' and grantee = 'anon'$q$, 0, 'anon has no access to subtasks');
select rls_test.expect_count($q$select count(*) from information_schema.role_table_grants where table_schema = 'public' and table_name = 'subtasks' and grantee = 'authenticated' and privilege_type in ('TRUNCATE','REFERENCES','TRIGGER')$q$, 0, 'authenticated cannot TRUNCATE, REFERENCES or TRIGGER subtasks');

rollback;

select 'ALL MIGRATION 6 SECURITY CHECKS PASSED. The test data has been removed; nothing was saved.' as result;
