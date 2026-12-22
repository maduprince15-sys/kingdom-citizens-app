import { existsSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { execFileSync, spawnSync } from 'node:child_process'
import { firebaseEmulatorEnvironment } from './firebase-emulator-environment.mjs'
const env = firebaseEmulatorEnvironment()
const root = resolve('work/firebase-local-tls')
mkdirSync(root, { recursive: true, mode: 0o700 })
const key = resolve(root, 'key.pem'),
  cert = resolve(root, 'cert.pem')
if (!existsSync(key) || !existsSync(cert))
  execFileSync(
    'openssl',
    [
      'req',
      '-x509',
      '-newkey',
      'rsa:2048',
      '-nodes',
      '-keyout',
      key,
      '-out',
      cert,
      '-subj',
      '/CN=localhost',
      '-addext',
      'subjectAltName=DNS:localhost,IP:127.0.0.1',
      '-days',
      '7',
    ],
    { stdio: 'ignore' }
  )
console.log(
  'Local synthetic Firebase candidate: https://localhost:3443/firebase-dev (self-signed localhost certificate). Start emulators in another terminal. No hosted fallback.'
)
const result = spawnSync(
  process.execPath,
  [
    'node_modules/next/dist/bin/next',
    'dev',
    '--hostname',
    '127.0.0.1',
    '--port',
    '3443',
    '--experimental-https',
    '--experimental-https-key',
    key,
    '--experimental-https-cert',
    cert,
  ],
  { env, stdio: 'inherit' }
)
process.exitCode = result.status ?? 1
