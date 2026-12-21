# 065 · Writes through super

In runtime classes, assignment through `super` resolves the property starting at the defining class's base. Inherited setters receive the current instance or class as `this`. An inherited data property or an absent property can create or update a data property on that receiver.

Simple, compound, logical, and destructuring assignments return their ordinary expression results. A compound operation reads before evaluating its right-hand side and performs one write. A getter without a setter rejects the write, as does an attempt to shadow an inherited data property through an own accessor. Numeric prefix and postfix updates preserve their respective result values.

| ID | Expected behavior |
| --- | --- |
| SW1 | A differential fixture checks an inherited instance setter, a static write, and both numeric update forms. |
| SW2 | Compound and logical operations preserve getter and value evaluation order. Invalid writes throw after evaluating the right-hand side of a simple assignment. |

SW3. Check the derived receiver before evaluating a computed super reference. Simple computed assignments evaluate the property expression before the right-hand side and defer ToPropertyKey until the write, including record targets.

Inherited well-known symbol methods use the derived receiver. Missing class calls throw TypeError after argument evaluation. Optional super reads observe absent properties, and parentheses around optional property references preserve the receiver for a subsequent ordinary call.

Reading an inherited method through super preserves the original method name and identity. Direct calls still use the derived receiver.
