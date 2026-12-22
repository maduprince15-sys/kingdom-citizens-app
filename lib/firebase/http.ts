import 'server-only'
import { randomBytes, timingSafeEqual } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { firebaseEmulatorConfig } from './emulator-config'
import {
  FIREBASE_CSRF_COOKIE,
  FIREBASE_SESSION_COOKIE,
  FIREBASE_SESSION_SECONDS,
  FirebaseAccessError,
} from './session'
export const cookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: 'strict' as const,
  path: '/',
}
export function firebaseReply(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: {
      'Cache-Control': 'private, no-store',
      Pragma: 'no-cache',
      Vary: 'Cookie',
    },
  })
}
export function guardFirebaseRequest(request: NextRequest, mutation = false) {
  const config = firebaseEmulatorConfig()
  if (new URL(request.url).origin !== config.origin)
    throw new FirebaseAccessError(403)
  if (mutation) {
    if (
      request.headers.get('origin') !== config.origin ||
      ![null, 'same-origin', 'none'].includes(
        request.headers.get('sec-fetch-site')
      )
    )
      throw new FirebaseAccessError(403)
    if (
      request.headers
        .get('content-type')
        ?.split(';')[0]
        .trim()
        .toLowerCase() !== 'application/json'
    )
      throw new FirebaseAccessError(415)
    const header = request.headers.get('x-kc-csrf'),
      cookie = request.cookies.get(FIREBASE_CSRF_COOKIE)?.value
    if (
      !header ||
      !cookie ||
      !/^[A-Za-z0-9_-]{43}$/.test(cookie) ||
      !/^[A-Za-z0-9_-]{43}$/.test(header) ||
      header.length !== cookie.length ||
      !timingSafeEqual(Buffer.from(header), Buffer.from(cookie))
    )
      throw new FirebaseAccessError(403)
  }
}
export async function firebaseBody(request: NextRequest, fields: string[]) {
  const reader = request.body?.getReader()
  if (!reader) throw new FirebaseAccessError(400)
  const chunks: Uint8Array[] = []
  let size = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.length
      if (size > 16384) {
        await reader.cancel()
        throw new FirebaseAccessError(413)
      }
      chunks.push(value)
    }
  } finally {
    reader.releaseLock()
  }
  let data: Record<string, unknown>
  try {
    const bytes = Buffer.concat(chunks)
    data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
  } catch {
    throw new FirebaseAccessError(400)
  }
  if (
    !data ||
    typeof data !== 'object' ||
    Array.isArray(data) ||
    Object.keys(data).some((key) => !fields.includes(key))
  )
    throw new FirebaseAccessError(400)
  return data
}
export function newFirebaseCsrf() {
  const csrf = randomBytes(32).toString('base64url'),
    response = firebaseReply({ csrf })
  response.cookies.set(FIREBASE_CSRF_COOKIE, csrf, {
    ...cookieOptions,
    maxAge: 600,
  })
  return response
}
export function setFirebaseSession(response: NextResponse, cookie: string) {
  response.cookies.set(FIREBASE_SESSION_COOKIE, cookie, {
    ...cookieOptions,
    maxAge: FIREBASE_SESSION_SECONDS,
  })
  return response
}
export function clearFirebaseSession(response: NextResponse) {
  response.cookies.set(FIREBASE_SESSION_COOKIE, '', {
    ...cookieOptions,
    maxAge: 0,
  })
  response.cookies.set(FIREBASE_CSRF_COOKIE, '', {
    ...cookieOptions,
    maxAge: 0,
  })
  return response
}
export function firebaseError(error: unknown) {
  const status =
    error instanceof FirebaseAccessError
      ? error.status
      : typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        String(error.code).startsWith('auth/')
      ? 401
      : 503
  return firebaseReply(
    {
      error:
        status === 428
          ? 'Reauthenticate before this operation.'
          : status === 503
          ? 'Firebase emulator candidate is unavailable.'
          : 'Firebase candidate request denied.',
    },
    status
  )
}
export function firebaseNext(value: unknown) {
  if (
    typeof value !== 'string' ||
    value.length > 256 ||
    value.split('/').some((part) => part === '.' || part === '..') ||
    /[\\\u0000-\u0020\u007f%]/.test(value)
  )
    return '/firebase-dev'
  if (value === '/firebase-dev' || value.startsWith('/firebase-dev/'))
    return value
  return '/firebase-dev'
}
