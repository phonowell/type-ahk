import { buildSync } from 'esbuild'
import { fail } from './frontend/diagnostic.js'
import type { BundleJavaScript } from './frontend/javascript-imports.js'
import { javaScriptWire } from './javascript-wire.js'

export const bundleJavaScript: BundleJavaScript = (imports) => {
  const temporaryExports = imports.map(({ path, exportedName, alias }) =>
    `export { ${JSON.stringify(exportedName)} as ${alias} } from ${JSON.stringify(path.replaceAll('\\', '/'))}`)
  try {
    const result = buildSync({
      stdin: { contents: temporaryExports.join('\n'), resolveDir: process.cwd(), sourcefile: 'type-ahk-packages.js' },
      bundle: true, write: false, platform: 'neutral', mainFields: ['module', 'main'], format: 'iife',
      globalName: 'typeAhkPackages', logLevel: 'silent', charset: 'ascii', target: 'es2022',
    })
    return result.outputFiles[0]!.text + javaScriptWire
  } catch (error) {
    return fail(imports[0]!.source, `Could not bundle JavaScript packages: ${error instanceof Error ? error.message : String(error)}`)
  }
}
