import { readFileSync } from 'node:fs'
import { validateFirebaseHostedPreparation } from './lib/firebase-hosted-preparation.mjs'
// A reviewable acceptance plan, not an execution switch. No Firebase SDK imported.
if (
  (process.argv[2] && process.argv[2] !== 'plan') ||
  process.argv.length > 4
) {
  console.error(
    'BLOCKED: Hosted test execution is not enabled. Await approved configuration and runtime integration.'
  )
  process.exitCode = 2
} else {
  try {
    const preparation = validateFirebaseHostedPreparation(
      JSON.parse(
        readFileSync(
          process.argv[3] || 'docs/firebase-hosted-test.example.json',
          'utf8'
        )
      )
    )
    console.log(
      JSON.stringify(
        {
          preparation,
          executionEnabled: false,
          scenarios: [
            {
              id: 'project-isolation',
              assert: [
                'exact project ID/number and ID-token issuer/audience',
                'Spark billing status independently verified',
                'reject Production/private project and credentials',
              ],
            },
            {
              id: 'email-registration',
              assert: [
                'synthetic A/B/C independently register',
                'email unverified cannot open session',
                'genuine dedicated inbox confirmation is single-use; expired/invalid links denied',
                'member identity only; supplied role/UID ignored',
              ],
            },
            {
              id: 'google-oauth',
              assert: [
                'real Google provider on approved domain, in external/native-supported browser',
                'Verify SDK/provider state, nonce and applicable PKCE; cancel, replay and wrong-origin denied',
                'no email-only account linking or UID replacement',
                'return to exact approved Preview, no tokens in navigation URI',
              ],
            },
            {
              id: 'recovery',
              assert: [
                'reset delivered to dedicated synthetic inbox',
                'invalid/expired/replayed reset denied',
                'old password denied, new password accepted',
                'old leases invalidated after reset/provider revocation; fresh authentication needed',
              ],
            },
            {
              id: 'sessions-and-authority',
              assert: [
                'A/B/C profile isolation',
                'secure HttpOnly cookie; CSRF and same-origin mutations',
                'logout, expiry, refresh, deactivation and roles revoke stale access',
                'Rules denial precedes provider synchronization; retry pending deactivation',
              ],
            },
            {
              id: 'catalog-and-rules',
              assert: [
                'published per-category bounded pagination',
                'drafts and private projections denied',
                'role matrix and content-kind changes protected',
                'messages, attachments, session journals and migration journals denied',
              ],
            },
            {
              id: 'android-beta',
              assert: [
                'separate beta package and stable signing fingerprint',
                'native Google SDK/server verification; no embedded Google WebView login',
                'exact App Link return, no URL token transfer',
                'restart, sign-out, session recovery and revocation on WebView',
              ],
            },
            {
              id: 'migration-rollback',
              assert: [
                'emulator synthetic rehearsal only until separately approved',
                'UID/role/reference counts and checksums',
                'conflicts refuse overwrite/deletion',
                'rollback journal and disabled-account recovery; no real records',
              ],
            },
          ],
        },
        null,
        2
      )
    )
    process.exitCode = preparation.status === 'BLOCKED' ? 2 : 0
  } catch {
    console.error(
      'BLOCKED: Invalid test preparation; no hosted requests were attempted.'
    )
    process.exitCode = 1
  }
}
