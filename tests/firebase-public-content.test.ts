import { expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
import { validPublicContent } from '../lib/firebase/public-content'
const base = { kind: 'book', title: 'Synthetic fixture only', published: true }
it('accepts a safe public projection without reading a backend', () =>
  expect(
    validPublicContent({ ...base, url: 'https://www.amazon.com/' })
  ).toEqual({ ...base, url: 'https://www.amazon.com/' }))
it.each([
  { email: 'private@example.invalid' },
  { role: 'owner' },
  { kind: 'private-profile' },
  { title: '' },
  { summary: 'x'.repeat(501) },
  { published: 'true' },
  { displayOrder: -1 },
  { date: '2026-02-31' },
  { url: 'javascript:alert(1)' },
  { url: '//evil.invalid' },
  { url: 'https://user:password@example.invalid' },
  { url: 'https://127.0.0.1/resource' },
  { url: 'https://example.invalid:9999/' },
  { kind: 'channel', url: 'https://example.invalid/' },
])('rejects unsafe public content fields %#', (patch) =>
  expect(() => validPublicContent({ ...base, ...patch })).toThrow()
)
