'use client'

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { useToast } from "@/components/common/Toast"
import { TextField, TextArea } from "@/components/common/Field"
import { Alert } from "@/components/common/Alert"
import { createTask, getAvailableOwners, listGoals } from "@/services/taskService"
import type { TaskPriority } from "@/types/database"

interface Props {
  ownerId?: string // Pre-selected owner (admin creating for someone)
  onSuccess?: (taskId: string) => void
}

interface FormData {
  title: string
  expectedDeliverable: string
  description: string
  ownerId: string
  goalId: string
  dueDate: string
  primaryPartnerId: string
  priority: TaskPriority
  secondPartnerId: string
  referenceLinks: string
}

export function TaskForm({ ownerId: preSelectedOwner, onSuccess }: Props) {
  const router = useRouter()
  const toast = useToast()
  const [owners, setOwners] = useState<{ id: string; full_name: string }[]>([])
  const [goals, setGoals] = useState<{ id: string; title: string }[]>([])
  const [formData, setFormData] = useState<FormData>({
    title: "",
    expectedDeliverable: "",
    description: "",
    ownerId: preSelectedOwner ?? "",
    goalId: "",
    dueDate: "",
    primaryPartnerId: "",
    priority: "medium",
    secondPartnerId: "",
    referenceLinks: "",
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let mounted = true
    getAvailableOwners().then((list) => {
      if (mounted) setOwners(list.map((o) => ({ id: o.id, full_name: o.full_name })))
    })
    listGoals().then((list) => {
      if (mounted) setGoals(list.filter((goal) => goal.status === "active").map((goal) => ({ id: goal.id, title: goal.title })))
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

      const taskId = await createTask({
        title: formData.title,
        expectedDeliverable: formData.expectedDeliverable,
        ownerId: formData.ownerId,
        dueDate: formData.dueDate,
        primaryPartnerId: formData.primaryPartnerId,
        description: formData.description || undefined,
        goalId: formData.goalId,
        startDate: undefined,
        priority: formData.priority,
        referenceLinks: links,
        secondPartnerId: formData.secondPartnerId || undefined,
      })

      toast("Task created successfully.")
      onSuccess?.(taskId)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create task. Please try again.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {error && <Alert tone="error">{error}</Alert>}

      <TextField
        label="Task title"
        value={formData.title}
        onChange={(e) => setFormData({ ...formData, title: e.target.value })}
        required
        maxLength={200}
        placeholder="e.g. Design new website homepage"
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
          <label className="mb-1.5 block text-sm font-medium">Primary follow-up partner</label>
          <select
            value={formData.primaryPartnerId}
            onChange={(e) => setFormData({ ...formData, primaryPartnerId: e.target.value })}
            className="w-full field"
            required
          >
            <option value="">Select primary partner</option>
            {owners.map((o) => (
              <option key={o.id} value={o.id}>
                {o.full_name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium">Second follow-up partner (optional)</label>
          <select
            value={formData.secondPartnerId}
            onChange={(e) => setFormData({ ...formData, secondPartnerId: e.target.value })}
            className="w-full field"
          >
            <option value="">None</option>
            {owners.map((o) => (
              <option key={o.id} value={o.id}>
                {o.full_name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label className="mb-1.5 block text-sm font-medium">Monthly goal</label>
          <select
            value={formData.goalId}
            onChange={(e) => setFormData({ ...formData, goalId: e.target.value })}
            className="w-full field"
            required
          >
            <option value="">Select a monthly goal</option>
            {goals.map((goal) => <option key={goal.id} value={goal.id}>{goal.title}</option>)}
          </select>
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
          {busy ? "Creating…" : "Create Task"}
        </button>
        <button type="button" className="btn-secondary" onClick={() => router.back()} disabled={busy}>
          Cancel
        </button>
      </div>
    </form>
  )
}
