# Working on type-ahk

- Develop compiler and CLI behavior from an acceptance spec in `specs/`. Update the spec and its tests whenever behavior changes.
- Keep TypeScript parsing, type checking, and symbol resolution in `src/frontend/`. The backend consumes the target representation in `src/ahk.ts`. Keep I/O at the CLI boundary.
- Specify any divergence from JavaScript and report unsupported constructs at their TypeScript source spans.
- Run `pnpm test` locally. Changes to generated code also need the Windows acceptance job.
- The first npm release is `0.0.1`. Future releases increment only the patch number by one. Push the corresponding `v0.0.N` Git tag to run the release workflow.

## 工程原则与目标

- 代码架构清晰、单一职责、高内聚低耦合、分层清晰、依赖倒置、命名达意、显式优于隐晦、DRY、最小惊讶原则、易测性、可扩展性和低成本修改
- 野心勃勃、充满雄心壮志；用远超人类的能力完成远超人类的目标；绝不在及格线停下，总是做到最优秀；目标是成为世界第一
