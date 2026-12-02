-- =====================================================================
-- RENON DASHBOARD  |  Migration 6: profile fields and subtasks
-- Run this SIXTH, after migrations 1 to 5.
--
--   1. Profiles get three new fields: display_name, professional_role, bio
--      (the existing "skills" field stays, and is kept as the skills field).
--   2. Closes one small gap: members can no longer change their own created_at.
--   3. Adds the subtasks table with its own security rules.
--   4. Lets the activity history record "subtask created" and "subtask completed".
--
-- This file is ADDITIVE. It does not drop any table or column, does not delete
-- or overwrite any existing data, and does not change any existing security
-- policy. It is safe to run twice.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. New profile fields
-- ---------------------------------------------------------------------
-- display_name      : the name shown on the dashboard. Empty = the site uses full_name.
-- professional_role : free text, e.g. "Brand Designer and Developer". NOT a permission.
-- bio               : short profile description.
-- System permission stays in is_admin / is_active, which members cannot change.
alter table public.profiles
  add column if not exists display_name      text,
  add column if not exists professional_role text,
  add column if not exists bio               text;

-- Sensible size limits. A blank value must be saved as NULL (empty), not as "".
alter table public.profiles drop constraint if exists profiles_display_name_length;
alter table public.profiles add  constraint profiles_display_name_length
  check (display_name is null or length(trim(display_name)) between 1 and 60);

alter table public.profiles drop constraint if exists profiles_professional_role_length;
alter table public.profiles add  constraint profiles_professional_role_length
  check (professional_role is null or length(trim(professional_role)) between 1 and 100);

alter table public.profiles drop constraint if exists profiles_bio_length;
alter table public.profiles add  constraint profiles_bio_length
  check (bio is null or length(trim(bio)) between 1 and 500);

-- "skills" already exists and may hold data. NOT VALID means: the limit applies to every
-- new or edited value, but existing rows are not re-checked, so nothing can fail or be lost.
alter table public.profiles drop constraint if exists profiles_skills_length;
alter table public.profiles add  constraint profiles_skills_length
  check (skills is null or length(skills) <= 500) not valid;

-- Keep what was typed into "skills" before: copy it into professional_role.
-- Only fills empty professional_role values, and leaves "skills" itself untouched.
update public.profiles
   set professional_role = trim(skills)
 where professional_role is null
   and skills is not null
   and length(trim(skills)) between 1 and 100;

-- ---------------------------------------------------------------------
-- 2. Profile protection: also lock created_at for members
-- ---------------------------------------------------------------------
-- Same rule as migration 2 with ONE addition (created_at). Members can still edit
-- full_name, display_name, professional_role, skills and bio on their OWN row only
-- (the row level policy decides the row, this trigger decides the columns).
-- Members still cannot change: id, email, is_admin, is_active, created_at.
create or replace function public.protect_profile_changes()
returns trigger
language plpgsql
as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if new.id         is distinct from old.id
       or new.email      is distinct from old.email
       or new.is_admin   is distinct from old.is_admin
       or new.is_active  is distinct from old.is_active
       or new.created_at is distinct from old.created_at then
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

-- ---------------------------------------------------------------------
-- 3. Subtasks
-- ---------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace
                 where n.nspname = 'public' and t.typname = 'subtask_status') then
    create type public.subtask_status as enum ('todo', 'in_progress', 'done');
  end if;
end;
$$;

create table if not exists public.subtasks (
  id           uuid primary key default gen_random_uuid(),
  task_id      uuid not null references public.tasks (id) on delete cascade,
  title        text not null check (length(trim(title)) between 1 and 200),
  description  text check (description is null or length(description) <= 1000),
  status       public.subtask_status not null default 'todo',
  due_date     date,
  completed_at timestamptz,                       -- the completion indicator; set automatically
  created_by   uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists subtasks_task_idx on public.subtasks (task_id, created_at);

-- Who may CHANGE subtasks of a task: the administrator, or the task's owner while the
-- task is live (not deleted). Follow up partners are intentionally NOT included: they can read only.
-- A separate helper (rather than reading the tasks policies) means these rules cannot
-- silently loosen if the tasks policies ever change.
create or replace function public.can_manage_subtasks(p_task_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select public.is_admin()
      or (
        public.is_member()
        and exists (
          select 1 from public.tasks t
          where t.id = p_task_id
            and not t.is_deleted
            and t.owner_id = auth.uid()
        )
      );
$$;

revoke all on function public.can_manage_subtasks(uuid) from public, anon;
grant execute on function public.can_manage_subtasks(uuid) to authenticated;

-- ---------- Security rules ----------
alter table public.subtasks enable row level security;

-- Same lockdown pattern as migrations 3 and 5.
revoke all on public.subtasks from anon;
revoke truncate, references, trigger on public.subtasks from authenticated;

drop policy if exists "View subtasks: admin, or people involved in that task" on public.subtasks;
create policy "View subtasks: admin, or people involved in that task"
  on public.subtasks for select to authenticated
  using (public.can_view_task(task_id));

drop policy if exists "Add subtasks: admin, or the task owner" on public.subtasks;
create policy "Add subtasks: admin, or the task owner"
  on public.subtasks for insert to authenticated
  with check (public.can_manage_subtasks(task_id));

drop policy if exists "Edit subtasks: admin, or the task owner" on public.subtasks;
create policy "Edit subtasks: admin, or the task owner"
  on public.subtasks for update to authenticated
  using      (public.can_manage_subtasks(task_id))
  with check (public.can_manage_subtasks(task_id));

drop policy if exists "Delete subtasks: admin, or the task owner" on public.subtasks;
create policy "Delete subtasks: admin, or the task owner"
  on public.subtasks for delete to authenticated
  using (public.can_manage_subtasks(task_id));

-- ---------- Column rules and automatic fields ----------
create or replace function public.enforce_subtask_rules()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    -- Nobody can pretend someone else created the subtask, or back date it.
    if auth.uid() is not null then
      new.created_by := auth.uid();
    end if;
    new.created_at := now();

    -- A sensible cap so a task cannot be flooded with subtasks.
    if (select count(*) from public.subtasks where task_id = new.task_id) >= 50 then
      raise exception 'A task can have at most 50 subtasks.' using errcode = '23514';
    end if;

    new.completed_at := case when new.status = 'done' then now() else null end;
    return new;
  end if;

  -- UPDATE
  if new.task_id is distinct from old.task_id then
    raise exception 'A subtask cannot be moved to another task.' using errcode = '42501';
  end if;
  if new.created_by is distinct from old.created_by or new.created_at is distinct from old.created_at then
    raise exception 'The creator and created date of a subtask cannot be changed.' using errcode = '42501';
  end if;

  if new.status = 'done' then
    new.completed_at := case when old.status = 'done' then old.completed_at else now() end;
  else
    new.completed_at := null;
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_subtask_rules() from public, anon, authenticated;

drop trigger if exists subtasks_b_enforce_rules on public.subtasks;
create trigger subtasks_b_enforce_rules
  before insert or update on public.subtasks
  for each row execute function public.enforce_subtask_rules();

drop trigger if exists subtasks_c_set_updated_at on public.subtasks;
create trigger subtasks_c_set_updated_at
  before update on public.subtasks
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 4. Activity history: subtask events
-- ---------------------------------------------------------------------
-- The list of allowed actions is a check rule. Replace it with the same list plus two
-- new entries. Every existing history row already satisfies the longer list.
do $$
declare
  r record;
begin
  for r in
    select conname from pg_constraint
    where conrelid = 'public.task_activity'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%task_created%'
  loop
    execute format('alter table public.task_activity drop constraint %I', r.conname);
  end loop;
end;
$$;

alter table public.task_activity
  add constraint task_activity_action_check
  check (action in (
    'task_created', 'task_edited', 'status_changed', 'progress_changed',
    'owner_changed', 'follower_added', 'follower_removed',
    'progress_update', 'task_deleted', 'task_restored',
    'subtask_created', 'subtask_completed'));

create or replace function public.log_subtask_changes()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.task_activity (task_id, actor_id, action, details)
    values (new.task_id, auth.uid(), 'subtask_created',
            jsonb_build_object('subtask_id', new.id, 'title', left(new.title, 200)));
  elsif new.status = 'done' and old.status <> 'done' then
    insert into public.task_activity (task_id, actor_id, action, details)
    values (new.task_id, auth.uid(), 'subtask_completed',
            jsonb_build_object('subtask_id', new.id, 'title', left(new.title, 200)));
  end if;
  return new;
end;
$$;

revoke all on function public.log_subtask_changes() from public, anon, authenticated;

drop trigger if exists subtasks_log_changes on public.subtasks;
create trigger subtasks_log_changes
  after insert or update on public.subtasks
  for each row execute function public.log_subtask_changes();
