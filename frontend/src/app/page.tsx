"use client";

import { useCallback, useEffect, useState } from "react";
import { ProtectedPage } from "@/components/ProtectedPage";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { useAuth } from "@/features/auth/AuthProvider";
import { listTasks, listMyTasks, listFollowUpTasks, countTasksByStatus, countOverdueTasks } from "@/services/taskService";
import { getDisplayName } from "@/utils/displayName";
import { statusColor, statusLabel } from "@/components/common/TaskBadges";
import type { TaskWithDetails } from "@/services/taskService";
import Link from "next/link";

function StatCard({ title, value, change }: { title: string; value: number; change?: string }) {
  return (
    <div className="rounded-lg border p-4">
      <h3 className="text-sm font-medium text-muted-foreground">{title}</h3>
      <div className="text-2xl font-bold">{value}</div>
      {change && <p className="text-xs text-success">{change}</p>}
    </div>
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (isAdmin) {
        const list = await listTasks();
        setTasks(list);
      } else {
        const [myTasks, followUpTasks] = await Promise.all([
          listMyTasks(),
          listFollowUpTasks(),
        ]);
        const all = [...myTasks, ...followUpTasks];
        const seen = new Set<string>();
        setTasks(all.filter((t) => {
          if (seen.has(t.id)) return false;
          seen.add(t.id);
          return true;
        }));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load tasks.");
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  const stats = countTasksByStatus(tasks);
  const overdue = countOverdueTasks(tasks);

  if (!profile) return null;

  return (
    <>
      <PageHeader
        title={`Welcome back, ${getDisplayName(profile)}`}
        description="Your team's task and goal overview."
      />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard title="Total Tasks" value={tasks.length} />
        <StatCard title="To Do" value={stats.todo} />
        <StatCard title="In Progress" value={stats.in_progress} />
        <StatCard title="Completed" value={stats.completed} />
        <StatCard title="Under Review" value={stats.under_review} />
        <StatCard title="Blocked" value={stats.blocked} />
        <StatCard title="Overdue" value={overdue} change={overdue > 0 ? "⚠️ needs attention" : undefined} />
      </div>

      {isAdmin && (
        <section className="mb-6 rounded-lg border p-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold">Waiting for Approval</h2>
            </div>
          </div>
          <div className="mt-4 text-sm text-muted">
            New accounts must be approved by an administrator before they can access the dashboard.
          </div>
        </section>
      )}

      <section className="mb-6">
        <h2 className="text-lg font-semibold mb-4">Welcome back</h2>
        <p className="text-muted-foreground">
          {isAdmin
            ? "Use the sidebar to manage tasks, team members, and goals."
            : "Select My Tasks or Follow-up Tasks from the sidebar to see your work."}
        </p>
      </section>

      {tasks.length > 0 && (
        <section className="mb-6">
          <h2 className="text-lg font-semibold mb-4">Recent Tasks</h2>
          <div className="space-y-3">
            {tasks
              .slice(0, 5)
              .map((t) => (
                <div key={t.id} className="flex items-center gap-4 border-2 border-line rounded-lg p-4">
                  <span className={`px-2 py-0.5 rounded text-xs font-medium border ${statusColor(t.status)}`}>
                    {statusLabel(t.status)}
                  </span>
                  <div className="flex-1">
                    <h4 className="text-sm font-bold text-ink">{t.title}</h4>
                    <p className="text-xs text-muted">{t.expected_deliverable}</p>
                  </div>
                  <span className="text-sm text-muted">{t.due_date ?? "No due date"}</span>
                </div>
              ))}
          </div>
          <Link href="/tasks" className="text-sm text-primary hover:underline">
            View all tasks →
          </Link>
        </section>
      )}

      {tasks.length === 0 && !loading && !error && (
        <EmptyState title="No tasks yet">
          No tasks have been created. Ask the team coordinator to assign your first task.
        </EmptyState>
      )}
    </>
  );
}
