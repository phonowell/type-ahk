# 038 · String and array iteration forms

- `for…of` over strings yields Unicode code points. It groups valid UTF-16 surrogate pairs and leaves unpaired code units intact. The string expression runs once.
- `for…in` over arrays enumerates present indices as strings in increasing order and skips holes and indices removed before they are visited.
- Both loop forms accept an assignment target as well as a declaration.

| ID | Expected behavior |
| --- | --- |
| IT1 | A Node and Windows fixture compares non-BMP string iteration, assignment bindings, and skipping holes during array key traversal. |
