# PROJECT AUDIT 3 — RENON TEAM DASHBOARD

Generated: 2026-12-04 (read-only inspection, no changes made except this file)

This document is a supplementary, read-only audit of the Renon Team Dashboard project. It contains the full SQL definition of `create_task_with_partners()`, foreign key constraint details, Supabase migration list output, and full contents of key frontend files.

No secret values (keys, passwords, tokens) are included anywhere in this report. Environment variable names are listed only.

---

## A. create_task_with_partners() — Full SQL Definition

Source: `supabase/migrations/20261130000500_partners_links_and_privileges.sql`, lines 104–163

```sql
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
```

**Parameters:**
| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| p_title | text | — | Task title |
| p_expected_deliverable | text | — | What the task should produce |
| p_owner_id | uuid | — | ID of the task owner |
| p_due_date | date | — | Task due date |
| p_primary_partner_id | uuid | — | ID of the primary follow-up partner (slot 1, required) |
| p_description | text | null | Optional task description |
| p_goal_id | uuid | null | Optional linked monthly goal |
| p_start_date | date | null | Optional start date |
| p_priority | public.task_priority | 'medium' | Task priority |
| p_reference_links | text[] | '{}' | Optional array of reference links |
| p_second_partner_id | uuid | null | Optional second follow-up partner (slot 2) |

**Return value:** `uuid` — the ID of the newly created task

**Security rules enforced:**
- Only the administrator can create tasks (`public.is_admin()` check)
- A primary follow-up partner is required
- The second follow-up partner must be different from the primary partner
- `revoke all` from `public, anon`; `grant execute` to `authenticated` only

---

## B. Foreign Key Constraints

### Table: `tasks`

| Constraint Name | Column(s) | References | On Delete |
|-----------------|-----------|------------|-----------|
| tasks_owner_id_fkey | owner_id | profiles(id) | RESTRICT |
| tasks_goal_id_fkey | goal_id | monthly_goals(id) | RESTRICT |
| tasks_created_by_fkey | created_by | profiles(id) | SET NULL |

### Table: `task_followers`

| Constraint Name | Column(s) | References | On Delete |
|-----------------|-----------|------------|-----------|
| task_followers_task_id_fkey | task_id | tasks(id) | CASCADE |
| task_followers_user_id_fkey | user_id | profiles(id) | RESTRICT |

### Table: `task_updates`

| Constraint Name | Column(s) | References | On Delete |
|-----------------|-----------|------------|-----------|
| task_updates_task_id_fkey | task_id | tasks(id) | CASCADE |
| task_updates_author_id_fkey | author_id | profiles(id) | RESTRICT |

### Table: `task_activity`

| Constraint Name | Column(s) | References | On Delete |
|-----------------|-----------|------------|-----------|
| task_activity_task_id_fkey | task_id | tasks(id) | CASCADE |
| task_activity_actor_id_fkey | actor_id | profiles(id) | SET NULL |

### Table: `subtasks`

| Constraint Name | Column(s) | References | On Delete |
|-----------------|-----------|------------|-----------|
| subtasks_task_id_fkey | task_id | tasks(id) | CASCADE |
| subtasks_created_by_fkey | created_by | profiles(id) | SET NULL |

---

## C. supabase migration list --linked Output

```
Warning: --linked is deprecated and will be removed in v4. Use --remote instead
Target: project Renon Team Dashboard (qajeogjbthunjgfsfyag) · production
Initialising login role...

   Local            | Remote           | Time (UTC)            
  ------------------|------------------|-----------------------
   `20261130000100` | `20261130000100` | `2026-11-30 00:01:00` 
   `20261130000200` | `20261130000200` | `2026-11-30 00:02:00` 
   `20261130000300` | `20261130000300` | `2026-11-30 00:03:00` 
   `20261130000400` | `20261130000400` | `2026-11-30 00:04:00` 
   `20261130000500` | `20261130000500` | `2026-11-30 00:05:00` 
   `20261201000600` | `20261201000600` | `2026-12-01 00:06:00` 
   `20261202000700` | `20261202000700` | `2026-12-02 00:07:00` 
```

All 7 local migrations match the remote. No pending or unapplied migrations.

---

## D. Frontend File Contents

### D.1 frontend/src/middleware.ts

```
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export async function middleware(request: NextRequest) {
  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return cookieStore.get(name)?.value;
        },
        set(name: string, value: string, options: Record<string, unknown>) {
          cookieStore.set({ name, value, ...options });
        },
        remove(name: string, options: Record<string, unknown>) {
          cookieStore.delete({ name, ...options });
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isAuthPage = request.nextUrl.pathname.startsWith("/login") || request.nextUrl.pathname.startsWith("/signup");

  if (!user && !isAuthPage) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (user && isAuthPage) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*|api/).*)"],
};
```

### D.2 frontend/src/components/common/PageHeader.tsx

```
import type { ReactNode } from 'react'

/** The title block at the top of every page. `actions` holds buttons aligned to the right. */
export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl leading-tight sm:text-3xl">{title}</h1>
        {description && <p className="mt-2 max-w-prose text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </header>
  )
}
```

### D.3 frontend/src/components/common/EmptyState.tsx

```
import type { ReactNode } from 'react'

/** Shown when a list has nothing in it yet, or a section is not built yet. Always says what happens next. */
export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="border-2 border-dashed border-line px-6 py-12 text-center">
      <h2 className="text-lg">{title}</h2>
      {children && <div className="mx-auto mt-2 max-w-md text-sm text-muted">{children}</div>}
    </div>
  )
}
```

### D.4 frontend/src/components/common/ThemeToggle.tsx

```
import { Moon, Sun } from 'lucide-react'
import { useTheme } from '@/features/theme/ThemeProvider'

export function ThemeToggle({ className = '' }: { className?: string }) {
  const { theme, toggleTheme } = useTheme()
  const next = theme === 'dark' ? 'light' : 'dark'
  return (
    <button type="button" onClick={toggleTheme} className={`btn-secondary px-3 ${className}`} aria-label={`Switch to ${next} mode`}>
      {theme === 'dark' ? <Sun size={16} aria-hidden /> : <Moon size={16} aria-hidden />}
      <span className="text-sm">{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
    </button>
  )
}
```

### D.5 frontend/src/components/common/FullScreenMessage.tsx

```
import type { ReactNode } from 'react'
import { WordMark } from './Logo'

/** A centred message on its own screen: loading, setup problems, blocked accounts. */
export function FullScreenMessage({ title, children, actions }: { title: string; children?: ReactNode; actions?: ReactNode }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 px-6 text-center">
      <WordMark className="h-7" />
      <h1 className="text-xl">{title}</h1>
      {children && <div className="max-w-md text-sm text-muted">{children}</div>}
      {actions && <div className="flex flex-wrap justify-center gap-3">{actions}</div>}
    </main>
  )
}

export function LoadingScreen() {
  return (
    <main className="flex min-h-screen items-center justify-center" aria-busy="true">
      <span className="sr-only">Loading</span>
      <span className="h-3 w-3 animate-pulse bg-accent" aria-hidden />
    </main>
  )
}
```

### D.6 frontend/src/components/common/Logo.tsx

```
/**
 * Official Renon logos, drawn from the brand document's own artwork (public/renon-*.svg).
 * Brand rules: keep the original proportions, never rotate or recolour outside the approved pairings.
 * Approved here: yellow on black (dark mode) and black on white (light mode). Colour follows the theme.
 */
function MaskedLogo({ src, ratio, label, className = '' }: { src: string; ratio: number; label: string; className?: string }) {
  return (
    <span
      role="img"
      aria-label={label}
      className={`inline-block bg-ink dark:bg-accent ${className}`}
      style={{
        aspectRatio: String(ratio),
        WebkitMask: `url(${src}) center / contain no-repeat`,
        mask: `url(${src}) center / contain no-repeat`,
      }}
    />
  )
}

/** The full "Ren<>n" pixel wordmark. Set the height with a class such as h-6. */
export function WordMark({ className = 'h-6' }: { className?: string }) {
  return <MaskedLogo src="/renon-wordmark.svg" ratio={1296 / 230} label="Renon" className={className} />
}

/** The "<>" symbol on its own, for small spaces. */
export function SymbolMark({ className = 'h-5' }: { className?: string }) {
  return <MaskedLogo src="/renon-symbol.svg" ratio={401 / 158} label="Renon" className={className} />
}
```

### D.7 frontend/src/utils/displayName.ts

```
import type { Profile } from '@/types/database'

/** The name to show on screen: the preferred display name if set, otherwise the full name. */
export function getDisplayName(profile: Pick<Profile, 'display_name' | 'full_name'>): string {
  return profile.display_name?.trim() || profile.full_name
}

/** First word of the display name, for greetings such as "Welcome back, Lola". */
export function getFirstName(profile: Pick<Profile, 'display_name' | 'full_name'>): string {
  return getDisplayName(profile).split(/\s+/)[0]
}
```

---

## END OF PROJECT AUDIT 3

The file `PROJECT_AUDIT_3.md` is ready at `/home/ac_portharcourt/Renon Team Dashboard/PROJECT_AUDIT_3.md`.