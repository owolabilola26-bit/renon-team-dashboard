# Renon Team Dashboard

Next.js application deployed to Cloudflare Workers with Cloudflare D1 and Drizzle ORM.

## Local development

Install dependencies and add a local session secret:

```sh
npm install
printf 'AUTH_SECRET=%s\n' "$(openssl rand -base64 48)" > .env.local
npm run dev
```

`wrangler.jsonc` binds the Cloudflare D1 database named `renon-team-dashboard`. The Next.js development adapter exposes the binding through Wrangler. Use `npm run preview` to run the Cloudflare build locally.

## Database changes

The Drizzle schema is in `src/lib/db/schema.ts`; generated D1 migrations are in `drizzle/`.

```sh
npm run db:generate -- --name describe-change
npm run db:migrate
```

After changing Wrangler bindings, refresh Cloudflare types with `npm run cf-typegen`.

## Exporting Supabase records

The migration export includes the public application tables and Supabase Auth password hashes. Run the export script from this directory while linked to the source Supabase project:

```sh
./scripts/export-supabase-records.sh
```

The public data dump and converted SQLite import file are written to the repository root's ignored `.migration-export/` directory. The Auth dump is deleted immediately after conversion; the resulting import file contains the bcrypt password hashes needed to preserve sign-in. This private directory is permission-restricted because it contains user records and password hashes. The converted SQL is intended for a fresh D1 database; do not apply it twice. To import it into a fresh database, run `npx wrangler d1 execute renon-team-dashboard --remote --file=../.migration-export/d1-import.sql` after confirming the target is empty.

The production D1 database has already been populated from the source export. The application uses bcrypt hashes compatible with the existing Supabase accounts.

## Authentication configuration

Set `AUTH_SECRET` as a Cloudflare Worker secret for the deployed Worker with `npx wrangler secret put AUTH_SECRET`. Keep the local value in `.env.local`; do not commit secrets. Sign-up creates an inactive account that an administrator must approve.

## Deploy

```sh
npm run deploy
```
