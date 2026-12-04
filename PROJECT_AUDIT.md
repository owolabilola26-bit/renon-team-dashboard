# PROJECT AUDIT — RENON TEAM DASHBOARD

Generated: 2026-12-03 (read-only inspection, no changes made except this file)

This document is a complete, read-only audit of the Renon Team Dashboard project. It is intended for another AI assistant to continue the work without seeing the code directly.

---

## 1. PROJECT BASICS

### Framework and versions

**Active application (frontend/)** — Next.js application:
- Framework: Next.js 14.2.15 (App Router)
- React: ^18
- TypeScript: ^5
- Tailwind CSS: ^3.4.1
- Styling: Tailwind CSS with CSS custom properties (brand color tokens)
- Supabase client library: @supabase/ssr ^0.12.7 and @supabase/supabase-js ^2.120.0
- Font library: @fontsource/poppins ^5.3.0
- Icons: lucide-react ^1.87.0
- Package manager: npm (package-lock.json present)
- Scripts: dev, build, start, lint

**Original application (renon-dashboard/)** — Vite application (preserved as reference, NOT active):
- Framework: Vite 6.0.0
- React: 18.3.1
- TypeScript: ~5.6.3
- Tailwind CSS: ^3.4.16
- Supabase client: @supabase/supabase-js ^2.45.0
- Router: react-router-dom ^6.28.0
- Icons: lucide-react ^0.462.0
- Package manager: npm

Node version: Not specified in project files. Package.json devDependencies reference @types/node ^20 (frontend) and ^22.20.7 (renon-dashboard).

### Folder structure (3 levels deep, ignoring node_modules and .next)

```
Renon Team Dashboard/
├── .gitignore                                  (properly named root gitignore)
├── gitignore                                   (misnamed root gitignore — no leading dot)
├── gitignore:Zone.Identifier                   (Windows ADS artifact)
├── README.md                                   (project documentation)
├── frontend/
│   ├── .env.local                              (contains real Supabase URL + anon key — NOT committed)
│   ├── .eslintrc.json
│   ├── .gitignore                              (excludes node_modules, .next, .env*.local, etc.)
│   ├── next.config.mjs
│   ├── postcss.config.mjs
│   ├── tailwind.config.ts
│   ├── tsconfig.json
│   ├── package.json
│   ├── package-lock.json
│   ├── README.md
│   ├── next-env.d.ts
│   ├── public/
│   │   ├── renon-symbol.svg
│   │   ├── renon-wordmark.svg
│   │   ├── favicon.svg
│   │   └── fonts/
│   │       └── README.txt
│   └── src/
│       ├── app/
│       │   ├── layout.tsx
│       │   ├── page.tsx                          (Dashboard)
│       │   ├── globals.css
│       │   ├── login/page.tsx
│       │   ├── signup/page.tsx
│       │   ├── tasks/page.tsx
│       │   ├── tasks/new/page.tsx
│       │   ├── tasks/[id]/page.tsx
│       │   ├── goals/page.tsx
│       │   ├── profile/page.tsx
│       │   ├── admin/page.tsx
│       │   ├── team/page.tsx
│       │   ├── my-tasks/page.tsx
│       │   ├── follow-up/page.tsx
│       │   ├── activity/page.tsx
│       │   ├── settings/page.tsx
│       │   └── not-found/page.tsx
│       ├── components/
│       │   ├── ProtectedPage.tsx
│       │   ├── common/
│       │   │   ├── Logo.tsx
│       │   │   ├── EmptyState.tsx
│       │   │   ├── PageHeader.tsx
│       │   │   ├── ThemeToggle.tsx
│       │   │   └── FullScreenMessage.tsx
│       │   └── layout/
│       │       ├── AppShell.tsx
│       │       ├── Sidebar.tsx
│       │       └── navItems.ts
│       ├── features/
│       │   ├── auth/
│       │   │   ├── AuthProvider.tsx
│       │   │   └── RouteGuards.tsx
│       │   └── theme/
│       │       └── ThemeProvider.tsx
│       ├── lib/
│       │   └── supabase.ts
│       ├── services/
│       │   ├── profileService.ts
│       │   └── signupService.ts
│       ├── types/
│       │   └── database.ts
│       └── utils/
│           └── displayName.ts
├── renon-dashboard/                            (original Vite project — preserved as reference)
│   ├── .env.example                            (template only — no .env present)
│   ├── .gitignore
│   ├── index.html
│   ├── package.json
│   ├── package-lock.json
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   ├── tsconfig.json
│   ├── vite.config.ts
│   ├── README.md
│   ├── public/
│   │   ├── renon-symbol.svg
│   │   ├── renon-wordmark.svg
│   │   ├── favicon.svg
│   │   ├── _redirects
│   │   └── fonts/
│   │       └── README.txt
│   └── src/
│       ├── App.tsx
│       ├── index.css
│       ├── main.tsx
│       ├── vite-env.d.ts
│       ├── components/
│       │   ├── common/   (Logo, EmptyState, PageHeader, ThemeToggle, FullScreenMessage)
│       │   └── layout/   (AppShell, Sidebar, navItems)
│       ├── features/
│       │   ├── auth/   (AuthProvider, RouteGuards)
│       │   └── theme/  (ThemeProvider)
│       ├── lib/
│       │   └── supabase.ts
│       ├── pages/      (Login, MemberDashboard, AdminDashboard, Tasks, MyTasks, FollowUpTasks, MonthlyGoals, Activity, Profile, Settings, TeamMembers, NotFound)
│       ├── services/
│       │   └── profileService.ts
│       ├── types/
│       │   └── database.ts
│       └── utils/
│           └── displayName.ts
├── supabase/
│   ├── config.jsonc
│   ├── README.md
│   ├── admin_setup.sql
│   ├── verify_setup.sql
│   ├── migrations/
│   │   ├── 20261130000100_create_core_tables.sql
│   │   ├── 20261130000200_functions_and_triggers.sql
│   │   ├── 20261130000300_row_level_security.sql
│   │   ├── 20261130000400_progress_functions.sql
│   │   ├── 20261130000500_partners_links_and_privileges.sql
│   │   ├── 20261201000600_profile_fields_and_subtasks.sql
│   │   └── 20261202000700_self_signup_pending_approval.sql
│   ├── tests/
│   │   ├── rls_verification.sql
│   │   ├── rls_verification_migration6.sql
│   │   └── rls_verification_migration7.sql
│   ├── snippets/
│   ├── .branches/
│   └── .temp/                                  (contains start-secrets with docker.env — has secrets, NOT committed)
```

### Old Vite project

Yes, the old Vite project (`renon-dashboard/`) is still in the repo. It is preserved as a reference for branding, design, requirements, and existing components. It is NOT the active application. It contains mostly EmptyState placeholder pages.

### Git status

- Current branch: `main`
- Last 15 commit messages (only 3 total):
  1. `b361b98` merge: integrate remote main with local supabase project
  2. `a9d8e06` Initial commit
  3. `d867195` initial commit: Renon Team Dashboard supabase project
- Uncommitted changes:
  - Modified: `README.md`, `supabase/.temp/cli-latest`
  - Untracked: `.gitignore`, `frontend/`, `renon-dashboard/`, `supabase/snippets/`
- Neither frontend folder nor the renon-dashboard folder has been committed.

### Hosting configuration

- No hosting platform is actively configured (no Vercel, no Cloudflare Pages integration in code).
- `renon-dashboard/public/_redirects` exists for Cloudflare Pages SPA routing (`/* /index.html 200`).
- `frontend/frontend/README.md` mentions Vercel deployment but no Vercel config files exist in the repo.
- Environment variable names needed:
  - `NEXT_PUBLIC_SUPABASE_URL` (Supabase project URL)
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Supabase publishable/anon key)
- `frontend/.env.local` exists locally with real values but is NOT tracked by Git.

---

## 2. DATABASE MIGRATIONS

### Migration files in order

1. `20261130000100_create_core_tables.sql` — Creates core tables (profiles, monthly_goals, tasks, task_followers, task_updates, task_activity)
2. `20261130000200_functions_and_triggers.sql` — Creates functions (is_admin, is_member, can_view_task, handle_new_user, set_updated_at, etc.) and triggers
3. `20261130000300_row_level_security.sql` — Enables RLS on all tables, creates policies
4. `20261130000400_progress_functions.sql` — Creates get_team_progress(), get_goal_progress() functions
5. `20261130000500_partners_links_and_privileges.sql` — Creates create_task_with_partners() RPC, task_followers triggers, reference_links column
6. `20261201000600_profile_fields_and_subtasks.sql` — Adds profile fields (display_name, professional_role, bio), creates subtasks table, subtask triggers
7. `20261202000700_self_signup_pending_approval.sql` — Updates handle_new_user() to set is_active=false, is_admin=false on new signups

### Full SQL of migration 6 (20261201000600_profile_fields_and_subtasks.sql)

```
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
```

### Full SQL of migration 7 (20261202000700_self_signup_pending_approval.sql)

```
-- =====================================================================
-- RENON DASHBOARD  |  Migration 7: self sign-up, pending approval
-- Run this SEVENTH, after migrations 1 to 6.
--
-- Team members can now create their own account from the website.
-- To keep strangers out, EVERY new account starts INACTIVE ("pending").
-- A pending account can sign in but sees nothing: no team, no tasks, no goals.
-- The administrator switches the account on (is_active = true) to approve it.
--
-- Existing accounts are NOT changed. Safe to run twice.
-- =====================================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, is_active)
  values (
    new.id,
    new.email,
    left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1)), 100),
    false            -- pending until an administrator approves
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;
-- (The on_auth_user_created trigger from migration 2 keeps calling this same function.)
```

### Were migrations 1 to 5 edited after creation?

Could not determine from available git history. Only 3 commits exist in the repo, all of which are merge/initial commits. The migration files were likely all created in the initial commit. No evidence of post-creation edits to migrations 1-5 is available from git history (only 3 total commits, none appear to be migration edits).

### Database tables, columns, types, and defaults

**profiles**
| Column | Type | Default |
|--------|------|---------|
| id | uuid | (from auth.users) |
| full_name | text | — |
| display_name | text | null |
| email | text | — |
| professional_role | text | null |
| skills | text | null |
| bio | text | null |
| is_admin | boolean | — |
| is_active | boolean | — |
| created_at | timestamptz | now() |
| updated_at | timestamptz | now() |

**monthly_goals**
| Column | Type | Default |
|--------|------|---------|
| id | uuid | gen_random_uuid() |
| title | text | — |
| expected_outcome | text | — |
| month | text | — |
| deadline | date | null |
| status | text | — |
| created_at | timestamptz | now() |
| updated_at | timestamptz | now() |

**tasks**
| Column | Type | Default |
|--------|------|---------|
| id | uuid | gen_random_uuid() |
| title | text | — |
| description | text | null |
| expected_deliverable | text | — |
| owner_id | uuid | — |
| goal_id | uuid | null |
| start_date | date | null |
| due_date | date | null |
| priority | text (USER-DEFINED enum) | — |
| status | text (USER-DEFINED enum) | — |
| progress_percent | smallint | — |
| reference_links | text[] | — |
| is_deleted | boolean | — |
| deleted_at | timestamptz | null |
| created_by | uuid | null |
| created_at | timestamptz | now() |
| updated_at | timestamptz | now() |

**task_followers**
| Column | Type | Default |
|--------|------|---------|
| id | uuid | — |
| task_id | uuid | — |
| user_id | uuid | — |
| slot | integer | — |
| created_at | timestamptz | — |

**task_updates**
| Column | Type | Default |
|--------|------|---------|
| id | uuid | — |
| task_id | uuid | — |
| actor_id | uuid | — |
| note | text | — |
| created_at | timestamptz | — |

**task_activity**
| Column | Type | Default |
|--------|------|---------|
| id | uuid | — |
| task_id | uuid | null |
| actor_id | uuid | null |
| action | text | — |
| details | jsonb | null |
| created_at | timestamptz | — |

**subtasks**
| Column | Type | Default |
|--------|------|---------|
| id | uuid | gen_random_uuid() |
| task_id | uuid | — |
| title | text | — |
| description | text | null |
| status | subtask_status (enum: todo, in_progress, done) | 'todo' |
| due_date | date | null |
| completed_at | timestamptz | null |
| created_by | uuid | auth.uid() |
| created_at | timestamptz | now() |
| updated_at | timestamptz | now() |

### Row Level Security policies (plain English)

All 7 tables have RLS enabled. `anon` has no table access. `authenticated` cannot TRUNCATE, REFERENCES, or TRIGGER on any table.

| Table | Policy | Action | Who is allowed |
|-------|--------|--------|----------------|
| profiles | View team | SELECT | Active members see everyone; anyone sees their own row |
| profiles | Edit profiles | UPDATE | Admin edits anyone; members edit only themselves (via trigger protect_profile_changes) |
| monthly_goals | View goals | SELECT | Every active member |
| monthly_goals | Create goals | INSERT | Admin only |
| monthly_goals | Edit goals | UPDATE | Admin only |
| monthly_goals | Delete goals | DELETE | Admin only |
| tasks | View tasks | SELECT | Admin sees all; members see only tasks they own or follow |
| tasks | Create tasks | INSERT | Admin only |
| tasks | Update tasks | UPDATE | Admin any; owner only their own live (not deleted) tasks |
| task_followers | View partners | SELECT | Admin, or people involved in that task |
| task_followers | Add partners | INSERT | Admin only |
| task_followers | Change partners | UPDATE | Admin only |
| task_followers | Remove partners | DELETE | Admin only |
| task_updates | View updates | SELECT | Admin, or people involved in that task |
| task_updates | Post updates | INSERT | Only as yourself, only on tasks you can see |
| subtasks | View subtasks | SELECT | Admin, or people involved in that task |
| subtasks | Add subtasks | INSERT | Admin, or the task owner |
| subtasks | Edit subtasks | UPDATE | Admin, or the task owner |
| subtasks | Delete subtasks | DELETE | Admin, or the task owner |
| task_activity | View history | SELECT | Admin, or people involved in that task |

### Database functions and triggers

| Function/Trigger | Purpose |
|-----------------|---------|
| is_admin() | Returns true if current user is an admin |
| is_member() | Returns true if current user is an active member |
| can_view_task(task_id) | Returns true if user can view a given task |
| handle_new_user() | Trigger on auth.users insert — creates profile row with is_active=false, is_admin=false |
| set_updated_at() | Trigger function — updates updated_at column on row update |
| protect_profile_changes() | Trigger — prevents non-admins from changing id, email, is_admin, is_active, created_at |
| can_manage_subtasks(task_id) | Returns true if user can manage subtasks of a task |
| enforce_subtask_rules() | Trigger — sets created_by/created_at, enforces 50-subtask cap, manages completed_at |
| log_subtask_changes() | Trigger — logs subtask_created and subtask_completed to task_activity |
| get_team_progress() | Function — returns team progress summary |
| get_goal_progress() | Function — returns goal progress summary |
| create_task_with_partners() | RPC — admin-only task creation with follower assignment |
| on_auth_user_created | Trigger on auth.users — calls handle_new_user() |
| subtasks_b_enforce_rules | Before insert/update trigger on subtasks — enforces subtask rules |
| subtasks_c_set_updated_at | Before update trigger on subtasks — updates updated_at |
| subtasks_log_changes | After insert/update trigger on subtasks — logs to task_activity |
| tasks_b_enforce_rules | Before insert/update trigger on tasks — enforces task rules |
| tasks_c_set_updated_at | Before update trigger on tasks — updates updated_at |
| tasks_log_changes | After insert/update trigger on tasks — logs to task_activity |
| tasks_require_primary_partner | Trigger — ensures every task has a primary follow-up partner |
| followers_keep_primary_partner | Trigger — ensures at least one primary partner remains |
| monthly_goals_set_updated_at | Trigger — updates updated_at on goals |
| profiles_protect_changes | Trigger on profiles — calls protect_profile_changes() |
| profiles_set_updated_at | Trigger — updates updated_at on profiles |

---

## 3. EVERY PAGE AND ROUTE

| URL | File path | Access | Data source | Description |
|-----|-----------|--------|-------------|-------------|
| `/` | `frontend/src/app/page.tsx` | Signed in (ProtectedPage) | Real Supabase query for pending count (admin only); stats cards show hard-coded `0` | Dashboard with Goals/Active Tasks/Completed Tasks stats cards (all hard-coded 0), "Waiting for Approval" notification (admin only, real count), Welcome back section |
| `/login` | `frontend/src/app/login/page.tsx` | Public | None (form only) | Email/password sign-in form, "Create one" link to /signup, theme toggle |
| `/signup` | `frontend/src/app/signup/page.tsx` | Public | None (form only) | Self-registration form (full name, email, password, confirm password), success state |
| `/tasks` | `frontend/src/app/tasks/page.tsx` | Signed in (ProtectedPage) | **Placeholder** — shows a single hard-coded "Sample Task" row, not real data | Task listing table with columns: Title, Owner, Status, Progress, Due, Actions; "New Task" link |
| `/tasks/new` | `frontend/src/app/tasks/new/page.tsx` | Admin only (ProtectedPage requireAdmin) | None | Page header only — says "Task creation form..." but no actual form |
| `/tasks/[id]` | `frontend/src/app/tasks/[id]/page.tsx` | Signed in (ProtectedPage) | None | Page header only — says "View and manage task progress" but no task detail content |
| `/goals` | `frontend/src/app/goals/page.tsx` | Signed in (ProtectedPage) | None | Page header only — says "What the team is working towards this month" but no goals content |
| `/profile` | `frontend/src/app/profile/page.tsx` | Signed in (ProtectedPage) | None | Page header only — says "Edit your profile information" but no form |
| `/admin` | `frontend/src/app/admin/page.tsx` | Admin only (ProtectedPage requireAdmin) | **Real** — queries profiles table for pending and all profiles | "Waiting for Approval" section (approve buttons), "Team members" table (approve/deactivate buttons) |
| `/team` | `frontend/src/app/team/page.tsx` | Signed in (ProtectedPage) | None | Page header only — says "Everyone on the Renon team..." but no team content |
| `/my-tasks` | `frontend/src/app/my-tasks/page.tsx` | Signed in (ProtectedPage) | None | Page header only — says "Work assigned to you" but no tasks content |
| `/follow-up` | `frontend/src/app/follow-up/page.tsx` | Signed in (ProtectedPage) | None | Page header only — says "Tasks where you are a follow-up partner" but no content |
| `/activity` | `frontend/src/app/activity/page.tsx` | Signed in (ProtectedPage) | None | Page header only — says "A timeline of task and progress history" but no activity content |
| `/settings` | `frontend/src/app/settings/page.tsx` | Signed in (ProtectedPage) | None | Page header only — says "Administrator settings" but no settings content |
| `/not-found` | `frontend/src/app/not-found/page.tsx` | Signed in (ProtectedPage) | None | 404 page with "Back to your dashboard" link |

---

## 4. THE ADMIN DASHBOARD AND THE MEMBER DASHBOARD

### Admin Dashboard (`/` with isAdmin=true)

| Element | Content | Source |
|---------|---------|--------|
| Stats card: Goals | `0` | Hard-coded |
| Stats card: Active Tasks | `0` | Hard-coded |
| Stats card: Completed Tasks | `0` | Hard-coded |
| "Waiting for Approval" section | Shows count of profiles where `is_active = false`, with "Review pending accounts" link to `/team` | Real Supabase query (`supabase.from("profiles").select("id", {count: "exact", head: true}).eq("is_active", false)`) |
| Welcome back section | Static text | Hard-coded |

### Admin Page (`/admin`)

| Element | Content | Source |
|---------|---------|--------|
| Waiting for Approval section | Table of profiles where `is_active = false`; columns: Full name, Email, Registered date, Approve button | Real Supabase query |
| Team members section | Table of all profiles; columns: Full name, Email, Role (Admin/Member), Status (Activate/Deactivate button) | Real Supabase query |
| Approve button | Sets `is_active = true` on selected profile | Real Supabase UPDATE |
| Deactivate button | Sets `is_active = false` on selected profile (cannot deactivate self) | Real Supabase UPDATE |

### Member Dashboard (`/` with isAdmin=false)

| Element | Content | Source |
|---------|---------|--------|
| Stats card: Goals | `0` | Hard-coded |
| Stats card: Active Tasks | `0` | Hard-coded |
| Stats card: Completed Tasks | `0` | Hard-coded |
| Waiting for Approval section | Not shown | — |
| Welcome back section | Static text | Hard-coded |

---

## 5. SETTINGS

### Admin Settings page

**Does a Settings page exist for admins?** Yes — `frontend/src/app/settings/page.tsx`.

**Does a Settings page exist for members?** No dedicated member settings page. Profile editing is at `/profile` (ProtectedPage, no requireAdmin).

| Page | File path | Options/fields/toggles/buttons | Actually works? |
|------|-----------|-------------------------------|-----------------|
| Settings | `frontend/src/app/settings/page.tsx` | Page header only: "Administrator settings." No fields, toggles, or buttons. | No — does nothing |
| Profile | `frontend/src/app/profile/page.tsx` | Page header only: "Edit your profile information." No form fields. | No — does nothing |

---

## 6. DEAD CLICKABLE ELEMENTS

| File path | Line | Label | What it should probably do | Status |
|-----------|------|-------|---------------------------|--------|
| `frontend/src/app/tasks/page.tsx` | 25 | "New Task" link | Open task creation form | Opens `/tasks/new` which has no form — dead end |
| `frontend/src/app/tasks/new/page.tsx` | N/A | (page) | Task creation form | Only shows header text "Task creation form..." — no form exists |
| `frontend/src/app/tasks/[id]/page.tsx` | N/A | (page) | Task detail view | Only shows header — no task detail content |
| `frontend/src/app/goals/page.tsx` | N/A | (page) | Monthly goals view | Only shows header — no goals content |
| `frontend/src/app/profile/page.tsx` | N/A | (page) | Profile edit form | Only shows header — no form exists |
| `frontend/src/app/team/page.tsx` | N/A | (page) | Team members view | Only shows header — no team content |
| `frontend/src/app/my-tasks/page.tsx` | N/A | (page) | My tasks view | Only shows header — no tasks content |
| `frontend/src/app/follow-up/page.tsx` | N/A | (page) | Follow-up tasks view | Only shows header — no content |
| `frontend/src/app/activity/page.tsx` | N/A | (page) | Activity history view | Only shows header — no activity content |
| `frontend/src/app/settings/page.tsx` | N/A | (page) | Settings view | Only shows header — no settings content |
| `frontend/src/app/admin/page.tsx` | 131 | "Approve" button | Approve pending account | **Works** — updates `is_active = true` |
| `frontend/src/app/admin/page.tsx` | 166 | "Deactivate" button | Deactivate active account | **Works** — updates `is_active = false` (cannot deactivate self) |
| `frontend/src/app/admin/page.tsx` | 174 | "Approve" button (in members table) | Approve pending account | **Works** — updates `is_active = true` |
| `frontend/src/app/login/page.tsx` | 71 | "Create one" link | Go to signup | Works — navigates to `/signup` |
| `frontend/src/app/signup/page.tsx` | 154 | "Sign in" link | Go to login | Works — navigates to `/login` |
| `frontend/src/app/not-found/page.tsx` | 11 | "Back to your dashboard" link | Return to dashboard | Works — navigates to `/` |

**Note:** All pages except `/login`, `/signup`, `/admin`, and `/` (dashboard) are shell pages with headers only — no functional content. The task creation, task detail, goals, profile, team, my-tasks, follow-up, activity, and settings pages are all non-functional shells.

---

## 7. AUTHENTICATION AND APPROVAL FLOW

### Current flow (in order)

1. **Signup** (`/signup`): User fills full name, email, password, confirm password. Client-side validation runs (name required, email format, password ≥ 8 chars, passwords match). Calls `signupService.signup()` which calls `supabase.auth.signUp()`. Database trigger `handle_new_user()` (migration 7) creates profile with `is_active=false`, `is_admin=false`. Success page shows "Check your email to confirm your address. After that, the team coordinator will approve your account."

2. **Email confirmation**: Supabase sends confirmation email. User must confirm email before signing in. (SMTP not configured — default Supabase sender has low sending limits.)

3. **Pending approval**: After email confirmation, user can sign in but `is_active=false`. AuthProvider sets status to `'inactive'`. ProtectedPage shows "Account not yet approved" screen with Sign out button. No dashboard access.

4. **Admin approval**: Admin signs in, goes to `/admin` (or `/team`), sees pending accounts in "Waiting for Approval" table, clicks "Approve". Sets `is_active=true` on the profile. Member can now sign in and access dashboard.

5. **Login** (`/login`): Email/password form. On success, redirects to `/` (dashboard). Pending users see the waiting screen.

### Tested vs untested

| Flow step | Tested? | Evidence |
|-----------|---------|----------|
| Supabase local instance running | ✅ Yes | `supabase status` shows all services running |
| All 7 migrations applied | ✅ Yes | Verified via `docker exec psql \dt` — all 7 tables exist |
| RLS security tests (migrations 1-7) | ✅ Yes | All passed: "ALL SECURITY CHECKS PASSED" |
| TypeScript check | ✅ Yes | `tsc --noEmit` passes |
| ESLint | ✅ Yes | `next lint` passes |
| Production build | ✅ Yes | `npm run build` succeeds — 18 pages |
| Dev server running | ✅ Yes | Accessible at `http://192.168.216.85:3000` |
| Admin account created | ✅ Yes | Profile exists: `owolabilola26@gmail.com`, `is_admin=true`, `is_active=true`, email confirmed |
| Admin login | ⚠️ User confirmed it worked | User reported "It worked" |
| Member signup flow | ❌ Not tested | No test account created |
| Member login (pending) | ❌ Not tested | No pending account to test with |
| Admin approval flow | ❌ Not end-to-end tested | No pending account to approve |
| Self-deactivation prevention | ❌ Not tested | Code exists but not tested |
| Email confirmation | ❌ Not tested | SMTP not configured |

---

## 8. KNOWN PROBLEMS

### Critical
1. **`.env.local` contains real Supabase credentials** — `frontend/.env.local` has `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` with actual values. It is excluded by `.gitignore` but exists on disk.
2. **`supabase/.temp/start-secrets/.../docker.env` contains service role key and database password** — Untracked and not ignored by root `.gitignore` (was fixed in current `.gitignore` but the misnamed `gitignore` file without leading dot is not recognized by Git). Now properly ignored by the new `.gitignore`.

### High
3. **Most pages are non-functional shells** — `/tasks`, `/tasks/new`, `/tasks/[id]`, `/goals`, `/profile`, `/team`, `/my-tasks`, `/follow-up`, `/activity`, `/settings` all have headers only with no real data or functionality. Dashboard stats cards show hard-coded `0`.
4. **`supabase/` directory in `.temp/` was previously not git-ignored** — The root `gitignore` file (without leading dot) was not recognized by Git. Now fixed with proper `.gitignore`.

### Medium
5. **No server-side route guard for `/admin` beyond ProtectedPage requireAdmin** — ProtectedPage handles it client-side; RLS enforces data-level security but UI route could be accessed by non-admin before redirect.
6. **OAuth buttons removed from login** — Previous version had GitHub/Google OAuth buttons; current version removed them. No OAuth providers configured.
7. **Pixeloid Sans font file not present** — `@font-face` references `/fonts/PixeloidSans-Bold.woff2` but the file doesn't exist in `public/fonts/`. Falls back to Poppins.
8. **Root `gitignore` (no dot) still exists alongside `.gitignore`** — The misnamed file is not used by Git but creates confusion.
9. **Zone.Identifier files scattered** — Windows ADS artifacts on many files (`README.md:Zone.Identifier`, `gitignore:Zone.Identifier`, etc.).

### Low
10. **`frontend/frontend/README.md` mentions Vercel but no Vercel config exists** — Deployment documentation is aspirational.
11. **`AuthProvider.tsx` has duplicate `"use client"` directive** — Line 1 and line 3 both have `"use client"`. Harmless but messy.
12. **`supabase/.temp/cli-latest` is modified (unstaged)** — Shows as modified in git status.

---

## 9. WHAT IS MISSING

| Feature | Exists? | Status |
|---------|---------|--------|
| Task list with real data | ❌ No | Shell page with hard-coded "Sample Task" row |
| Task board (Kanban) | ❌ No | Not implemented |
| Task creation form | ❌ No | `/tasks/new` shows header only |
| Task detail page | ❌ No | `/tasks/[id]` shows header only |
| Owner and follow-up partner selection | ❌ No | Form doesn't exist |
| Status changes | ❌ No | UI doesn't exist |
| Progress updates | ❌ No | UI doesn't exist |
| Review and approval workflow | ❌ No | Not implemented as a task workflow |
| Subtasks UI | ❌ No | Database table exists but no UI |
| Monthly goals page with data | ❌ No | Shell page only |
| Activity page with data | ❌ No | Shell page only |
| Member dashboard: My Tasks | ❌ No | Shell page only |
| Member dashboard: Follow-up Tasks | ❌ No | Shell page only |
| Role-based sidebar navigation | ✅ Yes | Admin vs member nav items defined in `navItems.ts` |
| Self-registration | ✅ Yes | `/signup` page functional |
| Email confirmation | ✅ Yes | Supabase native (SMTP not configured) |
| Pending approval state | ✅ Yes | Database trigger sets `is_active=false` |
| Admin approval workflow | ✅ Yes | `/admin` page with approve/deactivate |
| Admin dashboard notification | ✅ Yes | "X people waiting for approval" on dashboard |
| Dark/light theme | ✅ Yes | ThemeProvider with localStorage persistence |
| Brand identity (colors, fonts, logos) | ✅ Partially | Colors and logos implemented; Pixeloid Sans font file missing |
| Production build | ✅ Yes | `npm run build` succeeds |
| TypeScript checking | ✅ Yes | `tsc --noEmit` passes |
| ESLint | ✅ Yes | `next lint` passes |

---

## 10. KEY FILES

### 10.1 Main layout and navigation component — `frontend/src/components/layout/Sidebar.tsx`

Full contents shown above in the file reads. Key points:
- Uses `useAuth()` to get `profile`, `isAdmin`, `signOut`
- Shows `adminNav` or `memberNav` based on `isAdmin`
- Renders `WordMark` (Renon logo) at top
- Shows user profile card with display name and professional role
- Shows "Admin" badge if user is admin
- ThemeToggle and Sign out button at bottom
- Mobile slide-in drawer via `AppShell` with hamburger menu

### 10.2 ProtectedPage / route guard — `frontend/src/components/ProtectedPage.tsx`

Full contents shown above. Key points:
- Wraps all signed-in pages
- Checks `status` from `useAuth()`: loading → LoadingScreen, signed_out → redirect to /login, inactive → "Account not yet approved" screen, profile_error → error screen
- `requireAdmin` prop: if true and user is not admin, redirects to `/`
- Renders `AppShell` with children when authorized

### 10.3 Supabase client setup — `frontend/src/lib/supabase.ts`

Full contents shown above. Key points:
- Reads `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` from env
- Exports `isSupabaseConfigured` boolean
- Exports `createClient()` for browser components
- Exports `supabase` (server-side client using `createBrowserClient`)
- Falls back to invalid URL if env not configured

### 10.4 Admin page — `frontend/src/app/admin/page.tsx`

Full contents shown above. Key points:
- Wrapped in `ProtectedPage requireAdmin`
- Loads pending profiles (`is_active = false`) and all profiles
- Approve function: sets `is_active = true`
- Deactivate function: sets `is_active = false`, prevents self-deactivation
- Shows "Waiting for Approval" table and "Team members" table
- Error/success message display

### 10.5 Main dashboard page — `frontend/src/app/page.tsx`

Full contents shown above. Key points:
- Wrapped in `ProtectedPage`
- Stats cards: Goals (0), Active Tasks (0), Completed Tasks (0) — all hard-coded
- Admin-only: "Waiting for Approval" notification with real pending count and link to `/team`
- Welcome back section with static text
- No real task or goal data fetched

### 10.6 Settings page — `frontend/src/app/settings/page.tsx`

Full contents shown above. Key points:
- Wrapped in `ProtectedPage` (not requireAdmin — any signed-in user can access)
- Page header only: "Administrator settings."
- No fields, toggles, buttons, or functionality

### 10.7 Signup page — `frontend/src/app/signup/page.tsx`

Full contents shown above. Key points:
- Public page (no ProtectedPage wrapper)
- Form: full name, email, password, confirm password
- Client-side validation: name required, email format, password ≥ 8 chars, passwords match
- Calls `signupService.signup()` which calls `supabase.auth.signUp()`
- Success state: "Account created" with instruction to check email
- Links to `/login` for existing users
- Shows Supabase configuration warning if env vars missing

### 10.8 Signup service — `frontend/src/services/signupService.ts`

Full contents shown above. Key points:
- Calls `supabase.auth.signUp()` with email, password, and `full_name` in user metadata
- Maps Supabase error messages to user-friendly text
- Returns `{ success, error?, requiresEmailConfirmation }`
- Database trigger (migration 7) ensures `is_active=false`, `is_admin=false` regardless of metadata

---

## END OF AUDIT

The file `PROJECT_AUDIT.md` is ready at `/home/ac_portharcourt/Renon Team Dashboard/PROJECT_AUDIT.md`.