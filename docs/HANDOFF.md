# type-ahk 开发交接

## 项目目标

把 TypeScript 编译成可读、可直接运行的 AutoHotkey v2 脚本，让现有 AHK 项目能逐个模块迁移。长期用一个 Windows 工作区启动器验收完整链路。它通过全局热键唤出原生搜索面板，启动并排列指定应用的窗口，最终能分发为 EXE。优先复用 TypeScript、官方 AHK 工具和社区原生库。仓库采用 MIT 许可证。 [GitHub 仓库](https://github.com/phonowell/type-ahk) · [Spec 索引](../specs/README.md)

## 里程碑

| 里程碑 | 交付 |
| --- | --- |
| [001 编译器基础](../specs/001-native-compiler.md) | 多文件模块、闭包、控制流、基本值、类型化调用和源文件诊断。基线 `8c43c86` 通过了 [Ubuntu 和 Windows CI](https://github.com/phonowell/type-ahk/actions/runs/46822958784)。 |
| [002 手写 AHK 库互操作](../specs/002-native-libraries.md) | 具名导入使用相邻的 `.d.ahk.ts` 签名。生成的 `#Include` 按输出目录定位并去重，支持 CLI `-o`。已通过 [Windows CI](https://github.com/phonowell/type-ahk/actions/runs/46825472496)。 |
| [003 实时编译预览](../specs/003-live-preview.md) | `pnpm preview` 启动本地 HTML 页面，编辑单文件 TypeScript 时自动显示生成的 AHK 或带行列的诊断。已在 Chromium 验证实时更新、诊断恢复与连续编辑。 |
| [004 工作区启动器](../specs/004-workspace-launcher.md) · [005 EXE](../specs/005-executable-packaging.md) | Ctrl+Alt+Space 打开原生搜索面板，选中工作区后启动并排列窗口。Windows CI 构建 x64 EXE。 |
| [006 数组](../specs/006-arrays.md) · [007 记录](../specs/007-records.md) · [011 循环](../specs/011-loops-and-templates.md) | 工作区目录使用 TypeScript 数据定义。Node 和 AutoHotkey 共用差分测试夹具。 |
| [008 错误定位](../specs/008-runtime-source-locations.md) · [009 项目配置](../specs/009-project-configuration.md) | 支持从 AHK 运行时行号定位 TypeScript，以及读取 `tsconfig.json` 路径别名。 |
| [010 多文件预览](../specs/010-project-preview.md) · [012 离线 HTML](../specs/012-offline-preview.md) | 浏览器预览包含完整启动器示例。可直接打开 `dist/playground.html`。已在断网的 Chromium 中验收。 |
| [013 浏览器项目文件](../specs/013-preview-project-files.md) | 在浏览器打开自己的目录，选择编译入口，下载单个 AHK 或带库的 ZIP。 |
| [014 原生 API](../specs/014-native-automation-api.md) · [015 模块组合](../specs/015-module-composition.md) · [018 箭头函数](../specs/018-function-expressions.md) | 扩充窗口、文本和文件 API，支持命名空间访问、重导出和原生库中的类型化回调。 |
| [016 窗口布局](../specs/016-workspace-layouts.md) · [017 生成代码排版](../specs/017-readable-output.md) | 布局采用鼠标所在屏幕和相对区域。大数组和记录会换行，并保留行号映射。 |
| [019 预览项目配置](../specs/019-preview-project-configuration.md) | 浏览器和 CLI 共用路径别名解析。编辑继承的配置后会即时更新 AHK 或报出导入错误。 |
| [020 TypeScript 编辑器](../specs/020-typescript-editor.md) | 离线预览提供类型补全、悬停类型、项目内定义跳转和源码错误标记。切换文件保留各文件的撤销历史。 |
| [021 至 025 控制流与函数](../specs/README.md) | 普通循环、异常、空值、可选链、默认与剩余参数、展开和解构。 |
| [026 至 029 类、类型声明和值运算](../specs/README.md) | 类、继承、枚举、命名空间、默认导出、短路运算、位运算、计算属性和对象遍历。 |
| [030 至 038 挂起与运行时语法](../specs/README.md) | 支持规范中列出的 `await` 和 `yield` 位置，以及标签模板、`var`、`using`、对象访问器、稀疏数组、正则、BigInt 和字符串迭代。 |
| [039 至 041 循环中的挂起](../specs/README.md) | `await` 和 `yield` 支持分支、普通循环、数组与字符串遍历和键枚举，并保留循环局部变量及带标签跳转的语义。 |
| [042 至 044 异常处理与迭代器关闭](../specs/README.md) | 支持跨 `await` 和 `yield` 的 `try/catch/finally`，以及挂起的 `for…of` 退出时关闭生成器。 |
| [045 表达式中的挂起](../specs/045-suspended-expressions.md) | 支持运算符、调用、属性访问和集合构造中的 `await` 和 `yield`，保留求值顺序与短路行为。 |
| [046 分支中的挂起](../specs/046-suspended-branches.md) | 支持 `switch` 判别值、匹配条件、分支体和标签块中的挂起，保留分支贯穿与退出时的清理。 |
| [047 异步生成器](../specs/047-async-generators.md) · [048 异步资源清理](../specs/048-async-disposal.md) | 支持异步生成器请求排队、`yield*` 委托、`for await…of` 关闭和 `await using` 块退出清理。 |
| [049 顶层 await](../specs/049-top-level-await.md) · [050 模块命名空间](../specs/050-module-namespace-values.md) | 导入方等待静态依赖完成，独立依赖可交错执行。命名空间值支持计算属性、重导出和读取最新的导出值。 |
| [051 动态导入](../specs/051-dynamic-import.md) · [052 循环模块](../specs/052-cyclic-modules.md) | 字面量 `import()` 按需执行预编译模块。循环组件保留实时绑定并在整体完成或失败后通知外部导入方。 |
| [053 循环闭包](../specs/053-loop-closures.md) · [054 循环资源](../specs/054-loop-resources.md) | 闭包保留所属迭代的块级绑定。循环头可声明 `using` 和 `await using`，资源按各自的作用域清理。 |
| [055 可选成员调用](../specs/055-optional-member-calls.md) · [056 BigInt 位运算](../specs/056-bigint-bitwise.md) | 可选调用保留接收者和短路行为。BigInt 支持任意位宽的按位操作与有符号移位。 |
| [057 迭代器协议](../specs/057-iterator-protocols.md) · [058 可迭代对象展开](../specs/058-iterable-spread.md) | 记录和类可以提供同步或异步迭代器。循环、生成器委托和展开按各自的求值顺序读取迭代器。 |
| [059 可迭代对象解构](../specs/059-iterable-destructuring.md) | 数组解构通过迭代器按需读取。跳过项只推进迭代器，提前结束会关闭迭代器。 |
| [060 类实例作为迭代结果](../specs/060-iterator-result-objects.md) | 同步与异步迭代可读取类实例的 `done` 与 `value`，包括继承的访问器。 |
| [061 Thenable 解析](../specs/061-thenable-resolution.md) | `await`、Promise 链和异步返回值可采用记录和类提供的 `then`，保留访问器、副作用顺序和首次结算语义。 |
| [062 计算式动态导入](../specs/062-computed-import.md) | 编译器将字符串字面量或有限联合类型解析为候选模块。运行时根据实参按需加载并复用模块。 |
| [063 运行时类](../specs/063-runtime-classes.md) | 类表达式和局部类声明每次求值都创建独立的类与原型，支持闭包捕获、动态继承和 `super`。 |
| [064 私有成员检查](../specs/064-private-members.md) | `#name in value` 检查接收者已初始化的私有成员。读写和调用会验证成员归属。 |
| [065 通过 super 写入](../specs/065-super-writes.md) | 运行时类通过 `super` 赋值、解构或更新属性时，继承的 setter 会收到当前实例或类。 |
| [066 计算类成员名](../specs/066-computed-class-keys.md) | 字段、方法和访问器的计算名按类定义顺序求值，括号访问与点号访问共用成员名。 |
| [067 类定义中的挂起](../specs/067-suspended-class-definitions.md) | 继承表达式与计算成员名可在外围函数、生成器或模块中挂起，恢复后继续求值并完成静态初始化。 |
| [068 Unicode 正则和捕获索引](../specs/068-unicode-regexp.md) | `u` 和 `v` 支持 Unicode 属性与集合，`d` 提供各捕获组的 UTF-16 范围。 |
| [069 抽象相等](../specs/069-abstract-equality.md) | `==` 和 `!=` 支持布尔值、数字文本、BigInt 和按协议转换的对象。 |
| [070 关系比较](../specs/070-relational-comparison.md) | 字符串按 UTF-16 码元排序。BigInt 与数字精确比较，对象按从左到右的顺序转换。 |
| [071 数字特殊值](../specs/071-number-special-values.md) | 除法、余数和幂运算处理 `NaN`、无穷大和带符号的零，支持相关谓词和 `Object.is`。 |
| [072 算术类型转换](../specs/072-arithmetic-coercion.md) | 算术运算按求值顺序转换对象和值，支持字符串拼接、`Number()` 和 BigInt 混算错误。已通过 [Windows 差分验收](https://github.com/phonowell/type-ahk/actions/runs/46884906885)。 |
| [073 挂起解构](../specs/073-suspended-destructuring.md) | `await` 和 `yield` 可出现在解构默认值、计算键和赋值目标中。恢复时继续读取原来的迭代器，提前退出时从内到外关闭。已通过 [Windows 差分验收](https://github.com/phonowell/type-ahk/actions/runs/46886012339)。 |
| [074 JSON 模块导入属性](../specs/074-json-import-attributes.md) | CLI 和离线预览支持 JSON 默认导入、重导出及带 `with` 选项的动态导入。同一文件共用一个默认值。已通过 [Windows 差分验收](https://github.com/phonowell/type-ahk/actions/runs/46887537620)。 |
| [075 项目内动态导入](../specs/075-project-dynamic-imports.md) | CLI 和离线预览按项目配置打包运行时字符串可选的模块，运行时按需初始化并复用模块。已通过 [Windows 差分验收](https://github.com/phonowell/type-ahk/actions/runs/46888854797)。 |
| [076 标准类装饰器](../specs/076-standard-decorators.md) | 类替换、方法包装、符号成员、访问器和私有字段支持装饰及初始化，子类可读取和覆盖继承的元数据。已通过 [Windows 差分验收](https://github.com/phonowell/type-ahk/actions/runs/46892114130)。 |
| [077 对象原型](../specs/077-object-prototypes.md) | 普通记录支持设置和读取原型、继承访问器、按原型链枚举和检测原型循环。已通过 [Windows 差分验收](https://github.com/phonowell/type-ahk/actions/runs/46893592327)。 |
| [078 记录属性描述符](../specs/078-property-descriptors.md) | 普通记录支持定义和读取属性描述符，并在赋值、删除、展开、剩余解构和枚举中遵循属性标志。已通过 [Windows 差分验收](https://github.com/phonowell/type-ahk/actions/runs/46894815805)。 |
| [079 类原型反射](../specs/079-class-prototypes.md) | `Class.prototype` 和 `Object.getPrototypeOf` 保持类原型的身份，`Object.hasOwn` 区分类字段、方法、访问器以及符号成员的归属。已通过 [Windows 差分验收](https://github.com/phonowell/type-ahk/actions/runs/46895711213)。 |
| [080 内置值原型反射](../specs/080-built-in-prototypes.md) | `Object.getPrototypeOf` 支持基本值、数组、函数、正则和 Promise。`Object.hasOwn` 支持稀疏数组和 UTF-16 字符串索引。已通过 [Windows 差分验收](https://github.com/phonowell/type-ahk/actions/runs/46896720547)。 |
| [081 通配符路径别名的固定目标](../specs/081-fixed-path-aliases.md) | 运行时字符串可匹配固定目标，保留精确别名、通配符前缀及替换项顺序。已通过 [Windows 差分验收](https://github.com/phonowell/type-ahk/actions/runs/46898279130)。 |
| [082 静态 JSON 命名空间导入](../specs/082-json-namespace-imports.md) | 静态命名空间导入、重导出和动态导入共享一个命名空间。离线编辑器检查 `default` 的字段类型并可跳转到 JSON 源文件。已通过 [Windows 差分验收](https://github.com/phonowell/type-ahk/actions/runs/46899958005)。 |
| [083 类原型变更](../specs/083-class-prototype-mutation.md) | 改写兼容类对象的原型后，已有实例按新的原型链读取成员和执行 `instanceof`，并保留自有数据与私有成员。已通过 [Windows 差分验收](https://github.com/phonowell/type-ahk/actions/runs/46901128074)。 |
| [084 正则反向引用](../specs/084-regexp-backreferences.md) | 数字和命名反向引用在对应捕获组未参与时匹配空字符串，保留捕获编号、索引和原始表达式。已通过 [Windows 差分验收](https://github.com/phonowell/type-ahk/actions/runs/46901725059)。 |

里程碑验收提交 `67d2511` 的 Ubuntu 与 Windows CI 独立通过两次，两次构建出的 HTML 与 EXE 各自逐字节一致。Windows runner 实际打开并排列了 Notepad、Paint 和 File Explorer，也运行了预览导出的 AHK 及移到新目录的 EXE。 [验收与下载](https://github.com/phonowell/type-ahk/actions/runs/46832841234) · [独立复验](https://github.com/phonowell/type-ahk/actions/runs/46833234746)

- 库入口 `compile({ entry, output })` 返回生成的脚本文本或带源位置的诊断。`output` 可省略，默认使用入口旁的同名 `.ahk`。CLI 写入带 BOM 的 UTF-8 文件，编译出错时保留已有输出。 [库入口](../src/index.ts) · [CLI](../src/cli.ts)
- `type-ahk/ahk` 提供热键、定时器、文本、文件和窗口操作的类型声明，生成代码调用 AHK v2 内置函数。 [类型声明](../types/ahk.d.ts)
- CLI 使用固定的严格 TypeScript 检查规则。受支持的文件、值与语言语义见各份验收规范。 [Spec 索引](../specs/README.md)

## 启动与验收

在仓库根目录使用 Node.js 22 或更新版本，以及 `package.json` 指定的 pnpm。

```bash
pnpm install --frozen-lockfile
pnpm test
node dist/cli.js examples/workspace/main.ts -o examples/workspace/workspace.ahk
```

在 Windows 上运行生成的 `workspace.ahk`，按 **Ctrl+Alt+Space**。选择 Write 或 Sketch，应用按配置出现在鼠标所在屏幕。编辑 TypeScript 目录即可加入自己的工作区。 [目录配置](../examples/workspace/catalog.ts)

运行 `pnpm preview` 后，浏览器打开终端打印的地址。也可通过 `pnpm run preview:build` 生成可单独分享的 `dist/playground.html`。页面内的 Web Worker 和 CLI 共用编译器。 [预览入口](../preview/index.html)

| 检查 | 覆盖 |
| --- | --- |
| 编译器、CLI 与预览 | 依赖初始化、跨目录确定性、诊断、失败时保留输出、原生库定位和预览与 CLI 输出一致。 [编译测试](../test/compiler.test.js) · [预览测试](../test/preview.test.js) |
| 原生 Windows 执行 | GitHub Actions 使用 AutoHotkey v2.0.33 x64，验收真实定时器、原生 API、全局热键、搜索和键盘操作、应用窗口位置与 EXE 移动后的运行。 [运行夹具](../test/windows.js) · [工作流](../.github/workflows/ci.yml) |
| 发布包 | `pnpm pack` 生成 tarball 后在独立目录用 pnpm 安装，再用包内 CLI 编译多文件示例。 [包入口与文件清单](../package.json) |

有 Windows runner 时，设置 `AHK_EXE` 为 AutoHotkey v2 可执行文件路径，再运行 `pnpm run test:windows`。日常可在 macOS 或 Linux 开发，生成代码的行为由 Windows CI 验收。 [工作流](../.github/workflows/ci.yml)

## 修改入口

| 职责 | 起点 |
| --- | --- |
| TypeScript Program、模块解析与初始化顺序 | [program.ts](../src/frontend/program.ts) · [modules.ts](../src/frontend/modules.ts) |
| 手写 AHK 库声明与路径 | [libraries.ts](../src/frontend/libraries.ts) |
| TypeScript 符号、原生绑定、类型限制和语义转换 | [bindings.ts](../src/frontend/bindings.ts) · [values.ts](../src/frontend/values.ts) · [lower.ts](../src/frontend/lower.ts) |
| AHK 目标结构与发射 | [ahk.ts](../src/ahk.ts) · [emit.ts](../src/backend/emit.ts) |
| 诊断源位置与 CLI 输出 | [diagnostic.ts](../src/frontend/diagnostic.ts) · [cli.ts](../src/cli.ts) |
| 实时预览 | [页面](../preview/index.html) · [代码编辑器](../preview/code-editor.js) · [浏览器编译](../preview/worker.js) · [TypeScript 语言服务](../src/frontend/editor-service.ts) |

- AHK 标识符不分大小写。生成名分配以 TypeScript 符号为准，同一个项目内统一处理大小写碰撞。 [符号分配](../src/frontend/bindings.ts)
- AHK v2 函数写入模块变量时需要显式 `global`。闭包、回调参数和函数对象的生命周期已在 Windows 上验证，改动时重跑对应夹具。 [转换实现](../src/frontend/lower.ts) · [Windows 夹具](../test/windows.js)
- 编译器用 TypeScript 6.0.3 的 JavaScript Compiler API 提供 AST、类型和符号。TypeScript 7.0 未提供程序化 API，7.1 的新 API 需要迁移前端。后端只依赖 AHK 目标结构。 [TypeScript 7.0](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/) · [TypeScript 7.1 Beta](https://devblogs.microsoft.com/typescript/announcing-typescript-7-1-beta/)

## 接续点

- 已覆盖的语法、对应规范和主要缺口见 [TypeScript 语法覆盖表](syntax-coverage.md)。
- 类型数据候选为 thqby 的 AHK 声明文件。先验证小范围转换质量，并确认 LGPL-3.0 上游的声明如何分发。 [上游声明](https://github.com/thqby/vscode-autohotkey2-lsp/blob/main/syntaxes/ahk2.d.ahk) · [许可证](https://github.com/thqby/vscode-autohotkey2-lsp/blob/main/LICENSE)
- 原生库优先复用现有实现，依赖安装参考 `ahkpm`，EXE 打包交给官方 Ahk2Exe。集合兼容性单独用 Node 和 AHK 对照测试，先确定索引、越界和回调语义。 [AHK 社区库](https://github.com/thqby/ahk2_lib) · [ahkpm](https://ahkpm.dev/) · [Ahk2Exe](https://github.com/AutoHotkey/Ahk2Exe)
