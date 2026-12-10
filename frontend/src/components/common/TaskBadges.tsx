'use client'

/** Status badge color mapping matching the RENON brand. */
export function statusColor(status: string) {
  switch (status) {
    case "completed": return "chip-status-completed"
    case "in_progress": return "chip-status-in-progress"
    case "under_review": return "chip-status-under-review"
    case "blocked": return "chip-status-blocked"
    case "todo":
    default: return "chip-status-todo"
  }
}

/** Status label with proper capitalization. */
export function statusLabel(status: string): string {
  const labels: Record<string, string> = {
    todo: "To Do",
    in_progress: "In Progress",
    under_review: "Under Review",
    completed: "Completed",
    blocked: "Blocked",
  }
  return labels[status] ?? status
}

/** Priority badge color mapping. */
export function priorityColor(priority: string) {
  switch (priority) {
    case "urgent": return "chip-priority-urgent"
    case "high": return "chip-priority-high"
    case "medium": return "chip-priority-medium"
    case "low": return "chip-priority-low"
    default: return "chip-priority-unknown"
  }
}

/** Priority label. */
export function priorityLabel(priority: string): string {
  const labels: Record<string, string> = {
    low: "Low",
    medium: "Medium",
    high: "High",
    urgent: "Urgent",
  }
  return labels[priority] ?? priority
}
