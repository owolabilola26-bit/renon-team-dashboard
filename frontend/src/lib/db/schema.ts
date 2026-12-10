import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core"

const createdAt = () => text("created_at").notNull()
const updatedAt = () => text("updated_at").notNull()

export const profiles = sqliteTable("profiles", {
  id: text("id").primaryKey(),
  full_name: text("full_name").notNull(),
  display_name: text("display_name"),
  email: text("email").notNull(),
  professional_role: text("professional_role"),
  skills: text("skills"),
  bio: text("bio"),
  is_admin: integer("is_admin", { mode: "boolean" }).notNull().default(false),
  is_active: integer("is_active", { mode: "boolean" }).notNull().default(false),
  approved_at: text("approved_at"),
  created_at: createdAt(),
  updated_at: updatedAt(),
}, (table) => ({ emailUnique: uniqueIndex("profiles_email_unique").on(table.email) }))

export const credentials = sqliteTable("credentials", {
  user_id: text("user_id").primaryKey().references(() => profiles.id, { onDelete: "cascade" }),
  password_hash: text("password_hash").notNull(),
  updated_at: updatedAt(),
})

export const monthlyGoals = sqliteTable("monthly_goals", {
  id: text("id").primaryKey(), title: text("title").notNull(), expected_outcome: text("expected_outcome").notNull(),
  month: text("month").notNull(), deadline: text("deadline"), status: text("status").notNull().default("active"),
  created_by: text("created_by").references(() => profiles.id, { onDelete: "set null" }), created_at: createdAt(), updated_at: updatedAt(),
})

export const tasks = sqliteTable("tasks", {
  id: text("id").primaryKey(), title: text("title").notNull(), description: text("description"), expected_deliverable: text("expected_deliverable").notNull(),
  owner_id: text("owner_id").notNull().references(() => profiles.id), goal_id: text("goal_id").references(() => monthlyGoals.id),
  start_date: text("start_date"), due_date: text("due_date"), priority: text("priority").notNull().default("medium"), status: text("status").notNull().default("todo"),
  progress_percent: integer("progress_percent").notNull().default(0), completed_at: text("completed_at"), is_deleted: integer("is_deleted", { mode: "boolean" }).notNull().default(false),
  deleted_at: text("deleted_at"), created_by: text("created_by").references(() => profiles.id, { onDelete: "set null" }), created_at: createdAt(), updated_at: updatedAt(),
  reference_links: text("reference_links", { mode: "json" }).$type<string[]>().notNull().default([]),
}, (table) => ({ ownerIdx: index("tasks_owner_idx").on(table.owner_id), goalIdx: index("tasks_goal_idx").on(table.goal_id), statusIdx: index("tasks_status_idx").on(table.status), dueIdx: index("tasks_due_idx").on(table.due_date) }))

export const taskFollowers = sqliteTable("task_followers", {
  id: text("id").primaryKey(), task_id: text("task_id").notNull().references(() => tasks.id, { onDelete: "cascade" }),
  user_id: text("user_id").notNull().references(() => profiles.id), slot: integer("slot").notNull(), created_at: createdAt(),
}, (table) => ({ taskSlot: uniqueIndex("task_followers_task_slot_unique").on(table.task_id, table.slot), taskUser: uniqueIndex("task_followers_task_user_unique").on(table.task_id, table.user_id), userIdx: index("task_followers_user_idx").on(table.user_id) }))

export const taskUpdates = sqliteTable("task_updates", {
  id: text("id").primaryKey(), task_id: text("task_id").notNull().references(() => tasks.id, { onDelete: "cascade" }),
  author_id: text("author_id").notNull().references(() => profiles.id), note: text("note").notNull(), created_at: createdAt(),
})

export const taskActivity = sqliteTable("task_activity", {
  id: text("id").primaryKey(), task_id: text("task_id").references(() => tasks.id, { onDelete: "cascade" }),
  actor_id: text("actor_id").references(() => profiles.id, { onDelete: "set null" }), action: text("action").notNull(),
  details: text("details", { mode: "json" }).$type<Record<string, unknown>>(), created_at: createdAt(),
})

export const subtasks = sqliteTable("subtasks", {
  id: text("id").primaryKey(), task_id: text("task_id").notNull().references(() => tasks.id, { onDelete: "cascade" }),
  title: text("title").notNull(), description: text("description"), status: text("status").notNull().default("todo"), due_date: text("due_date"),
  completed_at: text("completed_at"), created_by: text("created_by").references(() => profiles.id, { onDelete: "set null" }),
  created_at: createdAt(), updated_at: updatedAt(),
})

export const notifications = sqliteTable("notifications", {
  id: text("id").primaryKey(), user_id: text("user_id").notNull().references(() => profiles.id, { onDelete: "cascade" }),
  task_id: text("task_id").references(() => tasks.id, { onDelete: "set null" }), type: text("type").notNull(), title: text("title").notNull(),
  message: text("message").notNull(), read_at: text("read_at"), created_at: createdAt(),
})

export const handoverRequests = sqliteTable("handover_requests", {
  id: text("id").primaryKey(), task_id: text("task_id").notNull().references(() => tasks.id, { onDelete: "cascade" }),
  from_user_id: text("from_user_id").notNull().references(() => profiles.id, { onDelete: "cascade" }), to_user_id: text("to_user_id").notNull().references(() => profiles.id, { onDelete: "cascade" }),
  reason: text("reason").notNull(), work_completed: text("work_completed"), remaining_work: text("remaining_work"), notes: text("notes"),
  status: text("status").notNull().default("pending"), decided_at: text("decided_at"), decided_by: text("decided_by").references(() => profiles.id, { onDelete: "set null" }), created_at: createdAt(),
})

export const schema = { profiles, credentials, monthlyGoals, tasks, taskFollowers, taskUpdates, taskActivity, subtasks, notifications, handoverRequests }
