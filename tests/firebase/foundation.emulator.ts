import { beforeAll, afterAll, beforeEach, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  collection,
  query,
  where,
  limit,
  getDocs,
  serverTimestamp,
} from 'firebase/firestore'
import { initializeApp, deleteApp } from 'firebase/app'
import {
  getAuth,
  connectAuthEmulator,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  applyActionCode,
  sendPasswordResetEmail,
  confirmPasswordReset,
  signOut,
  GoogleAuthProvider,
  signInWithCredential,
} from 'firebase/auth'
import { readFileSync } from 'node:fs'
import { NextRequest } from 'next/server'
import {
  firebaseEmulatorConfig,
  FIREBASE_DEMO_PROJECT,
} from '../../lib/firebase/emulator-config'
import { firebaseEmulatorAdmin } from '../../lib/firebase/admin'
import {
  exchangeFirebaseSession,
  verifyFirebaseSession,
  firebaseOwnProfile,
  logoutFirebaseSessions,
  changeFirebaseRole,
  sessionHash,
  FIREBASE_SESSION_COOKIE,
  FIREBASE_CSRF_COOKIE,
} from '../../lib/firebase/session'
import {
  POST as exchange,
  GET as sessionGet,
} from '../../app/api/firebase/session/route'
import { POST as rolesPost } from '../../app/api/firebase/roles/route'
import { GET as csrfGet } from '../../app/api/firebase/csrf/route'
import { ALL_ROLES } from '../../lib/permissions'
const A = 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',
  B = 'bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb',
  C = 'cccccccc-cccc-4ccc-cccc-cccccccccccc'
const password = 'Synthetic-Emulator-Only-927!'
let rules: RulesTestEnvironment
const apps: ReturnType<typeof initializeApp>[] = []
const clients: Record<string, ReturnType<typeof getAuth>> = {}
const tokens: Record<string, string> = {}
const { projectId } = firebaseEmulatorConfig()
const admin = firebaseEmulatorAdmin()
function identity(uid: string) {
  return {
    uid,
    role: 'member',
    active: true,
    sessionGeneration: 0,
    revokedBefore: 0,
  }
}
function profile(uid: string) {
  return {
    uid,
    email: `${uid}@example.invalid`,
    displayName: 'Synthetic Citizen',
    bio: '',
    createdAt: new Date(),
    updatedAt: new Date(),
  }
}
function request(
  path: string,
  body?: Record<string, unknown>,
  cookie = '',
  csrf = 'a'.repeat(43),
  origin = 'https://localhost:3443'
) {
  return new NextRequest(`https://localhost:3443/api/firebase/${path}`, {
    method: body ? 'POST' : 'GET',
    headers: {
      Origin: origin,
      'Content-Type': 'application/json',
      'X-KC-CSRF': csrf,
      Cookie: `${FIREBASE_CSRF_COOKIE}=${csrf}; ${FIREBASE_SESSION_COOKIE}=${cookie}`,
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
}
async function client(uid: string) {
  if (clients[uid]) return clients[uid]
  const app = initializeApp(
    { projectId, apiKey: 'demo-key-not-a-credential', authDomain: 'localhost' },
    `synthetic-${uid}-${apps.length}`
  )
  apps.push(app)
  const auth = getAuth(app)
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  clients[uid] = auth
  return auth
}
async function idToken(uid: string) {
  const auth = await client(uid)
  return (
    await signInWithEmailAndPassword(auth, `${uid}@example.invalid`, password)
  ).user.getIdToken()
}
function db(uid: string, role = 'member') {
  return rules
    .authenticatedContext(uid, {
      email_verified: true,
      auth_time: Math.floor(Date.now() / 1000),
      role,
      firebase: { sign_in_provider: 'password' },
    })
    .firestore()
}
beforeAll(async () => {
  rules = await initializeTestEnvironment({
    projectId,
    firestore: {
      host: '127.0.0.1',
      port: 8787,
      rules: readFileSync('firestore.rules', 'utf8'),
    },
  })
  await fetch(
    `http://127.0.0.1:9099/emulator/v1/projects/${projectId}/accounts`,
    { method: 'DELETE' }
  )
  for (const uid of [A, B, C, ...ALL_ROLES.map((role) => `synthetic-${role}`)])
    await admin.auth.createUser({
      uid,
      email: `${uid}@example.invalid`,
      password,
      emailVerified: true,
      displayName: 'Synthetic Citizen',
    })
  for (const uid of [A, B, C, ...ALL_ROLES.map((role) => `synthetic-${role}`)])
    tokens[uid] = await idToken(uid)
}, 30000)
beforeEach(async () => {
  await rules.clearFirestore()
  for (const uid of [
    A,
    B,
    C,
    ...ALL_ROLES.map((role) => `synthetic-${role}`),
  ]) {
    const role = uid.startsWith('synthetic-')
      ? uid.slice('synthetic-'.length)
      : 'member'
    await admin.db.doc(`citizens/${uid}`).set({ ...identity(uid), role })
    await admin.db.doc(`profiles/${uid}`).set(profile(uid))
  }
})
afterAll(async () => {
  for (const app of apps) await deleteApp(app)
  await rules?.cleanup()
})
it('uses only the explicitly named synthetic project and Admin app', () => {
  expect(projectId).toBe(FIREBASE_DEMO_PROJECT)
  expect(admin.auth.app.name).toBe('kingdom-citizens-migration-emulator')
})
it('registers a synthetic Citizen, verifies email and creates default member authority', async () => {
  const auth = await client('registration')
  const created = await createUserWithEmailAndPassword(
    auth,
    'new-synthetic-citizen@example.invalid',
    password
  )
  await expect(
    exchangeFirebaseSession(await created.user.getIdToken())
  ).rejects.toThrow()
  await sendEmailVerification(created.user)
  const codes = await (
    await fetch(
      `http://127.0.0.1:9099/emulator/v1/projects/${projectId}/oobCodes`
    )
  ).json()
  const code = codes.oobCodes.find(
    (item: { email: string; requestType: string }) =>
      item.email === 'new-synthetic-citizen@example.invalid' &&
      item.requestType === 'VERIFY_EMAIL'
  )
  expect(Boolean(code)).toBe(true)
  await applyActionCode(auth, code.oobCode)
  await created.user.reload()
  const token = await created.user.getIdToken(true),
    cookie = await exchangeFirebaseSession(token),
    context = await verifyFirebaseSession(cookie)
  expect((await firebaseOwnProfile(context)).role).toBe('member')
  expect(context.uid).toBe(created.user.uid)
})
it('supports synthetic password recovery without calling a hosted inbox', async () => {
  const auth = await client('recovery')
  await sendPasswordResetEmail(auth, `${C}@example.invalid`)
  const codes = await (
    await fetch(
      `http://127.0.0.1:9099/emulator/v1/projects/${projectId}/oobCodes`
    )
  ).json()
  const code = codes.oobCodes.find(
    (item: { email: string; requestType: string }) =>
      item.email === `${C}@example.invalid` &&
      item.requestType === 'PASSWORD_RESET'
  )
  await confirmPasswordReset(auth, code.oobCode, 'Synthetic-Recovered-928!')
  expect(
    (
      await signInWithEmailAndPassword(
        auth,
        `${C}@example.invalid`,
        'Synthetic-Recovered-928!'
      )
    ).user.uid
  ).toBe(C)
  await admin.auth.updateUser(C, { password })
})
it.each(ALL_ROLES)(
  'preserves imported synthetic UID and %s role on reauthentication',
  async (role) => {
    const uid = `synthetic-${role}`,
      cookie = await exchangeFirebaseSession(tokens[uid]),
      context = await verifyFirebaseSession(cookie)
    expect(context.uid).toBe(uid)
    expect(context.role).toBe(role)
    expect(
      (await admin.db.doc(`profiles/${uid}`).get()).data()?.displayName
    ).toBe('Synthetic Citizen')
  }
)
it('issues no-store HttpOnly Secure SameSite session and CSRF cookies', async () => {
  const csrf = await csrfGet(request('csrf'))
  expect(csrf.headers.get('set-cookie')).toContain('HttpOnly')
  expect(csrf.headers.get('set-cookie')).toContain('Secure')
  const response = await exchange(
    request('session', { idToken: tokens[A], next: 'https://evil.invalid' })
  )
  expect(response.status).toBe(200)
  const cookie = response.headers.get('set-cookie') || ''
  expect(cookie).toContain('Secure')
  expect(cookie).toContain('HttpOnly')
  expect(cookie.toLowerCase()).toContain('samesite=strict')
  expect(cookie).not.toContain('Domain=')
  expect((await response.json()).next).toBe('/firebase-dev')
  expect(response.headers.get('cache-control')).toContain('no-store')
})
it('persists a verified server session across independent requests', async () => {
  const cookie = await exchangeFirebaseSession(tokens[A])
  expect((await sessionGet(request('session', undefined, cookie))).status).toBe(
    200
  )
  expect((await sessionGet(request('session', undefined, cookie))).status).toBe(
    200
  )
})
it('rejects cross-origin, missing CSRF, oversized and supplied identity/role payloads', async () => {
  expect(
    (
      await exchange(
        request(
          'session',
          { idToken: tokens[A] },
          '',
          'a'.repeat(43),
          'https://evil.invalid'
        )
      )
    ).status
  ).toBe(403)
  const missing = request('session', { idToken: tokens[A] })
  missing.headers.delete('X-KC-CSRF')
  expect((await exchange(missing)).status).toBe(403)
  expect(
    (await exchange(request('session', { idToken: 'x'.repeat(17000) }))).status
  ).toBe(413)
  expect(
    (
      await exchange(
        request('session', { idToken: tokens[A], uid: B, role: 'owner' })
      )
    ).status
  ).toBe(400)
})
it('rejects missing and tampered session cookies without returning database errors', async () => {
  expect((await sessionGet(request('session'))).status).toBe(401)
  const cookie = await exchangeFirebaseSession(tokens[A])
  const bad = await sessionGet(request('session', undefined, cookie + 'x'))
  expect(bad.status).toBe(401)
  expect((await bad.json()).error).toBe('Firebase candidate request denied.')
})
it('separates concurrent A and B sessions without cross-account profiles', async () => {
  const a = await verifyFirebaseSession(
      await exchangeFirebaseSession(tokens[A])
    ),
    b = await verifyFirebaseSession(await exchangeFirebaseSession(tokens[B]))
  expect((await firebaseOwnProfile(a)).uid).toBe(A)
  expect((await firebaseOwnProfile(b)).uid).toBe(B)
  expect(a.sid).not.toBe(b.sid)
})
it('logout immediately rejects existing cookies and stale ID tokens including same-second tokens', async () => {
  const token = await idToken(A),
    first = await exchangeFirebaseSession(token),
    second = await exchangeFirebaseSession(token)
  const context = await verifyFirebaseSession(first)
  await logoutFirebaseSessions(context)
  await expect(verifyFirebaseSession(first)).rejects.toThrow()
  await expect(verifyFirebaseSession(second)).rejects.toThrow()
  await expect(exchangeFirebaseSession(token)).rejects.toThrow()
  await signOut(await client(A))
})
it('checks server lease expiry and account state on every request', async () => {
  const cookie = await exchangeFirebaseSession(tokens[B])
  await admin.db
    .doc(`sessions/${sessionHash(cookie)}`)
    .update({ expiresAt: new Date(0) })
  await expect(verifyFirebaseSession(cookie)).rejects.toThrow()
})
it.each(['member', 'finance', 'teacher', 'moderator'])(
  '%s cannot mutate roles through privileged Admin endpoints',
  async (role) => {
    const cookie = await exchangeFirebaseSession(tokens[`synthetic-${role}`])
    const response = await rolesPost(
      request('roles', { targetUid: B, role: 'admin' }, cookie)
    )
    expect(response.status).toBe(403)
  }
)
it('preserves owner/admin delegation boundaries and prevents self/owner promotion', async () => {
  const owner = await verifyFirebaseSession(
      await exchangeFirebaseSession(tokens['synthetic-owner'])
    ),
    adminContext = await verifyFirebaseSession(
      await exchangeFirebaseSession(tokens['synthetic-admin'])
    )
  await changeFirebaseRole(owner, B, 'admin')
  expect((await admin.db.doc(`citizens/${B}`).get()).data()?.role).toBe('admin')
  await expect(changeFirebaseRole(adminContext, B, 'member')).rejects.toThrow()
  await expect(
    changeFirebaseRole(owner, 'synthetic-owner', 'member')
  ).rejects.toThrow()
  await expect(changeFirebaseRole(owner, C, 'owner')).rejects.toThrow()
  await changeFirebaseRole(adminContext, C, 'teacher')
  expect((await admin.db.doc(`citizens/${C}`).get()).data()?.role).toBe(
    'teacher'
  )
})
it('default-denies unknown documents, sessions, messages, attachments and role writes', async () => {
  const client = db(A)
  for (const path of [
    `sessions/private`,
    `citizens/${A}`,
    `messages/private`,
    `attachments/private`,
    `unmapped/private`,
  ])
    await assertFails(setDoc(doc(client, path), { role: 'owner' }))
  await assertFails(getDoc(doc(client, 'sessions/private')))
  await assertFails(getDocs(collection(client, 'profiles')))
})
it('permits only verified owner profile reads and field-allowlisted updates', async () => {
  await assertSucceeds(getDoc(doc(db(A), `profiles/${A}`)))
  await assertSucceeds(
    updateDoc(doc(db(A), `profiles/${A}`), {
      displayName: 'Synthetic updated name',
      updatedAt: serverTimestamp(),
    })
  )
  for (const uid of [B, C])
    await assertFails(getDoc(doc(db(uid), `profiles/${A}`)))
  await assertFails(
    updateDoc(doc(db(A), `profiles/${A}`), {
      email: 'forged@example.invalid',
      updatedAt: serverTimestamp(),
    })
  )
  await assertFails(
    updateDoc(doc(db(A), `profiles/${A}`), {
      role: 'owner',
      updatedAt: serverTimestamp(),
    })
  )
  await assertFails(
    getDoc(doc(rules.unauthenticatedContext().firestore(), `profiles/${A}`))
  )
})
it('ignores editable/fabricated administrative token claims', async () => {
  await assertFails(
    setDoc(doc(db(A, 'owner'), `citizens/${A}`), { role: 'owner' })
  )
  await assertFails(getDoc(doc(db(A, 'owner'), `profiles/${B}`)))
})
it('revocation cutoff immediately blocks direct SDK access and unverified/disabled identities', async () => {
  await admin.db
    .doc(`citizens/${A}`)
    .update({ revokedBefore: Math.floor(Date.now() / 1000) })
  await assertFails(getDoc(doc(db(A), `profiles/${A}`)))
  await admin.db.doc(`citizens/${B}`).update({ active: false })
  await assertFails(getDoc(doc(db(B), `profiles/${B}`)))
  const unverified = rules
    .authenticatedContext(C, {
      email_verified: false,
      auth_time: Math.floor(Date.now() / 1000),
    })
    .firestore()
  await assertFails(getDoc(doc(unverified, `profiles/${C}`)))
})
it('directory opt-in projection never exposes email or allows client writes', async () => {
  await admin.db
    .doc(`directory/${B}`)
    .set({ uid: B, displayName: 'Synthetic directory name', optIn: true })
  await assertSucceeds(getDoc(doc(db(A), `directory/${B}`)))
  await assertSucceeds(
    getDocs(
      query(
        collection(db(A), 'directory'),
        where('optIn', '==', true),
        limit(20)
      )
    )
  )
  await assertFails(getDocs(collection(db(A), 'directory')))
  await assertFails(
    setDoc(doc(db(A), `directory/${A}`), {
      uid: A,
      optIn: true,
      email: 'synthetic@example.invalid',
    })
  )
  await admin.db.doc(`directory/${C}`).set({
    uid: C,
    displayName: 'Unsafe fixture',
    optIn: true,
    email: 'private@example.invalid',
  })
  await assertFails(getDoc(doc(db(A), `directory/${C}`)))
})
it('public reads require published allowlisted projections and bounded queries', async () => {
  const anon = rules.unauthenticatedContext().firestore()
  await admin.db
    .doc('publicContent/synthetic-book')
    .set({ kind: 'book', title: 'Synthetic fixture only', published: true })
  await assertSucceeds(getDoc(doc(anon, 'publicContent/synthetic-book')))
  await assertSucceeds(
    getDocs(
      query(
        collection(anon, 'publicContent'),
        where('published', '==', true),
        limit(20)
      )
    )
  )
  await assertFails(getDocs(collection(anon, 'publicContent')))
  await assertFails(
    setDoc(doc(db('synthetic-admin'), 'publicContent/forged'), {
      published: true,
    })
  )
  await admin.db
    .doc('publicContent/draft')
    .set({ kind: 'book', title: 'Synthetic draft', published: false })
  await assertFails(getDoc(doc(anon, 'publicContent/draft')))
  await admin.db.doc('publicContent/leak').set({
    kind: 'book',
    title: 'Unsafe fixture',
    published: true,
    email: 'private@example.invalid',
  })
  await assertFails(getDoc(doc(anon, 'publicContent/leak')))
})

it('accepts a mocked Google identity only through the Auth emulator and defaults to Citizen membership', async () => {
  const auth = await client('mock-google')
  const result = await signInWithCredential(
    auth,
    GoogleAuthProvider.credential(
      JSON.stringify({
        sub: 'synthetic-google-subject',
        email: 'google-synthetic@example.invalid',
        email_verified: true,
      })
    )
  )
  const context = await verifyFirebaseSession(
    await exchangeFirebaseSession(await result.user.getIdToken())
  )
  expect(context.uid).toBe(result.user.uid)
  expect(context.role).toBe('member')
  expect(result.user.providerData[0].providerId).toBe('google.com')
})
it('rejects expired, future-issued and wrong-project ID tokens in the local emulator', async () => {
  const original = tokens[B].split('.')
  const payload = JSON.parse(
    Buffer.from(original[1], 'base64url').toString('utf8')
  )
  for (const patch of [
    { exp: 1 },
    { iat: Math.floor(Date.now() / 1000) + 3600 },
    { auth_time: Math.floor(Date.now() / 1000) + 3600 },
    { aud: 'another-project' },
    { iss: 'https://securetoken.google.com/another-project' },
  ]) {
    // Auth emulator accepts unsigned fixture tokens; hosted SDK initialization is prohibited.
    const fixture = [
      original[0],
      Buffer.from(JSON.stringify({ ...payload, ...patch })).toString(
        'base64url'
      ),
      original[2],
    ].join('.')
    expect(
      (await exchange(request('session', { idToken: fixture }))).status
    ).toBe(401)
  }
})
it('requires recent authentication before privileged role changes', async () => {
  const context = await verifyFirebaseSession(
    await exchangeFirebaseSession(tokens['synthetic-admin'])
  )
  await expect(
    changeFirebaseRole(
      { ...context, authTime: Math.floor(Date.now() / 1000) - 301 },
      B,
      'teacher'
    )
  ).rejects.toMatchObject({ status: 428 })
})
it('rechecks revocation inside privileged transactions and prevents stale concurrent mutations', async () => {
  const context = await verifyFirebaseSession(
    await exchangeFirebaseSession(tokens['synthetic-admin'])
  )
  await logoutFirebaseSessions(context)
  await expect(changeFirebaseRole(context, B, 'teacher')).rejects.toThrow()
  expect((await admin.db.doc(`citizens/${B}`).get()).data()?.role).toBe(
    'member'
  )
})
it('rejects disabled accounts and incomplete imported identity records without overwriting them', async () => {
  await admin.auth.updateUser(B, { disabled: true })
  await expect(exchangeFirebaseSession(tokens[B])).rejects.toThrow()
  await admin.auth.updateUser(B, { disabled: false })
  await admin.db.doc(`profiles/${B}`).delete()
  await expect(exchangeFirebaseSession(await idToken(B))).rejects.toMatchObject(
    {
      status: 409,
    }
  )
  expect((await admin.db.doc(`citizens/${B}`).get()).data()?.role).toBe(
    'member'
  )
})

it.each(ALL_ROLES)(
  'enforces the existing %s publishing permission matrix through server transactions',
  async (role) => {
    const { publishFirebaseContent } = await import(
      '../../lib/firebase/public-content'
    )
    const context = await verifyFirebaseSession(
      await exchangeFirebaseSession(await idToken(`synthetic-${role}`))
    )
    const kinds = [
      'book',
      'channel',
      'announcement',
      'gathering',
      'study',
      'teaching',
      'music',
      'giving',
    ] as const
    const allowed: Record<string, readonly string[]> = {
      owner: [],
      admin: kinds,
      moderator: ['announcement', 'gathering'],
      teacher: ['announcement', 'study', 'teaching'],
      finance: ['giving'],
      member: [],
    }
    for (const kind of kinds) {
      const operation = publishFirebaseContent(
        context,
        `synthetic-${role}-${kind}`,
        { kind, title: 'Synthetic fixture only', published: true }
      )
      if (allowed[role].includes(kind))
        await expect(operation).resolves.toBeUndefined()
      else await expect(operation).rejects.toMatchObject({ status: 403 })
    }
  }
)
it('sanitizes public projections, excludes drafts and rejects arbitrary content fields', async () => {
  const { getFirebasePublicContent, publishFirebaseContent } = await import(
    '../../lib/firebase/public-content'
  )
  const context = await verifyFirebaseSession(
    await exchangeFirebaseSession(await idToken('synthetic-admin'))
  )
  await publishFirebaseContent(context, 'synthetic-book', {
    kind: 'book',
    title: 'Synthetic fixture only',
    published: true,
  })
  await publishFirebaseContent(context, 'synthetic-draft', {
    kind: 'book',
    title: 'Synthetic draft only',
    published: false,
  })
  await admin.db.doc('publicContent/synthetic-unsafe').set({
    kind: 'book',
    title: 'Synthetic unsafe fixture',
    published: true,
    email: 'private@example.invalid',
  })
  const records = await getFirebasePublicContent()
  expect(records.map((item) => item.id)).toEqual(['synthetic-book'])
  await expect(
    publishFirebaseContent(context, 'bad', {
      kind: 'book',
      title: 'Synthetic',
      published: true,
      email: 'private@example.invalid',
    })
  ).rejects.toMatchObject({ status: 400 })
})
it('prevents content kind changes from bypassing permissions and rejects revoked publishers', async () => {
  const { publishFirebaseContent } = await import(
    '../../lib/firebase/public-content'
  )
  const context = await verifyFirebaseSession(
    await exchangeFirebaseSession(await idToken('synthetic-teacher'))
  )
  await admin.db
    .doc('publicContent/giving')
    .set({ kind: 'giving', title: 'Synthetic giving fixture', published: true })
  await expect(
    publishFirebaseContent(context, 'giving', {
      kind: 'study',
      title: 'Synthetic replacement',
      published: true,
    })
  ).rejects.toMatchObject({ status: 403 })
  await logoutFirebaseSessions(context)
  await expect(
    publishFirebaseContent(context, 'new', {
      kind: 'study',
      title: 'Synthetic',
      published: true,
    })
  ).rejects.toThrow()
})
it('authorizes the publishing HTTP endpoint independently of Admin SDK rules bypass', async () => {
  const { POST: contentPost } = await import(
    '../../app/api/firebase/content/route'
  )
  const payload = {
    id: 'synthetic-book',
    content: { kind: 'book', title: 'Synthetic fixture only', published: true },
  }
  expect((await contentPost(request('content', payload))).status).toBe(401)
  const cookie = await exchangeFirebaseSession(await idToken('synthetic-admin'))
  expect((await contentPost(request('content', payload, cookie))).status).toBe(
    200
  )
  const forged = request('content', payload, cookie)
  forged.headers.set('Origin', 'https://evil.invalid')
  expect((await contentPost(forged)).status).toBe(403)
})

it('fails closed on mismatched imported profile or authority UIDs', async () => {
  const context = await verifyFirebaseSession(
    await exchangeFirebaseSession(await idToken(B))
  )
  await admin.db.doc(`profiles/${B}`).update({ uid: C })
  await expect(firebaseOwnProfile(context)).rejects.toMatchObject({
    status: 401,
  })
  await assertFails(getDoc(doc(db(B), `profiles/${B}`)))
  await admin.db.doc(`profiles/${B}`).update({ uid: B })
  await admin.db.doc(`citizens/${B}`).update({ uid: C })
  await expect(exchangeFirebaseSession(await idToken(B))).rejects.toThrow()
  await assertFails(getDoc(doc(db(B), `profiles/${B}`)))
})

it('deactivates an account before provider synchronization and denies old cookies, tokens and direct Rules access', async () => {
  const { controlFirebaseAccount } = await import('../../lib/firebase/session')
  const owner = await verifyFirebaseSession(
    await exchangeFirebaseSession(await idToken('synthetic-owner'))
  )
  const token = await idToken(B),
    cookie = await exchangeFirebaseSession(token)
  try {
    await controlFirebaseAccount(owner, B, 'deactivate')
    expect((await admin.auth.getUser(B)).disabled).toBe(true)
    expect((await admin.db.doc(`citizens/${B}`).get()).data()?.active).toBe(
      false
    )
    await expect(verifyFirebaseSession(cookie)).rejects.toThrow()
    await expect(exchangeFirebaseSession(token)).rejects.toThrow()
    await assertFails(getDoc(doc(db(B), `profiles/${B}`)))
    expect(
      (await admin.db.doc(`accountOperations/${B}`).get()).data()?.state
    ).toBe('complete')
    await controlFirebaseAccount(owner, B, 'deactivate') // authorized retry is idempotently restrictive
  } finally {
    await admin.auth.updateUser(B, { disabled: false })
  }
})
it.each(['member', 'finance', 'teacher', 'moderator', 'admin'])(
  '%s cannot deactivate accounts or self-promote through account controls',
  async (role) => {
    const { controlFirebaseAccount } = await import(
      '../../lib/firebase/session'
    )
    const ctx = await verifyFirebaseSession(
      await exchangeFirebaseSession(await idToken(`synthetic-${role}`))
    )
    await expect(
      controlFirebaseAccount(ctx, C, 'deactivate')
    ).rejects.toMatchObject({ status: 403 })
  }
)
it('requires fresh authority, protects Owner/self, and permits Admin revocation only for lower offices', async () => {
  const { controlFirebaseAccount } = await import('../../lib/firebase/session')
  const owner = await verifyFirebaseSession(
    await exchangeFirebaseSession(await idToken('synthetic-owner'))
  )
  const manager = await verifyFirebaseSession(
    await exchangeFirebaseSession(await idToken('synthetic-admin'))
  )
  for (const target of ['synthetic-owner', 'synthetic-admin'])
    await expect(
      controlFirebaseAccount(manager, target, 'revoke')
    ).rejects.toMatchObject({ status: 403 })
  await expect(
    controlFirebaseAccount(owner, owner.uid, 'deactivate')
  ).rejects.toMatchObject({ status: 403 })
  await expect(
    controlFirebaseAccount({ ...owner, authTime: 1 }, B, 'deactivate')
  ).rejects.toMatchObject({ status: 428 })
  const cookie = await exchangeFirebaseSession(await idToken(C))
  await controlFirebaseAccount(manager, C, 'revoke')
  await expect(verifyFirebaseSession(cookie)).rejects.toThrow()
  expect((await admin.auth.getUser(C)).disabled).toBe(false)
})
it('keeps authority inactive if provider deactivation fails and allows a safe authorized retry', async () => {
  const { controlFirebaseAccount } = await import('../../lib/firebase/session')
  const owner = await verifyFirebaseSession(
    await exchangeFirebaseSession(await idToken('synthetic-owner'))
  )
  const failure = vi
    .spyOn(admin.auth, 'updateUser')
    .mockRejectedValueOnce(new Error('synthetic provider outage'))
  try {
    await expect(
      controlFirebaseAccount(owner, B, 'deactivate')
    ).rejects.toMatchObject({ status: 503 })
    expect((await admin.db.doc(`citizens/${B}`).get()).data()?.active).toBe(
      false
    )
    expect(
      (await admin.db.doc(`accountOperations/${B}`).get()).data()?.state
    ).toBe('pending')
    await expect(
      controlFirebaseAccount(owner, B, 'revoke')
    ).rejects.toMatchObject({ status: 409 })
    await assertFails(getDoc(doc(db(B), `profiles/${B}`)))
  } finally {
    failure.mockRestore()
  }
  try {
    await controlFirebaseAccount(owner, B, 'deactivate')
  } finally {
    await admin.auth.updateUser(B, { disabled: false })
  }
})
it('role changes invalidate existing target sessions without allowing stale privileged contexts', async () => {
  const owner = await verifyFirebaseSession(
    await exchangeFirebaseSession(await idToken('synthetic-owner'))
  )
  const cookie = await exchangeFirebaseSession(await idToken(B))
  const stale = await verifyFirebaseSession(cookie)
  await changeFirebaseRole(owner, B, 'admin')
  await expect(verifyFirebaseSession(cookie)).rejects.toThrow()
  const { publishFirebaseContent } = await import(
    '../../lib/firebase/public-content'
  )
  await expect(
    publishFirebaseContent(stale, 'forged', {
      kind: 'book',
      title: 'Synthetic',
      published: true,
    })
  ).rejects.toThrow()
})

function migrationFixture(name: string) {
  const batchId = `synthetic-migration-${name}`
  return {
    format: 'kc-synthetic-v1',
    syntheticOnly: true,
    batchId,
    accounts: ['member', 'admin'].map((role) => ({
      uid: `${batchId}-${role}`,
      email: `${batchId}-${role}@example.invalid`,
      displayName: 'Synthetic migration fixture',
      role,
    })),
    content: [
      {
        id: `${batchId}-book`,
        kind: 'book',
        title: 'Synthetic staged book',
        published: false,
      },
    ],
  }
}
it('migrates only disabled synthetic identities with preserved UIDs, roles and references; reruns idempotently and rolls back', async () => {
  const { migrateSyntheticAccounts, rollbackSyntheticAccounts } = await import(
    '../../lib/firebase/synthetic-migration'
  )
  const fixture = migrationFixture('roundtrip'),
    first = await migrateSyntheticAccounts(fixture)
  expect(first.accounts).toBe(2)
  expect(first.documents).toBe(7)
  expect(await migrateSyntheticAccounts(fixture)).toMatchObject({
    checksum: first.checksum,
    idempotent: true,
  })
  for (const a of fixture.accounts) {
    expect((await admin.auth.getUser(a.uid)).disabled).toBe(true)
    expect(
      (await admin.db.doc(`citizens/${a.uid}`).get()).data()
    ).toMatchObject({ uid: a.uid, role: a.role, active: false })
    expect(
      (await admin.db.doc(`migrationReferences/${a.uid}`).get()).data()
        ?.citizenUid
    ).toBe(a.uid)
  }
  expect(
    (await admin.db.doc(`publicContent/${fixture.batchId}-book`).get()).data()
      ?.published
  ).toBe(false)
  await rollbackSyntheticAccounts(fixture.batchId)
  for (const a of fixture.accounts) {
    await expect(admin.auth.getUser(a.uid)).rejects.toMatchObject({
      code: 'auth/user-not-found',
    })
    expect((await admin.db.doc(`profiles/${a.uid}`).get()).exists).toBe(false)
  }
  expect(await rollbackSyntheticAccounts(fixture.batchId)).toMatchObject({
    idempotent: true,
  })
})
it('refuses migration collisions, changed manifests and rollback of modified records', async () => {
  const { migrateSyntheticAccounts, rollbackSyntheticAccounts } = await import(
    '../../lib/firebase/synthetic-migration'
  )
  const fixture = migrationFixture('conflict')
  await migrateSyntheticAccounts(fixture)
  await expect(
    migrateSyntheticAccounts({
      ...fixture,
      accounts: fixture.accounts.map((a) => ({
        ...a,
        displayName: 'Synthetic changed fixture',
      })),
    })
  ).rejects.toMatchObject({ status: 409 })
  await admin.db
    .doc(`profiles/${fixture.accounts[0].uid}`)
    .update({ displayName: 'Synthetic independently edited' })
  await expect(
    rollbackSyntheticAccounts(fixture.batchId)
  ).rejects.toMatchObject({ status: 409 })
  expect((await admin.auth.getUser(fixture.accounts[0].uid)).disabled).toBe(
    true
  )
  expect(
    (await admin.db.doc(`citizens/${fixture.accounts[0].uid}`).get()).exists
  ).toBe(true)
  const collision = migrationFixture('preexisting')
  await admin.auth.createUser({
    uid: collision.accounts[0].uid,
    email: collision.accounts[0].email,
    disabled: true,
  })
  await expect(migrateSyntheticAccounts(collision)).rejects.toMatchObject({
    status: 409,
  })
  expect(
    (await admin.db.doc(`migrationRuns/${collision.batchId}`).get()).exists
  ).toBe(false)
})
it('leaves a recoverable journal when rollback Auth deletion fails and safely retries', async () => {
  const { migrateSyntheticAccounts, rollbackSyntheticAccounts } = await import(
    '../../lib/firebase/synthetic-migration'
  )
  const fixture = migrationFixture('retry')
  await migrateSyntheticAccounts(fixture)
  const failure = vi
    .spyOn(admin.auth, 'deleteUser')
    .mockRejectedValueOnce(new Error('synthetic outage'))
  try {
    await expect(rollbackSyntheticAccounts(fixture.batchId)).rejects.toThrow()
  } finally {
    failure.mockRestore()
  }
  expect(
    (await admin.db.doc(`migrationRuns/${fixture.batchId}`).get()).data()?.state
  ).toBe('rollback-pending-auth')
  await rollbackSyntheticAccounts(fixture.batchId)
  expect(
    (await admin.db.doc(`migrationRuns/${fixture.batchId}`).get()).data()?.state
  ).toBe('rolled-back')
})

it('reads each public category independently, excludes drafts, and paginates without cross-category leakage', async () => {
  const { getFirebasePublicContentPage, PUBLIC_KINDS } = await import(
    '../../lib/firebase/public-content'
  )
  for (const kind of PUBLIC_KINDS)
    await admin.db
      .doc(`publicContent/synthetic-${kind}`)
      .set({ kind, title: `Synthetic ${kind}`, published: true })
  for (const kind of PUBLIC_KINDS)
    expect(
      (await getFirebasePublicContentPage(kind)).items.map((item) => item.kind)
    ).toEqual([kind])
  for (let n = 0; n < 21; n++)
    await admin.db
      .doc(`publicContent/synthetic-book-${String(n).padStart(2, '0')}`)
      .set({ kind: 'book', title: 'Synthetic paginated book', published: true })
  await admin.db.doc('publicContent/synthetic-book-draft').set({
    kind: 'book',
    title: 'Synthetic unpublished book',
    published: false,
  })
  const first = await getFirebasePublicContentPage('book'),
    second = await getFirebasePublicContentPage('book', first.nextCursor!)
  expect(first.items).toHaveLength(20)
  expect(second.items).toHaveLength(2)
  expect(
    new Set([...first.items, ...second.items].map((item) => item.id)).size
  ).toBe(22)
  await expect(
    getFirebasePublicContentPage('book', '../private')
  ).rejects.toMatchObject({ status: 400 })
})
it('protects the account-control HTTP endpoint against missing authentication, CSRF and caller-supplied privileges', async () => {
  const { POST } = await import('../../app/api/firebase/accounts/route')
  expect(
    (await POST(request('accounts', { targetUid: B, action: 'deactivate' })))
      .status
  ).toBe(401)
  const cookie = await exchangeFirebaseSession(await idToken('synthetic-owner'))
  const bad = request(
    'accounts',
    { targetUid: B, action: 'deactivate' },
    cookie
  )
  bad.headers.delete('X-KC-CSRF')
  expect((await POST(bad)).status).toBe(403)
  expect(
    (
      await POST(
        request(
          'accounts',
          { targetUid: B, action: 'deactivate', role: 'owner' },
          cookie
        )
      )
    ).status
  ).toBe(400)
})

it('refuses rollback of changed Auth identities and detects document collisions before importing accounts', async () => {
  const { migrateSyntheticAccounts, rollbackSyntheticAccounts } = await import(
    '../../lib/firebase/synthetic-migration'
  )
  const fixture = migrationFixture('authchanged')
  await migrateSyntheticAccounts(fixture)
  await admin.auth.updateUser(fixture.accounts[0].uid, { disabled: false })
  await expect(
    rollbackSyntheticAccounts(fixture.batchId)
  ).rejects.toMatchObject({ status: 409 })
  expect(
    (await admin.db.doc(`profiles/${fixture.accounts[0].uid}`).get()).exists
  ).toBe(true)
  await admin.auth.updateUser(fixture.accounts[0].uid, { disabled: true })
  await rollbackSyntheticAccounts(fixture.batchId)
  const collision = migrationFixture('doccollision')
  await admin.db.doc(`profiles/${collision.accounts[0].uid}`).set({
    uid: collision.accounts[0].uid,
    displayName: 'Synthetic preexisting',
  })
  await expect(migrateSyntheticAccounts(collision)).rejects.toMatchObject({
    status: 409,
  })
  await expect(
    admin.auth.getUser(collision.accounts[0].uid)
  ).rejects.toMatchObject({ code: 'auth/user-not-found' })
})
it('recovers a partially created synthetic batch without deleting unrecorded or preexisting identities', async () => {
  const { migrateSyntheticAccounts, rollbackSyntheticAccounts } = await import(
    '../../lib/firebase/synthetic-migration'
  )
  const fixture = migrationFixture('partial'),
    original = admin.auth.createUser.bind(admin.auth)
  const failure = vi
    .spyOn(admin.auth, 'createUser')
    .mockImplementationOnce(original)
    .mockRejectedValueOnce(new Error('synthetic outage'))
  try {
    await expect(migrateSyntheticAccounts(fixture)).rejects.toMatchObject({
      status: 503,
    })
  } finally {
    failure.mockRestore()
  }
  const journal = (
    await admin.db.doc(`migrationRuns/${fixture.batchId}`).get()
  ).data()!
  expect(journal.state).toBe('preparing')
  expect(journal.auth).toHaveLength(1)
  await rollbackSyntheticAccounts(fixture.batchId)
  await expect(admin.auth.getUser(journal.auth[0].uid)).rejects.toMatchObject({
    code: 'auth/user-not-found',
  })
})
