// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
vi.mock('next/navigation', () => ({ usePathname: () => '/app' }))
import MobileHome from '../app/components/MobileHome'
import AppBottomNav from '../app/components/AppBottomNav'
const empty = { announcements: [], gatherings: [], announcementsAvailable: false, gatheringsAvailable: false }
afterEach(cleanup)
it('keeps the approved identity, membership entry and ministry resources without private tools', () => {
  render(<MobileHome content={empty} />)
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('The KingdomCitizens')
  expect(screen.getByText('Our address is in Christ.')).toBeTruthy()
  expect(screen.getByRole('img', { name: /official logo/ }).getAttribute('src')).toContain('kingdom-citizens-logo.png')
  expect(screen.getByRole('link', { name: 'Become a Citizen' }).getAttribute('href')).toBe('/register')
  expect(screen.getByRole('link', { name: 'Sign In' }).getAttribute('href')).toBe('/login')
  for (const name of ['Bible Studies', 'Teachings', 'Music', 'Eternal Wealth (Giving)']) expect(screen.getByRole('link', { name })).toBeTruthy()
  expect(screen.queryByText(/messaging|assistant|member directory/i)).toBeNull()
})
it('puts Bookshop and YouTube before announcements and avoids a second homepage menu', () => {
  render(<MobileHome content={empty} />)
  const features = screen.getByRole('region', { name: 'Bookshop and YouTube Channels' })
  expect(within(features).getAllByRole('link')).toHaveLength(2)
  expect(features.compareDocumentPosition(screen.getByRole('heading', { name: 'Official announcements' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  expect(screen.queryByRole('button', { name: /navigation/i })).toBeNull()
})
it('shows actual supplied public records, with compact schedule and no invented services', () => {
  render(<MobileHome content={{ announcementsAvailable: true, gatheringsAvailable: true, announcements: [{ id: 'synthetic', title: 'Synthetic public notice', content: 'Synthetic text for a unit test.', created_at: '2030-01-01' }], gatherings: [{ title: 'Synthetic gathering', meeting_date: '2030-01-03', meeting_time: '18:30:00', platform: 'Online' }] }} />)
  expect(screen.getByText('Synthetic public notice')).toBeTruthy()
  expect(screen.getByText('Jan 3')).toBeTruthy()
  expect(screen.getByText('18:30 · Online')).toBeTruthy()
})
it('distinguishes unavailable content from an empty published feed', () => {
  const { rerender } = render(<MobileHome content={empty} />)
  expect(screen.getByText('Check official announcements for updates.')).toBeTruthy()
  expect(screen.queryByText('No new announcements.')).toBeNull()
  rerender(<MobileHome content={{ ...empty, announcementsAvailable: true, gatheringsAvailable: true }} />)
  expect(screen.getByText('No new announcements.')).toBeTruthy()
  expect(screen.getByText('New gathering dates will be announced here.')).toBeTruthy()
})
it('provides exactly four primary destinations, keeping Account protected', () => {
  render(<AppBottomNav />)
  const links = within(screen.getByRole('navigation', { name: 'App navigation' })).getAllByRole('link')
  expect(links.map(link => [link.textContent, link.getAttribute('href')])).toEqual([['Home','/app'],['Library','/public/books'],['Gatherings','/public/meetings'],['Account','/dashboard']])
  expect(links.filter(link => link.hasAttribute('aria-current'))).toHaveLength(1)
})
