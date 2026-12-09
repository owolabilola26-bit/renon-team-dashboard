export interface SignupResult {
  success: boolean
  error?: string
  requiresEmailConfirmation?: boolean
}

export async function signup({ fullName, email, password }: { fullName: string; email: string; password: string }): Promise<SignupResult> {
  try {
    const response = await fetch('/api/auth', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'signup', fullName, email, password }),
    })
    const result = await response.json() as { error?: string }
    if (!response.ok) return { success: false, error: result.error || 'We could not create your account. Please try again.' }
    return { success: true }
  } catch {
    return { success: false, error: 'We could not reach the server. Check your connection and try again.' }
  }
}
