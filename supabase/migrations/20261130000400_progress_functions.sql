-- =====================================================================
-- RENON DASHBOARD  |  Migration 4 of 4: progress summaries
-- Run this FOURTH. The brief says every member can see overall team
-- progress and goal progress, but NOT other people's task details.
-- These two functions return totals only, never task rows.
-- "Overdue" uses Nigerian time (Africa/Lagos).
-- =====================================================================

create or replace function public.get_team_progress()
returns table (
  total_tasks        bigint,
  todo_tasks         bigint,
  in_progress_tasks  bigint,
  under_review_tasks bigint,
  completed_tasks    bigint,
  blocked_tasks      bigint,
  overdue_tasks      bigint
)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.is_member() then
    raise exception 'Not allowed.' using errcode = '42501';
  end if;

  return query
  select
    count(*),
    count(*) filter (where t.status = 'todo'),
    count(*) filter (where t.status = 'in_progress'),
    count(*) filter (where t.status = 'under_review'),
    count(*) filter (where t.status = 'completed'),
    count(*) filter (where t.status = 'blocked'),
    count(*) filter (where t.status <> 'completed'
                       and t.due_date < (now() at time zone 'Africa/Lagos')::date)
  from public.tasks t
  where not t.is_deleted;
end;
$$;

create or replace function public.get_goal_progress()
returns table (
  goal_id         uuid,
  total_tasks     bigint,
  completed_tasks bigint,
  percent         integer
)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.is_member() then
    raise exception 'Not allowed.' using errcode = '42501';
  end if;

  return query
  select
    g.id,
    count(t.id),
    count(t.id) filter (where t.status = 'completed'),
    case when count(t.id) = 0 then 0
         else round(100.0 * count(t.id) filter (where t.status = 'completed') / count(t.id))::integer
    end
  from public.monthly_goals g
  left join public.tasks t on t.goal_id = g.id and not t.is_deleted
  group by g.id;
end;
$$;

revoke all on function public.get_team_progress() from public, anon;
revoke all on function public.get_goal_progress() from public, anon;
grant execute on function public.get_team_progress() to authenticated;
grant execute on function public.get_goal_progress() to authenticated;
