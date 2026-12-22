'use client'
import { useState, type FormEvent } from 'react'
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth'
import { firebaseEmulatorBrowserAuth } from '../../lib/firebase/client'
import type { AppRole } from '../../lib/permissions'
type Citizen = {
  uid: string
  displayName: string
  email: string
  bio: string
  role: AppRole
}
async function post(path: string, body: Record<string, unknown>) {
  const csrfResponse = await fetch('/api/firebase/csrf', {
    cache: 'no-store',
    credentials: 'same-origin',
  })
  if (!csrfResponse.ok) throw new Error('Unavailable')
  const { csrf } = await csrfResponse.json()
  const response = await fetch(`/api/firebase/${path}`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', 'X-KC-CSRF': csrf },
    body: JSON.stringify(body),
  })
  if (!response.ok) throw new Error('Request denied')
  return response.json()
}
export default function FirebaseAccount({
  citizen,
  initialMode = 'login',
}: {
  citizen: Citizen | null
  initialMode?: 'login' | 'register'
}) {
  const [mode, setMode] = useState<'login' | 'register' | 'recover'>(
    initialMode
  )
  const [email, setEmail] = useState(''),
    [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false),
    [notice, setNotice] = useState('')
  async function run(action: () => Promise<void>) {
    setBusy(true)
    setNotice('')
    try {
      await action()
    } catch {
      setNotice(
        'Unable to complete this request. Check your details and emulator availability, then try again.'
      )
    } finally {
      setPassword('')
      setBusy(false)
    }
  }
  async function finishLogin(user: import('firebase/auth').User) {
    if (!user.emailVerified) {
      await sendEmailVerification(user)
      setNotice(
        'Confirm your synthetic email using the local emulator verification link, then sign in again.'
      )
      await signOut(await firebaseEmulatorBrowserAuth())
      return
    }
    await post('session', { idToken: await user.getIdToken(true) })
    await signOut(await firebaseEmulatorBrowserAuth()) // Keep browser credentials in memory only; server cookie persists.
    window.location.assign('/firebase-dev')
  }
  function submit(event: FormEvent) {
    event.preventDefault()
    void run(async () => {
      const auth = await firebaseEmulatorBrowserAuth()
      if (mode === 'recover') {
        await sendPasswordResetEmail(auth, email)
        setNotice(
          'If this synthetic account exists, its reset link is available in the local Auth emulator output.'
        )
      } else if (mode === 'register') {
        const result = await createUserWithEmailAndPassword(
          auth,
          email,
          password
        )
        await finishLogin(result.user)
      } else {
        const result = await signInWithEmailAndPassword(auth, email, password)
        await finishLogin(result.user)
      }
    })
  }
  if (citizen)
    return (
      <section className="space-y-4" aria-label="My Citizenship Profile">
        <h2 className="text-xl font-semibold text-yellow-200">
          Welcome, Citizen
          {citizen.displayName === 'Citizen' ? '' : ` ${citizen.displayName}`}
        </h2>
        <dl>
          <dt>My Citizenship Profile</dt>
          <dd className="text-sm text-white/75">{citizen.email}</dd>
          <dt className="mt-3">Role</dt>
          <dd className="capitalize">{citizen.role}</dd>
        </dl>
        <p className="text-sm text-white/65">
          Messaging and private attachments remain disabled.
        </p>
        <button
          disabled={busy}
          className="rounded-xl border border-yellow-200/30 px-4 py-3 disabled:opacity-50"
          onClick={() =>
            void run(async () => {
              await post('logout', {})
              await signOut(await firebaseEmulatorBrowserAuth())
              window.location.assign('/firebase-dev')
            })
          }
        >
          Sign Out of All Candidate Sessions
        </button>
        <p role="status">{notice}</p>
      </section>
    )
  return (
    <section>
      <h2 className="text-xl font-semibold text-yellow-200">
        {mode === 'register'
          ? 'Become a Citizen'
          : mode === 'recover'
          ? 'Recover your account'
          : 'Already a Citizen? Sign In'}
      </h2>
      <form onSubmit={submit} className="mt-5 space-y-4">
        <label className="block">
          Email
          <input
            className="mt-1 block w-full rounded-xl border border-yellow-200/25 bg-black/40 p-3"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        {mode !== 'recover' && (
          <label className="block">
            Password
            <input
              className="mt-1 block w-full rounded-xl border border-yellow-200/25 bg-black/40 p-3"
              type="password"
              autoComplete={
                mode === 'register' ? 'new-password' : 'current-password'
              }
              required
              minLength={mode === 'register' ? 12 : 1}
              maxLength={128}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
        )}
        <button
          disabled={busy}
          className="w-full rounded-xl bg-yellow-200 px-4 py-3 font-semibold text-[#26050d] disabled:opacity-50"
        >
          {busy
            ? 'Please wait…'
            : mode === 'register'
            ? 'Become a Citizen'
            : mode === 'recover'
            ? 'Send recovery link'
            : 'Sign In'}
        </button>
      </form>
      <div className="mt-4 flex flex-wrap gap-4 text-sm text-yellow-100">
        <button
          disabled={busy}
          onClick={() => {
            setMode(mode === 'register' ? 'login' : 'register')
            setNotice('')
          }}
        >
          {mode === 'register'
            ? 'Already a Citizen? Sign In'
            : 'Become a Citizen'}
        </button>
        <button
          disabled={busy}
          onClick={() => {
            setMode(mode === 'recover' ? 'login' : 'recover')
            setNotice('')
          }}
        >
          {mode === 'recover' ? 'Back to Sign In' : 'Forgot password?'}
        </button>
      </div>
      <button
        disabled={busy}
        className="mt-5 w-full rounded-xl border border-yellow-200/25 p-3 disabled:opacity-50"
        onClick={() =>
          void run(async () => {
            const result = await signInWithPopup(
              await firebaseEmulatorBrowserAuth(),
              new GoogleAuthProvider()
            )
            await finishLogin(result.user)
          })
        }
      >
        Google Sign In (emulator only)
      </button>
      <p role="status" className="mt-4 text-sm text-yellow-100">
        {notice}
      </p>
    </section>
  )
}
