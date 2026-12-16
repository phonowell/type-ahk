# 021 · Control flow and update operators

- C-style `for` evaluates its initializer once, tests before each iteration and evaluates the increment before the next test. Each clause is optional. `do…while` executes its body before the first test. An unlabeled `continue` proceeds to the increment or trailing test of the innermost loop.
- The conditional operator requires a boolean condition and evaluates only the selected branch. Comma expressions evaluate left to right and yield their last operand.
- Assignments supply the assigned value. Prefix and postfix increment and decrement support number and BigInt values in writable variables, class fields and accessors, record properties, array elements, and `RegExp.lastIndex`. Parentheses and compile-time assertions around a target are erased. Array indices follow [006](006-arrays.md).
- An update evaluates the receiver and key once, reads once, converts the old value to a number or BigInt, and writes once. Prefix updates return the value passed to the write. Postfix updates return the converted old value. Compound and logical assignments use the same reference evaluation order and preserve short-circuiting.
- A computed member evaluates its base and then the key expression. ToPropertyKey runs only when the reference is read or written: a nullish base throws TypeError before that conversion, while a key expression that throws propagates its own error first. A simple assignment evaluates its right-hand side before the reference's nullish check and key conversion; compound assignments read the target before evaluating their right-hand side.
- Numeric variables support compound arithmetic and strings support `+=`. Number arithmetic follows [071](071-number-special-values.md).
- A `debugger` statement emits an AutoHotkey debugger message at its mapped source location. Execution continues after emitting the message.

| ID | Expected behavior |
| --- | --- |
| T1 | A Node and Windows fixture compares loop order, nested break and continue, omitted for clauses, and do-while tests. |
| T2 | The same fixture compares the old and new values of updates, ordered side effects, conditional branch selection, and arithmetic. |
| T3 | A Windows differential fixture checks writable members and indices, getter and setter order, Number and BigInt, and updates and compound assignments spanning suspension. The CLI and offline preview compile the same fixture. |
| T4 | The branches fixture runs through a `debugger` statement and preserves its output. |
| T5 | The member-updates fixture compares computed key conversion order for reads, simple and compound writes, and deletion, including a nullish base and a throwing key expression. |
