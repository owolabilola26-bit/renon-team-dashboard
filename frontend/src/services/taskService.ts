import type { Profile, Task, TaskStatus, TaskPriority, MonthlyGoal, Subtask, TaskActivity } from "@/types/database"

async function call<T>(action: string, values: Record<string, unknown> = {}, timeoutMs?: number): Promise<T> {
  const controller = timeoutMs ? new AbortController() : undefined
  const timeout = controller && timeoutMs ? setTimeout(() => controller.abort(), timeoutMs) : undefined
  try {
    const response = await fetch("/api/data", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, ...values }), signal: controller?.signal })
    const body = await response.json() as { error?: string; data: T }
    if (!response.ok) throw new Error(body.error || "The request could not be completed")
    return body.data as T
  } catch (error) {
    if (controller?.signal.aborted) throw new Error("The request timed out. Check your connection and retry.")
    throw error
  } finally {
    if (timeout) clearTimeout(timeout)
  }
}

export interface TaskWithDetails extends Task {
  owner?: Profile | null
  primaryPartner?: Profile | null
  secondPartner?: Profile | null
  review_approved?: boolean
  review_requirements?: TaskReviewRequirement[]
}

export interface TaskReviewRequirement {
  user_id: string
  name: string
  role: string
  submitted_at: string | null
  comment: string | null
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
export interface ActivityRecord extends TaskActivity {
  actor_name: string | null
  task_title: string | null
  goal_id: string | null
}
export interface GoalDetail { goal: MonthlyGoal; progress: number; tasks: TaskWithDetails[] }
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
}) {
  if (!values.goalId) throw new Error("Choose a monthly goal for this task.")
  return call<string>("task.create", { values })
}

export async function updateTask(id: string, updates: {
  title?: string; description?: string; expectedDeliverable?: string; ownerId?: string; goalId?: string | null; dueDate?: string;
  startDate?: string | null; priority?: TaskPriority; referenceLinks?: string[]; primaryPartnerId?: string; secondPartnerId?: string
}) { return call<void>("task.update", { id, values: updates }) }
export function updateTaskStatus(id: string, status: TaskStatus) { return call<TaskWithDetails>("task.status", { id, status }) }
export function approveTaskReview(id: string) { return call<TaskWithDetails>("task.review.approve", { id }) }
export function submitTaskReview(id: string, comment: string) { return call<TaskWithDetails>("task.review.submit", { id, comment }) }
export function startTask(id: string) { return call<Task>("task.start", { id }) }
export function updateTaskProgress(id: string, progressPercent: number) { return call<TaskWithDetails>("task.progress", { id, progressPercent }) }
export function deleteTask(id: string) { return call<void>("task.delete", { id }) }
export function getAvailableOwners() { return call<Profile[]>("profile.availableOwners") }
export function listGoals() { return call<MonthlyGoal[]>("goal.list") }
export function getGoalProgress() { return call<GoalProgress[]>("goal.progress") }
export function createGoal(values: MonthlyGoalInput) { return call<string>("goal.create", { values }) }
export function updateGoal(id: string, updates: Partial<MonthlyGoalInput>) { return call<void>("goal.update", { id, values: updates }) }
export function deleteGoal(id: string) { return call<void>("goal.delete", { id }) }
export function listSubtasks(taskId: string) { return call<Subtask[]>("subtask.list", { taskId }, 15_000) }
export function createSubtask(taskId: string, title: string, description?: string, dueDate?: string) { return call<Subtask>("subtask.create", { taskId, title, description, dueDate }) }
export function updateSubtaskStatus(subtaskId: string, status: "todo" | "in_progress" | "done") { return call<Subtask>("subtask.status", { subtaskId, status }) }
export function updateSubtask(subtaskId: string, values: { title: string; description?: string; dueDate?: string }) { return call<Subtask>("subtask.update", { subtaskId, values }) }
export function deleteSubtask(subtaskId: string) { return call<void>("subtask.delete", { subtaskId }) }
export function createTaskUpdate(taskId: string, note: string) { return call<{ id: string; task_id: string; author_id: string; note: string; created_at: string; author: Profile }>("taskUpdate.create", { taskId, note }) }
export function createHandoverRequest(values: { taskId: string; toUserId: string; reason: string; workCompleted?: string; remainingWork?: string; notes?: string }) { return call<string>("handover.create", values) }
export function respondToHandoverRequest(requestId: string, accept: boolean) { return call<void>("handover.respond", { requestId, accept }) }
export function getPendingHandoverRequests() { return call<HandoverRequest[]>("handover.pending") }
export function listActivity(offset = 0) { return call<ActivityRecord[]>("activity.list", { offset }) }
export function getGoal(id: string) { return call<GoalDetail | null>("goal.get", { id }) }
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
