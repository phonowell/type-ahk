# 125 · Test262 early errors

| ID | Expected behavior |
| --- | --- |
| EE1 | A parse-negative Test262 case passes when type-ahk reports the matching parser diagnostic at the original source position. |
| EE2 | For early errors reported by the TypeScript checker, Node must independently reject the original JavaScript syntax in the declared script or module mode. The JavaScript checker and the compiler's TypeScript entry point must report the same recognized grammar diagnostic and source position. |
| EE3 | A type error, unresolved value or unsupported lowering cannot establish a pass for a JavaScript early error. Reports retain the matched compiler diagnostic for verification. |
| EE4 | The runner can execute parse-negative cases without an AutoHotkey installation. The full Windows report retains the same applicable corpus and continues to execute runtime cases on AutoHotkey. |
| EE5 | The disk compiler accepts an explicit ECMAScript source goal for JavaScript input. It reports grammar errors at an original JavaScript source span even when the TypeScript grammar does not report the error. For Test262, an independent JavaScript engine must also reject the source in its declared parse goal. |

Test262 harness insertion preserves a leading hashbang and its original line terminator in scripts, modules and imported fixtures. A hashbang at EOF receives a newline before the harness. Misplaced hashbangs and parse-negative input remain untouched.

EE6. JavaScript scripts and modules preserve automatic semicolon insertion after escaped class field names, including static fields, intervening multiline comments and computed members. The frontend uses JavaScript field boundaries before TypeScript parsing, preserves subsequent source offsets and leaves invalid JavaScript, strings and actual accessors unchanged. Test262 applies the same step before adding its TypeScript harness.

EE7. The IsHTMLDDA host feature supplies one callable object with mutable properties. It is falsy, reports undefined to the typeof operator, and loosely equals null and undefined. Strict equality, nullish coalescing, callable checks and property access retain object behavior. Calling it with no arguments or an empty string returns null.

EE8. In script mode, preserve Annex B HTML comments using parser-confirmed comment boundaries. Keep source offsets, string literals and module restrictions intact. JavaScript optional access to a private field requires a valid private name in the containing class. The TypeScript entry path keeps its own grammar restrictions.

EE9. Deleting a non-reference evaluates its operand once before returning true. BigInt literal property names use the exact decimal key in object literals, classes and destructuring. Intersections of records with primitive values use dynamic access for boxed receivers.

The uncaught exception observer distinguishes Test262Error from Error by exact harness prototype identity. A matching message or name is insufficient. Runtime negatives still require the original expected type, exception exit code and empty stdout.

EE10. For explicit JavaScript goals, reparse ambiguous TypeScript syntax using JavaScript-confirmed expression boundaries. Cover in-expressions in assignment defaults, awaited object literals, construction of import.meta and script bindings named await. Preserve original offsets, identifiers, diagnostics and function source. Reject invalid JavaScript before any repair.

Script declarations may shadow configurable global properties. Ignore diagnostics originating inside the TypeScript default library for JavaScript scripts. Preserve diagnostics in user files and keep lexical bindings distinct from global object properties.

EE11. Strict script parse negatives must have a compiler grammar diagnostic and an independent engine SyntaxError. When V8 accepts legacy call assignment targets, verify the unmodified strict script with QuickJS in compile-only mode. Never execute a parse-negative input.

EE12. Empty with statements in sloppy JavaScript scripts evaluate the object expression and reject nullish values. Nonempty with scopes remain unsupported. Check restricted global lexical names before running the script. Strict assignments resolve an unbound reference before the right operand runs. Numeric updates must still throw for constant bindings. The host provides print for synchronous scripts that reference it.

EE13. The single-realm host precompiles literal script strings and literal concatenations passed to $262.evalScript. Check global declaration conflicts and extensibility before mutating bindings. Later functions replace earlier declarations. Lexical bindings persist across scripts without creating global properties. Limit this host to simple declarations and expressions. Reject other forms explicitly.

EE14. Function.prototype.toString returns the original source across parser repairs, including Annex B comments and escaped fields inside functions. A comment before a declaration is excluded. Preserve line endings and keep the parser view separate from observable source, including nested functions in literal Function bodies.

In JavaScript script and module goals, a static method named constructor is an ordinary method whether its name is bare, escaped, quoted or computed. Preserve the original method source and the separate instance constructor.

In JavaScript, classify noncomputed constructor names by their class member role. An escaped instance constructor initializes the instance. Static methods, generators and accessors are ordinary named members, including in generated Function bodies. Preserve source locations and reject invalid instance generators and accessors. The TypeScript goal keeps its own diagnostics.

EE15. Expression grouping, script identifiers named await, Unicode names and class member repairs must compose in either source order. Preserve method text, positions and diagnostics after reparsing. Apply the same repairs to generated JavaScript bodies.
