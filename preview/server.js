import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { basename, resolve } from 'node:path'
import { compileProgram } from '../dist/compiler.js'

const address = '127.0.0.1'
const entry = resolve('preview.ts')
const output = resolve('preview.ahk')
const maxSourceBytes = 256 * 1024
const page = readFileSync(new URL('./index.html', import.meta.url))

function send(response, status, type, body) {
  response.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' })
  response.end(body)
}

export function createPreviewServer() {
  const server = createServer(async (request, response) => {
    if (request.headers.host !== address + ':' + server.address().port) {
      return send(response, 403, 'text/plain', 'Open the preview URL printed by the server.')
    }
    if (request.method === 'GET' && request.url === '/') {
      return send(response, 200, 'text/html; charset=utf-8', page)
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
      const result = compileProgram(entry, output, { input: Buffer.concat(chunks).toString('utf8') })
      if (!result.ok) {
        for (const diagnostic of result.diagnostics) {
          if (diagnostic.file) diagnostic.file = basename(diagnostic.file)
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
