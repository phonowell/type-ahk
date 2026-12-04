const transport = window.chrome.webview
const handlers = new Map()
const pending = new Map()
let requestId = 0

export function expose(name, handler) {
  handlers.set(name, handler)
  return () => handlers.delete(name)
}

export function callHost(name, ...args) {
  return new Promise((resolve, reject) => {
    const id = String(++requestId)
    const message = encode(['call', id, name, args])
    const timeout = setTimeout(() => {
      pending.delete(id)
      reject(new Error('WebView host did not reply'))
    }, 15000)
    pending.set(id, { resolve, reject, timeout })
    try {
      transport.postMessage(message)
    } catch (error) {
      pending.delete(id)
      clearTimeout(timeout)
      reject(error)
    }
  })
}

transport.addEventListener('message', async ({ data }) => {
  if (typeof data !== 'string') return
  let message
  try { message = decodeValue(data) } catch { return }
  const [kind, id, name, args] = message
  if (kind === 'ok' || kind === 'error') {
    const request = pending.get(id)
    if (!request) return
    pending.delete(id)
    clearTimeout(request.timeout)
    if (kind === 'ok') request.resolve(name)
    else request.reject(new Error(name))
  } else if (kind === 'call') {
    try {
      const handler = handlers.get(name)
      if (!handler) throw new Error('Unknown page action: ' + name)
      transport.postMessage(encode(['ok', id, await handler(...args)]))
    } catch (error) {
      transport.postMessage(encode(['error', id, String(error?.message ?? error)]))
    }
  }
})
