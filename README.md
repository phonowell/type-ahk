# type-ahk

Write Windows automation in TypeScript. Build a readable `.ahk` script for AutoHotkey v2.

[![CI](https://github.com/phonowell/type-ahk/actions/workflows/ci.yml/badge.svg)](https://github.com/phonowell/type-ahk/actions/workflows/ci.yml)

```ts
import { Hotkey, MsgBox } from 'type-ahk/ahk'

Hotkey('^!F11', () => MsgBox('Hello from TypeScript'))
```

## Run the example

```sh
npm ci
npm run build
node dist/cli.js examples/counter/main.ts
```

Open the generated `examples/counter/main.ahk` with AutoHotkey v2 on Windows. Press **Ctrl+Alt+F11** twice, closing the message box each time. The second message confirms that the callback has retained its counter.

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

## What works today

The compiler accepts local TypeScript modules, primitive expressions, control flow, explicit returns, closures, and typed calls into selected AHK v2 APIs. It checks the TypeScript program before lowering it. The [language specification](specs/001-native-compiler.md) defines the supported semantics and acceptance cases.

The compiler separates module resolution and type-aware lowering from its AutoHotkey representation and emitter. Node can compile scripts on macOS, Linux, and Windows.

## Contributing

Start with the [specifications](specs/README.md). Use `npm test` for compiler and CLI checks. Set `AHK_EXE` to the path of AutoHotkey v2 on Windows and run `npm run test:windows` to execute acceptance cases. CI runs both.
