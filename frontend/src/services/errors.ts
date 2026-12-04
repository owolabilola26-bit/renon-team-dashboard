/** Turns a Supabase error into a sentence a non-technical person can act on. */
export function friendlyMessage(error: { message?: string } | null | undefined): string {
  const message = error?.message ?? ''
  if (/failed to fetch|network|load failed/i.test(message)) {
    return 'We could not reach the server. Check your internet connection and try again.'
  }
  return message || 'Something went wrong. Please try again.'
}
