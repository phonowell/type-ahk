// Only internal runtime classes whose named methods are called directly or
// through literal method names. Host handles and computed protocol dispatch
// stay opaque. Properties, AHK hooks and callable objects are always roots.
const internal = new Set([
  'proxy', 'recorddata', 'recordmap', 'dataview', 'bytebuffer', 'typedview',
  'typedarray', 'weaktargetstate', 'modulegraph', 'modulenamespace',
  'directionalmatch', 'regexpdata', 'regexpstate', 'regexp', 'atomicwaiter',
  'patterniterator', 'protocoliterator', 'intrinsicfunction',
])

export function internalMethods(symbol: string, text: string) {
  if (!internal.has(symbol.slice('ts_runtime_'.length))) return []
  const methods = []
  for (const match of text.matchAll(/^    (?:static )?(\w+)\([^()\n]*\) (=>|\{)/gm)) {
    const key = match[1]!.toLowerCase()
    if (/^(?:__|ts_runtime_|call$)/.test(key)) continue
    const block = match[2] === '{'
    const end = text.indexOf(block ? '\n    }' : '\n', match.index)
    if (end < 0) continue
    const stop = block ? end + 6 : end
    // An expression can continue on a following indented line.
    if (!block && /^\n        /.test(text.slice(stop))) continue
    methods.push({ key, body: text.slice(match.index, stop) })
  }
  return methods
}

// Receiver identity can be lost through AHK inheritance, so keep every
// matching implementation. Literal references include bound callbacks.
export function memberReferences(text: string, live: Set<string>) {
  for (const match of text.matchAll(/[."'\u0060](\w+)\b/g)) live.add(match[1]!.toLowerCase())
}
