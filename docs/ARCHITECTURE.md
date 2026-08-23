# Architecture

## System boundaries

B-SCAN Connect is a modular monolith: one Next.js application owns the public UI, authenticated UI, server-side use cases, authorization, validation, and database access. Prisma owns the relational model and migrations. SQLite is the local semester database; PostgreSQL is the intended later deployment database.

External organizations remain systems of record for final eligibility, admission, employment, and service decisions. Source websites and the researched spreadsheet provide evidence but never bypass administrator review. Email is a future outbound adapter. No external provider, scraper, SMS service, AI API, or deployment is part of Phase 0.

```mermaid
flowchart LR
    Browser[Accessible web browser] --> Next[Next.js modular monolith]
    Next --> Auth[Authentication and server authorization]
    Next --> UseCases[Content, matching, referral, application use cases]
    UseCases --> Prisma[Prisma repository layer]
    Prisma --> DB[(SQLite local / PostgreSQL later)]
    UseCases --> Outbox[Notification outbox]
    Outbox -. Phase later .-> Email[Email adapter]
    Sources[Web sources and reviewed spreadsheet] --> Import[Validation and review staging]
    Import --> UseCases
```

## Responsibilities

### Frontend

- App Router server components render public and authenticated pages by default.
- Client components are limited to interaction that requires browser state.
- Reusable controls implement labels, focus, error association, status announcements, and large targets.
- Locale messages are separated from page structure; English is first and Bangla follows.
- Public projections contain only allowlisted fields.

### Server

- Route handlers/server actions validate untrusted input with Zod.
- Use-case functions load the authenticated subject, check role and object ownership, validate state transitions, write audit history, and return safe result types.
- Server code decides whether a user may access or mutate data; navigation visibility is only presentation.
- Matching reads a consented private profile but returns only explanations appropriate to that user.

### Database

- Prisma migrations are reviewed and committed; the local `.db` is ignored.
- Foreign keys preserve ownership and history. App validation enforces “exactly one target” for polymorphic saved/referral/source/verification records until PostgreSQL check constraints are introduced.
- Indexes follow known list, status, owner, deadline, and review-date queries.
- Sensitive and internal fields are never selected by public repository functions.

## Authentication and authorization foundation

Phase 1A uses exactly pinned Better Auth core/Prisma-adapter packages, transactional credential Accounts, revocable database Sessions, and Argon2id. A positive Next.js route allowlist exposes only POST signup, sign-in, and sign-out while preserving Better Auth's CSRF/origin/Fetch Metadata checks and process-local throttling. Registration is allowlisted by a request hook; server-owned role/status/privacy fields are forced by a database hook and blocked from generic updates. Duplicate signup responses have the same public response shape and never create a session. Successful sign-in returns only `{ "success": true }` while the opaque credential remains in the HttpOnly cookie.

Session creation and refresh reload canonical User status. The central session-state resolver converts expected inactive/invalid sessions into safe UI states while propagating unexpected failures. The server-only data-access layer reloads an explicit active User projection on every protected boundary. Page visibility is not authorization. `authInterrupts` supplies the accessible true HTTP 403 response, verified through a real Next.js HTTP test. See `AUTHENTICATION.md` for the complete decision and limitations.

The development administrator is created only by an explicit local seed using environment-provided values. The seed is idempotent, refuses promotion and production/non-local targets, hashes the password, fabricates no privacy acknowledgment, and never prints or commits credentials.

Authorization order for every protected operation:

1. Require an authenticated, active user.
2. Require the named permission.
3. Check ownership or assignment for the specific record.
4. Validate the requested workflow transition and publication evidence.
5. Perform the write and sanitized audit entry in one transaction.

## Content, provenance, and verification

`Organization`, `Service`, and `Opportunity` are workflow records. Each has one or more `SourceReference` rows and review history in `VerificationRecord`. Evidence captures URL, source title, access date, optional source date, verification status, verifier, last verified date, next review date, and private notes. Public source URLs must be absolute `http:` or `https:` URLs without embedded credentials. HTTPS is preferred, while HTTP remains supported for legitimate organizations that have not yet enabled HTTPS.

Demo Phase 1 implements this end to end for administrators only. Every `/admin/**` route and server action independently calls `requireRole("BSCAN_ADMIN")`; unauthorized roles receive a genuine HTTP 403 and guests follow the safe sign-in redirect. The header Admin link remains presentation-only.

The publication guard (`src/lib/admin/publication-guard.ts`) reuses the Phase 0 evidence chronology schema and adds entity rules: organization contact/website presence, service category, opportunity deadline expiry interpreted at end of day Asia/Dhaka, and inclusion-evidence requirements for disability-inclusive classifications. The most recent verification record governs currency, and a material edit demotion (`PUBLISHED → NEEDS_REVIEW`, defined by the central material-field registry) forces an entirely new verification before republication. Source evidence that supported publication is preserved — removal is only possible for never-published records, and archived records freeze their evidence. Verification history is append-only with no update or delete path anywhere in the codebase.

Server actions treat submitted record IDs, organization IDs, statuses, roles, actor IDs, and verification actors as server-controlled values: they are re-derived from the authenticated session or validated against the database inside each transaction. Updates use atomic `updateMany` predicates carrying the expected `updatedAt`; slugs are generated once with deterministic collision suffixes and never change afterwards. Every successful mutation writes a sanitized AuditLog entry in the same transaction; failures write nothing.

## Notifications

Domain operations will create a database `Notification` and, when email is enabled, an outbox job in the same transaction. A background worker or scheduled job will deliver through an email adapter later. Provider errors will retry with bounded backoff and must not roll back the original referral/application update. Notification content will avoid unnecessary disability details.

Phase 0 models notifications and preferences only; it sends nothing.

## Data import

Import follows working manual CRUD, not the reverse:

1. Upload/read the reviewed workbook into staging without publishing.
2. Validate required fields, URLs, dates, enums, and relationships.
3. Normalize text while preserving original cell values and sheet/row provenance.
4. Detect likely duplicates and show a review preview.
5. Require an administrator to resolve errors and approve records into `DRAFT` or `UNDER_REVIEW`.
6. Use the same verification and publication rules as manual CRUD.

Imports never treat an inference as a confirmed fact and never copy internal/private contacts into public fields without approval.

## Privacy and security controls

- Data minimization, voluntary fields, matching consent, and purpose limitation.
- Field-level public allowlists and separate internal repository queries.
- Server-side role plus object-level authorization.
- Zod validation, output encoding through React, safe URL validation, and parameterized Prisma queries.
- Password/session protections in Phase 1; secret values only in ignored environment files.
- Sanitized audit summaries without disability details, application notes, referral notes, tokens, or password data.
- Retention/deletion rules and security review before any real-user deployment.
- Aggregate analytics with small-cell suppression before exposing sensitive breakdowns.

## Deployment-ready direction

The app remains local in Phase 0. A later deployment will use PostgreSQL, encrypted transport, managed secrets, database backups, structured non-sensitive logs, migration automation with review, health checks, and separate development/staging/production configuration. SQLite-specific assumptions must stay behind Prisma and application services.

## Architectural decisions

- **Modular monolith over microservices:** fewer deployment and consistency problems for a semester team.
- **Generalized opportunity table:** common search, provenance, matching, and application fields stay in one model; a few type-specific nullable fields are an acceptable semester trade-off.
- **Service remains separate:** services support durable discovery and referrals, while opportunities are generally time-bound and application-oriented.
- **Computed matching:** do not persist Phase 0 match results, avoiding stale sensitive snapshots; persist only later if an audited use case requires it.
- **Evidence is relational:** source and verification data are first-class records rather than unqueryable JSON or prose.
- **Manual workflow before import:** establishes validation, authorization, audit, and public projection behavior before adding bulk complexity.
- **Bounded demo-scale discovery pool:** public discovery examines a bounded in-memory result pool (250 records per query before visibility filtering, 50 returned) with centralized policy filtering in application code. This is suitable for the semester demo only; very large production datasets require database-level filtering and indexing or a materialized visibility strategy, deferred to PostgreSQL/production scaling work. It is not designed for unlimited production data.
