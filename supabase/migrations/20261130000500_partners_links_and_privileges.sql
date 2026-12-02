-- =====================================================================
-- RENON DASHBOARD  |  Migration 5 of 5: corrections from the audit
-- Run this FIFTH, after migrations 1 to 4. It does four things:
--
--   1. Adds reference links to tasks
--   2. Makes a primary follow up partner REQUIRED on every task
--      (a second partner stays optional, and can never exist alone)
--   3. Adds create_task_with_partners(), the one safe way to create a task
--      together with its partner(s) in a single step
--   4. Removes database permissions signed in users do not need
--
-- It does not change or remove anything from migrations 1 to 4, and it is
-- safe to run twice.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Reference links on tasks
-- ---------------------------------------------------------------------
-- Stored as a list of web addresses (Drive, Figma, and so on).
-- The database only accepts addresses starting with http:// or https://, at most 20 per task,
-- so a harmful link such as "javascript:..." can never be saved.
create or replace function public.are_valid_links(links text[])
returns boolean
language sql immutable
as $$
  select coalesce(bool_and(l ~* '^https?://[^[:space:]]+$' and length(l) <= 2000), true)
  from unnest(links) as l;
$$;

alter table public.tasks
  add column if not exists reference_links text[] not null default '{}';

alter table public.tasks drop constraint if exists tasks_reference_links_valid;
alter table public.tasks
  add constraint tasks_reference_links_valid
  check (
    cardinality(reference_links) <= 20
    and array_position(reference_links, null) is null
    and public.are_valid_links(reference_links)
  );
-- Who may edit this column is unchanged: the administrator, and the task's own owner.
-- (Owners were already allowed to change anything not listed as admin only in migration 2.)

-- ---------------------------------------------------------------------
-- 2. A primary follow up partner (slot 1) is required on every task
-- ---------------------------------------------------------------------
-- "Deferred" means the database checks this at the END of the save, not in the middle.
-- That lets a task and its partner be saved together, in either order, but never
-- lets a task stay saved without a primary partner. If the check fails, the whole
-- save is cancelled and nothing is kept.
create or replace function public.enforce_primary_partner()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_task_ids uuid[];
  v_id       uuid;
begin
  if tg_table_name = 'tasks' then
    v_task_ids := array[new.id];
  elsif tg_op = 'DELETE' then
    v_task_ids := array[old.task_id];
  else
    v_task_ids := array[old.task_id, new.task_id];
  end if;

  foreach v_id in array v_task_ids loop
    -- (If the whole task no longer exists, there is nothing to check.)
    if exists (select 1 from public.tasks where id = v_id)
       and not exists (select 1 from public.task_followers where task_id = v_id and slot = 1) then
      raise exception 'Every task must have a primary follow up partner (slot 1). Create tasks with create_task_with_partners, and change the primary partner by editing that row rather than deleting it.'
        using errcode = '23514';
    end if;
  end loop;

  return null;
end;
$$;

revoke all on function public.enforce_primary_partner() from public, anon, authenticated;

drop trigger if exists tasks_require_primary_partner on public.tasks;
create constraint trigger tasks_require_primary_partner
  after insert on public.tasks
  deferrable initially deferred
  for each row execute function public.enforce_primary_partner();

drop trigger if exists followers_keep_primary_partner on public.task_followers;
create constraint trigger followers_keep_primary_partner
  after update or delete on public.task_followers
  deferrable initially deferred
  for each row execute function public.enforce_primary_partner();

-- Because slot 1 is now always required, a second partner (slot 2) can never exist alone:
--   * migration 2 already refuses to ADD slot 2 when slot 1 is missing, and
--   * the two rules above refuse any save that would leave a task without slot 1.

-- ---------------------------------------------------------------------
-- 3. The safe way to create a task: task + partner(s) in one step
-- ---------------------------------------------------------------------
-- The website will call this instead of inserting into tasks directly. It runs as the
-- person calling it, so every existing security rule still applies (and it checks for
-- the administrator first, to give a clear message). If any part fails, nothing is saved.
create or replace function public.create_task_with_partners(
  p_title                text,
  p_expected_deliverable text,
  p_owner_id             uuid,
  p_due_date             date,
  p_primary_partner_id   uuid,
  p_description          text                 default null,
  p_goal_id              uuid                 default null,
  p_start_date           date                 default null,
  p_priority             public.task_priority default 'medium',
  p_reference_links      text[]               default '{}',
  p_second_partner_id    uuid                 default null
)
returns uuid
language plpgsql
set search_path = public
as $$
declare
  v_task_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Only the administrator can create tasks.' using errcode = '42501';
  end if;

  if p_primary_partner_id is null then
    raise exception 'A primary follow up partner is required for every task.' using errcode = '23514';
  end if;

  if p_second_partner_id is not null and p_second_partner_id = p_primary_partner_id then
    raise exception 'The second follow up partner must be a different person from the primary partner.' using errcode = '23514';
  end if;

  insert into public.tasks (
    title, description, expected_deliverable, owner_id, goal_id,
    start_date, due_date, priority, reference_links
  )
  values (
    p_title, p_description, p_expected_deliverable, p_owner_id, p_goal_id,
    p_start_date, p_due_date, p_priority, coalesce(p_reference_links, '{}')
  )
  returning id into v_task_id;

  insert into public.task_followers (task_id, user_id, slot)
  values (v_task_id, p_primary_partner_id, 1);

  if p_second_partner_id is not null then
    insert into public.task_followers (task_id, user_id, slot)
    values (v_task_id, p_second_partner_id, 2);
  end if;

  return v_task_id;
end;
$$;

revoke all on function public.create_task_with_partners(
  text, text, uuid, date, uuid, text, uuid, date, public.task_priority, text[], uuid
) from public, anon;
grant execute on function public.create_task_with_partners(
  text, text, uuid, date, uuid, text, uuid, date, public.task_priority, text[], uuid
) to authenticated;

-- ---------------------------------------------------------------------
-- 4. Remove permissions signed in users do not need
-- ---------------------------------------------------------------------
-- TRUNCATE (empty a whole table) is not covered by Row Level Security, so nobody
-- using the website's connection should hold it. REFERENCES and TRIGGER are also unnecessary.
revoke truncate, references, trigger on all tables in schema public from authenticated;
alter default privileges in schema public revoke truncate, references, trigger on tables from authenticated;
