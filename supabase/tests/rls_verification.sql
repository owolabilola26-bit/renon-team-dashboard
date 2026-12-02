-- =====================================================================
-- RENON DASHBOARD  |  Security verification (Row Level Security test)
--
-- WHAT THIS DOES
-- It creates four temporary pretend users (one admin, three members),
-- some pretend tasks, then acts as each person in turn and tries things
-- they must NOT be able to do. At the very end it ROLLS BACK, so nothing
-- from this test is kept. Your real data is never touched or changed.
--
-- HOW TO RUN
-- Run all FIVE migrations first. Then paste this WHOLE file into the
-- Supabase SQL Editor and click Run once.
--
-- HOW TO READ THE RESULT
--   * If everything is secure, the last result says: ALL SECURITY CHECKS PASSED
--   * If a check fails, you get a red error starting with "FAILED [...]".
--     Nothing is saved. Copy that message to me and we fix it together.
--   * An error that does NOT start with FAILED (for example about auth.users)
--     means the test itself could not start. Copy it to me as well.
-- =====================================================================

begin;

-- ---------- Temporary test helpers (removed by the rollback) ----------
create schema rls_test;
grant usage on schema rls_test to authenticated, anon;

-- The statement MUST be blocked, and the error must match the pattern.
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

-- ---------- Pretend people ----------
-- A = administrator, B = member who owns Task 1, C = follow up partner on Task 1,
-- D = member who owns Task 2 (unrelated to B and C).
insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-0000000000a1', 'test-admin@renon-test.invalid'),
  ('a0000000-0000-0000-0000-0000000000a2', 'test-member-b@renon-test.invalid'),
  ('a0000000-0000-0000-0000-0000000000a3', 'test-member-c@renon-test.invalid'),
  ('a0000000-0000-0000-0000-0000000000a4', 'test-member-d@renon-test.invalid');

update public.profiles set is_admin = true, is_active = true where id = 'a0000000-0000-0000-0000-0000000000a1';
update public.profiles set is_active = true where id = 'a0000000-0000-0000-0000-0000000000a2';
update public.profiles set is_active = true where id = 'a0000000-0000-0000-0000-0000000000a3';
update public.profiles set is_active = true where id = 'a0000000-0000-0000-0000-0000000000a4';

-- ---------- Pretend goal, tasks and partners (created as the trusted SQL editor) ----------
insert into public.monthly_goals (id, title, expected_outcome, month, deadline) values
  ('c0000000-0000-0000-0000-0000000000c1', 'TEST goal', 'TEST outcome', '2026-12-01', '2026-12-31');

insert into public.tasks (id, title, expected_deliverable, owner_id, goal_id, due_date) values
  ('b0000000-0000-0000-0000-0000000000b1', 'TEST task 1 (owner B, partner C)', 'TEST deliverable',
   'a0000000-0000-0000-0000-0000000000a2', 'c0000000-0000-0000-0000-0000000000c1', '2026-12-10'),
  ('b0000000-0000-0000-0000-0000000000b2', 'TEST task 2 (owner D, partner is the admin)', 'TEST deliverable',
   'a0000000-0000-0000-0000-0000000000a4', 'c0000000-0000-0000-0000-0000000000c1', '2026-12-11');

insert into public.tasks (id, title, expected_deliverable, owner_id, due_date, is_deleted) values
  ('b0000000-0000-0000-0000-0000000000b3', 'TEST task 3 (deleted, owner B)', 'TEST deliverable',
   'a0000000-0000-0000-0000-0000000000a2', '2026-12-12', true);

insert into public.task_followers (task_id, user_id, slot) values
  ('b0000000-0000-0000-0000-0000000000b1', 'a0000000-0000-0000-0000-0000000000a3', 1),
  ('b0000000-0000-0000-0000-0000000000b2', 'a0000000-0000-0000-0000-0000000000a1', 1),
  ('b0000000-0000-0000-0000-0000000000b3', 'a0000000-0000-0000-0000-0000000000a3', 1);

-- The starting data must itself satisfy the "primary partner required" rule.
select rls_test.expect_commit_ok($q$select 1$q$, 'Setup data satisfies the primary partner rule');

-- =====================================================================
-- PART 1: Acting as MEMBER B (owner of Task 1)
-- =====================================================================
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-0000000000a2","role":"authenticated"}', true);
set local role authenticated;

-- What B can see
select rls_test.expect_count($q$select count(*) from public.tasks$q$, 1, 'B sees only the one task they own');
select rls_test.expect_count($q$select count(*) from public.tasks where id = 'b0000000-0000-0000-0000-0000000000b2'$q$, 0, 'B cannot see D''s task');
select rls_test.expect_count($q$select count(*) from public.tasks where id = 'b0000000-0000-0000-0000-0000000000b3'$q$, 0, 'B cannot see their own deleted task');
select rls_test.expect_count($q$select count(*) from public.task_followers$q$, 1, 'B sees only the partner row of their own task');
select rls_test.expect_count($q$select count(*) from public.task_activity where task_id = 'b0000000-0000-0000-0000-0000000000b2'$q$, 0, 'B cannot read history of D''s task');
select rls_test.expect_at_least($q$select count(*) from public.task_activity where task_id = 'b0000000-0000-0000-0000-0000000000b1'$q$, 1, 'B can read the history of own task');
select rls_test.expect_at_least($q$select count(*) from public.profiles where email like '%@renon-test.invalid'$q$, 4, 'B can see the team list');
select rls_test.expect_count($q$select count(*) from public.monthly_goals where title = 'TEST goal'$q$, 1, 'B can see monthly goals');

-- What B may change on their own task
select rls_test.expect_rows_changed($q$update public.tasks set status = 'in_progress', progress_percent = 40 where id = 'b0000000-0000-0000-0000-0000000000b1'$q$, 1, 'B can update status and progress of own task');
select rls_test.expect_rows_changed($q$update public.tasks set status = 'under_review' where id = 'b0000000-0000-0000-0000-0000000000b1'$q$, 1, 'B can send own task to Under Review');
select rls_test.expect_rows_changed($q$update public.tasks set reference_links = array['https://www.figma.com/file/abc123', 'http://example.com/brief'] where id = 'b0000000-0000-0000-0000-0000000000b1'$q$, 1, 'B can add reference links to own task');

-- Reference link safety
select rls_test.expect_error($q$update public.tasks set reference_links = array['javascript:alert(1)'] where id = 'b0000000-0000-0000-0000-0000000000b1'$q$, '%tasks_reference_links_valid%', 'A javascript: link cannot be saved');
select rls_test.expect_error($q$update public.tasks set reference_links = array['not a link'] where id = 'b0000000-0000-0000-0000-0000000000b1'$q$, '%tasks_reference_links_valid%', 'Text that is not a web address cannot be saved as a link');
select rls_test.expect_error($q$update public.tasks set reference_links = array['https://a.example/x', null]::text[] where id = 'b0000000-0000-0000-0000-0000000000b1'$q$, '%tasks_reference_links_valid%', 'An empty link entry cannot be saved');
select rls_test.expect_error($q$update public.tasks set reference_links = array_fill('https://a.example/x'::text, array[21]) where id = 'b0000000-0000-0000-0000-0000000000b1'$q$, '%tasks_reference_links_valid%', 'More than 20 links on a task are refused');
select rls_test.expect_rows_changed($q$update public.tasks set reference_links = array['https://evil.example/x'] where id = 'b0000000-0000-0000-0000-0000000000b2'$q$, 0, 'B cannot add links to D''s task');

-- What B must NOT be able to do
select rls_test.expect_error($q$update public.tasks set status = 'completed' where id = 'b0000000-0000-0000-0000-0000000000b1'$q$, '%Only the administrator can mark a task Completed%', 'B cannot mark own task Completed');
select rls_test.expect_error($q$update public.tasks set due_date = '2027-01-01' where id = 'b0000000-0000-0000-0000-0000000000b1'$q$, '%Only the administrator%', 'B cannot move own deadline');
select rls_test.expect_error($q$update public.tasks set priority = 'urgent' where id = 'b0000000-0000-0000-0000-0000000000b1'$q$, '%Only the administrator%', 'B cannot change own priority');
select rls_test.expect_error($q$update public.tasks set owner_id = 'a0000000-0000-0000-0000-0000000000a4' where id = 'b0000000-0000-0000-0000-0000000000b1'$q$, '%Only the administrator%', 'B cannot hand the task to someone else directly');
select rls_test.expect_error($q$update public.tasks set is_deleted = true where id = 'b0000000-0000-0000-0000-0000000000b1'$q$, '%administrator%', 'B cannot delete own task');
select rls_test.expect_rows_changed($q$update public.tasks set status = 'completed' where id = 'b0000000-0000-0000-0000-0000000000b2'$q$, 0, 'B cannot touch D''s task at all');
select rls_test.expect_error($q$insert into public.tasks (title, expected_deliverable, owner_id, due_date) values ('TEST sneaky', 'x', 'a0000000-0000-0000-0000-0000000000a2', '2026-12-20')$q$, '%row-level security%', 'B cannot create tasks directly');
select rls_test.expect_error($q$select public.create_task_with_partners('TEST sneaky', 'x', 'a0000000-0000-0000-0000-0000000000a2'::uuid, '2026-12-20'::date, 'a0000000-0000-0000-0000-0000000000a3'::uuid)$q$, '%Only the administrator%', 'B cannot create tasks with the create function either');
select rls_test.expect_error($q$delete from public.tasks where id = 'b0000000-0000-0000-0000-0000000000b1'$q$, '%permission denied%', 'B cannot hard delete tasks');
select rls_test.expect_error($q$truncate public.tasks$q$, '%permission denied%', 'B cannot empty the tasks table (TRUNCATE)');
select rls_test.expect_error($q$truncate public.task_followers$q$, '%permission denied%', 'B cannot empty the partners table (TRUNCATE)');
select rls_test.expect_error($q$insert into public.monthly_goals (title, expected_outcome, month, deadline) values ('TEST sneaky', 'x', '2026-12-01', '2026-12-31')$q$, '%row-level security%', 'B cannot create goals');
select rls_test.expect_rows_changed($q$update public.monthly_goals set title = 'hacked' where id = 'c0000000-0000-0000-0000-0000000000c1'$q$, 0, 'B cannot edit goals');
select rls_test.expect_error($q$insert into public.task_followers (task_id, user_id, slot) values ('b0000000-0000-0000-0000-0000000000b1', 'a0000000-0000-0000-0000-0000000000a4', 2)$q$, '%row-level security%', 'B cannot add follow up partners');
select rls_test.expect_rows_changed($q$delete from public.task_followers where task_id = 'b0000000-0000-0000-0000-0000000000b1'$q$, 0, 'B cannot remove follow up partners');
select rls_test.expect_rows_changed($q$update public.task_followers set user_id = 'a0000000-0000-0000-0000-0000000000a4' where task_id = 'b0000000-0000-0000-0000-0000000000b1'$q$, 0, 'B cannot swap follow up partners');
select rls_test.expect_error($q$update public.profiles set is_admin = true where id = 'a0000000-0000-0000-0000-0000000000a2'$q$, '%Only an administrator%', 'B cannot make themselves admin');
select rls_test.expect_rows_changed($q$update public.profiles set full_name = 'hacked' where id = 'a0000000-0000-0000-0000-0000000000a4'$q$, 0, 'B cannot edit another person''s profile');
select rls_test.expect_rows_changed($q$update public.profiles set skills = 'My own skills' where id = 'a0000000-0000-0000-0000-0000000000a2'$q$, 1, 'B can edit their own skills');
select rls_test.expect_error($q$insert into public.task_activity (task_id, action) values ('b0000000-0000-0000-0000-0000000000b1', 'task_edited')$q$, '%permission denied%', 'B cannot write fake history');

-- Updates and progress summaries
select rls_test.expect_rows_changed($q$insert into public.task_updates (task_id, note) values ('b0000000-0000-0000-0000-0000000000b1', 'TEST: first draft done')$q$, 1, 'B can post an update on own task');
select rls_test.expect_error($q$insert into public.task_updates (task_id, note) values ('b0000000-0000-0000-0000-0000000000b2', 'TEST: posting on D''s task')$q$, '%row-level security%', 'B cannot post on a task they are not part of');
select rls_test.expect_error($q$insert into public.task_updates (task_id, author_id, note) values ('b0000000-0000-0000-0000-0000000000b1', 'a0000000-0000-0000-0000-0000000000a3', 'TEST: pretending to be C')$q$, '%row-level security%', 'B cannot post an update as someone else');
select rls_test.expect_error($q$update public.task_updates set note = 'edited' where task_id = 'b0000000-0000-0000-0000-0000000000b1'$q$, '%permission denied%', 'Updates cannot be edited afterwards');
select rls_test.expect_at_least($q$select total_tasks from public.get_team_progress()$q$, 2, 'B can see overall team totals');
select rls_test.expect_at_least($q$select count(*) from public.get_goal_progress()$q$, 1, 'B can see goal progress');

reset role;

-- =====================================================================
-- PART 2: Acting as MEMBER C (follow up partner on Task 1)
-- =====================================================================
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-0000000000a3","role":"authenticated"}', true);
set local role authenticated;

select rls_test.expect_count($q$select count(*) from public.tasks$q$, 1, 'C sees only the task they support (not the deleted one)');
select rls_test.expect_rows_changed($q$update public.tasks set status = 'blocked' where id = 'b0000000-0000-0000-0000-0000000000b1'$q$, 0, 'A follow up partner cannot change the owner''s task status');
select rls_test.expect_rows_changed($q$update public.tasks set reference_links = array['https://evil.example/x'] where id = 'b0000000-0000-0000-0000-0000000000b1'$q$, 0, 'A follow up partner cannot change the task''s links');
select rls_test.expect_rows_changed($q$insert into public.task_updates (task_id, note) values ('b0000000-0000-0000-0000-0000000000b1', 'TEST: partner note')$q$, 1, 'C can post a note on the task they support');
select rls_test.expect_error($q$insert into public.task_updates (task_id, note) values ('b0000000-0000-0000-0000-0000000000b2', 'TEST: not mine')$q$, '%row-level security%', 'C cannot post on an unrelated task');

reset role;

-- =====================================================================
-- PART 3: Someone who is not signed in (anonymous visitor)
-- =====================================================================
select set_config('request.jwt.claims', '', true);
set local role anon;

select rls_test.expect_error($q$select count(*) from public.tasks$q$, '%permission denied%', 'Anonymous cannot read tasks');
select rls_test.expect_error($q$select count(*) from public.profiles$q$, '%permission denied%', 'Anonymous cannot read profiles');
select rls_test.expect_error($q$select count(*) from public.monthly_goals$q$, '%permission denied%', 'Anonymous cannot read goals');
select rls_test.expect_error($q$select * from public.get_team_progress()$q$, '%permission denied%', 'Anonymous cannot read team progress');
select rls_test.expect_error($q$select public.create_task_with_partners('x', 'x', 'a0000000-0000-0000-0000-0000000000a2'::uuid, '2026-12-20'::date, 'a0000000-0000-0000-0000-0000000000a3'::uuid)$q$, '%permission denied%', 'Anonymous cannot create tasks');

reset role;

-- =====================================================================
-- PART 4: Acting as the ADMINISTRATOR
-- =====================================================================
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
set local role authenticated;

select rls_test.expect_count($q$select count(*) from public.tasks where title like 'TEST task%'$q$, 3, 'Admin sees all tasks including deleted ones');
select rls_test.expect_rows_changed($q$insert into public.monthly_goals (title, expected_outcome, month, deadline) values ('TEST admin goal', 'x', '2026-12-01', '2026-12-31')$q$, 1, 'Admin can create goals');
select rls_test.expect_rows_changed($q$update public.tasks set due_date = '2026-12-15', priority = 'high' where id = 'b0000000-0000-0000-0000-0000000000b1'$q$, 1, 'Admin can change deadline and priority');
select rls_test.expect_rows_changed($q$update public.tasks set status = 'completed' where id = 'b0000000-0000-0000-0000-0000000000b1'$q$, 1, 'Admin can mark a task Completed');
select rls_test.expect_count($q$select count(*) from public.tasks where id = 'b0000000-0000-0000-0000-0000000000b1' and completed_at is not null$q$, 1, 'Completed tasks get a completed date automatically');
select rls_test.expect_at_least($q$select count(*) from public.task_activity where task_id = 'b0000000-0000-0000-0000-0000000000b1' and action = 'status_changed'$q$, 2, 'Status changes are logged in the history');

-- Creating tasks together with their partners
select rls_test.expect_rows_changed($q$select public.create_task_with_partners('TEST admin task', 'x', 'a0000000-0000-0000-0000-0000000000a2'::uuid, '2026-12-20'::date, 'a0000000-0000-0000-0000-0000000000a3'::uuid)$q$, 1, 'Admin can create a task with a primary partner in one step');
select rls_test.expect_count($q$select count(*) from public.task_followers f join public.tasks t on t.id = f.task_id where t.title = 'TEST admin task' and f.slot = 1$q$, 1, 'The primary partner was saved with the task');
select rls_test.expect_rows_changed($q$select public.create_task_with_partners('TEST admin task 2', 'x', 'a0000000-0000-0000-0000-0000000000a2'::uuid, '2026-12-21'::date, 'a0000000-0000-0000-0000-0000000000a3'::uuid, 'Some description', 'c0000000-0000-0000-0000-0000000000c1'::uuid, '2026-12-01'::date, 'urgent'::public.task_priority, array['https://drive.example.com/folder'], 'a0000000-0000-0000-0000-0000000000a4'::uuid)$q$, 1, 'Admin can create a task with two partners, links, goal and priority');
select rls_test.expect_count($q$select count(*) from public.task_followers f join public.tasks t on t.id = f.task_id where t.title = 'TEST admin task 2'$q$, 2, 'Both partners were saved with the task');
select rls_test.expect_commit_ok($q$select 1$q$, 'Tasks made by the create function pass the end of save checks');
select rls_test.expect_error($q$select public.create_task_with_partners('TEST bad', 'x', 'a0000000-0000-0000-0000-0000000000a2'::uuid, '2026-12-20'::date, null)$q$, '%primary follow up partner is required%', 'The create function refuses a task with no primary partner');
select rls_test.expect_error($q$select public.create_task_with_partners('TEST bad', 'x', 'a0000000-0000-0000-0000-0000000000a2'::uuid, '2026-12-20'::date, 'a0000000-0000-0000-0000-0000000000a3'::uuid, null, null, null, 'medium', '{}', 'a0000000-0000-0000-0000-0000000000a3'::uuid)$q$, '%different person%', 'The same person cannot be both primary and second partner');
select rls_test.expect_error($q$select public.create_task_with_partners('TEST bad', 'x', 'a0000000-0000-0000-0000-0000000000a2'::uuid, '2026-12-20'::date, 'a0000000-0000-0000-0000-0000000000a2'::uuid)$q$, '%cannot also be a follow up partner%', 'The owner cannot be their own primary partner');
select rls_test.expect_error($q$select public.create_task_with_partners('TEST bad', 'x', 'a0000000-0000-0000-0000-0000000000a2'::uuid, '2026-12-20'::date, 'a0000000-0000-0000-0000-0000000000a3'::uuid, null, null, null, 'medium', array['javascript:alert(1)'])$q$, '%tasks_reference_links_valid%', 'The create function refuses an unsafe link');
select rls_test.expect_count($q$select count(*) from public.tasks where title = 'TEST bad'$q$, 0, 'A refused task leaves nothing behind');

-- A task can never be saved without its primary partner
select rls_test.expect_commit_error($q$insert into public.tasks (title, expected_deliverable, owner_id, due_date) values ('TEST orphan', 'x', 'a0000000-0000-0000-0000-0000000000a2', '2026-12-20')$q$, '%primary follow up partner%', 'A task inserted directly with no partner is refused when saving');
select rls_test.expect_count($q$select count(*) from public.tasks where title = 'TEST orphan'$q$, 0, 'The refused task was not kept');
select rls_test.expect_commit_error($q$delete from public.task_followers where task_id = 'b0000000-0000-0000-0000-0000000000b1' and slot = 1$q$, '%primary follow up partner%', 'The primary partner cannot be removed from a task');

-- A second partner can never exist without the first
select rls_test.expect_error_after($q$insert into public.tasks (id, title, expected_deliverable, owner_id, due_date) values ('b0000000-0000-0000-0000-0000000000b9', 'TEST lonely', 'x', 'a0000000-0000-0000-0000-0000000000a2', '2026-12-20')$q$, $q$insert into public.task_followers (task_id, user_id, slot) values ('b0000000-0000-0000-0000-0000000000b9', 'a0000000-0000-0000-0000-0000000000a3', 2)$q$, '%primary follow up partner (slot 1) before%', 'A second partner cannot be added to a task that has no primary partner');
select rls_test.expect_count($q$select count(*) from public.tasks where title = 'TEST lonely'$q$, 0, 'That attempt left nothing behind');

-- Second partner rules
select rls_test.expect_rows_changed($q$insert into public.task_followers (task_id, user_id, slot) values ('b0000000-0000-0000-0000-0000000000b2', 'a0000000-0000-0000-0000-0000000000a2', 2)$q$, 1, 'Admin can add a second follow up partner');
select rls_test.expect_commit_error($q$delete from public.task_followers where task_id = 'b0000000-0000-0000-0000-0000000000b2' and slot = 1$q$, '%primary follow up partner%', 'The primary partner cannot be removed to leave a second partner alone');
select rls_test.expect_commit_error($q$update public.task_followers set slot = 2 where task_id = 'b0000000-0000-0000-0000-0000000000b1' and slot = 1$q$, '%primary follow up partner%', 'The only partner cannot be moved down to slot 2');
select rls_test.expect_error($q$insert into public.task_followers (task_id, user_id, slot) values ('b0000000-0000-0000-0000-0000000000b2', 'a0000000-0000-0000-0000-0000000000a1', 3)$q$, '%violates check constraint%', 'A third follow up partner slot is refused');
select rls_test.expect_error($q$insert into public.task_followers (task_id, user_id, slot) values ('b0000000-0000-0000-0000-0000000000b1', 'a0000000-0000-0000-0000-0000000000a2', 2)$q$, '%cannot also be a follow up partner%', 'The owner cannot also be their own follow up partner');
select rls_test.expect_error($q$insert into public.task_followers (task_id, user_id, slot) values ('b0000000-0000-0000-0000-0000000000b1', 'a0000000-0000-0000-0000-0000000000a3', 2)$q$, '%duplicate key%', 'The same person cannot fill both partner slots');
select rls_test.expect_error($q$insert into public.task_followers (task_id, user_id, slot) values ('b0000000-0000-0000-0000-0000000000b2', 'a0000000-0000-0000-0000-0000000000a1', 2)$q$, '%duplicate key%', 'A task cannot have two people in slot 2');
select rls_test.expect_commit_ok($q$update public.task_followers set user_id = 'a0000000-0000-0000-0000-0000000000a4' where task_id = 'b0000000-0000-0000-0000-0000000000b1' and slot = 1$q$, 'The primary partner can be replaced by editing the row');
select rls_test.expect_commit_ok($q$delete from public.task_followers where task_id = 'b0000000-0000-0000-0000-0000000000b2' and slot = 2$q$, 'The optional second partner can be removed on its own');

-- Other administrator abilities
select rls_test.expect_error($q$update public.profiles set is_admin = false where id = 'a0000000-0000-0000-0000-0000000000a1'$q$, '%cannot remove your own administrator access%', 'Admin cannot lock themselves out');
select rls_test.expect_rows_changed($q$update public.profiles set skills = 'Brand Designer' where id = 'a0000000-0000-0000-0000-0000000000a4'$q$, 1, 'Admin can edit any profile');
select rls_test.expect_error($q$delete from public.monthly_goals where id = 'c0000000-0000-0000-0000-0000000000c1'$q$, '%violates foreign key constraint%', 'A goal that still has tasks cannot be deleted');
select rls_test.expect_error($q$truncate public.tasks$q$, '%permission denied%', 'Even the admin''s website connection cannot TRUNCATE tables');

reset role;

-- =====================================================================
-- PART 5: Removing a whole task is not blocked by the partner rule
-- (done as the trusted SQL editor, because the website cannot hard delete)
-- =====================================================================
select rls_test.expect_commit_ok($q$delete from public.tasks where id = 'b0000000-0000-0000-0000-0000000000b3'$q$, 'A whole task and its partners can be removed by the SQL editor');

-- =====================================================================
-- PART 6: A deactivated member loses all access
-- =====================================================================
update public.profiles set is_active = false where id = 'a0000000-0000-0000-0000-0000000000a4';

select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-0000000000a4","role":"authenticated"}', true);
set local role authenticated;

select rls_test.expect_count($q$select count(*) from public.tasks$q$, 0, 'A deactivated member sees no tasks');
select rls_test.expect_count($q$select count(*) from public.monthly_goals$q$, 0, 'A deactivated member sees no goals');
select rls_test.expect_error($q$select * from public.get_team_progress()$q$, '%Not allowed%', 'A deactivated member cannot read team progress');

reset role;

-- ---------- Throw everything away ----------
rollback;

select 'ALL SECURITY CHECKS PASSED. The test data has been removed; nothing was saved.' as result;
