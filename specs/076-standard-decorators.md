# 076 · Standard class decorators

Standard decorators apply to class declarations, class expressions and their elements. Decorator expressions and computed keys run in source order. Decorators on one declaration apply from the last decorator to the first. Calling a decorator can preserve the input or supply a replacement of the kind defined for that declaration. An invalid replacement throws a type error.

Decorator contexts describe the declaration and provide `addInitializer`. Element contexts also supply the appropriate `access` operations and identify static and private elements. Initializers run with the class or instance as their receiver, at the point defined for the decorated element. Class decorators can replace the constructor and still run their initializers after the static initialization phase. Context metadata, where supported by the language environment, is shared by the decorators on one class.

The current differential fixture covers class replacement, a computed method name, a private field and a public auto-accessor. Symbol-named decorated elements, `Symbol.metadata` lookup and metadata inheritance remain open. Initializer registration errors and standalone getter and setter decorators still need direct differential coverage.

| ID | Expected behavior |
| --- | --- |
| DC1 | A differential fixture compares expression order, decorator application order, class replacement and class initializers. |
| DC2 | The fixture compares decorated methods, accessors and fields, including private and computed element names. |
| DC3 | The fixture compares initializer order and errors. Offline preview emits the same code and diagnostics as the CLI. |

[TC39 class decorators proposal](https://github.com/tc39/proposal-decorators)
