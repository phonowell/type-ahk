# 027 · TypeScript runtime declarations

- `import.meta` exposes a mutable object with a null prototype. Each compiled module has its own object and observes the same identity on successive reads. The AutoHotkey host starts it with no predefined properties.

- Numeric and string enums expose their members. A numeric member also records its reverse name. Explicit enum initializers run in declaration order. Const enum members inline the checked constant.
- Internal namespaces can nest and merge across declarations. Statically resolved qualified member access uses the same live binding as the declaration, including exported variables.
- Qualified namespace members resolve through TypeScript's internal `import =` aliases, including exported aliases. External `import = require(...)` remains outside the ES module entry profile.
- Default exports accept value expressions and anonymous functions. An expression export captures its value at initialization, including through re-exports. Named exports of variables remain live. Overload signatures and ambient declarations emit no code. References to ambient names without a native binding fail when evaluated. The runtime raises AutoHotkey `UnsetError` for the missing name, and `typeof` on that name returns `"undefined"`.
- Generic parameters can pass and return values without changing their representation. An operation on a generic parameter uses its TypeScript constraint.
- Compiled functions return `undefined` on a bare return or when execution reaches the end. A `void` annotation is erased and preserves the actual return value of an implementation.
- Indexed access and conditional types use their base constraint when available. Intersections preserve a shared runtime representation. A class instance intersection with additional record fields continues to use class member storage.
- Mapped types that retain the array or tuple interface use array storage. Assertions to `never` preserve the value and its evaluation.
- Recursive structural types and explicit `any` can be stored, passed as arguments, or returned. These operations preserve the actual runtime value. Operations that require a particular representation still use the operand's type or runtime conversion rules. Record and array element operations check the member being used.
- Operations on `any` and mixed unions resolve record fields, array indices and length, string indices and length, and compiled class members against the actual receiver. Dynamic method calls and member tags read the member before evaluating arguments and preserve the receiver. Calling a non-callable value throws `TypeError`. Dynamic access to built-in methods requires a supported runtime property.
- A dynamic write to an array index beyond its current length extends the array and preserves intervening holes.
- `instanceof` invokes `Symbol.hasInstance` with the right operand as receiver when a custom method exists. The default path checks the prototype hierarchy of a compiled constructor. Invalid operands throw `TypeError`.

| ID | Expected behavior |
| --- | --- |
| V4 | A Node and Windows fixture compares numeric and string enums, default exports, typed identity, and namespace members. |
| V5 | A fixture compares live updates through merged namespaces, internal references, and reverse enum names. |
| V6 | A differential fixture passes recursive structural values and values typed as `any` through declarations, function calls and collections. |
| V7 | A differential fixture checks that an unbound ambient reference fails when evaluated, that `typeof` can inspect it, and that a failed write still evaluates its right-hand side. |
| V8 | The record-operations fixture compares dynamic member lookup and invocation order, tagged calls, array updates, optional calls, and `instanceof` hooks on records and classes. |
