# 021 · Control flow and update operators

- C-style `for` evaluates its initializer once, tests before each iteration and evaluates the increment before the next test. Each clause is optional. `do…while` executes its body before the first test. An unlabeled `continue` proceeds to the increment or trailing test of the innermost loop.
- The conditional operator requires a boolean condition and evaluates only the selected branch. Comma expressions evaluate left to right and yield their last operand.
- Identifier assignments supply the assigned value. Numeric variables support prefix and postfix increment and decrement. Numeric variables support compound arithmetic and strings support `+=`. Division, exponentiation and remainder are available for numbers. Division or remainder by zero, or exponentiation outside the real finite domain, follows AHK numeric error behavior.

| ID | Expected behavior |
| --- | --- |
| T1 | A Node and Windows fixture compares loop order, nested break and continue, omitted for clauses, and do-while tests. |
| T2 | The same fixture compares the old and new values of updates, ordered side effects, conditional branch selection, and arithmetic. |
