import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { hotkey, workspace } from './examples.js'

const require = createRequire(import.meta.url)
const projectRoot = fileURLToPath(new URL('..', import.meta.url))
const compilerLibrary = dirname(require.resolve('typescript'))
const standardDeclarations = Object.fromEntries(
  readdirSync(compilerLibrary).filter((name) => /^lib\.[\w.]+\.d\.ts$/.test(name)).map((name) => [
    '/typescript/lib/' + name, readFileSync(join(compilerLibrary, name), 'utf8'),
  ]),
)
standardDeclarations['/type-ahk/ahk.d.ts'] = readFileSync(new URL('../types/ahk.d.ts', import.meta.url), 'utf8')

const result = await build({
  entryPoints: [fileURLToPath(new URL('./worker.js', import.meta.url))],
  bundle: true,
  minify: true,
  format: 'iife',
  platform: 'browser',
  target: 'es2022',
  legalComments: 'inline',
  alias: { 'node:path': 'path-browserify' },
  external: ['crypto', 'fs', 'inspector', 'os', 'path', 'perf_hooks', 'source-map-support'],
  define: { PREVIEW_DECLARATIONS: JSON.stringify(standardDeclarations) },
  absWorkingDir: projectRoot,
  write: false,
})
const source = result.outputFiles[0].text
const editor = await build({
  entryPoints: [fileURLToPath(new URL('./editor.js', import.meta.url))],
  bundle: true,
  minify: true,
  format: 'iife',
  platform: 'browser',
  target: 'es2022',
  absWorkingDir: projectRoot,
  metafile: true,
  write: false,
})
const page = readFileSync(new URL('./index.html', import.meta.url), 'utf8')
const editorPackages = new Set()
for (const input of Object.keys(editor.metafile.inputs)) {
  const path = input.replaceAll('\\', '/')
  const match = /^(.*\bnode_modules\/(?:@[^/]+\/)?[^/]+)\//.exec(path)
  if (match) editorPackages.add(match[1])
}
const notices = [
  readFileSync(new URL('../LICENSE', import.meta.url), 'utf8'),
  readFileSync(join(compilerLibrary, '../LICENSE.txt'), 'utf8'),
  readFileSync(join(compilerLibrary, '../ThirdPartyNoticeText.txt'), 'utf8'),
  readFileSync(join(dirname(require.resolve('path-browserify')), 'LICENSE'), 'utf8'),
  ...[...editorPackages].sort().map((path) => readFileSync(join(projectRoot, path, 'LICENSE'), 'utf8')),
].join('\n\n')

function embedded(id, value) {
  return '<script id="' + id + '" type="application/json">' +
    JSON.stringify(value).replaceAll('<', '\\u003c') + '</script>'
}

const output = page.replace('<!-- preview data -->', () => [
  embedded('hotkey-example', hotkey),
  embedded('workspace-example', workspace),
  embedded('worker-source', source),
  embedded('third-party-notices', notices),
].join('\n')).replace('<!-- editor code -->', () => '<script>' + editor.outputFiles[0].text + '</script>')
writeFileSync(new URL('../dist/playground.html', import.meta.url), output, 'utf8')
console.log('dist/playground.html')
