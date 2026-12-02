# 076 · Standard class decorators

Standard decorators apply to class declarations, class expressions and their elements. Decorator expressions and computed keys run in source order. Decorators on one declaration apply from the last decorator to the first. Calling a decorator can preserve the input or supply a replacement of the kind defined for that declaration. An invalid replacement throws a type error.

Decorator contexts describe the declaration and provide `addInitializer`. Element contexts also supply the appropriate `access` operations and identify static and private elements. Initializers run with the class or instance as their receiver, at the point defined for the decorated element. Class decorators can replace the constructor and still run their initializers after the static initialization phase. Context metadata, where supported by the language environment, is shared by the decorators on one class.

`Symbol()` creates unique member keys. Decorators receive the original symbol in `context.name`. The class publishes its shared metadata as `Symbol.metadata`. Derived decorated classes inherit metadata entries and can shadow them through own writes.

| ID | Expected behavior |
| --- | --- |
| DC1 | A differential fixture compares expression order, decorator application order, class replacement and class initializers. |
| DC2 | The fixture compares decorated methods, accessors and fields, including private and computed element names. |
| DC3 | The fixture compares initializer order and errors. Offline preview emits the same code and diagnostics as the CLI. |

[TC39 class decorators proposal](https://github.com/tc39/proposal-decorators) · [TC39 decorator metadata proposal](https://github.com/tc39/proposal-decorator-metadata)
