import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { setTimeout } from 'node:timers/promises'

const manifestPath = new URL('../package.json', import.meta.url)
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
const registry = new URL(encodeURIComponent(manifest.name), 'https://registry.npmjs.org/')
const releaseVersion = /^0\.0\.([1-9]\d*)$/
const registryPropagationMs = 3 * 60_000
const registryPollMs = 5000

function patch(version) {
  const match = releaseVersion.exec(version)
  const number = Number(match?.[1])
  if (!Number.isSafeInteger(number)) throw new Error(`Expected a 0.0.N release version, got ${version}.`)
  return number
}

async function packageMetadata() {
  const response = await fetch(registry, {
    headers: { 'Cache-Control': 'no-cache' },
    signal: AbortSignal.timeout(15_000),
  })
  if (response.status === 404) return { versions: {} }
  if (!response.ok) throw new Error(`npm registry returned HTTP ${response.status}.`)
  return response.json()
}

function publishedVersion(metadata, version, integrity) {
  const published = metadata.versions[version]
  if (!published) return false
  if (published.dist.integrity !== integrity) {
    throw new Error(`${manifest.name}@${version} already exists with a different tarball.`)
  }
  return true
}

const [command, input, tarball] = process.argv.slice(2)
if (command === 'prepare') {
  const version = input === undefined ? manifest.version : input.slice(1)
  patch(version)
  if (input !== undefined && input !== `v${version}`) throw new Error(`Invalid release tag ${input}.`)
  manifest.version = version
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n')
  console.log(version)
} else if (command === 'check' || command === 'verify') {
  const number = patch(input)
  const integrity = 'sha512-' + createHash('sha512').update(readFileSync(tarball)).digest('base64')
  const metadata = await packageMetadata()
  if (publishedVersion(metadata, input, integrity)) {
    console.log('published')
  } else if (command === 'check') {
    const versions = Object.keys(metadata.versions).filter((version) => releaseVersion.test(version)).map(patch)
    const next = Math.max(0, ...versions) + 1
    if (number !== next) throw new Error(`The next release must be 0.0.${next}.`)
    console.log('publish')
  } else {
    let found = false
    const deadline = performance.now() + registryPropagationMs
    while (!found && performance.now() < deadline) {
      await setTimeout(registryPollMs)
      found = publishedVersion(await packageMetadata(), input, integrity)
    }
    if (!found) throw new Error(`${manifest.name}@${input} is still unavailable in the public registry.`)
    console.log('published')
  }
} else {
  throw new Error('Use prepare [tag], check <version> <tarball> or verify <version> <tarball>.')
}
