import { resolve } from 'node:path'
import { mkdirSync, existsSync } from 'node:fs'
export const project = 'demo-kingdom-citizens-migration'
export function assertNoFirebaseDotenvFiles() {
  const names = [
    '.env',
    '.env.local',
    '.env.production',
    '.env.production.local',
    '.env.development',
    '.env.development.local',
    '.env.test',
    '.env.test.local',
  ]
  if (names.some((name) => existsSync(name)))
    throw new Error(
      'Firebase candidate requires a clean workspace without dotenv files. No hosted fallback is permitted.'
    )
}
export function firebaseEmulatorEnvironment() {
  assertNoFirebaseDotenvFiles()
  const expected = {
    KC_FIREBASE_MODE: 'emulator',
    KC_FIREBASE_PROJECT_ID: project,
    GCLOUD_PROJECT: project,
    GOOGLE_CLOUD_PROJECT: project,
    FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099',
    FIRESTORE_EMULATOR_HOST: '127.0.0.1:8787',
    KC_FIREBASE_ORIGIN: 'https://localhost:3443',
  }
  const forbidden = [
    'VERCEL',
    'VERCEL_ENV',
    'GOOGLE_APPLICATION_CREDENTIALS',
    'FIREBASE_SERVICE_ACCOUNT_JSON',
    'FIREBASE_PRIVATE_KEY',
    'FIREBASE_CLIENT_EMAIL',
    'FIREBASE_PROJECT_ID',
    'FIREBASE_TOKEN',
    'NEXT_PUBLIC_SUPABASE_URL',
    'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
    'NEXT_PUBLIC_SUPABASE_ANON_KEY',
  ]
  if (
    forbidden.some((key) => process.env[key]) ||
    Object.entries(expected).some(
      ([key, value]) => process.env[key] && process.env[key] !== value
    )
  ) {
    throw new Error(
      'Unsafe Firebase candidate environment. Use a clean shell without hosted credentials or backend configuration.'
    )
  }
  const root = resolve('work/firebase-cli')
  mkdirSync(root, { recursive: true })
  return {
    ...process.env,
    ...expected,
    CI: 'true',
    METADATA_SERVER_DETECTION: 'none',
    XDG_CONFIG_HOME: resolve(root, 'config'),
    XDG_CACHE_HOME: resolve(root, 'cache'),
    FIREBASE_EMULATORS_PATH: resolve(root, 'emulators'),
  }
}
