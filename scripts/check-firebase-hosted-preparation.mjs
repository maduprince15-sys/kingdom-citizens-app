import { readFileSync } from 'node:fs'
import {
  validateFirebaseHostedPreparation,
  prepareFirebaseAndroidAuth,
} from './lib/firebase-hosted-preparation.mjs'
try {
  const path = process.argv[2] || 'docs/firebase-hosted-test.example.json'
  if (process.argv.length > 3) throw new Error()
  const input = JSON.parse(readFileSync(path, 'utf8'))
  const result = validateFirebaseHostedPreparation(input)
  // Deliberately print only safe readiness fields, not file contents or project metadata.
  console.log(
    JSON.stringify(
      {
        ...result,
        androidPlanPrepared:
          result.status === 'READY_FOR_REVIEW' &&
          prepareFirebaseAndroidAuth(input).enabled === false,
      },
      null,
      2
    )
  )
  process.exitCode = result.status === 'BLOCKED' ? 2 : 0
} catch {
  console.error(
    'BLOCKED: Invalid Firebase preparation file. No hosted access was attempted.'
  )
  process.exitCode = 1
}
