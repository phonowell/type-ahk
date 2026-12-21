# 034 · Object methods and accessors

- A TypeScript `this` parameter declares the receiver type and is erased from the argument list. Receiver-aware function declarations and expressions preserve their identity, and member calls and `Function.prototype.call` supply the receiver.
- Parentheses and non-null assertions around a member preserve its receiver when the member is called. Tagged calls to class methods also preserve their receiver.
- Object literals can define methods and getter or setter pairs, including computed names. A method call passes the original object as its receiver. An arrow stored in a field keeps its lexical receiver and parameters.
- A property read invokes a getter and a write invokes a setter. Object spread evaluates getters and stores their current values as data properties.

| ID | Expected behavior |
| --- | --- |
| M4 | A Node and Windows fixture compares method receiver, method parameters, getters, setter writes and computed method names. |
| M5 | The same fixture compares data copied from a getter and subsequently updated source properties. |
| M6 | The same fixture compares receiver-aware declarations and expressions, nested closure identity, explicit receivers, and class methods used as template tags. |
| M7 | Object methods and accessors resolve super through the current prototype of their original object. A borrowed method supplies the actual receiver to inherited calls and accessors. |
| M8 | JavaScript delete super checks this before evaluating a computed key, then throws ReferenceError without coercing the key. |
