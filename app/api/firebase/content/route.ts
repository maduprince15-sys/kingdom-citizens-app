import { NextRequest } from 'next/server'
import {
  firebaseBody,
  firebaseError,
  firebaseReply,
  guardFirebaseRequest,
} from '../../../../lib/firebase/http'
import {
  FIREBASE_SESSION_COOKIE,
  FirebaseAccessError,
  verifyFirebaseSession,
} from '../../../../lib/firebase/session'
import {
  publishFirebaseContent,
  getFirebasePublicContentPage,
  PUBLIC_KINDS,
  type PublicKind,
} from '../../../../lib/firebase/public-content'
export async function POST(request: NextRequest) {
  try {
    guardFirebaseRequest(request, true)
    const body = await firebaseBody(request, ['id', 'content'])
    if (typeof body.id !== 'string') throw new FirebaseAccessError(400)
    await publishFirebaseContent(
      await verifyFirebaseSession(
        request.cookies.get(FIREBASE_SESSION_COOKIE)?.value
      ),
      body.id,
      body.content
    )
    return firebaseReply({ success: true })
  } catch (error) {
    return firebaseError(error)
  }
}

export async function GET(request: NextRequest) {
  try {
    guardFirebaseRequest(request)
    const params = request.nextUrl.searchParams,
      kind = params.get('kind')
    if (
      !PUBLIC_KINDS.includes(kind as PublicKind) ||
      [...params.keys()].some((key) => !['kind', 'after'].includes(key))
    )
      throw new FirebaseAccessError(400)
    return firebaseReply(
      await getFirebasePublicContentPage(
        kind as PublicKind,
        params.get('after') ?? undefined
      )
    )
  } catch (error) {
    return firebaseError(error)
  }
}
