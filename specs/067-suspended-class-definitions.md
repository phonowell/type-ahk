# 067 · Suspension during class definition

Class declarations and expressions can suspend while evaluating the heritage expression or a computed member name. The containing async function, generator, or module resumes the class definition with its existing heritage and evaluated keys. The remaining keys are evaluated in source order before static fields and blocks run.

A rejected await or an abrupt generator completion skips the remaining class work and follows the containing exception and cleanup regions. Method bodies, static blocks, and field initializers retain their own lexical and execution contexts.

| ID | Expected behavior |
| --- | --- |
| SC1 | A differential fixture compares top-level await, an async class expression, and the order of heritage, keys, static work, and instance fields. |
| SC2 | Generator yields resume a class declaration with sent heritage and key values. Early return stops evaluation and executes the containing finally block. |
| SC3 | A rejected key expression stops evaluation before later keys and static initialization. |
