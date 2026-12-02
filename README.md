# type-ahk

Write Windows automation in TypeScript. Build a readable `.ahk` script for AutoHotkey v2.

[![CI](https://github.com/phonowell/type-ahk/actions/workflows/ci.yml/badge.svg)](https://github.com/phonowell/type-ahk/actions/workflows/ci.yml)

```ts
import { Hotkey, MsgBox } from 'type-ahk/ahk'

Hotkey('^!F11', () => MsgBox('Hello from TypeScript'))
```

## Run the example

```sh
pnpm install --frozen-lockfile
pnpm run build
node dist/cli.js examples/counter/main.ts
```

Open the generated `examples/counter/main.ahk` with AutoHotkey v2 on Windows. Press **Ctrl+Alt+F11** twice, closing the message box each time. The second message confirms that the callback has retained its counter.

## Live preview

From a repository checkout, run `pnpm preview` and open the printed URL. Edit TypeScript on the left to see the generated AutoHotkey v2 script or source diagnostics on the right. The local preview accepts a single file with the built-in `type-ahk/ahk` declarations. Use the CLI for projects with local imports. See [the preview specification](specs/003-live-preview.md).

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

To call a function from a handwritten library, import it from a relative `.ahk` path and declare its signature in the adjacent `.d.ahk.ts` file. When writing API output outside the entry's directory, pass the destination as `compile({ entry, output })` so the generated include can locate the library. See [the native library specification](specs/002-native-libraries.md).

## What works today

The compiler accepts local TypeScript modules, primitive expressions, control flow, explicit returns, closures, and typed calls into selected AHK v2 APIs. It checks the TypeScript program before lowering it. The [language specification](specs/001-native-compiler.md) defines the supported semantics and acceptance cases.

The compiler separates module resolution and type-aware lowering from its AutoHotkey representation and emitter. Node can compile scripts on macOS, Linux, and Windows.

## Contributing

Start with the [specifications](specs/README.md). Use `pnpm test` for compiler and CLI checks. Set `AHK_EXE` to the path of AutoHotkey v2 on Windows and run `pnpm run test:windows` to execute acceptance cases. CI runs both.

The frontend uses TypeScript 6.0.3's JavaScript Compiler API for AST traversal, diagnostics, and symbol resolution. TypeScript 7.0 ships without a programmatic API. The new API in TypeScript 7.1 requires a frontend migration. [TypeScript 7.0](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/) · [TypeScript 7.1 Beta](https://devblogs.microsoft.com/typescript/announcing-typescript-7-1-beta/)
