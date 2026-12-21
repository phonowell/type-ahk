# type-ahk 开发交接

## 项目目标

把 TypeScript 编译成可读、可直接运行的 AutoHotkey v2 脚本，让现有 AHK 项目能逐个模块迁移。长期用一个 Windows 工作区启动器验收完整链路。它通过全局热键唤出原生搜索面板，启动并排列指定应用的窗口，最终能分发为 EXE。优先复用 TypeScript、官方 AHK 工具和社区原生库。仓库采用 MIT 许可证。 [GitHub 仓库](https://github.com/phonowell/type-ahk) · [规范索引](../specs/README.zh.md)

## 运行时优先级

暂缓支持运行时生成源码的 `eval` 和 `Function` 构造器、跨 agent 共享内存与原子等待及唤醒、多个独立 Realm 的创建与交互。保留已有字面量求值和函数构造、单进程原子操作及其回归测试。相关失败继续计入固定 Test262 分母，其他宿主接口和普通函数语义照常推进。出现实际 AHK 项目迁移需求时再评估。

## 里程碑

| 当前交付 | 验收入口 |
| --- | --- |
| TypeScript 严格语义 | TypeScript 6.0.3 合规语料中符合项目编译条件的 1,212 个用例全部通过，其中装饰器用例 61 个。Windows 差分测试单独验证运行行为。 [语法覆盖与复现](syntax-coverage.zh.md) |
| ECMAScript 运行时 | 修订 `3e90cc6` 在固定 Test262 范围内通过 39,434／39,977 条（98.64%），比 `811b6c0` 净增 948 条，Windows 工程验收通过。以本轮前另行验证的 37 条全部保留估算，净增 1,000 条的目标为 39,523 条。暂缓项仍计入分母。 [范围与结果](runtime-coverage.zh.md) |
| 离线预览与安装包 | 可从 CI 下载 `playground.html`，也可构建单文件 HTML。通过 CLI 导出的项目快照可把已安装包的源码一起带到离线预览。 [离线预览](../specs/012-offline-preview.md) · [源码包与项目快照](../specs/090-source-packages.md) |
| 运行时数据操作 | 支持 JSON 配置读写、字符串分隔和替换、稳定数组排序和定长 DataView。Windows CI 用工作区配置工具验证 EXE 搬迁后保存并重读。 [规范](../specs/097-runtime-data-operations.md) |
| WebView2 窗口 | `openWebView()` 按需打包页面资源。Windows CI 验证了双向调用、窗口缩放、迁移后的 EXE 和工作区启动器。 [验收规范](../specs/095-webview.md) · [Windows CI](https://github.com/phonowell/type-ahk/actions/runs/47285548819) |
| npm 自动发布 | `0.0.1` 创建 npm 包，`0.0.2` 通过 GitHub Actions 可信发布。后续只递增补丁号，推送标签即可触发验收、发布和 GitHub Release。 [npm 包](https://www.npmjs.com/package/type-ahk) · [v0.0.2 发布记录](https://github.com/phonowell/type-ahk/releases/tag/v0.0.2) · [发布手册](release.zh.md) |

完整里程碑和逐项验收条件见[规范索引](../specs/README.zh.md)。

里程碑验收提交 `67d2511` 的 Ubuntu 与 Windows CI 独立通过两次，两次构建出的 HTML 与 EXE 各自逐字节一致。Windows runner 实际打开并排列了 Notepad、Paint 和 File Explorer，也运行了预览导出的 AHK 及移到新目录的 EXE。 [验收与下载](https://github.com/phonowell/type-ahk/actions/runs/46832841234) · [独立复验](https://github.com/phonowell/type-ahk/actions/runs/46833234746)

- 库入口 `compile({ entry, output })` 返回生成的脚本文本或带源位置的诊断。`output` 可省略，默认使用入口旁的同名 `.ahk`。CLI 写入带 BOM 的 UTF-8 文件，编译出错时保留已有输出。 [库入口](../src/index.ts) · [CLI](../src/cli.ts)
- `type-ahk/ahk` 提供热键、定时器、文本、文件和窗口操作的类型声明，生成代码调用 AHK v2 内置函数。 [类型声明](../types/ahk.d.ts)
- CLI 使用固定的严格 TypeScript 检查规则。受支持的文件、值与语言语义见各份验收规范。 [规范索引](../specs/README.zh.md)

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
| 编译器、CLI 与预览 | 依赖初始化、跨目录确定性、诊断、失败时保留输出、原生库定位和预览与 CLI 输出一致。 [编译测试](../test/compiler.test.js) · [预览测试](../test/preview.test.js) |
| 原生 Windows 执行 | GitHub Actions 使用 AutoHotkey v2.0.33 x64，验收真实定时器、原生 API、全局热键、搜索和键盘操作、应用窗口位置与 EXE 移动后的运行。 [运行夹具](../test/windows.js) · [工作流](../.github/workflows/ci.yml) |
| 发布包 | `pnpm pack` 生成 tarball 后在独立目录用 pnpm 安装，再用包内 CLI 编译多文件示例。 [包入口与文件清单](../package.json) |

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
| AHK 目标结构与发射 | [ahk.ts](../src/ahk.ts) · [emit.ts](../src/backend/emit.ts) |
| 诊断源位置与 CLI 输出 | [diagnostic.ts](../src/frontend/diagnostic.ts) · [cli.ts](../src/cli.ts) |
| WebView2 资源打包、宿主与消息桥 | [webview-bundle.ts](../src/webview-bundle.ts) · [host.ahk](../native/webview/host.ahk) · [client.js](../native/webview/client.js) |
| 实时预览 | [页面](../preview/index.html) · [代码编辑器](../preview/code-editor.js) · [浏览器编译](../preview/worker.js) · [TypeScript 语言服务](../src/frontend/editor-service.ts) |

- AHK 标识符不分大小写。生成名分配以 TypeScript 符号为准，同一个项目内统一处理大小写碰撞。 [符号分配](../src/frontend/bindings.ts)
- AHK v2 函数写入模块变量时需要显式 `global`。闭包、回调参数和函数对象的生命周期已在 Windows 上验证，改动时重跑对应夹具。 [函数转换](../src/frontend/lowering/functions.ts) · [Windows 夹具](../test/windows.js)
- 前端和预览依赖 TypeScript 6.0.3 的 JavaScript Compiler API，使用 `createProgram`、AST 和类型检查器。升级到 TypeScript 7 系列需要先迁移这些调用，再跑合规测试和 Windows 验收。 [TypeScript 7.0](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/) · [TypeScript 7.1 API 说明](https://devblogs.microsoft.com/typescript/announcing-typescript-7-1-beta/)

## 接续点

- 覆盖报告列出已支持的语法、已验收的运行时 API 及剩余缺口。 [TypeScript 语法覆盖](syntax-coverage.zh.md) · [ECMAScript 运行时覆盖](runtime-coverage.zh.md)
- 类型数据候选为 thqby 的 AHK 声明文件。先验证小范围转换质量，并确认 LGPL-3.0 上游的声明如何分发。 [上游声明](https://github.com/thqby/vscode-autohotkey2-lsp/blob/main/syntaxes/ahk2.d.ahk) · [许可证](https://github.com/thqby/vscode-autohotkey2-lsp/blob/main/LICENSE)
- 原生库优先复用现有实现，依赖安装参考 `ahkpm`，EXE 打包交给官方 Ahk2Exe。集合兼容性单独用 Node 和 AHK 对照测试，先确定索引、越界和回调语义。 [AHK 社区库](https://github.com/thqby/ahk2_lib) · [ahkpm](https://ahkpm.dev/) · [Ahk2Exe](https://github.com/AutoHotkey/Ahk2Exe)
