'use client'

import { useState } from "react"
import Link from "next/link"
import { useAuth } from "@/features/auth/AuthProvider"
import { statusColor, statusLabel, priorityColor, priorityLabel } from "@/components/common/TaskBadges"
import { updateTaskStatus, updateTaskProgress, listSubtasks, createSubtask, updateSubtaskStatus, deleteSubtask, createTaskUpdate, createHandoverRequest } from "@/services/taskService"
import { getDisplayName } from "@/utils/displayName"
import type { TaskWithDetails } from "@/services/taskService"
import type { TaskStatus, Subtask } from "@/types/database"
import { TextField, TextArea } from "@/components/common/Field"

interface Props {
  task: TaskWithDetails
}

export function TaskDetailContent({ task }: Props) {
  const { profile, isAdmin } = useAuth()
  const [busy, setBusy] = useState(false)
  const [editingStatus, setEditingStatus] = useState(false)
  const [editingProgress, setEditingProgress] = useState(false)
  const [newStatus, setNewStatus] = useState<string>(task.status)
  const [newProgress, setNewProgress] = useState<number>(task.progress_percent)
  const [subtasks, setSubtasks] = useState<Subtask[]>([])
  const [subtasksLoading, setSubtasksLoading] = useState(true)
  const [newSubtaskTitle, setNewSubtaskTitle] = useState("")
  const [newSubtaskDesc, setNewSubtaskDesc] = useState("")
  const [newSubtaskDueDate, setNewSubtaskDueDate] = useState("")
  const [newUpdateNote, setNewUpdateNote] = useState("")

  const isOwner = profile?.id === task.owner_id
  const canEdit = isAdmin || isOwner
  const canSubmitForReview = isOwner && task.status === "in_progress"
  const canApproveOrReturn = isAdmin && task.status === "under_review"
  const canRequestHandover = isOwner && (task.status === "in_progress" || task.status === "under_review") && task.task_followers?.some((f) => f.slot === 1)
  const [showingHandoverForm, setShowingHandoverForm] = useState(false)
  const [handoverReason, setHandoverReason] = useState("")
  const [handoverWorkCompleted, setHandoverWorkCompleted] = useState("")
  const [handoverRemainingWork, setHandoverRemainingWork] = useState("")
  const [handoverNotes, setHandoverNotes] = useState("")
  const statusClass = statusColor(task.status)
  const priorityClass = priorityColor(task.priority)

  const overdue = task.due_date && new Date(task.due_date) < new Date() && task.status !== "completed"

  async function loadSubtasks() {
    setSubtasksLoading(true)
    try {
      const list = await listSubtasks(task.id)
      setSubtasks(list)
    } catch (e) {
      console.error("Failed to load subtasks:", e)
    } finally {
      setSubtasksLoading(false)
    }
  }

  async function handleStatusChange(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      await updateTaskStatus(task.id, newStatus as TaskStatus)
      setEditingStatus(false)
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed to update status.")
    } finally {
      setBusy(false)
    }
  }

  async function handleProgressChange(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      await updateTaskProgress(task.id, newProgress)
      setEditingProgress(false)
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed to update progress.")
    } finally {
      setBusy(false)
    }
  }

  async function handleCreateSubtask(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      await createSubtask(task.id, newSubtaskTitle, newSubtaskDesc || undefined, newSubtaskDueDate || undefined)
      setNewSubtaskTitle("")
      setNewSubtaskDesc("")
      setNewSubtaskDueDate("")
      await loadSubtasks()
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed to create subtask.")
    } finally {
      setBusy(false)
    }
  }

  async function handleToggleSubtask(subtaskId: string, currentStatus: string) {
    try {
      const newStatus = currentStatus === "done" ? "todo" : "done"
      await updateSubtaskStatus(subtaskId, newStatus)
      await loadSubtasks()
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed to update subtask.")
    }
  }

  async function handleDeleteSubtask(subtaskId: string) {
    if (!window.confirm("Delete this subtask?")) return
    try {
      await deleteSubtask(subtaskId)
      await loadSubtasks()
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed to delete subtask.")
    }
  }

  async function handleSubmitForReview() {
    setBusy(true)
    try {
      await updateTaskStatus(task.id, "under_review")
      setBusy(false)
    } catch (e) {
      setBusy(false)
      alert(e instanceof Error ? e.message : "Failed to submit for review.")
    }
  }

  async function handleApprove() {
    setBusy(true)
    try {
      await updateTaskStatus(task.id, "completed")
      setBusy(false)
    } catch (e) {
      setBusy(false)
      alert(e instanceof Error ? e.message : "Failed to approve task.")
    }
  }

  async function handleReturn() {
    const reason = window.confirm("Return this task for revision? This will set status back to In Progress.")
    if (!reason) return
    setBusy(true)
    try {
      await updateTaskStatus(task.id, "in_progress")
      setBusy(false)
    } catch (e) {
      setBusy(false)
      alert(e instanceof Error ? e.message : "Failed to return task.")
    }
  }

  async function handleRequestHandover(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      // Get the primary partner (slot 1)
      const primaryPartner = task.task_followers?.find((f) => f.slot === 1)
      if (!primaryPartner?.profiles?.id) {
        alert("No primary partner assigned to this task.")
        return
      }
      await createHandoverRequest({
        taskId: task.id,
        toUserId: primaryPartner.profiles.id,
        reason: handoverReason,
        workCompleted: handoverWorkCompleted || undefined,
        remainingWork: handoverRemainingWork || undefined,
        notes: handoverNotes || undefined,
      })
      setShowingHandoverForm(false)
      setHandoverReason("")
      setHandoverWorkCompleted("")
      setHandoverRemainingWork("")
      setHandoverNotes("")
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to request handover.")
    } finally {
      setBusy(false)
    }
  }

  async function handleCreateUpdateNote(e: React.FormEvent) {
    e.preventDefault()
    if (!newUpdateNote.trim()) return
    setBusy(true)
    try {
      await createTaskUpdate(task.id, newUpdateNote)
      setNewUpdateNote("")
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to add update.")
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
        {canEdit && (
          <Link href={`/tasks/${task.id}/edit`} className="btn-secondary">
            Edit Task
          </Link>
        )}
        {canRequestHandover && (
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setShowingHandoverForm(!showingHandoverForm)}
            disabled={busy}
          >
            {showingHandoverForm ? "Cancel Handover" : "Request Handover"}
          </button>
        )}
        {canSubmitForReview && (
          <button
            type="button"
            className="btn-primary"
            onClick={handleSubmitForReview}
            disabled={busy}
          >
            Submit for Review
          </button>
        )}
        {canApproveOrReturn && (
          <div className="flex gap-2">
            <button
              type="button"
              className="btn-primary"
              onClick={handleApprove}
              disabled={busy}
            >
              Approve
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={handleReturn}
              disabled={busy}
            >
              Return
            </button>
          </div>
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

      {/* Subtasks */}
        <div className="border-2 border-line rounded-lg p-4">
        <div className="flex items-center justify-between mb-3">
          <h4 className="text-sm font-semibold text-ink">Subtasks</h4>
          {canEdit && (
            <button type="button" className="text-xs text-primary hover:underline" onClick={() => setEditingStatus(false)}>Add</button>
          )}
        </div>
        {subtasksLoading ? (
          <p className="text-sm text-muted">Loading subtasks…</p>
        ) : subtasks.length === 0 ? (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-muted">No subtasks yet.</p>
            {canEdit && (
              <form onSubmit={handleCreateSubtask} className="space-y-2">
                <TextField
                  label="Subtask title"
                  value={newSubtaskTitle}
                  onChange={(e) => setNewSubtaskTitle(e.target.value)}
                  required
                  maxLength={200}
                />
                <button type="submit" className="btn-primary" disabled={busy || !newSubtaskTitle.trim()}>
                  Add Subtask
                </button>
              </form>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            {subtasks.map((s) => (
              <div key={s.id} className="flex items-center gap-3 p-2 rounded border border-line bg-surface">
                <select
                  value={s.status}
                  onChange={() => handleToggleSubtask(s.id, s.status)}
                  className="rounded border p-1 text-xs"
                >
                  <option value="todo">Todo</option>
                  <option value="in_progress">In Progress</option>
                  <option value="done">Done</option>
                </select>
                <span className={`flex-1 ${s.status === "done" ? "line-through text-muted" : ""}`}>
                  {s.title}
                </span>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => handleDeleteSubtask(s.id)}
                    className="text-xs text-danger hover:text-red-700"
                  >
                    Delete
                  </button>
        )}
        {canRequestHandover && showingHandoverForm && (
          <div className="bg-surface border-2 border-line rounded-lg p-4">
            <h4 className="text-sm font-semibold text-ink mb-3">Request Handover</h4>
            <form onSubmit={handleRequestHandover} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">Reason for handover</label>
                <textarea
                  value={handoverReason}
                  onChange={(e) => setHandoverReason(e.target.value)}
                  rows={3}
                  className="field"
                  placeholder="Why are you handing over this task?"
                  required
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">Work completed</label>
                  <textarea
                    value={handoverWorkCompleted}
                    onChange={(e) => setHandoverWorkCompleted(e.target.value)}
                    rows={2}
                    className="field"
                    placeholder="What has been completed so far?"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">Remaining work</label>
                  <textarea
                    value={handoverRemainingWork}
                    onChange={(e) => setHandoverRemainingWork(e.target.value)}
                    rows={2}
                    className="field"
                    placeholder="What still needs to be done?"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">Additional notes</label>
                <textarea
                  value={handoverNotes}
                  onChange={(e) => setHandoverNotes(e.target.value)}
                  rows={2}
                  className="field"
                  placeholder="Any additional context for the receiving partner?"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={busy || !handoverReason.trim()}
                >
                  Request Handover
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setShowingHandoverForm(false)}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
            ))}
          </div>
        )}
      </div>

      {/* Progress Updates */}
      <div className="border-2 border-line rounded-lg p-4">
        <h4 className="text-sm font-semibold text-ink mb-2">Progress Updates</h4>
        <div className="space-y-3">
          {task.task_updates && task.task_updates.length > 0 ? (
            task.task_updates.map((u) => (
              <div key={u.id} className="p-3 rounded-md bg-muted/50 border border-muted/30">
                <div className="flex justify-between items-start mb-1">
                  <span className="text-xs font-semibold">{u.profiles ? getDisplayName(u.profiles) : "Unknown"}</span>
                  <span className="text-xs text-muted">{new Date(u.created_at).toLocaleDateString()}</span>
                </div>
                <p className="text-sm">{u.note}</p>
              </div>
            ))
          ) : (
            <p className="text-sm text-muted">No progress updates yet.</p>
          )}
        </div>
        {canEdit && (
          <div className="mt-4">
            <form onSubmit={handleCreateUpdateNote} className="space-y-2">
              <TextArea
                label="Progress note"
                value={newUpdateNote}
                onChange={(e) => setNewUpdateNote(e.target.value)}
                rows={2}
                placeholder="Describe what progress was made..."
              />
              <button type="submit" className="btn-primary" disabled={busy || !newUpdateNote.trim()}>
                Add Update
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  )
}
