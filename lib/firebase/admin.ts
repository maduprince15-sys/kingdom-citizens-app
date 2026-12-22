import 'server-only'
import { getApps, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore } from 'firebase-admin/firestore'
import {
  firebaseEmulatorConfig,
  FIREBASE_EMULATOR_APP,
} from './emulator-config'
export function firebaseEmulatorAdmin() {
  const config = firebaseEmulatorConfig()
  let app = getApps().find((item) => item.name === FIREBASE_EMULATOR_APP)
  if (app && app.options.projectId !== config.projectId)
    throw new Error('Firebase app identity mismatch.')
  if (!app)
    app = initializeApp({ projectId: config.projectId }, FIREBASE_EMULATOR_APP)
  return { auth: getAuth(app), db: getFirestore(app), config }
}
