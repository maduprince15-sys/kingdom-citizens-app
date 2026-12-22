import { NextRequest } from 'next/server'
import {
  guardFirebaseRequest,
  newFirebaseCsrf,
  firebaseError,
} from '../../../../lib/firebase/http'
export async function GET(request: NextRequest) {
  try {
    guardFirebaseRequest(request)
    return newFirebaseCsrf()
  } catch (error) {
    return firebaseError(error)
  }
}
