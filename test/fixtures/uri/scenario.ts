export function uriOperations(): string {
  const reserved = ";/?:@&=+$,#"
  const text = "https://示例.test/a b?q=😀#锚点"
  const malformed = ['%', '%C0%AF', '%E2%82', '%ED%A0%80', '%F4%90%80%80', '%E2x', '%FF', '%1\uD800', '%E0%\uDC00A%A0', '%1\n']
  const outcomes = malformed.map(value => {
    try {
      return decodeURIComponent(value)
    } catch (error) {
      return error instanceof URIError ? error.name : 'wrong error'
    }
  })
  let surrogate = ''
  try {
    encodeURIComponent('\uD800')
  } catch (error) {
    surrogate = error instanceof URIError ? error.name : 'wrong error'
  }
  return [encodeURI(text), encodeURIComponent(text), encodeURI(reserved), encodeURIComponent(reserved),
    decodeURI('%2f%3f%23%3b%25'), decodeURIComponent('%2f%3f%23%3b%25'),
    decodeURI(encodeURI(text)), decodeURIComponent(encodeURIComponent(text)),
    decodeURIComponent('%7e%21%c3%A9'), encodeURI((123 as never)), ...outcomes, surrogate,
    legacyAndReflection()].join('/')
}

function legacyAndReflection(): string {
  const encode = encodeURIComponent
  const decode = decodeURI
  const legacy = escape
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'escape')!
  return [encode === globalThis.encodeURIComponent, decode.name, decode.length, encode('a b'),
    legacy === globalThis.escape, descriptor.writable, descriptor.enumerable, descriptor.configurable,
    legacy('A_*+-./@ é😀'), unescape('%2A%u00e9%uD83D%uDE00%u123q%U1234%2g'), unescape('%uD800').charCodeAt(0)].join(':')
}
