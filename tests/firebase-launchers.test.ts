import { afterEach, expect, it, vi } from 'vitest'
import { firebaseEmulatorEnvironment } from '../scripts/firebase-emulator-environment.mjs'
afterEach(() => vi.unstubAllEnvs())
it.each([
  'FIREBASE_SERVICE_ACCOUNT_JSON',
  'GOOGLE_APPLICATION_CREDENTIALS',
  'FIREBASE_TOKEN',
  'NEXT_PUBLIC_SUPABASE_URL',
  'VERCEL',
  'KC_FIREBASE_PROJECT_ID',
  'FIREBASE_AUTH_EMULATOR_HOST',
  'FIRESTORE_EMULATOR_HOST',
])('refuses launcher configuration %s before starting processes', (key) => {
  vi.stubEnv(key, 'unsafe-synthetic-value')
  expect(() => firebaseEmulatorEnvironment()).toThrow(
    'Unsafe Firebase candidate environment'
  )
})
it('sets demo endpoints and workspace-local CLI configuration without secrets', () => {
  const env = firebaseEmulatorEnvironment()
  expect(env.KC_FIREBASE_PROJECT_ID).toBe('demo-kingdom-citizens-migration')
  expect(env.FIRESTORE_EMULATOR_HOST).toBe('127.0.0.1:8787')
  expect(env.XDG_CONFIG_HOME).toContain('/work/firebase-cli/config')
})
