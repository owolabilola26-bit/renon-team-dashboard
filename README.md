# renon-team-dashboard
Building an accountability task tracking system for my team

RENON Team Dashboard — team task and goal tracking with administrator-controlled account approval.

## How registration works

1. **Team members register** at `/signup` with full name, email, and password (min 8 chars).
2. **Email confirmation** is required. Supabase sends a confirmation email; the account cannot be used until confirmed.
3. **New accounts start inactive** (`is_active = false`). Even after email confirmation, the account cannot access the dashboard until an administrator approves it.
4. **Administrator approval**: An admin signs in, goes to the **Team Members** page, and clicks **Approve** next to the pending account. The account becomes active and can access the dashboard.
5. **Administrator deactivation**: An admin can deactivate any active member account (except their own).

## Supabase authentication settings (administrator configuration)

**Authentication → Sign In / Providers → Email**

- Allow new users to sign up: **ON**
- Confirm email: **ON**

**Authentication → URL Configuration**

- Site URL: `https://renon.lolaowolabi.com.ng`
- Redirect URLs: production application URL and `http://localhost:3000` (local development)

> Supabase's default email sender has a low sending limit. Configure custom SMTP before relying on registration emails in production.

## Running locally

1. Install dependencies: `npm install` (in `frontend/`)
2. Start Supabase: `supabase start` (from project root)
3. Start the frontend: `npm run dev` (in `frontend/`)
4. Open `http://localhost:3000`

## Tech stack

- Next.js 16 (App Router), React 18, TypeScript, Tailwind CSS
- Supabase Auth + PostgreSQL with Row Level Security
- Cloudflare Workers with the OpenNext adapter
- Vite + React (`renon-dashboard/` — original project, preserved as reference)

## Email notifications (Resend)

In-app notifications are implemented and working. Email notifications via Resend are **not yet configured**.

To enable email reminders (3 days before deadline, 1 day before, on deadline, overdue alerts):

1. Create a Resend account at resend.com
2. Add `RESEND_API_KEY` to your environment variables
3. Implement the email sending function in `frontend/src/lib/email.ts` (or similar)
4. Configure Supabase scheduled functions or a cron job to send deadline reminders

**Free tier:** Resend's free tier allows 3,000 emails/month. Paid plans start at $20/month.

Do not enable email notifications without explicit approval — this introduces external dependencies and potential costs.
