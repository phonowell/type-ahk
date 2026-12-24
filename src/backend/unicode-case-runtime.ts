import { casedData, caseIgnorableData, lowercaseData, unicodeCaseLicense, uppercaseData } from './unicode-case-data.js'

// Encode runs of single-code-point mappings with a constant stride
// and delta. Keep full expansions and isolated entries verbatim.
function packMappings(data: string): string {
  const rows = data.split(';').filter(Boolean).map(row => {
    const [key, value] = row.split(':')
    const point = parseInt(key!, 16)
    return { row, point, delta: value!.includes(' ') ? NaN : parseInt(value!, 16) - point }
  })
  const result: string[] = []
  for (let i = 0; i < rows.length;) {
    const first = rows[i]!
    const stride = (rows[i + 1]?.point ?? 0) - first.point
    let end = i + 1
    while (end < rows.length && rows[end]!.delta === first.delta &&
      rows[end]!.point === first.point + (end - i) * stride) end++
    if (end - i >= 3) {
      result.push([first.point, stride, end - i, first.delta].join(':'))
      i = end
    } else {
      result.push(first.row)
      i++
    }
  }
  return result.join(';')
}

function dataLoader(name: string, parse: string, data: string): string {
  const chunks = (parse === 'caseMappings' ? packMappings(data) : data).match(/.{1,1024}/g)!
  return [
    'ts_runtime_' + name + '() {',
    ...chunks.map((chunk, index) => '    data ' + (index === 0 ? ':=' : '.=') + ' "' + chunk + '"'),
    '    return ts_runtime_' + parse + '(data)',
    '}',
  ].join('\n')
}

const notice = unicodeCaseLicense.split(/\r?\n/).map(line => line ? '; ' + line : ';').join('\n')

export const unicodeCaseRuntime = `${notice}

ts_runtime_unicodeCase(value, uppercase, extra*) {
    source := ts_runtime_stringSource(value)
    units := StrLen(source)
    if !units
        return ""
    ; Preserve full Unicode casing and malformed UTF-16 in the table-based path.
    try {
        if RegExMatch(source, "\\A[\\x01-\\x7F]+\\z") {
            VarSetStrCapacity(&mapped, units)
            if DllCall("LCMapStringW", "UInt", 0x007F, "UInt", uppercase ? 0x0200 : 0x0100,
                "Ptr", StrPtr(source), "Int", -1, "Str", mapped, "Int", units + 1, "Int")
                return mapped
        }
    }
    static upper := ts_runtime_uppercaseData()
    static lower := ts_runtime_lowercaseData()
    static cased := ts_runtime_casedData()
    static ignorable := ts_runtime_caseIgnorableData()
    mapping := uppercase ? upper : lower
    output := ""
    index := 1
    precedingCased := false
    while index <= units {
        start := index
        point := ts_runtime_caseCodePoint(source, &index, units)
        if !uppercase && point == 0x03A3 && precedingCased
            && !ts_runtime_caseFollows(source, index, units, cased, ignorable)
            output .= Chr(0x03C2)
        else {
            mapped := mapping.Get(point, "")
            output .= mapped == "" ? SubStr(source, start, index - start) : mapped
        }
        if !uppercase && !ts_runtime_caseContains(ignorable, point)
            precedingCased := ts_runtime_caseContains(cased, point)
    }
    return output
}

ts_runtime_caseMappings(data) {
    result := Map()
    for row in StrSplit(RTrim(data, ";"), ";") {
        parts := StrSplit(row, ":")
        if parts.Length == 4 {
            point := Integer(parts[1])
            Loop Integer(parts[3]) {
                result[point] := Chr(point + parts[4])
                point += parts[2]
            }
            continue
        }
        text := ""
        for point in StrSplit(parts[2], " ")
            text .= Chr(Integer("0x" . point))
        result[Integer("0x" . parts[1])] := text
    }
    return result
}

ts_runtime_caseRanges(data) {
    ranges := []
    for row in StrSplit(RTrim(data, ";"), ";") {
        bounds := StrSplit(row, ":")
        first := Integer("0x" . bounds[1])
        ranges.Push([first, bounds.Length == 1 ? first : Integer("0x" . bounds[2])])
    }
    return ranges
}

ts_runtime_caseContains(ranges, point) {
    first := 1
    last := ranges.Length
    while first <= last {
        middle := (first + last) // 2
        bounds := ranges[middle]
        if point < bounds[1]
            last := middle - 1
        else if point > bounds[2]
            first := middle + 1
        else
            return true
    }
    return false
}

ts_runtime_caseCodePoint(text, &index, size) {
    lead := NumGet(StrPtr(text), (index - 1) * 2, "UShort")
    index += 1
    if lead < 0xD800 || lead > 0xDBFF || index > size
        return lead
    trail := NumGet(StrPtr(text), (index - 1) * 2, "UShort")
    if trail < 0xDC00 || trail > 0xDFFF
        return lead
    index += 1
    return 0x10000 + (lead - 0xD800) * 1024 + trail - 0xDC00
}

ts_runtime_caseFollows(text, index, size, cased, ignorable) {
    while index <= size {
        point := ts_runtime_caseCodePoint(text, &index, size)
        if !ts_runtime_caseContains(ignorable, point)
            return ts_runtime_caseContains(cased, point)
    }
    return false
}

${dataLoader('uppercaseData', 'caseMappings', uppercaseData)}

${dataLoader('lowercaseData', 'caseMappings', lowercaseData)}

${dataLoader('casedData', 'caseRanges', casedData)}

${dataLoader('caseIgnorableData', 'caseRanges', caseIgnorableData)}`
