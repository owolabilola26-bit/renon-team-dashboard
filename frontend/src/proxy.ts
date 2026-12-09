import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"

export function proxy(request: NextRequest) {
  const hasSessionCookie = request.cookies.has("renon_session")
  const isAuthPage = request.nextUrl.pathname.startsWith("/login") || request.nextUrl.pathname.startsWith("/signup")

  if (!hasSessionCookie && !isAuthPage) return NextResponse.redirect(new URL("/login", request.url))
  if (hasSessionCookie && isAuthPage) return NextResponse.redirect(new URL("/", request.url))
  return NextResponse.next()
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*|api/).*)"],
}
