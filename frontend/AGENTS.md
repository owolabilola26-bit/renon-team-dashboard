<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Production-first workflow

Production is the target and source of truth for this project. Work toward the behavior and experience on the deployed production domain, and assess requests, bugs, and changes in that context.

For rendering or availability issues, investigate the deployed domain and production deployment path first: verify the live response, hosting/deployment status, production environment variables, and relevant deployment logs. Local development is a supporting tool only when needed to reproduce or validate a specific change; it is not a substitute for resolving a production issue. Do not leave a local development server running unless the user asks for one.

## Git delivery

After every completed execution that changes project files, commit the intended changes and push them to the GitHub remote `origin` on `main`. Check the current branch and remote state before committing or pushing, and safely synchronize with `origin/main` when needed. Stage only files related to the completed work; never include unrelated or untracked user files.
