-- =====================================================================
-- RENON DASHBOARD  |  Quick health check
-- Paste into the Supabase SQL Editor and Run. Safe to run any time:
-- it only READS information and changes nothing.
-- Every row in the result should say PASS.
-- =====================================================================

select 'All 7 tables exist' as check_name,
       case when (select count(*) from information_schema.tables
                  where table_schema = 'public'
                    and table_name in ('profiles','monthly_goals','tasks','task_followers','task_updates','task_activity','subtasks')) = 7
            then 'PASS' else 'FAIL' end as result
union all
select 'Row Level Security is ON for all 7 tables',
       case when (select count(*) from pg_tables
                  where schemaname = 'public' and rowsecurity
                    and tablename in ('profiles','monthly_goals','tasks','task_followers','task_updates','task_activity','subtasks')) = 7
            then 'PASS' else 'FAIL' end
union all
select 'Every table has at least one security policy',
       case when (select count(distinct tablename) from pg_policies
                  where schemaname = 'public'
                    and tablename in ('profiles','monthly_goals','tasks','task_followers','task_updates','task_activity','subtasks')) = 7
            then 'PASS' else 'FAIL' end
union all
select 'Automatic profile creation is connected',
       case when exists (select 1 from pg_trigger where tgname = 'on_auth_user_created') then 'PASS' else 'FAIL' end
union all
select 'Task rules and history logging are connected',
       case when (select count(*) from pg_trigger
                  where tgname in ('tasks_b_enforce_rules','tasks_log_changes','task_followers_enforce_rules',
                                   'task_followers_log_insert','task_followers_log_delete','task_updates_log_insert',
                                   'profiles_protect_changes','subtasks_b_enforce_rules','subtasks_log_changes',
                                   'subtasks_c_set_updated_at')) = 10
            then 'PASS' else 'FAIL' end
union all
select 'Progress summary functions exist',
       case when (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                  where n.nspname = 'public' and p.proname in ('get_team_progress','get_goal_progress')) = 2
            then 'PASS' else 'FAIL' end
union all
select 'Not signed in visitors have no table access',
       case when not exists (select 1 from information_schema.role_table_grants
                             where table_schema = 'public' and grantee = 'anon') then 'PASS' else 'FAIL' end
union all
select 'Tasks can hold reference links (migration 5)',
       case when exists (select 1 from information_schema.columns
                         where table_schema = 'public' and table_name = 'tasks' and column_name = 'reference_links')
                 and exists (select 1 from pg_constraint where conname = 'tasks_reference_links_valid')
            then 'PASS' else 'FAIL: run migration 5' end
union all
select 'Primary follow up partner is required (migration 5)',
       case when (select count(*) from pg_trigger
                  where tgname in ('tasks_require_primary_partner', 'followers_keep_primary_partner')
                    and tgconstraint <> 0) = 2
            then 'PASS' else 'FAIL: run migration 5' end
union all
select 'Safe task creation function exists (migration 5)',
       case when exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                         where n.nspname = 'public' and p.proname = 'create_task_with_partners')
            then 'PASS' else 'FAIL: run migration 5' end
union all
select 'Only signed in users can run the task creation function (migration 5)',
       case when exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                         where n.nspname = 'public' and p.proname = 'create_task_with_partners')
                 and not has_function_privilege('anon',
                       'public.create_task_with_partners(text,text,uuid,date,uuid,text,uuid,date,public.task_priority,text[],uuid)', 'execute')
                 and has_function_privilege('authenticated',
                       'public.create_task_with_partners(text,text,uuid,date,uuid,text,uuid,date,public.task_priority,text[],uuid)', 'execute')
            then 'PASS' else 'FAIL: run migration 5' end
union all
select 'Signed in users cannot TRUNCATE, REFERENCES or TRIGGER (migration 5)',
       case when not exists (select 1 from information_schema.role_table_grants
                             where table_schema = 'public' and grantee = 'authenticated'
                               and privilege_type in ('TRUNCATE', 'REFERENCES', 'TRIGGER'))
            then 'PASS' else 'FAIL: run migration 5' end
union all
select 'Every existing task has a primary follow up partner',
       case when not exists (select 1 from public.tasks t
                             where not exists (select 1 from public.task_followers f where f.task_id = t.id and f.slot = 1))
            then 'PASS' else 'FAIL: some older tasks have no primary partner, see the README' end
union all
select 'Subtasks table exists (migration 6)',
       case when exists (select 1 from information_schema.tables
                         where table_schema = 'public' and table_name = 'subtasks')
            then 'PASS' else 'FAIL: run migration 6' end
union all
select 'Row Level Security is ON for subtasks (migration 6)',
       case when exists (select 1 from pg_tables
                         where schemaname = 'public' and rowsecurity and tablename = 'subtasks')
            then 'PASS' else 'FAIL: run migration 6' end
union all
select 'Subtasks has security policies (migration 6)',
       case when (select count(*) from pg_policies
                  where schemaname = 'public' and tablename = 'subtasks') >= 1
            then 'PASS' else 'FAIL: run migration 6' end
union all
select 'anon has no access to subtasks (migration 6)',
       case when not exists (select 1 from information_schema.role_table_grants
                             where table_schema = 'public' and table_name = 'subtasks' and grantee = 'anon')
            then 'PASS' else 'FAIL: run migration 6' end
union all
select 'authenticated cannot TRUNCATE/REFERENCES/TRIGGER subtasks (migration 6)',
       case when not exists (select 1 from information_schema.role_table_grants
                             where table_schema = 'public' and table_name = 'subtasks' and grantee = 'authenticated'
                               and privilege_type in ('TRUNCATE', 'REFERENCES', 'TRIGGER'))
            then 'PASS' else 'FAIL: run migration 6' end
union all
select 'Profiles have display_name column (migration 6)',
       case when exists (select 1 from information_schema.columns
                         where table_schema = 'public' and table_name = 'profiles' and column_name = 'display_name')
            then 'PASS' else 'FAIL: run migration 6' end
union all
select 'Profiles have professional_role column (migration 6)',
       case when exists (select 1 from information_schema.columns
                         where table_schema = 'public' and table_name = 'profiles' and column_name = 'professional_role')
            then 'PASS' else 'FAIL: run migration 6' end
union all
select 'Profiles have bio column (migration 6)',
       case when exists (select 1 from information_schema.columns
                         where table_schema = 'public' and table_name = 'profiles' and column_name = 'bio')
            then 'PASS' else 'FAIL: run migration 6' end
union all
select 'subtask_status enum type exists (migration 6)',
       case when exists (select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace
                         where n.nspname = 'public' and t.typname = 'subtask_status')
            then 'PASS' else 'FAIL: run migration 6' end
union all
select 'can_manage_subtasks function exists (migration 6)',
       case when exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                         where n.nspname = 'public' and p.proname = 'can_manage_subtasks')
            then 'PASS' else 'FAIL: run migration 6' end
union all
select 'task_activity allows subtask actions (migration 6)',
       case when exists (select 1 from pg_constraint
                         where conrelid = 'public.task_activity'::regclass
                           and contype = 'c'
                           and pg_get_constraintdef(oid) ilike '%subtask_created%'
                           and pg_get_constraintdef(oid) ilike '%subtask_completed%')
            then 'PASS' else 'FAIL: run migration 6' end
union all
select 'handle_new_user function exists (migration 7)',
       case when exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                         where n.nspname = 'public' and p.proname = 'handle_new_user')
            then 'PASS' else 'FAIL: run migration 7' end
union all
select 'Exactly one administrator is set up',
       case when (select count(*) from public.profiles where is_admin and is_active) = 1 then 'PASS'
            else 'CHECK: run admin_setup.sql (expected only after you have created your user)' end;
