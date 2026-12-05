# 103 · URI encoding and decoding

| ID | Expected behavior |
| --- | --- |
| URI1 | The global URI functions coerce their first argument to a string. Encoding uses uppercase percent escapes and differs between whole URIs and individual components according to the reserved character set. |
| URI2 | Decoding accepts hexadecimal escapes regardless of case and validates UTF-8, including continuation bytes, overlong forms, surrogate values, and code points beyond Unicode. Whole URI decoding preserves the original spelling of escaped URI delimiters. |
| URI3 | Malformed escape sequences, invalid UTF-8, and lone surrogates during encoding throw URIError. Unescaped decoding input is copied as written. |

Handling embedded U+0000 in generated and runtime strings follows the compiler's general UTF-16 representation limits.
