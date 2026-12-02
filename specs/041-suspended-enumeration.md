# 041 · Suspension in collection loops

- Direct await and yield can occur in `for…of` over arrays or strings, and `for…in` over arrays or records. The source expression can also be a direct await or yield and is evaluated once.
- Array values and length reflect mutations during iteration. String iteration uses code points. Key enumeration follows the same order and deletion behavior as ordinary compiled `for…in` loops.
- The current element and local bindings remain available after suspension. Break and continue preserve their targets, including labeled jumps.

| ID | Expected behavior |
| --- | --- |
| Q7 | A Windows fixture compares awaited collection sources, live array growth, and record key deletion with Node.js. |
| Z5 | The same fixture compares a yielded string source, Unicode traversal and nested labeled jumps. |
