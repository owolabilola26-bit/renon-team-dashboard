-- =====================================================================
-- RENON DASHBOARD  |  Migration 3 of 4: Row Level Security (RLS)
-- Run this THIRD. This is the security guard. With RLS on, the database
-- itself refuses anything not allowed, even if someone edits the website
-- code in their browser.
--
-- Anyone not listed in a policy is denied by default.
-- =====================================================================

alter table public.profiles       enable row level security;
alter table public.monthly_goals  enable row level security;
alter table public.tasks          enable row level security;
alter table public.task_followers enable row level security;
alter table public.task_updates   enable row level security;
alter table public.task_activity  enable row level security;

-- ---------- Lock the doors that should never open ----------
-- Visitors who are not signed in get no access to anything.
revoke all on all tables in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;

-- Signed in users can never hard delete tasks/profiles/history, and can never write history directly.
revoke delete on public.profiles       from authenticated;
revoke insert on public.profiles       from authenticated;   -- profiles are created automatically
revoke delete on public.tasks          from authenticated;   -- tasks are soft deleted (is_deleted)
revoke insert, update, delete on public.task_activity from authenticated;
revoke update, delete on public.task_updates          from authenticated;   -- updates are permanent records

-- ---------- profiles ----------
create policy "View team: active members see everyone, anyone sees their own row"
  on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_member());

create policy "Edit profiles: admin edits anyone, members edit only themselves"
  on public.profiles for update to authenticated
  using      (public.is_admin() or (id = auth.uid() and public.is_member()))
  with check (public.is_admin() or (id = auth.uid() and public.is_member()));
-- (Which COLUMNS a member may change is enforced by the protect_profile_changes trigger.)

-- ---------- monthly_goals ----------
create policy "View goals: every active member"
  on public.monthly_goals for select to authenticated
  using (public.is_member());

create policy "Create goals: admin only"
  on public.monthly_goals for insert to authenticated
  with check (public.is_admin());

create policy "Edit goals: admin only"
  on public.monthly_goals for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "Delete goals: admin only"
  on public.monthly_goals for delete to authenticated
  using (public.is_admin());
-- (A goal that still has tasks attached cannot be deleted; the database refuses. Archive it instead.)

-- ---------- tasks ----------
create policy "View tasks: admin sees all; members see only tasks they own or support"
  on public.tasks for select to authenticated
  using (public.can_view_task(id));

create policy "Create tasks: admin only"
  on public.tasks for insert to authenticated
  with check (public.is_admin());

create policy "Update tasks: admin any; owner only their own live tasks"
  on public.tasks for update to authenticated
  using      (public.is_admin() or (public.is_member() and not is_deleted and owner_id = auth.uid()))
  with check (public.is_admin() or (public.is_member() and not is_deleted and owner_id = auth.uid()));
-- (Owners can change only status and progress; enforce_task_rules trigger blocks everything else.)

-- ---------- task_followers ----------
create policy "View partners: admin, or people involved in that task"
  on public.task_followers for select to authenticated
  using (public.can_view_task(task_id));

create policy "Add partners: admin only"
  on public.task_followers for insert to authenticated
  with check (public.is_admin());

create policy "Change partners: admin only"
  on public.task_followers for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "Remove partners: admin only"
  on public.task_followers for delete to authenticated
  using (public.is_admin());

-- ---------- task_updates ----------
create policy "View updates: admin, or people involved in that task"
  on public.task_updates for select to authenticated
  using (public.can_view_task(task_id));

create policy "Post updates: only as yourself, only on tasks you can see"
  on public.task_updates for insert to authenticated
  with check (author_id = auth.uid() and public.can_view_task(task_id));

-- ---------- task_activity ----------
create policy "View history: admin, or people involved in that task"
  on public.task_activity for select to authenticated
  using (public.can_view_task(task_id));
-- (No insert, update or delete policies: only the database triggers write history.)
