import { supabase } from "@/lib/supabase"
import { friendlyMessage } from "./errors"
import type { Profile, Task, TaskStatus, TaskPriority } from "@/types/database"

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
  const { data, error } = await supabase
    .from("task_followers")
    .select(`
      *,
      tasks(
        *,
        owner:profiles!tasks_owner_id_fkey(full_name, display_name, email, is_admin, is_active)
      )
    `)
    .eq("is_deleted", false)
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
