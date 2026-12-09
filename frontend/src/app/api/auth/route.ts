import { eq } from "drizzle-orm"
import { compare, hash } from "bcryptjs"
import { getDb } from "@/lib/db/client"
import { clearSessionCookie, getCurrentProfile, setSessionCookie } from "@/lib/auth"
import { credentials, profiles } from "@/lib/db/schema"

function failure(message: string, status = 400) {
  return Response.json({ error: message }, { status })
}

export async function GET() {
  try {
    const profile = await getCurrentProfile()
    if (!profile) return Response.json({ profile: null })
    return Response.json({ profile })
  } catch {
    return failure("Authentication is not configured on this deployment.", 503)
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json() as Record<string, unknown>
    const action = body.action

    if (action === "signout") {
      await clearSessionCookie()
      return Response.json({ success: true })
    }

    const db = await getDb()

    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : ""
    const password = typeof body.password === "string" ? body.password : ""
    if (!email || !password) return failure("Enter your email and password.")

    if (action === "signin") {
      const row = await db.select({ profile: profiles, passwordHash: credentials.password_hash })
        .from(profiles).innerJoin(credentials, eq(credentials.user_id, profiles.id))
        .where(eq(profiles.email, email)).get()
      if (!row || !(await compare(password, row.passwordHash))) return failure("That email and password do not match.", 401)
      await setSessionCookie(row.profile.id)
      return Response.json({ profile: row.profile })
    }

    if (action === "signup") {
      const fullName = typeof body.fullName === "string" ? body.fullName.trim() : ""
      if (fullName.length < 1 || password.length < 8) return failure("Enter your name and use a password with at least 8 characters.")
      const existing = await db.select().from(profiles).where(eq(profiles.email, email)).get()
      if (existing) return failure("An account with this email already exists.", 409)
      const now = new Date().toISOString()
      const id = crypto.randomUUID()
      await db.batch([
        db.insert(profiles).values({ id, full_name: fullName, email, is_admin: false, is_active: false, created_at: now, updated_at: now }),
        db.insert(credentials).values({ user_id: id, password_hash: await hash(password, 10), updated_at: now }),
      ])
      return Response.json({ success: true, requiresApproval: true })
    }

    if (action === "session") {
      const profile = await getCurrentProfile()
      return Response.json({ profile })
    }
    return failure("Unknown authentication action.")
  } catch (error) {
    if (error instanceof Error && /AUTH_SECRET/.test(error.message)) return failure("Authentication is not configured on this deployment.", 503)
    console.error("D1 authentication request failed", error instanceof Error ? error.name : "UnknownError")
    return failure("We could not complete the request. Please try again.", 500)
  }
}
