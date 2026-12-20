#!/usr/bin/env node
// Generates a VAPID key pair for Web Push game alerts and writes
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT
// into BOTH .dev.vars (Vite dev server) and functions/.env (Firebase Functions; deployed as env).
// Existing lines for those three keys are replaced; every other line is kept. Both files are
// gitignored. The private key is never printed.
//
//   node scripts/vapid-keys.mjs              # new pair (existing subscriptions stop working!)
//   node scripts/vapid-keys.mjs --if-missing # only when .dev.vars has no key yet
//   node scripts/vapid-keys.mjs --subject mailto:you@example.com
//
// Rotating keys invalidates every existing browser subscription: users must turn alerts on again.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { generateVAPIDKeys } from 'web-push'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const targets = [join(root, '.dev.vars'), join(root, 'functions', '.env')]
const args = process.argv.slice(2)
const subjectIdx = args.indexOf('--subject')
const subject = subjectIdx >= 0 ? args[subjectIdx + 1] : 'https://whodey-tracker.web.app/'
if (!subject || !/^(mailto:|https:\/\/)/.test(subject)) {
  console.error('VAPID subject must start with mailto: or https://')
  process.exit(1)
}

const read = (f) => (existsSync(f) ? readFileSync(f, 'utf8') : '')
if (args.includes('--if-missing') && /^VAPID_PRIVATE_KEY=\S+/m.test(read(targets[0]))) {
  console.log('.dev.vars already has VAPID keys; nothing to do.')
  process.exit(0)
}

const { publicKey, privateKey } = generateVAPIDKeys()
const values = { VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey, VAPID_SUBJECT: subject }

for (const file of targets) {
  const kept = read(file)
    .split(/\r?\n/)
    .filter((line) => !/^\s*VAPID_(PUBLIC_KEY|PRIVATE_KEY|SUBJECT)\s*=/.test(line))
  while (kept.length && kept[kept.length - 1] === '') kept.pop()
  const lines = [...kept, ...Object.entries(values).map(([k, v]) => `${k}=${v}`)]
  writeFileSync(file, lines.join('\n') + '\n', { mode: 0o600 })
  console.log(`wrote VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT to ${file.slice(root.length + 1)}`)
}
console.log(`public key: ${publicKey}`)
console.log('private key: written to the files above (not shown). Keep both files out of git.')
