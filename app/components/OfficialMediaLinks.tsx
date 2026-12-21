import Link from 'next/link'
import MinistryIcon from './MinistryIcon'
import { getOfficialMediaLinks } from '../../lib/public/official-links'
export default async function OfficialMediaLinks({ kind }: { kind: 'channels' | 'music' }) {
  const { links, available } = await getOfficialMediaLinks(kind)
  const title = kind === 'channels' ? 'YouTube Channels' : 'Music'
  return <main className="kc-app-directory" id="app-content">
    <h1>{title}</h1>
    <p>{kind === 'channels' ? 'Watch and listen through our official ministry channels.' : 'Music and worship from our official ministry links.'}</p>
    {links.length ? <ul>{links.map(link => <li key={link.id}><a href={link.url} target="_blank" rel="noopener noreferrer"><span>{link.name}</span><MinistryIcon name="arrow" className="kc-app-outbound" /></a></li>)}</ul> : <p>{available ? 'No published links to show yet.' : 'Official links are unavailable right now. Please try again later.'}</p>}
    <footer className="kc-app-footer"><Link href="/connect">All official ministry links <MinistryIcon name="arrow" className="kc-app-outbound" /></Link></footer>
  </main>
}
