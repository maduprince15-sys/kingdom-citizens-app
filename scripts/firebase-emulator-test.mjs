import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import {
  firebaseEmulatorEnvironment,
  project,
} from './firebase-emulator-environment.mjs'
const mode = process.argv[2] || 'test'
if (!['test', 'start'].includes(mode) || process.argv.length > 3)
  throw new Error('Only local emulator test/start is supported.')
const config = JSON.parse(readFileSync('firebase.json', 'utf8'))
if (
  config.emulators.auth.host !== '127.0.0.1' ||
  config.emulators.auth.port !== 9099 ||
  config.emulators.firestore.host !== '127.0.0.1' ||
  config.emulators.firestore.port !== 8787
)
  throw new Error('Unsafe emulator configuration.')
const env = firebaseEmulatorEnvironment()
const args =
  mode === 'test'
    ? [
        'emulators:exec',
        '--only',
        'auth,firestore',
        '--project',
        project,
        '--config',
        'firebase.json',
        'node node_modules/vitest/vitest.mjs run --config vitest.firebase.config.ts',
      ]
    : [
        'emulators:start',
        '--only',
        'auth,firestore',
        '--project',
        project,
        '--config',
        'firebase.json',
      ]
const result = spawnSync(
  process.execPath,
  ['node_modules/firebase-tools/lib/bin/firebase.js', ...args],
  { env, stdio: 'inherit' }
)
process.exitCode = result.status ?? 1
