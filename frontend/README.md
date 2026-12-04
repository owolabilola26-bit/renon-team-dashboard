# Renon Team Dashboard (frontend)

Next.js 14 application for the Renon Team Dashboard — team task and goal tracking with administrator-controlled account approval.

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## Environment variables

Create `.env.local` in `frontend/`:

```
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key>
```

## Account registration and approval

- New users register at `/signup` with full name, email, and password.
- Every new account starts inactive (`is_active = false`) until an administrator approves it.
- Administrators approve accounts at `/team` (admin only).
- Administrators can deactivate any active member except themselves.

## Available scripts

- `npm run dev` — start development server
- `npm run build` — production build
- `npm run start` — start production server
- `npm run lint` — run ESLint

## Deploy

The frontend is configured for Vercel deployment. Connect your GitHub repository to Vercel and add the environment variables above.
