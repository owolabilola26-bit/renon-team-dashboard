"use client";

export const dynamic = "force-dynamic";

import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import { ProtectedPage } from "@/components/ProtectedPage";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { ToastContext } from "@/components/common/Toast";
import { getPendingHandoverRequests, respondToHandoverRequest } from "@/services/taskService";
import type { HandoverRequest } from "@/services/taskService";

export default function HandoverRequests() {
  const [requests, setRequests] = useState<HandoverRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const toastCtx = useContext(ToastContext)
  const toast = useMemo(() => toastCtx ? toastCtx : () => {}, [toastCtx])

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await getPendingHandoverRequests();
      setRequests(list);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load handover requests.");
      toast(e instanceof Error ? e.message : "Failed to load handover requests.", "error");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  async function respond(requestId: string, accept: boolean) {
    setBusy(requestId, true);
    try {
      await respondToHandoverRequest(requestId, accept);
      toast(accept ? "Handover accepted." : "Handover declined.");
      setRequests((prev) => prev.filter((r) => r.id !== requestId));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to respond to handover request.");
    } finally {
      setBusy(requestId, false);
    }
  }

  const [busyIds, setBusyIds] = useState<Set<string>>(new Set());
  function setBusy(id: string, busy: boolean) {
    setBusyIds((prev) => {
      const next = new Set(prev);
      if (busy) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  return (
    <ProtectedPage>
      <PageHeader
        title="Handover Requests"
        description="Tasks where you have been asked to take over as follow-up partner."
      />
      {error && (
        <div className="mb-4 p-3 rounded-md bg-destructive/10 text-destructive border border-destructive/20">
          {error}
        </div>
      )}
      {loading && <p className="text-sm text-muted">Loading handover requests…</p>}
      {!loading && requests.length === 0 && !error && (
        <EmptyState title="No pending handover requests">
          No one has requested to hand over a task to you yet.
        </EmptyState>
      )}
      {!loading && requests.length > 0 && (
        <div className="space-y-3">
          {requests.map((r) => (
            <div key={r.id} className="border-2 border-line rounded-lg p-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2">
                <div className="flex-1">
                  <h3 className="text-base font-bold text-ink">Task #{r.task_id}</h3>
                  <p className="text-sm text-muted">{r.reason}</p>
                </div>
                <span className="text-xs font-medium text-muted">
                  Requested {new Date(r.created_at).toLocaleDateString()}
                </span>
              </div>
              {r.work_completed && (
                <div className="mb-2">
                  <label className="text-xs font-semibold text-muted block mb-1">Work completed:</label>
                  <p className="text-sm">{r.work_completed}</p>
                </div>
              )}
              {r.remaining_work && (
                <div className="mb-2">
                  <label className="text-xs font-semibold text-muted block mb-1">Remaining work:</label>
                  <p className="text-sm">{r.remaining_work}</p>
                </div>
              )}
              {r.notes && (
                <div className="mb-3">
                  <label className="text-xs font-semibold text-muted block mb-1">Notes:</label>
                  <p className="text-sm">{r.notes}</p>
                </div>
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => respond(r.id, true)}
                  disabled={busyIds.has(r.id)}
                  className="btn-primary px-4 py-1.5 text-sm"
                >
                  Accept
                </button>
                <button
                  type="button"
                  onClick={() => respond(r.id, false)}
                  disabled={busyIds.has(r.id)}
                  className="btn-secondary px-4 py-1.5 text-sm"
                >
                  Decline
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </ProtectedPage>
  );
}
