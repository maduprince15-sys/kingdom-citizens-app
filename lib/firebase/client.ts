'use client'
import { getApps, initializeApp } from 'firebase/app'
import {
  connectAuthEmulator,
  initializeAuth,
  browserPopupRedirectResolver,
  type Auth,
  inMemoryPersistence,
} from 'firebase/auth'
import { FIREBASE_DEMO_PROJECT, FIREBASE_EMULATOR_APP } from './emulator-config'
let ready: Promise<Auth> | undefined
/** This candidate cannot initialize on a hosted or differently addressed origin. */
export function firebaseEmulatorBrowserAuth() {
  if (
    typeof window === 'undefined' ||
    window.location.origin !== 'https://localhost:3443'
  ) {
    throw new Error('Local Firebase candidate only.')
  }
  if (!ready)
    ready = (async () => {
      const name = `${FIREBASE_EMULATOR_APP}-browser`
      let app = getApps().find((item) => item.name === name)
      if (app && app.options.projectId !== FIREBASE_DEMO_PROJECT)
        throw new Error('Firebase app identity mismatch.')
      if (!app)
        app = initializeApp(
          {
            projectId: FIREBASE_DEMO_PROJECT,
            apiKey: 'demo-key-not-a-credential',
            authDomain: 'localhost',
          },
          name
        )
      const auth = initializeAuth(app, {
        persistence: inMemoryPersistence,
        popupRedirectResolver: browserPopupRedirectResolver,
      })
      if (!auth.emulatorConfig)
        connectAuthEmulator(auth, 'http://127.0.0.1:9099', {
          disableWarnings: true,
        })
      return auth
    })()
  return ready
}
