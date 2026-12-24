# Working on type-ahk

- Develop compiler and CLI behavior from an acceptance spec in `specs/`. Update the spec and its tests whenever behavior changes.
- Keep TypeScript parsing, type checking, and symbol resolution in `src/frontend/`. The backend consumes the target representation in `src/ahk.ts`. Keep I/O at the CLI boundary.
- Specify any divergence from JavaScript and report unsupported constructs at their TypeScript source spans.
- 性能与产物体积优化统一自动生效。编译器分析适用条件，运行时自动检测平台能力和输入，不满足条件时自动回退并保持语义。禁止通过 CLI 参数、API 选项、配置项或环境变量让用户选择优化路径。基准测试与验收使用默认产物，在测试侧模拟不可用环境。
- Run `pnpm test` locally. Changes to generated code also need the Windows acceptance job.
- The first npm release is `0.0.1`. Future releases increment only the patch number by one. Push the corresponding `v0.0.N` Git tag to run the release workflow.

## 工程原则与目标

- 代码架构清晰、单一职责、高内聚低耦合、分层清晰、依赖倒置、命名达意、显式优于隐晦、DRY、最小惊讶原则、易测性、可扩展性和低成本修改
- 野心勃勃、充满雄心壮志；用远超人类的能力完成远超人类的目标；绝不在及格线停下，总是做到最优秀；目标是成为世界第一
- 运行时能力和数据默认按需激活，包括国际化。按全程序可观察需求自动裁剪，未知访问保留语义。验收同时检查无需求时的零引入、显式需求和动态回退，禁止增加用户开关。
