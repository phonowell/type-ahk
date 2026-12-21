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

function install(key: string, length: number, implementation: string): string {
  return `    ts_runtime_intrinsicProperty(prototype, "${key}", ts_runtime_IntrinsicFunction("${key}", ${length}.0, ${implementation}, false, true), true, true)`
}

const definitions = [
  ...[...lengths].map(([key, length]) => install(key, length,
    `ts_runtime_stringPrototypeMethod.Bind("${key}", ${strings.has(key) ? 'true' : 'false'})`)),
  ...html.map(([key, tag, attribute]) => install(key, attribute ? 1 : 0, `ts_runtime_stringHtml.Bind("${tag}", "${attribute}")`)),
].join('\n')

export const stringPrototypeRuntime = `ts_runtime_installStringPrototype(prototype) {
${definitions}
    ts_runtime_intrinsicProperty(prototype, "trimLeft", prototype["trimStart"], true, true)
    ts_runtime_intrinsicProperty(prototype, "trimRight", prototype["trimEnd"], true, true)
    iterator := ts_runtime_IntrinsicFunction("[Symbol.iterator]", 0.0, ts_runtime_stringPrototypeIterator, false, true)
    ts_runtime_intrinsicProperty(prototype, ts_runtime_wellKnownSymbol("iterator"), iterator, true, true)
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
    if method == "match" || method == "matchAll"
        return ts_runtime_stringMatch(method, receiver, args*)
    switch method {
    case "split": return ts_runtime_stringSplit(receiver, args*)
    case "replace": return ts_runtime_stringReplace(receiver, args*)
    case "replaceAll": return ts_runtime_stringReplaceAll(receiver, args*)
    case "search": return ts_runtime_stringSearch(receiver, args*)
    }
    text := ts_runtime_stringReceiver(receiver)
    if basic
        return ts_runtime_stringMethod(method, text, args*)
    switch method {
    case "toUpperCase", "toLowerCase": return ts_runtime_unicodeCase(text, method == "toUpperCase", args*)
    case "toLocaleUpperCase", "toLocaleLowerCase": return ts_runtime_intlCase(method == "toLocaleUpperCase", text, args*)
    case "localeCompare": return ts_runtime_intlCompare(text, args*)
    default: return ts_runtime_stringUnicode(method, text, args*)
    }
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
