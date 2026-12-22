import { NextRequest } from 'next/server'
import {
  FIREBASE_SESSION_COOKIE,
  verifyFirebaseSession,
  changeFirebaseRole,
  FirebaseAccessError,
} from '../../../../lib/firebase/session'
import {
  guardFirebaseRequest,
  firebaseBody,
  firebaseReply,
  firebaseError,
} from '../../../../lib/firebase/http'
import { ALL_ROLES, type AppRole } from '../../../../lib/permissions'
export async function POST(request: NextRequest) {
  try {
    guardFirebaseRequest(request, true)
    const body = await firebaseBody(request, ['targetUid', 'role'])
    if (
      typeof body.targetUid !== 'string' ||
      typeof body.role !== 'string' ||
      !ALL_ROLES.includes(body.role as AppRole)
    )
      throw new FirebaseAccessError(400)
    await changeFirebaseRole(
      await verifyFirebaseSession(
        request.cookies.get(FIREBASE_SESSION_COOKIE)?.value
      ),
      body.targetUid,
      body.role as AppRole
    )
    return firebaseReply({ updated: true })
  } catch (error) {
    return firebaseError(error)
  }
}
