# TypeScript 语法覆盖

[English](syntax-coverage.md) · 中文

[按主题查验收规范](../specs/README.zh.md) · [查看 Windows 运行结果与限制](runtime-coverage.zh.md)

CLI 和离线预览共用 TypeScript 前端和 AHK 代码生成器。各编号规范定义了支持的语法形式和运行时行为。Windows 测试会运行生成的脚本，并将输出与同一场景在 JavaScript 中的执行结果对照。

排查跨文件编译问题时，先核对[项目配置](../specs/009-project-configuration.md)、[源码包解析](../specs/090-source-packages.md)和 [JavaScript 包边界](../specs/093-embedded-javascript-packages.md)。

| 类别 | 支持的行为 | 已知限制 |
| --- | --- | --- |
| 语句 | C 风格循环、`do…while`、`switch` 分支贯穿、标签、异常、`var` 绑定、资源声明、每轮迭代独立捕获绑定的闭包，以及可返回记录或类实例的同步与异步迭代器协议。 [规范 021、022、032、033、038、047、048、053、054、057 和 060](../specs/README.zh.md) | |
| 表达式 | 条件表达式和逗号表达式，变量、可写属性及数组元素的前置与后置自增自减，复合赋值和逻辑赋值，可选访问及成员调用，计算属性键，可挂起的可迭代对象展开和解构，抽象相等及关系比较，Unicode 正则、匹配索引及对未参与匹配的捕获组的反向引用，以及 Number 和 BigInt 的算术、位运算和算术类型转换。 [规范 021、023、025、028、029、035–037、055、056、058、059、068–073 和 084](../specs/README.zh.md) | PCRE 的回溯、后行断言和大小写折叠差异。 [规范 068](../specs/068-unicode-regexp.md) |
| 字符串 | 字符串转换、装箱字符串、对象和数组插值、UTF-16 索引、字符访问、截取及搜索。字符串和模板字面量支持 NUL 和未配对的代理码元。 [规范 086](../specs/086-string-operations.md) | 含未配对代理码元的记录字面量属性键。 |
| 集合与缓冲区 | 按插入顺序迭代的 `Map` 和 `Set`，迭代器可观察集合变更，键使用 SameValueZero 比较。定长 `SharedArrayBuffer` 以零初始化，`slice` 会复制内容。 [规范 085](../specs/085-keyed-collections.md) · [规范 087](../specs/087-shared-array-buffer.md) | 缓冲区视图、`Atomics`、跨 Worker 共享及自定义缓冲区 species。 |
| 日期 | 从时间戳和 ISO 日期构造日期对象、本地日历转换、UTC 归一化及取值、ISO 和 JSON 序列化。 [规范 088](../specs/088-date.md) | 日期解析使用规范定义的 ISO 语法。 |
| 国际化 | 基于 Windows ICU，支持区域标识符和查找、文本分段、列表格式化分段、本地化数字和日期格式化、日期区间、按区域转换大小写和排序、复数规则、相对时间和 Intl 值枚举。 [规范 089](../specs/089-internationalization.md) | 旧版 ICU 的日期和时间样式预设，以及简写日期区间中字段来源的精确标注。 |
| 函数与对象 | 函数表达式、参数、对象方法和访问器、计算属性键转换、属性描述符、私有成员检查、继承内置类、记录、数组和类实例的原型链及变更，以及支持 Symbol 键和继承元数据的标准装饰器。 [规范 024、026、034、063–067、076–080 和 083](../specs/README.zh.md) | 部分有类型信息的成员访问仍使用 AutoHotkey 原型链。 |
| 挂起与恢复 | 在支持的表达式、条件语句、循环、`switch`、标签块和异常处理区域中使用 `await` 与 `yield`。支持同步和异步生成器、迭代器关闭、异步资源清理、循环模块图中的顶层 `await` 及用户定义的 thenable 解析。 [规范 030、031、039–049、052、054、057 和 061](../specs/README.zh.md) | |
| 声明与模块 | 枚举、合并的内部命名空间、表达式默认导出、擦除重载签名、泛型透传、模块命名空间实时绑定、字面量及有限候选集动态导入、基于项目及路径别名的动态导入、循环模块求值、带导入属性的 JSON 导入和重导出，以及已安装的 TypeScript 源码包。 [规范 027、049–052、062、074、075、081、082 和 090](../specs/README.zh.md) | 运行时导入要求有受支持的实现。 [包入口条件](../specs/090-source-packages.md) |

挂起测试用例覆盖嵌套循环、带标签的跳转、经过 `finally` 的待完成控制流，以及提前关闭迭代器。

## TypeScript 合规测试基线

基线采用 TypeScript 6.0.3 的合规测试语料及编译器的严格 ES 模块配置，逐个独立编译符合条件的 `.ts` 文件。其他文件格式、显式放宽严格模式的文件、由测试框架定义的虚拟文件或链接项目，以及在当前配置下产生 TypeScript 诊断的文件，都单独计数。通过率的分母计入编译成功、产生 `type-ahk` 诊断和编译器抛出异常的用例。报告逐文件列出结果，并按上游目录汇总。Windows 差分测试另行验证运行时行为。 [TypeScript 6.0.3 合规测试语料](https://github.com/microsoft/TypeScript/tree/050880ce59e30b356b686bd3144efe24f875ebc8/tests/cases/conformance)

初测为 **721 / 1,208（59.7%）**。全部 5,908 个文件中，1,161 个显式放宽了某项严格检查，1,007 个使用虚拟文件或链接，249 个采用其他文件格式，2,283 个在初测配置下产生 TypeScript 诊断。

当前编译器在同一语料上通过 **1,212 / 1,212（100%）**。当前配置下有 2,279 个文件产生 TypeScript 诊断。两个装饰器测试目录合计有 61 个通过的用例。

| 上游目录 | 初测 | 当前 |
| --- | ---: | ---: |
| 类 | 76 / 106 | 106 / 106 |
| 表达式 | 18 / 64 | 64 / 64 |
| 语句 | 23 / 28 | 28 / 28 |
| 外部模块 | 28 / 34 | 34 / 34 |
| 异步 | 18 / 68 | 68 / 68 |
| 生成器 | 6 / 8 | 8 / 8 |
| 类型系统 | 69 / 167 | 167 / 167 |
| 装饰器 | | 61 / 61 |

```sh
git clone --depth 1 --branch v6.0.3 https://github.com/microsoft/TypeScript.git /tmp/typescript-v6.0.3
pnpm run build
node test/syntax-conformance.js /tmp/typescript-v6.0.3/tests/cases/conformance > /tmp/type-ahk-conformance-results.json
```
