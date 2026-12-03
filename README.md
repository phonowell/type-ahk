# type-ahk

Write Windows automation in TypeScript. Build a readable `.ahk` script for AutoHotkey v2.

[![CI](https://github.com/phonowell/type-ahk/actions/workflows/ci.yml/badge.svg)](https://github.com/phonowell/type-ahk/actions/workflows/ci.yml)

```ts
import { Hotkey, MsgBox } from 'type-ahk/ahk'

Hotkey('^!F11', () => MsgBox('Hello from TypeScript'))
```

## Try the workspace launcher

```sh
pnpm install --frozen-lockfile
pnpm run build
node dist/cli.js examples/workspace/main.ts -o examples/workspace/workspace.ahk
```

Open the generated script with AutoHotkey v2 on Windows and press **Ctrl+Alt+Space**. Enter a search term, use Up or Down to select a workspace, and press Enter. The launcher opens and arranges its apps on the monitor under the pointer. Add workspaces and relative window rectangles in [the catalog](examples/workspace/catalog.ts).

Windows CI builds the `workspace-windows-x64` workflow artifact. To build an EXE locally, set `AHK2EXE` and `AHK_EXE` on Windows and run the same command with `--exe` and an `.exe` destination. [Packaging spec](specs/005-executable-packaging.md)

## Live preview

Run `pnpm preview` and open the printed URL, or run `pnpm run preview:build` and open `dist/playground.html` directly. The HTML file works offline. Edit a bundled example or choose **Open folder** to compile your own project. **Download script** saves the generated AHK file or a ZIP with its handwritten libraries. [Browser project spec](specs/013-preview-project-files.md)

The TypeScript editor offers completion as you type or with **Ctrl+Space**. Hover over a symbol for its type and press **F12** to open its definition in the project. Compiler errors are marked in the source and listed in the AHK panel. [Editor spec](specs/020-typescript-editor.md)

## Compiler API

```ts
import { compile } from 'type-ahk'

const result = compile({ entry: 'main.ts' })
if (result.ok) {
  console.log(result.code)
} else {
  console.error(result.diagnostics)
}
```

The CLI supports `-o path/to/output.ahk` and writes UTF-8 with BOM. The API returns the generated text to its caller. TypeScript and compiler diagnostics report their original source positions.

## Source packages

Install a type-ahk source package with `pnpm add <package>` and import it by name or an exported subpath. Publish strict ESM `.ts` implementations through `package.json` `exports`. Include any relative `.ahk` files and their adjacent declarations in the package. The application build follows the package's dependencies and generates one AHK script with its native includes. [Source package spec](specs/090-source-packages.md)

To open an installed project offline, run `type-ahk src/main.ts --preview-project` in the project and select the resulting `main.preview.json` using **Open project snapshot**. The snapshot contains the source files and dependencies read by the build.

To call a function from a handwritten library, import it from a relative `.ahk` path and declare its signature in the adjacent `.d.ahk.ts` file. When writing API output outside the entry's directory, pass the destination as `compile({ entry, output })` so the generated include can locate the library. See [the native library specification](specs/002-native-libraries.md).

## Language and diagnostics

The compiler supports local TypeScript modules, re-exports, primitives, arrays, records, functions and closures, conditionals, and loops. It uses `paths` from the nearest `tsconfig.json`. Use `-p` to select a different configuration. [Specifications](specs/README.md)

Build a debug script with `--source-map` and use `type-ahk --locate script.ahk 42` to map AutoHotkey line 42 back to TypeScript. [Runtime source locations](specs/008-runtime-source-locations.md)

The compiler separates module resolution and type-aware lowering from its AutoHotkey representation and emitter. Node can compile scripts on macOS, Linux, and Windows.

## Contributing

Start with the [specifications](specs/README.md). Use `pnpm test` for compiler and CLI checks. On Windows set `AHK_EXE` and run `pnpm run test:windows` for native acceptance. Setting `AHK2EXE` also exercises EXE packaging.

Release tags start at `v0.0.1` and increment by one patch. Push the next tag to run acceptance, publish to npm and create a GitHub Release. [Release workflow and npm setup](docs/release.md)

The frontend uses TypeScript 6.0.3's JavaScript Compiler API for AST traversal, diagnostics, and symbol resolution. TypeScript 7.0 ships without a programmatic API. The new API in TypeScript 7.1 requires a frontend migration. [TypeScript 7.0](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/) · [TypeScript 7.1 Beta](https://devblogs.microsoft.com/typescript/announcing-typescript-7-1-beta/)
