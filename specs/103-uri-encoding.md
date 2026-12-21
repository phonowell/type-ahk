# 103 · URI encoding and decoding

| ID | Expected behavior |
| --- | --- |
| URI1 | The global URI functions coerce their first argument to a string. Encoding uses uppercase percent escapes and differs between whole URIs and individual components according to the reserved character set. |
| URI2 | Decoding accepts hexadecimal escapes regardless of case and validates UTF-8, including continuation bytes, overlong forms, surrogate values, and code points beyond Unicode. Whole URI decoding preserves the original spelling of escaped URI delimiters. |
| URI3 | Malformed escape sequences, invalid UTF-8, and lone surrogates during encoding throw URIError. Unescaped decoding input is copied as written. |
| URI4 | The URI functions and legacy `escape` and `unescape` expose stable function objects on the global object. `escape` encodes UTF-16 code units with `%XX` and `%uXXXX`. `unescape` decodes those forms and copies malformed escapes as written. |
| URI5 | Validate each escape as two ASCII hex code units. An unpaired surrogate in either position of a leading or continuation byte must throw URIError. |

Handling embedded U+0000 in generated and runtime strings follows the compiler's general UTF-16 representation limits.
