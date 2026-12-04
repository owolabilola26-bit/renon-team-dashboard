/** Shapes of database rows, matching supabase/migrations. Keep in step with any new migration. */

export type TaskStatus = 'todo' | 'in_progress' | 'under_review' | 'completed' | 'blocked'
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent'
export type SubtaskStatus = 'todo' | 'in_progress' | 'done'
export type GoalStatus = 'active' | 'completed' | 'archived'

/**
 * One team member.
 * IMPORTANT: `is_admin` is the SYSTEM PERMISSION (what they can do in the website).
 * `professional_role` is what they do professionally (free text). The two are unrelated.
 */
export interface Profile {
  id: string
  full_name: string
  display_name: string | null
  email: string
  professional_role: string | null
  skills: string | null
  bio: string | null
  is_admin: boolean
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface Task {
  id: string
  title: string
  description: string | null
  expected_deliverable: string
  owner_id: string
  goal_id: string | null
  due_date: string | null
  priority: TaskPriority
  status: TaskStatus
  progress_percent: number
  reference_links: string[]
  is_deleted: boolean
  deleted_at: string | null
  created_by: string | null
  created_at: string
  updated_at: string
  profiles?: Profile | null
  monthly_goals?: { title: string } | null
  task_followers?: Array<{ id: string; user_id: string; slot: number; profiles?: Profile | null }>
  task_updates?: Array<{ id: string; actor_id: string; note: string; created_at: string; profiles?: Profile | null }>
  subtasks?: Array<{ id: string; title: string; description: string | null; status: SubtaskStatus; due_date: string | null; completed_at: string | null; created_by: string | null; created_at: string; updated_at: string }>
}

export interface MonthlyGoal {
  id: string
  title: string
  expected_outcome: string
  month: string
  deadline: string | null
  status: GoalStatus
  created_at: string
  updated_at: string
}

export interface Subtask {
  id: string
  task_id: string
  title: string
  description: string | null
  status: SubtaskStatus
  due_date: string | null
  completed_at: string | null
  created_by: string | null
  created_at: string
  updated_at: string
}

export interface TaskUpdate {
  id: string
  task_id: string
  actor_id: string
  note: string
  created_at: string
  profiles?: Profile | null
}

export interface TaskFollower {
  id: string
  task_id: string
  user_id: string
  slot: number
  profiles?: Profile | null
}

export interface TaskActivity {
  id: string
  task_id: string | null
  actor_id: string | null
  action: string
  details: string | null
  created_at: string
  profiles?: Profile | null
}
