"use client";

export const dynamic = "force-dynamic";

import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import { ProtectedPage } from "@/components/ProtectedPage";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { ToastContext } from "@/components/common/Toast";
import { listNotifications, markNotificationsRead } from "@/services/taskService";
import type { Notification } from "@/services/taskService";

export default function Notifications() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const toastCtx = useContext(ToastContext)
  const toast = useMemo(() => toastCtx ? toastCtx : () => {}, [toastCtx])

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await listNotifications();
      setNotifications(list);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load notifications.");
      toast(e instanceof Error ? e.message : "Failed to load notifications.", "error");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const unreadCount = notifications.filter((n) => !n.read_at).length;

  async function markAllRead() {
    try {
      await markNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, read_at: new Date().toISOString() })));
      toast("All notifications marked as read.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to mark notifications as read.");
    }
  }

  async function markOneRead(id: string) {
    try {
      await markNotificationsRead();
      setNotifications((prev) => prev.map((n) => n.id === id ? { ...n, read_at: new Date().toISOString() } : n));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to mark notification as read.");
    }
  }

  return (
    <ProtectedPage>
      <PageHeader
        title="Notifications"
        description={unreadCount > 0 ? `${unreadCount} unread` : "No unread notifications"}
      />
      {error && (
        <div className="mb-4 p-3 rounded-md bg-destructive/10 text-destructive border border-destructive/20">
          {error}
        </div>
      )}
      {unreadCount > 0 && (
        <button
          type="button"
          onClick={markAllRead}
          className="btn-secondary px-3 py-1 text-sm mb-4"
        >
          Mark all as read
        </button>
      )}
      {loading && <p className="text-sm text-muted">Loading notifications…</p>}
      {!loading && notifications.length === 0 && !error && (
        <EmptyState title="No notifications">
          You have no notifications.
        </EmptyState>
      )}
      {!loading && notifications.length > 0 && (
        <div className="space-y-3">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`border-2 border-line rounded-lg p-4 ${!n.read_at ? "border-info bg-surface/50" : "border-transparent bg-muted/30"}`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2">
                <div className="flex-1">
                  <h4 className="text-sm font-bold text-ink">{n.title}</h4>
                  <p className="text-sm text-muted">{n.message}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`text-xs font-medium ${!n.read_at ? "text-info" : "text-muted"}`}>
                    {n.read_at ? "Read" : "Unread"}
                  </span>
                  <span className="text-xs text-muted">{new Date(n.created_at).toLocaleDateString()}</span>
                </div>
              </div>
              {!n.read_at && (
                <button
                  type="button"
                  onClick={() => markOneRead(n.id)}
                  className="text-xs text-primary hover:underline mt-2"
                >
                  Mark as read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </ProtectedPage>
  );
}
