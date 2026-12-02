-- =====================================================================
-- RENON DASHBOARD  |  Migration 2 of 4: functions and triggers
-- Run this SECOND. These are the "automatic rules" of the database:
--   * a profile is created whenever you add a user
--   * members cannot edit things only the administrator may edit
--   * every important change is written to the activity history
-- =====================================================================

-- ---------- Keep updated_at fresh ----------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_set_updated_at      before update on public.profiles      for each row execute function public.set_updated_at();
create trigger monthly_goals_set_updated_at before update on public.monthly_goals for each row execute function public.set_updated_at();
create trigger tasks_c_set_updated_at       before update on public.tasks         for each row execute function public.set_updated_at();

-- ---------- Permission helpers (used by the security rules) ----------
-- "security definer" lets these look at the profiles table even though
-- the person asking has limited access. They only ever return true/false.

create or replace function public.is_member()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and is_active);
$$;

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and is_active and is_admin);
$$;

-- Can the signed in person see this task?
-- Yes if: administrator, OR the task is not deleted AND they are its owner or a follow up partner.
create or replace function public.can_view_task(p_task_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select public.is_admin()
      or (
        public.is_member()
        and exists (
          select 1
          from public.tasks t
          where t.id = p_task_id
            and not t.is_deleted
            and (
              t.owner_id = auth.uid()
              or exists (
                select 1 from public.task_followers f
                where f.task_id = t.id and f.user_id = auth.uid()
              )
            )
        )
      );
$$;

revoke all on function public.is_member()            from public, anon;
revoke all on function public.is_admin()             from public, anon;
revoke all on function public.can_view_task(uuid)    from public, anon;
grant execute on function public.is_member()         to authenticated;
grant execute on function public.is_admin()          to authenticated;
grant execute on function public.can_view_task(uuid) to authenticated;

-- ---------- Create a profile automatically for every new user ----------
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Profiles: protect the sensitive columns ----------
-- Members may edit their own name and skills only.
-- Nobody can lock themselves out by removing their own admin access.
-- (When auth.uid() is empty, the change is coming from the Supabase SQL editor, which is trusted.)
create or replace function public.protect_profile_changes()
returns trigger
language plpgsql
as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if new.id is distinct from old.id
       or new.email is distinct from old.email
       or new.is_admin is distinct from old.is_admin
       or new.is_active is distinct from old.is_active then
      raise exception 'Only an administrator can change email, role or active status.' using errcode = '42501';
    end if;
  end if;

  if auth.uid() is not null and old.id = auth.uid() then
    if (old.is_admin and not new.is_admin) or (old.is_active and not new.is_active) then
      raise exception 'You cannot remove your own administrator access or deactivate your own account.' using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

create trigger profiles_protect_changes
  before update on public.profiles
  for each row execute function public.protect_profile_changes();

-- ---------- Tasks: enforce who may change what ----------
-- The security rules decide WHICH rows a member can update (their own tasks).
-- This trigger decides WHICH COLUMNS. Members may only change status and progress,
-- and only the administrator can mark a task Completed (members send it to Under Review).
create or replace function public.enforce_task_rules()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  -- 1) Member limits (skipped for the administrator and for the SQL editor)
  if tg_op = 'UPDATE' and auth.uid() is not null and not public.is_admin() then
    if (new.title, new.description, new.expected_deliverable, new.owner_id, new.goal_id,
        new.start_date, new.due_date, new.priority, new.is_deleted, new.deleted_at,
        new.created_by, new.created_at)
       is distinct from
       (old.title, old.description, old.expected_deliverable, old.owner_id, old.goal_id,
        old.start_date, old.due_date, old.priority, old.is_deleted, old.deleted_at,
        old.created_by, old.created_at) then
      raise exception 'Only the administrator can change task details, deadlines, priority or ownership.' using errcode = '42501';
    end if;

    if new.status = 'completed' and old.status <> 'completed' then
      raise exception 'Only the administrator can mark a task Completed. Move it to Under Review instead.' using errcode = '42501';
    end if;

    if old.status = 'completed' and new.status <> 'completed' then
      raise exception 'Only the administrator can reopen a completed task.' using errcode = '42501';
    end if;
  end if;

  -- 2) The owner must be an active team member
  if tg_op = 'INSERT' or new.owner_id is distinct from old.owner_id then
    if not exists (select 1 from public.profiles where id = new.owner_id and is_active) then
      raise exception 'The task owner must be an active team member.';
    end if;
  end if;

  -- 3) The owner cannot also be a follow up partner on the same task
  if tg_op = 'UPDATE' and new.owner_id is distinct from old.owner_id then
    if exists (select 1 from public.task_followers where task_id = new.id and user_id = new.owner_id) then
      raise exception 'This person is a follow up partner on the task. Remove them as a partner before making them the owner.';
    end if;
  end if;

  -- 4) Automatic timestamps
  if new.status = 'completed' then
    if tg_op = 'INSERT' or old.status <> 'completed' then
      new.completed_at := now();
    else
      new.completed_at := old.completed_at;
    end if;
  else
    new.completed_at := null;
  end if;

  if new.is_deleted then
    if tg_op = 'INSERT' or not old.is_deleted then
      new.deleted_at := now();
    else
      new.deleted_at := old.deleted_at;
    end if;
  else
    new.deleted_at := null;
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_task_rules() from public, anon, authenticated;

create trigger tasks_b_enforce_rules
  before insert or update on public.tasks
  for each row execute function public.enforce_task_rules();

-- ---------- Follow up partners: sanity rules ----------
create or replace function public.enforce_follower_rules()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if exists (select 1 from public.tasks where id = new.task_id and owner_id = new.user_id) then
    raise exception 'The task owner cannot also be a follow up partner.';
  end if;

  if not exists (select 1 from public.profiles where id = new.user_id and is_active) then
    raise exception 'A follow up partner must be an active team member.';
  end if;

  if new.slot = 2 and not exists (
    select 1 from public.task_followers
    where task_id = new.task_id and slot = 1 and id is distinct from new.id
  ) then
    raise exception 'Add the primary follow up partner (slot 1) before the second partner (slot 2).';
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_follower_rules() from public, anon, authenticated;

create trigger task_followers_enforce_rules
  before insert or update on public.task_followers
  for each row execute function public.enforce_follower_rules();

-- ---------- Activity history (written automatically) ----------
create or replace function public.log_task_changes()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  changed text[];
begin
  if tg_op = 'INSERT' then
    insert into public.task_activity (task_id, actor_id, action, details)
    values (new.id, auth.uid(), 'task_created',
            jsonb_build_object('title', new.title, 'owner_id', new.owner_id));
    return new;
  end if;

  if new.status is distinct from old.status then
    insert into public.task_activity (task_id, actor_id, action, details)
    values (new.id, auth.uid(), 'status_changed',
            jsonb_build_object('from', old.status, 'to', new.status));
  end if;

  if new.progress_percent is distinct from old.progress_percent then
    insert into public.task_activity (task_id, actor_id, action, details)
    values (new.id, auth.uid(), 'progress_changed',
            jsonb_build_object('from', old.progress_percent, 'to', new.progress_percent));
  end if;

  if new.owner_id is distinct from old.owner_id then
    insert into public.task_activity (task_id, actor_id, action, details)
    values (new.id, auth.uid(), 'owner_changed',
            jsonb_build_object('from', old.owner_id, 'to', new.owner_id));
  end if;

  if new.is_deleted is distinct from old.is_deleted then
    insert into public.task_activity (task_id, actor_id, action, details)
    values (new.id, auth.uid(),
            case when new.is_deleted then 'task_deleted' else 'task_restored' end,
            '{}'::jsonb);
  end if;

  changed := array_remove(array[
    case when new.title                is distinct from old.title                then 'title' end,
    case when new.description          is distinct from old.description          then 'description' end,
    case when new.expected_deliverable is distinct from old.expected_deliverable then 'expected_deliverable' end,
    case when new.goal_id              is distinct from old.goal_id              then 'goal' end,
    case when new.start_date           is distinct from old.start_date           then 'start_date' end,
    case when new.due_date             is distinct from old.due_date             then 'due_date' end,
    case when new.priority             is distinct from old.priority             then 'priority' end
  ], null);

  if coalesce(array_length(changed, 1), 0) > 0 then
    insert into public.task_activity (task_id, actor_id, action, details)
    values (new.id, auth.uid(), 'task_edited', jsonb_build_object('fields', to_jsonb(changed)));
  end if;

  return new;
end;
$$;

revoke all on function public.log_task_changes() from public, anon, authenticated;

create trigger tasks_log_changes
  after insert or update on public.tasks
  for each row execute function public.log_task_changes();

create or replace function public.log_follower_changes()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.task_activity (task_id, actor_id, action, details)
    values (new.task_id, auth.uid(), 'follower_added',
            jsonb_build_object('user_id', new.user_id, 'slot', new.slot));
    return new;
  end if;

  -- On delete: skip logging if the whole task is being removed (nothing to attach the log to)
  if exists (select 1 from public.tasks where id = old.task_id) then
    insert into public.task_activity (task_id, actor_id, action, details)
    values (old.task_id, auth.uid(), 'follower_removed',
            jsonb_build_object('user_id', old.user_id, 'slot', old.slot));
  end if;
  return old;
end;
$$;

revoke all on function public.log_follower_changes() from public, anon, authenticated;

create trigger task_followers_log_insert after insert on public.task_followers for each row execute function public.log_follower_changes();
create trigger task_followers_log_delete after delete on public.task_followers for each row execute function public.log_follower_changes();

create or replace function public.log_task_update()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.task_activity (task_id, actor_id, action, details)
  values (new.task_id, new.author_id, 'progress_update',
          jsonb_build_object('note', left(new.note, 200)));
  return new;
end;
$$;

revoke all on function public.log_task_update() from public, anon, authenticated;

create trigger task_updates_log_insert
  after insert on public.task_updates
  for each row execute function public.log_task_update();
