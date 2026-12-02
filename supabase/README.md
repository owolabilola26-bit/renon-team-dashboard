# Renon Dashboard: Supabase Database Foundation

This folder holds the whole database for the Renon Team Operations and Accountability Dashboard: the tables, the automatic rules, and the security. No website code lives here yet.

## What is in this folder

```
supabase/
  README.md                       <- you are here
  migrations/                     <- run these seven, in order
    20261130000100_create_core_tables.sql
    20261130000200_functions_and_triggers.sql
    20261130000300_row_level_security.sql
    20261130000400_progress_functions.sql
    20261130000500_partners_links_and_privileges.sql   <- corrections from the audit
    20261201000600_profile_fields_and_subtasks.sql      <- migration 6
    20261202000700_self_signup_pending_approval.sql     <- migration 7
  admin_setup.sql                 <- run once, to make yourself the administrator
  verify_setup.sql                <- quick health check, safe to run any time
  tests/
    rls_verification.sql          <- security test for migrations 1-5
    rls_verification_migration6.sql  <- security test for migration 6
    rls_verification_migration7.sql  <- security test for migration 7
```

## What was tested, and what was not

I ran all seven migrations and the security tests on a real PostgreSQL 16 database on my side, with a stand in for Supabase's sign in system. Nothing was run on your Supabase project. The tests passed, and I broke the rules on purpose, one at a time, to confirm the tests notice (they did each time). I also tested two real world situations: upgrading a database that already held data, and saving one request at a time the way the website will.

I have **not** run it on your actual Supabase project, because I cannot reach it. So treat the steps below as the real proof: the schema is only "working" once `verify_setup.sql` and the RLS verification tests pass in your own project.

---

## What each table does

| Table | What it holds |
|---|---|
| `profiles` | One row per team member: name, email, skills, whether they are the administrator, whether their account is active. Created automatically when you add a user. |
| `monthly_goals` | The company's monthly objectives: title, expected outcome, month, deadline, status. |
| `tasks` | Every task: title, description, expected deliverable, **one primary owner**, optional goal, dates, priority, status, progress percentage, and up to 20 **reference links** (web addresses only). Tasks are never erased, only marked deleted. |
| `task_followers` | The **follow up partners** for a task. Slot 1 is the primary partner and is **required**. Slot 2 is the optional second partner and can never exist without slot 1. |
| `task_updates` | Written progress updates people post on a task. Once posted they cannot be edited or removed. |
| `task_activity` | The automatic history: task created, status changed, owner changed, partner added, and so on. Only the database writes here; nobody can type into it. |
| `subtasks`      | Sub-items of a task: title, description, status (todo/in_progress/done), due date, completion time. Created by admins or task owners. Follow-up partners can read but not edit. |

Allowed values:
- **Status:** `todo`, `in_progress`, `under_review`, `completed`, `blocked`
- **Priority:** `low`, `medium`, `high`, `urgent`
- **Goal status:** `active`, `completed`, `archived`
- **Subtask status:** `todo`, `in_progress`, `done`

## How the tables relate

```
auth.users (Supabase's sign in accounts)
    |  one to one
    v
profiles ---------------------------+
    ^        ^                      |
    |        | owner_id (exactly 1) | user_id (partners)
    |        |                      |
    |      tasks <------------ task_followers   (max 2 per task: slot 1, slot 2)
    |        |  ^
    |        |  +----- task_updates   (progress notes, author is a profile)
    |        |  +----- task_activity  (automatic history)
    |        |
    |        | goal_id (optional)
    |        v
    +-- monthly_goals
```

Plain language:
- Every task has exactly one owner, stored directly on the task (`owner_id`). It cannot be empty.
- Follow up partners sit in `task_followers`, at most two per task. Slot 1, the primary partner, is **required on every task**. The owner cannot also be a partner on their own task, and the same person cannot fill both slots.
- A task can be linked to one monthly goal. Goal progress is worked out automatically: completed linked tasks divided by all linked tasks.
- A goal that still has tasks attached cannot be deleted. Archive it instead.
- Ownership never changes by itself. Only the administrator can reassign for now. The agreed handover feature comes in Phase 2.

## Who can do what

| Action | Administrator | Member |
|---|---|---|
| See all tasks, owners and partners | Yes | No. Only tasks they own or support. |
| Create tasks (always together with a primary follow up partner) | Yes | No |
| Edit, reassign and soft delete tasks | Yes | No |
| Add reference links to a task | Yes | Only on tasks they own |
| Change status and progress on a task | Yes | Only on tasks they own |
| Mark a task **Completed** | Yes | No. They move it to Under Review and you approve. |
| Post a progress update | On any task | On tasks they own or support |
| Create and edit monthly goals | Yes | No (they can view them) |
| See overall team totals and goal progress | Yes | Yes (totals only, never other people's task details) |
| Edit own name and skills | Yes | Yes |
| Change anyone's role or deactivate accounts | Yes | No |

A deactivated member immediately loses access to everything.

If you later decide members may mark their own tasks Completed, tell me and it is a small change to one rule.

---

## Setup steps, in order

Menu names in Supabase move around from time to time. If a label below does not match exactly, look for the closest one.

### Step 1: Create the Supabase project
1. Go to supabase.com, sign in, and click **New project**.
2. Name it `renon-dashboard`. Choose a strong database password and **save it in a password manager**. Never put it in GitHub or in a chat.
3. Pick the region closest to Nigeria that is offered, and stay on the **Free** plan.
4. Wait a couple of minutes while the project is created.

### Step 2: Switch off public sign ups
1. Go to **Authentication**, then **Sign In / Providers** (on some versions it is just **Providers**).
2. Find the **User Signups** setting and turn **off** "Allow new users to sign up".
3. Save. From now on only you can create accounts.
### Step 3: Run the seven migrations, in order

For each file below, in this order:
1. Open **SQL Editor** in the left menu, then **New query**.
2. Open the file on your computer, copy **everything** in it, paste it into the editor.
3. Click **Run**. You should see "Success. No rows returned".

Order:
1. `20261130000100_create_core_tables.sql`
2. `20261130000200_functions_and_triggers.sql`
3. `20261130000300_row_level_security.sql`
4. `20261130000400_progress_functions.sql`
5. `20261130000500_partners_links_and_privileges.sql`
6. `20261201000600_profile_fields_and_subtasks.sql`
7. `20261202000700_self_signup_pending_approval.sql`

If one shows a red error, **stop**, copy the full message and send it to me. Do not skip ahead. Files 1 to 4 must only be run once: running one a second time fails with "already exists", which is a sign to ask me, not to retry. Files 5, 6 and 7 are safe to run twice.

**If you already ran files 1 to 5 earlier,** do not run them again. Run only files 6 and 7, then continue from Step 4.

### Step 4: Check the structure
1. In the SQL Editor, paste and run `verify_setup.sql`.
2. Every row should say `PASS`. The last row will say "CHECK" until Step 6, and that is expected. A row that says `FAIL: run migration N` means migration N has not been run yet.
3. Open **Table Editor**. You should see the seven tables, each with an "RLS enabled" marker.
4. Open **Database**, then **Security Advisor** (or **Advisors**). It should not report "RLS disabled" on any of the seven tables.

### Step 5: Create your own account
1. Go to **Authentication**, then **Users**, then **Add user**, then **Create new user**.
2. Enter your login email and a strong password. Tick **Auto Confirm User**.
3. Click create. Your profile row appears in the `profiles` table automatically.

### Step 6: Make yourself the administrator
1. Open `admin_setup.sql` and replace `REPLACE_WITH_YOUR_LOGIN_EMAIL` with the exact email from Step 5. Keep the quote marks.
2. Paste the whole file into a new SQL Editor query and run it.
3. The table at the bottom should show your row with `is_admin` = true, and everyone else false.
4. If you see "No profile was found for that email", the spelling is off or Step 5 was not completed.

### Step 7: Run the security tests
1. Paste the whole of `tests/rls_verification.sql` into a new SQL Editor query and run it **once**. This covers migrations 1-5.
2. Paste the whole of `tests/rls_verification_migration6.sql` into a new SQL Editor query and run it **once**. This covers migration 6.
3. Paste the whole of `tests/rls_verification_migration7.sql` into a new SQL Editor query and run it **once**. This covers migration 7.
4. Success for each looks like a result that says **ALL ... SECURITY CHECKS PASSED**.
5. A failure shows a red error beginning with `FAILED [...]` that names the exact check. Copy it to me. Nothing is saved either way, because the scripts clean up after themselves.

Run these tests again whenever the security rules are changed.

### Step 8: Confirm the outside world is locked out
This confirms that someone who is not signed in sees nothing, even through the public API address.
1. In **Project Settings**, then **API** (or **API Keys**), copy your **Project URL** and the key labelled **anon** or **public**. That one is designed to be public and is safe to use here.
2. In a terminal, run this, swapping in your own two values:
   ```
   curl "YOUR_PROJECT_URL/rest/v1/tasks?select=*" -H "apikey: YOUR_ANON_KEY" -H "Authorization: Bearer YOUR_ANON_KEY"
   ```
3. The correct result is an error saying **permission denied**, never any task data. Try the same with `/rest/v1/profiles`.

### Step 9: Add your team (when I have their details)
For each co-founder, repeat Step 5 with their own email and a strong temporary password, which you share privately. Then give each person their proper name and skills in the database:

```sql
update public.profiles
   set full_name = 'THEIR FULL NAME',
       skills    = 'THEIR ROLE'
 where lower(email) = lower('THEIR LOGIN EMAIL');
```

If you send me the six names, roles and sign in emails, I will prepare this as one ready to run script.

---

## How to test that members cannot see unauthorised information

**Automatic test (now).** Step 7 does this for you. It pretends to be a member and tries to read another member's task, change a deadline, mark its own task Completed, create tasks and goals, add partners, edit someone else's profile, forge history, make itself admin, save an unsafe link, and empty a table. Every one of those must be refused. It also checks that the primary partner rule cannot be bypassed, that a visitor who is not signed in and a deactivated member see nothing, and that a task made with the create function really is saved together with its partner(s).

**Manual test (once the login screen exists).** After Phase 1 is built:
1. Sign in as the administrator and create a task owned by one member, with a different member as primary partner. Confirm the form will not save without a primary partner.
2. Sign in as a third member. They must not see that task anywhere.
3. Sign in as the owner. They can change status and progress, but the deadline, owner and priority must stay locked.
4. As the owner, try to set the status to Completed. It must be refused.
5. As the owner, add a reference link that starts with https://. It should save. Then try one that does not start with http:// or https://. It must be refused.
6. As the administrator, try to remove the primary partner from a task. It must be refused. Replacing them with someone else must work.

---

## How tasks and partners work (migration 5)

**Creating a task.** The website must create tasks through the database function `create_task_with_partners`, never by saving into `tasks` directly. It saves the task and its partner(s) in one step. If any part fails, nothing is kept. The function needs: title, expected deliverable, owner, due date and the primary partner. Everything else is optional (description, goal, start date, priority, reference links, second partner). Only the administrator can use it.

**The database also protects itself.** Even if someone bypasses the function, the database cancels any save that would leave a task without a primary partner. The error reads: "Every task must have a primary follow up partner."

**Changing partners later.**
- To change the primary partner, **edit** that row to a new person. Do not delete it first, because deleting it is refused.
- To add or remove the optional second partner, add or delete the slot 2 row. This always works.
- To promote the second partner, edit the primary row to that person after removing them from slot 2.

**Reference links.** Each task holds up to 20 web addresses. The database only accepts addresses beginning with `http://` or `https://`, so a harmful link cannot be saved. The website should still treat links with care when showing them. The task's owner and the administrator can edit links. Follow up partners cannot. Changes to links are not written to the activity history.

**Permissions.** Signed in users no longer hold the TRUNCATE, REFERENCES and TRIGGER database permissions, which Row Level Security cannot control.

---

## How profile fields work (migration 6)

Profiles now hold three optional new fields in addition to the existing `skills` field:

- **`display_name`** – the name shown on the dashboard. If empty, the site uses `full_name`. Max 60 characters.
- **`professional_role`** – free text, e.g. "Brand Designer and Developer". This is NOT a permission; it is informational only. Max 100 characters. Existing `skills` values were copied into this field during migration.
- **`bio`** – short profile description. Max 500 characters.

Blank values must be saved as NULL, not as empty strings. Length constraints are enforced with `NOT VALID` for the `skills` field, so existing data is never re-checked and nothing can be lost.

Members can edit their own `display_name`, `professional_role`, `skills`, `bio`, and `full_name` on their own profile row only. Only the administrator can change `is_admin`, `is_active`, `email`, `id`, and `created_at`.

## How subtasks work (migration 6)

Subtasks are sub-items of a task. Each subtask has:
- `title` (1-200 characters, required)
- `description` (up to 1000 characters, optional)
- `status` (`todo`, `in_progress`, or `done`)
- `due_date` (optional)
- `completed_at` (set automatically when status becomes `done`)

**Who can manage subtasks:** the administrator, or the task's owner while the task is live (not deleted). Follow-up partners can READ subtasks but cannot add, edit, or delete them.

**Rules:**
- A subtask cannot be moved to another task.
- The creator and created date of a subtask cannot be changed.
- A task can have at most 50 subtasks.
- When a subtask is marked `done`, `completed_at` is set automatically. Reopening it clears `completed_at`.
- Creating or completing a subtask is written to `task_activity` as `subtask_created` or `subtask_completed`.

## How self-signup with pending approval works (migration 7)

Team members can now create their own account from the website. To keep strangers out, **every new account starts inactive ("pending")**.

### Three account states

| State | `is_active` | `is_admin` | What they can see/do |
|-------|------------|------------|---------------------|
| **Pending approval** | false | false | Can sign in, but sees nothing: no team list, no tasks, no goals, no history. Can only see their own profile row. |
| **Approved / Active** | true | false | Normal member access: sees tasks they own or support, can post updates, edit their own profile fields. |
| **Rejected** | false | false | Same as pending: cannot access anything. Account remains in the database but inactive. |

### How approval works

1. A visitor signs up through the website. The `handle_new_user()` trigger creates their profile with `is_active = false`.
2. The new user **cannot** approve themselves or make themselves an admin (blocked by `protect_profile_changes()` and RLS policies).
3. The **administrator** approves an account by running: `UPDATE public.profiles SET is_active = true WHERE id = '<user_id>'`.
4. Once approved, the user gains normal member access immediately.

### How rejection works

Migration 7 does not add a built-in reject function, because `revoke delete on public.profiles from authenticated` (migration 3) prevents deletion through RLS. To **reject** a pending registration securely:

1. Identify the pending user's profile row (look for `is_active = false` where the user is not the administrator).
2. As the administrator (or via the SQL Editor as a trusted context), run:
   ```sql
   UPDATE public.profiles SET is_active = false WHERE id = '<pending_user_id>';
   ```
   This is a no-op if already inactive, but makes the rejection explicit and intentional.
3. The rejected user can sign in but sees nothing. They remain in the database as inactive.

This approach:
- Does **not** delete any records (preserving audit trail)
- Does **not** affect existing members or their task history
- Does **not** require granting DELETE on profiles (which RLS cannot control)
- Is reversible: an administrator can re-approve later by setting `is_active = true`

---

## Manual configuration still required

Nothing new needs switching on in Supabase for migration 5. You do these things yourself:

1. Run file 5 (Step 3). If you already ran files 1 to 4, run only file 5.
2. **Check older tasks.** If you created any tasks in Supabase before running file 5, run this read only query in the SQL Editor. It lists tasks with no primary partner. The database does not fix these automatically, so each one needs a primary partner added.
   ```
   select id, title from public.tasks t
   where not exists (select 1 from public.task_followers f where f.task_id = t.id and f.slot = 1);
   ```
   If it returns no rows, there is nothing to do. If it returns rows, send them to me, or add a primary partner to each in the Table Editor (`task_followers`, slot 1).
3. From now on, add tasks only through the website once it exists. Typing a task straight into the Table Editor will be refused, because it has no partner.
4. Do the steps already in this README that depend on your own account: Steps 1, 2, 5 and 6.

---

## Final verification checklist

Tick each one in your own Supabase project, in this order:

- [ ] All seven migration files ran with no red error.
- [ ] `verify_setup.sql`: every row says PASS (the administrator row may say CHECK until the next two boxes are done).
- [ ] Your user is created and `admin_setup.sql` shows you with `is_admin` = true.
- [ ] `verify_setup.sql` again: every row, including the administrator row, says PASS.
- [ ] `tests/rls_verification.sql` ends with ALL SECURITY CHECKS PASSED.
- [ ] `tests/rls_verification_migration6.sql` ends with ALL MIGRATION 6 SECURITY CHECKS PASSED.
- [ ] `tests/rls_verification_migration7.sql` ends with ALL MIGRATION 7 SECURITY CHECKS PASSED.
- [ ] After the test, this returns 0: `select count(*) from public.profiles where email like '%renon-test.invalid';`
- [ ] The outside visitor check in Step 8 returns "permission denied" for tasks and profiles.
- [ ] In **Table Editor**, `tasks` shows a `reference_links` column.
- [ ] In **Table Editor**, `subtasks` shows an RLS enabled marker.
- [ ] The Supabase **Security Advisor** shows no "RLS disabled" warnings.
- [ ] The secret (service role) key has not been copied into any file, chat or website code.

---

## Security rules that must never be broken

- The **service role key** (also called the secret key) must never go into website code, GitHub, a chat, or a screenshot. This foundation does not need it at all.
- The website will only ever use the **Project URL** and the **anon (public) key**. These are meant to be public. Security comes from the Row Level Security rules in these files, not from hiding the key.
- Never commit a `.env` file. The `.gitignore` in the project root already blocks them.
- Do not turn Row Level Security off on any table, even briefly.
- Never run SQL you do not understand against the live database. Send it to me first.

## Known limits of the free plan

- Free Supabase projects are paused after about a week of low activity. Daily team use should prevent it, and a paused project can be resumed from the dashboard.
- There are no automatic backups on the free plan. Export your data monthly from the Table Editor (each table can be exported as CSV), or ask me for a simple backup routine.
- Supabase's built in email sending is limited per hour. Creating six accounts with Auto Confirm and a temporary password avoids the problem.
- "Overdue" is calculated using Nigerian time (Africa/Lagos).

## Not built yet, on purpose

Comments, handover requests, in-app notifications, email reminders and reminder history belong to Phases 2 and 3 and will arrive as new migration files that sit on top of these. Handover in particular is kept for Phase 2: until then, only the administrator can move a task to someone else.
