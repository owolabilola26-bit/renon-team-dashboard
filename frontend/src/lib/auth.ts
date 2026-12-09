import { SignJWT, jwtVerify } from "jose"
import { cookies } from "next/headers"
import { eq } from "drizzle-orm"
import { getDb } from "@/lib/db/client"
import { profiles } from "@/lib/db/schema"

const COOKIE = "renon_session"
const TOKEN_TTL = 60 * 60 * 24 * 7

function secret() {
  const value = process.env.AUTH_SECRET
  if (!value || value.length < 32) throw new Error("AUTH_SECRET must be set to a random value of at least 32 characters")
  return new TextEncoder().encode(value)
}

export async function setSessionCookie(userId: string) {
  const token = await new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${TOKEN_TTL}s`)
    .sign(secret())
  const jar = await cookies()
  jar.set(COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: TOKEN_TTL })
}

export async function clearSessionCookie() {
  const jar = await cookies()
  jar.delete(COOKIE)
}

export async function getSessionUserId(): Promise<string | null> {
  const token = (await cookies()).get(COOKIE)?.value
  if (!token) return null
  try {
    const { payload } = await jwtVerify(token, secret())
    return typeof payload.sub === "string" ? payload.sub : null
  } catch {
    return null
  }
}

export async function getCurrentProfile() {
  const id = await getSessionUserId()
  if (!id) return null
  const db = await getDb()
  return (await db.select().from(profiles).where(eq(profiles.id, id)).get()) ?? null
}

export async function requireProfile() {
  const profile = await getCurrentProfile()
  if (!profile) throw new Response("Sign in required", { status: 401 })
  if (!profile.is_active) throw new Response("This account is inactive", { status: 403 })
  return profile
}

export async function requireAdmin() {
  const profile = await requireProfile()
  if (!profile.is_admin) throw new Response("Administrator access required", { status: 403 })
  return profile
}

export const sessionCookieName = COOKIE
