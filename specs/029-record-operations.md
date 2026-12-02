# 029 · Computed record keys and iteration

- Record literals support computed string and numeric keys and shallow spread. Each spread snapshots the source at its position. A later field overwrites an earlier field with the same key.
- Record element access supports computed keys. The `in` operator tests key presence, and `delete` removes a key. Reads of absent dynamic keys return undefined.
- `for…in` enumerates own record keys with canonical array indices first in numeric order and other strings in insertion order. It skips keys removed during traversal.

| ID | Expected behavior |
| --- | --- |
| R3 | A Node and Windows fixture compares computed records, querying and deleting keys, spreads and evaluation order. |
| R4 | The same fixture compares numeric key order, case-sensitive keys, and deleting a key during iteration. |
