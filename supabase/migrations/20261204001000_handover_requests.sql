-- =====================================================================
-- RENON DASHBOARD  |  Migration 10: task handover requests
-- Run this TENTH, after migrations 1 to 9. Additive and safe to run twice.
--
-- Adds a handover_requests table so the Primary Owner can request a handover
-- to an assigned Follow-up Partner. The receiving partner can accept or
-- decline. All task history, subtasks, comments, attachments, progress and
-- deadline are preserved -- ownership simply transfers.
-- =====================================================================

create table if not exists public.handover_requests (
  id              uuid primary key default gen_random_uuid(),
  task_id         uuid not null references public.tasks(id) on delete cascade,
  from_user_id    uuid not null references public.profiles(id) on delete cascade,
  to_user_id      uuid not null references public.profiles(id) on delete cascade,
  reason          text not null check (length(trim(reason)) >= 1),
  work_completed  text,
  remaining_work  text,
  notes           text,
  status          text not null default 'pending' check (status = any (array['pending'::text, 'accepted'::text, 'declined'::text])),
  decided_at      timestamptz,
  decided_by      uuid references public.profiles(id) on delete set null,
  created_at      timestamptz not null default now()
);

create index if not exists handover_requests_task_idx on public.handover_requests (task_id);
create index if not exists handover_requests_from_idx on public.handover_requests (from_user_id);
create index if not exists handover_requests_to_idx on public.handover_requests (to_user_id);
create index if not exists handover_requests_status_idx on public.handover_requests (status);

alter table public.handover_requests enable row level security;

revoke all on public.handover_requests from anon;
revoke truncate, references, trigger on public.handover_requests from authenticated;

-- Members can view handover requests for tasks they are involved in.
create policy "View handover requests for own tasks"
  on public.handover_requests for select
  to authenticated
  using (public.can_view_task(task_id));

-- Only the task owner can request a handover to a follow-up partner.
create policy "Request handover as task owner"
  on public.handover_requests for insert
  to authenticated
  with check (
    auth.uid() = from_user_id
    and auth.uid() = (select owner_id from public.tasks where id = task_id)
    and exists (
      select 1 from public.task_followers f
      where f.task_id = task_id and f.user_id = to_user_id
    )
  );

-- Only the assigned partner can accept or decline.
create policy "Update handover as assigned partner"
  on public.handover_requests for update
  to authenticated
  using (auth.uid() = to_user_id and status = 'pending')
  with check (
    auth.uid() = to_user_id
    and status in ('accepted', 'declined')
    and decided_at is not null
    and decided_by = auth.uid()
  );

-- No one can delete handover requests directly.
revoke delete on public.handover_requests from authenticated;

-- Helper: get pending handover requests for a user.
create or replace function public.get_pending_handover_requests(p_user_id uuid)
returns table (
  id uuid,
  task_id uuid,
  task_title text,
  from_user_id uuid,
  from_user_name text,
  reason text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
  select h.id, h.task_id, t.title, h.from_user_id,
         p.full_name, h.reason, h.created_at
  from public.handover_requests h
  join public.tasks t on t.id = h.task_id
  join public.profiles p on p.id = h.from_user_id
  where h.to_user_id = p_user_id
    and h.status = 'pending';
end;
$$;

revoke all on function public.get_pending_handover_requests(uuid) from public, anon;
grant execute on function public.get_pending_handover_requests(uuid) to authenticated;
