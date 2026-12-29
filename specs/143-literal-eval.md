# 143 · Literal eval

| ID | Expected behavior |
| --- | --- |
| LE1 | Direct eval of a literal containing expression statements, declarations and blocks uses the current lexical bindings. The completion is the last evaluated expression, or undefined when the source has no value. |
| LE2 | The literal follows the compiler's strict evaluation model. Eval-local declarations remain local, and an assignment to an outer binding is visible to the caller. |
| LE3 | Syntax failures throw SyntaxError when the call is evaluated. The global eval function passes through non-string arguments and evaluates an empty string to undefined. |
| LE4 | Literal evaluation preserves completion values of conditionals, loops, switches and labeled statements. Empty blocks and declarations preserve an earlier value. A normal finally block preserves the result of the try or catch block. |
| LE5 | A literal passed to a comma expression ending in the built-in eval or to an immutable alias evaluates in the global environment. The callee expression runs before evaluation. |
| LE6 | Direct literal eval can read `this`, `arguments` and `new.target` from an enclosing ordinary function, and can read `super` properties when enclosed by a compiled class method. A top-level return inside an eval string is a SyntaxError. |
| LE7 | Class contexts expose lexical private names to direct eval. Unknown private names and `arguments` in field initializers are syntax errors. Direct eval in a derived constructor can call `super()` and initializes the constructor receiver and fields. |

Nonempty runtime-computed source and sloppy indirect `var` and function declarations require further runtime support.

A literal eval script accepts a hashbang comment only at the beginning of the source, including for indirect calls.

A literal eval in a class field or static block rejects arguments references inside nested arrows before executing any statement. Regular function bodies have their own arguments binding.

Allocate a new template-site cache per literal evaluation, shared with nested closures. Check indirect eval var declarations against global lexical names. Guard precompiled calls through mutable aliases by the callee identity, preserving replacements and argument evaluation.

Direct eval can interpolate one UTF-16 unit into a static comment when it cannot
close a block comment. A line terminator in a line comment runs the precompiled
suffix. The argument is evaluated once and other lengths are rejected.
Unbound names in indirect literal evaluations use the global environment, including sloppy assignments.

LE8. For sloppy indirect literal eval, defer global var and function declarations, including those in nested statements and loop headers. Quoted text, comments, property names and function-local declarations do not declare global bindings. Strict indirect eval retains its local declarations.
