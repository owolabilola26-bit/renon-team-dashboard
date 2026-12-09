import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm"
import { getCurrentProfile, requireAdmin, requireProfile } from "@/lib/auth"
import { getDb } from "@/lib/db/client"
import { handoverRequests, monthlyGoals, notifications, profiles, subtasks, taskActivity, taskFollowers, taskUpdates, tasks } from "@/lib/db/schema"

const now = () => new Date().toISOString()
const uuid = () => crypto.randomUUID()
const fail = (message: string, status = 400) => Response.json({ error: message }, { status })
const ok = (data: unknown) => Response.json({ data })

async function logActivity(db: Awaited<ReturnType<typeof getDb>>, taskId: string | null, actorId: string | null, action: string, details: Record<string, unknown> = {}) {
  await db.insert(taskActivity).values({ id: uuid(), task_id: taskId, actor_id: actorId, action, details, created_at: now() })
}

async function notify(db: Awaited<ReturnType<typeof getDb>>, userId: string, taskId: string | null, type: string, title: string, message: string) {
  await db.insert(notifications).values({ id: uuid(), user_id: userId, task_id: taskId, type, title, message, created_at: now() })
}

async function canSeeTask(db: Awaited<ReturnType<typeof getDb>>, taskId: string, userId: string, admin: boolean) {
  if (admin) return Boolean(await db.select({ id: tasks.id }).from(tasks).where(eq(tasks.id, taskId)).get())
  const row = await db.select({ id: tasks.id }).from(tasks).leftJoin(taskFollowers, eq(taskFollowers.task_id, tasks.id))
    .where(and(eq(tasks.id, taskId), sql`(${tasks.owner_id} = ${userId} OR ${taskFollowers.user_id} = ${userId})`)).get()
  return Boolean(row)
}

async function taskDetails(db: Awaited<ReturnType<typeof getDb>>, task: typeof tasks.$inferSelect) {
  const [owner, followers, updates] = await Promise.all([
    db.select().from(profiles).where(eq(profiles.id, task.owner_id)).get(),
    db.select({ follower: taskFollowers, profile: profiles }).from(taskFollowers).leftJoin(profiles, eq(profiles.id, taskFollowers.user_id)).where(eq(taskFollowers.task_id, task.id)).all(),
    db.select({ update: taskUpdates, profile: profiles }).from(taskUpdates).leftJoin(profiles, eq(profiles.id, taskUpdates.author_id)).where(eq(taskUpdates.task_id, task.id)).orderBy(desc(taskUpdates.created_at)).all(),
  ])
  const followersWithProfiles = followers.map(({ follower, profile }) => ({ ...follower, profiles: profile }))
  return {
    ...task,
    owner: owner ?? null,
    task_followers: followersWithProfiles,
    primaryPartner: followersWithProfiles.find((f) => f.slot === 1)?.profiles ?? null,
    secondPartner: followersWithProfiles.find((f) => f.slot === 2)?.profiles ?? null,
    task_updates: updates.map(({ update, profile }) => ({ ...update, profiles: profile })),
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json() as Record<string, any>
    const action = body.action as string
    const db = await getDb()

    if (action.startsWith("profile.")) {
      const me = await requireProfile()
      if (action === "profile.own") {
        if (body.userId !== me.id) return fail("You can only view your own profile.", 403)
        return ok(me)
      }
      if (action === "profile.list") {
        return ok(await db.select().from(profiles).where(me.is_admin ? undefined : eq(profiles.is_active, true)).orderBy(profiles.full_name).all())
      }
      if (action === "profile.pendingCount") {
        await requireAdmin()
        const count = await db.select({ count: sql<number>`count(*)` }).from(profiles).where(and(eq(profiles.is_active, false), isNull(profiles.approved_at))).get()
        return ok(count?.count ?? 0)
      }
      if (action === "profile.updateOwn") {
        if (body.id !== me.id) return fail("You can only update your own profile.", 403)
        const details = body.details ?? {}
        const row = await db.update(profiles).set({ full_name: details.full_name, display_name: details.display_name, professional_role: details.professional_role, skills: details.skills, bio: details.bio, updated_at: now() }).where(eq(profiles.id, me.id)).returning().get()
        return ok(row)
      }
      await requireAdmin()
      if (action === "profile.adminUpdate") {
        const changes = body.changes ?? {}
        if (body.id === me.id && changes.is_admin === false) return fail("You cannot remove your own administrator access.", 403)
        const row = await db.update(profiles).set({ full_name: changes.full_name, display_name: changes.display_name, professional_role: changes.professional_role, skills: changes.skills, bio: changes.bio, is_admin: changes.is_admin, updated_at: now() }).where(eq(profiles.id, body.id)).returning().get()
        return ok(row)
      }
      if (action === "profile.setActive") {
        if (body.id === me.id && body.active === false) return fail("You cannot deactivate your own account.", 403)
        const target = await db.select().from(profiles).where(eq(profiles.id, body.id)).get()
        if (!target) return fail("Team member not found.", 404)
        const row = await db.update(profiles).set({ is_active: Boolean(body.active), approved_at: body.active ? (target.approved_at ?? now()) : target.approved_at, updated_at: now() }).where(eq(profiles.id, body.id)).returning().get()
        return ok(row)
      }
    }

    const me = await requireProfile()
    const admin = Boolean(me.is_admin)

    if (action === "task.list" || action === "task.mine" || action === "task.followup") {
      let rows = await db.select().from(tasks).where(eq(tasks.is_deleted, false)).orderBy(desc(tasks.created_at)).all()
      if (action === "task.mine") rows = rows.filter((t) => t.owner_id === me.id)
      else if (action === "task.followup") {
        const followed = await db.select({ task_id: taskFollowers.task_id }).from(taskFollowers).where(eq(taskFollowers.user_id, me.id)).all()
        const followedIds = new Set(followed.map((f) => f.task_id))
        rows = rows.filter((t) => followedIds.has(t.id))
      } else if (!admin) {
        const followed = await db.select({ task_id: taskFollowers.task_id }).from(taskFollowers).where(eq(taskFollowers.user_id, me.id)).all()
        const visible = new Set(followed.map((f) => f.task_id))
        rows = rows.filter((t) => t.owner_id === me.id || visible.has(t.id))
      }
      return ok(await Promise.all(rows.map((t) => taskDetails(db, t))))
    }

    if (action === "task.get") {
      const task = await db.select().from(tasks).where(and(eq(tasks.id, body.id), eq(tasks.is_deleted, false))).get()
      if (!task || !(await canSeeTask(db, body.id, me.id, admin))) return ok(null)
      return ok(await taskDetails(db, task))
    }
    if (action === "task.create") {
      if (!admin) return fail("Administrator access required", 403)
      const v = body.values ?? {}
      const id = uuid(), stamp = now()
      await db.insert(tasks).values({ id, title: v.title, expected_deliverable: v.expectedDeliverable, owner_id: v.ownerId, due_date: v.dueDate, description: v.description ?? null, goal_id: v.goalId ?? null, start_date: v.startDate ?? null, priority: v.priority ?? "medium", reference_links: v.referenceLinks ?? [], status: "todo", progress_percent: 0, is_deleted: false, created_by: me.id, created_at: stamp, updated_at: stamp })
      const followers = [v.primaryPartnerId, v.secondPartnerId].filter(Boolean)
      for (const [index, userId] of followers.entries()) await db.insert(taskFollowers).values({ id: uuid(), task_id: id, user_id: userId, slot: index + 1, created_at: stamp })
      for (const userId of new Set([v.ownerId, ...followers])) await db.insert(notifications).values({ id: uuid(), user_id: userId, task_id: id, type: "task_created", title: "New task assigned", message: `${me.full_name} assigned you to task "${v.title}".`, created_at: stamp })
      await logActivity(db, id, me.id, "task_created", { title: v.title })
      return ok(id)
    }
    if (action === "task.update" || action === "task.status" || action === "task.progress" || action === "task.delete") {
      const id = body.id
      const task = await db.select().from(tasks).where(eq(tasks.id, id)).get()
      if (!task) return fail("Task not found", 404)
      if (!admin && task.owner_id !== me.id) return fail("You cannot change this task.", 403)
      if (action === "task.delete" && !admin) return fail("Administrator access required", 403)
      if (action === "task.update") {
        const v = body.values ?? {}
        const patch = { title: v.title, description: v.description, expected_deliverable: v.expectedDeliverable, owner_id: v.ownerId, goal_id: v.goalId, due_date: v.dueDate, start_date: v.startDate, priority: v.priority, reference_links: v.referenceLinks }
        const clean = Object.fromEntries(Object.entries(patch).filter(([, value]) => value !== undefined))
        await db.update(tasks).set({ ...clean, updated_at: now() }).where(eq(tasks.id, id)).run()
        await logActivity(db, id, me.id, "task_edited", { fields: Object.keys(clean) })
      } else if (action === "task.status") {
        await db.update(tasks).set({ status: body.status, completed_at: body.status === "completed" ? now() : null, updated_at: now() }).where(eq(tasks.id, id)).run()
        await logActivity(db, id, me.id, "status_changed", { from: task.status, to: body.status })
        const recipientIds = new Set([task.owner_id, ...(await db.select({ user_id: taskFollowers.user_id }).from(taskFollowers).where(eq(taskFollowers.task_id, id)).all()).map((f) => f.user_id)])
        for (const userId of recipientIds) if (userId !== me.id) await notify(db, userId, id, "status_changed", "Task status changed", `${me.full_name} changed task "${task.title}" status to ${body.status}.`)
      } else if (action === "task.progress") {
        const n = Math.max(0, Math.min(100, Number(body.progressPercent)))
        await db.update(tasks).set({ progress_percent: n, updated_at: now() }).where(eq(tasks.id, id)).run()
        await logActivity(db, id, me.id, "progress_changed", { from: task.progress_percent, to: n })
      } else {
        await db.update(tasks).set({ is_deleted: true, deleted_at: now(), updated_at: now() }).where(eq(tasks.id, id)).run()
        await logActivity(db, id, me.id, "task_deleted")
      }
      return ok(null)
    }
    if (action === "profile.availableOwners") return ok(await db.select().from(profiles).where(eq(profiles.is_active, true)).orderBy(profiles.full_name).all())
    if (action === "goal.list") return ok(await db.select().from(monthlyGoals).orderBy(desc(monthlyGoals.created_at)).all())
    if (action === "goal.progress") {
      const rows = await db.select({ goal_id: tasks.goal_id, total_tasks: sql<number>`count(*)`, completed_tasks: sql<number>`sum(case when ${tasks.status} = 'completed' then 1 else 0 end)` }).from(tasks).where(eq(tasks.is_deleted, false)).groupBy(tasks.goal_id).all()
      return ok(rows.filter((r) => r.goal_id).map((r) => ({ goal_id: r.goal_id, total_tasks: r.total_tasks, completed_tasks: r.completed_tasks, percent: r.total_tasks ? Math.round((r.completed_tasks / r.total_tasks) * 100) : 0 })))
    }
    if (action.startsWith("goal.")) {
      await requireAdmin()
      if (action === "goal.create") {
        const id = uuid(), v = body.values
        await db.insert(monthlyGoals).values({ id, ...v, created_by: me.id, created_at: now(), updated_at: now() })
        return ok(id)
      }
      if (action === "goal.update") { await db.update(monthlyGoals).set({ ...body.values, updated_at: now() }).where(eq(monthlyGoals.id, body.id)).run(); return ok(null) }
      if (action === "goal.delete") { await db.delete(monthlyGoals).where(eq(monthlyGoals.id, body.id)).run(); return ok(null) }
    }
    if (action.startsWith("subtask.")) {
      const taskId = body.taskId ?? (await db.select({ task_id: subtasks.task_id }).from(subtasks).where(eq(subtasks.id, body.subtaskId)).get())?.task_id
      if (!taskId || !(await canSeeTask(db, taskId, me.id, admin))) return fail("You cannot access this task.", 403)
      if (action === "subtask.list") return ok(await db.select().from(subtasks).where(eq(subtasks.task_id, taskId)).orderBy(subtasks.created_at).all())
      const task = await db.select().from(tasks).where(eq(tasks.id, taskId)).get()
      if (!admin && task?.owner_id !== me.id) return fail("Only the task owner or an administrator can change subtasks.", 403)
      if (action === "subtask.create") {
        const id = uuid(), stamp = now()
        await db.insert(subtasks).values({ id, task_id: taskId, title: body.title, description: body.description ?? null, due_date: body.dueDate ?? null, status: "todo", completed_at: null, created_by: me.id, created_at: stamp, updated_at: stamp })
        await logActivity(db, taskId, me.id, "subtask_created", { subtask_id: id, title: body.title })
        return ok(id)
      }
      if (action === "subtask.status") {
        const done = body.status === "done"
        const old = await db.select().from(subtasks).where(eq(subtasks.id, body.subtaskId)).get()
        await db.update(subtasks).set({ status: body.status, completed_at: done ? now() : null, updated_at: now() }).where(eq(subtasks.id, body.subtaskId)).run()
        if (done && old?.status !== "done") await logActivity(db, taskId, me.id, "subtask_completed", { subtask_id: body.subtaskId, title: old?.title })
        return ok(null)
      }
      if (action === "subtask.delete") { await db.delete(subtasks).where(eq(subtasks.id, body.subtaskId)).run(); return ok(null) }
    }
    if (action === "taskUpdate.create") {
      if (!(await canSeeTask(db, body.taskId, me.id, admin))) return fail("You cannot access this task.", 403)
      const id = uuid()
      await db.insert(taskUpdates).values({ id, task_id: body.taskId, author_id: me.id, note: body.note, created_at: now() })
      await logActivity(db, body.taskId, me.id, "progress_update", { update_id: id })
      const task = await db.select().from(tasks).where(eq(tasks.id, body.taskId)).get()
      const recipients = new Set([task?.owner_id, ...(await db.select({ user_id: taskFollowers.user_id }).from(taskFollowers).where(eq(taskFollowers.task_id, body.taskId)).all()).map((f) => f.user_id)].filter(Boolean) as string[])
      for (const userId of recipients) if (userId !== me.id && task) await notify(db, userId, body.taskId, "progress_update", "Progress update", `${me.full_name} added a progress update to "${task.title}".`)
      return ok(id)
    }
    if (action === "handover.create") {
      const task = await db.select().from(tasks).where(eq(tasks.id, body.taskId)).get()
      const assigned = await db.select().from(taskFollowers).where(and(eq(taskFollowers.task_id, body.taskId), eq(taskFollowers.user_id, body.toUserId))).get()
      if (!task || task.owner_id !== me.id || !assigned) return fail("Only the task owner can request a handover to an assigned partner.", 403)
      const id = uuid()
      await db.insert(handoverRequests).values({ id, task_id: body.taskId, from_user_id: me.id, to_user_id: body.toUserId, reason: body.reason, work_completed: body.workCompleted ?? null, remaining_work: body.remainingWork ?? null, notes: body.notes ?? null, status: "pending", created_at: now() })
      await notify(db, body.toUserId, body.taskId, "handover_requested", "Handover requested", `${me.full_name} requested a handover for "${task.title}".`)
      return ok(id)
    }
    if (action === "handover.respond") {
      const req = await db.select().from(handoverRequests).where(and(eq(handoverRequests.id, body.requestId), eq(handoverRequests.status, "pending"))).get()
      if (!req || req.to_user_id !== me.id) return fail("This handover request is no longer available to you.", 403)
      await db.update(handoverRequests).set({ status: body.accept ? "accepted" : "declined", decided_at: now(), decided_by: me.id }).where(eq(handoverRequests.id, req.id)).run()
      if (body.accept) await db.update(tasks).set({ owner_id: me.id, updated_at: now() }).where(eq(tasks.id, req.task_id)).run()
      return ok(null)
    }
    if (action === "handover.pending") {
      const rows = await db.select({ request: handoverRequests, taskTitle: tasks.title, fromName: profiles.full_name }).from(handoverRequests).innerJoin(tasks, eq(tasks.id, handoverRequests.task_id)).innerJoin(profiles, eq(profiles.id, handoverRequests.from_user_id)).where(and(eq(handoverRequests.to_user_id, me.id), eq(handoverRequests.status, "pending"))).all()
      return ok(rows.map(({ request, taskTitle, fromName }) => ({ ...request, task_title: taskTitle, from_user_name: fromName })))
    }
    if (action === "activity.list") {
      const followed = admin ? [] : await db.select({ task_id: taskFollowers.task_id }).from(taskFollowers).where(eq(taskFollowers.user_id, me.id)).all()
      const visibleRows = admin ? await db.select().from(tasks).all() : await db.select().from(tasks).where(eq(tasks.owner_id, me.id)).all()
      const ids = [...new Set([...visibleRows.map((t) => t.id), ...followed.map((f) => f.task_id)])]
      const rows = admin ? await db.select().from(taskActivity).orderBy(desc(taskActivity.created_at)).limit(100).all() : ids.length ? await db.select().from(taskActivity).where(inArray(taskActivity.task_id, ids)).orderBy(desc(taskActivity.created_at)).limit(100).all() : []
      return ok(await Promise.all(rows.map(async (a) => ({ ...a, actor_name: a.actor_id ? (await db.select({ full_name: profiles.full_name }).from(profiles).where(eq(profiles.id, a.actor_id)).get())?.full_name ?? "Unknown" : "Unknown" }))))
    }
    if (action === "notification.list") return ok(await db.select().from(notifications).where(eq(notifications.user_id, me.id)).orderBy(desc(notifications.created_at)).limit(50).all())
    if (action === "notification.read") { await db.update(notifications).set({ read_at: now() }).where(and(eq(notifications.user_id, me.id), isNull(notifications.read_at))).run(); return ok(null) }
    return fail("Unknown data action.")
  } catch (error) {
    if (error instanceof Response) return error
    console.error("D1 data request failed", error instanceof Error ? error.message : "UnknownError")
    return fail("We could not complete the request. Please try again.", 500)
  }
}
