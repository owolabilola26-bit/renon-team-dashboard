# Step 3: Team, Profile and Settings (+ migration 8)

Unzip this over the ROOT of your repo (the folder that contains `frontend/` and `supabase/`).
It adds or replaces ONLY the files listed below. Login, signup and middleware are untouched.

## Files
New migration
- supabase/migrations/20261204000800_profile_approval_tracking.sql

Replaced
- frontend/tailwind.config.ts            (now also scans src/features, so styles there are generated)
- frontend/src/types/database.ts         (adds approved_at; fixes TaskUpdate to author_id; adds start_date; activity details is JSON)
- frontend/src/services/profileService.ts
- frontend/src/components/ProtectedPage.tsx   (no admin-page flash; "deactivated" vs "pending" screens; Try again button)
- frontend/src/components/layout/{AppShell,Sidebar,navItems}  (correct highlighting; toasts; Follow-up for admin; Profile/Settings for both)
- frontend/src/app/{page,admin/page}.tsx      (dashboard: removed fake zero counters; /admin now redirects to /team)

New
- frontend/src/services/errors.ts, frontend/src/utils/text.ts
- frontend/src/components/common/{Alert,Avatar,Badge,ConfirmDialog,Field,Modal,Toast}.tsx
- frontend/src/features/team/{ProfileForm,MemberCard,EditMemberModal}.tsx
- frontend/src/app/{team,profile,settings}/page.tsx   (these were empty shells before)

## Order
1. Security upgrade: in frontend/, run
     npm install next@14.2.35 eslint-config-next@14.2.35
   (14.2.15 is flagged by npm as having a known vulnerability.)
2. Apply migration 8 to the LOCAL database first:   supabase migration up
3. In frontend/ run:  npm run lint && npm run build
4. Test locally (see below). Only then push migration 8 to the cloud project:  supabase db push
5. Commit (do not push to GitHub until you are happy).

## Manual test list
Admin (Lola)
- Team Members: sign up a test account, see it under "Waiting for approval", click Approve, it moves into Team.
- Deactivate that account (confirm window), it moves to "Deactivated", NOT back to waiting. Reactivate works.
- Edit a member: change role and display name, Save; the card updates. Toggle Administrator access on/off.
- Your own card has no Deactivate button; your own admin toggle is locked.
- Sidebar highlights the right page, including on refresh.
Member
- Sees Team as a read-only directory (no emails, no buttons, no pending/deactivated people).
- My Profile saves, and the sidebar name/role update straight away.
- Visiting /admin or trying to approve anything is blocked.
Deactivated account: sign in shows "Your account is deactivated". New sign-up: "Account not yet approved".
