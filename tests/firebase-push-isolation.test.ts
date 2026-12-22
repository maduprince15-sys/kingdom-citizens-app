import { beforeEach, afterEach, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
const sdk = vi.hoisted(() => ({
  apps: [] as { name: string; options: { projectId: string } }[],
  init: vi.fn(),
  send: vi.fn(),
}))
vi.mock('firebase-admin/app', () => ({
  getApps: () => sdk.apps,
  cert: () => ({}),
  initializeApp: sdk.init,
}))
vi.mock('firebase-admin/messaging', () => ({
  getMessaging: () => ({ send: sdk.send }),
}))
import {
  sendPushToToken,
  isFirebasePushConfigured,
} from '../lib/firebase-admin-push'
beforeEach(() => {
  vi.unstubAllEnvs()
  sdk.apps = []
  sdk.init.mockReset()
  sdk.send.mockReset()
  vi.stubEnv('KC_FIREBASE_MODE', '')
  vi.stubEnv('FIREBASE_PROJECT_ID', 'synthetic-push-project')
  vi.stubEnv(
    'FIREBASE_SERVICE_ACCOUNT_JSON',
    JSON.stringify({ project_id: 'synthetic-push-project' })
  )
})
afterEach(() => vi.unstubAllEnvs())
it('does not reuse the candidate or default app for hosted push', async () => {
  sdk.apps = [
    {
      name: 'kingdom-citizens-migration-emulator',
      options: { projectId: 'demo-kingdom-citizens-migration' },
    },
  ]
  await sendPushToToken({
    token: 'synthetic',
    title: 'Synthetic',
    body: 'Synthetic',
  })
  expect(sdk.init).toHaveBeenCalledWith(
    expect.objectContaining({ projectId: 'synthetic-push-project' }),
    'kingdom-citizens-push'
  )
})
it('rejects an existing named app with a different project', async () => {
  sdk.apps = [
    {
      name: 'kingdom-citizens-push',
      options: { projectId: 'another-project' },
    },
  ]
  await expect(
    sendPushToToken({
      token: 'synthetic',
      title: 'Synthetic',
      body: 'Synthetic',
    })
  ).rejects.toThrow('identity mismatch')
  expect(sdk.send).not.toHaveBeenCalled()
})
it('rejects conflicting explicit project identity', async () => {
  vi.stubEnv('FIREBASE_PROJECT_ID', 'another-project')
  await expect(
    sendPushToToken({
      token: 'synthetic',
      title: 'Synthetic',
      body: 'Synthetic',
    })
  ).rejects.toThrow('identity mismatch')
})
it('never sends hosted notifications in an emulator process', async () => {
  vi.stubEnv('KC_FIREBASE_MODE', 'emulator')
  expect(isFirebasePushConfigured()).toBe(false)
  await expect(
    sendPushToToken({
      token: 'synthetic',
      title: 'Synthetic',
      body: 'Synthetic',
    })
  ).rejects.toThrow('not configured')
  expect(sdk.send).not.toHaveBeenCalled()
})
