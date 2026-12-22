const keys = [
  'version',
  'purpose',
  'projectId',
  'projectNumber',
  'authDomain',
  'webAppId',
  'previewOrigin',
  'androidPackageId',
  'billingPlan',
  'excludedProjectIds',
  'isolationReviewReference',
  'googleProviderEnabled',
  'emailPasswordEnabled',
  'hostedWritesEnabled',
]
const deny = () => {
  throw new Error(
    'Unsafe or invalid Firebase test preparation. No hosted access is permitted.'
  )
}
/** Offline review metadata only. This module has no SDK, credentials or network access. */
export function validateFirebaseHostedPreparation(input) {
  if (
    !input ||
    typeof input !== 'object' ||
    Array.isArray(input) ||
    Object.keys(input).some((key) => !keys.includes(key))
  )
    deny()
  if (
    input.version !== 1 ||
    input.purpose !== 'isolated-test' ||
    input.billingPlan !== 'SPARK' ||
    input.hostedWritesEnabled !== false ||
    input.androidPackageId !== 'com.kingdomcitizens.app.beta'
  )
    deny()
  const missing = []
  for (const key of [
    'projectId',
    'projectNumber',
    'authDomain',
    'webAppId',
    'previewOrigin',
    'isolationReviewReference',
  ]) {
    if (input[key] === null || input[key] === undefined || input[key] === '')
      missing.push(key)
    else if (
      typeof input[key] !== 'string' ||
      input[key].length > 512 ||
      /[\s\\]/.test(input[key])
    )
      deny()
  }
  if (
    input.projectId &&
    (!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(input.projectId) ||
      /(^|-)(prod|production|neneka)(-|$)/i.test(input.projectId) ||
      input.projectId.startsWith('demo-'))
  )
    deny()
  if (input.projectNumber && !/^\d{6,20}$/.test(input.projectNumber)) deny()
  if (
    input.authDomain &&
    input.authDomain !== `${input.projectId}.firebaseapp.com`
  )
    deny()
  if (
    input.webAppId &&
    !new RegExp(`^1:${input.projectNumber}:web:[a-zA-Z0-9]+$`).test(
      input.webAppId
    )
  )
    deny()
  if (
    !Array.isArray(input.excludedProjectIds) ||
    input.excludedProjectIds.some((id) => typeof id !== 'string' || !id)
  )
    deny()
  if (input.excludedProjectIds.length < 1)
    missing.push(
      'excludedProjectIds (all known other Firebase projects; private project required)'
    )
  if (input.excludedProjectIds.includes(input.projectId)) deny()
  if (input.previewOrigin) {
    let url
    try {
      url = new URL(input.previewOrigin)
    } catch {
      deny()
    }
    if (
      url.protocol !== 'https:' ||
      !/^kingdom-citizens-app-[a-z0-9-]+\.vercel\.app$/.test(url.hostname) ||
      url.username ||
      url.password ||
      url.port ||
      url.search ||
      url.hash ||
      url.pathname !== '/' ||
      input.previewOrigin !== url.origin
    )
      deny()
  }
  for (const key of ['googleProviderEnabled', 'emailPasswordEnabled']) {
    if (input[key] !== true && input[key] !== false) deny()
    if (!input[key]) missing.push(key)
  }
  return {
    status: missing.length ? 'BLOCKED' : 'READY_FOR_REVIEW',
    missing,
    hostedWritesEnabled: false,
  }
}
export function prepareFirebaseAndroidAuth(input) {
  if (validateFirebaseHostedPreparation(input).status !== 'READY_FOR_REVIEW')
    deny()
  return Object.freeze({
    packageId: input.androidPackageId,
    previewOrigin: input.previewOrigin,
    returnUrl: `${input.previewOrigin}/firebase-auth/android-return`,
    googleRedirectUri: `https://${input.authDomain}/__/auth/handler`,
    authorizedDomain: new URL(input.previewOrigin).hostname,
    enabled: false,
    requiresNativeSdkAndVerifiedAppLinks: true,
  })
}
export function isPreparedFirebaseAndroidReturn(value, packageId, input) {
  try {
    const plan = prepareFirebaseAndroidAuth(input)
    if (
      packageId !== plan.packageId ||
      typeof value !== 'string' ||
      value.length > 2048 ||
      /[\s\\%]/.test(value)
    )
      return false
    const url = new URL(value)
    return (
      value === plan.returnUrl &&
      url.origin === plan.previewOrigin &&
      !url.search &&
      !url.hash &&
      !url.username &&
      !url.password
    )
  } catch {
    return false
  }
}
