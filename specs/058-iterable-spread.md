# 058 · Iterable spread

- Array and function argument spread accept synchronous iterables, including strings and compiled custom iterables.
- The compiler consumes each iterator at the spread position before evaluating later elements or arguments. String spread visits Unicode code points.
- A completed step ends array spread and synchronous loop traversal without reading the step's value.

| ID | Expected behavior |
| --- | --- |
| IP3 | The Windows iterator fixture compares spread order, string spread, and the effect of a getter on a completed result against Node.js. |
