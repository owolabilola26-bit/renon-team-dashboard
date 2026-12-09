import type { Profile, Task, TaskStatus, TaskPriority, MonthlyGoal, Subtask, TaskActivity } from "@/types/database"

async function call<T>(action: string, values: Record<string, unknown> = {}): Promise<T> {
  const response = await fetch("/api/data", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, ...values }) })
  const body = await response.json() as { error?: string; data: T }
  if (!response.ok) throw new Error(body.error || "The request could not be completed")
  return body.data as T
}

export interface TaskWithDetails extends Task {
  owner?: Profile | null
  primaryPartner?: Profile | null
  secondPartner?: Profile | null
}

export interface MonthlyGoalInput {
  title: string
  expected_outcome: string
  month: string
  deadline: string | null
  status: "active" | "completed" | "archived"
}

export interface GoalProgress { goal_id: string; total_tasks: number; completed_tasks: number; percent: number }
export interface HandoverRequest {
  id: string; task_id: string; task_title: string; from_user_id: string; from_user_name: string; to_user_id: string; reason: string
  work_completed: string | null; remaining_work: string | null; notes: string | null; status: "pending" | "accepted" | "declined"
  decided_at: string | null; decided_by: string | null; created_at: string
}
export interface ActivityRecord extends TaskActivity { actor_name: string | null }
export interface Notification {
  id: string; user_id: string; task_id: string | null; type: string; title: string; message: string; read_at: string | null; created_at: string
}

export function listTasks() { return call<TaskWithDetails[]>("task.list") }
export function listMyTasks() { return call<TaskWithDetails[]>("task.mine") }
export function listFollowUpTasks() { return call<TaskWithDetails[]>("task.followup") }
export function getTask(id: string) { return call<TaskWithDetails | null>("task.get", { id }) }

export async function createTask(values: {
  title: string; expectedDeliverable: string; ownerId: string; dueDate: string; primaryPartnerId: string; description?: string;
  goalId?: string; startDate?: string; priority?: TaskPriority; referenceLinks?: string[]; secondPartnerId?: string
}) { return call<string>("task.create", { values }) }

export async function updateTask(id: string, updates: {
  title?: string; description?: string; expectedDeliverable?: string; ownerId?: string; goalId?: string | null; dueDate?: string;
  startDate?: string | null; priority?: TaskPriority; referenceLinks?: string[]
}) { return call<void>("task.update", { id, values: updates }) }
export function updateTaskStatus(id: string, status: TaskStatus) { return call<void>("task.status", { id, status }) }
export function updateTaskProgress(id: string, progressPercent: number) { return call<void>("task.progress", { id, progressPercent }) }
export function deleteTask(id: string) { return call<void>("task.delete", { id }) }
export function getAvailableOwners() { return call<Profile[]>("profile.availableOwners") }
export function listGoals() { return call<MonthlyGoal[]>("goal.list") }
export function getGoalProgress() { return call<GoalProgress[]>("goal.progress") }
export function createGoal(values: MonthlyGoalInput) { return call<string>("goal.create", { values }) }
export function updateGoal(id: string, updates: Partial<MonthlyGoalInput>) { return call<void>("goal.update", { id, values: updates }) }
export function deleteGoal(id: string) { return call<void>("goal.delete", { id }) }
export function listSubtasks(taskId: string) { return call<Subtask[]>("subtask.list", { taskId }) }
export function createSubtask(taskId: string, title: string, description?: string, dueDate?: string) { return call<string>("subtask.create", { taskId, title, description, dueDate }) }
export function updateSubtaskStatus(subtaskId: string, status: "todo" | "in_progress" | "done") { return call<void>("subtask.status", { subtaskId, status }) }
export function deleteSubtask(subtaskId: string) { return call<void>("subtask.delete", { subtaskId }) }
export function createTaskUpdate(taskId: string, note: string) { return call<string>("taskUpdate.create", { taskId, note }) }
export function createHandoverRequest(values: { taskId: string; toUserId: string; reason: string; workCompleted?: string; remainingWork?: string; notes?: string }) { return call<string>("handover.create", values) }
export function respondToHandoverRequest(requestId: string, accept: boolean) { return call<void>("handover.respond", { requestId, accept }) }
export function getPendingHandoverRequests() { return call<HandoverRequest[]>("handover.pending") }
export function listActivity() { return call<ActivityRecord[]>("activity.list") }
export function listNotifications() { return call<Notification[]>("notification.list") }
export function markNotificationsRead() { return call<void>("notification.read") }

export function countTasksByStatus(tasks: TaskWithDetails[]): Record<TaskStatus, number> {
  const counts: Record<TaskStatus, number> = { todo: 0, in_progress: 0, under_review: 0, completed: 0, blocked: 0 }
  tasks.forEach((task) => { counts[task.status] = (counts[task.status] ?? 0) + 1 })
  return counts
}

export function countOverdueTasks(tasks: TaskWithDetails[]): number {
  const today = new Date(); today.setHours(0, 0, 0, 0)
  return tasks.filter((task) => task.due_date && task.status !== "completed" && new Date(task.due_date) < today).length
}
