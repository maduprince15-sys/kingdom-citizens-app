'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import MinistryIcon, { type MinistryIconName } from './MinistryIcon'
const destinations: { href: string; label: string; icon: MinistryIconName }[] = [
  { href: '/app', label: 'Home', icon: 'home' },
  { href: '/public/books', label: 'Library', icon: 'book' },
  { href: '/public/meetings', label: 'Gatherings', icon: 'calendar' },
  { href: '/dashboard', label: 'Account', icon: 'account' },
]
export default function AppBottomNav({ items = destinations }: { items?: typeof destinations }) {
  const pathname = usePathname()
  return <nav className="kc-app-nav" aria-label="App navigation">{items.map(item => {
    const active = item.href === '/app' ? pathname === '/app' || pathname.startsWith('/app/') : pathname === item.href
    return <Link key={item.href} href={item.href} aria-current={active ? pathname === item.href ? 'page' : 'location' : undefined}><MinistryIcon name={item.icon} /><span>{item.label}</span></Link>
  })}</nav>
}
