# 045 · Await and yield within expressions

- Await and yield can occur inside supported operators, calls, access expressions, template substitutions, and array or record construction. Operands of await and yield can themselves suspend.
- Evaluation follows source order. Values, receivers, indices, and assignment inputs evaluated before suspension are retained. A compound assignment uses the value read before evaluating its right operand.
- Short-circuit operators, conditional expressions, optional receiver chains, and logical assignments evaluate only the selected branch. Skipped expressions neither suspend nor produce side effects.
- The same expression lowering applies to declarations, returns, throws, conditional tests, and loop expressions.

| ID | Expected behavior |
| --- | --- |
| Q11 | A Windows fixture compares async operand and call order, cached assignment targets, compound assignments and short-circuiting with Node.js. |
| Z9 | A Windows fixture compares nested yields, sent values in larger expressions, and branch and collection evaluation with Node.js. |
