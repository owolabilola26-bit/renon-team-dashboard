"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ProtectedPage } from "@/components/ProtectedPage";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { useAuth } from "@/features/auth/AuthProvider";
import {
  countOverdueTasks,
  countTasksByStatus,
  getGoalProgress,
  listFollowUpTasks,
  listGoals,
  listMyTasks,
  listTasks,
  startTask,
  updateTaskStatus,
  type GoalProgress,
  type TaskWithDetails,
} from "@/services/taskService";
import { listProfiles, setProfileActive } from "@/services/profileService";
import { getDisplayName } from "@/utils/displayName";
import { formatDate } from "@/utils/text";
import { priorityColor, priorityLabel } from "@/components/common/TaskBadges";
import { TaskStatusControl } from "@/components/tasks/TaskStatusControl";
import type { MonthlyGoal, Profile, TaskStatus } from "@/types/database";

interface StatCardData {
  title: string;
  value: number;
  status?: TaskStatus | "overdue";
  change?: string;
}

function StatCard({ title, value, href, change, span }: StatCardData & { href: string; span: number }) {
  const spanClass = span === 3 ? "lg:col-span-3" : "lg:col-span-4";
  return (
    <Link
      href={href}
      className={`group col-span-1 block rounded-sm border-2 border-line bg-surface p-4 transition-colors hover:border-ink hover:bg-raised focus-visible:outline-offset-4 sm:col-span-1 ${spanClass}`}
    >
      <h3 className="text-sm font-medium text-muted group-hover:text-ink">{title}</h3>
      <div className="text-2xl font-bold">{value}</div>
      {change && <p className="text-xs text-danger">{change}</p>}
    </Link>
  );
}

function currentMonthKey() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Lagos",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  return `${year}-${month}`;
}

function TaskSummaryLink({
  task,
  isAdmin,
  actorId,
  onStatusChange,
}: {
  task: TaskWithDetails
  isAdmin: boolean
  actorId: string
  onStatusChange: (taskId: string, status: TaskStatus) => Promise<void>
}) {
  return (
    <article className="rounded-sm border-2 border-line bg-surface p-4 transition-colors hover:border-ink">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <Link href={`/tasks/${task.id}`} className="font-semibold text-ink hover:underline focus-visible:underline">
            <h3 className="break-words">{task.title}</h3>
          </Link>
          <p className="mt-1 text-sm text-muted">Due: {task.due_date ? formatDate(task.due_date) : "No deadline"}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <TaskStatusControl
            taskId={task.id}
            status={task.status}
            isAdmin={isAdmin}
            isOwner={task.owner_id === actorId}
            reviewApproved={task.review_approved}
            onChange={(status) => onStatusChange(task.id, status)}
          />
          <span className={`border px-2 py-0.5 text-xs font-medium ${priorityColor(task.priority)}`}>{priorityLabel(task.priority)}</span>
        </div>
      </div>
      <div className="mt-3 flex items-center gap-3">
        <div
          className="h-2 flex-1 overflow-hidden rounded-full bg-line"
          role="progressbar"
          aria-label={`${task.title} progress`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={task.progress_percent}
        >
          <div className="h-full bg-brand-blue" style={{ width: `${Math.max(0, Math.min(100, task.progress_percent))}%` }} />
        </div>
        <span className="text-xs text-muted">{task.progress_percent}%</span>
      </div>
    </article>
  );
}

function GoalSummaryLink({ goal, progress }: { goal: MonthlyGoal; progress?: GoalProgress }) {
  const percent = Math.max(0, Math.min(100, progress?.percent ?? 0));
  return (
    <Link
      href={`/goals/${goal.id}`}
      className="block rounded-sm border-2 border-line bg-surface p-4 transition-colors hover:border-ink hover:bg-raised focus-visible:outline-offset-4"
      aria-label={`${goal.title}, view monthly goals`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold text-ink">{goal.title}</h3>
          <p className="mt-1 text-sm text-muted">{goal.expected_outcome}</p>
        </div>
        <span className={`border px-2 py-0.5 text-xs font-medium ${goal.status === "completed" ? "chip-status-completed" : goal.status === "archived" ? "chip-status-todo" : "chip-status-in-progress"}`}>{goal.status === "completed" ? "Completed" : goal.status === "archived" ? "Archived" : "Active"}</span>
      </div>
      <div className="mt-3 flex items-center justify-between gap-3 text-xs text-muted">
        <span>Deadline: {goal.deadline ? formatDate(goal.deadline) : "No deadline"}</span>
        <span>{progress?.completed_tasks ?? 0} of {progress?.total_tasks ?? 0} tasks completed</span>
      </div>
      <div
        className="mt-2 h-2 overflow-hidden rounded-full bg-line"
        role="progressbar"
        aria-label={`${goal.title} progress`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <div className="h-full bg-accent" style={{ width: `${percent}%` }} />
      </div>
      <p className="mt-1 text-right text-xs font-medium text-muted">{percent}% complete</p>
    </Link>
  );
}

export default function Dashboard() {
  return (
    <ProtectedPage>
      <DashboardContent />
    </ProtectedPage>
  );
}

function DashboardContent() {
  const { profile, isAdmin } = useAuth();
  const [tasks, setTasks] = useState<TaskWithDetails[]>([]);
  const [myTasks, setMyTasks] = useState<TaskWithDetails[]>([]);
  const [followUpTasks, setFollowUpTasks] = useState<TaskWithDetails[]>([]);
  const [loadingTasks, setLoadingTasks] = useState(true);
  const [taskError, setTaskError] = useState<string | null>(null);
  const [taskLoadFailed, setTaskLoadFailed] = useState(false);
  const [goals, setGoals] = useState<MonthlyGoal[]>([]);
  const [goalProgress, setGoalProgress] = useState<GoalProgress[]>([]);
  const [loadingGoals, setLoadingGoals] = useState(true);
  const [goalError, setGoalError] = useState<string | null>(null);
  const [pending, setPending] = useState<Profile[]>([]);
  const [pendingLoading, setPendingLoading] = useState(true);
  const [busyPendingIds, setBusyPendingIds] = useState<Set<string>>(new Set());
  const syncingTasks = useRef(false);

  const loadTasks = useCallback(async () => {
    setLoadingTasks(true);
    setTaskError(null);
    setTaskLoadFailed(false);
    try {
      const [all, owned, followUp] = await Promise.all([
        isAdmin ? listTasks() : Promise.resolve(null),
        listMyTasks(),
        listFollowUpTasks(),
      ]);
      setTasks(all ?? owned);
      setMyTasks(owned);
      setFollowUpTasks(followUp);
    } catch (e) {
      setTaskLoadFailed(true);
      setTaskError(e instanceof Error ? e.message : "Failed to load dashboard tasks.");
    } finally {
      setLoadingTasks(false);
    }
  }, [isAdmin]);

  const syncTasks = useCallback(async () => {
    if (syncingTasks.current || document.visibilityState !== "visible") return;
    syncingTasks.current = true;
    try {
      const [all, owned, followUp] = await Promise.all([
        isAdmin ? listTasks() : Promise.resolve(null),
        listMyTasks(),
        listFollowUpTasks(),
      ]);
      setTasks(all ?? owned);
      setMyTasks(owned);
      setFollowUpTasks(followUp);
    } catch {
      // Keep the last loaded dashboard visible; focus or the next interval retries.
    } finally {
      syncingTasks.current = false;
    }
  }, [isAdmin]);

  const loadGoals = useCallback(async () => {
    setLoadingGoals(true);
    setGoalError(null);
    try {
      const [goalList, progressList] = await Promise.all([listGoals(), getGoalProgress()]);
      setGoals(goalList);
      setGoalProgress(progressList);
    } catch (e) {
      setGoalError(e instanceof Error ? e.message : "Failed to load monthly goals.");
    } finally {
      setLoadingGoals(false);
    }
  }, []);

  const loadPending = useCallback(async () => {
    setPendingLoading(true);
    try {
      const list = await listProfiles();
      setPending(list.filter((p) => !p.is_active && !p.approved_at));
    } catch (e) {
      setTaskError(e instanceof Error ? e.message : "Failed to load pending members.");
    } finally {
      setPendingLoading(false);
    }
  }, []);

  const changeTaskStatus = useCallback(async (taskId: string, status: TaskStatus) => {
    const task = [...myTasks, ...followUpTasks, ...tasks].find((item) => item.id === taskId);
    if (!task) throw new Error("Task could not be found. Refresh the dashboard and try again.");
    const updated = !isAdmin && task.status === "todo" && status === "in_progress"
      ? await startTask(taskId)
      : await updateTaskStatus(taskId, status);
    const replaceTask = (items: TaskWithDetails[]) => items.map((item) => item.id === taskId ? { ...item, ...updated } : item);
    setTasks(replaceTask);
    setMyTasks(replaceTask);
    setFollowUpTasks(replaceTask);
  }, [followUpTasks, isAdmin, myTasks, tasks]);

  async function approvePending(id: string) {
    setBusyPendingIds((previous) => new Set(previous).add(id));
    try {
      await setProfileActive(id, true);
      setPending((previous) => previous.filter((p) => p.id !== id));
    } catch (e) {
      setTaskError(e instanceof Error ? e.message : "Failed to approve member.");
    } finally {
      setBusyPendingIds((previous) => {
        const next = new Set(previous);
        next.delete(id);
        return next;
      });
    }
  }

  useEffect(() => {
    void loadTasks();
    void loadGoals();
    if (isAdmin) void loadPending();
  }, [loadTasks, loadGoals, loadPending, isAdmin]);

  useEffect(() => {
    const refreshWhenActive = () => { void syncTasks(); };
    const interval = window.setInterval(refreshWhenActive, 30_000);
    window.addEventListener("focus", refreshWhenActive);
    document.addEventListener("visibilitychange", refreshWhenActive);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", refreshWhenActive);
      document.removeEventListener("visibilitychange", refreshWhenActive);
    };
  }, [syncTasks]);

  const stats = countTasksByStatus(tasks);
  const overdue = countOverdueTasks(tasks);
  const progressByGoal = useMemo(() => new Map(goalProgress.map((entry) => [entry.goal_id, entry])), [goalProgress]);
  const activeGoals = goals.filter((goal) => goal.status === "active" && goal.month.slice(0, 7) === currentMonthKey());
  const statCards: StatCardData[] = [
    { title: isAdmin ? "Total Tasks" : "My Tasks", value: tasks.length },
    { title: "To Do", value: stats.todo, status: "todo" },
    { title: "In Progress", value: stats.in_progress, status: "in_progress" },
    { title: "Under Review", value: stats.under_review, status: "under_review" },
    { title: "Completed", value: stats.completed, status: "completed" },
    { title: "Blocked", value: stats.blocked, status: "blocked" },
    { title: "Overdue", value: overdue, status: "overdue", change: overdue > 0 ? "Needs attention" : undefined },
  ];

  if (!profile) return null;
  const tasksHref = isAdmin ? "/tasks" : "/my-tasks";

  return (
    <>
      <PageHeader
        title={`Welcome back, ${getDisplayName(profile)}`}
        description="Your team's task and goal overview."
      />

      {taskError && <p role="alert" className="mb-4 border-2 border-danger bg-danger/10 p-3 text-sm text-danger">{taskError}</p>}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12">
        {statCards.map((card, index) => (
          <StatCard
            key={card.title}
            {...card}
            span={index < 4 ? 3 : 4}
            href={card.status ? `${tasksHref}?status=${card.status}` : tasksHref}
          />
        ))}
      </div>

      <section className="mb-8" aria-labelledby="dashboard-goals-heading">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 id="dashboard-goals-heading" className="text-xl font-semibold">Monthly Goals</h2>
          <Link href="/goals" className="text-sm font-medium text-info underline-offset-4 hover:underline focus-visible:underline">View all goals →</Link>
        </div>
        {loadingGoals ? <p className="text-sm text-muted">Loading this month&apos;s goals…</p> : null}
        {goalError && <p role="alert" className="text-sm text-danger">{goalError}</p>}
        {!loadingGoals && !goalError && activeGoals.length === 0 && (
          <EmptyState title="No active goals this month">
            The team has no active goals for this month yet. Visit Monthly Goals to review previous goals.
          </EmptyState>
        )}
        {!loadingGoals && activeGoals.length > 0 && (
          <div className="grid gap-3 md:grid-cols-2">
            {activeGoals.map((goal) => <GoalSummaryLink key={goal.id} goal={goal} progress={progressByGoal.get(goal.id)} />)}
          </div>
        )}
      </section>

      {isAdmin && (
        <section className="mb-8 rounded-sm border-2 border-line bg-surface p-4" aria-labelledby="pending-heading">
          <h2 id="pending-heading" className="text-lg font-semibold">Waiting for Approval</h2>
          {pendingLoading ? (
            <p className="mt-3 text-sm text-muted">Loading pending accounts…</p>
          ) : pending.length === 0 ? (
            <p className="mt-3 text-sm text-muted">No one is waiting for approval.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {pending.map((member) => (
                <div key={member.id} className="flex flex-wrap items-center gap-4 border-2 border-line p-4">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{member.full_name}</p>
                    <p className="truncate text-xs text-muted">{member.email}</p>
                    <p className="text-xs text-muted">Signed up {formatDate(member.created_at)}</p>
                  </div>
                  <button type="button" className="btn-primary" disabled={busyPendingIds.has(member.id)} onClick={() => void approvePending(member.id)}>
                    {busyPendingIds.has(member.id) ? "Approving…" : "Approve"}
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <TaskSection
        title="My Tasks"
        tasks={myTasks}
        loading={loadingTasks}
        hasError={taskLoadFailed}
        emptyTitle="No tasks assigned to you"
        emptyText="You do not own any tasks yet. Ask the team coordinator to assign one to you."
        href="/my-tasks"
        linkLabel="View all my tasks"
        isAdmin={isAdmin}
        actorId={profile.id}
        onStatusChange={changeTaskStatus}
      />

      {!isAdmin && (
        <TaskSection
          title="Follow-up Tasks"
          tasks={followUpTasks}
          loading={loadingTasks}
          hasError={taskLoadFailed}
          emptyTitle="No follow-up tasks"
          emptyText="You are not a follow-up partner on any tasks yet."
          href="/follow-up"
          linkLabel="View all follow-up tasks"
          isAdmin={isAdmin}
          actorId={profile.id}
          onStatusChange={changeTaskStatus}
        />
      )}
    </>
  );
}

function TaskSection({
  title,
  tasks,
  loading,
  hasError,
  emptyTitle,
  emptyText,
  href,
  linkLabel,
  isAdmin,
  actorId,
  onStatusChange,
}: {
  title: string;
  tasks: TaskWithDetails[];
  loading: boolean;
  hasError: boolean;
  emptyTitle: string;
  emptyText: string;
  href: string;
  linkLabel: string;
  isAdmin: boolean;
  actorId: string;
  onStatusChange: (taskId: string, status: TaskStatus) => Promise<void>;
}) {
  return (
    <section className="mb-8" aria-label={title}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">{title}</h2>
        <Link href={href} className="text-sm font-medium text-info underline-offset-4 hover:underline focus-visible:underline">{linkLabel} →</Link>
      </div>
      {loading ? <p className="text-sm text-muted">Loading tasks…</p> : null}
      {!loading && !hasError && tasks.length === 0 && <EmptyState title={emptyTitle}>{emptyText}</EmptyState>}
      {!loading && tasks.length > 0 && (
        <div className="space-y-3">
          {tasks.slice(0, 5).map((task) => <TaskSummaryLink key={task.id} task={task} isAdmin={isAdmin} actorId={actorId} onStatusChange={onStatusChange} />)}
        </div>
      )}
    </section>
  );
}
