import { supabase } from "@/lib/supabase"
import { friendlyMessage } from "./errors"
import type { Profile, Task, TaskStatus, TaskPriority, MonthlyGoal, Subtask } from "@/types/database"

/**
 * All task database operations live here.
 * Row Level Security decides who can see or change what:
 *  - Admins see and manage every task.
 *  - Members see only tasks they own or follow.
 *  - Members can only update progress/status on their own live tasks.
 * The UI buttons are a convenience; the database enforces the real rules.
 */

export interface TaskWithDetails extends Task {
  owner?: Profile | null
  primaryPartner?: Profile | null
  secondPartner?: Profile | null
}

interface TaskFollowerRaw {
  id: string
  task_id: string
  user_id: string
  slot: number
  created_at: string
  profiles: Profile | null | undefined
}

interface TaskRaw extends Omit<Task, 'task_followers'> {
  owner: Profile | null
  task_followers?: TaskFollowerRaw[] | null
}

/**
 * Fetch tasks visible to the current user.
 * Admins see all non-deleted tasks.
 * Members see only tasks they own or follow.
 */
export async function listTasks(): Promise<TaskWithDetails[]> {
  const { data, error } = await supabase
    .from("tasks")
    .select(`
      *,
      owner:profiles!tasks_owner_id_fkey(full_name, display_name, email, is_admin, is_active),
      task_followers(
        *,
        profiles:task_followers_user_id_fkey(full_name, display_name, email, is_admin, is_active)
      )
    `)
    .eq("is_deleted", false)
    .order("created_at", { ascending: false })

  if (error) throw new Error(friendlyMessage(error))
  return (data ?? []) as TaskWithDetails[]
}

/**
 * Fetch tasks where the current user is the Primary Owner.
 */
export async function listMyTasks(): Promise<TaskWithDetails[]> {
  const { data, error } = await supabase
    .from("tasks")
    .select(`
      *,
      owner:profiles!tasks_owner_id_fkey(full_name, display_name, email, is_admin, is_active),
      task_followers(
        *,
        profiles:task_followers_user_id_fkey(full_name, display_name, email, is_admin, is_active)
      )
    `)
    .eq("owner_id", (await supabase.auth.getSession()).data.session?.user?.id ?? "")
    .eq("is_deleted", false)
    .order("created_at", { ascending: false })

  if (error) throw new Error(friendlyMessage(error))
  return (data ?? []) as TaskWithDetails[]
}

/**
 * Fetch tasks where the current user is a Follow-up Partner (slot 1 or 2).
 */
export async function listFollowUpTasks(): Promise<TaskWithDetails[]> {
  const { data: { session } } = await supabase.auth.getSession()
  const userId = session?.user.id
  if (!userId) return []

  const { data, error } = await supabase
    .from("task_followers")
    .select(`
      *,
      tasks(
        *,
        owner:profiles!tasks_owner_id_fkey(full_name, display_name, email, is_admin, is_active),
        task_followers(
          *,
          profiles:task_followers_user_id_fkey(full_name, display_name, email, is_admin, is_active)
        )
      )
    `)
    .eq("user_id", userId)
    .order("created_at", { ascending: false, foreignTable: "tasks" })

  if (error) throw new Error(friendlyMessage(error))
  // Extract tasks from the follower join
  const tasksWithDetails = (data ?? []).map((f: { tasks: TaskRaw }) => {
    const task = f.tasks
    return {
      ...task,
      task_followers: task.task_followers ?? undefined,
      owner: task.owner ?? null,
      primaryPartner: task.task_followers?.find((fl) => fl.slot === 1)?.profiles ?? null,
      secondPartner: task.task_followers?.find((fl) => fl.slot === 2)?.profiles ?? null,
    }
  })
  return tasksWithDetails
}

/**
 * Fetch a single task by ID with owner and partner details.
 */
export async function getTask(id: string): Promise<TaskWithDetails | null> {
  // Avoid sending missing or malformed route params to Postgres UUID columns.
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return null
  }

  const { data, error } = await supabase
    .from("tasks")
    .select(`
      *,
      owner:profiles!tasks_owner_id_fkey(full_name, display_name, email, is_admin, is_active),
      task_followers(
        *,
        profiles:task_followers_user_id_fkey(full_name, display_name, email, is_admin, is_active)
      )
    `)
    .eq("id", id)
    .eq("is_deleted", false)
    .maybeSingle()

  if (error) throw new Error(friendlyMessage(error))
  if (!data) return null

  const task = data as TaskRaw
  return {
    ...task,
    task_followers: task.task_followers ?? undefined,
    owner: task.owner ?? null,
    primaryPartner: task.task_followers?.find((fl) => fl.slot === 1)?.profiles ?? null,
    secondPartner: task.task_followers?.find((fl) => fl.slot === 2)?.profiles ?? null,
  }
}

/**
 * Create a new task with follow-up partners in one atomic operation.
 * Only administrators can create tasks.
 */
export async function createTask({
  title,
  expectedDeliverable,
  ownerId,
  dueDate,
  primaryPartnerId,
  description,
  goalId,
  startDate,
  priority,
  referenceLinks,
  secondPartnerId,
}: {
  title: string
  expectedDeliverable: string
  ownerId: string
  dueDate: string
  primaryPartnerId: string
  description?: string
  goalId?: string
  startDate?: string
  priority?: TaskPriority
  referenceLinks?: string[]
  secondPartnerId?: string
}): Promise<string> {
  const { data, error } = await supabase.rpc("create_task_with_partners", {
    p_title: title,
    p_expected_deliverable: expectedDeliverable,
    p_owner_id: ownerId,
    p_due_date: dueDate,
    p_primary_partner_id: primaryPartnerId,
    p_description: description ?? null,
    p_goal_id: goalId ?? null,
    p_start_date: startDate ?? null,
    p_priority: priority ?? "medium",
    p_reference_links: referenceLinks ?? [],
    p_second_partner_id: secondPartnerId ?? null,
  })

  if (error) throw new Error(friendlyMessage(error))
  
  // Notify owner and partners
  try {
    const session = await supabase.auth.getSession()
    const actorId = session.data.session?.user.id
    const actorName = (await supabase.from("profiles").select("full_name").eq("id", actorId).single()).data?.full_name || "Someone"

    await createNotification({
      userId: ownerId,
      taskId: data as string,
      type: "task_created",
      title: "New task assigned",
      message: `${actorName} assigned you to task "${title}".`,
    })
    await createNotification({
      userId: primaryPartnerId,
      taskId: data as string,
      type: "task_created",
      title: "New task assigned",
      message: `${actorName} assigned you as follow-up partner to task "${title}".`,
    })
    if (secondPartnerId) {
      await createNotification({
        userId: secondPartnerId,
        taskId: data as string,
        type: "task_created",
        title: "New task assigned",
        message: `${actorName} assigned you as second follow-up partner to task "${title}".`,
      })
    }
  } catch {
    // Notification failures shouldn't block task creation
  }
  
  return data as string
}

/**
 * Update task details. Only the admin or the task owner can update.
 */
export async function updateTask(
  id: string,
  updates: {
    title?: string
    description?: string
    expectedDeliverable?: string
    ownerId?: string
    goalId?: string | null
    dueDate?: string
    startDate?: string | null
    priority?: TaskPriority
    referenceLinks?: string[]
  }
): Promise<void> {
  const { error } = await supabase
    .from("tasks")
    .update({
      title: updates.title,
      description: updates.description,
      expected_deliverable: updates.expectedDeliverable,
      owner_id: updates.ownerId,
      goal_id: updates.goalId,
      due_date: updates.dueDate,
      start_date: updates.startDate,
      priority: updates.priority,
      reference_links: updates.referenceLinks,
    })
    .eq("id", id)

  if (error) throw new Error(friendlyMessage(error))
}

/**
 * Update task status. Members can update their own tasks; admins can update any.
 */
export async function updateTaskStatus(id: string, status: TaskStatus): Promise<void> {
  const { error } = await supabase
    .from("tasks")
    .update({ status })
    .eq("id", id)

  if (error) throw new Error(friendlyMessage(error))

  // Notify task owner and followers of status change
  try {
    const { data: task } = await supabase
      .from("tasks")
      .select("owner_id, title")
      .eq("id", id)
      .single()
    const session = await supabase.auth.getSession()
    const actorId = session.data.session?.user.id
    const actorName = (await supabase.from("profiles").select("full_name").eq("id", actorId).single()).data?.full_name || "Someone"
    
    if (task?.owner_id && task.owner_id !== actorId) {
      await createNotification({
        userId: task.owner_id,
        taskId: id,
        type: "status_changed",
        title: "Task status changed",
        message: `${actorName} changed task "${task.title}" status to ${status}.`,
      })
    }
    const { data: followers } = await supabase
      .from("task_followers")
      .select("user_id")
      .eq("task_id", id)
    followers?.forEach(async (f) => {
      if (f.user_id !== actorId && task?.title) {
        await createNotification({
          userId: f.user_id,
          taskId: id,
          type: "status_changed",
          title: "Task status changed",
          message: `${actorName} changed task "${task.title}" status to ${status}.`,
        })
      }
    })
  } catch {
    // Notification failures shouldn't block status updates
  }
}

/**
 * Update task progress percentage.
 */
export async function updateTaskProgress(id: string, progressPercent: number): Promise<void> {
  const { error } = await supabase
    .from("tasks")
    .update({ progress_percent: progressPercent })
    .eq("id", id)

  if (error) throw new Error(friendlyMessage(error))
}

/**
 * Soft-delete a task. Admin only.
 */
export async function deleteTask(id: string): Promise<void> {
  const { error } = await supabase
    .from("tasks")
    .update({ is_deleted: true, deleted_at: new Date().toISOString() })
    .eq("id", id)

  if (error) throw new Error(friendlyMessage(error))
}

/**
 * Get available owners (active members) for task assignment dropdown.
 */
export async function getAvailableOwners(): Promise<Profile[]> {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, display_name, email, is_admin, is_active")
    .eq("is_active", true)
    .order("full_name", { ascending: true })

  if (error) throw new Error(friendlyMessage(error))
  return (data ?? []) as Profile[]
}

/**
 * Monthly goal types.
 */
export interface MonthlyGoalInput {
  title: string
  expected_outcome: string
  month: string
  deadline: string | null
  status: 'active' | 'completed' | 'archived'
}

export interface GoalProgress {
  goal_id: string
  total_tasks: number
  completed_tasks: number
  percent: number
}

/**
 * Fetch all monthly goals (all active members can view).
 */
export async function listGoals(): Promise<MonthlyGoal[]> {
  const { data, error } = await supabase
    .from("monthly_goals")
    .select("*")
    .order("created_at", { ascending: false })

  if (error) throw new Error(friendlyMessage(error))
  return (data ?? []) as MonthlyGoal[]
}

/** Read aggregate task progress for each goal through the existing RPC. */
export async function getGoalProgress(): Promise<GoalProgress[]> {
  const { data, error } = await supabase.rpc("get_goal_progress")
  if (error) throw new Error(friendlyMessage(error))
  return (data ?? []) as GoalProgress[]
}

/**
 * Create a monthly goal (admin only).
 */
export async function createGoal(goal: MonthlyGoalInput): Promise<string> {
  const { data, error } = await supabase
    .from("monthly_goals")
    .insert(goal)
    .select("id")
    .single()

  if (error) throw new Error(friendlyMessage(error))
  return data.id
}

/**
 * Update a monthly goal (admin only).
 */
export async function updateGoal(id: string, updates: Partial<MonthlyGoalInput>): Promise<void> {
  const { error } = await supabase
    .from("monthly_goals")
    .update(updates)
    .eq("id", id)

  if (error) throw new Error(friendlyMessage(error))
}

/**
 * Delete a monthly goal (admin only).
 */
export async function deleteGoal(id: string): Promise<void> {
  const { error } = await supabase
    .from("monthly_goals")
    .delete()
    .eq("id", id)

  if (error) throw new Error(friendlyMessage(error))
}

/**
 * Fetch subtasks for a task.
 */
export async function listSubtasks(taskId: string): Promise<Subtask[]> {
  const { data, error } = await supabase
    .from("subtasks")
    .select("*")
    .eq("task_id", taskId)
    .order("created_at", { ascending: true })

  if (error) throw new Error(friendlyMessage(error))
  return (data ?? []) as Subtask[]
}

/**
 * Create a subtask. Admin or task owner only (enforced by RLS).
 */
export async function createSubtask(taskId: string, title: string, description?: string, dueDate?: string): Promise<string> {
  const { data, error } = await supabase
    .from("subtasks")
    .insert({ task_id: taskId, title, description: description ?? null, due_date: dueDate ?? null })
    .select("id")
    .single()

  if (error) throw new Error(friendlyMessage(error))
  return data.id
}

/**
 * Update subtask status. Admin or task owner only (enforced by RLS).
 */
export async function updateSubtaskStatus(subtaskId: string, status: 'todo' | 'in_progress' | 'done'): Promise<void> {
  const { error } = await supabase
    .from("subtasks")
    .update({ status })
    .eq("id", subtaskId)

  if (error) throw new Error(friendlyMessage(error))
}

/**
 * Delete a subtask. Admin or task owner only (enforced by RLS).
 */
export async function deleteSubtask(subtaskId: string): Promise<void> {
  const { error } = await supabase
    .from("subtasks")
    .delete()
    .eq("id", subtaskId)

  if (error) throw new Error(friendlyMessage(error))
}

/**
 * Count tasks by status for dashboard statistics.
 */
export function countTasksByStatus(tasks: TaskWithDetails[]): Record<TaskStatus, number> {
  const counts: Record<TaskStatus, number> = {
    todo: 0,
    in_progress: 0,
    under_review: 0,
    completed: 0,
    blocked: 0,
  };
  tasks.forEach((t) => {
    counts[t.status] = (counts[t.status] ?? 0) + 1;
  });
  return counts;
}

/**
 * Count overdue tasks (due date passed, not completed).
 */
export function countOverdueTasks(tasks: TaskWithDetails[]): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return tasks.filter((t) => {
    if (!t.due_date || t.status === "completed") return false;
    return new Date(t.due_date) < today;
  }).length;
}

/**
 * Add a progress update / comment to a task.
 * Only the task owner, a follow-up partner, or an admin can post.
 */
export async function createTaskUpdate(taskId: string, note: string): Promise<string> {
  const { data, error } = await supabase
    .from("task_updates")
    .insert({ task_id: taskId, note })
    .select("id")
    .single()

  if (error) throw new Error(friendlyMessage(error))

  // Notify task owner and followers of progress update
  try {
    const { data: task } = await supabase
      .from("tasks")
      .select("owner_id, title")
      .eq("id", taskId)
      .single()
    const session = await supabase.auth.getSession()
    const actorId = session.data.session?.user.id
    const actorName = (await supabase.from("profiles").select("full_name").eq("id", actorId).single()).data?.full_name || "Someone"
    
    if (task?.owner_id && task.owner_id !== actorId && task?.title) {
      await createNotification({
        userId: task.owner_id,
        taskId,
        type: "progress_update",
        title: "Progress update",
        message: `${actorName} added a progress update to "${task.title}".`,
      })
    }
    const { data: followers } = await supabase
      .from("task_followers")
      .select("user_id")
      .eq("task_id", taskId)
    followers?.forEach(async (f) => {
      if (f.user_id !== actorId && task?.title) {
        await createNotification({
          userId: f.user_id,
          taskId,
          type: "progress_update",
          title: "Progress update",
          message: `${actorName} added a progress update to "${task.title}".`,
        })
      }
    })
  } catch {
    // Notification failures shouldn't block progress updates
  }

  return data.id
}

/**
 * Handover request types.
 */
export interface HandoverRequest {
  id: string
  task_id: string
  from_user_id: string
  to_user_id: string
  reason: string
  work_completed: string | null
  remaining_work: string | null
  notes: string | null
  status: 'pending' | 'accepted' | 'declined'
  decided_at: string | null
  decided_by: string | null
  created_at: string
}

/**
 * Create a handover request. Only the task owner can request, and only to an assigned
 * follow-up partner (enforced by RLS).
 */
export async function createHandoverRequest({
  taskId,
  toUserId,
  reason,
  workCompleted,
  remainingWork,
  notes,
}: {
  taskId: string
  toUserId: string
  reason: string
  workCompleted?: string
  remainingWork?: string
  notes?: string
}): Promise<string> {
  const { data, error } = await supabase
    .from("handover_requests")
    .insert({
      task_id: taskId,
      from_user_id: (await supabase.auth.getSession()).data.session?.user.id,
      to_user_id: toUserId,
      reason,
      work_completed: workCompleted ?? null,
      remaining_work: remainingWork ?? null,
      notes: notes ?? null,
    })
    .select("id")
    .single()

  if (error) throw new Error(friendlyMessage(error))
  return data.id
}

/**
 * Accept or decline a handover request. Only the assigned partner can respond
 * (enforced by RLS).
 */
export async function respondToHandoverRequest(
  requestId: string,
  accept: boolean
): Promise<void> {
  const { error } = await supabase
    .from("handover_requests")
    .update({
      status: accept ? "accepted" : "declined",
      decided_at: new Date().toISOString(),
      decided_by: (await supabase.auth.getSession()).data.session?.user.id,
    })
    .eq("id", requestId)
    .eq("status", "pending")

  if (error) throw new Error(friendlyMessage(error))
}

/**
 * Get pending handover requests for a user (as the assigned partner).
 */
export async function getPendingHandoverRequests(): Promise<HandoverRequest[]> {
  const { data, error } = await supabase.rpc("get_pending_handover_requests", {
    p_user_id: (await supabase.auth.getSession()).data.session?.user.id,
  })

  if (error) throw new Error(friendlyMessage(error))
  return (data ?? []) as HandoverRequest[]
}

/**
 * Activity record with actor details.
 */
export interface ActivityRecord {
  id: string
  task_id: string | null
  actor_id: string | null
  action: string
  details: Record<string, unknown> | null
  created_at: string
  actor_name: string | null
}

interface ActivityRaw {
  id: string
  task_id: string | null
  actor_id: string | null
  action: string
  details: Record<string, unknown> | null
  created_at: string
  actor: { full_name: string | null } | null
}

/**
 * Fetch activity history for tasks the user can see.
 * Admins see all activity; members see activity for their own tasks.
 */
export async function listActivity(): Promise<ActivityRecord[]> {
  const { data, error } = await supabase
    .from("task_activity")
    .select(`
      *,
      actor:profiles!task_activity_actor_id_fkey(full_name)
    `)
    .order("created_at", { ascending: false })
    .limit(100)

  if (error) throw new Error(friendlyMessage(error))
  return (data ?? []).map((a: ActivityRaw) => ({
    id: a.id,
    task_id: a.task_id,
    actor_id: a.actor_id,
    action: a.action,
    details: a.details,
    created_at: a.created_at,
    actor_name: a.actor?.full_name ?? "Unknown",
  }))
}

/**
 * Notification types.
 */
export interface Notification {
  id: string
  user_id: string
  task_id: string | null
  type: string
  title: string
  message: string
  read_at: string | null
  created_at: string
}

/**
 * Fetch notifications for the current user.
 */
export async function listNotifications(): Promise<Notification[]> {
  const { data, error } = await supabase
    .from("notifications")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(50)

  if (error) throw new Error(friendlyMessage(error))
  return (data ?? []) as Notification[]
}

/**
 * Mark notifications as read for the current user.
 */
export async function markNotificationsRead(): Promise<void> {
  const { data } = await supabase.auth.getSession()
  const userId = data?.session?.user.id
  if (!userId) return

  const { error } = await supabase.rpc("mark_notifications_read", { p_user_id: userId })
  if (error) throw new Error(friendlyMessage(error))
}

/**
 * Create a notification. Internal use only.
 * Never throws — notification failures are logged and ignored so they never
 * block the primary action.
 */
export async function createNotification({
  userId,
  taskId,
  type,
  title,
  message,
}: {
  userId: string
  taskId?: string
  type: string
  title: string
  message: string
}): Promise<void> {
  try {
    const { error } = await supabase
      .from("notifications")
      .insert({ user_id: userId, task_id: taskId ?? null, type, title, message })

    if (error) {
      console.warn("Failed to create notification:", error.message)
    }
  } catch (err) {
    console.warn("Failed to create notification:", err instanceof Error ? err.message : err)
  }
}
