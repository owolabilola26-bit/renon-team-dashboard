'use client'

/** Status badge color mapping matching the RENON brand. */
export function statusColor(status: string) {
  switch (status) {
    case "completed": return "bg-success/10 text-success border-success"
    case "in_progress": return "bg-info/10 text-info border-info"
    case "under_review": return "bg-accent/10 text-on-accent border-accent"
    case "blocked": return "bg-danger/10 text-danger border-danger"
    case "todo":
    default: return "bg-muted/10 text-muted border-line"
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
    case "urgent": return "bg-danger/10 text-danger border-danger"
    case "high": return "bg-accent/10 text-info border-accent"
    case "medium": return "bg-muted/10 text-muted border-line"
    case "low": return "bg-success/10 text-success border-success"
    default: return "bg-muted/10 text-muted border-line"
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
