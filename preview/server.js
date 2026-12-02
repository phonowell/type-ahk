import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { relative, resolve, sep } from 'node:path'
import { compileProgram } from '../dist/compiler.js'
import { workspace } from './examples.js'

const address = '127.0.0.1'
const root = resolve('.type-ahk-preview')
const maxSourceBytes = 256 * 1024
const page = readFileSync(new URL('./index.html', import.meta.url))

function send(response, status, type, body) {
  response.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' })
  response.end(body)
}

function isFileName(name) {
  return typeof name === 'string' && /\.(ts|ahk)$/.test(name) &&
    name.split('/').every((part) => part && part !== '.' && part !== '..' && !/[\\:*?"<>|\x00-\x1f]/.test(part))
}

function parseProject(body, contentType) {
  const project = contentType === 'application/json'
    ? JSON.parse(body)
    : { entry: 'preview.ts', files: { 'preview.ts': body } }
  if (!isFileName(project?.entry) || !project.entry.endsWith('.ts') ||
      project.entry.endsWith('.d.ts') || !project.files || typeof project.files !== 'object') {
    throw new Error('Provide a TypeScript entry and project files.')
  }
  const files = Object.entries(project.files)
  if (!Object.hasOwn(project.files, project.entry) || files.length > 100 ||
      files.some(([name, source]) => !isFileName(name) || typeof source !== 'string')) {
    throw new Error('Project files must use unique, relative .ts and .ahk paths.')
  }
  const entry = resolve(root, project.entry)
  const sources = new Map(files.map(([name, source]) => [resolve(root, name), source]))
  return { entry, sources }
}

export function createPreviewServer() {
  const server = createServer(async (request, response) => {
    if (request.headers.host !== address + ':' + server.address().port) {
      return send(response, 403, 'text/plain', 'Open the preview URL printed by the server.')
    }
    if (request.method === 'GET' && request.url === '/') {
      return send(response, 200, 'text/html; charset=utf-8', page)
    }
    if (request.method === 'GET' && request.url === '/examples/workspace') {
      return send(response, 200, 'application/json; charset=utf-8', JSON.stringify(workspace))
    }
    if (request.method !== 'POST' || request.url !== '/compile') {
      return send(response, 404, 'text/plain', 'Not found')
    }
    const origin = request.headers.origin
    if (origin && origin !== 'http://' + request.headers.host) {
      return send(response, 403, 'text/plain', 'Use the local preview page.')
    }
    try {
      const chunks = []
      let bytes = 0
      for await (const chunk of request.iterator({ destroyOnReturn: false })) {
        bytes += chunk.length
        if (bytes > maxSourceBytes) {
          request.resume()
          return send(response, 413, 'text/plain', 'TypeScript source exceeds 256 KiB.')
        }
        chunks.push(chunk)
      }
      let project
      try {
        project = parseProject(Buffer.concat(chunks).toString('utf8'), request.headers['content-type'])
      } catch (error) {
        return send(response, 400, 'text/plain', error.message)
      }
      const { entry, sources } = project
      const result = compileProgram(entry, entry.replace(/\.ts$/, '.ahk'), { input: sources })
      if (!result.ok) {
        for (const diagnostic of result.diagnostics) {
          if (diagnostic.file) diagnostic.file = relative(root, diagnostic.file).split(sep).join('/')
        }
      }
      return send(response, 200, 'application/json; charset=utf-8', JSON.stringify(result))
    } catch (error) {
      console.error(error)
      return send(response, 500, 'text/plain', 'The compiler could not complete this request.')
    }
  })
  return server
}

if (process.argv[1] && import.meta.filename === resolve(process.argv[1])) {
  const server = createPreviewServer()
  server.listen(0, address, () => {
    console.log('TypeScript to AutoHotkey preview · http://' + address + ':' + server.address().port + '/')
  })
}
