# B-SCAN Connect

B-SCAN Connect is an academic prototype for accessible support navigation, opportunity matching, referrals, and personal application tracking for persons with disabilities in Bangladesh.

Phase 0 provides the documented architecture, Prisma data foundation, accessible application shell, and planned domain routes. Phase 1A adds local credential registration/sign-in, Argon2id password hashes, revocable sessions, server-enforced status/RBAC checks, a protected profile, and a minimal administrator authorization demonstration. It intentionally contains no real-world listings, content CRUD, referral processing, or matcher.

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

Useful database command:

```powershell
npm run db:studio
```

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

Read `docs/AUTHENTICATION.md` for the authentication boundaries and `docs/ROADMAP.md` before starting the next phase. Phase 1B is the manual, trustworthy organization/service publishing vertical slice; spreadsheet import follows only after that workflow works.

## Safety and product constraints

- Do not add fabricated real organizations, services, contacts, or opportunities.
- Treat disability, accessibility, profile, application, and referral details as sensitive.
- Do not expose internal verification notes publicly.
- Describe matches as potential matches, never as guaranteed eligibility or acceptance.
- This project aims toward WCAG 2.2 AA but does not claim compliance without an audit.
