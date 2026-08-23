# Roadmap

Each phase is a small, demonstrable vertical slice. A phase begins only after its dependencies pass lint, type-check, tests, build, migration review, accessibility checks, and a privacy review.

## Phase 0 — Foundation

**Delivered:** product/5C requirements, architecture, data and matching design, accessibility guidance, roadmap, Next.js shell/routes/components, Prisma schema/migration, workflow/RBAC contracts, provenance validation, and tests.

**Acceptance:** no fabricated listings or secrets; planned functionality is labelled; Prisma formatting/validation/generation/migration, lint, type-check, tests, and build pass.

## Phase 1A — Authentication and authorization foundation

**Delivered:** accessible PwD-user registration and credential sign-in/sign-out; normalized unique email with a read-only collision preflight; Argon2id credential hashes; transactional Better Auth database sessions; a minimal positive auth-route allowlist; inactive-user blocking before session insert and at every remaining session boundary; token-free sign-in JSON; centralized server RBAC; protected profile and minimal admin demonstration; safe return paths; development administrator seed; full-schema migration preservation, real HTTP authorization, security, accessibility, and integration tests.

**Deferred:** password reset, email verification, MFA, OAuth, production deployment/session cleanup/distributed rate limits, user-management UI, and organization ownership enforcement.

## Phase 1B — Trustworthy publication vertical slice

**Goal:** create and retrieve trustworthy organization/service data end to end before importing or matching anything.

**Delivered (Demo Phase 1, administrator-managed):**

- Administrator-only CRUD-style management for organizations, services, and opportunities (`requireRole("BSCAN_ADMIN")` on every route and server action; genuine HTTP 403 otherwise).
- Controlled `DRAFT`, `UNDER_REVIEW`, `PUBLISHED`, `NEEDS_REVIEW`, and `ARCHIVED` transitions using the shared policy; no deletion anywhere.
- Source and verification management with append-only verification history, publication-preserving evidence rules, access/verification/review dates, and private notes.
- A publish guard requiring adequate source evidence, valid chronology, a current successful verification, an unexpired Bangladesh-local deadline for opportunities, and inclusion-evidence summaries for disability-inclusive classifications.
- Material-edit demotion of published records to NEEDS_REVIEW in one transaction, optimistic concurrency on every update, sanitized same-transaction audit logging, and accessible administration UI (filters, textual status badges, focusable error summaries, explicit archive confirmation).

**Deferred to the next slice:** public published-only browse/search/detail pages for guests. The administrator workflow above must be reviewed first; the public projections already exist in code (`admin-projections.ts` plus the Phase 0 verification mapper) but no public discovery routes are exposed yet.

**Acceptance:** an administrator can securely sign in, create a sourced draft, submit/review/publish it; material edits demote it to NEEDS_REVIEW until re-verified; unauthorized and invalid transitions fail server-side; internal contacts/notes never appear publicly.

## Phase 2 — Controlled spreadsheet import

**Depends on:** Phase 1B manual CRUD, public projections, provenance rules, and audit behavior.

**Implementation:** staging tables/process, workbook validation, sheet/row provenance, normalization, duplicate candidates, error report, preview/diff, and administrator approval into the existing content workflow.

**Acceptance:** the researched workbook can be imported without direct publication; invalid/ambiguous rows remain staged; source data and confirmation/inference distinctions survive; approved records use the same review/publish path as manual records.

## Phase 3 — Private profiles, saved items, and application tracking

**Depends on:** secure authentication/RBAC and trustworthy public opportunities.

**Implementation:** consented needs/accessibility profile, notification preferences, private saved items, opportunity CRUD/public browsing, and the complete application lifecycle including offer acceptance/user decline.

**Acceptance:** users can control optional data and track their own records; cross-user access tests fail; sensitive values never enter public pages or logs; all transitions are validated.

## Phase 4 — Explainable potential matching

**Depends on:** profiles, published source-backed records, and confirmed eligibility fields.

**Implementation:** deterministic gates/weights, ranking, confidence, reason/missing-information display, and user input review. Tune only through documented stakeholder review.

**Acceptance:** fixtures cover pass/fail/unknown/expired cases; unknowns never count as eligibility; every result says potential match and shows reasons or gaps; browsing remains available without matching.

## Phase 5 — Referrals, notifications, and feedback

**Depends on:** authorization, user profiles, and trusted services.

**Implementation:** consented referral request, assignment, validated status history, application/referral in-app notifications, email adapter in a non-production mode, accessibility/inaccuracy reports, and privacy-safe aggregate metrics.

**Acceptance:** user and officer complete a full referral lifecycle; every change is attributable; notifications contain no unnecessary sensitive details; reports can be triaged accessibly.

## Semester MVP recommendation

Prioritize Phases 0–5 in order, but constrain depth: manual organization/service publishing, one reviewed spreadsheet import, core profiles, deterministic matching, saved/application tracking, and a basic referral lifecycle. If time is limited, keep email delivery, advanced analytics, and provider self-service out rather than weakening authorization, provenance, or accessibility.

## Thesis extensions

- Participatory accessibility and explanation-quality research with persons with disabilities.
- Longitudinal outcome and service-gap analysis with privacy thresholds.
- Fairness evaluation and transparent weight calibration.
- Human-reviewed duplicate detection and data-quality assistance.
- Bangla/English comparative usability and low-literacy interaction research.
- Scoped organization representative portal and referral response workflow.
- Production hardening, deployment, monitoring, backup/restore, and incident response.
