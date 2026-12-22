import { NextRequest } from 'next/server'
import {
  exchangeFirebaseSession,
  verifyFirebaseSession,
  firebaseOwnProfile,
  FIREBASE_SESSION_COOKIE,
  FirebaseAccessError,
} from '../../../../lib/firebase/session'
import {
  guardFirebaseRequest,
  firebaseBody,
  firebaseReply,
  firebaseError,
  setFirebaseSession,
  firebaseNext,
} from '../../../../lib/firebase/http'
export async function POST(request: NextRequest) {
  try {
    guardFirebaseRequest(request, true)
    const body = await firebaseBody(request, ['idToken', 'next'])
    if (typeof body.idToken !== 'string' || body.idToken.length > 12000)
      throw new FirebaseAccessError(400)
    const cookie = await exchangeFirebaseSession(body.idToken)
    return setFirebaseSession(
      firebaseReply({ next: firebaseNext(body.next) }),
      cookie
    )
  } catch (error) {
    return firebaseError(error)
  }
}
export async function GET(request: NextRequest) {
  try {
    guardFirebaseRequest(request)
    return firebaseReply({
      citizen: await firebaseOwnProfile(
        await verifyFirebaseSession(
          request.cookies.get(FIREBASE_SESSION_COOKIE)?.value
        )
      ),
    })
  } catch (error) {
    return firebaseError(error)
  }
}
