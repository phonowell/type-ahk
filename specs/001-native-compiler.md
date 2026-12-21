# 001 · Native compiler foundation

## Entry points

- `compile({ entry })` returns either `{ ok: true, code }` or `{ ok: false, diagnostics }`. Compilation reads the entry and its dependency graph. The caller owns output.
- `type-ahk <entry.ts> [-o <path.ahk>]` writes a UTF-8 file with BOM. The default output replaces the entry's extension with `.ahk`. Compilation failures exit with status 1 and leave the output untouched. Usage errors exit with status 2.
- Output starts with `#Requires AutoHotkey v2.0`. Identical input produces identical output independent of the checkout path.

## Modules and bindings

- Long ASCII and Unicode bindings use bounded AHK names. Symbols sharing the shortened prefix remain distinct, and source-visible names retain their original spelling.

- Relative static imports can reference local `.ts` modules using a bare relative path, `.ts`, or its corresponding `.js` specifier. The compiler supports named imports with aliases, namespace-free default function imports, side-effect imports, and type-only imports. Runtime modules initialize once in dependency order. [Spec 052](052-cyclic-modules.md) covers cyclic initialization.
- The TypeScript checker runs in strict mode with fixed compiler options. The current input contract uses ordinary ESM `.ts` files. Arbitrary package imports, dynamic imports, re-exports, and project config discovery are outside this milestone.

Spec 009 adds [configuration discovery and path aliases](009-project-configuration.md). Spec 015 adds [re-exports and namespace imports](015-module-composition.md).
- Type-only declarations erase. Runtime declarations are initialized `let` and `const` identifiers, named functions, and named nested functions declared in the body of a function. Names resolve by TypeScript symbol and stay distinct under AHK's case-insensitive matching.
- Named functions support positional identifier parameters and explicit returns. Captured bindings use AHK's native closures. Inline arrows with an expression or block body can be supplied to the native `Hotkey` and `SetTimer` APIs. Functions used as values support assignment, return and invocation.

Spec 018 extends [arrow functions](018-function-expressions.md) to ordinary callable positions.

## Statements and values

- Statements include declarations, calls, assignments, `return`, and `if` with an optional `else`. Module variables are shared with their closures. Each function has its own local bindings and parameters.
- Expressions include string, number and boolean literals, identifiers, parenthesized expressions, calls, unary `!`, `+`, `-`, and the binary operations `+`, `-`, `*`, `===`, `!==`, `<`, `<=`, `>`, `>=`, `&&` and `||`. Numeric arithmetic uses IEEE-754 doubles for finite JS numbers. Arithmetic with non-finite results is outside this milestone.
- String literals preserve semicolons, including after whitespace where AutoHotkey can start a comment.
- Operators accept exact primitive types. Addition supports two numbers or two strings. Strict equality supports operands with the same primitive type. Ordered comparisons require numbers. Conditions and logical operators require booleans.
- Statements reject unmodeled TS syntax with a source diagnostic. The supported value model covers primitive values and callable functions. Value unions across primitive kinds, `any`, implicit `undefined` values, collections and runtime assertions are outside this milestone. Void calls can be used as statements or in void returns.

Spec 006 extends the value model with [dense arrays](006-arrays.md).

## AutoHotkey API

TypeScript imports `FileAppend`, `Hotkey`, `SetTimer`, `ExitApp` and `MsgBox` from `type-ahk/ahk`. Each import dispatches to the AHK v2 built-in, including renamed imports. Hotkey and timer registration accept function values or inline callbacks. A hotkey callback may declare the key parameter or ignore it. Integer options are converted to AHK integers when forwarded to functions that require them.

Spec 014 expands the [native automation API](014-native-automation-api.md).

## Diagnostics

Diagnostics have a stable code, message, file and one-based line and column when a source location exists. TypeScript errors retain their `TS` error code. Target restrictions use `AHK` codes. Compiler failures return no script.

## Acceptance

| ID | Expected behavior |
| --- | --- |
| N1 | Three modules import a shared dependency, which initializes once before its callers. Aliases, default and type-only imports resolve. |
| N2 | Two counters created by the same outer function retain independent state. Lexical shadowing and names that differ only by case remain distinct. |
| N3 | Unicode, quotes, line breaks and backticks round-trip. Numeric and string operators preserve their declared behavior. |
| N4 | A native hotkey can be registered and disabled. A real one-shot timer invokes an inline callback after the enclosing function has returned. |
| N5 | Unsupported syntax and TS errors identify the original source. A failed CLI invocation preserves any existing output. |
| N6 | The same input compiled in two different directories produces identical output. |

### Unicode identifier compatibility

Accept newer Unicode identifier starts and continuations recognized by the bundled ECMAScript tokenizer in both disk and preview programs. A literal spelling and its Unicode escape bind to the same declaration. Distinct names, private fields, string contents and diagnostic offsets must survive scanner recovery. Invalid tokens remain errors.
