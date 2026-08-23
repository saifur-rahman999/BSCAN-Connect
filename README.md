# B-SCAN Connect

B-SCAN Connect is an academic prototype for accessible support navigation, opportunity matching, referrals, and personal application tracking for persons with disabilities in Bangladesh.

Phase 0 provides the documented architecture, Prisma data foundation, accessible application shell, and planned domain routes. Phase 1A adds local credential registration/sign-in, Argon2id password hashes, revocable sessions, server-enforced status/RBAC checks, a protected profile, and a minimal administrator authorization demonstration. Phase 1 (Demo Phase 1) adds the administrator-managed content workflow: organizations, services, and opportunities with source evidence, append-only verification history, publication guards, archive behavior, and audit logging. Public discovery and matching remain deferred; no real-world listings exist in this phase.

## Technology

- Next.js 16 App Router, React 19, and TypeScript
- Tailwind CSS 4 with centrally defined design tokens
- Prisma ORM 7 with local SQLite
- Better Auth with the official Prisma adapter and Argon2id
- Zod validation
- Vitest, React Testing Library, and jest-dom

Detected development environment: Windows x64, Node.js `24.14.0`, npm `11.9.0`, and Git `2.53.0.windows.3`. The project supports Node `20.19+`, `22.12+`, or `24+` as declared in `package.json`.

## Setup

1. Install dependencies:

   ```powershell
   npm install
   ```

2. Create the local environment file if it is missing:

   ```powershell
   Copy-Item .env.example .env
   ```

3. Replace every placeholder in the ignored `.env`. `BETTER_AUTH_SECRET` must contain at least 32 random bytes. Development administrator values are temporary; see `docs/AUTHENTICATION.md`.

4. Check existing users for normalized-email collisions, then apply migrations and generate the client:

   ```powershell
   npm run db:check-email-collisions
   npm run db:migrate
   npm run prisma:generate
   ```

5. Optionally create the development administrator after configuring `DEV_ADMIN_*`:

   ```powershell
   npm run db:seed-admin
   ```

6. Start the development server:

   ```powershell
   npm run dev
   ```

7. Open [http://localhost:3000](http://localhost:3000).

The SQLite file and local environment files are ignored by Git. `.env.example` contains placeholders only. Remove `DEV_ADMIN_*` from `.env` after the first administrator sign-in; keep the authentication secret configured.

## Validation

Run each command independently so failures are not hidden:

```powershell
npm run prisma:format
npm run prisma:validate
npm run prisma:generate
npm run db:check-email-collisions
npm run db:migrate
npm run lint
npm run typecheck
npm test
npm run build
```

After pulling Demo Phase 1 changes, apply the new additive migration to your local database with:

```powershell
npm run db:migrate -- --name phase_1_admin_content_fields
```

(If `prisma migrate dev` reports the migration is already applied, no action is needed. The migration only adds four nullable columns and never resets data. Run `npm run db:check-email-collisions` first for any populated database, as documented in `docs/AUTHENTICATION.md`.)

Useful database command:

```powershell
npm run db:studio
```

## Administrator content management (Demo Phase 1)

All administration routes and server actions require the `BSCAN_ADMIN` role server-side; unauthorized roles receive a genuine HTTP 403.

- `/admin` — accessible administration hub with per-section navigation.
- `/admin/organizations`, `/admin/services`, `/admin/opportunities` — filterable lists plus create, detail, edit, status-change, evidence, verification, and archive workflows.
- Records move through DRAFT → UNDER_REVIEW → PUBLISHED → NEEDS_REVIEW → ARCHIVED using the shared transition policy. There is no deletion anywhere.
- Publishing requires safe http(s) source references, valid chronology, a successful verification with a future next-review date, an organization relationship, and entity-specific rules (deadline not expired, disability-inclusive classifications require evidence).
- Date-only deadlines mean the end of that calendar day in Asia/Dhaka; the deadline day itself stays open.
- Material edits to published records move them to NEEDS_REVIEW in the same transaction; a new verification is required before republication. Material fields are defined centrally in `src/lib/admin/material-fields.ts`.
- Every successful mutation writes a sanitized AuditLog entry in the same Prisma transaction. Internal notes never enter public projections or audit records.

## Repository layout

```text
data/                  Future researched-data intake instructions
docs/                  Product and engineering documentation
prisma/                Prisma schema and migrations
src/app/               App Router pages and metadata
src/components/        Layout and reusable UI components
src/i18n/              Locale-ready English message structure
src/lib/               Authorization, database, matching, validation, workflows
src/test/              Shared test setup
```

Read `docs/AUTHENTICATION.md` for the authentication boundaries, `docs/DATA_MODEL.md` for the content lifecycle and publication policy, and `docs/ROADMAP.md` before starting the next phase. Public published-only discovery pages are deferred so that this manual workflow can be reviewed first.

## Safety and product constraints

- Do not add fabricated real organizations, services, contacts, or opportunities.
- Treat disability, accessibility, profile, application, and referral details as sensitive.
- Do not expose internal verification notes publicly.
- Describe matches as potential matches, never as guaranteed eligibility or acceptance.
- This project aims toward WCAG 2.2 AA but does not claim compliance without an audit.
