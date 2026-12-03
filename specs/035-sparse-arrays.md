# 035 · Sparse array syntax

- Omitted literal elements and `delete items[index]` leave holes without changing length. Membership with `in` distinguishes a hole from a stored undefined value. Reading a hole yields undefined.
- Array iteration and spread yield undefined for holes. `map` preserves holes, while `filter` and `forEach` skip them. The existing checked bounds contract still applies to indexed reads and writes beyond the array.
- `Array(...items)` and `new Array(...items)` create arrays. A single number supplies the length and creates holes. Assigning `length` truncates the array or grows it with holes. Array lengths range from zero through 2³² − 1 and must be whole numbers.
- `Array.from` copies synchronous iterables or array-like records, with an optional mapping callback and receiver. `values`, `keys`, `entries` and `[Symbol.iterator]()` return iterators that observe the current array length. `find` visits holes and uses the callback's truthiness, as does `filter` for present elements. `concat` keeps holes and flattens array arguments one level. Custom species and spreadability hooks are outside this contract.

| ID | Expected behavior |
| --- | --- |
| A4 | A Node and Windows fixture compares holes, deletion, membership and array spread. |
| A5 | The same fixture compares iteration, mapping, and callback indexes after deletion. |
| A6 | The Windows fixture compares array construction, length changes, iterator modes, `Array.from`, and callback behavior. |
