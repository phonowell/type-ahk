import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'

const address = '127.0.0.1'
const page = readFileSync(new URL('../dist/playground.html', import.meta.url))
const server = createServer((request, response) => {
  if (request.method === 'GET' && request.url === '/') {
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
    response.end(page)
  } else {
    response.writeHead(404)
    response.end()
  }
})
server.listen(0, address, () => {
  console.log('TypeScript to AutoHotkey preview · http://' + address + ':' + server.address().port + '/')
})
