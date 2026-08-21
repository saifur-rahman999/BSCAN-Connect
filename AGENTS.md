<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# B-SCAN Connect repository guidance

## Start here

- Inspect the working tree and existing implementation before changing anything.
- Preserve unrelated user changes; never reset, overwrite, or delete them.
- Read `README.md` and the relevant file in `docs/` before changing behavior.
- Use respectful language such as “person with disability” unless a person states another preference.

## Layout

- `src/app/`: App Router pages, layouts, and route-level metadata.
- `src/components/`: reusable layout and UI components.
- `src/lib/`: authorization, matching, validation, workflow, and database code.
- `prisma/`: schema and reviewed migrations.
- `docs/`: product, architecture, data, matching, accessibility, and roadmap decisions.
- `data/`: instructions and later import files; do not invent records.

## Commands

- Run: `npm run dev`
- Lint: `npm run lint`
- Type-check: `npm run typecheck`
- Test: `npm test`
- Build: `npm run build`
- Prisma: `npm run prisma:format`, `npm run prisma:validate`, `npm run prisma:generate`
- Local migration: `npm run db:migrate -- --name <migration-name>`

## Non-negotiable requirements

- Validate every change with the relevant commands above; run all four quality checks before handoff.
- Keep semantic HTML, keyboard operation, visible focus, clear labels, accessible errors, large targets, reduced-motion support, and screen-reader announcements.
- Treat disability, accessibility, referral, application, and profile data as sensitive. Do not log or publicly return it.
- Enforce authorization on the server. Hiding a link is never sufficient authorization.
- Never publish internal notes or internal verification details.
- Never fabricate real organizations, services, contacts, eligibility rules, or opportunities. Test records must be obviously fictional.
- Preserve source URLs, access dates, verification dates, verification actors, and audit history.
- Do not claim eligibility, employment, admission, service delivery, or formal WCAG compliance.
- Never commit secrets, configure Git identity, push a remote, or change files outside this project.
