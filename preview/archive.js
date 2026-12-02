import { strToU8, zipSync } from 'fflate'

function encode(text) {
  return strToU8(text.startsWith('\ufeff') ? text : '\ufeff' + text)
}

export function exportScript(project, code) {
  const entry = project.entry.replace(/\.ts$/, '.ahk')
  const filename = entry.split('/').at(-1)
  const libraries = Object.entries(project.files).filter(([name]) => name.endsWith('.ahk') && name !== entry)
  if (!libraries.length) {
    return { filename, bytes: encode(code), type: 'text/plain;charset=utf-8' }
  }
  const destinations = new Map()
  for (const name of [entry, ...libraries.map(([name]) => name)]) {
    const key = name.toLowerCase()
    const other = destinations.get(key)
    if (other) throw new Error(`Windows export paths conflict: ${other} and ${name}.`)
    destinations.set(key, name)
  }
  for (const [key, name] of destinations) {
    const parts = key.split('/')
    parts.pop()
    while (parts.length) {
      const other = destinations.get(parts.join('/'))
      if (other) throw new Error(`Windows export paths conflict: ${other} and ${name}.`)
      parts.pop()
    }
  }
  const files = Object.fromEntries(libraries.map(([name, source]) => [name, encode(source)]))
  files[entry] = encode(code)
  return { filename: filename.replace(/\.ahk$/, '-ahk.zip'), bytes: zipSync(files), type: 'application/zip' }
}
