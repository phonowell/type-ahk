# 035 · Sparse array syntax

- Omitted literal elements and `delete items[index]` leave holes without changing length. Membership with `in` distinguishes a hole from a stored undefined value. Reading a hole yields undefined.
- Array iteration and spread yield undefined for holes. `map` preserves holes, while `filter` and `forEach` skip them. The existing checked bounds contract still applies to indexed reads and writes beyond the array.

| ID | Expected behavior |
| --- | --- |
| A4 | A Node and Windows fixture compares holes, deletion, membership and array spread. |
| A5 | The same fixture compares iteration, mapping, and callback indexes after deletion. |
