# 096 · Runtime performance

Numeric updates and compound arithmetic may use native floating-point operations when the operands are already JavaScript numbers. Coercion, BigInt, evaluation order and used postfix results retain their existing behavior. A for loop without a continue targeting that loop may emit the step after its body. An exact bounded integral reduction can replace repeated additions with the sum of its arithmetic progression. The compiler requires a private lexical induction variable, a unit increment, a bounded nonnegative literal range and one accumulator update. A runtime guard checks that the starting accumulator and every intermediate sum remain in the exact integer range. Other inputs execute the original loop.

Number keys in Map and Set use a representation that avoids decimal number formatting. Key equality remains SameValueZero, and key types remain distinct. Clear releases the old entries and preserves the behavior of active iterators and forEach callbacks. Completed iterators remain completed.

Array reductions bind their callback receiver once per invocation. Sparse elements, mutation during traversal, negative zero, NaN and Infinity retain their JavaScript behavior.

| ID | Expected behavior |
| --- | --- |
| PF1 | Numeric steps and compounds preserve operand evaluation order and coercion, including when the right-hand side reassigns the destination. Used postfix expressions produce the original numeric value. |
| PF2 | Nested and labeled continue still run the correct loop step. Loops without such a jump use the simpler condition and step layout. |
| PF5 | Integral reductions preserve the result for offset and scaled ranges. Fractional starting values and sums outside the exact integer range preserve left-to-right rounding. |
| PF3 | Map and Set distinguish Number, Boolean, BigInt and String keys, preserve adjacent fractional numbers, coalesce NaN and signed zero, and traverse correctly after clear and reinsertion. |
| PF4 | Windows benchmarks record execution latency together with output bytes, cold startup and idle memory. Runtime output remains verified against Node.js and compared to handwritten AHK. |

The ordered Map and Set runtime stores insertion slots in parallel key and value arrays. The lookup maps a canonical key to the slot index. Deletion removes both payloads immediately, and a slot is never reused before clear. Clear keeps iterator generation semantics. These changes apply to escaped, exported, and iterated collections.

| ID | Expected behavior |
| --- | --- |
| PF6 | Lookup, updates, deletion, reinsertion, and clear preserve insertion order and identity when callers share a Map or Set. |
| PF7 | Benchmark coverage includes runtime-provided inputs and an alternate workload with callback mutation and mixed key types. Optimized handwritten AHK provides the arithmetic-series and fused-traversal references. |
