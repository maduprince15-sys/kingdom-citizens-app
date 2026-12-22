import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import MobileHome from '../../components/MobileHome'
import { firebaseEmulatorConfig } from '../../../lib/firebase/emulator-config'
import { getFirebasePublicContent } from '../../../lib/firebase/public-content'
import { firebaseHomeLinks } from '../../../lib/firebase/candidate-links'
export const dynamic = 'force-dynamic'
export default async function FirebaseMobileHomePage() {
  try {
    firebaseEmulatorConfig()
  } catch {
    notFound()
  }
  if ((await headers()).get('host') !== 'localhost:3443') notFound()
  let records: Awaited<ReturnType<typeof getFirebasePublicContent>> = [],
    available = true
  try {
    records = await getFirebasePublicContent()
  } catch {
    available = false
  }
  const content = {
    announcements: records
      .filter((item) => item.kind === 'announcement')
      .slice(0, 2)
      .map((item) => ({
        id: item.id,
        title: item.title,
        content: item.summary || '',
        created_at: '',
      })),
    gatherings: records
      .filter(
        (item) =>
          item.kind === 'gathering' &&
          (!item.date || item.date >= new Date().toISOString().slice(0, 10))
      )
      .sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'))
      .slice(0, 2)
      .map((item) => ({
        title: item.title,
        meeting_date: item.date || null,
        meeting_time: item.time || null,
        platform: item.platform || null,
      })),
    announcementsAvailable: available,
    gatheringsAvailable: available,
  }
  return <MobileHome content={content} links={firebaseHomeLinks} />
}
