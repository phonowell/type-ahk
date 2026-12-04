# 096 · Runtime performance

Numeric updates and compound arithmetic may use native floating-point operations when the operands are already JavaScript numbers. Coercion, BigInt, evaluation order and used postfix results retain their existing behavior. A for loop without a continue targeting that loop may emit the step after its body.

Number keys in Map and Set use a representation that avoids decimal number formatting. Key equality remains SameValueZero, and key types remain distinct. Clear releases the old entries and preserves the behavior of active iterators and forEach callbacks. Completed iterators remain completed.

Array reductions bind their callback receiver once per invocation. Sparse elements, mutation during traversal, negative zero, NaN and Infinity retain their JavaScript behavior.

| ID | Expected behavior |
| --- | --- |
| PF1 | Numeric steps and compounds preserve operand evaluation order and coercion, including when the right-hand side reassigns the destination. Used postfix expressions produce the original numeric value. |
| PF2 | Nested and labeled continue still run the correct loop step. Loops without such a jump use the simpler condition and step layout. |
| PF3 | Map and Set distinguish Number, Boolean, BigInt and String keys, preserve adjacent fractional numbers, coalesce NaN and signed zero, and traverse correctly after clear and reinsertion. |
| PF4 | Windows benchmarks record execution latency together with output bytes, cold startup and idle memory. Runtime output remains verified against Node.js and compared to handwritten AHK. |
