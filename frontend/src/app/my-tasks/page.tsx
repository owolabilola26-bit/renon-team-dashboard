"use client";

export const dynamic = "force-dynamic";

import { useCallback, useEffect, useState } from "react";
import { ProtectedPage } from "@/components/ProtectedPage";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { TaskCard } from "@/components/common/TaskCard";
import { listMyTasks } from "@/services/taskService";
import type { TaskWithDetails } from "@/services/taskService";
import { filterTasks, parseTaskFilter, taskFilterOptions, type TaskFilter } from "@/utils/taskFilters";

export default function MyTasks() {
  const [tasks, setTasks] = useState<TaskWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<TaskFilter>("all");

  const loadTasks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await listMyTasks();
      setTasks(list);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load your tasks.");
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

  const filteredTasks = filterTasks(tasks, filterStatus);

  return (
    <ProtectedPage>
      <PageHeader
        title="My Tasks"
        description="Tasks where you are the Primary Owner."
        actions={<label className="flex min-h-11 items-center gap-2 text-sm text-muted">
          <span>Status</span>
          <select value={filterStatus} onChange={(event) => setFilterStatus(parseTaskFilter(event.target.value))} className="field w-auto min-w-0">
            {taskFilterOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>}
      />
      {error && (
        <div className="mb-4 p-3 rounded-md bg-destructive/10 text-destructive border border-destructive/20">
          {error}
        </div>
      )}
      {loading && <p className="text-sm text-muted">Loading your tasks&hellip;</p>}
      {!loading && filteredTasks.length === 0 && !error && (
        <EmptyState title={tasks.length === 0 ? "No tasks assigned to you" : "No tasks found"}>
          {tasks.length === 0 ? "You’re not the owner of any tasks yet. Ask the team coordinator to assign one to you." : "No tasks match the selected filter."}
        </EmptyState>
      )}
      {!loading && filteredTasks.length > 0 && (
        <div className="space-y-3">
          {filteredTasks.map((t) => (
            <TaskCard key={t.id} task={t} showOwner={false} showPartners={true} showActions={true} />
          ))}
        </div>
      )}
    </ProtectedPage>
  );
}
