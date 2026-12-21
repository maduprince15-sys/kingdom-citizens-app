import type { Viewport } from 'next'
import AppBottomNav from '../components/AppBottomNav'
// Official notices and schedules must remain live, not build-time snapshots.
export const dynamic = 'force-dynamic'
export const viewport: Viewport = { themeColor: '#12090b', viewportFit: 'cover' }
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <div className="kc-app"><a className="kc-app-skip" href="#app-content">Skip to content</a><div className="kc-app-frame">{children}</div><AppBottomNav /></div>
}
