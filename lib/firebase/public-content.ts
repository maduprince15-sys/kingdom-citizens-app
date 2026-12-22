import 'server-only'
import { FieldPath } from 'firebase-admin/firestore'
import {
  canManageBooks,
  canManageConnectLinks,
  canManageGiving,
  canManageMeetings,
  canManageStudyResources,
  canPostAnnouncements,
  type AppRole,
} from '../permissions'
import { firebaseEmulatorAdmin } from './admin'
import {
  FirebaseAccessError,
  firebaseTransactionActor,
  type FirebaseSessionContext,
} from './session'
export const PUBLIC_KINDS = [
  'book',
  'channel',
  'announcement',
  'gathering',
  'study',
  'teaching',
  'music',
  'giving',
] as const
export type PublicKind = (typeof PUBLIC_KINDS)[number]
export type FirebasePublicContent = {
  kind: PublicKind
  title: string
  published: boolean
  summary?: string
  url?: string
  displayOrder?: number
  date?: string
  time?: string
  platform?: string
}
const fields = [
  'kind',
  'title',
  'published',
  'summary',
  'url',
  'displayOrder',
  'date',
  'time',
  'platform',
]
export function validPublicContent(value: unknown): FirebasePublicContent {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new FirebaseAccessError(400)
  const data = value as Record<string, unknown>
  if (
    Object.keys(data).some((key) => !fields.includes(key)) ||
    !PUBLIC_KINDS.includes(data.kind as PublicKind) ||
    typeof data.title !== 'string' ||
    !data.title.trim() ||
    data.title.length > 120 ||
    typeof data.published !== 'boolean'
  )
    throw new FirebaseAccessError(400)
  for (const [key, max] of [
    ['summary', 500],
    ['time', 80],
    ['platform', 80],
  ] as const)
    if (
      key in data &&
      (typeof data[key] !== 'string' || data[key].length > max)
    )
      throw new FirebaseAccessError(400)
  if (
    'displayOrder' in data &&
    (!Number.isInteger(data.displayOrder) ||
      Number(data.displayOrder) < 0 ||
      Number(data.displayOrder) > 1000)
  )
    throw new FirebaseAccessError(400)
  if (
    'date' in data &&
    (typeof data.date !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(data.date) ||
      Number.isNaN(Date.parse(`${data.date}T12:00:00Z`)) ||
      new Date(`${data.date}T12:00:00Z`).toISOString().slice(0, 10) !==
        data.date)
  )
    throw new FirebaseAccessError(400)
  if ('url' in data) {
    try {
      if (
        typeof data.url !== 'string' ||
        data.url.length > 2048 ||
        /[\s\\]/.test(data.url)
      )
        throw new Error()
      const url = new URL(data.url)
      if (
        url.protocol !== 'https:' ||
        url.username ||
        url.password ||
        url.port ||
        !url.hostname.includes('.') ||
        ['localhost', '127.0.0.1'].includes(url.hostname)
      )
        throw new Error()
      if (
        data.kind === 'channel' &&
        ![
          'www.youtube.com',
          'youtube.com',
          'm.youtube.com',
          'youtu.be',
        ].includes(url.hostname)
      )
        throw new Error()
    } catch {
      throw new FirebaseAccessError(400)
    }
  }
  // Every stored public field is intentional. No whole private record spreads.
  return Object.fromEntries(
    fields.filter((key) => key in data).map((key) => [key, data[key]])
  ) as FirebasePublicContent
}
function canPublish(role: AppRole, kind: PublicKind) {
  if (kind === 'book') return canManageBooks(role)
  if (kind === 'channel' || kind === 'music') return canManageConnectLinks(role)
  if (kind === 'giving') return canManageGiving(role)
  if (kind === 'gathering') return canManageMeetings(role)
  if (kind === 'study' || kind === 'teaching')
    return canManageStudyResources(role)
  return canPostAnnouncements(role)
}
export async function publishFirebaseContent(
  context: FirebaseSessionContext,
  id: string,
  value: unknown
) {
  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(id)) throw new FirebaseAccessError(400)
  const content = validPublicContent(value),
    { db } = firebaseEmulatorAdmin()
  await db.runTransaction(async (tx) => {
    const actor = await firebaseTransactionActor(tx, context),
      ref = db.doc(`publicContent/${id}`)
    const existing = await tx.get(ref)
    if (
      !canPublish(actor.role, content.kind) ||
      (existing.exists &&
        !canPublish(actor.role, validPublicContent(existing.data()).kind))
    )
      throw new FirebaseAccessError(403)
    tx.set(ref, content)
  })
}
export async function getFirebasePublicContent(): Promise<
  (FirebasePublicContent & { id: string })[]
> {
  const { db } = firebaseEmulatorAdmin()
  const snapshot = await db
    .collection('publicContent')
    .where('published', '==', true)
    .limit(20)
    .get()
  return snapshot.docs
    .flatMap((doc) => {
      try {
        if (!/^[A-Za-z0-9_-]{1,80}$/.test(doc.id)) return []
        return [{ ...validPublicContent(doc.data()), id: doc.id }]
      } catch {
        return []
      }
    })
    .sort(
      (a, b) =>
        (a.displayOrder ?? 1000) - (b.displayOrder ?? 1000) ||
        a.title.localeCompare(b.title)
    )
}

/** Category-scoped pagination avoids starving books/channels behind other content. */
export async function getFirebasePublicContentPage(
  kind: PublicKind,
  after?: string
) {
  if (
    !PUBLIC_KINDS.includes(kind) ||
    (after !== undefined && !/^[A-Za-z0-9_-]{1,80}$/.test(after))
  )
    throw new FirebaseAccessError(400)
  const { db } = firebaseEmulatorAdmin()
  let query = db
    .collection('publicContent')
    .where('published', '==', true)
    .where('kind', '==', kind)
    .orderBy(FieldPath.documentId())
    .limit(20)
  if (after) query = query.startAfter(after)
  const snapshot = await query.get()
  const items = snapshot.docs.flatMap((doc) => {
    try {
      if (!/^[A-Za-z0-9_-]{1,80}$/.test(doc.id)) return []
      const value = validPublicContent(doc.data())
      return value.published && value.kind === kind
        ? [{ ...value, id: doc.id }]
        : []
    } catch {
      return []
    }
  })
  return {
    items,
    nextCursor:
      snapshot.size === 20 &&
      /^[A-Za-z0-9_-]{1,80}$/.test(snapshot.docs[snapshot.size - 1].id)
        ? snapshot.docs[snapshot.size - 1].id
        : null,
  }
}
