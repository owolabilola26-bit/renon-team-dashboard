'use client'

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { useToast } from "@/components/common/Toast"
import { Alert } from "@/components/common/Alert"
import { TextField, TextArea } from "@/components/common/Field"
import { updateTask, getAvailableOwners, listGoals } from "@/services/taskService"
import type { TaskPriority } from "@/types/database"
import type { TaskWithDetails } from "@/services/taskService"
import { TaskCard } from "@/components/common/TaskCard"

interface Props {
  task: TaskWithDetails
}

export function TaskEditForm({ task }: Props) {
  const router = useRouter()
  const toast = useToast()
  const [owners, setOwners] = useState<{ id: string; full_name: string }[]>([])
  const [goals, setGoals] = useState<{ id: string; title: string }[]>([])
  const [formData, setFormData] = useState({
    title: task.title,
    expectedDeliverable: task.expected_deliverable,
    description: task.description || "",
    ownerId: task.owner_id,
    goalId: task.goal_id || "",
    primaryPartnerId: task.task_followers?.find((follower) => follower.slot === 1)?.user_id || "",
    secondPartnerId: task.task_followers?.find((follower) => follower.slot === 2)?.user_id || "",
    dueDate: task.due_date || "",
    startDate: task.start_date || "",
    priority: task.priority,
    referenceLinks: (task.reference_links || []).join(", "),
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let mounted = true
    getAvailableOwners().then((list) => {
      if (mounted) setOwners(list.map((o) => ({ id: o.id, full_name: o.full_name })))
    })
    return () => { mounted = false }
  }, [])

  useEffect(() => {
    let mounted = true
    listGoals().then((list) => {
      if (mounted) setGoals(list.map((g) => ({ id: g.id, title: g.title })))
    })
    return () => { mounted = false }
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setBusy(true)

    try {
      const links = formData.referenceLinks
        .split(",")
        .map((l) => l.trim())
        .filter(Boolean)

      await updateTask(task.id, {
        title: formData.title,
        description: formData.description || undefined,
        expectedDeliverable: formData.expectedDeliverable,
        ownerId: formData.ownerId,
        goalId: formData.goalId || undefined,
        primaryPartnerId: formData.primaryPartnerId,
        secondPartnerId: formData.secondPartnerId || undefined,
        dueDate: formData.dueDate,
        startDate: formData.startDate || undefined,
        priority: formData.priority,
        referenceLinks: links,
      })

      toast("Task updated successfully.")
      router.push(`/tasks/${task.id}`)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update task. Please try again.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <Link href={`/tasks/${task.id}`} className="text-sm text-primary hover:underline">
          ← Back to task
        </Link>
        <h1 className="text-2xl font-bold text-ink">Edit Task</h1>
      </div>

      {error && <Alert tone="error">{error}</Alert>}

      <form onSubmit={handleSubmit} className="space-y-5">
        <TextField
          label="Task title"
          value={formData.title}
          onChange={(e) => setFormData({ ...formData, title: e.target.value })}
          required
          maxLength={200}
        />

        <TextField
          label="Expected deliverable"
          value={formData.expectedDeliverable}
          onChange={(e) => setFormData({ ...formData, expectedDeliverable: e.target.value })}
          required
          maxLength={500}
          placeholder="e.g. Figma files handed off, responsive homepage live on staging"
        />

        <TextArea
          label="Description"
          value={formData.description}
          onChange={(e) => setFormData({ ...formData, description: e.target.value })}
          maxLength={1000}
          placeholder="Additional context about what needs to be done..."
        />

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-sm font-medium">Owner</label>
            <select
              value={formData.ownerId}
              onChange={(e) => setFormData({ ...formData, ownerId: e.target.value })}
              className="w-full field"
              required
            >
              <option value="">Select owner</option>
              {owners.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.full_name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium">Monthly goal</label>
            <select
              value={formData.goalId}
              onChange={(e) => setFormData({ ...formData, goalId: e.target.value })}
              className="w-full field"
              required
            >
              <option value="">Select a monthly goal</option>
              {goals.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium">Priority</label>
            <select
              value={formData.priority}
              onChange={(e) => setFormData({ ...formData, priority: e.target.value as TaskPriority })}
              className="w-full field"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium">Primary follow-up partner
            <select value={formData.primaryPartnerId} onChange={(e) => setFormData({ ...formData, primaryPartnerId: e.target.value })} className="field mt-1" required>
              <option value="">Select primary partner</option>
              {owners.filter((owner) => owner.id !== formData.secondPartnerId).map((owner) => <option key={owner.id} value={owner.id}>{owner.full_name}</option>)}
            </select>
          </label>
          <label className="block text-sm font-medium">Second follow-up partner (optional)
            <select value={formData.secondPartnerId} onChange={(e) => setFormData({ ...formData, secondPartnerId: e.target.value })} className="field mt-1">
              <option value="">None</option>
              {owners.filter((owner) => owner.id !== formData.primaryPartnerId).map((owner) => <option key={owner.id} value={owner.id}>{owner.full_name}</option>)}
            </select>
          </label>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-sm font-medium">Start date</label>
            <input
              type="date"
              value={formData.startDate}
              onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
              className="field"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium">Due date</label>
            <input
              type="date"
              value={formData.dueDate}
              onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
              className="field"
              required
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium">Reference links (comma-separated)</label>
          <input
            type="text"
            value={formData.referenceLinks}
            onChange={(e) => setFormData({ ...formData, referenceLinks: e.target.value })}
            className="field"
            placeholder="https://figma.com/..., https://drive.google.com/..."
            maxLength={1000}
          />
          <p className="mt-1 text-xs text-muted">
            Up to 20 links. Must start with http:// or https://.
          </p>
        </div>

        <div className="flex flex-wrap gap-3 pt-4">
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? "Saving…" : "Save Changes"}
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => router.push(`/tasks/${task.id}`)}
            disabled={busy}
          >
            Cancel
          </button>
        </div>
      </form>

      <div className="border-2 border-line rounded-lg p-4 mt-6">
        <h4 className="text-sm font-semibold text-ink mb-3">Current Task</h4>
        <TaskCard task={task} showOwner={true} showPartners={true} showActions={false} />
      </div>
    </div>
  )
}
