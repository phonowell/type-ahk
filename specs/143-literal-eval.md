# 143 · Literal eval

| ID | Expected behavior |
| --- | --- |
| LE1 | Direct eval of a literal containing expression statements, declarations and blocks uses the current lexical bindings. The completion is the last evaluated expression, or undefined when the source has no value. |
| LE2 | The literal follows the compiler's strict evaluation model. Eval-local declarations remain local, and an assignment to an outer binding is visible to the caller. |
| LE3 | Syntax failures throw SyntaxError when the call is evaluated. The global eval function passes through non-string arguments and evaluates an empty string to undefined. |

Nonempty runtime-computed source and direct literal programs with control-flow statements require further runtime support.
