import Link from 'next/link'
import Image from 'next/image'
import MinistryIcon, { type MinistryIconName } from './MinistryIcon'
import { gatheringDate, gatheringTime, type MobileHomeContent } from '../../lib/public/mobile-home'
const resources: { href: string; label: string; detail?: string; icon: MinistryIconName }[] = [
  { href: '/study', label: 'Bible Studies', icon: 'study' },
  { href: '/public/posts', label: 'Teachings', icon: 'teaching' },
  { href: '/app/music', label: 'Music', icon: 'music' },
  { href: '/public/giving', label: 'Eternal Wealth', detail: 'Giving', icon: 'heart' },
]
export default function MobileHome({ content, links = {} }: { content: MobileHomeContent; links?: Readonly<Record<string, string>> }) {
  const href = (path: string) => links[path] || path
  return <main className="kc-app-home" id="app-content">
    <header className="kc-app-identity">
      <Image src="/kingdom-citizens-logo.png" alt="The Kingdom Citizens official logo" width={1536} height={1024} priority sizes="128px" className="kc-app-logo" />
      <div><h1>The Kingdom<br />Citizens</h1><p>Our address is in Christ.</p></div>
    </header>
    <div className="kc-app-auth">
      <Link href={href('/register')} className="kc-app-join">Become a Citizen</Link>
      <Link href={href('/login')} className="kc-app-signin">Sign In</Link>
    </div>
    <section aria-label="Bookshop and YouTube Channels" className="kc-app-featured">
      <Link href={href('/public/books')} className="kc-app-feature kc-app-books"><MinistryIcon name="book" /><span>Bookshop</span><small>Explore books <MinistryIcon name="arrow" className="kc-app-outbound" /></small></Link>
      <Link href={href('/app/channels')} className="kc-app-feature kc-app-youtube"><MinistryIcon name="play" /><span>YouTube<br />Channels</span><small>Watch &amp; listen <MinistryIcon name="arrow" className="kc-app-outbound" /></small></Link>
    </section>
    <section className="kc-app-section" aria-labelledby="app-announcements">
      <div className="kc-app-section-heading"><h2 id="app-announcements">Official announcements</h2><Link href={href('/public/announcements')} aria-label="View all official announcements">View all <MinistryIcon name="arrow" className="kc-app-outbound" /></Link></div>
      {content.announcements.length ? <ul className="kc-app-notices">{content.announcements.map(item => <li key={item.id}><Link href={href('/public/announcements')}><span className="kc-app-notice-dot" aria-hidden="true" /><span><strong>{item.title}</strong><span className="kc-app-excerpt">{item.content}</span></span><MinistryIcon name="arrow" /></Link></li>)}</ul> : <p className="kc-app-empty">{content.announcementsAvailable ? 'No new announcements.' : 'Check official announcements for updates.'}</p>}
    </section>
    <section aria-labelledby="app-explore" className="kc-app-section">
      <h2 id="app-explore">Grow in Christ</h2>
      <div className="kc-app-resources">{resources.map(item => <Link key={item.href} href={href(item.href)} aria-label={item.detail ? `${item.label} (${item.detail})` : undefined}><MinistryIcon name={item.icon} /><span>{item.label}{item.detail && <small>{item.detail}</small>}</span><span className="kc-app-chevron" aria-hidden="true">›</span></Link>)}</div>
    </section>
    <section className="kc-app-section" aria-labelledby="app-gatherings">
      <div className="kc-app-section-heading"><h2 id="app-gatherings">Gatherings</h2><Link href={href('/public/meetings')} aria-label="View all gatherings">Schedule <MinistryIcon name="arrow" className="kc-app-outbound" /></Link></div>
      {content.gatherings.length ? <ul className="kc-app-gatherings">{content.gatherings.map((item, index) => <li key={`${item.title}-${index}`}><Link href={href('/public/meetings')}><span className="kc-app-date">{gatheringDate(item.meeting_date)}</span><span><strong>{item.title}</strong><small>{[gatheringTime(item.meeting_time), item.platform].filter(Boolean).join(' · ') || 'Details to be announced'}</small></span><span aria-hidden="true">›</span></Link></li>)}</ul> : <p className="kc-app-empty">{content.gatheringsAvailable ? 'New gathering dates will be announced here.' : 'See the gathering schedule for current details.'}</p>}
    </section>
    <footer className="kc-app-footer"><Link href={href('/?view=website')}>Visit the public website <MinistryIcon name="arrow" className="kc-app-outbound" /></Link></footer>
  </main>
}
