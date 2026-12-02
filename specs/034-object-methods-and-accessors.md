# 034 · Object methods and accessors

- Object literals can define methods and getter or setter pairs, including computed names. A method call passes the original object as its receiver. An arrow stored in a field keeps its lexical receiver and parameters.
- A property read invokes a getter and a write invokes a setter. Object spread evaluates getters and stores their current values as data properties.

| ID | Expected behavior |
| --- | --- |
| M4 | A Node and Windows fixture compares method receiver, method parameters, getters, setter writes and computed method names. |
| M5 | The same fixture compares data copied from a getter and subsequently updated source properties. |
