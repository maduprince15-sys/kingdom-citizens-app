import { expect, it, vi } from 'vitest'
const fs = vi.hoisted(() => ({ mkdir: vi.fn() }))
vi.mock('node:fs', () => ({
  existsSync: (path: string) => path === '.env.production.local',
  mkdirSync: fs.mkdir,
}))
import { firebaseEmulatorEnvironment } from '../scripts/firebase-emulator-environment.mjs'
it('refuses on-disk hosted configuration before creating CLI state or starting services', () => {
  expect(() => firebaseEmulatorEnvironment()).toThrow(
    'clean workspace without dotenv files'
  )
  expect(fs.mkdir).not.toHaveBeenCalled()
})
