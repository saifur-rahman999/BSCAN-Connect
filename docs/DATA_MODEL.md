# Data Model

The Prisma schema is the executable source of truth. This document explains intent, privacy, relationships, and invariants that SQLite cannot enforce by itself.

## Privacy classes

| Class | Examples | Access rule |
| --- | --- | --- |
| Public | Published organization/service/opportunity fields, public source summary | Anonymous read through explicit public projections |
| Account-private | Saved items, notification preferences, application status | Owning user and narrowly authorized staff/use cases |
| Sensitive | Disability context, needs, date of birth, accessibility preferences, referral/application notes | Explicit purpose, consent where applicable, server authorization; never public or logged |
| Internal | Verification notes, private contacts, report resolution, audit records | Authorized B-SCAN roles only; never returned by public APIs |

## Core entities

- **User:** identity anchor with normalized email, display name, email-verification placeholder, one stored role, active/suspended/deactivated status, privacy-notice acknowledgment metadata, and audit timestamps. Existing users safely default to no acknowledgment. Guests have no row.
- **Account:** Better Auth identity linked to a User. Phase 1A stores only the credential provider and Argon2id password hash; plaintext passwords never enter the database.
- **Session:** revocable Better Auth database session linked to a User. The opaque credential is delivered only through the HttpOnly cookie; successful sign-in JSON does not expose it. Application authorization reloads User status.
- **Verification:** Better Auth's core token table, present for schema compatibility while email verification and reset flows remain disabled.
- **UserProfile:** private matching context and consent. Multi-valued needs, skills, disability context, and accessibility preferences use child tables so they can be queried without comma-delimited fields.
- **Organization:** a publishable provider record with contacts, services, opportunities, sources, and verification history. Demo Phase 1 adds nullable `organizationType` (≤100 chars), `serviceAreaSummary` (≤500), and `accessibilitySummary` (≤1,500).
- **OrganizationContact:** contact details with `isPublic`; default is private.
- **Service:** durable support linked to one organization, with category, location, delivery, accessibility, and eligibility summaries.
- **Opportunity:** shared model for employment, education, training, and scholarships. Inclusion defaults to `GENERAL_UNVERIFIED`. Demo Phase 1 adds a nullable general `eligibilitySummary` (≤2,000) alongside the inclusion-specific `disabilityEligibilitySummary`. Date-only deadlines and active-from dates are stored as instants interpreted in Asia/Dhaka: a deadline is the last millisecond of the selected Bangladesh day, so the deadline day itself stays open; an active-from date is the first moment of that day. Bangladesh has no daylight saving time, so the conversion (`src/lib/admin/deadline.ts`) is deterministic and injectable-clock testable.
- **OpportunityEligibility:** structured mandatory/weighted criteria and human explanation.
- **SavedItem:** private bookmark targeting exactly one organization, service, or opportunity.
- **Referral:** private request targeting exactly one service or opportunity, assigned optionally to an officer, with immutable history rows.
- **Application:** private user/opportunity tracker with one current lifecycle status.
- **NotificationPreference / Notification:** delivery choices and in-app messages; Phase 0 sends nothing.
- **AccessibilityReport:** accessibility or accuracy report with private internal resolution notes.
- **SourceReference:** source URL, title, date accessed, and optional source date, associated with exactly one publishable record.
- **VerificationRecord:** verification status, reviewer, last verified date, next review date, evidence link, and never-public notes, associated with exactly one publishable record.
- **AuditLog:** sanitized actor/action/entity summary; it must not store secrets or sensitive before/after payloads.

## Provenance and publication invariant

The Phase 1 administrator workflow enforces this guard in `src/lib/admin/publication-guard.ts` before any `UNDER_REVIEW → PUBLISHED` transition:

1. At least one adequate `SourceReference` with an absolute credential-free `http:` or `https:` URL, title, and `accessedAt`. HTTPS is preferred, but HTTP is supported for legitimate sources that do not yet provide HTTPS.
2. The **most recent** `VerificationRecord` must have `status = VERIFIED`, a verifier, and `verifiedAt`; an older VERIFIED row is not sufficient once anything newer was recorded.
3. If the record was ever demoted by a material edit (`PUBLISHED → NEEDS_REVIEW` audit entry), only verification records created strictly after that demotion count as current — a new review is mandatory before republication.
4. A valid `nextReviewAt` value later than both the verification instant and the validation time; access dates cannot be in the future or after the verification date.
5. Required title/name and description text, an existing organization relationship for services/opportunities, and entity-specific rules:
   - Organizations additionally require reachable contact information: a public contact entry (with email or phone) or a website URL.
   - Services additionally require a category and usable summary/description.
   - Opportunities additionally require an unexpired deadline (when set), and `PWD_RESERVED` / `EXPLICITLY_INCLUSIVE` classifications require a non-empty inclusion evidence summary; the baseline source requirement doubles as its supporting reference. `GENERAL_UNVERIFIED` is displayed exactly as “General (unverified)” and never described as disability-specific.
6. An authorized publisher performing the transition through the server action.

The Phase 0 Zod evidence schema remains the shared chronology validator behind this guard; there is no second conflicting system. Time-dependent tests use an injected clock.

### Evidence lifecycle rules

- Draft records (never published) may add, edit, and remove their own source references.
- Once a record has been published (`publishedAt` set), previously supporting sources are preserved: they can no longer be removed or edited, while new sources may still be appended.
- Archived records freeze evidence changes entirely.
- Verification history is append-only: each review creates a new record; no code path updates or deletes old ones. Internal notes are visible only inside authorized administration pages and are stripped from every public projection and from AuditLog content.

### Material edits

`src/lib/admin/material-fields.ts` centrally defines the material fields per entity. Any material change to a PUBLISHED record moves it to NEEDS_REVIEW in the same transaction as the edit (publication timestamp and all history preserved) and requires a new verification before republishing. Contact-set changes on organizations count as material. Non-material administrative edits (no changed material field) may remain published; when uncertain, prefer NEEDS_REVIEW.

SQLite/Prisma cannot express an “exactly one of these nullable foreign keys” check portably. Server validation must enforce it for `SavedItem`, `Referral`, `AccessibilityReport`, `SourceReference`, and `VerificationRecord`. Add database check constraints when migrating to PostgreSQL.

## Status enums and transitions

### Content

- `DRAFT → UNDER_REVIEW | ARCHIVED`
- `UNDER_REVIEW → PUBLISHED | DRAFT | ARCHIVED`
- `PUBLISHED → NEEDS_REVIEW | ARCHIVED`
- `NEEDS_REVIEW → UNDER_REVIEW | ARCHIVED`
- `ARCHIVED → DRAFT` only as a privileged restoration

### Referral

- `SUBMITTED → UNDER_REVIEW | CANCELLED`
- `UNDER_REVIEW → MORE_INFORMATION_REQUIRED | REFERRED | DECLINED | CANCELLED`
- `MORE_INFORMATION_REQUIRED → UNDER_REVIEW | CANCELLED`
- `REFERRED → ORGANIZATION_CONTACTED | DECLINED | CANCELLED`
- `ORGANIZATION_CONTACTED → ACCEPTED | DECLINED | CANCELLED`
- `ACCEPTED → COMPLETED | CANCELLED`
- `DECLINED`, `COMPLETED`, and `CANCELLED` are terminal.

### Application

- `INTERESTED → PREPARING | APPLIED | WITHDRAWN`
- `PREPARING → APPLIED | WITHDRAWN`
- `APPLIED → UNDER_REVIEW | INTERVIEW_OR_ASSESSMENT | OFFERED | REJECTED | WITHDRAWN`
- `UNDER_REVIEW → INTERVIEW_OR_ASSESSMENT | OFFERED | REJECTED | WITHDRAWN`
- `INTERVIEW_OR_ASSESSMENT → OFFERED | REJECTED | WITHDRAWN`
- `OFFERED → ACCEPTED | DECLINED_BY_USER`
- `ACCEPTED`, `REJECTED`, `DECLINED_BY_USER`, and `WITHDRAWN` are terminal for the semester version.

`src/lib/workflows/status-transitions.ts` is the Phase 0 executable policy and must remain synchronized with the Prisma enums. The Demo Phase 1 administrator workflow applies it to organizations, services, and opportunities: invalid transitions return accessible validation errors and never mutate the database. `ARCHIVED → DRAFT` is the privileged restoration; archived records remain visible to administrators only and are never treated as published.

## Optimistic concurrency and audit behavior

Every edit form carries the record’s `updatedAt` ISO timestamp. Updates run through an atomic `updateMany` predicate containing the record ID and the expected `updatedAt`; `count !== 1` yields an accessible concurrency error instructing the administrator to reload and review the newer version. Parent concurrency advancement and child mutations (for example organization contacts) share one transaction, as do status changes and their audit entries.

Every successful mutation — create, update, submit for review, publish, mark needs-review, archive, restore to draft, add source, add verification — writes an `AuditLog` row in the same Prisma transaction. Summaries carry identifiers, entity type, previous/new status, and changed-field names only. Failed validation and failed authorization attempts write nothing.

## Relationship diagram

```mermaid
erDiagram
    USER ||--o| USER_PROFILE : has
    USER_PROFILE ||--o{ PROFILE_NEED : records
    USER_PROFILE ||--o{ PROFILE_SKILL : records
    USER_PROFILE ||--o{ USER_DISABILITY : records
    USER_PROFILE ||--o{ ACCESSIBILITY_PREFERENCE : records

    ORGANIZATION ||--o{ ORGANIZATION_CONTACT : has
    ORGANIZATION ||--o{ SERVICE : provides
    ORGANIZATION ||--o{ OPPORTUNITY : offers
    OPPORTUNITY ||--o{ OPPORTUNITY_ELIGIBILITY : defines

    USER ||--o{ SAVED_ITEM : saves
    ORGANIZATION o|--o{ SAVED_ITEM : target
    SERVICE o|--o{ SAVED_ITEM : target
    OPPORTUNITY o|--o{ SAVED_ITEM : target

    USER ||--o{ REFERRAL : requests
    SERVICE o|--o{ REFERRAL : target
    OPPORTUNITY o|--o{ REFERRAL : target
    REFERRAL ||--o{ REFERRAL_STATUS_HISTORY : records

    USER ||--o{ APPLICATION : tracks
    OPPORTUNITY ||--o{ APPLICATION : concerns
    USER ||--o| NOTIFICATION_PREFERENCE : chooses
    USER ||--o{ NOTIFICATION : receives
    USER ||--o{ ACCESSIBILITY_REPORT : submits

    ORGANIZATION ||--o{ SOURCE_REFERENCE : evidenced_by
    SERVICE ||--o{ SOURCE_REFERENCE : evidenced_by
    OPPORTUNITY ||--o{ SOURCE_REFERENCE : evidenced_by
    SOURCE_REFERENCE o|--o{ VERIFICATION_RECORD : supports
    USER o|--o{ VERIFICATION_RECORD : verifies
    USER o|--o{ AUDIT_LOG : acts
```

## Index strategy

Indexes cover actual planned queries: public content by status/name/type/category/location/deadline, review queues by status/next-review date, user records by owner/status, assigned referrals, unread notifications, and entity audit history. Reassess with representative `EXPLAIN QUERY PLAN` output after Phase 1 queries exist; avoid speculative extra indexes.
