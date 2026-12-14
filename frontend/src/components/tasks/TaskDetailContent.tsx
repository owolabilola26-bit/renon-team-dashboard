'use client'

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useAuth } from "@/features/auth/AuthProvider"
import { useToast } from "@/components/common/Toast"
import { priorityColor, priorityLabel } from "@/components/common/TaskBadges"
import { TaskStatusControl } from "@/components/tasks/TaskStatusControl"
import { approveTaskReview, createHandoverRequest, createSubtask, createTaskUpdate, deleteSubtask, getTask, listSubtasks, startTask, submitTaskReview, updateSubtask, updateSubtaskStatus, updateTaskProgress, updateTaskStatus } from "@/services/taskService"
import type { TaskWithDetails } from "@/services/taskService"
import type { Subtask, TaskStatus } from "@/types/database"
import { TextArea, TextField } from "@/components/common/Field"

export function TaskDetailContent({ task }: { task: TaskWithDetails }) {
  const { profile, isAdmin } = useAuth()
  const toast = useToast()
  const [taskData, setTaskData] = useState(task)
  const [subtasks, setSubtasks] = useState<Subtask[]>([])
  const [subtasksLoading, setSubtasksLoading] = useState(true)
  const [subtasksError, setSubtasksError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [showSubtaskForm, setShowSubtaskForm] = useState(false)
  const [newSubtask, setNewSubtask] = useState({ title: "", description: "", dueDate: "" })
  const [editingSubtask, setEditingSubtask] = useState<string | null>(null)
  const [subtaskDraft, setSubtaskDraft] = useState({ title: "", description: "", dueDate: "" })
  const [newUpdateNote, setNewUpdateNote] = useState("")
  const [reviewNote, setReviewNote] = useState("")
  const [progressDraft, setProgressDraft] = useState(task.progress_percent)
  const [editingProgress, setEditingProgress] = useState(false)
  const [showHandover, setShowHandover] = useState(false)
  const [handoverReason, setHandoverReason] = useState("")
  const [handoverCompleted, setHandoverCompleted] = useState("")
  const [handoverRemaining, setHandoverRemaining] = useState("")
  const [handoverNotes, setHandoverNotes] = useState("")

  useEffect(() => { setTaskData(task) }, [task])
  const canEditSubtasks = isAdmin || profile?.id === taskData.owner_id
  const isOwner = profile?.id === taskData.owner_id
  const isAssignedPartner = Boolean(profile?.id && taskData.task_followers?.some((follower) => follower.user_id === profile.id))
  const myReview = taskData.review_requirements?.find((reviewer) => reviewer.user_id === profile?.id)
  const missingReviews = taskData.review_requirements?.filter((reviewer) => !reviewer.submitted_at) ?? []
  const doneCount = useMemo(() => subtasks.filter((item) => item.status === "done").length, [subtasks])
  const canHandover = isOwner && ["in_progress", "under_review"].includes(taskData.status) && taskData.task_followers?.some((item) => item.slot === 1)
  const overdue = Boolean(taskData.due_date && new Date(`${taskData.due_date}T00:00:00`) < new Date(new Date().toDateString()) && taskData.status !== "completed")

  const refreshTask = useCallback(async () => {
    const updated = await getTask(taskData.id)
    if (updated) {
      setTaskData(updated)
      setProgressDraft(updated.progress_percent)
    }
    return updated
  }, [taskData.id])

  const loadSubtasks = useCallback(async () => {
    setSubtasksLoading(true)
    setSubtasksError(null)
    try {
      const rows = await listSubtasks(taskData.id)
      setSubtasks(rows)
    } catch (error) {
      setSubtasksError(error instanceof Error ? error.message : "We couldn't load the subtasks. Please try again.")
    } finally {
      setSubtasksLoading(false)
    }
  }, [taskData.id])

  useEffect(() => { void loadSubtasks() }, [loadSubtasks])

  useEffect(() => {
    let syncing = false
    const refreshWhenActive = async () => {
      if (syncing || document.visibilityState !== "visible") return
      syncing = true
      try { await refreshTask() } catch { /* Keep the current task visible and retry on the next focus or interval. */ }
      finally { syncing = false }
    }
    const interval = window.setInterval(() => { void refreshWhenActive() }, 30_000)
    window.addEventListener("focus", refreshWhenActive)
    document.addEventListener("visibilitychange", refreshWhenActive)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener("focus", refreshWhenActive)
      document.removeEventListener("visibilitychange", refreshWhenActive)
    }
  }, [refreshTask])

  async function withBusy(action: () => Promise<void>) {
    setBusy(true)
    setActionError(null)
    setSuccess(null)
    try { await action() }
    catch (error) { setActionError(error instanceof Error ? error.message : "The change could not be saved.") }
    finally { setBusy(false) }
  }

  async function handleCreateSubtask(event: React.FormEvent) {
    event.preventDefault()
    await withBusy(async () => {
      const created = await createSubtask(taskData.id, newSubtask.title, newSubtask.description || undefined, newSubtask.dueDate || undefined)
      setSubtasks((previous) => [...previous, created])
      setNewSubtask({ title: "", description: "", dueDate: "" })
      setSuccess("Subtask added.")
      await refreshTask()
    })
  }

  async function handleSubtaskStatus(id: string, status: "todo" | "in_progress" | "done") {
    await withBusy(async () => {
      const updated = await updateSubtaskStatus(id, status)
      setSubtasks((previous) => previous.map((item) => item.id === id ? updated : item))
      setSuccess(status === "done" ? "Subtask completed." : "Subtask status updated.")
      await refreshTask()
    })
  }

  async function handleSaveSubtask(event: React.FormEvent) {
    event.preventDefault()
    if (!editingSubtask) return
    await withBusy(async () => {
      const updated = await updateSubtask(editingSubtask, subtaskDraft)
      setSubtasks((previous) => previous.map((item) => item.id === editingSubtask ? updated : item))
      setEditingSubtask(null)
      setSuccess("Subtask updated.")
    })
  }

  async function handleDeleteSubtask(id: string) {
    if (!window.confirm("Delete this subtask? This cannot be undone.")) return
    await withBusy(async () => {
      await deleteSubtask(id)
      setSubtasks((previous) => previous.filter((item) => item.id !== id))
      setSuccess("Subtask deleted.")
      await refreshTask()
    })
  }

  async function handleProgress(event: React.FormEvent) {
    event.preventDefault()
    await withBusy(async () => {
      const updated = await updateTaskProgress(taskData.id, progressDraft)
      setTaskData(updated)
      setEditingProgress(false)
      setSuccess("Progress updated.")
    })
  }

  async function handleStatusChange(status: TaskStatus) {
    setActionError(null)
    setSuccess(null)
    setBusy(true)
    try {
      const updated = !isAdmin && taskData.status === "todo" && status === "in_progress"
        ? await startTask(taskData.id)
        : await updateTaskStatus(taskData.id, status)
      setTaskData((previous) => ({ ...previous, ...updated }))
      setSuccess("Task status updated.")
    } catch (error) {
      throw error instanceof Error ? error : new Error("The task status could not be updated.")
    } finally {
      setBusy(false)
    }
  }

  async function handleReviewSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (!reviewNote.trim()) return
    await withBusy(async () => {
      const updated = await submitTaskReview(taskData.id, reviewNote)
      setTaskData((previous) => ({ ...previous, ...updated }))
      setReviewNote("")
      setSuccess("Your review was submitted to the administrator.")
    })
  }

  async function handleAddUpdate(event: React.FormEvent) {
    event.preventDefault()
    if (!newUpdateNote.trim()) return
    await withBusy(async () => {
      const update = await createTaskUpdate(taskData.id, newUpdateNote)
      setTaskData((previous) => ({ ...previous, task_updates: [{ ...update, profiles: update.author }, ...(previous.task_updates ?? [])] }))
      setNewUpdateNote("")
      setSuccess("Progress update added.")
      toast("Progress update added.")
    })
  }

  async function handleHandover(event: React.FormEvent) {
    event.preventDefault()
    const partner = taskData.task_followers?.find((item) => item.slot === 1)?.profiles
    if (!partner) { setActionError("No primary partner is assigned to this task."); return }
    await withBusy(async () => {
      await createHandoverRequest({ taskId: taskData.id, toUserId: partner.id, reason: handoverReason, workCompleted: handoverCompleted || undefined, remainingWork: handoverRemaining || undefined, notes: handoverNotes || undefined })
      setHandoverReason("")
      setHandoverCompleted("")
      setHandoverRemaining("")
      setHandoverNotes("")
      setShowHandover(false)
      setSuccess("Handover requested.")
    })
  }

  const progress = Math.max(0, Math.min(100, taskData.progress_percent))

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <Link href="/tasks" className="btn-secondary min-h-11">← Back to tasks</Link>
        {isAdmin && <Link href={`/tasks/${taskData.id}/edit`} className="btn-secondary min-h-11">Edit Task</Link>}
        {canHandover && <button type="button" className="btn-secondary min-h-11" onClick={() => setShowHandover((value) => !value)}>{showHandover ? "Cancel handover" : "Request handover"}</button>}
      </div>

      <header className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <TaskStatusControl taskId={taskData.id} status={taskData.status} isAdmin={isAdmin} isOwner={isOwner} reviewApproved={taskData.review_approved} onChange={handleStatusChange} />
          {isAdmin && taskData.status === "under_review" && !taskData.review_approved && <button type="button" className="btn-primary min-h-11" disabled={busy || missingReviews.length > 0} onClick={() => void withBusy(async () => { const updated = await approveTaskReview(taskData.id); setTaskData((previous) => ({ ...previous, ...updated })); setSuccess("Review approved. The owner can now complete this task.") })}>Approve task</button>}
          {isAdmin && taskData.status === "under_review" && taskData.review_approved && <span className="inline-flex min-h-11 items-center border border-success px-3 py-1 text-sm font-medium text-success">Approved for completion</span>}
          <span className={`border px-2 py-1 text-xs font-medium ${priorityColor(taskData.priority)}`}>{priorityLabel(taskData.priority)}</span>
          {overdue && <span className="border border-danger px-2 py-1 text-xs font-medium text-danger">Overdue</span>}
        </div>
        <h1 className="break-words text-2xl font-bold sm:text-3xl">{taskData.title}</h1>
        <p className="text-lg text-muted">{taskData.expected_deliverable}</p>
        {taskData.description && <p className="whitespace-pre-wrap text-ink">{taskData.description}</p>}
        <div className="max-w-xl space-y-2">
          <div className="flex justify-between gap-3 text-sm"><span>Progress</span><span>{progress}%</span></div>
          <div className="h-3 overflow-hidden border border-line bg-raised" role="progressbar" aria-label="Task progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
            <div className="h-full bg-brand-blue transition-[width]" style={{ width: `${progress}%` }} />
          </div>
          {subtasks.length === 0 && (isOwner || isAdmin) && <button type="button" className="text-sm font-medium text-info underline" onClick={() => { setProgressDraft(progress); setEditingProgress((value) => !value) }}>Edit progress</button>}
        </div>
      </header>

      {actionError && <p role="alert" className="border-2 border-danger bg-danger/10 p-3 text-sm text-danger">{actionError}</p>}
      {success && <p role="status" className="border-2 border-success bg-success/10 p-3 text-sm text-success">{success}</p>}

      {taskData.status === "under_review" && <section className="space-y-4 border-2 border-line bg-surface p-4 sm:p-5" aria-labelledby="review-heading">
        <div><h2 id="review-heading" className="text-lg font-semibold">Owner and partner reviews</h2><p className="mt-1 text-sm text-muted">The administrator can approve this task after everyone assigned to review has submitted feedback.</p></div>
        <ul className="space-y-3">{taskData.review_requirements?.map((reviewer) => <li key={reviewer.user_id} className="border border-line bg-page p-3">
          <div className="flex flex-wrap justify-between gap-2 text-sm"><span className="font-semibold">{reviewer.name} <span className="font-normal text-muted">({reviewer.role})</span></span><span className={reviewer.submitted_at ? "text-success" : "text-muted"}>{reviewer.submitted_at ? "Review submitted" : "Waiting for review"}</span></div>
          {reviewer.comment && <p className="mt-2 whitespace-pre-wrap text-sm">{reviewer.comment}</p>}
        </li>)}</ul>
        {missingReviews.length > 0 && isAdmin && <p className="text-sm text-muted">Waiting for: {missingReviews.map((reviewer) => reviewer.name).join(", ")}</p>}
        {isAssignedPartner && !isOwner && <p className="text-sm text-muted">Your review is {myReview?.submitted_at ? "submitted" : "still needed"}.</p>}
        {(isOwner || isAssignedPartner) && !taskData.review_approved && <form onSubmit={handleReviewSubmit} className="space-y-3 border-t border-line pt-4">
          <TextArea label={myReview?.submitted_at ? "Update your review" : "Your review"} value={reviewNote} onChange={(event) => setReviewNote(event.target.value)} rows={3} maxLength={2000} placeholder="Share your review of the completed work…" required />
          <button type="submit" className="btn-secondary min-h-11" disabled={busy || !reviewNote.trim()}>{myReview?.submitted_at ? "Update review" : "Submit review"}</button>
        </form>}
      </section>}

      {editingProgress && subtasks.length === 0 && <form onSubmit={handleProgress} className="flex flex-wrap items-end gap-3 border-2 border-line bg-surface p-4">
        <label className="text-sm font-medium">Progress (%)<input type="number" min={0} max={100} value={progressDraft} onChange={(event) => setProgressDraft(Number(event.target.value))} className="field mt-1 w-32" /></label>
        <button className="btn-primary" disabled={busy}>Save progress</button><button type="button" className="btn-secondary" onClick={() => setEditingProgress(false)}>Cancel</button>
      </form>}

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label="Task details">
        <div className="border-2 border-line bg-surface p-4"><h2 className="text-sm font-semibold">Owner</h2><p className="mt-1">{taskData.owner?.display_name || taskData.owner?.full_name || "—"}</p></div>
        <div className="border-2 border-line bg-surface p-4"><h2 className="text-sm font-semibold">Follow-up partners</h2>{taskData.task_followers?.length ? taskData.task_followers.map((item) => <p key={item.id} className="mt-1 text-sm"><span className="font-medium text-info">Partner {item.slot}:</span> {item.profiles?.display_name || item.profiles?.full_name || "Unknown"}</p>) : <p className="mt-1 text-sm text-muted">None assigned</p>}</div>
        <div className="border-2 border-line bg-surface p-4"><h2 className="text-sm font-semibold">Dates</h2><p className="mt-1 text-sm">Start: {taskData.start_date ?? "—"}</p><p className="text-sm">Due: {taskData.due_date ?? "—"}</p></div>
      </section>

      <section className="space-y-4 border-2 border-line bg-surface p-4 sm:p-5" aria-labelledby="subtasks-heading">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 id="subtasks-heading" className="text-lg font-semibold">Subtasks</h2><p className="text-sm text-muted">{doneCount} of {subtasks.length} done</p></div>
          {canEditSubtasks && <button type="button" className="btn-secondary min-h-11" onClick={() => setShowSubtaskForm((value) => !value)} disabled={subtasks.length >= 50}>{showSubtaskForm ? "Cancel" : "Add subtask"}</button>}
        </div>
        <div className="h-3 overflow-hidden border border-line bg-raised" role="progressbar" aria-label="Subtask completion" aria-valuemin={0} aria-valuemax={subtasks.length || 1} aria-valuenow={doneCount}>
          <div className="h-full bg-success transition-[width]" style={{ width: `${subtasks.length ? (doneCount / subtasks.length) * 100 : 0}%` }} />
        </div>
        {subtasks.length >= 50 && <p className="text-sm text-muted">This task has reached the 50-subtask limit.</p>}
        {subtasksLoading ? <p className="text-sm text-muted">Loading subtasks…</p> : subtasksError ? <div role="alert" className="space-y-3"><p className="text-sm text-danger">Unable to load the subtasks. {subtasksError}</p><button type="button" className="btn-secondary min-h-11" onClick={() => void loadSubtasks()}>Retry</button></div> : subtasks.length === 0 ? <p className="text-sm text-muted">No subtasks yet.</p> : <ul className="space-y-3">{subtasks.map((item) => <li key={item.id} className="border border-line p-3">
          {editingSubtask === item.id ? <form onSubmit={handleSaveSubtask} className="space-y-3">
            <TextField label="Subtask title" value={subtaskDraft.title} onChange={(event) => setSubtaskDraft({ ...subtaskDraft, title: event.target.value })} required maxLength={200} />
            <TextArea label="Short description (optional)" value={subtaskDraft.description} onChange={(event) => setSubtaskDraft({ ...subtaskDraft, description: event.target.value })} maxLength={500} rows={2} />
            <TextField label="Due date (optional)" type="date" value={subtaskDraft.dueDate} onChange={(event) => setSubtaskDraft({ ...subtaskDraft, dueDate: event.target.value })} />
            <div className="flex gap-2"><button className="btn-primary min-h-11" disabled={busy}>Save subtask</button><button type="button" className="btn-secondary min-h-11" onClick={() => setEditingSubtask(null)}>Cancel</button></div>
          </form> : <div className="flex flex-wrap items-start gap-3">
            {canEditSubtasks && <button type="button" className="min-h-11 min-w-11 border-2 border-line text-sm" aria-label={item.status === "done" ? `Reopen ${item.title}` : `Mark ${item.title} done`} aria-pressed={item.status === "done"} onClick={() => void handleSubtaskStatus(item.id, item.status === "done" ? "todo" : "done")} disabled={busy}>{item.status === "done" ? "✓" : "○"}</button>}
            <div className="min-w-0 flex-1"><p className={item.status === "done" ? "font-medium text-muted line-through" : "font-medium"}>{item.title}</p>{item.description && <p className="mt-1 whitespace-pre-wrap text-sm text-muted">{item.description}</p>}<div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-muted"><span>Status: {item.status === "in_progress" ? "In Progress" : item.status === "done" ? "Done" : "To Do"}</span>{item.due_date && <span>Due {item.due_date}</span>}</div></div>
            {canEditSubtasks && <label className="text-xs text-muted">Status<select value={item.status} onChange={(event) => void handleSubtaskStatus(item.id, event.target.value as Subtask["status"])} className="field mt-1 min-h-11"><option value="todo">To Do</option><option value="in_progress">In Progress</option><option value="done">Done</option></select></label>}
            {canEditSubtasks && <div className="flex gap-2"><button type="button" className="btn-secondary min-h-11 px-3" onClick={() => { setEditingSubtask(item.id); setSubtaskDraft({ title: item.title, description: item.description ?? "", dueDate: item.due_date ?? "" }) }}>Edit</button><button type="button" className="btn-secondary min-h-11 px-3 text-danger" onClick={() => void handleDeleteSubtask(item.id)}>Delete</button></div>}
          </div>}
        </li>)}</ul>}
        {canEditSubtasks && showSubtaskForm && subtasks.length < 50 && <form onSubmit={handleCreateSubtask} className="space-y-3 border-t-2 border-line pt-4">
          <TextField label="Subtask title" value={newSubtask.title} onChange={(event) => setNewSubtask({ ...newSubtask, title: event.target.value })} required maxLength={200} />
          <TextArea label="Short description (optional)" value={newSubtask.description} onChange={(event) => setNewSubtask({ ...newSubtask, description: event.target.value })} maxLength={500} rows={2} />
          <TextField label="Due date (optional)" type="date" value={newSubtask.dueDate} onChange={(event) => setNewSubtask({ ...newSubtask, dueDate: event.target.value })} />
          <button className="btn-primary min-h-11" disabled={busy || !newSubtask.title.trim()}>Add subtask</button>
        </form>}
        {actionError && <p role="alert" className="text-sm text-danger">{actionError}</p>}{success && <p role="status" className="text-sm text-success">{success}</p>}
      </section>

      {showHandover && canHandover && <section className="space-y-3 border-2 border-line bg-surface p-4"><h2 className="text-lg font-semibold">Request handover</h2><form onSubmit={handleHandover} className="space-y-3"><TextArea label="Reason for handover" value={handoverReason} onChange={(event) => setHandoverReason(event.target.value)} required maxLength={2000} /><div className="grid gap-3 sm:grid-cols-2"><TextArea label="Work completed" value={handoverCompleted} onChange={(event) => setHandoverCompleted(event.target.value)} rows={2} /><TextArea label="Remaining work" value={handoverRemaining} onChange={(event) => setHandoverRemaining(event.target.value)} rows={2} /></div><TextArea label="Additional notes" value={handoverNotes} onChange={(event) => setHandoverNotes(event.target.value)} rows={2} /><button className="btn-primary min-h-11" disabled={busy || !handoverReason.trim()}>Request handover</button></form></section>}

      <section className="space-y-4 border-2 border-line bg-surface p-4 sm:p-5" aria-labelledby="updates-heading">
        <h2 id="updates-heading" className="text-lg font-semibold">Progress Updates</h2>
        {taskData.task_updates?.length ? <div className="space-y-3">{taskData.task_updates.map((update) => <article key={update.id} className="border border-line bg-page p-3"><div className="flex flex-wrap justify-between gap-2 text-xs text-muted"><span className="font-semibold text-ink">{update.profiles?.display_name || update.profiles?.full_name || "Team member"}</span><time dateTime={update.created_at}>{new Date(update.created_at).toLocaleString()}</time></div><p className="mt-2 whitespace-pre-wrap text-sm">{update.note}</p></article>)}</div> : <p className="text-sm text-muted">No progress updates yet.</p>}
        <form onSubmit={handleAddUpdate} className="space-y-3 border-t-2 border-line pt-4"><TextArea label="Progress note" value={newUpdateNote} onChange={(event) => setNewUpdateNote(event.target.value)} rows={3} maxLength={2000} placeholder="Describe what progress was made…" /><button type="submit" className="btn-primary min-h-11" disabled={busy || !newUpdateNote.trim()}>Add Update</button></form>
      </section>
    </div>
  )
}
