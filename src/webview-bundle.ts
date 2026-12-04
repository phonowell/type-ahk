import { lstatSync, readFileSync, readdirSync } from 'node:fs'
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
  const directories = new Map<string, { index: number; resources: string[] }>()
  const entries = pages.map((page) => {
    const entry = resolve(dirname(page.getSourceFile().fileName), page.text)
    const directory = dirname(entry)
    try {
      if (basename(entry).startsWith('.') || !lstatSync(entry).isFile()) {
        throw new Error('The WebView entry must be a regular, non-hidden file.')
      }
      let folder = directories.get(directory)
      if (!folder) {
        folder = {
          index: directories.size + 1,
          resources: [resource(clientName, client), ...readDirectory(directory)],
        }
        directories.set(directory, folder)
      }
      return '[' + folder.index + ', ' + quote(basename(entry)) + ']'
    } catch (error) {
      return fail(page, 'Could not package WebView page: ' + (error instanceof Error ? error.message : String(error)))
    }
  })
  const folders = [...directories.values()].map(({ resources }) => '[' + resources.join(',\n    ') + ']')
  const binary = payload(nativeFile('WebView2Loader.dll'))
  const license = nativeFile('MICROSOFT-LICENSE.txt').toString('utf8').trim().split(/\r?\n/).map(line => '; ' + line).join('\n')
  return [
    license, nativeFile('host.ahk').toString('utf8'),
    'ts_runtime_webViewEntries() => [' + entries.join(', ') + ']',
    'ts_runtime_webViewFolders() => [\n    ' + folders.join(',\n    ') + '\n]',
    'ts_runtime_webViewLoader() => ' + binary,
  ].join('\n\n')
}

function resource(path: string, data: Buffer): string {
  return '[' + quote(path) + ', ' + payload(data) + ']'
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
    return entry.isFile() ? [resource(name, readFileSync(path))] : []
  })
}
