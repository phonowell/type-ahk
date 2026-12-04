export const javaScriptValueWire = `
  const frame = (tag, text) => tag + text.length + ':' + text
  const encode = (value, depth = 0, allowBytes = false) => {
    if (depth > 64) throw new TypeError('JavaScript bridge data is circular or too deeply nested')
    if (value === undefined) return 'u'
    if (value === null) return 'z'
    if (typeof value === 'boolean') return value ? 't' : 'f'
    if (typeof value === 'number' && Number.isFinite(value)) {
      return frame('n', Object.is(value, -0) ? '-0' : String(value))
    }
    if (typeof value === 'string') {
      let units = ''
      for (let index = 0; index < value.length; index++) units += value.charCodeAt(index).toString(16).padStart(4, '0')
      return frame('s', units)
    }
    if (allowBytes && value instanceof Uint8Array) {
      let bytes = ''
      for (const byte of value) bytes += byte.toString(16).padStart(2, '0')
      return frame('b', bytes)
    }
    if (Array.isArray(value)) {
      let output = 'a' + value.length + ':'
      for (let index = 0; index < value.length; index++) {
        if (!Object.hasOwn(value, index)) throw new TypeError('JavaScript bridge arrays must be dense')
        output += encode(value[index], depth + 1, allowBytes)
      }
      return output
    }
    if (typeof value === 'object' && [Object.prototype, null].includes(Object.getPrototypeOf(value))) {
      const entries = Object.entries(value)
      return 'o' + entries.length + ':' + entries.map(([key, item]) => encode(key) + encode(item, depth + 1, allowBytes)).join('')
    }
    throw new TypeError('JavaScript bridge values must be finite numbers or copyable data')
  }

  function decodeValue(payload, allowBytes = false) {
    let offset = 0
    return decode()

    function decode() {
    const tag = payload[offset++]
    if (tag === 'u') return undefined
    if (tag === 'z') return null
    if (tag === 't' || tag === 'f') return tag === 't'
    const separator = payload.indexOf(':', offset)
    if (separator < 0) throw new Error('Invalid JavaScript bridge data')
    const length = Number(payload.slice(offset, separator))
    offset = separator + 1
    if (tag === 'a') return Array.from({ length }, decode)
    if (tag === 'o') return Object.fromEntries(Array.from({ length }, () => [decode(), decode()]))
    const text = payload.slice(offset, offset + length)
    offset += length
    if (tag === 'n') return Number(text)
    if (tag === 'b' && allowBytes) {
      const bytes = new Uint8Array(length / 2)
      for (let index = 0; index < bytes.length; index++) bytes[index] = parseInt(text.slice(index * 2, index * 2 + 2), 16)
      return bytes
    }
    if (tag !== 's') throw new Error('Invalid JavaScript bridge data')
    let value = ''
    for (let index = 0; index < text.length; index += 4) value += String.fromCharCode(parseInt(text.slice(index, index + 4), 16))
      return value
    }
  }
`

export const javaScriptWire = javaScriptValueWire + `
globalThis.typeAhkInvoke = (name, payload) => {
  try {
    return 'r' + encode(Reflect.apply(typeAhkPackages[name], undefined, decodeValue(payload, true)), 0, true)
  } catch (error) {
    return 'e' + encode(error instanceof Error ? String(error.message) : String(error))
  }
}
`
