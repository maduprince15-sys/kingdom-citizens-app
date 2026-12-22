import Link from 'next/link'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { firebaseEmulatorConfig } from '../../../../lib/firebase/emulator-config'
import {
  getFirebasePublicContentPage,
  PUBLIC_KINDS,
  type PublicKind,
} from '../../../../lib/firebase/public-content'
export const dynamic = 'force-dynamic'
const labels: Record<PublicKind, string> = {
  book: 'Bookshop',
  channel: 'YouTube Channels',
  announcement: 'Official announcements',
  gathering: 'Gatherings',
  study: 'Bible Studies',
  teaching: 'Teachings',
  music: 'Music',
  giving: 'Eternal Wealth (Giving)',
}
export default async function FirebaseResourcesPage({
  params,
  searchParams,
}: {
  params: Promise<{ kind: string }>
  searchParams: Promise<{ after?: string }>
}) {
  try {
    firebaseEmulatorConfig()
  } catch {
    notFound()
  }
  if ((await headers()).get('host') !== 'localhost:3443') notFound()
  const { kind } = await params
  if (!PUBLIC_KINDS.includes(kind as PublicKind)) notFound()
  let items: Awaited<ReturnType<typeof getFirebasePublicContentPage>>['items'] =
      [],
    nextCursor: string | null = null,
    unavailable = false
  try {
    const page = await getFirebasePublicContentPage(
      kind as PublicKind,
      (
        await searchParams
      ).after
    )
    items = page.items
    nextCursor = page.nextCursor
  } catch {
    unavailable = true
  }
  return (
    <main id="app-content" className="kc-app min-h-screen px-5 py-8 text-white">
      <div className="mx-auto max-w-lg">
        <Link href="/firebase-dev/home" className="text-yellow-200">
          ← Home
        </Link>
        <h1 className="my-6 text-2xl font-semibold text-yellow-200">
          {labels[kind as PublicKind]}
        </h1>
        {nextCursor && (
          <Link
            className="mb-4 inline-block text-yellow-200 underline"
            href={`/firebase-dev/resources/${kind}?after=${encodeURIComponent(
              nextCursor
            )}`}
          >
            More resources →
          </Link>
        )}
        {items.length ? (
          <ul className="space-y-3">
            {items.map((item) => (
              <li
                key={item.id}
                className="rounded-2xl border border-yellow-200/20 bg-white/5 p-4"
              >
                <h2 className="font-semibold">{item.title}</h2>
                {item.summary && (
                  <p className="mt-2 text-sm text-white/75">{item.summary}</p>
                )}
                {item.kind === 'gathering' && (
                  <p className="mt-2 text-sm">
                    {[item.date, item.time, item.platform]
                      .filter(Boolean)
                      .join(' · ') || 'Details to be announced'}
                  </p>
                )}
                {item.url && (
                  <a
                    className="mt-3 inline-block text-yellow-200 underline"
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Open official link ↗
                  </a>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-white/70">
            {unavailable
              ? 'Resources are temporarily unavailable. Please try again.'
              : 'Official resources will appear here when published.'}
          </p>
        )}
      </div>
    </main>
  )
}
