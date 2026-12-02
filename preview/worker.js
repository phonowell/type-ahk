import { relative, resolve } from 'node:path'
import { compileProgram } from '../dist/compiler.js'
import { virtualProgram } from '../dist/frontend/virtual-program.js'

const root = '/project'
const libraryDirectory = '/typescript/lib'
const nativeDeclarations = '/type-ahk/ahk.d.ts'
const stdlib = new Map(Object.entries(PREVIEW_DECLARATIONS))

function isProjectFile(name) {
  return typeof name === 'string' && /\.(ts|ahk)$/.test(name) &&
    name.split('/').every((part) => part && part !== '.' && part !== '..' && !/[\\:*?"<>|\x00-\x1f]/.test(part))
}

function compile(project) {
  const { entry, files } = project
  if (!isProjectFile(entry) || !entry.endsWith('.ts') || entry.endsWith('.d.ts') || !Object.hasOwn(files, entry)) {
    throw new Error('Provide an entry TypeScript file.')
  }
  const paths = new Map(stdlib)
  for (const [name, content] of Object.entries(files)) {
    if (!isProjectFile(name) || typeof content !== 'string') throw new Error('Invalid project file.')
    paths.set(resolve(root, name), content)
  }
  const input = resolve(root, entry)
  const session = virtualProgram(input, root, paths, libraryDirectory, nativeDeclarations)
  const result = compileProgram(input, input.replace(/\.ts$/, '.ahk'), session)
  if (result.ok) return result
  return { ok: false, diagnostics: result.diagnostics.map((diagnostic) => ({
    ...diagnostic,
    ...(diagnostic.file ? { file: relative(root, diagnostic.file) } : {}),
  })) }
}

globalThis.onmessage = ({ data: { revision, project } }) => {
  try {
    globalThis.postMessage({ revision, result: compile(project) })
  } catch (error) {
    globalThis.postMessage({ revision, error: error.message })
  }
}
