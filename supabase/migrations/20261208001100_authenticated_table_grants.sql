-- The RLS policies define which rows authenticated users may access, but
-- policies do not grant SQL privileges. Give the API role the table-level
-- privileges needed to reach those policies, then preserve the app's
-- intentional write restrictions.
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;

-- Profiles are created by the auth trigger; task deletion is a soft delete.
revoke insert, delete on public.profiles from authenticated;
revoke delete on public.tasks from authenticated;

-- History rows are append-only and written by database functions/triggers.
revoke insert, update, delete on public.task_activity from authenticated;
revoke update, delete on public.task_updates from authenticated;

-- Keep future public tables reachable by authenticated API users as well.
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;
