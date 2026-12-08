// Run with: npm test  (node --experimental-strip-types --test)
// The package's pure helpers, and conventions that tsc and the build cannot see.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readlinkSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import {
  clientIdInputPattern,
  clientIdPattern,
  normalizeClientId,
} from '../startos/clientId.ts'

const read = (path: string): string =>
  readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

// A throwaway GUID: no real client ID belongs in this repository.
const guid = randomUUID()

test('the Microsoft Sign-in action stores a trimmed, lowercased ID', () => {
  assert.equal(normalizeClientId(`  ${guid.toUpperCase()} `), guid)
})

test('an empty field turns Microsoft sign-in off (null)', () => {
  for (const empty of ['', '   ', null, undefined]) {
    assert.equal(normalizeClientId(empty), null)
  }
})

test('the client ID pattern accepts GUIDs only', () => {
  const pattern = new RegExp(clientIdPattern)
  assert.ok(pattern.test(guid))
  assert.ok(pattern.test(guid.toUpperCase()))
  for (const bad of [
    'not-a-guid',
    guid.replaceAll('-', ''),
    guid.slice(0, -1),
    `${guid}x`,
    `g${guid.slice(1)}`,
  ]) {
    assert.ok(!pattern.test(bad), bad)
  }
})

test('the action field also takes a pasted ID with spaces around it', () => {
  const input = new RegExp(clientIdInputPattern)
  const stored = new RegExp(clientIdPattern)
  const pasted = ` ${guid}\t`
  assert.ok(input.test(pasted))
  assert.ok(stored.test(normalizeClientId(pasted) ?? ''))
  for (const bad of ['not-a-guid', ` ${guid}x `, `${guid} ${guid}`, '   ']) {
    assert.ok(!input.test(bad), bad)
  }
})

test('no tracked file holds a real GUID (only the all-zero placeholder)', () => {
  const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' })
    .split('\0')
    .filter((f) => f && f !== 'package-lock.json' && !f.startsWith('upstream-project'))
  const found = files.flatMap((f) => {
    let text: string
    try {
      text = read(f)
    } catch {
      return [] // symlinks into the submodule, directories
    }
    return [...text.matchAll(new RegExp(clientIdPattern.slice(1, -1), 'g'))]
      .map((m) => m[0])
      .filter((g) => !/^[0-]+$/.test(g))
      .map((g) => `${f}: ${g}`)
  })
  assert.deepEqual(found, [])
})

test('the image and the package agree on the port and the user', () => {
  const dockerfile = read('upstream-project/Dockerfile')
  const utils = read('startos/utils.ts')
  assert.match(dockerfile, /--uid 1000 --gid 1000/)
  assert.match(dockerfile, /useradd [^\n]*--shell \S+ brokerbane\b/)
  assert.match(utils, /runUser = 'brokerbane'/)
  assert.match(utils, /runUid = '1000'/)
  assert.match(utils, /uiPort = 8080/)
})

test("LICENSE and icon.svg are upstream's, and the manifest names the license", () => {
  for (const [link, target] of [
    ['LICENSE', 'upstream-project/LICENSE'],
    ['icon.svg', 'upstream-project/web/assets/favicon.svg'],
  ]) {
    assert.equal(readlinkSync(new URL(`../${link}`, import.meta.url)), target)
  }
  const match = read('startos/manifest/index.ts').match(/license:\s*'([^']+)'/)
  assert.equal(match?.[1], 'MIT')
  assert.match(read('LICENSE'), /^MIT License\n/)
})

test('the package version starts with the submodule version', () => {
  const upstream = read('upstream-project/pyproject.toml').match(
    /^version = "([^"]+)"/m,
  )?.[1]
  const pkg = read('startos/versions/current.ts').match(
    /version: '([^:']+):\d+'/,
  )?.[1]
  assert.ok(upstream)
  assert.equal(pkg, upstream)
})

// Start9's README guide: fixed headings, verbatim and in order.
const REQUIRED_HEADINGS = [
  'Table of Contents',
  'Image and Container Runtime',
  'Volume and Data Layout',
  'File Models',
  'Dependencies',
  'Network Access and Interfaces',
  'Installation and First-Run Flow',
  'Actions',
  'Tasks',
  'Health Checks',
  'Backups and Restore',
  'Limitations and Differences',
  'Quick Reference for AI Consumers',
]

test('README uses the required heading set, in order', () => {
  const headings = [...read('README.md').matchAll(/^## (.+)$/gm)].map(
    (m) => m[1],
  )
  assert.deepEqual(headings, REQUIRED_HEADINGS)
})

test('every README section but the contents opens with prose', () => {
  const sections = read('README.md').split(/^## /m).slice(1)
  for (const section of sections) {
    const [heading, ...rest] = section.split('\n')
    if (heading === 'Table of Contents') continue
    const first = rest.find((line) => line.trim() !== '') ?? ''
    assert.match(first, /^[A-Za-z`]/, `${heading} starts with: ${first}`)
    assert.doesNotMatch(first, /^(- |\| |```|\d+\. )/, heading)
  }
})

// Start9's README and instructions guides: no version numbers anywhere.
// Dotted IPv4 addresses (0.0.0.0, 127.0.0.1) are not versions.
for (const file of ['README.md', 'instructions.md']) {
  test(`${file} contains no version numbers`, () => {
    const text = read(file).replace(/\b\d+\.\d+\.\d+\.\d+\b/g, '')
    assert.deepEqual(text.match(/\bv?\d+\.\d+(\.\d+)?\b/g) ?? [], [])
  })
}
