import Image from 'next/image'
import Link from 'next/link'
import { cookies, headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { firebaseEmulatorConfig } from '../../lib/firebase/emulator-config'
import {
  firebaseOwnProfile,
  verifyFirebaseSession,
  FIREBASE_SESSION_COOKIE,
  FirebaseAccessError,
} from '../../lib/firebase/session'
import FirebaseAccount from './FirebaseAccount'
export const dynamic = 'force-dynamic'
export default async function FirebaseCandidatePage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>
}) {
  try {
    firebaseEmulatorConfig()
  } catch {
    notFound()
  }
  if ((await headers()).get('host') !== 'localhost:3443') notFound()
  let citizen = null
  const cookie = (await cookies()).get(FIREBASE_SESSION_COOKIE)?.value
  if (cookie) {
    try {
      citizen = await firebaseOwnProfile(await verifyFirebaseSession(cookie))
    } catch (error) {
      if (
        !(error instanceof FirebaseAccessError) &&
        !(
          typeof error === 'object' &&
          error &&
          'code' in error &&
          String(error.code).startsWith('auth/')
        )
      ) {
        return (
          <main id="app-content" className="p-8">
            The local Firebase candidate is unavailable. Restart the emulators
            and try again.
          </main>
        )
      }
    }
  }
  return (
    <main id="app-content" className="min-h-screen bg-[radial-gradient(ellipse_at_top,#350914,#050303_65%)] px-5 py-8 text-white">
      <div className="mx-auto max-w-md rounded-3xl border border-yellow-200/20 bg-black/25 p-6">
        <header className="mb-6 flex items-center gap-3">
          <Image
            src="/kingdom-citizens-logo.png"
            alt="The Kingdom Citizens official logo"
            width={96}
            height={64}
            priority
          />
          <div>
            <h1 className="text-xl font-semibold text-yellow-200">
              The Kingdom Citizens
            </h1>
            <p className="text-sm text-white/75">Our address is in Christ.</p>
          </div>
        </header>
        <p className="mb-6 rounded-xl border border-yellow-200/15 p-3 text-xs text-white/65">
          Local Firebase candidate · Synthetic accounts only. This does not
          migrate or access existing ministry accounts.
        </p>
        <FirebaseAccount
          citizen={citizen}
          initialMode={
            (await searchParams).mode === 'register' ? 'register' : 'login'
          }
        />
        <Link
          href="/firebase-dev/home"
          className="mt-6 inline-block text-sm text-yellow-200 underline"
        >
          Explore the ministry homepage
        </Link>
      </div>
    </main>
  )
}
