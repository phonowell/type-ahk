import { buildSync } from 'esbuild'
import { fail } from './frontend/diagnostic.js'
import type { BundleJavaScript } from './frontend/javascript-imports.js'
import { javaScriptWire } from './javascript-wire.js'

function buildJavaScript(imports: Parameters<BundleJavaScript>[0]): string {
  const temporaryExports = imports.map(({ path, exportedName, alias }) =>
    `export { ${JSON.stringify(exportedName)} as ${alias} } from ${JSON.stringify(path.replaceAll('\\', '/'))}`)
  const result = buildSync({
    stdin: { contents: temporaryExports.join('\n'), resolveDir: process.cwd(), sourcefile: 'type-ahk-packages.js' },
    bundle: true, write: false, platform: 'neutral', mainFields: ['module', 'main'], format: 'iife',
    globalName: 'typeAhkPackages', logLevel: 'silent', charset: 'ascii', target: 'es2022',
  })
  return result.outputFiles[0]!.text
}

export const bundleJavaScript: BundleJavaScript = (imports) => {
  try {
    return buildJavaScript(imports) + javaScriptWire
  } catch (error) {
    if (imports.length > 1) {
      for (const entry of imports) {
        try {
          buildJavaScript([entry])
        } catch (entryError) {
          return fail(entry.source, `Could not bundle JavaScript package: ${entryError instanceof Error ? entryError.message : String(entryError)}`)
        }
      }
    }
    return fail(imports[0]!.source, `Could not bundle JavaScript packages: ${error instanceof Error ? error.message : String(error)}`)
  }
}
