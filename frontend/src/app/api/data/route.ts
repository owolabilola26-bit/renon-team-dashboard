import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm"
import { requireAdmin, requireProfile } from "@/lib/auth"
import { getDb } from "@/lib/db/client"
import { canEditSubtasks, ownerChangedRestrictedTaskFields } from "@/lib/taskPermissions.mjs"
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

async function syncSubtaskProgress(db: Awaited<ReturnType<typeof getDb>>, taskId: string, actorId: string, beforeProgress: number) {
  const counts = await db.select({
    total: sql<number>`count(*)`,
    done: sql<number>`sum(case when ${subtasks.status} = 'done' then 1 else 0 end)`,
  }).from(subtasks).where(eq(subtasks.task_id, taskId)).get()
  const total = counts?.total ?? 0
  const progress = total ? Math.round(100 * (counts?.done ?? 0) / total) : 0
  const task = await db.select({ progress_percent: tasks.progress_percent }).from(tasks).where(eq(tasks.id, taskId)).get()
  if (task && task.progress_percent !== progress) {
    await db.update(tasks).set({ progress_percent: progress, updated_at: now() }).where(eq(tasks.id, taskId)).run()
  }
  if (task && beforeProgress !== progress) {
    await logActivity(db, taskId, actorId, "progress_changed", { from: beforeProgress, to: progress })
  }
}

async function canSeeTask(db: Awaited<ReturnType<typeof getDb>>, taskId: string, userId: string, admin: boolean) {
  if (admin) return Boolean(await db.select({ id: tasks.id }).from(tasks).where(eq(tasks.id, taskId)).get())
  const row = await db.select({ id: tasks.id }).from(tasks).leftJoin(taskFollowers, eq(taskFollowers.task_id, tasks.id))
    .where(and(eq(tasks.id, taskId), sql`(${tasks.owner_id} = ${userId} OR ${taskFollowers.user_id} = ${userId})`)).get()
  return Boolean(row)
}

async function taskDetails(db: Awaited<ReturnType<typeof getDb>>, task: typeof tasks.$inferSelect) {
  const [owner, followers, updates, reviewEvents] = await Promise.all([
    db.select().from(profiles).where(eq(profiles.id, task.owner_id)).get(),
    db.select({ follower: taskFollowers, profile: profiles }).from(taskFollowers).leftJoin(profiles, eq(profiles.id, taskFollowers.user_id)).where(eq(taskFollowers.task_id, task.id)).all(),
    db.select({ update: taskUpdates, profile: profiles }).from(taskUpdates).leftJoin(profiles, eq(profiles.id, taskUpdates.author_id)).where(eq(taskUpdates.task_id, task.id)).orderBy(desc(taskUpdates.created_at)).all(),
    db.select({ id: taskActivity.id, action: taskActivity.action, actor_id: taskActivity.actor_id, details: taskActivity.details, created_at: taskActivity.created_at, profile: profiles })
      .from(taskActivity).leftJoin(profiles, eq(profiles.id, taskActivity.actor_id))
      .where(and(eq(taskActivity.task_id, task.id), inArray(taskActivity.action, ["task_review_submitted", "task_review_approved", "status_changed"])))
      .orderBy(desc(taskActivity.created_at)).all(),
  ])
  const followersWithProfiles = followers.map(({ follower, profile }) => ({ ...follower, profiles: profile }))
  const reviewStart = task.status === "under_review"
    ? reviewEvents.find((event) => event.action === "status_changed" && event.details?.to === "under_review")
    : undefined
  const reviewCycleId = typeof reviewStart?.details?.review_cycle_id === "string" ? reviewStart.details.review_cycle_id : reviewStart?.id
  const cycleEvents = reviewEvents.filter((event) => event.action !== "status_changed" && event.details?.cycle_id === reviewCycleId)
  const latestReviewDecision = cycleEvents[0]
  const latestSubmissionByReviewer = new Map<string, typeof reviewEvents[number]>()
  for (const event of cycleEvents) {
    if (event.action === "task_review_submitted" && event.actor_id && !latestSubmissionByReviewer.has(event.actor_id)) {
      latestSubmissionByReviewer.set(event.actor_id, event)
    }
  }
  const reviewers = new Map<string, { user_id: string; name: string; role: string }>()
  if (task.owner_id) reviewers.set(task.owner_id, { user_id: task.owner_id, name: owner?.display_name || owner?.full_name || "Task owner", role: "Owner" })
  for (const follower of followersWithProfiles) {
    if (reviewers.has(follower.user_id)) continue
    reviewers.set(follower.user_id, {
      user_id: follower.user_id,
      name: follower.profiles?.display_name || follower.profiles?.full_name || `Partner ${follower.slot}`,
      role: `Follow-up partner ${follower.slot}`,
    })
  }
  const review_requirements = [...reviewers.values()].map((reviewer) => {
    const submission = latestSubmissionByReviewer.get(reviewer.user_id)
    return {
      ...reviewer,
      submitted_at: submission?.created_at ?? null,
      comment: typeof submission?.details?.comment === "string" ? submission.details.comment : null,
    }
  })
  const review_approved = task.status === "under_review" && latestReviewDecision?.action === "task_review_approved"
  return {
    ...task,
    review_approved,
    review_requirements,
    owner: owner ?? null,
    task_followers: followersWithProfiles,
    primaryPartner: followersWithProfiles.find((f) => f.slot === 1)?.profiles ?? null,
    secondPartner: followersWithProfiles.find((f) => f.slot === 2)?.profiles ?? null,
    task_updates: updates.map(({ update, profile }) => ({ ...update, profiles: profile })),
  }
}

export async function POST(request: Request) {
  try {
    // This route dispatches several distinct JSON payloads; each action validates the fields it uses.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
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
    if (action === "task.review.submit") {
      const task = await db.select().from(tasks).where(and(eq(tasks.id, body.id), eq(tasks.is_deleted, false))).get()
      if (!task) return fail("Task not found", 404)
      if (task.status !== "under_review") return fail("Reviews can only be submitted while the task is under review.")
      const assignedFollower = await db.select({ id: taskFollowers.id }).from(taskFollowers)
        .where(and(eq(taskFollowers.task_id, task.id), eq(taskFollowers.user_id, me.id))).get()
      if (task.owner_id !== me.id && !assignedFollower) return fail("Only the task owner and assigned follow-up partners can submit a review.", 403)
      const note = typeof body.comment === "string" ? body.comment.trim() : ""
      if (!note || note.length > 2000) return fail("Enter a review comment of 1 to 2,000 characters.")
      const reviewStart = await db.select({ id: taskActivity.id, details: taskActivity.details }).from(taskActivity)
        .where(and(eq(taskActivity.task_id, task.id), eq(taskActivity.action, "status_changed")))
        .orderBy(desc(taskActivity.created_at)).all()
        .then((events) => events.find((event) => event.details?.to === "under_review"))
      if (!reviewStart) return fail("The review period could not be found. Ask an administrator to check this task.")
      const cycleId = typeof reviewStart.details?.review_cycle_id === "string" ? reviewStart.details.review_cycle_id : reviewStart.id
      const currentDetails = await taskDetails(db, task)
      if (currentDetails.review_approved) return fail("This review has already been approved.")
      await logActivity(db, task.id, me.id, "task_review_submitted", { cycle_id: cycleId, comment: note })
      const admins = await db.select({ id: profiles.id }).from(profiles).where(eq(profiles.is_admin, true)).all()
      for (const adminProfile of admins) {
        if (adminProfile.id !== me.id) await notify(db, adminProfile.id, task.id, "task_review_submitted", "Task review submitted", `${me.full_name} submitted a review for "${task.title}".`)
      }
      const updated = await db.select().from(tasks).where(eq(tasks.id, task.id)).get()
      return ok(updated ? await taskDetails(db, updated) : null)
    }
    if (action === "task.review.approve") {
      if (!admin) return fail("Administrator access required", 403)
      const task = await db.select().from(tasks).where(and(eq(tasks.id, body.id), eq(tasks.is_deleted, false))).get()
      if (!task) return fail("Task not found", 404)
      if (task.status !== "under_review") return fail("Only a task under review can be approved.")
      const reviewDetails = await taskDetails(db, task)
      const missingReviews = reviewDetails.review_requirements.filter((reviewer) => !reviewer.submitted_at)
      if (missingReviews.length) return fail(`Waiting for review from: ${missingReviews.map((reviewer) => reviewer.name).join(", ")}.`)
      if (!reviewDetails.review_approved) {
        const reviewCycleId = reviewDetails.review_requirements.length ? (await db.select({ details: taskActivity.details, id: taskActivity.id }).from(taskActivity)
          .where(and(eq(taskActivity.task_id, task.id), eq(taskActivity.action, "status_changed"))).orderBy(desc(taskActivity.created_at)).all())
          .find((event) => event.details?.to === "under_review") : null
        const cycleId = typeof reviewCycleId?.details?.review_cycle_id === "string" ? reviewCycleId.details.review_cycle_id : reviewCycleId?.id
        await logActivity(db, task.id, me.id, "task_review_approved", { cycle_id: cycleId ?? null })
        await notify(db, task.owner_id, task.id, "task_review_approved", "Task review approved", `An administrator approved "${task.title}". You can now complete this task.`)
      }
      const updated = await db.select().from(tasks).where(eq(tasks.id, task.id)).get()
      return ok(updated ? await taskDetails(db, updated) : null)
    }
    if (action === "task.create") {
      if (!admin) return fail("Administrator access required", 403)
      const v = body.values ?? {}
      if (typeof v.title !== "string" || !v.title.trim() || !v.expectedDeliverable?.trim() || !v.ownerId || !v.primaryPartnerId || !v.dueDate || !v.goalId) return fail("Title, expected deliverable, owner, primary partner, due date, and monthly goal are required.")
      if (v.secondPartnerId && v.secondPartnerId === v.primaryPartnerId) return fail("Choose a different person for the second follow-up partner.")
      const goal = await db.select().from(monthlyGoals).where(eq(monthlyGoals.id, v.goalId)).get()
      if (!goal || goal.status !== "active") return fail("Choose an active monthly goal.")
      const assignedIds = [v.ownerId, v.primaryPartnerId, v.secondPartnerId].filter(Boolean) as string[]
      const activeProfiles = await db.select({ id: profiles.id }).from(profiles).where(and(inArray(profiles.id, assignedIds), eq(profiles.is_active, true))).all()
      if (activeProfiles.length !== new Set(assignedIds).size) return fail("Choose active team members for the owner and follow-up partners.")
      const id = uuid(), stamp = now()
      await db.insert(tasks).values({ id, title: v.title.trim(), expected_deliverable: v.expectedDeliverable.trim(), owner_id: v.ownerId, due_date: v.dueDate, description: v.description?.trim() || null, goal_id: v.goalId, start_date: v.startDate ?? null, priority: v.priority ?? "medium", reference_links: v.referenceLinks ?? [], status: "todo", progress_percent: 0, is_deleted: false, created_by: me.id, created_at: stamp, updated_at: stamp })
      const followers = [v.primaryPartnerId, v.secondPartnerId].filter(Boolean)
      for (const [index, userId] of followers.entries()) await db.insert(taskFollowers).values({ id: uuid(), task_id: id, user_id: userId, slot: index + 1, created_at: stamp })
      for (const userId of new Set([v.ownerId, ...followers])) await db.insert(notifications).values({ id: uuid(), user_id: userId, task_id: id, type: "task_created", title: "New task assigned", message: `${me.full_name} assigned you to task "${v.title}".`, created_at: stamp })
      await logActivity(db, id, me.id, "task_created", { title: v.title })
      for (const [index, userId] of followers.entries()) await logActivity(db, id, me.id, "follower_added", { member_id: userId, slot: index + 1 })
      return ok(id)
    }
    if (action === "task.update" || action === "task.status" || action === "task.progress" || action === "task.start" || action === "task.delete") {
      const id = body.id
      const task = await db.select().from(tasks).where(eq(tasks.id, id)).get()
      if (!task) return fail("Task not found", 404)
      if (!admin && task.owner_id !== me.id) return fail("You cannot change this task.", 403)
      if (action === "task.delete" && !admin) return fail("Administrator access required", 403)
      if (action === "task.update") {
        const v = body.values ?? {}
        if (ownerChangedRestrictedTaskFields(admin, v)) return fail("Only an administrator can change task ownership, goal, dates, or priority.", 403)
        if (v.goalId !== undefined) {
          if (!v.goalId) return fail("Choose a monthly goal for this task.")
          const goal = await db.select().from(monthlyGoals).where(eq(monthlyGoals.id, v.goalId)).get()
          if (!goal) return fail("Choose an existing monthly goal.")
        }
        const patch = { title: v.title, description: v.description, expected_deliverable: v.expectedDeliverable, owner_id: v.ownerId, goal_id: v.goalId, due_date: v.dueDate, start_date: v.startDate, priority: v.priority, reference_links: v.referenceLinks }
        const clean = Object.fromEntries(Object.entries(patch).filter(([, value]) => value !== undefined))
        const updateFollowers = admin && (Object.hasOwn(v, "primaryPartnerId") || Object.hasOwn(v, "secondPartnerId"))
        const desiredFollowers = [v.primaryPartnerId, v.secondPartnerId || null]
        if (updateFollowers) {
          if (!v.primaryPartnerId || v.primaryPartnerId === v.secondPartnerId) return fail("Choose a primary partner and a different optional second partner.")
          const targetIds = desiredFollowers.filter(Boolean) as string[]
          const activeProfiles = await db.select({ id: profiles.id }).from(profiles).where(and(inArray(profiles.id, targetIds), eq(profiles.is_active, true))).all()
          if (activeProfiles.length !== targetIds.length) return fail("Choose active team members as follow-up partners.")
        }
        await db.update(tasks).set({ ...clean, updated_at: now() }).where(eq(tasks.id, id)).run()
        await logActivity(db, id, me.id, "task_edited", { fields: Object.keys(clean) })
        if (v.ownerId && v.ownerId !== task.owner_id) await logActivity(db, id, me.id, "owner_changed", { from_owner_id: task.owner_id, to_owner_id: v.ownerId })
        if (v.goalId && v.goalId !== task.goal_id) await logActivity(db, id, me.id, "goal_assigned", { goal_id: v.goalId })
        if (updateFollowers) {
          const oldFollowers = await db.select().from(taskFollowers).where(eq(taskFollowers.task_id, id)).all()
          const desired = desiredFollowers
          for (const old of oldFollowers) {
            const nextId = desired[old.slot - 1]
            if (nextId !== old.user_id) {
              await db.delete(taskFollowers).where(eq(taskFollowers.id, old.id)).run()
              await logActivity(db, id, me.id, "follower_removed", { member_id: old.user_id, slot: old.slot })
            }
          }
          for (const [index, userId] of desired.entries()) {
            if (!userId) continue
            if (oldFollowers.find((old) => old.slot === index + 1)?.user_id !== userId) {
              await db.insert(taskFollowers).values({ id: uuid(), task_id: id, user_id: userId, slot: index + 1, created_at: now() })
              await logActivity(db, id, me.id, "follower_added", { member_id: userId, slot: index + 1 })
            }
          }
        }
      } else if (action === "task.status") {
        const allowed = new Set(["todo", "in_progress", "under_review", "completed", "blocked"])
        if (!allowed.has(body.status)) return fail("Choose a valid task status.")
        if (body.status === "completed") {
          if (!admin && task.status !== "under_review") return fail("Submit the task for review and wait for an administrator to approve it before completing it.")
          if (task.status === "under_review") {
            const details = await taskDetails(db, task)
            if (!details.review_approved) return fail("An administrator must approve the submitted owner and partner reviews before you can complete this task.")
          }
        }
        if (body.status === "under_review" && !admin) {
          const counts = await db.select({ total: sql<number>`count(*)`, done: sql<number>`sum(case when ${subtasks.status} = 'done' then 1 else 0 end)` }).from(subtasks).where(eq(subtasks.task_id, id)).get()
          if ((counts?.total ?? 0) > 0 && counts?.total !== counts?.done) return fail("Complete every subtask before submitting for review.")
        }
        await db.update(tasks).set({ status: body.status, completed_at: body.status === "completed" ? now() : null, updated_at: now() }).where(eq(tasks.id, id)).run()
        const reviewCycleId = body.status === "under_review" ? uuid() : undefined
        await logActivity(db, id, me.id, "status_changed", { from: task.status, to: body.status, ...(reviewCycleId ? { review_cycle_id: reviewCycleId } : {}) })
        const recipientIds = new Set([task.owner_id, ...(await db.select({ user_id: taskFollowers.user_id }).from(taskFollowers).where(eq(taskFollowers.task_id, id)).all()).map((f) => f.user_id)])
        for (const userId of recipientIds) if (userId !== me.id) await notify(db, userId, id, "status_changed", "Task status changed", `${me.full_name} changed task "${task.title}" status to ${body.status}.`)
      } else if (action === "task.progress") {
        const subtaskCount = await db.select({ count: sql<number>`count(*)` }).from(subtasks).where(eq(subtasks.task_id, id)).get()
        if ((subtaskCount?.count ?? 0) > 0) return fail("Task progress is calculated from its subtasks.")
        const n = Math.max(0, Math.min(100, Number(body.progressPercent)))
        await db.update(tasks).set({ progress_percent: n, updated_at: now() }).where(eq(tasks.id, id)).run()
        await logActivity(db, id, me.id, "progress_changed", { from: task.progress_percent, to: n })
      } else if (action === "task.start") {
        if (task.status !== "todo") return fail("Only a To Do task can be started.")
        const startDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date())
        await db.update(tasks).set({ status: "in_progress", start_date: task.start_date ?? startDate, updated_at: now() }).where(eq(tasks.id, id)).run()
        await logActivity(db, id, me.id, "status_changed", { from: task.status, to: "in_progress" })
      } else {
        await db.update(tasks).set({ is_deleted: true, deleted_at: now(), updated_at: now() }).where(eq(tasks.id, id)).run()
        await logActivity(db, id, me.id, "task_deleted")
      }
      if (action === "task.status" || action === "task.progress" || action === "task.start") {
        const changed = await db.select().from(tasks).where(eq(tasks.id, id)).get()
        return ok(changed ? await taskDetails(db, changed) : null)
      }
      return ok(null)
    }
    if (action === "profile.availableOwners") return ok(await db.select().from(profiles).where(eq(profiles.is_active, true)).orderBy(profiles.full_name).all())
    if (action === "goal.list") return ok(await db.select().from(monthlyGoals).orderBy(desc(monthlyGoals.created_at)).all())
    if (action === "goal.progress") {
      const rows = await db.select({ goal_id: tasks.goal_id, total_tasks: sql<number>`count(*)`, completed_tasks: sql<number>`sum(case when ${tasks.status} = 'completed' then 1 else 0 end)`, percent: sql<number>`round(avg(${tasks.progress_percent}))` }).from(tasks).where(eq(tasks.is_deleted, false)).groupBy(tasks.goal_id).all()
      return ok(rows.filter((r) => r.goal_id).map((r) => ({ goal_id: r.goal_id, total_tasks: r.total_tasks, completed_tasks: r.completed_tasks ?? 0, percent: r.total_tasks ? r.percent : 0 })))
    }
    if (action === "goal.get") {
      const goal = await db.select().from(monthlyGoals).where(eq(monthlyGoals.id, body.id)).get()
      if (!goal) return ok(null)
      const all = await db.select().from(tasks).where(and(eq(tasks.goal_id, goal.id), eq(tasks.is_deleted, false))).orderBy(desc(tasks.created_at)).all()
      const tasksForGoal = admin ? all : await (async () => {
        const followed = await db.select({ task_id: taskFollowers.task_id }).from(taskFollowers).where(eq(taskFollowers.user_id, me.id)).all()
        const followedIds = new Set(followed.map((row) => row.task_id))
        return all.filter((task) => task.owner_id === me.id || followedIds.has(task.id))
      })()
      const percent = all.length ? Math.round(all.reduce((sum, task) => sum + task.progress_percent, 0) / all.length) : 0
      return ok({ goal, progress: percent, tasks: await Promise.all(tasksForGoal.map((task) => taskDetails(db, task))) })
    }
    if (action.startsWith("goal.")) {
      await requireAdmin()
      if (action === "goal.create") {
        const id = uuid(), v = body.values
        if (!v?.title?.trim() || !v?.expected_outcome?.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(v.month ?? "")) return fail("Enter a title, expected outcome, and valid month.")
        await db.insert(monthlyGoals).values({ id, ...v, created_by: me.id, created_at: now(), updated_at: now() })
        return ok(id)
      }
      if (action === "goal.update") {
        const v = body.values ?? {}
        if (v.title !== undefined && !v.title.trim()) return fail("Goal title is required.")
        if (v.expected_outcome !== undefined && !v.expected_outcome.trim()) return fail("Expected outcome is required.")
        if (v.month !== undefined && !/^\d{4}-\d{2}-01$/.test(v.month)) return fail("Choose a valid goal month.")
        await db.update(monthlyGoals).set({ ...v, updated_at: now() }).where(eq(monthlyGoals.id, body.id)).run()
        return ok(null)
      }
      if (action === "goal.delete") {
        const linked = await db.select().from(tasks).where(eq(tasks.goal_id, body.id)).all()
        for (const task of linked) {
          await db.update(tasks).set({ goal_id: null, updated_at: now() }).where(eq(tasks.id, task.id)).run()
          await logActivity(db, task.id, me.id, "goal_unassigned", {})
        }
        await db.delete(monthlyGoals).where(eq(monthlyGoals.id, body.id)).run()
        return ok(null)
      }
    }
    if (action.startsWith("subtask.")) {
      const taskId = body.taskId ?? (await db.select({ task_id: subtasks.task_id }).from(subtasks).where(eq(subtasks.id, body.subtaskId)).get())?.task_id
      if (!taskId || !(await canSeeTask(db, taskId, me.id, admin))) return fail("You cannot access this task.", 403)
      if (action === "subtask.list") return ok(await db.select().from(subtasks).where(eq(subtasks.task_id, taskId)).orderBy(subtasks.created_at).all())
      const task = await db.select().from(tasks).where(eq(tasks.id, taskId)).get()
      if (!task || !canEditSubtasks(admin, task.owner_id, me.id)) return fail("Only the task owner or an administrator can change subtasks.", 403)
      if (action === "subtask.create") {
        const title = typeof body.title === "string" ? body.title.trim() : ""
        if (!title || title.length > 200) return fail("Enter a subtask title of 1 to 200 characters.")
        const count = await db.select({ count: sql<number>`count(*)` }).from(subtasks).where(eq(subtasks.task_id, taskId)).get()
        if ((count?.count ?? 0) >= 50) return fail("This task already has 50 subtasks, the maximum allowed.")
        const id = uuid(), stamp = now()
        const beforeProgress = task.progress_percent
        const created = await db.insert(subtasks).values({ id, task_id: taskId, title, description: body.description?.trim() || null, due_date: body.dueDate ?? null, status: "todo", completed_at: null, created_by: me.id, created_at: stamp, updated_at: stamp }).returning().get()
        await logActivity(db, taskId, me.id, "subtask_created", { subtask_id: id, title })
        await syncSubtaskProgress(db, taskId, me.id, beforeProgress)
        return ok(created)
      }
      if (action === "subtask.status") {
        if (!["todo", "in_progress", "done"].includes(body.status)) return fail("Choose a valid subtask status.")
        const done = body.status === "done"
        const old = await db.select().from(subtasks).where(eq(subtasks.id, body.subtaskId)).get()
        if (!old) return fail("Subtask not found.", 404)
        const beforeProgress = task.progress_percent
        await db.update(subtasks).set({ status: body.status, completed_at: done ? now() : null, updated_at: now() }).where(eq(subtasks.id, body.subtaskId)).run()
        if (done && old?.status !== "done") await logActivity(db, taskId, me.id, "subtask_completed", { subtask_id: body.subtaskId, title: old?.title })
        if (old?.status !== body.status && !(done && old?.status !== "done")) await logActivity(db, taskId, me.id, "subtask_status_changed", { subtask_id: body.subtaskId, title: old.title, from: old.status, to: body.status })
        await syncSubtaskProgress(db, taskId, me.id, beforeProgress)
        return ok(await db.select().from(subtasks).where(eq(subtasks.id, body.subtaskId)).get())
      }
      if (action === "subtask.update") {
        const v = body.values ?? {}
        const title = typeof v.title === "string" ? v.title.trim() : ""
        if (!title || title.length > 200) return fail("Enter a subtask title of 1 to 200 characters.")
        await db.update(subtasks).set({ title, description: v.description?.trim() || null, due_date: v.dueDate || null, updated_at: now() }).where(eq(subtasks.id, body.subtaskId)).run()
        await logActivity(db, taskId, me.id, "subtask_edited", { title })
        return ok(await db.select().from(subtasks).where(eq(subtasks.id, body.subtaskId)).get())
      }
      if (action === "subtask.delete") {
        const old = await db.select().from(subtasks).where(eq(subtasks.id, body.subtaskId)).get()
        if (!old) return fail("Subtask not found.", 404)
        const beforeProgress = task.progress_percent
        await db.delete(subtasks).where(eq(subtasks.id, body.subtaskId)).run()
        await logActivity(db, taskId, me.id, "subtask_deleted", { title: old.title })
        await syncSubtaskProgress(db, taskId, me.id, beforeProgress)
        return ok(null)
      }
    }
    if (action === "taskUpdate.create") {
      if (!(await canSeeTask(db, body.taskId, me.id, admin))) return fail("You cannot access this task.", 403)
      const note = typeof body.note === "string" ? body.note.trim() : ""
      if (!note || note.length > 2000) return fail("Enter a progress update of 1 to 2,000 characters.")
      const id = uuid()
      const createdAt = now()
      await db.insert(taskUpdates).values({ id, task_id: body.taskId, author_id: me.id, note, created_at: createdAt })
      await logActivity(db, body.taskId, me.id, "progress_update", { update_id: id })
      const task = await db.select().from(tasks).where(eq(tasks.id, body.taskId)).get()
      const recipients = new Set([task?.owner_id, ...(await db.select({ user_id: taskFollowers.user_id }).from(taskFollowers).where(eq(taskFollowers.task_id, body.taskId)).all()).map((f) => f.user_id)].filter(Boolean) as string[])
      for (const userId of recipients) if (userId !== me.id && task) await notify(db, userId, body.taskId, "progress_update", "Progress update", `${me.full_name} added a progress update to "${task.title}".`)
      return ok({ id, task_id: body.taskId, author_id: me.id, note, created_at: createdAt, author: me })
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
      const offset = Math.max(0, Math.floor(Number(body.offset) || 0))
      const followed = admin ? [] : await db.select({ task_id: taskFollowers.task_id }).from(taskFollowers).where(eq(taskFollowers.user_id, me.id)).all()
      const visibleRows = admin ? await db.select().from(tasks).all() : await db.select().from(tasks).where(eq(tasks.owner_id, me.id)).all()
      const ids = [...new Set([...visibleRows.map((t) => t.id), ...followed.map((f) => f.task_id)])]
      const rows = admin ? await db.select().from(taskActivity).orderBy(desc(taskActivity.created_at)).limit(50).offset(offset).all() : ids.length ? await db.select().from(taskActivity).where(inArray(taskActivity.task_id, ids)).orderBy(desc(taskActivity.created_at)).limit(50).offset(offset).all() : []
      const knownTasks = new Map((await db.select().from(tasks).all()).map((task) => [task.id, task]))
      const profileCache = new Map<string, string>()
      const displayName = async (id: string | null | undefined) => {
        if (!id) return null
        if (!profileCache.has(id)) {
          const profile = await db.select({ display_name: profiles.display_name, full_name: profiles.full_name }).from(profiles).where(eq(profiles.id, id)).get()
          profileCache.set(id, profile?.display_name?.trim() || profile?.full_name || "Team member")
        }
        return profileCache.get(id) ?? null
      }
      return ok(await Promise.all(rows.map(async (a) => {
        const task = a.task_id ? knownTasks.get(a.task_id) : undefined
        const details = { ...(a.details ?? {}) }
        if (a.action === "owner_changed") {
          details.from_name = await displayName(String(details.from_owner_id ?? ""))
          details.to_name = await displayName(String(details.to_owner_id ?? ""))
        }
        if (a.action === "follower_added" || a.action === "follower_removed") details.member_name = await displayName(String(details.member_id ?? ""))
        if (a.action === "progress_update" && typeof details.update_id === "string") {
          const update = await db.select({ note: taskUpdates.note }).from(taskUpdates).where(eq(taskUpdates.id, details.update_id)).get()
          if (update) details.note = update.note
        }
        return { ...a, details, actor_name: await displayName(a.actor_id) ?? "Team member", task_title: task?.title ?? null, goal_id: task?.goal_id ?? null }
      })))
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
