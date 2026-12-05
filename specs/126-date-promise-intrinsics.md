# 126 · Date and Promise intrinsics

| ID | Expected behavior |
| --- | --- |
| DP1 | Date and Promise can be read as first-class constructors. Direct reads, aliases, reflection and instances share the corresponding constructor and prototype identities. |
| DP2 | Date exposes its static functions and date methods with their standard names and lengths. Borrowed methods follow receiver checks. The legacy GMT string method aliases the UTC string method. |
| DP3 | Promise exposes its static functions, species accessor and instance methods as values. The Promise constructor validates its executor and requires construction. |
| DP4 | Promise instances created by async functions and static methods expose the same prototype and constructor as instances created with `new`. |

Promise species-based allocation and cross-constructor operations remain outside this specification.
