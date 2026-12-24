import { installMethods } from './method-table.js'

const strings = new Map<string, number>([
  ['toString', 0], ['valueOf', 0], ['concat', 1], ['trim', 0], ['repeat', 1],
  ['padStart', 1], ['padEnd', 1], ['at', 1], ['charAt', 1], ['charCodeAt', 1],
  ['codePointAt', 1], ['slice', 2], ['substring', 2], ['substr', 2], ['indexOf', 1], ['lastIndexOf', 1],
  ['includes', 1], ['startsWith', 1], ['endsWith', 1],
])
const lengths = new Map([
  ['split', 2], ['replace', 2], ['replaceAll', 2], ['search', 1], ['match', 1], ['matchAll', 1],
  ['trimStart', 0], ['trimEnd', 0], ['normalize', 0], ['isWellFormed', 0], ['toWellFormed', 0],
  ['toUpperCase', 0], ['toLowerCase', 0], ['toLocaleUpperCase', 0], ['toLocaleLowerCase', 0], ['localeCompare', 1],
  ...strings,
] as const)
const html = [
  ['anchor', 'a', 'name'], ['big', 'big', ''], ['blink', 'blink', ''], ['bold', 'b', ''],
  ['fixed', 'tt', ''], ['fontcolor', 'font', 'color'], ['fontsize', 'font', 'size'],
  ['italics', 'i', ''], ['link', 'a', 'href'], ['small', 'small', ''], ['strike', 'strike', ''],
  ['sub', 'sub', ''], ['sup', 'sup', ''],
] as const

export function stringPrototype(keys?: ReadonlySet<string>) {
  const wants = (key: string) => !keys || keys.has(key) ||
    (key === 'trimStart' && keys.has('trimLeft')) || (key === 'trimEnd' && keys.has('trimRight'))
  const selected = [...lengths].filter(([key]) => wants(key))
  const tags = html.filter(([key]) => wants(key))
  const definitions = `    for spec in [
${selected.map(([key, length]) => `        ["${key}", ${length}.0, ${strings.has(key)}]`).join(',\n')}
    ] {
        callback := ts_runtime_stringPrototypeMethod.Bind(spec[1], spec[3])
        method := ts_runtime_IntrinsicFunction(spec[1], spec[2], callback, false, true)
        ts_runtime_intrinsicProperty(prototype, spec[1], method)
    }${tags.length ? `
    for spec in [
${tags.map(([key, tag, attribute]) => `        ["${key}", "${tag}", "${attribute}"]`).join(',\n')}
    ] {
        callback := ts_runtime_stringHtml.Bind(spec[2], spec[3])
        method := ts_runtime_IntrinsicFunction(spec[1], spec[3] == "" ? 0.0 : 1.0, callback, false, true)
        ts_runtime_intrinsicProperty(prototype, spec[1], method)
    }` : ''}`
  const simple = selected.every(([key]) => key === 'toString' || key === 'valueOf') && !tags.length
  const registrations = simple ? installMethods('prototype', [
    ['toString', 0, 'ts_runtime_stringSource'], ['valueOf', 0, 'ts_runtime_stringSource'],
  ]) : definitions + [['trimLeft', 'trimStart'], ['trimRight', 'trimEnd']].map(([alias, key]) =>
    wants(alias!) ? `\n    ts_runtime_intrinsicProperty(prototype, "${alias}", prototype["${key}"])` : '').join('')
  const cases = (rows: [string[], string][], fallback?: string) => {
    const branches = rows.filter(([names]) => names.some(wants)).map(([names, body]) =>
      `    case ${names.map(name => JSON.stringify(name)).join(', ')}: return ${body}`)
    if (fallback) {
      if (!branches.length) return '    return ' + fallback
      branches.push('    default: return ' + fallback)
    }
    return branches.length ? `    switch method {\n${branches.join('\n')}\n    }` : ''
  }
  const patterns = cases(['split', 'replace', 'replaceAll', 'search'].map(key =>
    [[key], `ts_runtime_string${key[0]!.toUpperCase() + key.slice(1)}(receiver, args*)`]))
  const conversions = cases([
    [['toUpperCase', 'toLowerCase'], 'ts_runtime_unicodeCase(text, method == "toUpperCase", args*)'],
    [['toLocaleUpperCase', 'toLocaleLowerCase'], 'ts_runtime_intlCase(method == "toLocaleUpperCase", text, args*)'],
    [['localeCompare'], 'ts_runtime_intlCompare(text, args*)'],
  ], ['trimStart', 'trimEnd', 'normalize', 'isWellFormed', 'toWellFormed'].some(wants)
    ? 'ts_runtime_stringUnicode(method, text, args*)' : undefined)
  return `ts_runtime_installStringPrototype(prototype) {
${registrations}
    iterator := ts_runtime_IntrinsicFunction("[Symbol.iterator]", 0.0, ts_runtime_stringPrototypeIterator, false, true)
    ts_runtime_intrinsicProperty(prototype, ts_runtime_wellKnownSymbol("iterator"), iterator)
}

ts_runtime_stringReceiver(value) {
    if ts_runtime_isNullish(value)
        throw TypeError("A string method requires a receiver")
    return ts_runtime_stringCoerce(value)
}

ts_runtime_stringPrototypeIterator(receiver, *) {
    return ts_runtime_stringIterator(ts_runtime_stringReceiver(receiver))
}

ts_runtime_stringPrototypeMethod(method, basic, receiver, args*) {
    if method == "toString" || method == "valueOf"
        return ts_runtime_stringSource(receiver)
${wants('match') || wants('matchAll') ? `    if method == "match" || method == "matchAll"
        return ts_runtime_stringMatch(method, receiver, args*)` : ''}
${patterns}
    text := ts_runtime_stringReceiver(receiver)
${selected.some(([key]) => strings.has(key) && key !== 'toString' && key !== 'valueOf') ? `    if basic
        return ts_runtime_stringMethod(method, text, args*)` : ''}
${conversions}
}

ts_runtime_stringHtml(tag, attribute, receiver, argument := unset, *) {
    text := ts_runtime_stringReceiver(receiver)
    opening := "<" . tag
    if attribute != "" {
        quote := Chr(34)
        content := ts_runtime_stringCoerce(argument ?? ts_runtime_undefined())
        opening .= " " . attribute . "=" . quote . StrReplace(content, quote, "&quot;") . quote
    }
    return opening . ">" . text . "</" . tag . ">"
}`

}

export const stringPrototypeRuntime = stringPrototype()
export const stringProtocolRuntime = stringPrototype(new Set(['toString', 'valueOf']))
