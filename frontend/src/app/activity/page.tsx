"use client";

export const dynamic = "force-dynamic";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ProtectedPage } from "@/components/ProtectedPage";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { TaskCard } from "@/components/common/TaskCard";
import { useAuth } from "@/features/auth/AuthProvider";
import { listActivity, listGoals, getGoalProgress, listTasks, listMyTasks } from "@/services/taskService";
import type { ActivityRecord, GoalProgress, TaskWithDetails } from "@/services/taskService";
import { listProfiles } from "@/services/profileService";
import type { MonthlyGoal, Profile, TaskStatus } from "@/types/database";
import { statusLabel } from "@/components/common/TaskBadges";
import { getDisplayName } from "@/utils/displayName";

const PAGE_SIZE = 50;
const eventTypes = [
  ["status_changed", "Status changes"], ["progress_changed", "Progress changes"], ["progress_update", "Progress updates"],
  ["task_created", "Tasks created"], ["task_edited", "Task edits"], ["owner_changed", "Owner changes"],
  ["follower_added", "Partner changes"], ["follower_removed", "Partner changes"], ["subtask_created", "Subtasks created"],
  ["task_review_submitted", "Task reviews"], ["task_review_approved", "Task review approvals"], ["subtask_completed", "Subtasks completed"], ["subtask_status_changed", "Subtask status changes"], ["subtask_edited", "Subtasks edited"],
  ["subtask_deleted", "Subtasks deleted"], ["goal_assigned", "Goal assignments"], ["goal_unassigned", "Goal assignments"],
] as const;

function todayInLagos() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

function dayKey(value: string) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(value));
  return `${parts.find((part) => part.type === "year")?.value}-${parts.find((part) => part.type === "month")?.value}-${parts.find((part) => part.type === "day")?.value}`;
}

function dayHeading(key: string) {
  const today = todayInLagos();
  const yesterdayDate = new Date(`${today}T00:00:00Z`);
  yesterdayDate.setUTCDate(yesterdayDate.getUTCDate() - 1);
  const yesterday = yesterdayDate.toISOString().slice(0, 10);
  if (key === today) return "Today";
  if (key === yesterday) return "Yesterday";
  return new Date(`${key}T00:00:00`).toLocaleDateString("en-NG", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" });
}

function eventSentence(event: ActivityRecord) {
  const actor = event.actor_name || "A team member";
  const title = event.task_title || "a task";
  const details = event.details ?? {};
  const asText = (key: string, fallback: string) => typeof details[key] === "string" && details[key] ? String(details[key]) : fallback;
  const status = (value: unknown) => typeof value === "string" ? value === "done" ? "Done" : statusLabel(value as TaskStatus) : "a status";
  switch (event.action) {
    case "task_created": return `${actor} created ${title}`;
    case "task_edited": return `${actor} updated ${title}`;
    case "status_changed": return `${actor} changed ${title} from ${status(details.from)} to ${status(details.to)}`;
    case "task_review_approved": return `${actor} approved the review for ${title}`;
    case "task_review_submitted": return `${actor} submitted a review for ${title}`;
    case "progress_changed": return `${actor} changed progress on ${title} to ${String(details.to ?? "an updated value")}%`;
    case "progress_update": return `${actor} added a progress update to ${title}${asText("note", "") ? `: “${asText("note", "") }”` : ""}`;
    case "owner_changed": return `${actor} assigned ${asText("to_name", "a team member")} as owner of ${title}`;
    case "follower_added": return `${actor} added ${asText("member_name", "a team member")} as a follow-up partner on ${title}`;
    case "follower_removed": return `${actor} removed ${asText("member_name", "a team member")} as a follow-up partner from ${title}`;
    case "subtask_created": return `${actor} added subtask “${asText("title", "Untitled subtask")}” to ${title}`;
    case "subtask_completed": return `${actor} completed subtask “${asText("title", "Untitled subtask")}” on ${title}`;
    case "subtask_status_changed": return `${actor} changed subtask “${asText("title", "Untitled subtask")}” on ${title} from ${status(details.from)} to ${status(details.to)}`;
    case "subtask_edited": return `${actor} edited subtask “${asText("title", "Untitled subtask")}” on ${title}`;
    case "subtask_deleted": return `${actor} deleted subtask “${asText("title", "Untitled subtask")}” from ${title}`;
    case "goal_assigned": return `${actor} linked ${title} to a monthly goal`;
    case "goal_unassigned": return `${actor} moved ${title} to Unassigned to a goal`;
    case "task_deleted": return `${actor} deleted ${title}`;
    default: return `${actor} updated ${title}`;
  }
}

function percentBar(value: number, label: string) {
  const percent = Math.max(0, Math.min(100, value));
  return <div className="flex items-center gap-2"><div className="h-2 min-w-16 flex-1 overflow-hidden border border-line bg-raised" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}><div className="h-full bg-brand-blue" style={{ width: `${percent}%` }} /></div><span className="w-12 text-right text-xs text-muted">{percent}%</span></div>;
}

export default function Activity() {
  const { profile, isAdmin } = useAuth();
  const [activities, setActivities] = useState<ActivityRecord[]>([]);
  const [goals, setGoals] = useState<MonthlyGoal[]>([]);
  const [progress, setProgress] = useState<GoalProgress[]>([]);
  const [tasks, setTasks] = useState<TaskWithDetails[]>([]);
  const [members, setMembers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [timelineLoading, setTimelineLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [month, setMonth] = useState(() => todayInLagos().slice(0, 7));
  const [memberFilter, setMemberFilter] = useState("all");
  const [goalFilter, setGoalFilter] = useState("all");
  const [eventFilter, setEventFilter] = useState("all");

  const loadInitial = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [goalList, goalProgress, taskList, eventList, memberList] = await Promise.all([
        listGoals(), getGoalProgress(), isAdmin ? listTasks() : listMyTasks(), listActivity(0), isAdmin ? listProfiles() : Promise.resolve([] as Profile[]),
      ]);
      setGoals(goalList);
      setProgress(goalProgress);
      setTasks(taskList);
      setActivities(eventList);
      setHasMore(eventList.length === PAGE_SIZE);
      setMembers(isAdmin ? memberList.filter((member) => member.is_active) : profile ? [profile] : []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Failed to load team activity.");
    } finally {
      setLoading(false);
    }
  }, [isAdmin, profile]);

  useEffect(() => { void loadInitial(); }, [loadInitial]);

  const monthGoals = useMemo(() => goals.filter((goal) => goal.month.slice(0, 7) === month), [goals, month]);
  const progressByGoal = useMemo(() => new Map(progress.map((item) => [item.goal_id, item])), [progress]);
  const relevantTasks = useMemo(() => isAdmin ? tasks : tasks.filter((task) => task.owner_id === profile?.id), [isAdmin, profile?.id, tasks]);
  const filteredActivities = useMemo(() => activities.filter((item) =>
    (memberFilter === "all" || item.actor_id === memberFilter) &&
    (goalFilter === "all" || item.goal_id === goalFilter) &&
    (eventFilter === "all" || item.action === eventFilter),
  ), [activities, eventFilter, goalFilter, memberFilter]);
  const groupedActivities = useMemo(() => {
    const groups = new Map<string, ActivityRecord[]>();
    for (const item of filteredActivities) {
      const key = dayKey(item.created_at);
      groups.set(key, [...(groups.get(key) ?? []), item]);
    }
    return [...groups.entries()];
  }, [filteredActivities]);

  async function loadMore() {
    setTimelineLoading(true);
    try {
      const next = await listActivity(activities.length);
      setActivities((previous) => [...previous, ...next]);
      setHasMore(next.length === PAGE_SIZE);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Failed to load more activity.");
    } finally {
      setTimelineLoading(false);
    }
  }

  if (loading) return <ProtectedPage><p className="text-sm text-muted">Loading activity…</p></ProtectedPage>;

  return <ProtectedPage>
    <PageHeader title="Activity" description="The team’s progress across goals and recent work." />
    {error && <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 border-2 border-danger bg-danger/10 p-3 text-sm text-danger"><span>{error}</span><button type="button" className="btn-secondary min-h-11" onClick={() => void loadInitial()}>Retry</button></div>}

    <section className="mb-10 space-y-5" aria-labelledby="team-goal-progress-heading">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 id="team-goal-progress-heading" className="text-xl font-semibold sm:text-2xl">Team progress by goal</h2><p className="mt-1 max-w-3xl text-xs text-muted">Goal progress is the average progress of all linked tasks. Member contribution is that member’s progress points divided by the number of tasks on the goal.</p></div><label className="text-sm font-medium">Month<input type="month" value={month} onChange={(event) => setMonth(event.target.value)} className="field mt-1 min-h-11" /></label></div>
      {!monthGoals.length ? <EmptyState title="No goals for this month">Choose another month or create a monthly goal.</EmptyState> : <div className="space-y-5">{monthGoals.map((goal) => {
        const goalTasks = tasks.filter((task) => task.goal_id === goal.id);
        const overall = progressByGoal.get(goal.id)?.percent ?? 0;
        const totalTasks = progressByGoal.get(goal.id)?.total_tasks ?? goalTasks.length;
        const membersForGoal = isAdmin ? members : members.filter((member) => member.id === profile?.id);
        return <article key={goal.id} className="space-y-4 border-2 border-line bg-surface p-4 sm:p-5">
          <header><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><h3 className="break-words text-lg font-semibold sm:text-xl"><Link className="hover:underline" href={`/goals/${goal.id}`}>{goal.title}</Link></h3><p className="mt-1 text-sm text-muted">{goal.expected_outcome}</p></div><div className="w-full max-w-sm">{percentBar(overall, `${goal.title} overall progress`)}</div></div></header>
          {membersForGoal.length ? <div className="space-y-3">{membersForGoal.map((member) => {
            const owned = goalTasks.filter((task) => task.owner_id === member.id);
            const sum = owned.reduce((value, task) => value + task.progress_percent, 0);
            const average = owned.length ? Math.round(sum / owned.length) : 0;
            const contribution = totalTasks ? Math.round(sum / totalTasks) : 0;
            const completed = owned.filter((task) => task.status === "completed").length;
            const needsAttention = owned.some((task) => task.status === "blocked" || Boolean(task.due_date && task.due_date < todayInLagos() && task.status !== "completed"));
            return <div key={member.id} className="grid gap-3 border-t border-line pt-3 md:grid-cols-[minmax(8rem,1fr)_repeat(3,minmax(6rem,.7fr))_minmax(8rem,1fr)] md:items-center">
              <p className="font-medium">{getDisplayName(member)}{needsAttention && <span className="ml-2 inline-block border border-danger bg-danger/10 px-2 py-1 text-xs font-semibold text-danger">Needs attention</span>}</p>
              <p className="text-sm"><span className="text-muted">Owned:</span> {owned.length}</p>
              <p className="text-sm"><span className="text-muted">Completed:</span> {completed}</p>
              <p className="text-sm"><span className="text-muted">Average:</span> {average}%</p>
              <div><p className="mb-1 text-xs font-medium text-muted">Contribution {contribution}%</p>{percentBar(contribution, `${getDisplayName(member)} contribution to ${goal.title}`)}</div>
            </div>;
          })}</div> : <p className="text-sm text-muted">You have no owned tasks on this goal.</p>}
          <div className="border-t-2 border-line pt-3"><p className="text-sm font-semibold">Overall goal progress: {overall}%</p>{percentBar(overall, `${goal.title} progress`)}</div>
        </article>;
      })}</div>}
    </section>

    {isAdmin && <section className="mb-10 space-y-3" aria-labelledby="unassigned-to-goal-heading"><div><h2 id="unassigned-to-goal-heading" className="text-xl font-semibold sm:text-2xl">Unassigned to a goal</h2><p className="text-sm text-muted">Tasks that need a monthly goal.</p></div>{tasks.filter((task) => !task.goal_id).length ? <div className="grid gap-3 sm:grid-cols-2">{tasks.filter((task) => !task.goal_id).map((task) => <TaskCard key={task.id} task={task} />)}</div> : <p className="text-sm text-muted">No unassigned tasks.</p>}</section>}

    <section className="space-y-4" aria-labelledby="what-happened-heading">
      <div><h2 id="what-happened-heading" className="text-xl font-semibold sm:text-2xl">What happened</h2><p className="text-sm text-muted">Newest activity first.</p></div>
      <div className="grid gap-3 sm:grid-cols-3">
        {isAdmin && <label className="text-sm font-medium">Member<select className="field mt-1 min-h-11" value={memberFilter} onChange={(event) => setMemberFilter(event.target.value)}><option value="all">All members</option>{members.map((member) => <option key={member.id} value={member.id}>{getDisplayName(member)}</option>)}</select></label>}
        <label className="text-sm font-medium">Goal<select className="field mt-1 min-h-11" value={goalFilter} onChange={(event) => setGoalFilter(event.target.value)}><option value="all">All goals</option>{goals.map((goal) => <option key={goal.id} value={goal.id}>{goal.title}</option>)}</select></label>
        <label className="text-sm font-medium">Event type<select className="field mt-1 min-h-11" value={eventFilter} onChange={(event) => setEventFilter(event.target.value)}><option value="all">All events</option>{eventTypes.filter(([type]) => activities.some((item) => item.action === type)).map(([type, label]) => <option key={type} value={type}>{label}</option>)}</select></label>
      </div>
      {!groupedActivities.length ? <EmptyState title="No matching activity">Try changing the filters or check back after the team makes an update.</EmptyState> : <div className="space-y-6">{groupedActivities.map(([day, events]) => <section key={day} className="space-y-3"><h3 className="sticky top-0 border-b-2 border-line bg-page py-2 text-sm font-semibold">{dayHeading(day)}</h3><ol className="space-y-2">{events.map((event) => <li key={event.id} className="border-2 border-line bg-surface p-3 sm:p-4"><p className="text-sm leading-relaxed">{event.task_id && event.task_title ? <>{eventSentence(event).split(event.task_title)[0]}<Link href={`/tasks/${event.task_id}`} className="font-semibold text-info underline">{event.task_title}</Link>{eventSentence(event).split(event.task_title).slice(1).join(event.task_title)}</> : eventSentence(event)}</p><time className="mt-1 block text-xs text-muted" dateTime={event.created_at}>{new Date(event.created_at).toLocaleTimeString("en-NG", { timeZone: "Africa/Lagos", hour: "numeric", minute: "2-digit" })}</time></li>)}</ol></section>)}</div>}
      {hasMore && <button type="button" className="btn-secondary min-h-11" onClick={() => void loadMore()} disabled={timelineLoading}>{timelineLoading ? "Loading…" : "Load more"}</button>}
    </section>
  </ProtectedPage>;
}
