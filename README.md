# type-ahk

English · [中文](README.zh.md)

Write Windows automation in TypeScript. Build a readable `.ahk` script for AutoHotkey v2.

[![CI](https://github.com/phonowell/type-ahk/actions/workflows/ci.yml/badge.svg)](https://github.com/phonowell/type-ahk/actions/workflows/ci.yml)

## Quick start

Use Node.js 22 or later. In your project directory, install the compiler from the public npm registry. Run `pnpm init` first if you need a `package.json`. [npm package](https://www.npmjs.com/package/type-ahk)

```sh
pnpm add -D type-ahk
```

Save this as `main.ts`.

```ts
import { Hotkey, MsgBox } from 'type-ahk/ahk'

Hotkey('^!F11', () => MsgBox('Hello from TypeScript'))
```

```sh
pnpm exec type-ahk main.ts
```

The compiler writes `main.ahk` next to `main.ts`. Run `main.ahk` with AutoHotkey v2 on Windows and press **Ctrl+Alt+F11**. You can compile on Windows, macOS, or Linux. [AutoHotkey v2](https://www.autohotkey.com/)

## Live preview

Download the `type-ahk-playground` artifact from a successful CI run and open its `playground.html`. To build it from a checkout, use the pnpm version in `package.json`.

```sh
pnpm install --frozen-lockfile
pnpm run preview:build
```

Open `dist/playground.html` directly for offline use. To serve the same page locally, run `pnpm preview` and open the URL it prints. [CI runs](https://github.com/phonowell/type-ahk/actions/workflows/ci.yml)

Edit a bundled example or choose **Open folder** to open a project. The AHK panel updates as you edit TypeScript and shows compiler diagnostics at their source positions. Use **Ctrl+Space** for completion, hover for the inferred type, or press **F12** to open a definition. **Download script** saves the generated AHK script or a ZIP with its native libraries. [Browser project spec](specs/013-preview-project-files.md) · [Editor spec](specs/020-typescript-editor.md)

## Try the workspace launcher

Run these commands from a checkout.

```sh
pnpm install --frozen-lockfile
pnpm run build
node dist/cli.js examples/workspace/main.ts -o examples/workspace/workspace.ahk
```

Open the generated script with AutoHotkey v2 on Windows and press **Ctrl+Alt+Space**. Enter a search term, use Up or Down to select a workspace, and press Enter. The launcher opens and arranges its apps on the monitor under the pointer. Add workspaces and relative window rectangles in [the catalog](examples/workspace/catalog.ts).

Windows CI builds the `workspace-windows-x64` artifact. To build an EXE locally on Windows, set `AHK2EXE` to the path to `Ahk2Exe.exe` and `AHK_EXE` to the path to the AutoHotkey v2 executable. Run the same command with `--exe` and an `.exe` destination. [Packaging spec](specs/005-executable-packaging.md)

The workspace configuration example reads `workspaces.json` beside the executable, keeps enabled entries, sorts them by label, and saves the result. Each entry has an `id` and `label` string and an `enabled` boolean. Build it with `pnpm exec type-ahk examples/workspace/config/main.ts --exe`. [Configuration example](examples/workspace/config/main.ts)

## WebView2 windows

On x64 Windows, install Microsoft Edge WebView2 Runtime to run WebView2 applications. Put the HTML, CSS and JavaScript in a dedicated page directory. In `main.ts`, pass a literal path relative to that file. Use the CLI or disk compiler API to bundle the page directory, the browser client and the Microsoft loader into the generated `.ahk` or EXE. [WebView2 spec](specs/095-webview.md) · [Microsoft WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/)

```ts
import { openWebView } from 'type-ahk/ahk'

await openWebView('./ui/index.html', {
  title: 'Hello WebView',
  actions: { greet: (name: string) => 'Hello ' + name },
})
```

Create `ui/index.html` with the following content. The compiler supplies `type-ahk-webview.js`.

```html
<!doctype html>
<meta charset="utf-8">
<p id="greeting"></p>
<script type="module">
  import { callHost } from './type-ahk-webview.js'
  document.querySelector('#greeting').textContent = await callHost('greet', 'Windows')
</script>
```

Build with `pnpm exec type-ahk main.ts -o app.ahk`, or use `pnpm exec type-ahk main.ts --exe -o app.exe` after configuring the Windows packaging tools. The built file can run from another directory. [Packaging spec](specs/005-executable-packaging.md)

The page can register callbacks with `expose()`, and the host can call them with `view.call()`. Use `show()`, `hide()`, `close()`, `minimize()`, `maximize()`, `restore()` and `setSize()` to manage the returned window. Set `hideOnClose` to reopen the same page from the tray. [Workspace launcher example](examples/workspace/webview.ts) · [Windows CI artifacts](https://github.com/phonowell/type-ahk/actions/runs/47285548819#artifacts)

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

Install a type-ahk source package with `pnpm add <package>` and import it by name or an exported subpath. To publish a library, point its `package.json` `exports` at the strict ESM `.ts` implementations and include those sources, runtime `.json` files, and native `.ahk` files with their adjacent declarations. The application build follows transitive dependencies and generates an AHK script with its native includes. [Source package spec](specs/090-source-packages.md)

### JavaScript modules and packages

Import callable exports from local JavaScript files or use `pnpm add <package>` to install a pure JavaScript package with TypeScript declarations. The CLI and the disk-based `compile()` API bundle JavaScript imports automatically. For local files, TypeScript can infer types from the source and JSDoc. A path such as `./foo.js` still resolves to `foo.ts` when TypeScript's extension substitution finds it.

```sh
pnpm exec type-ahk src/main.ts -o app.ahk
```

On x64 Windows, put `type-ahk-js.dll` beside `app.ahk`. Download the DLL from the `type-ahk-js-windows-x64` CI artifact or build it from the source checkout with CMake and Visual Studio's C/C++ toolchain.

```powershell
cmake -S native/javascript -B build/type-ahk-js -A x64
cmake --build build/type-ahk-js --config Release --target type-ahk-js
$env:TYPE_AHK_JS_DLL = (Resolve-Path build/type-ahk-js/Release/type-ahk-js.dll).Path
pnpm exec type-ahk src/main.ts --exe -o app.exe
```

For projects with JavaScript imports, the EXE embeds the DLL and the bundle. The first imported call starts QuickJS and subsequent calls share its module state. The synchronous interface copies primitive values, dense arrays, plain records and Uint8Array views. JavaScript exceptions become errors in the TypeScript caller, and Node built-in imports produce build diagnostics. JavaScript modules must run with ECMAScript APIs alone. [JavaScript module spec](specs/093-embedded-javascript-packages.md)

To open a project with installed TypeScript source dependencies offline, run `pnpm exec type-ahk src/main.ts --preview-project` in the project. Use **Open project snapshot** to load `src/main.preview.json`, which captures the sources and dependencies read by the build.

To call a function from a handwritten library, import it from a relative `.ahk` path and declare its signature in the adjacent `.d.ahk.ts` file. When writing API output outside the entry's directory, pass the destination as `compile({ entry, output })` so the generated include can locate the library. See [the native library specification](specs/002-native-libraries.md).

Import `RunWait`, `Gui`, monitor queries and typed `DllCall` from `type-ahk/ahk`. `RunWait` returns the process exit code, `outNumber()` creates a reusable output slot for monitor and GUI queries, and `NativePointer` preserves addresses across native calls. The workspace launcher demonstrates typed GUI events, monitor selection and window layout. [Native automation API](specs/014-native-automation-api.md) · [Workspace example](examples/workspace/main.ts)

## Language and diagnostics

type-ahk supports the core features of modern TypeScript and most ECMAScript 2024 runtime semantics for strict scripts and ES modules. All 1,212 eligible cases in the TypeScript 6.0.3 conformance corpus compile successfully.

Of the 39,977 applicable cases in the pinned Test262 corpus, 333 exercise four deferred capabilities. **All 39,644 other cases passed on Windows**, including one on a separate rerun. Deferred work covers runtime-generated source in `eval`, dynamic `Function` construction, cross-agent shared memory and atomic synchronization, and separate realms. Known limitations remain outside this corpus. [Syntax coverage](docs/syntax-coverage.md) · [Runtime results and limitations](docs/runtime-coverage.md) · [Specifications](specs/README.md)

The compiler uses a fixed strict TypeScript profile. It reads project paths and aliases from the nearest `tsconfig.json`. Use `-p` to select a different configuration.

Build a debug script with `--source-map` and use `pnpm exec type-ahk --locate script.ahk 42` to map a reported AutoHotkey line back to TypeScript. [Runtime source locations](specs/008-runtime-source-locations.md)

The compiler separates module resolution and type-aware lowering from its AutoHotkey representation and emitter. Node can compile scripts on macOS, Linux, and Windows.

## Benchmarks

Use `pnpm exec type-ahk main.ts --native-numbers` to enable the Windows x64 numeric backend for eligible functions. The generated script includes the ordinary AutoHotkey implementation for fallback. [Native numeric profile](specs/098-native-numeric-functions.md)

Run `pnpm benchmark` to measure build costs and artifact size. The Windows suite also measures startup, workspace interactions, idle resources and the QuickJS bridge. [Results and reproduction](docs/benchmarks.md)

## Contributing

Use `pnpm test` for compiler, CLI and preview checks. On Windows set `AHK_EXE` and run `pnpm run test:windows` for native acceptance. Setting `AHK2EXE` also exercises EXE packaging. Use the numbered acceptance specs for behavior changes. [Specifications](specs/README.md) · [Developer handoff in Chinese](docs/HANDOFF.md)

Release tags start at `v0.0.1` and increment by one patch. Push the next tag to run acceptance, publish to npm and create a GitHub Release. [Release workflow and npm setup](docs/release.md)
