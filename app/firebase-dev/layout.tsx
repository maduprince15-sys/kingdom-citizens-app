import type { Viewport } from 'next'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import AppBottomNav from '../components/AppBottomNav'
import { firebaseEmulatorConfig } from '../../lib/firebase/emulator-config'
export const dynamic = 'force-dynamic'
export const viewport: Viewport = {
  themeColor: '#12090b',
  viewportFit: 'cover',
}
export default async function FirebaseCandidateLayout({
  children,
}: {
  children: React.ReactNode
}) {
  try {
    firebaseEmulatorConfig()
  } catch {
    notFound()
  }
  if ((await headers()).get('host') !== 'localhost:3443') notFound()
  return (
    <div className="kc-app">
      <a className="kc-app-skip" href="#app-content">
        Skip to content
      </a>
      <div className="kc-app-frame">{children}</div>
      <AppBottomNav
        items={[
          { href: '/firebase-dev/home', label: 'Home', icon: 'home' },
          {
            href: '/firebase-dev/resources/book',
            label: 'Library',
            icon: 'book',
          },
          {
            href: '/firebase-dev/resources/gathering',
            label: 'Gatherings',
            icon: 'calendar',
          },
          { href: '/firebase-dev', label: 'Account', icon: 'account' },
        ]}
      />
    </div>
  )
}
