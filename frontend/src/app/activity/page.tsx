"use client";

export const dynamic = "force-dynamic";

import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import { ProtectedPage } from "@/components/ProtectedPage";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { ToastContext } from "@/components/common/Toast";
import { listActivity } from "@/services/taskService";
import type { ActivityRecord } from "@/services/taskService";

export default function Activity() {
  const [activities, setActivities] = useState<ActivityRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const toastCtx = useContext(ToastContext)
  const toast = useMemo(() => toastCtx ? toastCtx : () => {}, [toastCtx])

  const loadActivities = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await listActivity();
      setActivities(list);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load activity.");
      toast(e instanceof Error ? e.message : "Failed to load activity.", "error");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadActivities();
  }, [loadActivities]);

  return (
    <ProtectedPage>
      <PageHeader
        title="Activity"
        description="Recent task and progress history."
      />
      {error && (
        <div className="mb-4 p-3 rounded-md bg-destructive/10 text-destructive border border-destructive/20">
          {error}
        </div>
      )}
      {loading && <p className="text-sm text-muted">Loading activity…</p>}
      {!loading && activities.length === 0 && !error && (
        <EmptyState title="No activity yet">
          Task activity will appear here as work progresses.
        </EmptyState>
      )}
      {!loading && activities.length > 0 && (
        <div className="space-y-3">
          {activities.map((a) => (
            <div key={a.id} className="border-2 border-line rounded-lg p-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2">
                <div className="flex-1">
                  <h4 className="text-sm font-bold text-ink">{formatAction(a.action)}</h4>
                  <p className="text-xs text-muted">
                    {a.actor_name} • {new Date(a.created_at).toLocaleDateString()}
                  </p>
                </div>
                <span className="text-xs font-medium text-muted">
                  {new Date(a.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </span>
              </div>
              {a.details && Object.keys(a.details).length > 0 && (
                <div className="mt-2 p-2 rounded-md bg-muted/50 border border-muted/30 text-sm">
                  {Object.entries(a.details).map(([key, value]) => (
                    <div key={key} className="flex justify-between mb-1">
                      <span className="text-xs font-medium">{key.charAt(0).toUpperCase() + key.slice(1)}:</span>
                      <span className="text-xs">{String(value)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </ProtectedPage>
  );
}

function formatAction(action: string): string {
  const labels: Record<string, string> = {
    task_created: "Task Created",
    task_edited: "Task Edited",
    status_changed: "Status Changed",
    progress_changed: "Progress Changed",
    owner_changed: "Owner Changed",
    follower_added: "Follow-up Partner Added",
    follower_removed: "Follow-up Partner Removed",
    progress_update: "Progress Update",
    task_deleted: "Task Deleted",
    task_restored: "Task Restored",
    subtask_created: "Subtask Created",
    subtask_completed: "Subtask Completed",
  };
  return labels[action] || action;
}
