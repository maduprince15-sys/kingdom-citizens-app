import 'server-only'
import { createHash, randomBytes } from 'node:crypto'
import { Timestamp, type Transaction } from 'firebase-admin/firestore'
import type { DecodedIdToken } from 'firebase-admin/auth'
import {
  ALL_ROLES,
  getAssignableRoles,
  canDeleteUsers,
  type AppRole,
} from '../permissions'
import { firebaseEmulatorAdmin } from './admin'
export const FIREBASE_SESSION_COOKIE = '__Host-kc_firebase_session'
export const FIREBASE_CSRF_COOKIE = '__Host-kc_firebase_csrf'
export const FIREBASE_SESSION_SECONDS = 3600
export class FirebaseAccessError extends Error {
  constructor(public status: number) {
    super('Firebase candidate request denied.')
  }
}
const uidPattern = /^[A-Za-z0-9_-]{1,128}$/
export const sessionHash = (cookie: string) =>
  createHash('sha256').update(cookie).digest('hex')
function claims(token: DecodedIdToken, project: string, session: boolean) {
  const now = Math.floor(Date.now() / 1000)
  const issuer = session
    ? 'https://session.firebase.google.com'
    : 'https://securetoken.google.com'
  if (
    !uidPattern.test(token.uid) ||
    token.sub !== token.uid ||
    token.aud !== project ||
    token.iss !== `${issuer}/${project}` ||
    token.exp <= now ||
    token.iat > now + 30 ||
    !Number.isInteger(token.auth_time) ||
    token.auth_time > now + 30
  )
    throw new FirebaseAccessError(401)
}
function fresh(authTime: number) {
  if (Math.floor(Date.now() / 1000) - authTime > 300)
    throw new FirebaseAccessError(428)
}
type Authority = {
  uid: string
  role: AppRole
  active: boolean
  sessionGeneration: number
  revokedBefore: number
}
export type FirebaseSessionContext = {
  uid: string
  role: AppRole
  authTime: number
  sid: string
}
function storedAuthority(value: unknown, uid: string): Authority {
  const a = value as Authority | undefined
  if (
    !a ||
    a.uid !== uid ||
    typeof a.active !== 'boolean' ||
    !ALL_ROLES.includes(a.role) ||
    !Number.isInteger(a.sessionGeneration) ||
    a.sessionGeneration < 0 ||
    !Number.isInteger(a.revokedBefore) ||
    a.revokedBefore < 0
  )
    throw new FirebaseAccessError(401)
  return a
}
function authority(value: unknown, uid: string): Authority {
  const a = storedAuthority(value, uid)
  if (!a.active) throw new FirebaseAccessError(401)
  return a
}
async function currentUser(uid: string) {
  const user = await firebaseEmulatorAdmin().auth.getUser(uid)
  if (user.disabled || !user.emailVerified || !user.email)
    throw new FirebaseAccessError(403)
  return user
}
export async function exchangeFirebaseSession(idToken: string) {
  const { auth, db, config } = firebaseEmulatorAdmin()
  const decoded = await auth.verifyIdToken(idToken, true)
  claims(decoded, config.projectId, false)
  fresh(decoded.auth_time)
  const user = await currentUser(decoded.uid)
  if (decoded.email_verified !== true) throw new FirebaseAccessError(403)
  const token = await auth.createSessionCookie(idToken, {
    expiresIn: FIREBASE_SESSION_SECONDS * 1000,
  })
  const cookie = `v1.${randomBytes(32).toString('base64url')}.${token}`
  if (cookie.length > 4000) throw new FirebaseAccessError(400)
  const sid = sessionHash(cookie)
  await db.runTransaction(async (tx) => {
    const ref = db.doc(`citizens/${decoded.uid}`),
      profile = db.doc(`profiles/${decoded.uid}`)
    const [existing, existingProfile] = await tx.getAll(ref, profile)
    if (existing.exists !== existingProfile.exists)
      throw new FirebaseAccessError(409)
    let citizen: Authority
    if (existing.exists) {
      citizen = authority(existing.data(), decoded.uid)
      if (existingProfile.data()?.uid !== decoded.uid)
        throw new FirebaseAccessError(409)
    } else {
      citizen = {
        uid: decoded.uid,
        role: 'member',
        active: true,
        sessionGeneration: 0,
        revokedBefore: 0,
      }
      tx.create(ref, citizen)
      tx.create(profile, {
        uid: decoded.uid,
        email: user.email,
        displayName: user.displayName?.trim().slice(0, 80) || 'Citizen',
        bio: '',
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      })
    }
    if (decoded.auth_time <= citizen.revokedBefore)
      throw new FirebaseAccessError(401)
    tx.create(db.doc(`sessions/${sid}`), {
      uid: decoded.uid,
      active: true,
      generation: citizen.sessionGeneration,
      authTime: decoded.auth_time,
      expiresAt: Timestamp.fromMillis(
        Date.now() + FIREBASE_SESSION_SECONDS * 1000
      ),
    })
  })
  return cookie
}
export async function verifyFirebaseSession(
  cookie: string | undefined
): Promise<FirebaseSessionContext> {
  const { auth, db, config } = firebaseEmulatorAdmin()
  if (
    !cookie ||
    cookie.length > 4000 ||
    !/^v1\.[A-Za-z0-9_-]{43}\./.test(cookie)
  )
    throw new FirebaseAccessError(401)
  const token = cookie.slice(cookie.indexOf('.', 3) + 1)
  const decoded = await auth.verifySessionCookie(token, true)
  claims(decoded, config.projectId, true)
  await currentUser(decoded.uid)
  const sid = sessionHash(cookie),
    [a, s] = await db.getAll(
      db.doc(`citizens/${decoded.uid}`),
      db.doc(`sessions/${sid}`)
    )
  const citizen = authority(a.data(), decoded.uid),
    lease = s.data()
  if (
    !lease ||
    lease.uid !== decoded.uid ||
    lease.active !== true ||
    lease.generation !== citizen.sessionGeneration ||
    !(lease.expiresAt instanceof Timestamp) ||
    lease.expiresAt.toMillis() <= Date.now() ||
    decoded.auth_time <= citizen.revokedBefore
  )
    throw new FirebaseAccessError(401)
  return {
    uid: decoded.uid,
    role: citizen.role,
    authTime: decoded.auth_time,
    sid,
  }
}
export async function firebaseTransactionActor(
  tx: Transaction,
  context: FirebaseSessionContext
) {
  const { db } = firebaseEmulatorAdmin()
  const [a, s] = await tx.getAll(
    db.doc(`citizens/${context.uid}`),
    db.doc(`sessions/${context.sid}`)
  )
  const actor = authority(a.data(), context.uid),
    lease = s.data()
  if (
    !lease ||
    lease.uid !== context.uid ||
    lease.active !== true ||
    lease.generation !== actor.sessionGeneration ||
    !(lease.expiresAt instanceof Timestamp) ||
    lease.expiresAt.toMillis() <= Date.now() ||
    context.authTime <= actor.revokedBefore
  )
    throw new FirebaseAccessError(401)
  return actor
}
export async function firebaseOwnProfile(context: FirebaseSessionContext) {
  const { db } = firebaseEmulatorAdmin()
  return db.runTransaction(async (tx) => {
    const actor = await firebaseTransactionActor(tx, context),
      profile = await tx.get(db.doc(`profiles/${context.uid}`))
    if (!profile.exists) throw new FirebaseAccessError(401)
    const p = profile.data()!
    if (p.uid !== context.uid) throw new FirebaseAccessError(401)
    return {
      uid: context.uid,
      displayName: p.displayName,
      email: p.email,
      bio: p.bio,
      role: actor.role,
    }
  })
}
export async function logoutFirebaseSessions(context: FirebaseSessionContext) {
  const { auth, db } = firebaseEmulatorAdmin()
  await db.runTransaction(async (tx) => {
    const actor = await firebaseTransactionActor(tx, context)
    tx.update(db.doc(`citizens/${context.uid}`), {
      sessionGeneration: actor.sessionGeneration + 1,
      revokedBefore: Math.max(
        actor.revokedBefore,
        Math.floor(Date.now() / 1000)
      ),
    })
    tx.update(db.doc(`sessions/${context.sid}`), { active: false })
  })
  // The generation/cutoff above closes Firebase's same-second revocation window
  // for both server cookies and direct client Rules, before this remote action.
  await auth.revokeRefreshTokens(context.uid)
}
export async function changeFirebaseRole(
  context: FirebaseSessionContext,
  targetUid: string,
  nextRole: AppRole
) {
  if (!uidPattern.test(targetUid) || !ALL_ROLES.includes(nextRole))
    throw new FirebaseAccessError(400)
  fresh(context.authTime)
  const { db } = firebaseEmulatorAdmin()
  await db.runTransaction(async (tx) => {
    const actor = await firebaseTransactionActor(tx, context),
      ref = db.doc(`citizens/${targetUid}`),
      snapshot = await tx.get(ref)
    const target = authority(snapshot.data(), targetUid)
    if (
      context.uid === targetUid ||
      target.role === 'owner' ||
      !getAssignableRoles(actor.role).includes(nextRole) ||
      (actor.role === 'admin' && target.role === 'admin')
    )
      throw new FirebaseAccessError(403)
    tx.update(ref, {
      role: nextRole,
      sessionGeneration: target.sessionGeneration + 1,
      revokedBefore: Math.max(
        target.revokedBefore,
        Math.floor(Date.now() / 1000)
      ),
    })
  })
  // Authorization changes take effect in the database even if provider revocation fails.
  try {
    await firebaseEmulatorAdmin().auth.revokeRefreshTokens(targetUid)
  } catch {
    throw new FirebaseAccessError(503)
  }
}

/** Restrictive actions only. No account deletion or automatic reactivation. */
export async function controlFirebaseAccount(
  context: FirebaseSessionContext,
  targetUid: string,
  action: 'deactivate' | 'revoke'
) {
  if (!uidPattern.test(targetUid) || !['deactivate', 'revoke'].includes(action))
    throw new FirebaseAccessError(400)
  fresh(context.authTime)
  const { db, auth } = firebaseEmulatorAdmin()
  const operationId = randomBytes(24).toString('base64url')
  const operation = db.doc(`accountOperations/${targetUid}`)
  await db.runTransaction(async (tx) => {
    const actor = await firebaseTransactionActor(tx, context)
    const ref = db.doc(`citizens/${targetUid}`)
    const target = storedAuthority((await tx.get(ref)).data(), targetUid)
    const permitted =
      action === 'deactivate'
        ? canDeleteUsers(actor.role)
        : actor.role === 'owner' ||
          (actor.role === 'admin' && !['owner', 'admin'].includes(target.role))
    if (!permitted || target.role === 'owner' || targetUid === context.uid)
      throw new FirebaseAccessError(403)
    const pending = (await tx.get(operation)).data()
    if (
      pending?.state === 'pending' &&
      pending.action === 'deactivate' &&
      action === 'revoke'
    )
      throw new FirebaseAccessError(409)
    // Commit the denial before Auth RPCs: existing direct-SDK tokens and all leases
    // lose access even if Firebase Auth is temporarily unavailable.
    tx.update(ref, {
      ...(action === 'deactivate' ? { active: false } : {}),
      sessionGeneration: target.sessionGeneration + 1,
      revokedBefore: Math.max(
        target.revokedBefore,
        Math.floor(Date.now() / 1000)
      ),
    })
    tx.set(operation, {
      operationId,
      actorUid: context.uid,
      targetUid,
      action,
      state: 'pending',
      createdAt: Timestamp.now(),
    })
  })
  try {
    await auth.revokeRefreshTokens(targetUid)
    if (action === 'deactivate')
      await auth.updateUser(targetUid, { disabled: true })
  } catch {
    // A retry of the same authorized action is safe. Do not expose provider errors.
    throw new FirebaseAccessError(503)
  }
  await db.runTransaction(async (tx) => {
    const state = await tx.get(operation)
    if (state.data()?.operationId === operationId)
      tx.update(operation, { state: 'complete', completedAt: Timestamp.now() })
  })
}
