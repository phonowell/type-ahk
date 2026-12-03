# 076 · Standard class decorators

Standard decorators apply to class declarations, class expressions and their elements. Decorator expressions and computed keys run in source order. Decorators on one declaration apply from the last decorator to the first. Calling a decorator can preserve the input or supply a replacement of the kind defined for that declaration. An invalid replacement throws a type error.

Decorator expressions and computed names use the surrounding receiver. At module scope this receiver is `undefined`. Element decorators can capture their class's private names in callbacks. Type arguments on generic decorator references are erased.

Class decorators are evaluated before the superclass expression. Class and ordinary function expressions used directly as superclasses retain their explicit names or have an empty name when anonymous. A superclass resolved at runtime raises a type error during class definition if it is not a constructor, including an arrow function. A function expression superclass initializes the allocated receiver in place. Returning a value whose type is outside the supported primitives or reading `new.target` produces a source diagnostic.

Decorator contexts describe the declaration and provide `addInitializer`. Element contexts also supply the appropriate `access` operations and identify static and private elements. Initializers run with the class or instance as their receiver, at the point defined for the decorated element. Class decorators can replace the constructor and still run their initializers after the static initialization phase. Context metadata, where supported by the language environment, is shared by the decorators on one class.

`Symbol()` creates unique member keys. Decorators receive the original symbol in `context.name`. The class publishes its shared metadata as `Symbol.metadata`. Derived decorated classes inherit metadata entries and can shadow them through own writes.

| ID | Expected behavior |
| --- | --- |
| DC1 | A differential fixture compares expression order, decorator application order, class replacement and class initializers. |
| DC2 | The fixture compares decorated methods, accessors and fields, including private and computed element names. |
| DC3 | The fixture compares initializer order and errors. Offline preview emits the same code and diagnostics as the CLI. |
| DC4 | The fixture compares the outer receiver, computed-key order, private access through an element decorator callback, and generic decorator references that do not invoke their underlying function. |
| DC5 | The fixture compares superclass evaluation in decorated declarations and expressions, including anonymous names, constructor initialization and the rejection of an arrow superclass before element decorator evaluation. |
| DC6 | A Windows runtime fixture suspends element decorator evaluation with `yield`, resumes it with a decorator and uses a private accessor callback captured before suspension. |
| DC7 | The compiler reports a diagnostic at the returning statement of a function superclass that produces a replacement object and at a `new.target` read. |

[TC39 class decorators proposal](https://github.com/tc39/proposal-decorators) · [TC39 decorator metadata proposal](https://github.com/tc39/proposal-decorator-metadata)
