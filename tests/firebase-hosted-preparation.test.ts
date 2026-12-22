import { spawnSync } from 'node:child_process'
import { expect, it } from 'vitest'
import {
  validateFirebaseHostedPreparation,
  prepareFirebaseAndroidAuth,
  isPreparedFirebaseAndroidReturn,
} from '../scripts/lib/firebase-hosted-preparation.mjs'
const safe = {
  version: 1,
  purpose: 'isolated-test',
  projectId: 'synthetic-citizens-test',
  projectNumber: '123456789012',
  authDomain: 'synthetic-citizens-test.firebaseapp.com',
  webAppId: '1:123456789012:web:synthetic',
  previewOrigin: 'https://kingdom-citizens-app-synthetic.vercel.app',
  androidPackageId: 'com.kingdomcitizens.app.beta',
  billingPlan: 'SPARK',
  excludedProjectIds: [
    'synthetic-production-project',
    'synthetic-private-project',
  ],
  isolationReviewReference: 'issue-3-owner-review-fixture',
  googleProviderEnabled: true,
  emailPasswordEnabled: true,
  hostedWritesEnabled: false,
}
it('prepares review metadata and disabled Android integration without SDK or network access', () => {
  expect(validateFirebaseHostedPreparation(safe)).toMatchObject({
    status: 'READY_FOR_REVIEW',
    hostedWritesEnabled: false,
  })
  expect(prepareFirebaseAndroidAuth(safe)).toMatchObject({
    enabled: false,
    packageId: 'com.kingdomcitizens.app.beta',
    googleRedirectUri: `https://${safe.authDomain}/__/auth/handler`,
  })
})
it.each([
  { billingPlan: 'BLAZE' },
  { hostedWritesEnabled: true },
  { purpose: 'production' },
  { projectId: 'neneka-test' },
  { projectId: 'ministry-production' },
  { projectId: 'demo-kingdom-citizens-migration' },
  { authDomain: 'another-project.firebaseapp.com' },
  { projectNumber: 'not-numeric' },
  { webAppId: '1:999999999:web:wrong' },
  { previewOrigin: 'https://kingdom-citizens-app.vercel.app' },
  { previewOrigin: 'https://evil.invalid' },
  { previewOrigin: 'http://kingdom-citizens-app-synthetic.vercel.app' },
  { previewOrigin: `${safe.previewOrigin}/callback` },
  { androidPackageId: 'com.kingdomcitizens.app' },
  { excludedProjectIds: [safe.projectId, 'private-project'] },
  { private_key: 'never-accept-credentials' },
])('rejects unsafe hosted preparation %#', (patch) =>
  expect(() =>
    validateFirebaseHostedPreparation({ ...safe, ...patch })
  ).toThrow()
)
it('reports missing configuration without inventing identities', () =>
  expect(
    validateFirebaseHostedPreparation({
      ...safe,
      projectId: null,
      authDomain: null,
      webAppId: null,
      googleProviderEnabled: false,
    })
  ).toMatchObject({ status: 'BLOCKED', hostedWritesEnabled: false }))
it('accepts only the exact beta HTTPS return without credentials in the URI', () => {
  const plan = prepareFirebaseAndroidAuth(safe)
  expect(
    isPreparedFirebaseAndroidReturn(plan.returnUrl, plan.packageId, safe)
  ).toBe(true)
  for (const url of [
    plan.returnUrl + '?id_token=synthetic',
    plan.returnUrl + '#token=synthetic',
    plan.returnUrl + '/',
    plan.returnUrl.replace('https:', 'http:'),
    'kingdomcitizens://callback',
    safe.previewOrigin + '/x/../firebase-auth/android-return',
  ])
    expect(isPreparedFirebaseAndroidReturn(url, plan.packageId, safe)).toBe(
      false
    )
  expect(
    isPreparedFirebaseAndroidReturn(
      plan.returnUrl,
      'com.kingdomcitizens.app',
      safe
    )
  ).toBe(false)
})

it('keeps the checked-in hosted configuration blocked without network execution', () => {
  const result = spawnSync(
    process.execPath,
    ['scripts/check-firebase-hosted-preparation.mjs'],
    { encoding: 'utf8', timeout: 5000 }
  )
  expect(result.status).toBe(2)
  expect(JSON.parse(result.stdout)).toMatchObject({
    status: 'BLOCKED',
    hostedWritesEnabled: false,
  })
})
it('refuses a hosted execution switch before loading any project or SDK', () => {
  const result = spawnSync(
    process.execPath,
    ['scripts/prepare-firebase-hosted-tests.mjs', '--execute'],
    { encoding: 'utf8', timeout: 5000 }
  )
  expect(result.status).toBe(2)
  expect(result.stderr).toContain('Hosted test execution is not enabled')
})

it('does not require inventing a Production Firebase project when Production still uses Supabase', () => {
  expect(
    validateFirebaseHostedPreparation({
      ...safe,
      excludedProjectIds: ['synthetic-private-project'],
      isolationReviewReference: 'owner-reviewed-no-production-firebase',
    })
  ).toMatchObject({ status: 'READY_FOR_REVIEW', hostedWritesEnabled: false })
})
