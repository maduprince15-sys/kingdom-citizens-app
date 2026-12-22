export const FIREBASE_DEMO_PROJECT = 'demo-kingdom-citizens-migration'
export const FIREBASE_EMULATOR_APP = 'kingdom-citizens-migration-emulator'
export type FirebaseEmulatorConfig = {
  projectId: typeof FIREBASE_DEMO_PROJECT
  authHost: '127.0.0.1:9099'
  firestoreHost: '127.0.0.1:8787'
  origin: 'https://localhost:3443'
}
export function firebaseEmulatorConfig(
  env: Readonly<Record<string, string | undefined>> = process.env
): FirebaseEmulatorConfig {
  if (
    env.KC_FIREBASE_MODE !== 'emulator' ||
    env.KC_FIREBASE_PROJECT_ID !== FIREBASE_DEMO_PROJECT ||
    env.FIREBASE_AUTH_EMULATOR_HOST !== '127.0.0.1:9099' ||
    env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8787' ||
    env.KC_FIREBASE_ORIGIN !== 'https://localhost:3443' ||
    env.VERCEL ||
    env.VERCEL_ENV ||
    env.NEXT_PUBLIC_SUPABASE_URL ||
    env.GOOGLE_APPLICATION_CREDENTIALS ||
    env.FIREBASE_SERVICE_ACCOUNT_JSON ||
    env.FIREBASE_PRIVATE_KEY ||
    env.FIREBASE_CLIENT_EMAIL ||
    env.FIREBASE_PROJECT_ID ||
    (env.GCLOUD_PROJECT && env.GCLOUD_PROJECT !== FIREBASE_DEMO_PROJECT) ||
    (env.GOOGLE_CLOUD_PROJECT &&
      env.GOOGLE_CLOUD_PROJECT !== FIREBASE_DEMO_PROJECT)
  ) {
    throw new Error(
      'Firebase emulator candidate is unavailable. No hosted fallback is permitted.'
    )
  }
  return {
    projectId: FIREBASE_DEMO_PROJECT,
    authHost: '127.0.0.1:9099',
    firestoreHost: '127.0.0.1:8787',
    origin: 'https://localhost:3443',
  }
}
