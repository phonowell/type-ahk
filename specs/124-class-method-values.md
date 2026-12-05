# 124 · Class methods as values

| ID | Expected behavior |
| --- | --- |
| CM1 | Reading an instance or static method yields a callable value with stable identity. Typed and dynamic reads and own property descriptors return the same value. |
| CM2 | A method called as a member receives the object to its left. An extracted method called without an explicit receiver receives undefined. Function invocation helpers can supply another receiver. |
| CM3 | Extracting a generator or async generator method does not shift or consume its JavaScript arguments. |
