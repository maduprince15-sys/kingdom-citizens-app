# Hosted Firebase preparation — no hosted writes authorized

The simplified homepage, official logo, ministry name and slogan remain intact. The application still uses Supabase in its existing runtime. The Firebase candidate remains emulator-only. No Firebase project, billing, provider, database rule, Android service file, Production environment or real member record is changed by this preparation.

## One consolidated configuration handoff

When ready, the owner can approve a **dedicated Firebase test project**, separate from ministry Production and Neneka. Keep the **Spark plan, billing unlinked**. No phone/SMS authentication, paid Functions, private uploads or billing upgrade is required. If the console requires billing for a proposed service, stop and leave that service disabled.

Copy `docs/firebase-hosted-test.example.json` into ignored `work/` and supply only review metadata: exact project ID/number, Firebase web app ID/auth domain, stable approved HTTPS Preview origin, all known other Firebase project IDs to exclude (private project and any existing ministry Production/FCM project), and the isolation-review reference. Do not put credentials, service-account keys, passwords or API secrets in that file, GitHub comments or chat. `READY_FOR_REVIEW` is a local schema result, **not approval, proof of project ownership, or a check of the actual billing plan**. Naming checks alone cannot prove isolation. If ministry Production still uses Supabase and has no Firebase project, record that fact in the isolation review; do not invent a Production Firebase ID just to fill the exclusion list. Verify those facts in the owner-controlled console before approving any hosted access.

Required settings for the future acceptance run: email/password and Google providers on the dedicated test project; exact approved Preview domain in Auth authorized domains; Google's registered handler `https://<test-project>.firebaseapp.com/__/auth/handler`; dedicated synthetic test inboxes and Google identities for A/B/C. Never use ministry members' accounts or rely on matching email to link identities. Configure web SDK public configuration and narrowly scoped server identity through approved private environment management later; do not download or commit an unrestricted service-account JSON. No runtime hosted adapter is enabled in this phase.

```sh
npm run firebase:hosted:check -- work/firebase-hosted-test.json
npm run firebase:hosted:plan -- plan work/firebase-hosted-test.json
```

Without configuration, both commands report **BLOCKED** (exit 2); malformed/unsafe configuration fails. The plan command has no execute mode and makes no network requests. There is no `firebase deploy`, account creation or hosted SDK fallback. After a separate approval, implement/review the hosted adapter, apply reviewed rules/indexes to the exact test project only, then execute the prepared acceptance scenarios. Preserve default denial throughout. A hosted test account creation/reset is a write and remains blocked today.

## Genuine authentication acceptance

The machine-readable plan lists eight acceptance groups. Real Google OAuth must exercise the actual provider, exact Preview domain and the Firebase SDK flow with verified state/nonce protections (and PKCE where supported); the current mocked provider test is not evidence of genuine OAuth. Include popup cancellation/blocking, stale/replayed callbacks, wrong project/issuer, unsafe return destinations, existing password-account conflicts, and UID continuity. Do not add a custom authorization-code or token broker to bypass native/provider restrictions.

Email verification and recovery must use owner-provided **synthetic dedicated inboxes**, not `example.invalid` emulator links. Verify inbox delivery, single-use/expired/invalid links, unverified login refusal, old password rejection, correct new-password login and revocation of existing sessions after password reset. Test A/B/C isolation and ordinary member authority independently. Log result IDs and redacted pass/fail evidence only, not emails, ID tokens, cookies, action links or passwords. Auth emulator OOB APIs must never appear in hosted tests.

## Deactivation, revocation and roles

`POST /api/firebase/accounts` is emulator-gated, session/CSRF/origin protected and recent-authentication restricted. Owner alone can deactivate another non-Owner; Owner or Admin can revoke eligible lower-office sessions (Admin cannot act on Admin/Owner). Self/Owner targeting is denied; ordinary logout already revokes one's own candidate sessions. No account deletion or automatic reactivation is implemented.

The database commits `active:false`, a new session generation and auth-time cutoff **before** Firebase Auth refresh-token revocation/disable. Thus provider failure leaves access denied by server authorization and direct Firestore Rules. A private latest-operation `accountOperations` record remains pending for a safe authorized retry; a revoke request cannot overwrite a pending deactivation. No paid background worker is introduced. Deactivation is intentionally restrictive and repeatable. Roles retain the existing delegation matrix; role changes now invalidate the target's old session generation/cutoff and revoke refresh tokens. Clients cannot read operation journals or supply their own authority. Imported UID mismatches fail before session enrollment.

A provider outage after a role update may require retry/fresh login; database permissions already reflect the new role. Firebase Auth and Firestore cannot form one distributed transaction. Concurrent requests authorized before a committed revocation may already have completed; subsequent sensitive transactions reread authority/lease. Hosted operational acceptance must include those races. The provider disable API **alone** is not the deactivation protocol; the authority cutoff/inactive flag must precede it.

## Android integration preparation

`prepareFirebaseAndroidAuth` provides a **disabled** plan and strict callback validation for `com.kingdomcitizens.app.beta`; the Production package is rejected. Preserve the existing beta package/logo/backup policy. The reserved App Link is the exact stable Preview origin plus `/firebase-auth/android-return`, with no token, query, fragment, credentials or custom-scheme fallback. This is a navigation contract, not an implemented token-exchange route or proof of ownership.

Use a maintained native Firebase/Google authentication integration for actual Android Google sign-in; do not send Google through an embedded WebView. A native provider result must enter the matching Firebase SDK in memory and undergo server ID-token/session verification, never URL token transfer or trust in a caller-supplied UID. Installation/configuration of the native adapter awaits the approved Firebase project, beta Android app registration and signing-certificate fingerprint. Keep `google-services.json` out of this branch until its project/package is reviewed; no private keystore or signing password is exposed. Verify App Links/assetlinks for the stable origin with the actual beta signing certificate. Per-run debug signing fingerprints are not a stable OAuth configuration.

No callback is wired into the working Supabase native return handler and no APK is replaced by this preparation. Native sign-in, WebView session persistence, reset/recovery, logout and revocation remain genuine device acceptance gates, not emulator claims.

## Synthetic migration and rollback rehearsal

`npm run test:firebase` includes the actual Auth/Firestore emulator migration drill. The importer accepts only `kc-synthetic-v1` manifests in a reserved `synthetic-migration-*` namespace, `example.invalid` emails, bounded allowlisted fields and unpublished synthetic catalog records. It rejects real-looking identities, password/hash fields, duplicate IDs and all preexisting account/document collisions. It preserves supplied UIDs, six roles and private reference mappings. Imported accounts remain **disabled/inactive**, with random unreported passwords; no automatic role activation or account linking.

The journal records exact document counts, canonical SHA-256 integrity checksums and Auth identity creation metadata. Re-running a completed unchanged manifest is idempotent. Rollback refuses modified documents/accounts and deletes only created, unchanged synthetic fixtures; the journal remains. If Auth deletion fails after document rollback, `rollback-pending-auth` can be safely retried. Authentication and database operations are not atomic: a process crash immediately after Auth creation but before journal acknowledgement can leave a disabled orphan; stop for explicit synthetic-environment reconciliation rather than guessing ownership/deleting it. Use an exclusive disposable emulator environment for the drill; Auth deletion cannot offer a cross-service compare-and-swap against concurrent privileged writers.

These functions cannot access hosted projects: every Admin call revalidates the fixed demo project and loopback endpoints. This is **not a Production import/export tool**. Real source schema mapping, password compatibility, OAuth identity linking, encrypted archive preservation and a real cutover/rollback strategy need later review and explicit migration approval. No real records or hashes are inspected or copied.

## Catalog and release gates

Announcements, books, YouTube channels, teachings, music, Bible studies, gatherings and giving use the existing typed, field-allowlisted public projection with role-checked publishing. Category-scoped reads are limited to 20 with validated document-ID cursors; drafts/private fields are excluded. The candidate resource pages use that API; the homepage concept is unchanged. The composite index is prepared in `firestore.indexes.json`, not deployed. Catalog fixtures in the migration rehearsal stay unpublished.

Messaging and private attachments remain default-denied and disabled. No E2EE or hosted session/RLS/Storage claim is made. Local regressions, emulator checks, production-mode route gates, CI and Preview evidence belong in issue #3. Production Supabase and Vercel remain untouched; PR #1 and PR #5 stay draft/unmerged.
