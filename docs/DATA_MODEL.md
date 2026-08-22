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
- **Organization:** a publishable provider record with contacts, services, opportunities, sources, and verification history.
- **OrganizationContact:** contact details with `isPublic`; default is private.
- **Service:** durable support linked to one organization, with category, location, delivery, accessibility, and eligibility summaries.
- **Opportunity:** shared model for employment, education, training, and scholarships. Inclusion defaults to `GENERAL_UNVERIFIED`.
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

Before an organization, service, or opportunity can become `PUBLISHED`, the Phase 1 server use case must require:

1. At least one adequate `SourceReference` with an absolute credential-free `http:` or `https:` URL, title, and `accessedAt`. HTTPS is preferred, but HTTP is supported for legitimate sources that do not yet provide HTTPS.
2. A `VerificationRecord` with `status = VERIFIED`, `verifiedById`, and `verifiedAt`.
3. A valid `nextReviewAt` value for the semester publication guard so “currently verified” has an explicit review boundary.
4. No known validation error or explicitly contradictory required fact.
5. An authorized publisher and a successful `UNDER_REVIEW → PUBLISHED` transition.

The Phase 0 Zod evidence schema models this guard, but no publishing endpoint exists yet. It rejects future access/verification dates, access after verification, and a next-review date that is not later than both verification and the current validation time. Time-dependent tests use an injected clock. `internalNotes` is internal-only and omitted by the public verification mapper.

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

`src/lib/workflows/status-transitions.ts` is the Phase 0 executable policy and must remain synchronized with the Prisma enums.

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
