'use client'

import { useState } from "react"
import Link from "next/link"
import { useToast } from "@/components/common/Toast"
import { useAuth } from "@/features/auth/AuthProvider"
import { statusColor, statusLabel, priorityColor, priorityLabel } from "@/components/common/TaskBadges"
import { updateTaskStatus, updateTaskProgress } from "@/services/taskService"
import { getDisplayName } from "@/utils/displayName"
import type { TaskWithDetails } from "@/services/taskService"
import type { TaskStatus } from "@/types/database"

interface Props {
  task: TaskWithDetails
}

export function TaskDetailContent({ task }: Props) {
  const { profile, isAdmin } = useAuth()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const [editingStatus, setEditingStatus] = useState(false)
  const [editingProgress, setEditingProgress] = useState(false)
  const [newStatus, setNewStatus] = useState<string>(task.status)
  const [newProgress, setNewProgress] = useState<number>(task.progress_percent)

  const isOwner = profile?.id === task.owner_id
  const canEdit = isAdmin || isOwner
  const statusClass = statusColor(task.status)
  const priorityClass = priorityColor(task.priority)

  const overdue = task.due_date && new Date(task.due_date) < new Date() && task.status !== "completed"

  async function handleStatusChange(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      await updateTaskStatus(task.id, newStatus as TaskStatus)
      toast("Task status updated.")
      setEditingStatus(false)
    } catch (e) {
      toast(e instanceof Error ? e.message : "Failed to update status.", "error")
    } finally {
      setBusy(false)
    }
  }

  async function handleProgressChange(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      await updateTaskProgress(task.id, newProgress)
      toast("Progress updated.")
      setEditingProgress(false)
    } catch (e) {
      toast(e instanceof Error ? e.message : "Failed to update progress.", "error")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <Link href="/tasks" className="text-sm text-primary hover:underline">
          ← Back to tasks
        </Link>
        {canEdit && (
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setEditingStatus(true)}
            disabled={busy}
          >
            Change Status
          </button>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-6">
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-ink mb-2">{task.title}</h1>
          {task.expected_deliverable && (
            <p className="text-lg text-muted line-clamp-2">{task.expected_deliverable}</p>
          )}
          {task.description && (
            <div className="mt-4">
              <h4 className="text-sm font-semibold text-ink mb-1">Description</h4>
              <p className="text-muted">{task.description}</p>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <span className={`px-2 py-0.5 rounded text-xs font-medium border ${statusClass}`}>
              {statusLabel(task.status)}
            </span>
            <span className={`px-2 py-0.5 rounded text-xs font-medium border ${priorityClass}`}>
              {priorityLabel(task.priority)}
            </span>
            {overdue && (
              <span className="px-2 py-0.5 rounded text-xs font-medium border-danger text-danger">
                Overdue
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 text-sm">
            <span className="font-medium text-ink">Progress:</span>
            <span className="font-mono">{task.progress_percent}%</span>
          </div>
        </div>
      </div>

      {/* Status edit form */}
      {editingStatus && (
        <div className="bg-surface border-2 border-line rounded-lg p-4">
          <form onSubmit={handleStatusChange} className="space-y-3">
            <label className="text-sm font-medium text-ink block mb-1">New status</label>
            <select
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value)}
              className="w-full field"
            >
              <option value="todo">To Do</option>
              <option value="in_progress">In Progress</option>
              <option value="under_review">Under Review</option>
              <option value="completed">Completed</option>
              <option value="blocked">Blocked</option>
            </select>
            <div className="flex gap-2">
              <button type="submit" className="btn-primary" disabled={busy}>
                {busy ? "Saving…" : "Save"}
              </button>
              <button type="button" className="btn-secondary" onClick={() => setEditingStatus(false)} disabled={busy}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Progress edit form */}
      {editingProgress && (
        <div className="bg-surface border-2 border-line rounded-lg p-4">
          <form onSubmit={handleProgressChange} className="space-y-3">
            <label className="text-sm font-medium text-ink block mb-1">Progress percentage</label>
            <input
              type="number"
              value={newProgress}
              min={0}
              max={100}
              step={1}
              onChange={(e) => setNewProgress(parseInt(e.target.value) || 0)}
              className="w-32 field"
            />
            <div className="flex gap-2">
              <button type="submit" className="btn-primary" disabled={busy}>
                {busy ? "Saving…" : "Save"}
              </button>
              <button type="button" className="btn-secondary" onClick={() => setEditingProgress(false)} disabled={busy}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Task info */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="bg-surface border-2 border-line rounded-lg p-4">
          <h4 className="text-sm font-semibold text-ink mb-2">Owner</h4>
          <p className="text-sm">{task.owner ? getDisplayName(task.owner) : "—"}</p>
          {task.owner?.email && <p className="text-xs text-muted">{task.owner.email}</p>}
        </div>

        <div className="bg-surface border-2 border-line rounded-lg p-4">
          <h4 className="text-sm font-semibold text-ink mb-2">Follow-up Partners</h4>
          {task.task_followers && task.task_followers.length > 0 ? (
            task.task_followers.map((f) => (
              <div key={f.id} className="flex items-center gap-2 text-sm">
                <span className={`text-xs font-bold ${f.slot === 1 ? "text-info" : "text-muted"}`}>
                  Partner {f.slot}
                </span>
                <span>{f.profiles ? getDisplayName(f.profiles) : "Unknown"}</span>
              </div>
            ))
          ) : (
            <p className="text-xs text-muted">No partners assigned.</p>
          )}
        </div>

        <div className="bg-surface border-2 border-line rounded-lg p-4">
          <h4 className="text-sm font-semibold text-ink mb-2">Dates</h4>
          <p className="text-sm">Due: {task.due_date ?? "—"}</p>
          <p className="text-sm">Start: {task.start_date ?? "—"}</p>
        </div>
      </div>

      {/* Subtasks placeholder */}
      <div className="border-2 border-line rounded-lg p-4">
        <h4 className="text-sm font-semibold text-ink mb-2">Subtasks</h4>
        <p className="text-sm text-muted">Subtask management coming in the next phase.</p>
      </div>

      {/* Progress updates placeholder */}
      <div className="border-2 border-line rounded-lg p-4">
        <h4 className="text-sm font-semibold text-ink mb-2">Progress Updates</h4>
        <p className="text-sm text-muted">Progress update history coming in the next phase.</p>
      </div>
    </div>
  )
}
