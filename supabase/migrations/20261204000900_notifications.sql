-- =====================================================================
-- RENON DASHBOARD  |  Migration 9: in-app notifications
-- Run this NINTH, after migrations 1 to 8. Additive and safe to run twice.
--
-- Adds a notifications table so team members receive in-app alerts when:
--   - They are assigned a task
--   - They are added as a follow-up partner
--   - A task they own or follow changes status
--   - A progress update or comment is added
--   - A handover is requested / accepted / declined
--   - A deadline is approaching or overdue
--
-- Members can only see and manage their own notifications.
-- =====================================================================

create table if not exists public.notifications (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles(id) on delete cascade,
  task_id      uuid references public.tasks(id) on delete set null,
  type         text not null,
  title        text not null,
  message      text not null,
  read_at      timestamptz,
  created_at   timestamptz not null default now()
);

create index if not exists notifications_user_idx on public.notifications (user_id, read_at, created_at desc);
create index if not exists notifications_task_idx on public.notifications (task_id);

alter table public.notifications enable row level security;

revoke all on public.notifications from anon;
revoke truncate, references, trigger on public.notifications from authenticated;

-- Members can only see and update their own notifications.
create policy "View own notifications"
  on public.notifications for select
  to authenticated
  using (auth.uid() = user_id);

create policy "Mark own notifications as read"
  on public.notifications for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- No one can insert or delete directly (notifications are created by triggers/server).
revoke insert on public.notifications from authenticated;
revoke delete on public.notifications from authenticated;

-- Helper: mark all notifications for a user as read.
create or replace function public.mark_notifications_read(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.notifications
     set read_at = now()
   where user_id = p_user_id
     and read_at is null;
end;
$$;

revoke all on function public.mark_notifications_read(uuid) from public, anon;
grant execute on function public.mark_notifications_read(uuid) to authenticated;
