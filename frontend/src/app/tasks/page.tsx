"use client";

export const dynamic = "force-dynamic";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ProtectedPage } from "@/components/ProtectedPage";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { TaskCard } from "@/components/common/TaskCard";
import { listTasks } from "@/services/taskService";
import { useAuth } from "@/features/auth/AuthProvider";
import type { TaskWithDetails } from "@/services/taskService";
import { filterTasks, parseTaskFilter, taskFilterOptions, type TaskFilter } from "@/utils/taskFilters";

export default function Tasks() {
  const { isAdmin } = useAuth();
  const [tasks, setTasks] = useState<TaskWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<TaskFilter>("all");

  const loadTasks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await listTasks();
      setTasks(list);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load tasks.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  useEffect(() => {
    setFilterStatus(parseTaskFilter(new URLSearchParams(window.location.search).get("status")));
  }, []);

  const filtered = filterTasks(tasks, filterStatus);

  return (
    <ProtectedPage requireAdmin={!isAdmin}>
      <PageHeader
        title="Tasks"
        description="All team tasks, with owners and follow-up partners."
      />
      {error && (
        <div className="mb-4 p-3 rounded-md bg-destructive/10 text-destructive border border-destructive/20">
          {error}
        </div>
      )}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-4">
          <h2 className="text-lg font-bold">Tasks</h2>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted">Status:</span>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(parseTaskFilter(e.target.value))}
              className="field text-sm"
            >
              {taskFilterOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </div>
        </div>
        <Link href="/tasks/new" className="btn-primary">
          New Task
        </Link>
      </div>
      {loading && <p className="text-sm text-muted">Loading tasks&hellip;</p>}
      {!loading && filtered.length === 0 && !error && (
        <EmptyState title="No tasks found">
          No tasks match the current filter. Create your first task to get started.
        </EmptyState>
      )}
      {!loading && filtered.length > 0 && (
        <div className="space-y-3">
          {filtered.map((t) => (
            <TaskCard key={t.id} task={t} showOwner={true} showPartners={true} showActions={true} />
          ))}
        </div>
      )}
    </ProtectedPage>
  );
}
