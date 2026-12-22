import { beforeEach, afterEach, expect, it, vi } from 'vitest'
const sdk = vi.hoisted(() => ({
  apps: [] as { name: string; options: { projectId: string } }[],
  auth: { emulatorConfig: null },
  initApp: vi.fn(),
  initAuth: vi.fn(),
  connect: vi.fn(),
  memory: { type: 'NONE' },
  resolver: {},
}))
vi.mock('firebase/app', () => ({
  getApps: () => sdk.apps,
  initializeApp: sdk.initApp,
}))
vi.mock('firebase/auth', () => ({
  initializeAuth: sdk.initAuth,
  inMemoryPersistence: sdk.memory,
  browserPopupRedirectResolver: sdk.resolver,
  connectAuthEmulator: sdk.connect,
}))
beforeEach(() => {
  vi.resetModules()
  sdk.apps = []
  sdk.initApp.mockReset()
  sdk.initAuth.mockReset()
  sdk.connect.mockReset()
  sdk.initApp.mockReturnValue({})
  sdk.initAuth.mockReturnValue(sdk.auth)
  vi.stubGlobal('window', { location: { origin: 'https://localhost:3443' } })
})
afterEach(() => vi.unstubAllGlobals())
it('initializes only named demo Auth with in-memory credentials from the outset', async () => {
  const { firebaseEmulatorBrowserAuth } = await import('../lib/firebase/client')
  await firebaseEmulatorBrowserAuth()
  await firebaseEmulatorBrowserAuth()
  expect(sdk.initApp).toHaveBeenCalledWith(
    expect.objectContaining({ projectId: 'demo-kingdom-citizens-migration' }),
    'kingdom-citizens-migration-emulator-browser'
  )
  expect(sdk.initAuth).toHaveBeenCalledWith(
    {},
    { persistence: sdk.memory, popupRedirectResolver: sdk.resolver }
  )
  expect(sdk.initAuth).toHaveBeenCalledTimes(1)
  expect(sdk.connect).toHaveBeenCalledWith(sdk.auth, 'http://127.0.0.1:9099', {
    disableWarnings: true,
  })
})
it.each(['https://preview.example.invalid', 'http://localhost:3443'])(
  'rejects origin %s before SDK initialization',
  async (origin) => {
    vi.stubGlobal('window', { location: { origin } })
    const { firebaseEmulatorBrowserAuth } = await import(
      '../lib/firebase/client'
    )
    expect(() => firebaseEmulatorBrowserAuth()).toThrow(
      'Local Firebase candidate only'
    )
    expect(sdk.initApp).not.toHaveBeenCalled()
  }
)
it('rejects a matching app name with an unexpected project', async () => {
  sdk.apps = [
    {
      name: 'kingdom-citizens-migration-emulator-browser',
      options: { projectId: 'another-project' },
    },
  ]
  const { firebaseEmulatorBrowserAuth } = await import('../lib/firebase/client')
  await expect(firebaseEmulatorBrowserAuth()).rejects.toThrow(
    'identity mismatch'
  )
  expect(sdk.initAuth).not.toHaveBeenCalled()
})
