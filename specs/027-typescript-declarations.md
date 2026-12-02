# 027 · TypeScript runtime declarations

- Numeric and string enums expose their members. A numeric member also records its reverse name. Explicit enum initializers run in declaration order. Const enum members inline the checked constant.
- Internal namespaces can nest and merge across declarations. Statically resolved qualified member access uses the same live binding as the declaration, including exported variables.
- Default exports accept value expressions and anonymous functions. An expression export captures its value at initialization, including through re-exports. Named exports of variables remain live. Overload signatures and ambient declarations emit no code. A runtime reference to ambient declarations requires an implementation.
- Generic parameters can pass and return values without changing their representation. An operation on a generic parameter uses its TypeScript constraint.

| ID | Expected behavior |
| --- | --- |
| V4 | A Node and Windows fixture compares numeric and string enums, default exports, typed identity, and namespace members. |
| V5 | A fixture compares live updates through merged namespaces, internal references, and reverse enum names. |
