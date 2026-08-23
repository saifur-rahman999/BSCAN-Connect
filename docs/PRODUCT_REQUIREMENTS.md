# Product Requirements

## Problem statement

Persons with disabilities in Bangladesh often have to search fragmented websites and social media posts to find support, education, training, scholarships, employment, and accessibility information. Records may be outdated, duplicated, unclear about disability inclusion, or difficult to use with assistive technology. A directory alone does not help a person understand relevance, coordinate a referral, or keep track of next steps.

B-SCAN Connect is an accessible support-navigation platform for trustworthy discovery, explainable potential matching, referral coordination, and personal progress tracking. B-SCAN provides verification and oversight; external organizations retain responsibility for their final service, admission, and employment decisions.

## Goals

- Make verified support and opportunities easier to discover and understand.
- Protect sensitive disability, accessibility, referral, and application data.
- Explain why a record may be relevant and what information remains unknown.
- Give users transparent referral and application histories.
- Give authorized staff an accountable content and verification workflow.
- Remain understandable enough for a final-year semester project while allowing future research extensions.

## Non-goals

The semester version does not provide marriage or matchmaking, payments, diagnosis, emergency services, AI/LLM matching, production SMS, a native mobile app, complex provider onboarding, large-scale scraping, or any guarantee of eligibility or acceptance. Phase 1A provides local prototype authentication. Demo Phase 1 delivers the administrator-managed content workflow (organizations, services, opportunities, evidence, verification, publication, archive, audit) but still excludes public discovery pages, matching, saving, referrals, application tracking, notifications delivery, spreadsheet importing, and user-management UI.

## 5C Model Mapping

### Common Ground

Persons with disabilities, B-SCAN, service providers, educational institutions, and employers share an interest in connecting people with suitable, current, and accessible support. Users need clarity and trust; organizations need an accountable way to reach relevant beneficiaries.

Product response: maintain one understandable public information surface, use common status language, retain evidence, and show where an external decision still applies.

### Complexity

Needs and eligibility vary by disability context, age, education, skills, gender, location, deadline, delivery method, and accommodation. Source information may be missing or stale. Users may have low bandwidth, limited digital literacy, or assistive-technology requirements. Referral outcomes involve several parties.

Product response: structured filters, deterministic gates and weights, explicit unknown states, versioned status histories, accessible responsive pages, and a modular monolith rather than distributed services.

### Concern

The platform must preserve dignity, privacy, safety, and agency. Disability data must not become a public label. Language must be respectful, interfaces must support keyboard and screen-reader use, and match explanations must not create false promises.

Product response: private-by-default profiles, server authorization, purpose limitation, no sensitive logs, plain-language explanations, visible focus, labelled forms, accessible errors, and “potential match” disclaimers.

### Course of Action

Users will manage private needs and accessibility profiles, discover verified records, receive explainable potential matches, save useful items, request referrals, track applications, manage notifications, and report barriers. Authorized staff will create, verify, publish, review, and archive content and coordinate referrals.

Product response: deliver these capabilities in small vertical slices, beginning with trustworthy manual publication before importing or matching data.

### Contribution

- B-SCAN: verified information, referral coordination, moderation, and oversight.
- Participating organizations: accurate service and opportunity details in a later controlled workflow.
- Users: voluntary needs, preferences, progress updates, and feedback.
- Software: discoverability, deterministic matching, tracking, provenance, notifications, and auditability.

## User roles

- **Guest:** reads only public, published organizations, services, and opportunities.
- **PwD user:** manages a private profile, matching consent, saved items, referrals, applications, notification preferences, and reports.
- **Referral officer:** reviews assigned referrals and may create or review content, but cannot publish without authorization.
- **B-SCAN administrator:** manages authorized users, content, verification, publication, referral operations, aggregate analytics, and audit history.
- **Organization representative:** future role restricted to records belonging to its organization; the portal is outside the semester MVP.

## Primary user journeys

1. A guest searches published services, filters by category/location/delivery method, opens a detail page, and reviews source and verification dates.
2. A user records voluntary needs and accessibility preferences, grants matching consent, and receives ranked potential matches with reasons and unknowns.
3. A user saves a record, requests a referral, responds to a request for information, and reviews the immutable status history.
4. A user tracks an opportunity from interest to application, review or assessment, offer, and acceptance or decline.
5. An administrator creates a sourced draft, submits it for review, verifies it, publishes it, and later marks it for review or archives it.
6. Any user reports inaccurate information or an accessibility barrier and receives accessible status feedback.

## Functional requirements

- **Discovery:** public browsing, search, filters, detail pages, status-aware visibility, and verified source summaries.
- **Profiles:** optional private location, needs, disability context, education, skills, accessibility, delivery, language, and consent fields.
- **Matching:** active/published gates, explicit mandatory failures, weighted relevance, confidence, reasons, unknown warnings, and no guarantees.
- **Referrals:** consent, one service/opportunity target, controlled transitions, assigned officer, and status history.
- **Opportunities:** generalized employment, education, training, and scholarship records with evidence-based inclusion classification.
- **Applications:** private notes and controlled lifecycle through accepted, rejected, user-declined, or withdrawn outcomes.
- **Saved items:** one private bookmark per user and target.
- **Notifications:** in-app records, email preferences, and an adapter/outbox design without a Phase 0 provider.
- **Administration:** sourced content CRUD, review, verification, publish/archive controls, audit records, reports, and privacy-safe aggregate analytics.
- **Feedback:** inaccurate/outdated information and accessibility-barrier reports with internal resolution notes.
- **Provenance:** every publishable organization, service, and opportunity must have at least one source and a verified review record. Internal notes must never enter public projections.

## Non-functional requirements

- Aim toward WCAG 2.2 AA without claiming audited compliance.
- Use semantic HTML, keyboard operation, visible focus, labelled controls, accessible errors/status messages, 44px minimum primary targets, and reduced-motion support.
- Keep public pages usable on mobile and low-bandwidth connections; avoid unnecessary client JavaScript and media.
- Prepare message structure, layout, Unicode handling, and text expansion for English and Bangla.
- Validate all external input with Zod at the server boundary.
- Enforce authorization server-side and prevent object-level access across users/organizations.
- Never log sensitive profile content; retain minimal, sanitized audit summaries.
- Use SQLite locally with a schema designed for later PostgreSQL migration.

## Semester MVP

The realistic semester MVP includes secure credentials authentication; server RBAC; sourced organization/service CRUD and public discovery; researched spreadsheet import after manual CRUD; private profiles; deterministic service/opportunity matching; saved items; application tracking; referral requests and staff status updates; in-app notifications; accessibility/inaccuracy reports; and basic aggregate administration metrics.

Production deployment, full provider self-service, production email/SMS, advanced analytics, and large-scale automated collection remain outside the semester boundary.

## Future thesis extensions

- Participatory evaluation of explanation quality, accessibility, and trust.
- Fairness measurement and tuning across geography and disability contexts.
- Assisted data-quality review and duplicate detection with human approval.
- Organization self-service with scoped review and referral responses.
- Bangla localization and low-literacy research, including voice-friendly exploration.
- Privacy-preserving aggregate outcome analysis and longitudinal service-gap mapping.

## Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| Outdated or false information | Mandatory source/verification evidence, next-review dates, needs-review status, reports, and audit history |
| Public disclosure of disability | Separate public content from private profiles; server authorization; no sensitive analytics or logs |
| Inclusion overstatement | Three explicit classifications; default to `GENERAL_UNVERIFIED`; require evidence to strengthen the label |
| False eligibility confidence | Unknowns score zero, confidence is separate, explicit disclaimers, and external-decision language |
| Inaccessible workflows | Accessible component patterns, semantic tests, manual assistive-technology checklist, and barrier reporting |
| Semester overreach | Modular monolith, phased vertical slices, no AI/microservices/provider portal in the MVP |
| Unsafe import | Manual CRUD first, staged validation, preview/diff, provenance retention, and administrator approval |

## Measurable success criteria

- 100% of published organizations, services, and opportunities have a source URL/title/access date plus a verified-by/date/status record.
- 0 public responses contain private profile, referral/application notes, or internal verification notes.
- Every matcher result displays at least one reason or missing-information warning and the “potential match” disclaimer.
- All protected mutations deny unauthorized roles in automated tests.
- All critical user journeys are keyboard-completable in the manual checklist.
- Lint, strict type-check, unit/component tests, Prisma validation/migration, and production build pass before each phase handoff.
- A small moderated usability exercise can be completed by representative users without a facilitator performing actions for them.
