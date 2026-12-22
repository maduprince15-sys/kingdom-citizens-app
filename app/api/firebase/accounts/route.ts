import { NextRequest } from 'next/server'
import {
  FIREBASE_SESSION_COOKIE,
  FirebaseAccessError,
  verifyFirebaseSession,
  controlFirebaseAccount,
} from '../../../../lib/firebase/session'
import {
  guardFirebaseRequest,
  firebaseBody,
  firebaseReply,
  firebaseError,
} from '../../../../lib/firebase/http'
export async function POST(request: NextRequest) {
  try {
    guardFirebaseRequest(request, true)
    const body = await firebaseBody(request, ['targetUid', 'action'])
    if (
      typeof body.targetUid !== 'string' ||
      (body.action !== 'deactivate' && body.action !== 'revoke')
    )
      throw new FirebaseAccessError(400)
    await controlFirebaseAccount(
      await verifyFirebaseSession(
        request.cookies.get(FIREBASE_SESSION_COOKIE)?.value
      ),
      body.targetUid,
      body.action
    )
    return firebaseReply({ updated: true })
  } catch (error) {
    return firebaseError(error)
  }
}
