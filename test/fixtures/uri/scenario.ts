export function uriOperations(): string {
  const reserved = ";/?:@&=+$,#"
  const text = "https://示例.test/a b?q=😀#锚点"
  const malformed = ['%', '%C0%AF', '%E2%82', '%ED%A0%80', '%F4%90%80%80', '%E2x', '%FF']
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
    decodeURIComponent('%7e%21%c3%A9'), encodeURI((123 as never)), ...outcomes, surrogate].join('/')
}
