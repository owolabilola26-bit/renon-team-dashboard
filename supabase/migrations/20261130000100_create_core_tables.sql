-- =====================================================================
-- RENON DASHBOARD  |  Migration 1 of 4: core tables
-- Run this FIRST. It creates the lists of allowed values (enums) and
-- the six tables the MVP needs. Security rules come in migration 3.
-- =====================================================================

-- ---------- Allowed values ----------
create type public.task_status   as enum ('todo', 'in_progress', 'under_review', 'completed', 'blocked');
create type public.task_priority as enum ('low', 'medium', 'high', 'urgent');
create type public.goal_status   as enum ('active', 'completed', 'archived');

-- ---------- 1. profiles: one row per team member ----------
-- Linked one to one with the sign in account Supabase keeps in auth.users.
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null check (length(trim(full_name)) > 0),
  email       text not null,
  skills      text,                                   -- e.g. "Brand Designer and Developer"
  is_admin    boolean not null default false,         -- true only for the administrator
  is_active   boolean not null default true,          -- false = can no longer use the system
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create unique index profiles_email_unique on public.profiles (lower(email));

-- ---------- 2. monthly_goals ----------
create table public.monthly_goals (
  id               uuid primary key default gen_random_uuid(),
  title            text not null check (length(trim(title)) > 0),
  expected_outcome text not null check (length(trim(expected_outcome)) > 0),
  month            date not null check (extract(day from month) = 1),   -- always the 1st, e.g. 2026-12-01
  deadline         date not null,
  status           public.goal_status not null default 'active',
  created_by       uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint goal_deadline_not_before_month check (deadline >= month)
);

-- ---------- 3. tasks: exactly one primary owner each ----------
create table public.tasks (
  id                   uuid primary key default gen_random_uuid(),
  title                text not null check (length(trim(title)) > 0),
  description          text,
  expected_deliverable text not null check (length(trim(expected_deliverable)) > 0),
  owner_id             uuid not null references public.profiles (id) on delete restrict,
  goal_id              uuid references public.monthly_goals (id) on delete restrict,
  start_date           date,
  due_date             date not null,
  priority             public.task_priority not null default 'medium',
  status               public.task_status   not null default 'todo',
  progress_percent     smallint not null default 0 check (progress_percent between 0 and 100),
  completed_at         timestamptz,
  is_deleted           boolean not null default false,   -- "deleted" tasks are hidden, never erased
  deleted_at           timestamptz,
  created_by           uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  constraint task_start_not_after_due check (start_date is null or start_date <= due_date)
);
create index tasks_owner_idx  on public.tasks (owner_id);
create index tasks_goal_idx   on public.tasks (goal_id);
create index tasks_status_idx on public.tasks (status) where not is_deleted;
create index tasks_due_idx    on public.tasks (due_date) where not is_deleted;

-- ---------- 4. task_followers: up to two follow up partners per task ----------
-- slot 1 = primary follow up partner, slot 2 = optional second partner.
create table public.task_followers (
  id          uuid primary key default gen_random_uuid(),
  task_id     uuid not null references public.tasks (id) on delete cascade,
  user_id     uuid not null references public.profiles (id) on delete restrict,
  slot        smallint not null check (slot in (1, 2)),
  created_at  timestamptz not null default now(),
  constraint one_partner_per_slot  unique (task_id, slot),      -- max two partners
  constraint same_person_once      unique (task_id, user_id)    -- same person cannot fill both slots
);
create index task_followers_user_idx on public.task_followers (user_id);

-- ---------- 5. task_updates: written progress updates ----------
create table public.task_updates (
  id          uuid primary key default gen_random_uuid(),
  task_id     uuid not null references public.tasks (id) on delete cascade,
  author_id   uuid not null default auth.uid() references public.profiles (id) on delete restrict,
  note        text not null check (length(trim(note)) between 1 and 2000),
  created_at  timestamptz not null default now()
);
create index task_updates_task_idx on public.task_updates (task_id, created_at desc);

-- ---------- 6. task_activity: automatic history log ----------
-- Rows here are written by the database itself (see migration 2). Nobody types into this table.
create table public.task_activity (
  id          uuid primary key default gen_random_uuid(),
  task_id     uuid not null references public.tasks (id) on delete cascade,
  actor_id    uuid references public.profiles (id) on delete set null,   -- empty if changed from the SQL editor
  action      text not null check (action in (
                'task_created', 'task_edited', 'status_changed', 'progress_changed',
                'owner_changed', 'follower_added', 'follower_removed',
                'progress_update', 'task_deleted', 'task_restored')),
  details     jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);
create index task_activity_task_idx on public.task_activity (task_id, created_at desc);
