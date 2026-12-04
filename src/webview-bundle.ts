import { readFileSync, readdirSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import type ts from 'typescript'
import { fail } from './frontend/diagnostic.js'
import { javaScriptValueWire } from './javascript-wire.js'

const runtime = new URL('../native/webview/', import.meta.url)
const nativeFile = (name: string) => readFileSync(new URL(name, runtime))
const clientName = 'type-ahk-webview.js'
const quote = (value: string) => '"' + value.replaceAll('`', '``').replaceAll('"', '`"') + '"'
const payload = (bytes: Buffer) => '[' + (bytes.toString('base64').match(/.{1,2048}/g) ?? []).map(quote).join(',\n        ') + ']'

export function bundleWebView(pages: readonly ts.StringLiteralLike[]): string {
  const client = Buffer.from(javaScriptValueWire + nativeFile('client.js').toString('utf8'))
  const directories = new Map<string, number>()
  const definitions = pages.map((page) => {
    const entry = resolve(dirname(page.getSourceFile().fileName), page.text)
    const directory = dirname(entry)
    let index = directories.get(directory)
    try {
      readFileSync(entry)
      if (index === undefined) {
        index = directories.size + 1
        directories.set(directory, index)
        return [index, basename(entry), [
          '[' + quote(clientName) + ', ' + payload(client) + ']',
          ...readDirectory(directory),
        ]]
      }
      return [index, basename(entry), []]
    } catch (error) {
      return fail(page, 'Could not package WebView page: ' + (error instanceof Error ? error.message : String(error)))
    }
  })
  const folders = definitions.filter(([, , entries]) => (entries as string[]).length)
  const binary = payload(nativeFile('WebView2Loader.dll'))
  const license = nativeFile('MICROSOFT-LICENSE.txt').toString('utf8').trim().split(/\r?\n/).map(line => '; ' + line).join('\n')
  return [
    license, nativeFile('host.ahk').toString('utf8'),
    'ts_runtime_webViewEntries() => [' + definitions.map(([index, page]) => '[' + index + ', ' + quote(page as string) + ']').join(', ') + ']',
    'ts_runtime_webViewFolders() => [\n    [' + folders.map(([, , entries]) => (entries as string[]).join(',\n    ')).join('],\n    [') + ']\n]',
    'ts_runtime_webViewLoader() => ' + binary,
  ].join('\n\n')
}

function readDirectory(directory: string, prefix = ''): string[] {
  return readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name)).flatMap(entry => {
    if (entry.name.startsWith('.') || entry.name === 'node_modules') return []
    if (entry.name.toLowerCase() === clientName) throw new Error(clientName + ' is reserved for the WebView client.')
    if (entry.isSymbolicLink() || /[<>:"/\\|?*\x00-\x1f]/.test(entry.name)) {
      throw new Error('Unsupported WebView resource name: ' + entry.name)
    }
    const path = join(directory, entry.name)
    const name = prefix + entry.name
    if (entry.isDirectory()) return readDirectory(path, name + '/')
    return entry.isFile() ? ['[' + quote(name) + ', ' + payload(readFileSync(path)) + ']'] : []
  })
}
