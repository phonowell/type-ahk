# 106 · String construction and reverse search

| ID | Expected behavior |
| --- | --- |
| ST1 | `String.fromCharCode` converts each Number to a 16-bit code unit. `String.fromCodePoint` accepts Unicode code points and rejects fractional or out-of-range values. |
| ST2 | `String.prototype.concat` coerces arguments in order. `lastIndexOf` compares UTF-16 code units from the requested position, with NaN and omitted positions searching from the end. |
| ST3 | `String.raw` reads an array-like raw template and interleaves only the supplied substitutions in evaluation order. |
| ST4 | The String constructor and its static methods can be captured as values. Construction through the alias boxes the input. Static calls and raw templates observe replacements on the constructor. |
| ST5 | Character construction preserves embedded NULs and unpaired surrogates, including when they occur in a large argument list passed through `apply`. |
