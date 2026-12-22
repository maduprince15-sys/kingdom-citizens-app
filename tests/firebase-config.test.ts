import { describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
import {
  firebaseEmulatorConfig,
  FIREBASE_DEMO_PROJECT,
} from '../lib/firebase/emulator-config'
import { firebaseNext } from '../lib/firebase/http'
const safe = {
  KC_FIREBASE_MODE: 'emulator',
  KC_FIREBASE_PROJECT_ID: FIREBASE_DEMO_PROJECT,
  FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099',
  FIRESTORE_EMULATOR_HOST: '127.0.0.1:8787',
  KC_FIREBASE_ORIGIN: 'https://localhost:3443',
}
describe('Firebase migration configuration fails closed', () => {
  it('accepts only the fixed demo identity and loopback endpoints', () => {
    expect(firebaseEmulatorConfig(safe).projectId).toBe(FIREBASE_DEMO_PROJECT)
    expect(() => firebaseEmulatorConfig({})).toThrow('No hosted fallback')
  })
  it.each(Object.keys(safe))('rejects missing %s', (key) => {
    const env: Record<string, string | undefined> = { ...safe }
    delete env[key]
    expect(() => firebaseEmulatorConfig(env)).toThrow()
  })
  it.each([
    ['KC_FIREBASE_PROJECT_ID', 'neneka'],
    ['KC_FIREBASE_PROJECT_ID', 'real-production-project'],
    ['KC_FIREBASE_MODE', 'hosted'],
    ['FIREBASE_AUTH_EMULATOR_HOST', 'auth.example.invalid:9099'],
    ['FIRESTORE_EMULATOR_HOST', 'firestore.googleapis.com:443'],
    ['KC_FIREBASE_ORIGIN', 'https://example.invalid'],
    ['VERCEL', '1'],
    ['VERCEL_ENV', 'preview'],
    ['NEXT_PUBLIC_SUPABASE_URL', 'https://example.invalid'],
    ['GOOGLE_APPLICATION_CREDENTIALS', '/do-not-read.json'],
    ['FIREBASE_SERVICE_ACCOUNT_JSON', '{}'],
    ['FIREBASE_PRIVATE_KEY', 'do-not-use'],
    ['FIREBASE_CLIENT_EMAIL', 'synthetic@example.invalid'],
    ['FIREBASE_PROJECT_ID', 'another-project'],
    ['GCLOUD_PROJECT', 'another-project'],
    ['GOOGLE_CLOUD_PROJECT', 'another-project'],
  ])('rejects unsafe configuration %s', (key, value) =>
    expect(() => firebaseEmulatorConfig({ ...safe, [key]: value })).toThrow()
  )
})
describe('Firebase return destinations', () => {
  it.each([
    'https://evil.invalid',
    '//evil.invalid',
    '/firebase-dev/../login',
    '/firebase-dev/%2f%2fevil',
    '/firebase-dev/\\evil',
    '/dashboard',
    null,
  ])('rejects %s', (value) => {
    expect(firebaseNext(value)).toBe('/firebase-dev')
  })
  it('accepts a candidate-local destination', () =>
    expect(firebaseNext('/firebase-dev/home')).toBe('/firebase-dev/home'))
})
