"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ProtectedPage } from "@/components/ProtectedPage";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { TextField, TextArea } from "@/components/common/Field";
import { listGoals, createGoal, listTasks, getGoalProgress } from "@/services/taskService";
import { useAuth } from "@/features/auth/AuthProvider";
import { formatDate } from "@/utils/text";
import { TaskCard } from "@/components/common/TaskCard";
import type { MonthlyGoal, Task } from "@/types/database";
import type { TaskWithDetails, GoalProgress } from "@/services/taskService";

export default function Goals() {
  const { isAdmin } = useAuth();
  const [goals, setGoals] = useState<MonthlyGoal[]>([]);
  const [tasks, setTasks] = useState<TaskWithDetails[]>([]);
  const [goalProgress, setGoalProgress] = useState<GoalProgress[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [newGoal, setNewGoal] = useState<{
    title: string;
    expected_outcome: string;
    month: string;
    deadline: string;
    status: "active" | "completed" | "archived";
  }>({
    title: "",
    expected_outcome: "",
    month: "",
    deadline: "",
    status: "active",
  });

  const loadGoals = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [list, progress, allTasks] = await Promise.all([listGoals(), getGoalProgress(), isAdmin ? listTasks() : Promise.resolve([] as TaskWithDetails[])]);
      setGoals(list);
      setGoalProgress(progress);
      setTasks(allTasks);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load goals.");
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadGoals();
  }, [loadGoals]);

  const [monthError, setMonthError] = useState<string | null>(null);

  function parseMonthInput(input: string): string | null {
    if (!input || !input.trim()) return null;
    const trimmed = input.trim();
    const now = new Date();

    // Try "December 2026" or "Dec 2026"
    const withYear = new Date(trimmed);
    if (!isNaN(withYear.getTime())) {
      return `${withYear.getFullYear()}-${String(withYear.getMonth() + 1).padStart(2, "0")}-01`;
    }

    // Try "December" alone — use current year
    const monthOnly = new Date(`${trimmed} ${now.getFullYear()}`);
    if (!isNaN(monthOnly.getTime())) {
      return `${monthOnly.getFullYear()}-${String(monthOnly.getMonth() + 1).padStart(2, "0")}-01`;
    }

    return null;
  }

  async function handleCreateGoal(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setMonthError(null);

    const parsedMonth = parseMonthInput(newGoal.month);
    if (!parsedMonth) {
      setMonthError("Please enter a month like December 2026.");
      return;
    }

    try {
      if (!newGoal.title.trim() || !newGoal.expected_outcome.trim()) throw new Error("Enter a title and expected outcome.");
      await createGoal({ ...newGoal, title: newGoal.title.trim(), expected_outcome: newGoal.expected_outcome.trim(), month: parsedMonth, deadline: newGoal.deadline || null });
      setNewGoal({
        title: "",
        expected_outcome: "",
        month: "",
        deadline: "",
        status: "active",
      });
      await loadGoals();
      setSuccess("Goal created.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create goal.");
    }
  }

  return (
    <ProtectedPage>
      <PageHeader
        title="Monthly Goals"
        description="What the team is working towards this month."
      />
      {error && (
        <div className="mb-4 p-3 rounded-md bg-destructive/10 text-destructive border border-destructive/20">
          {error}
        </div>
      )}
      {success && <p role="status" className="mb-4 border-2 border-success bg-success/10 p-3 text-sm text-success">{success}</p>}
      <div className="mb-6 flex flex-col justify-end gap-4 sm:flex-row sm:items-center">
        {isAdmin && (
          <button
            type="button"
            className="btn-primary"
            onClick={() => setCreating(!creating)}
          >
            {creating ? "Cancel" : "New Goal"}
          </button>
        )}
      </div>

      {creating && (
        <div className="mb-6 rounded-lg border p-4">
          <form onSubmit={handleCreateGoal} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <TextField
                label="Goal title"
                value={newGoal.title}
                onChange={(e) => setNewGoal({ ...newGoal, title: e.target.value })}
                required
                maxLength={200}
              />
              <TextField
                label="Month (e.g. December 2026)"
                value={newGoal.month}
                onChange={(e) => setNewGoal({ ...newGoal, month: e.target.value })}
                required
                maxLength={50}
              />
              {monthError && (
                <p className="text-xs text-destructive mt-1">{monthError}</p>
              )}
              <TextField
                label="Deadline"
                type="date"
                value={newGoal.deadline}
                onChange={(e) => setNewGoal({ ...newGoal, deadline: e.target.value })}
              />
            </div>
            <TextArea
              label="Expected outcome"
              value={newGoal.expected_outcome}
              onChange={(e) => setNewGoal({ ...newGoal, expected_outcome: e.target.value })}
              required
              maxLength={1000}
              rows={3}
            />
            <div>
              <label className="mb-1.5 block text-sm font-medium">Status</label>
              <select
                value={newGoal.status}
                onChange={(e) => setNewGoal({ ...newGoal, status: e.target.value as "active" | "completed" | "archived" })}
                className="w-full field"
              >
                <option value="active">Active</option>
                <option value="completed">Completed</option>
                <option value="archived">Archived</option>
              </select>
            </div>
            <button type="submit" className="btn-primary">
              Create Goal
            </button>
          </form>
        </div>
      )}

      {loading && <p className="text-sm text-muted">Loading goals...</p>}
      {!loading && goals.length === 0 && !error && (
        <EmptyState title="No monthly goals">
          {isAdmin ? "Create your first monthly goal to get started." : "No monthly goals have been set yet."}
        </EmptyState>
      )}
      {!loading && goals.length > 0 && (
        <div className="space-y-3">
          {goals.map((g) => {
            const progress = goalProgress.find((entry) => entry.goal_id === g.id);
            const percent = progress?.percent ?? 0;
            return <Link key={g.id} href={`/goals/${g.id}`} className="group block border-2 border-line bg-surface p-4 transition-colors hover:border-ink hover:bg-raised focus-visible:outline-offset-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-2">
                <div className="flex-1">
                  <h3 className="text-base font-bold text-ink">{g.title}</h3>
                  <p className="text-sm text-muted">{g.expected_outcome}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <span className={`border px-2 py-0.5 text-xs font-medium ${
                    g.status === "completed" ? "chip-status-completed" :
                    g.status === "archived" ? "chip-status-todo" :
                    "chip-status-in-progress"
                  }`}>
                    {g.status.charAt(0).toUpperCase() + g.status.slice(1)}
                  </span>
                  <span className="text-xs text-muted">{formatDate(g.deadline ?? g.created_at)}</span>
                </div>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-line">
                <span className="text-sm text-muted">
                  {g.month ? new Date(g.month).toLocaleDateString("en-US", { month: "long", year: "numeric" }) : "—"}
                </span>
                <span className="text-sm font-medium">{percent}% progress →</span>
              </div>
              <div className="mt-3 h-2 overflow-hidden border border-line bg-raised" role="progressbar" aria-label={`${g.title} progress`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}><div className="h-full bg-brand-blue" style={{ width: `${percent}%` }} /></div>
            </Link>
          })}
        </div>
      )}
      {isAdmin && !loading && <section className="mt-10 space-y-3" aria-labelledby="unassigned-goals-heading">
        <h2 id="unassigned-goals-heading" className="text-xl font-semibold">Unassigned to a goal</h2>
        <p className="text-sm text-muted">Assign these tasks to a monthly goal to include them in goal progress.</p>
        {tasks.filter((task) => !task.goal_id).length ? <div className="grid gap-3 sm:grid-cols-2">{tasks.filter((task) => !task.goal_id).map((task) => <TaskCard key={task.id} task={task} />)}</div> : <p className="text-sm text-muted">All tasks are linked to a goal.</p>}
      </section>}
    </ProtectedPage>
  );
}
