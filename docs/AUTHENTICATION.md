# Authentication and server authorization

## Phase 1A decision

Phase 1A uses Better Auth `1.7.1` with the official Prisma adapter `1.7.1`, Prisma-backed credential accounts and revocable database sessions, and `@node-rs/argon2` `2.1.0` for Argon2id password hashing. Versions are exact pins. The application uses Better Auth's documented Next.js 16 route handler and Prisma 7 adapter import.

The public `/api/auth` route has a positive method/path allowlist. Phase 1A exposes only these same-origin requests:

- `POST /api/auth/sign-up/email`
- `POST /api/auth/sign-in/email`
- `POST /api/auth/sign-out`

Session inspection is server-internal. Generic user update, password change, account deletion, session listing, and every other Better Auth HTTP endpoint return 404; a wrong method on an allowed path returns 405. This route boundary is authoritative even if a future Better Auth release adds endpoints.

This is a local academic prototype, not a claim of production security. OAuth, email verification, password reset, MFA, production deployment, distributed rate limiting, and user-management interfaces are deferred.

## Trusted registration flow

`POST /api/auth/sign-up/email` remains Better Auth's standard same-origin endpoint so its Fetch Metadata, origin, CSRF, callback URL, and rate-limit checks remain active.

The pinned Better Auth before-hook parses the complete submitted body and mutates the parsed request object into this allowlist before the endpoint handler runs:

- normalized `name`
- normalized lowercase `email`
- unchanged `password`
- `privacyNoticeAcknowledged: true`

`passwordConfirmation` is checked and then removed. Image, role, status, permissions, `isAdmin`, callback destinations, timestamps, and unknown properties do not reach persistence. Better Auth may reject an untrusted callback URL before the application hook runs; that is a safe rejection rather than an open redirect.

A database `user.create.before` hook independently forces `PWD_USER`, `ACTIVE`, acknowledgment `true`, the server clock, and privacy notice version `phase-1a-v1`. The acknowledgment timestamp/version, role, and status are server-owned and excluded from authentication responses. A defensive `user.update.before` hook rejects all generic changes to the three acknowledgment fields. The checkbox records prototype privacy-notice acknowledgment; it is not described as legal consent.

`autoSignIn` is disabled. New and existing-email signup requests return the same public status and field shape, using Better Auth's configured synthetic user. The interface always says: “If an account can be created, you can now sign in.” This is response-based email-enumeration resistance; it is not a claim that every timing difference is eliminated. Prisma adapter transactions are enabled, so Better Auth creates the User and credential Account atomically.

## Passwords and sessions

Passwords must contain 12–128 characters and are never trimmed. The credential `Account.password` value is an Argon2id hash using:

- 65,536 KiB memory
- 3 iterations
- parallelism 4
- 32-byte output
- Argon2 version 19

Passwords, hashes, request bodies, emails, session tokens, cookies, IP addresses, and user agents are not written to application authentication logs. Better Auth logging is disabled because some library messages can include an email address.

Sessions are database-backed, expire after seven days, and refresh at most daily. Cookie session caching is disabled. Session cookies are `HttpOnly`, `SameSite=Lax`, and `Path=/`; `Secure` is enabled in production configuration and is not forced for local `http://localhost:3000` development.

A supported Better Auth after-hook replaces a successful sign-in body with `{ "success": true }` after the library has authenticated, created the database session, and prepared the cookie. The JSON response does not expose the session token, Session ID, Account ID, password hash, User object, or cookie value.

`databaseHooks.session.create.before` reloads the canonical `User.status` and rejects missing, suspended, or deactivated users with the same public invalid-credentials response used for a bad password. The exception occurs before insertion, so no Session row or session cookie is created. The session update hook performs the same check before rolling refresh.

An already-created Session row can remain until sign-out or expiry after a user becomes inactive. It is unusable by B-SCAN Connect because every protected boundary validates the Better Auth session and then reloads the canonical User row. Expected inactive-session refresh rejection is converted to an inactive session state rather than a server error; unexpected database/programming errors still propagate. The header shows no identity or status detail, announces “Your session is no longer active. Please sign in again,” and keeps Sign out available to revoke the stale session.

## Server authorization

The server-only data-access helpers are:

- `getCurrentUser`: validate the session, reload an explicit safe User projection, and require `ACTIVE`.
- `requireUser`: redirect a guest to sign-in with a sanitized local return path.
- `requireRole`: require one of the named application roles or return HTTP 403.
- `requirePermission`: apply the existing central permission policy or return HTTP 403.

`BSCAN_ADMIN` is the canonical administrator role. `PWD_USER`, `REFERRAL_OFFICER`, and `ORGANIZATION_REPRESENTATIVE` do not have `user:manage` and cannot enter `/admin`. A referral officer does not inherit publishing, user-management, audit, or analytics permissions. An organization representative has no global administration permission. Future organization ownership checks remain required wherever `content:manage-own-organization` is used.

The header's Admin link is only presentation. `/admin` independently calls `requirePermission("user:manage")`. Future server actions, route handlers, and data-access methods must perform their own authoritative check.

## Safe redirects, CSRF, and rate limits

Return destinations accept only a bounded path beginning with one `/`. Absolute/protocol-relative URLs, backslashes, credentials, malformed or repeatedly encoded paths, control characters, and exact/trailing/nested sign-in or registration routes fall back to `/profile`. The sign-in form never forwards its query parameter as Better Auth's `callbackURL`.

Better Auth's CSRF, origin, callback URL, and Fetch Metadata checks are not disabled. Trusted origins contain only `BETTER_AUTH_URL`. Process-local rate limiting is enabled outside tests, with stricter rules for email signup and sign-in. It resets when the process restarts and is not a sufficient distributed production brute-force defense.

## Environment variables

Copy `.env.example` to the ignored `.env` file and replace every placeholder:

- `DATABASE_URL`: local SQLite URL for Phase 1A.
- `BETTER_AUTH_URL`: canonical application origin. Production requires HTTPS; development HTTP is accepted only for `localhost`, `127.0.0.1`, or `[::1]`.
- `BETTER_AUTH_SECRET`: at least 32 random bytes; required, never use the example value.
- `DEV_ADMIN_EMAIL`, `DEV_ADMIN_PASSWORD`, `DEV_ADMIN_NAME`: temporary values used only by the development administrator seed.

Do not commit `.env` or `.env.local`. Do not reuse a development secret in deployment.

## Development administrator

Run:

```powershell
npm run db:seed-admin
```

The seed refuses production and non-local/non-SQLite targets. It normalizes email, enforces the password policy, creates User and credential Account atomically, and never prints credentials. It does not promote an existing ordinary user. Re-running it for the existing B-SCAN administrator makes no change and does not rotate the password.

The administrator has `emailVerified = false` and acknowledgment `false/null/null`; the seed must not fabricate a public-registration acknowledgment. After verifying the first sign-in, remove `DEV_ADMIN_EMAIL`, `DEV_ADMIN_PASSWORD`, and `DEV_ADMIN_NAME` from `.env`. Keep `BETTER_AUTH_SECRET` configured.

## Database migration

- `20260821161541_phase_1a_authentication` adds safe User defaults plus Account, Session, and Verification.
- `20260821161600_normalize_auth_emails` trims/lowercases existing addresses after the collision check.

Existing users keep their ID, display name, role, status, and timestamps. They receive `emailVerified=false`, `image=null`, acknowledgment `false`, and null acknowledgment metadata. No account or session is fabricated. The Phase 0 migration is unchanged and no database reset is required.

Before migrating any populated database, run the read-only preflight:

```powershell
npm run db:check-email-collisions
```

It exits nonzero if case/whitespace normalization would collide, reports counts only, never prints addresses, and performs no mutation. Resolve collisions through an explicitly reviewed data decision before migration.

Prisma's SQLite migration redefines the `User` table to add these fields. This is retained only because the isolated migration test dynamically enumerates every Phase 0 table, inserts linked records across the entire schema, applies both Phase 1A migrations, compares every record/count/relationship, and requires an empty `PRAGMA foreign_key_check`. The test never opens `dev.db`.

## Known dependency advisory

Checked on 2026-08-22 with `npm explain deepmerge-ts`, `npm ls deepmerge-ts --all`, and `npm audit --omit=dev`: Prisma `7.9.1` depends through its configuration/tooling package on `@prisma/config@7.9.1`, which pins `deepmerge-ts@7.1.5`. npm reports the recursive-object stack-exhaustion advisory as three high findings. No request-time B-SCAN Connect path to Prisma configuration merging was demonstrated; the affected path is used by Prisma tooling. Prisma `7.9.1` is also the current compatible stable release and still pins this version, while `deepmerge-ts` is patched in `8.0.2`.

Phase 1A records this as an accepted known residual risk for the local semester prototype, not a passed audit. Do not use `npm audit fix --force`, do not force an unverified transitive override, and do not downgrade Prisma. Mitigations are trusted repository configuration, no attacker-controlled Prisma config, local-only migration tooling, and rechecking before commit review and before any deployment:

```powershell
npm explain deepmerge-ts
npm ls deepmerge-ts --all
npm audit --omit=dev
npm view prisma@latest version
npm view @prisma/config@latest dependencies.deepmerge-ts
```

## Commands and tests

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

Authentication integration tests create unique SQLite files under the operating-system temporary directory, apply committed migrations, and remove them after use. A real isolated Next.js development server verifies HTTP redirects, 403 responses, protected-route cookies, inactive refresh behavior, and sign-out. Tests never open `dev.db`.

## Deferred work

Password reset, email verification, MFA, OAuth, production secret management, distributed throttling, session cleanup jobs, user administration, organization ownership enforcement, and all content/referral/application/notification workflows remain deferred.
