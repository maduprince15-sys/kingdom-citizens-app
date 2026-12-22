import { spawn } from 'node:child_process'
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { assertNoFirebaseDotenvFiles } from './firebase-emulator-environment.mjs'
assertNoFirebaseDotenvFiles()
// Exercise actual built route modules, without inherited hosted credentials.
// This reproduces the hosted runtime's disabled CommonJS require(ESM).
const server = spawn(
  process.execPath,
  [
    '--no-experimental-require-module',
    'node_modules/next/dist/bin/next',
    'start',
    '--hostname',
    '127.0.0.1',
    '--port',
    '3450',
  ],
  {
    env: {
      PATH: process.env.PATH,
      NODE_ENV: 'production',
      NEXT_TELEMETRY_DISABLED: '1',
      VERCEL: '1',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  }
)
let logs = ''
server.stdout.on('data', (data) => {
  logs += data.toString()
})
server.stderr.on('data', (data) => {
  logs += data.toString()
})
try {
  let response
  for (let attempt = 0; attempt < 150; attempt++) {
    if (server.exitCode !== null)
      throw new Error('Production test server exited before verification.')
    try {
      response = await fetch('http://127.0.0.1:3450/firebase-dev')
      break
    } catch {
      await delay(200)
    }
  }
  assert.ok(response, 'Production test server did not start.')
  assert.equal(
    response.status,
    404,
    'Hosted candidate must return 404, not a module-load error.'
  )
  for (const path of ['firebase-dev/home', 'firebase-dev/resources/book']) {
    assert.equal((await fetch(`http://127.0.0.1:3450/${path}`)).status, 404)
  }
  for (const path of ['session', 'csrf', 'profile']) {
    const result = await fetch(`http://127.0.0.1:3450/api/firebase/${path}`)
    assert.equal(
      result.status,
      503,
      'Hosted emulator API must fail closed with a safe response.'
    )
    assert.deepEqual(await result.json(), {
      error: 'Firebase emulator candidate is unavailable.',
    })
  }
  console.log(
    'PASS 6 production-mode hosted Firebase route/API gate checks with require(ESM) disabled; no credentials or hosted backend.'
  )
} catch (error) {
  console.error(logs.slice(-6000))
  throw error
} finally {
  server.kill('SIGTERM')
}
