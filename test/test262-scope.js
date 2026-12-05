import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parse } from 'yaml'

export const revision = '44cb9212bee64bec2775f53af2c988662818eb66'

const directories = ['annexB', 'built-ins', 'intl402', 'language']
const laterFeatures = {
  'ECMA-262 16th edition': [
    'Atomics.pause', 'Float16Array', 'RegExp.escape', 'explicit-resource-management', 'import-attributes',
    'iterator-helpers', 'json-modules', 'promise-try', 'regexp-duplicate-named-groups', 'regexp-modifiers', 'set-methods',
  ],
  'ECMA-262 17th edition': [
    'Array.fromAsync', 'Error.isError', 'Math.sumPrecise', 'Temporal', 'joint-iteration', 'uint8array-base64', 'upsert',
  ],
  'ECMA-402 12th or later edition': ['Intl.DurationFormat', 'canonical-tz'],
  'TC39 proposal': [
    'Intl.Era-monthcode', 'Intl.Locale-info', 'ShadowRealm', 'await-dictionary', 'decorators', 'error-stack-accessor',
    'export-defer', 'immutable-arraybuffer', 'import-bytes', 'import-defer', 'import-text', 'iterator-chunking',
    'iterator-includes', 'Iterator.prototype.join', 'iterator-sequencing', 'json-parse-with-source',
    'legacy-regexp', 'nonextensible-applies-to-private', 'source-phase-imports', 'source-phase-imports-module-source',
  ],
}

const exclusions = new Map(Object.entries(laterFeatures)
  .flatMap(([edition, features]) => features.map(feature => [feature, edition])))

export function inventory(root) {
  return directories.flatMap(directory => {
    const folder = join(root, 'test', directory)
    return readdirSync(folder, { recursive: true, withFileTypes: true })
      .filter(entry => entry.isFile() && entry.name.endsWith('.js'))
      .map(entry => join(entry.parentPath, entry.name))
  }).map(file => {
    const path = file.slice(join(root, 'test').length + 1).replaceAll('\\', '/')
    if (path.endsWith('_FIXTURE.js')) return { path, scope: 'fixture' }
    const source = readFileSync(file, 'utf8')
    const frontMatter = /\/\*---([\s\S]*?)---\*\//.exec(source)
    if (!frontMatter) return { path, scope: 'review', metadataError: 'Missing Test262 frontmatter' }
    let meta
    try {
      meta = parse(frontMatter[1].replace(/\r\n?/g, '\n')) ?? {}
    } catch (error) {
      return { path, scope: 'review', metadataError: String(error) }
    }
    const { flags = [], features = [], includes = [], esid: clause, negative } = meta
    const mode = flags.includes('module') ? 'module' : flags.includes('raw') ? 'raw' : 'strict'
    const outsideEdition = features.find(feature => exclusions.has(feature))
    const common = { path, clause, mode, flags, features, includes, negative }
    if (flags.includes('noStrict')) return { ...common, scope: 'excluded', reason: 'Test262 noStrict' }
    if (outsideEdition) return { ...common, scope: 'excluded', reason: exclusions.get(outsideEdition), feature: outsideEdition }
    return { ...common, scope: 'included' }
  }).sort((left, right) => left.path < right.path ? -1 : left.path > right.path ? 1 : 0)
}
