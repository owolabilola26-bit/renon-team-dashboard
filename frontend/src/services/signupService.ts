import { createClient } from "@/lib/supabase"

export interface SignupResult {
  success: boolean
  error?: string
  requiresEmailConfirmation?: boolean
}

/**
 * Registers a new team member account.
 *
 * The database trigger (migration 7) ensures every new profile starts
 * with is_active = false and is_admin = false, regardless of any
 * metadata submitted in the sign-up request.
 */
export async function signup({
  fullName,
  email,
  password,
}: {
  fullName: string
  email: string
  password: string
}): Promise<SignupResult> {
  const sb = createClient()

  const { error } = await sb.auth.signUp({
    email: email.trim().toLowerCase(),
    password,
    options: {
      data: {
        full_name: fullName.trim(),
      },
    },
  })

  if (error) {
    // Map Supabase error messages to user-friendly text
    if (error.message.includes("already registered") || error.message.includes("User already exists")) {
      return { success: false, error: "An account with this email already exists." }
    }
    if (error.message.includes("weak password") || error.message.includes("Password should be at least")) {
      return { success: false, error: "Password is too weak. Please use at least 8 characters." }
    }
    if (error.message.includes("rate limit") || error.message.includes("too many")) {
      return { success: false, error: "Too many sign-up attempts. Please try again later." }
    }
    if (error.message.includes("Invalid email")) {
      return { success: false, error: "Please enter a valid email address." }
    }
    return { success: false, error: error.message || "We could not create your account. Please try again." }
  }

  return {
    success: true,
    requiresEmailConfirmation: true,
  }
}
