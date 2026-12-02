import { relative, resolve } from 'node:path'
import { compileProgram } from '../dist/compiler.js'
import { editorService } from '../dist/frontend/editor-service.js'
import { virtualProgram } from '../dist/frontend/virtual-program.js'
import { isEntry, isProjectFile } from './project.js'

const root = '/project'
const libraryDirectory = '/typescript/lib'
const nativeDeclarations = '/type-ahk/ahk.d.ts'
const stdlib = new Map(Object.entries(PREVIEW_DECLARATIONS))

function projectPaths(project) {
  const { entry, files } = project
  if (!isEntry(entry) || !Object.hasOwn(files, entry)) {
    throw new Error('Provide an entry TypeScript file.')
  }
  const paths = new Map(stdlib)
  for (const [name, content] of Object.entries(files)) {
    if (!isProjectFile(name) || typeof content !== 'string') throw new Error('Invalid project file.')
    paths.set(resolve(root, name), content)
  }
  return [resolve(root, entry), root, paths, libraryDirectory, nativeDeclarations]
}

function compile(project) {
  const args = projectPaths(project)
  const [input] = args
  const session = virtualProgram(...args)
  const result = compileProgram(input, input.replace(/\.ts$/, '.ahk'), session)
  if (result.ok) return result
  return { ok: false, diagnostics: result.diagnostics.map((diagnostic) => ({
    ...diagnostic,
    ...(diagnostic.file ? { file: relative(root, diagnostic.file) } : {}),
  })) }
}

let editor
let editorRevision

function queryEditor({ revision, project, kind, file, position }) {
  if (!isProjectFile(file) || !file.endsWith('.ts') || !Object.hasOwn(project.files, file)) return null
  if (editorRevision !== revision) {
    editor?.dispose()
    editor = editorService(...projectPaths(project))
    editorRevision = revision
  }
  const path = resolve(root, file)
  switch (kind) {
    case 'completion': return editor.completion(path, position)
    case 'hover': return editor.hover(path, position)
    case 'definition': {
      for (const definition of editor.definition(path, position)) {
        const name = relative(root, definition.file)
        if (Object.hasOwn(project.files, name)) return { file: name, from: definition.from }
      }
      return null
    }
  }
}

globalThis.onmessage = ({ data }) => {
  const { revision, project, requestId } = data
  const response = requestId === undefined ? { revision } : { revision, requestId }
  try {
    const result = requestId === undefined ? compile(project) : queryEditor(data)
    globalThis.postMessage({ ...response, result })
  } catch (error) {
    globalThis.postMessage({ ...response, error: error.message })
  }
}
