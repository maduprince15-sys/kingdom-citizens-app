import { expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
import {
  syntheticManifest,
  syntheticChecksum,
} from '../lib/firebase/synthetic-migration'
const base = {
  format: 'kc-synthetic-v1',
  syntheticOnly: true,
  batchId: 'synthetic-migration-fixture',
  accounts: [
    {
      uid: 'synthetic-migration-fixture-member',
      email: 'synthetic-migration-fixture-member@example.invalid',
      displayName: 'Synthetic Citizen',
      role: 'member',
    },
  ],
  content: [],
}
it('preserves deterministic synthetic identity checksums across object-key order', () =>
  expect(syntheticChecksum(syntheticManifest(base))).toBe(
    syntheticChecksum(
      syntheticManifest({
        ...base,
        accounts: base.accounts.map((a) => ({
          role: a.role,
          displayName: a.displayName,
          email: a.email,
          uid: a.uid,
        })),
      })
    )
  ))
it.each([
  { syntheticOnly: false },
  { batchId: 'production' },
  { accounts: [{ ...base.accounts[0], email: 'real@example.com' }] },
  { accounts: [{ ...base.accounts[0], uid: 'real-member-identity' }] },
  { accounts: [{ ...base.accounts[0], passwordHash: 'never-import-hashes' }] },
  { accounts: [...base.accounts, ...base.accounts] },
  {
    content: [
      {
        id: base.batchId + '-book',
        kind: 'book',
        title: 'Synthetic book',
        published: true,
      },
    ],
  },
])('rejects unsafe synthetic migration input %#', (patch) =>
  expect(() => syntheticManifest({ ...base, ...patch })).toThrow()
)
