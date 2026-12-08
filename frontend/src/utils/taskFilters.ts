import type { TaskStatus } from "@/types/database"
import type { TaskWithDetails } from "@/services/taskService"

export type TaskFilter = TaskStatus | "overdue" | "all"

export const taskFilterOptions: { value: TaskFilter; label: string }[] = [
  { value: "all", label: "All statuses" },
  { value: "todo", label: "To Do" },
  { value: "in_progress", label: "In Progress" },
  { value: "under_review", label: "Under Review" },
  { value: "completed", label: "Completed" },
  { value: "blocked", label: "Blocked" },
  { value: "overdue", label: "Overdue" },
]

export function parseTaskFilter(value: string | null): TaskFilter {
  return taskFilterOptions.some((option) => option.value === value)
    ? (value as TaskFilter)
    : "all"
}

export function taskIsOverdue(task: TaskWithDetails, today = todayInLagos()): boolean {
  return Boolean(task.due_date && task.due_date < today && task.status !== "completed")
}

export function filterTasks(tasks: TaskWithDetails[], filter: TaskFilter): TaskWithDetails[] {
  if (filter === "all") return tasks
  if (filter === "overdue") return tasks.filter((task) => taskIsOverdue(task))
  return tasks.filter((task) => task.status === filter)
}

function todayInLagos(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Lagos",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date())
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? ""
  return `${part("year")}-${part("month")}-${part("day")}`
}
