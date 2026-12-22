# Firebase candidate: local acceptance, no migration

Work only on `feature/kingdom-citizens-firebase-migration` (draft PR #5). The runtime Supabase provider is unchanged. No hosted Firebase project, billing, production credentials, member export, account import or cutover is configured or authorized. Keep draft PR #1 unmerged. All fixtures use `example.invalid` and a fixed `demo-kingdom-citizens-migration` project.

## Run safely

Prerequisites: Node 22+, npm, Java 21 and OpenSSL. Install the lockfile with `npm ci`. Firebase CLI 15.40.0 is pinned because CLI 16 requires Java 25; downloads of emulator binaries are required on the first run.

Use a clean shell with no hosted/Supabase credentials, project variables or Vercel environment. The launchers reject conflicting settings, use workspace-local CLI configuration/cache and bind Auth (9099), Firestore (8787) and the emulator hub to loopback. Missing application configuration fails closed; neither app nor test suite falls back to a hosted backend.

```sh
npm run test:firebase
npm test
npm run typecheck
npm run lint
npm run build
```

`test:firebase` starts and stops disposable emulators and **clears their synthetic account/database state**. Do not run it against a shared interactive emulator instance. Tests actually execute Auth SDK/server endpoint/Firestore rules flows; they do not prove hosted Google OAuth, email delivery or Android compatibility.

For the interactive candidate, run these in two terminals:

```sh
npm run firebase:emulators
npm run dev:firebase
```

Visit `https://localhost:3443/firebase-dev` locally. Its self-signed TLS certificate is disposable, stored under ignored `work/`, and never installed as a system trust root. Secure cookies remain mandatory. Do not expose this listener or forward it as a hosted preview. Use only synthetic accounts; verification/reset links come from the **local** Auth emulator output. Google sign-in uses the emulator's mock provider page, never genuine Google credentials. Vercel refuses the candidate environment and this route returns 404 there.

## Authorization and identities

The candidate preserves any existing **synthetic** Auth UID and server-owned role instead of rebuilding it on sign-in. New, email-verified identities receive only `member` (Citizen identity). An incomplete authority/profile pair fails closed for later reconciliation. This is not a real member migration: source/provider UID mapping, verified OAuth linking, password compatibility and an import/rollback drill remain separate release gates.

The named candidate Admin app is isolated from the named existing push app. Emulator processes disable hosted push. All Admin SDK paths bypass Rules and therefore independently check verified identity, account status, server-owned authority and session leases. Request-supplied UID/role and editable token role claims never establish privilege. Owner/admin delegation follows `lib/permissions.ts`; ordinary Citizens cannot mutate roles. Sensitive role changes require authentication within five minutes.

Firestore denies everything except own verified profile/authority reads, strictly allowlisted own profile changes, sanitized opted-in directory records and published public content. Client role changes, profile enumeration, other Citizens' private data, session records, unclassified data, messaging and attachments are denied. Directory/public list requests require a limit of 20 or less and the appropriate visibility constraint. Unsafe public projections fail closed. Storage is entirely denied; uploads stay disabled.

## Session policy and limitations

ID tokens are exchanged only at the fixed HTTPS localhost origin with JSON, same-origin and double-submit CSRF checks. Session and CSRF cookies use `__Host-`, HttpOnly, Secure, SameSite=Strict, Path=/ and no Domain. Private API responses use no-store. Only candidate-local redirect destinations are accepted; malformed, extra-field and oversized bodies are rejected with generic errors.

Session cookies last one hour; browser Auth credentials remain in memory and are cleared after successful exchange. Reload uses the server cookie; expiry requires sign-in again, not a localStorage refresh credential. Logout is intentionally **all candidate sessions**, not one device: a transactional authority generation/cutoff invalidates all existing cookie leases and old direct SDK tokens before refresh-token revocation. A same-second fresh login can be rejected until the next second; retry with fresh authentication. No silent insecure fallback. Old lease documents are denied to clients; local emulator shutdown disposes of fixtures. A hosted retention/TTL policy is not yet deployed.

Every server request verifies Auth revocation/account state plus current authority and lease. Privileged transactions reread lease/authority to reject stale contexts following revocation or role changes. Direct Firestore Rules use the authority's active flag/cutoff; changing Firebase Auth account status **alone** does not immediately revoke an already issued direct-SDK token. Future hosted deactivation must atomically set authority inactive/cutoff before disabling Auth; the emulator account-control endpoint now enforces this ordering; hosted activation is still blocked (see `FIREBASE_HOSTED_INTEGRATION_PREPARATION.md`). No account-deletion or key-recovery claim is made.

## Still pending before hosted acceptance

Dedicated owner-approved Firebase test project (separate from Neneka), authorized domains/provider configuration and native package/callback proof; hosted Rules/session revocation and email delivery; source identity/role mapping and synthetic import/restore drill; content publishing and remaining feature parity; security review; explicit cutover approval. No real records or credentials are needed for this emulator phase. Messaging, encryption lifecycle, private attachments and Android migration remain gated.

## Compact mobile candidate

The existing mobile presentation was reused from development commits `525c804` / `e263a84`, rather than rebuilt. `/app` remains the existing-provider preview of that concept. `/firebase-dev/home` uses the isolated Firestore public-content adapter, and its Library, Gatherings, Account and resource links stay within the candidate. The original public website is preserved. No ministry content has been imported; empty states are intentional.

`POST /api/firebase/content` accepts only validated public projection fields, with the established per-kind role permissions (including Finance for giving). It checks both the previous and proposed content kind to prevent permission changes by relabeling an existing record. Direct client publishing stays denied. No private records are spread into public content. Drafts and malformed projections are excluded, and link URLs require HTTPS with no credentials. Public category reads are capped at 20 records per page with validated document-ID cursors; the resource pages use category-scoped pagination. The compact homepage remains unchanged.

## Hosted module-load regression gate

Preview verification identified a Node runtime interop failure: Admin SDK → `jwks-rsa` used CommonJS `require('jose')`, while the hosted runtime disables `require(ESM)`. The candidate now bundles these maintained dependencies through Next.js `transpilePackages`, without downgrading libraries or changing token verification. After building, `npm run test:firebase:hosted-gate` starts the production server on loopback with `require(ESM)` disabled and no inherited credentials. It verifies three candidate pages return 404 and three Firebase API routes return a safe 503 outside the emulator environment. CI runs this separately from emulator tests. Emulator/production-gate launchers also reject dotenv files so Next.js cannot silently load hosted configuration from disk.
