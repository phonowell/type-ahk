import { writeFileSync } from 'node:fs'
import { createServer } from 'node:http'

const server = createServer((request, response) => {
  const match = /^\/(\d+-\d+)$/.exec(request.url)
  if (request.method !== 'GET' || !match) {
    response.writeHead(404).end()
    return
  }
  response.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' })
  response.end('ack-' + match[1])
})

server.listen(0, '127.0.0.1', () => {
  writeFileSync(process.argv[2], 'http://127.0.0.1:' + server.address().port)
  console.log('ready')
})
