# type-ahk 开发交接

从[用户指南](../README.zh.md)运行示例，按[验收规范](../specs/README.zh.md)定位行为约定。修改编译器前先补对应规范和测试。TypeScript 解析、类型检查和符号解析放在前端，后端消费 AHK 目标结构，文件读写留在命令行边界。

| 要核对的内容 | 入口 |
| --- | --- |
| 可编译的语法、语料筛选条件 | [语法覆盖](syntax-coverage.zh.md) |
| Windows 行为、Test262 分母和暂缓能力 | [运行时覆盖](runtime-coverage.zh.md) |
| 默认产物的体积、耗时和回退 | [基准测试](benchmarks.zh.md) · [自动优化验收](optimization-acceptance.zh.md) |
| 补丁版本、发布验证和失败恢复 | [发布流程](release.zh.md) |

## 启动与验收

在仓库根目录使用 Node.js 22 或更新版本，以及 `package.json` 指定的 pnpm。

```bash
pnpm install --frozen-lockfile
pnpm test
node dist/cli.js examples/workspace/main.ts -o examples/workspace/workspace.ahk
```

在 Windows 上运行生成的 `workspace.ahk`，按 **Ctrl+Alt+Space**。选择 Write 或 Sketch，应用按配置出现在鼠标所在屏幕。编辑 TypeScript 目录即可加入自己的工作区。 [目录配置](../examples/workspace/catalog.ts)

在装有 WebView2 Runtime 的 x64 Windows 上，用同一编译命令把入口换成 `examples/workspace/webview.ts`，即可运行 WebView2 版启动器。配置 `AHK_EXE` 和 `AHK2EXE` 后，运行 `node test/webview-windows.js` 可复验脚本、消息桥和迁移后的 EXE。自动化覆盖中日韩文本往返，输入法候选窗口仍待实机验证。 [WebView2 启动器](../examples/workspace/webview.ts) · [Windows 专项验收](../test/webview-windows.js)

运行 `pnpm preview` 后，浏览器打开终端打印的地址。也可通过 `pnpm run preview:build` 生成可单独分享的 `dist/playground.html`。页面内的 Web Worker 和 CLI 共用编译器。 [预览入口](../preview/index.html)

| 检查 | 覆盖 |
| --- | --- |
| 编译器、CLI 与预览 | 依赖初始化、跨目录确定性、诊断、失败时保留输出、原生库定位和预览与 CLI 输出一致。 [语言](../test/compiler.test.js) · [项目](../test/compiler-project.test.js) · [优化](../test/compiler-optimization.test.js) · [预览测试](../test/preview.test.js) |
| 原生 Windows 执行 | GitHub Actions 使用 AutoHotkey v2.0.33 x64，验收真实定时器、原生 API、全局热键、搜索和键盘操作、应用窗口位置与 EXE 移动后的运行。 [运行夹具](../test/windows.js) · [工作流](../.github/workflows/ci.yml) |
| 发布包 | `pnpm pack` 生成 tarball 后在独立目录用 pnpm 安装，再用包内 CLI 编译导入 MsgBox 的独立入口。 [包入口与文件清单](../package.json) |

有 Windows runner 时，设置 `AHK_EXE` 为 AutoHotkey v2 可执行文件路径，再运行 `pnpm run test:windows`。日常可在 macOS 或 Linux 开发，生成代码的行为由 Windows CI 验收。 [工作流](../.github/workflows/ci.yml)

### 编译器改动的回归流程

1. 按共享语义成组修复。用最小用例在 Node.js 中确认预期行为，再补走同一转换或运行时路径的用例。例如，修 `this.value++` 时，检查接收者和计算属性键各求值一次、getter 和 setter 的调用顺序、表达式返回旧值，并在同一批检查中覆盖 `super`、经由 `any` 的访问和数组下标。 [成员更新用例](../test/fixtures/member-updates/scenario.ts)
2. 迭代时先跑相关的合规语料目录。使用覆盖报告中的方法检出 TypeScript 语料。每次改动后先构建编译器，再传入对应子目录。以装饰器为例，下面两个目录的 61 个符合条件的用例在一次本地测量中合计约 3.5 秒，完整语料约 47 秒，均不计构建时间。 [语法覆盖与语料检出](syntax-coverage.zh.md)

   ```sh
   pnpm run build
   corpus=/tmp/typescript-v6.0.3/tests/cases/conformance
   node test/syntax-conformance.js "$corpus/decorators" > /tmp/type-ahk-decorators.json
   node test/syntax-conformance.js "$corpus/esDecorators" > /tmp/type-ahk-es-decorators.json
   ```

3. 尽早在 Windows 上比对实际 AHK 输出。构建后可在配置了 `AHK_EXE` 的 Windows 环境直接运行 `node test/windows.js`，先跑运行时差分用例。整批修复完成后，跑完整合规语料、`pnpm test` 和 Windows 验收。 [Windows 差分脚本](../test/windows.js)

### 快速 Test262 反馈

- `pnpm test262:fetch` 取回固定版本的 Test262 到 `.cache/test262`，然后可本地运行 `node test/test262.js .cache/test262 --parse-only` 或带过滤器的编译检查。
- 只验证一小批用例时，在 GitHub Actions 手动触发 `test262=targeted`，用逗号或换行分隔 `test262_filter` 路径片段。例如：

  ```sh
  gh workflow run ci.yml --ref main -f test262=targeted -f test262_filter='built-ins/JSON/parse/,language/expressions/template-literal/'
  ```

  它只启动一个 Windows 分片并跳过编译器和 Windows 验收任务，任一匹配用例失败即失败。全量运行使用 `test262=full`，默认 16 个分片、每分片 2 并发；可用 `test262_shards` 和 `test262_workers` 覆盖。每分片 4 并发会明显引入额外超时，因此默认保持 2；普通运行时用例默认预算已从 5 秒提高到 10 秒，以稳定临界用例。汇总产物 `test262-summary.json` 已包含失败用例及简短错误，无需下载全部分片产物。 [工作流](../.github/workflows/ci.yml)

- 下载汇总并与上一轮比较：

  ```sh
  gh run download <run-id> -n test262-summary -D /tmp/type-ahk-test262
  node test/test262-compare.js old-summary.json /tmp/type-ahk-test262/test262-summary.json --fixed
  ```

  比较脚本也接受 `test262-shard-*` 结果目录，并列出新增通过与回归的用例。[比较工具](../test/test262-compare.js)

## 修改入口

| 职责 | 起点 |
| --- | --- |
| TypeScript 编译选项、模块图和动态导入 | [program.ts](../src/frontend/program.ts) · [modules.ts](../src/frontend/modules.ts) · [module-namespaces.ts](../src/frontend/module-namespaces.ts) |
| 已安装包解析、磁盘编译和预览快照 | [module-specifiers.ts](../src/frontend/module-specifiers.ts) · [disk-compiler.ts](../src/disk-compiler.ts) · [preview-project.ts](../src/preview-project.ts) |
| 手写 AHK 库声明与路径 | [libraries.ts](../src/frontend/libraries.ts) |
| TypeScript 符号、原生绑定与类型限制 | [bindings.ts](../src/frontend/bindings.ts) · [values.ts](../src/frontend/values.ts) |
| 模块转换入口与共享作用域 | [lower.ts](../src/frontend/lower.ts) · [context.ts](../src/frontend/lowering/context.ts) |
| 语句、表达式、赋值与解构 | [statements.ts](../src/frontend/lowering/statements.ts) · [expressions.ts](../src/frontend/lowering/expressions.ts) · [assignments.ts](../src/frontend/lowering/assignments.ts) |
| 函数、类和对象 | [functions.ts](../src/frontend/lowering/functions.ts) · [classes.ts](../src/frontend/lowering/classes.ts) · [records.ts](../src/frontend/lowering/records.ts) |
| 调用、属性访问与可选链 | [calls.ts](../src/frontend/lowering/calls.ts) · [members.ts](../src/frontend/lowering/members.ts) |
| 异步函数、生成器及可挂起循环 | [suspension.ts](../src/frontend/lowering/suspension.ts) · [suspended-loops.ts](../src/frontend/lowering/suspended-loops.ts) |
| 正则表达式转换 | [regexp.ts](../src/frontend/lowering/regexp.ts) |
| 运行时装配和按需裁剪 | [链接器](../src/backend/runtime-linker.ts) · [依赖图测试](../test/runtime-graph.test.js) · [接收者测试](../test/receiver-demand.test.js) |
| AHK 目标结构与发射 | [ahk.ts](../src/ahk.ts) · [emit.ts](../src/backend/emit.ts) |
| 诊断源位置与 CLI 输出 | [diagnostic.ts](../src/frontend/diagnostic.ts) · [cli.ts](../src/cli.ts) |
| WebView2 资源打包、宿主与消息桥 | [webview-bundle.ts](../src/webview-bundle.ts) · [host.ahk](../native/webview/host.ahk) · [client.js](../native/webview/client.js) |
| 实时预览 | [页面](../preview/index.html) · [代码编辑器](../preview/code-editor.js) · [浏览器编译](../preview/worker.js) · [TypeScript 语言服务](../src/frontend/editor-service.ts) |

- AHK 标识符不分大小写。生成名分配以 TypeScript 符号为准，同一个项目内统一处理大小写碰撞。 [符号分配](../src/frontend/bindings.ts)
- AHK v2 函数写入模块变量时需要显式 `global`。闭包、回调参数和函数对象的生命周期已在 Windows 上验证，改动时重跑对应夹具。 [函数转换](../src/frontend/lowering/functions.ts) · [Windows 夹具](../test/windows.js)
- 前端和预览依赖 TypeScript 6.0.3 的 JavaScript Compiler API，使用 `createProgram`、AST 和类型检查器。升级到 TypeScript 7 系列需要先迁移这些调用，再跑合规测试和 Windows 验收。 [TypeScript 7.0](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/) · [TypeScript 7.1 API 说明](https://devblogs.microsoft.com/typescript/announcing-typescript-7-1-beta/)
