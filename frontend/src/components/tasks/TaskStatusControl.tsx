'use client'

import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { statusColor, statusLabel } from '@/components/common/TaskBadges'
import type { TaskStatus } from '@/types/database'

const allStatuses: TaskStatus[] = ['todo', 'in_progress', 'under_review', 'completed', 'blocked']

function availableStatuses(status: TaskStatus, isAdmin: boolean): TaskStatus[] {
  if (isAdmin) return allStatuses
  if (status === 'todo') return ['todo', 'in_progress']
  if (status === 'in_progress') return ['in_progress', 'under_review']
  return [status]
}

export function TaskStatusControl({
  taskId,
  status,
  isAdmin,
  isOwner,
  onChange,
}: {
  taskId: string
  status: TaskStatus
  isAdmin: boolean
  isOwner: boolean
  onChange: (status: TaskStatus) => Promise<void>
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const choices = availableStatuses(status, isAdmin)
  const canChange = isAdmin || isOwner

  async function changeStatus(nextStatus: TaskStatus) {
    if (nextStatus === status || !canChange) return
    setBusy(true)
    setError(null)
    try {
      await onChange(nextStatus)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Status could not be updated.')
    } finally {
      setBusy(false)
    }
  }

  if (!canChange || choices.length === 1) {
    return <span className={`inline-flex min-h-11 items-center border px-3 py-1 text-sm font-medium ${statusColor(status)}`}>{statusLabel(status)}</span>
  }

  return (
    <div className="relative inline-flex max-w-full flex-col items-start">
      <label className="sr-only" htmlFor={`task-status-${taskId}`}>Change task status</label>
      <div className="relative">
        <select
          id={`task-status-${taskId}`}
          value={status}
          disabled={busy}
          aria-label={`Task status: ${statusLabel(status)}. Choose a new status`}
          title="Choose task status"
          onChange={(event) => void changeStatus(event.target.value as TaskStatus)}
          className={`min-h-11 max-w-full appearance-none border px-3 py-1 pr-9 text-sm font-medium disabled:cursor-wait disabled:opacity-60 ${statusColor(status)}`}
        >
          {choices.map((choice) => <option key={choice} value={choice}>{statusLabel(choice)}</option>)}
        </select>
        <ChevronDown size={16} aria-hidden className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" />
      </div>
      {error && <span role="alert" className="mt-1 max-w-56 text-xs text-danger">{error}</span>}
    </div>
  )
}
