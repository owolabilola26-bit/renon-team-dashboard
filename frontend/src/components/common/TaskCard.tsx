'use client'

import Link from "next/link"
import { statusColor, statusLabel, priorityColor, priorityLabel } from "@/components/common/TaskBadges"
import { getDisplayName } from "@/utils/displayName"
import type { TaskWithDetails } from "@/services/taskService"

interface Props {
  task: TaskWithDetails
  showOwner?: boolean
  showPartners?: boolean
  showActions?: boolean
  draggable?: boolean
  onDragStart?: () => void
  onDragEnd?: () => void
  onDrop?: () => void
  isDragging?: boolean
  isBusy?: boolean
}

export function TaskCard({
  task,
  showOwner = true,
  showPartners = true,
  showActions = false,
  draggable = false,
  onDragStart,
  onDragEnd,
  onDrop,
  isDragging = false,
  isBusy = false,
}: Props) {
  const statusClass = statusColor(task.status)
  const priorityClass = priorityColor(task.priority)
  const overdue = task.due_date && new Date(task.due_date) < new Date() && task.status !== "completed"

  return (
    <Link
      href={`/tasks/${task.id}`}
      className={`group block border-2 ${isDragging ? "border-info" : "border-line"} bg-surface p-4 rounded-lg transition-colors hover:border-ink focus-visible:outline ${overdue ? "border-danger" : ""} ${draggable ? "cursor-grab active:cursor-grabbing" : ""} ${isBusy ? "opacity-50" : ""}`}
      draggable={draggable}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDrop={onDrop}
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-2">
        <div className="flex-1">
          <h3 className="text-base font-bold text-ink group-hover:underline">{task.title}</h3>
          {task.expected_deliverable && (
            <p className="text-sm text-muted line-clamp-1">{task.expected_deliverable}</p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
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
      </div>

      {showOwner && task.owner && (
        <div className="flex items-center gap-2 mb-2">
          <span className="text-xs font-medium text-muted">Owner:</span>
          <span className="text-sm">{getDisplayName(task.owner)}</span>
        </div>
      )}

      {showPartners && task.task_followers && (
        <div className="flex flex-wrap gap-2 mb-2">
          {task.task_followers.map((f) => (
            <span
              key={f.id}
              className="flex items-center gap-2 px-2 py-0.5 rounded text-xs bg-surface border border-line"
            >
              <span className={`text-xs font-bold ${f.slot === 1 ? "text-info" : "text-muted"}`}>
                Partner {f.slot}
              </span>
              <span className="text-sm">{f.profiles ? getDisplayName(f.profiles) : "Unknown"}</span>
            </span>
          ))}
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mt-2 pt-2 border-t border-line">
        <div className="text-xs text-muted">
          Due: {task.due_date ?? "—"}
        </div>
        <div className="flex min-w-28 items-center gap-2 text-xs text-muted" aria-label={`Progress ${task.progress_percent}%`}>
          <div className="h-2 flex-1 overflow-hidden border border-line bg-raised" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={task.progress_percent} aria-label="Task progress">
            <div className="h-full bg-brand-blue" style={{ width: `${Math.max(0, Math.min(100, task.progress_percent))}%` }} />
          </div>
          <span>{task.progress_percent}%</span>
        </div>
      </div>
    </Link>
  )
}
