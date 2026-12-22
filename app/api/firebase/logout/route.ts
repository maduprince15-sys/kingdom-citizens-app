import { NextRequest } from 'next/server'
import {
  FIREBASE_SESSION_COOKIE,
  verifyFirebaseSession,
  logoutFirebaseSessions,
  FirebaseAccessError,
} from '../../../../lib/firebase/session'
import {
  guardFirebaseRequest,
  firebaseBody,
  firebaseReply,
  firebaseError,
  clearFirebaseSession,
} from '../../../../lib/firebase/http'
export async function POST(request: NextRequest) {
  try {
    guardFirebaseRequest(request, true)
    await firebaseBody(request, [])
    try {
      await logoutFirebaseSessions(
        await verifyFirebaseSession(
          request.cookies.get(FIREBASE_SESSION_COOKIE)?.value
        )
      )
    } catch (error) {
      if (!(error instanceof FirebaseAccessError && error.status === 401))
        throw error
    }
    return clearFirebaseSession(firebaseReply({ signedOut: true }))
  } catch (error) {
    return clearFirebaseSession(firebaseError(error))
  }
}
