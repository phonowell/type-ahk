# 072 · Arithmetic coercion

Binary arithmetic evaluates both operand expressions from left to right before converting either value. For operators other than addition, the left value is converted to a numeric primitive before the right value is converted, so an abrupt left conversion prevents the right conversion. Addition uses primitive conversion with the default hint and concatenates when either converted operand is a string. Subtraction, multiplication, division, remainder, exponentiation, bitwise operations and shifts convert operands with the number hint.

Numeric operators accept two Numbers or two BigInts. A mixed pair throws a type error, as does an unsigned right shift on BigInts. Compound assignments read the original target value before evaluating the right operand and write once after conversion succeeds.

Unary plus and the `Number()` function convert values to Number. Unary minus and bitwise NOT preserve the Number or BigInt type. `Number()` accepts BigInts explicitly, and unary plus on a BigInt throws.

| ID | Expected behavior |
| --- | --- |
| AC1 | A differential fixture checks string and numeric addition, unary conversion, all numeric operator groups and mixed numeric errors. |
| AC2 | Object conversion and compound assignment preserve evaluation order, including when a conversion fails. |

[ECMAScript binary arithmetic](https://tc39.es/ecma262/multipage/ecmascript-language-expressions.html#sec-applystringornumericbinaryoperator)
