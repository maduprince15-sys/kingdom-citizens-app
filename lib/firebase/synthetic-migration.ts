import 'server-only'
import { createHash, randomBytes } from 'node:crypto'
import { FieldValue, Timestamp } from 'firebase-admin/firestore'
import { ALL_ROLES, type AppRole } from '../permissions'
import { firebaseEmulatorAdmin } from './admin'
import { FirebaseAccessError } from './session'
import {
  validPublicContent,
  type FirebasePublicContent,
} from './public-content'
type Account = {
  uid: string
  email: string
  displayName: string
  role: AppRole
}
type Manifest = {
  format: 'kc-synthetic-v1'
  syntheticOnly: true
  batchId: string
  accounts: Account[]
  content: (FirebasePublicContent & { id: string })[]
}
export function syntheticManifest(value: unknown): Manifest {
  const m = value as Manifest
  if (
    !m ||
    typeof m !== 'object' ||
    Object.keys(m).some(
      (k) =>
        !['format', 'syntheticOnly', 'batchId', 'accounts', 'content'].includes(
          k
        )
    ) ||
    m.format !== 'kc-synthetic-v1' ||
    m.syntheticOnly !== true ||
    !/^synthetic-migration-[a-z0-9-]{1,32}$/.test(m.batchId) ||
    !Array.isArray(m.accounts) ||
    m.accounts.length < 1 ||
    m.accounts.length > 8 ||
    !Array.isArray(m.content) ||
    m.content.length > 8
  )
    throw new FirebaseAccessError(400)
  const seen = new Set<string>()
  const accounts = m.accounts
    .map((a) => {
      if (
        !a ||
        Object.keys(a).some(
          (k) => !['uid', 'email', 'displayName', 'role'].includes(k)
        ) ||
        typeof a.uid !== 'string' ||
        !a.uid.startsWith(`${m.batchId}-`) ||
        !/^synthetic-migration-[a-z0-9-]{1,80}$/.test(a.uid) ||
        a.email !== `${a.uid}@example.invalid` ||
        !ALL_ROLES.includes(a.role) ||
        typeof a.displayName !== 'string' ||
        !a.displayName.startsWith('Synthetic ') ||
        a.displayName.length > 80 ||
        seen.has(a.uid)
      )
        throw new FirebaseAccessError(400)
      seen.add(a.uid)
      return {
        uid: a.uid,
        email: a.email,
        displayName: a.displayName,
        role: a.role,
      }
    })
    .sort((a, b) => a.uid.localeCompare(b.uid))
  const ids = new Set<string>()
  const content = m.content
    .map((record) => {
      if (
        !record ||
        typeof record.id !== 'string' ||
        !record.id.startsWith(`${m.batchId}-`) ||
        !/^[a-z0-9-]{1,80}$/.test(record.id) ||
        ids.has(record.id)
      )
        throw new FirebaseAccessError(400)
      ids.add(record.id)
      const { id, ...fields } = record,
        validated = validPublicContent(fields)
      if (
        validated.published ||
        !validated.title.startsWith('Synthetic ') ||
        validated.url
      )
        throw new FirebaseAccessError(400)
      return { id, ...validated }
    })
    .sort((a, b) => a.id.localeCompare(b.id))
  return {
    format: 'kc-synthetic-v1',
    syntheticOnly: true,
    batchId: m.batchId,
    accounts,
    content,
  }
}
function canonical(value: unknown): unknown {
  if (value instanceof Timestamp)
    return { seconds: value.seconds, nanoseconds: value.nanoseconds }
  if (Array.isArray(value)) return value.map(canonical)
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => [k, canonical(v)])
    )
  return value
}
export function syntheticChecksum(value: unknown) {
  return createHash('sha256')
    .update(JSON.stringify(canonical(value)))
    .digest('hex')
}
type CreatedAuth = {
  uid: string
  email: string
  createdAt: string
  lastSignInTime: string | null
  displayName: string
}
type WrittenDoc = { path: string; checksum: string }
async function verifySyntheticAuth(expected: CreatedAuth) {
  const { auth } = firebaseEmulatorAdmin()
  try {
    const user = await auth.getUser(expected.uid)
    if (
      user.email !== expected.email ||
      user.metadata.creationTime !== expected.createdAt ||
      !user.disabled ||
      user.displayName !== expected.displayName ||
      !user.emailVerified ||
      user.providerData.some(
        (provider) => provider.providerId !== 'password'
      ) ||
      (user.metadata.lastSignInTime || null) !== expected.lastSignInTime ||
      Object.keys(user.customClaims || {}).length
    )
      throw new FirebaseAccessError(409)
    return user
  } catch (error) {
    if (
      typeof error === 'object' &&
      error &&
      'code' in error &&
      error.code === 'auth/user-not-found'
    )
      return null
    throw error
  }
}
/** Local emulator only, synthetic namespace only. Imported fixtures stay disabled. */
export async function migrateSyntheticAccounts(value: unknown) {
  const manifest = syntheticManifest(value),
    checksum = syntheticChecksum(manifest)
  const { db, auth } = firebaseEmulatorAdmin(),
    run = db.doc(`migrationRuns/${manifest.batchId}`)
  const previous = await run.get()
  if (previous.exists) {
    if (
      previous.data()?.checksum !== checksum ||
      previous.data()?.state !== 'complete'
    )
      throw new FirebaseAccessError(409)
    for (const item of previous.data()!.auth as CreatedAuth[])
      if (!(await verifySyntheticAuth(item))) throw new FirebaseAccessError(409)
    for (const item of previous.data()!.documents as WrittenDoc[]) {
      const doc = await db.doc(item.path).get()
      if (!doc.exists || syntheticChecksum(doc.data()) !== item.checksum)
        throw new FirebaseAccessError(409)
    }
    return {
      checksum,
      accounts: manifest.accounts.length,
      documents: previous.data()!.documents.length,
      idempotent: true,
    }
  }
  // Detect every collision before creating any fixture. Never overwrite existing identities.
  for (const a of manifest.accounts) {
    try {
      await auth.getUser(a.uid)
      throw new FirebaseAccessError(409)
    } catch (error) {
      if (
        !(
          typeof error === 'object' &&
          error &&
          'code' in error &&
          error.code === 'auth/user-not-found'
        )
      )
        throw error
    }
  }
  const now = Timestamp.now(),
    documents: { path: string; data: Record<string, unknown> }[] = []
  for (const a of manifest.accounts) {
    documents.push(
      {
        path: `citizens/${a.uid}`,
        data: {
          uid: a.uid,
          role: a.role,
          active: false,
          sessionGeneration: 0,
          revokedBefore: Math.floor(Date.now() / 1000),
        },
      },
      {
        path: `profiles/${a.uid}`,
        data: {
          uid: a.uid,
          email: a.email,
          displayName: a.displayName,
          bio: '',
          createdAt: now,
          updatedAt: now,
        },
      },
      {
        path: `migrationReferences/${a.uid}`,
        data: {
          sourceUid: a.uid,
          citizenUid: a.uid,
          batchId: manifest.batchId,
        },
      }
    )
  }
  for (const { id, ...data } of manifest.content)
    documents.push({ path: `publicContent/${id}`, data })
  await db.runTransaction(async (tx) => {
    const snapshots = await tx.getAll(
      run,
      ...documents.map((item) => db.doc(item.path))
    )
    if (snapshots.some((doc) => doc.exists)) throw new FirebaseAccessError(409)
    tx.create(run, {
      checksum,
      state: 'preparing',
      auth: [],
      documents: [],
      createdAt: now,
    })
  })
  try {
    for (const a of manifest.accounts) {
      const user = await auth.createUser({
        uid: a.uid,
        email: a.email,
        displayName: a.displayName,
        emailVerified: true,
        disabled: true,
        password: randomBytes(32).toString('base64url'),
      })
      await run.update({
        auth: FieldValue.arrayUnion({
          uid: a.uid,
          email: a.email,
          createdAt: user.metadata.creationTime,
          lastSignInTime: user.metadata.lastSignInTime || null,
          displayName: a.displayName,
        }),
      })
    }
    await db.runTransaction(async (tx) => {
      const snapshots = await tx.getAll(
        run,
        ...documents.map((item) => db.doc(item.path))
      )
      if (
        snapshots[0].data()?.state !== 'preparing' ||
        snapshots[0].data()?.checksum !== checksum ||
        snapshots.slice(1).some((d) => d.exists)
      )
        throw new FirebaseAccessError(409)
      for (const item of documents) tx.create(db.doc(item.path), item.data)
      tx.update(run, {
        state: 'complete',
        documents: documents.map((item) => ({
          path: item.path,
          checksum: syntheticChecksum(item.data),
        })),
      })
    })
  } catch {
    throw new FirebaseAccessError(503)
  } // Journal is retained for explicit recovery; no destructive guesswork.
  return {
    checksum,
    accounts: manifest.accounts.length,
    documents: documents.length,
    idempotent: false,
  }
}
export async function rollbackSyntheticAccounts(batchId: string) {
  if (!/^synthetic-migration-[a-z0-9-]{1,32}$/.test(batchId))
    throw new FirebaseAccessError(400)
  const { db, auth } = firebaseEmulatorAdmin(),
    run = db.doc(`migrationRuns/${batchId}`),
    snapshot = await run.get(),
    state = snapshot.data()
  if (!state) throw new FirebaseAccessError(404)
  if (state.state === 'rolled-back')
    return { rolledBack: true, idempotent: true }
  if (!['complete', 'preparing', 'rollback-pending-auth'].includes(state.state))
    throw new FirebaseAccessError(409)
  const accounts = state.auth as CreatedAuth[],
    documents = state.documents as WrittenDoc[]
  // This is a fixed synthetic emulator journal, never a caller-supplied path list.
  if (
    !Array.isArray(accounts) ||
    !Array.isArray(documents) ||
    accounts.some(
      (a) =>
        !a.uid.startsWith(`${batchId}-`) ||
        a.email !== `${a.uid}@example.invalid`
    ) ||
    documents.some(
      (d) =>
        !new RegExp(
          `^(citizens|profiles|migrationReferences|publicContent)/${batchId}-[a-z0-9-]+$`
        ).test(d.path)
    )
  )
    throw new FirebaseAccessError(409)
  for (const a of accounts)
    if (
      !(await verifySyntheticAuth(a)) &&
      state.state !== 'rollback-pending-auth'
    )
      throw new FirebaseAccessError(409)
  if (state.state !== 'rollback-pending-auth')
    await db.runTransaction(async (tx) => {
      const current = await tx.getAll(
        run,
        ...documents.map((item) => db.doc(item.path))
      )
      if (
        current[0].data()?.checksum !== state.checksum ||
        current[0].data()?.state !== state.state
      )
        throw new FirebaseAccessError(409)
      for (let i = 0; i < documents.length; i++)
        if (
          !current[i + 1].exists ||
          syntheticChecksum(current[i + 1].data()) !== documents[i].checksum
        )
          throw new FirebaseAccessError(409)
      for (const item of documents) tx.delete(db.doc(item.path))
      tx.update(run, { state: 'rollback-pending-auth' })
    })
  for (const a of accounts) {
    if (await verifySyntheticAuth(a)) await auth.deleteUser(a.uid)
  }
  await run.update({ state: 'rolled-back', completedAt: Timestamp.now() })
  return { rolledBack: true, idempotent: false }
}
