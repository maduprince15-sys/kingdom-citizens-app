# The Kingdom Citizens — Firebase migration (development only)

Owner direction, 2026-12-21: replace the Supabase backend with a dedicated Firebase environment, starting within free allowances; simplify the app, preserve the current website and ministry identity. Keep Neneka completely separate. No live cutover is authorized by this plan.

## Verified repository baseline
- Branch from draft PR #1 development head `120de2fa79681df76d15eb442b8ecc2615c5258a`; PR #1 stays open and unmerged, and has merge conflicts with main. Keep the existing Android beta branch intact. Reconcile reviewed changes from main on development only before release.
- `package.json` already contains firebase-admin for push delivery, but not the Firebase browser SDK. Supabase SSR/browser/admin clients in `lib/supabase/{server,client,admin}.ts`, `proxy.ts`, login/register/recovery, `app/auth/callback/route.ts`, and native profile/OAuth paths are provider-specific.
- `lib/firebase-admin-push.ts` currently reuses the first initialized Admin app. Before adding Auth/Firestore use explicit app names and exact project identity validation; never accidentally reuse the push app or a Neneka environment.
- `app/page.tsx` loads meetings and pinned announcements from Supabase; `app/public/books/page.tsx` reads public books; `app/public/connect/page.tsx` reads social links. Do not invent URLs, books, or events. Build a reviewed public-only catalog/fallback so these features remain accessible during a backend outage.
- `lib/permissions.ts` defines owner/admin/finance/moderator/teacher/member and restricted role delegation. Preserve those distinctions; Citizen is the membership identity, not a privilege.
- `supabase/rls-policies.sql` and the isolated migrations document existing policy intent; hosted rules and data were not read or changed. Firestore Security Rules must be designed and tested anew. Admin SDK calls bypass client rules; authorize every server operation explicitly.
- Existing recipient encryption/device enrollment and attachment gates remain disabled. Do not migrate to plaintext or enable those paths to simplify migration.

## Candidate target (subject to emulator acceptance)
- Retain Next.js/Vercel and Capacitor. Firebase Auth for Google and email/password; Firestore for records; FCM for opt-in notifications. No automatic Blaze upgrade, paid services or new infrastructure costs. Use external Amazon and YouTube/YouTube Music links for public media, not self-hosted media files. Defer private uploads and paid functions.
- Start with a synthetic emulator project ID `demo-kingdom-citizens-migration`; no real credentials or hosted data in local tests. Separate future hosted test project and production project explicitly from each other and from Neneka. Verify project IDs, Auth token issuer/audience, environment, origins and native package before enabling any hosted access.
- Server session design: verified Firebase ID token exchange for short-lived HttpOnly Secure session cookie with CSRF and same-origin protections, safe redirects, reauthentication/freshness for sensitive actions, revoked-session checks, logout, no-store for private responses. Verify provider-specific native production/beta callbacks, not a wildcard allowlist. Never authorize from supplied UID, editable claims or email alone.
- Firestore rules deny by default; separate private profiles, public directory-safe projection, and server-controlled roles. Permit only field-allowlisted owner updates; enforce admin delegation, deny self-promotion, document and test server checks where Admin SDK bypasses rules. Never mirror full private profile documents publicly. Use bounded queries, indexes, cursor pagination and low-read listeners.

## Proposed data groups: verify source schema before final mapping
| Existing logical data | Candidate Firestore grouping |
| --- | --- |
| Auth identities, profiles, roles | Firebase Auth and private profiles/roles keyed by preserved UID; separate opt-in directory projection |
| app_announcements, app_posts, books, social_links | published/approved public content projection; private drafts and staff-only operations |
| meetings, calendar_events, study_resources | ministry resources and gatherings, public/member visibility explicitly represented |
| study_progress, book_access, member_activity_records | private per-Citizen records; authorized staff queries only |
| prayer_requests, public_contact_messages, giving_options | visibility and purpose-specific permissions; only approved public giving links |
| app_messages, chat_messages, citizen_groups, citizen_group_members | participant-scoped groups/messages; gates remain closed until secure parity |
| notifications, user_push_tokens | owner-scoped notifications; tokens restricted to authorized server delivery |
| legacy encryption keys/envelopes, archives and attachment metadata | inventory and preserve encrypted bytes/reference mapping; no private key export, no plaintext fallback, no automatic access activation |

## Execution sequence for Codex
1. Establish emulator-only Firebase candidate configuration, pin SDK/CLI versions, deny-by-default rules and synthetic fixtures. Add a hard environment guard independent of existing push settings; CI must fail on unsafe/missing project config instead of falling back to hosted or Supabase services. Keep current runtime provider unchanged.
2. Implement Auth, SSR sessions and Citizen profile/role adapters behind the isolated gate. Test ordinary A/B/C plus owner/admin/teacher/moderator/finance, email verify/recovery, login/logout, cross-account reads/writes, privilege escalation and revoked sessions. Emulator results are not hosted OAuth/device proof.
3. Build the public content read/publish model and compact mobile presentation. Make Bookshop and YouTube Channels prominent; retain official logo, dark burgundy/black/gold, slogan, Become a Citizen and Sign In, official announcements, Bible Studies, teachings, music, gatherings, Eternal Wealth. Website can have a richer layout while the installed app uses four destinations (Home, Library, Gatherings, Account). Keep actual approved links and public-only fallback, no invented content.
4. Migrate remaining independent member functions and verify each against role matrix and synthetic fixtures. Keep messaging and attachments disabled until encryption, group authorization, revocation and hosted storage are independently accepted. No private Neneka dependencies.
5. Produce migration dry-run tooling using synthetic exports, deterministic UID/reference mapping, idempotency, exact counts/checksums, conflict reporting and no destructive writes. Firebase supports importing compatible bcrypt password hashes via Admin SDK, but do not assume actual source compatibility or access password hashes now. Verify account-linking and verified emails; if secure import cannot be proved, plan verified password reset/re-enrollment. Do not log hashes or credentials. Verify OAuth identities without unsafe email-based linking.
6. Only after owner authorizes a dedicated isolated hosted project, test actual Firebase Auth, authorized domains, Google providers, rules, access tests and native beta with synthetic accounts. Budget check free usage; no billing upgrade. Preserve current beta package and exact preview origin.
7. Plan production cutover separately: privately encrypted export/restore drill, consistent snapshot, freeze or verified delta strategy, no dual-write drift, validate counts and references including owners/roles, retain legacy read-only data as authorized, explicit owner approval, reversible routing and safe write reconciliation on rollback. No actual production export, migration, deletion, permission change, reconfiguration or billing change in this phase.

## Acceptance and reporting
- Each implementation step: tests, typecheck, lint, production-mode build and reviewable development commit. Run Auth/Firestore emulator rules tests for positive and negative authorization, direct SDK and privileged server endpoint paths, and no production network fallback. Browser and Android acceptance are distinct.
- Maintain issue #3 with exact commits, results and READY/PENDING/BLOCKED. Do not let the prior recurring Supabase development work alter the Firebase candidate branch; coordinate or pause conflicting work explicitly.
- Initial assessment status (superseded by issue #3 and the implementation documents): assessment complete for the inspected source; Firebase project ownership/identity, free-tier constraints, emulator implementation, migration tests and all hosted verification pending. No credential inspected, no environment values changed, no member data copied, no production deployment authorized.

## Official references to recheck before implementation
- https://firebase.google.com/docs/auth/admin/import-users
- https://firebase.google.com/docs/firestore/security/rules-structure
- https://firebase.google.com/docs/auth/admin/manage-cookies
- https://firebase.google.com/docs/emulator-suite
- https://firebase.google.com/pricing

## Hosted-preparation milestone

Emulator Auth, sessions, default-deny rules and the compact homepage are implemented. The next development milestone adds restrictive account controls, synthetic-only migration/rollback rehearsal, per-category public catalog pagination, and offline hosted/Android configuration validation. See `FIREBASE_HOSTED_INTEGRATION_PREPARATION.md` and issue #3 for actual verification evidence. Hosted writes and genuine provider/device acceptance still await owner-approved isolated configuration; no Production cutover is authorized.
