"use client";

export const dynamic = "force-dynamic";

import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ProtectedPage } from "@/components/ProtectedPage";
import { PageHeader } from "@/components/common/PageHeader";
import { TaskCard } from "@/components/common/TaskCard";
import { listTasks, startTask, updateTaskStatus } from "@/services/taskService";
import { useAuth } from "@/features/auth/AuthProvider";
import { ToastContext } from "@/components/common/Toast";
import type { TaskWithDetails } from "@/services/taskService";
import type { TaskStatus } from "@/types/database";

const STATUS_COLUMNS: { id: TaskStatus; label: string }[] = [
  { id: "todo", label: "To Do" },
  { id: "in_progress", label: "In Progress" },
  { id: "under_review", label: "Under Review" },
  { id: "blocked", label: "Blocked / Needs Attention" },
  { id: "completed", label: "Completed" },
];

export default function TaskBoard() {
  const { isAdmin, profile } = useAuth();
  const toastCtx = useContext(ToastContext)
  const toast = useMemo(() => toastCtx ? toastCtx : () => {}, [toastCtx])
  const [tasks, setTasks] = useState<TaskWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await listTasks();
      setTasks(list);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load tasks.");
      toast(e instanceof Error ? e.message : "Failed to load tasks.", "error");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  const columns = STATUS_COLUMNS.map((col) => ({
    ...col,
    tasks: tasks.filter((t) => t.status === col.id),
  }));

  const handleDragStart = (id: string) => {
    setDraggingId(id);
  };

  const handleDragEnd = () => {
    setDraggingId(null);
  };

  const handleDrop = async (targetStatus: TaskStatus, taskId: string) => {
    const moving = tasks.find((task) => task.id === taskId);
    if (taskId === draggingId || targetStatus === draggingStatus(draggingId, tasks)) return;
    setBusyTaskId(taskId);
    try {
      if (!isAdmin && moving?.status === "todo" && targetStatus === "in_progress") await startTask(taskId);
      else await updateTaskStatus(taskId, targetStatus);
      toast("Task status updated.");
      await loadTasks();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Failed to update status.", "error");
    } finally {
      setBusyTaskId(null);
    }
  };

  return (
    <ProtectedPage>
      <PageHeader
        title="Task Board"
        description="Swipe through columns on mobile, or drag tasks to change their status."
        actions={isAdmin && <Link href="/tasks/new" className="btn-primary min-h-11">New Task</Link>}
      />
      {error && (
        <div className="mb-4 p-3 rounded-md bg-destructive/10 text-destructive border border-destructive/20">
          {error}
        </div>
      )}
      {loading && <p className="text-sm text-muted">Loading tasks…</p>}
      {!loading && (
        <div className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-4 [scrollbar-width:thin] md:mx-0 md:grid md:grid-cols-2 md:overflow-visible md:px-0 md:pb-0 xl:h-[calc(100vh-200px)] xl:grid-cols-5 xl:overflow-hidden">
          {columns.map((col) => (
            <div
              key={col.id}
              className="flex min-h-64 w-[min(84vw,22rem)] shrink-0 snap-start flex-col border-2 border-line bg-surface md:w-auto md:min-w-0 md:shrink md:snap-none xl:min-h-0"
            >
              <div className="flex items-center justify-between px-4 py-3 border-b-2 border-line">
                <h3 className="text-base font-bold text-ink">{col.label}</h3>
                <span className="text-xs font-medium text-muted">{col.tasks.length}</span>
              </div>
              <div className="flex-1 overflow-y-auto p-3 space-y-3">
                {col.tasks.length === 0 && (
                  <p className="text-sm text-muted text-center italic">
                    {col.id === "completed" ? "No completed tasks yet." : "No tasks."}
                  </p>
                )}
                {col.tasks.map((t) => {
                  const isPartnerButNotOwner = (t.task_followers as { profiles?: { id?: string | null } }[]).some((f) => f.profiles?.id === profile?.id) && t.owner_id !== profile?.id && !isAdmin;
                  return (
                    <TaskCard
                      key={t.id}
                      task={t}
                      showOwner={true}
                      showPartners={true}
                      showActions={false}
                      draggable={!isPartnerButNotOwner}
                      onDragStart={() => handleDragStart(t.id)}
                      onDragEnd={handleDragEnd}
                      onDrop={() => handleDrop(col.id, t.id)}
                      isDragging={draggingId === t.id}
                      isBusy={busyTaskId === t.id}
                    />
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </ProtectedPage>
  );
}

function draggingStatus(id: string | null, tasks: TaskWithDetails[]): TaskStatus | null {
  if (!id) return null;
  const t = tasks.find((x) => x.id === id);
  return t ? t.status : null;
}
