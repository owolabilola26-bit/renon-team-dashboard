"use client";

export const dynamic = "force-dynamic";

import { useCallback, useEffect, useState } from "react";
import { ProtectedPage } from "@/components/ProtectedPage";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { TaskCard } from "@/components/common/TaskCard";
import { listMyTasks } from "@/services/taskService";
import type { TaskWithDetails } from "@/services/taskService";

export default function MyTasks() {
  const [tasks, setTasks] = useState<TaskWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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

  return (
    <ProtectedPage>
      <PageHeader
        title="My Tasks"
        description="Tasks where you are the Primary Owner."
      />
      {error && (
        <div className="mb-4 p-3 rounded-md bg-destructive/10 text-destructive border border-destructive/20">
          {error}
        </div>
      )}
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-lg font-bold">My Tasks</h2>
      </div>
      {loading && <p className="text-sm text-muted">Loading your tasks&hellip;</p>}
      {!loading && tasks.length === 0 && !error && (
        <EmptyState title="No tasks assigned to you">
          You&rsquo;re not the owner of any tasks yet. Ask the team coordinator to assign one to you.
        </EmptyState>
      )}
      {!loading && tasks.length > 0 && (
        <div className="space-y-3">
          {tasks.map((t) => (
            <TaskCard key={t.id} task={t} showOwner={false} showPartners={true} showActions={true} />
          ))}
        </div>
      )}
    </ProtectedPage>
  );
}
