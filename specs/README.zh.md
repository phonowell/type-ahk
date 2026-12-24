# 验收规范索引

[English](README.md) · 中文

[语法覆盖](../docs/syntax-coverage.zh.md) · [运行时覆盖](../docs/runtime-coverage.zh.md) · [性能实测](../docs/benchmarks.zh.md)

## 编译器、命令行与预览

| 里程碑 | 规范 |
| --- | --- |
| 001 | [原生编译器基础](001-native-compiler.md) |
| 002 | [手写 AutoHotkey 库](002-native-libraries.md) |
| 003 | [实时编译预览](003-live-preview.md) |
| 004 | [Windows 工作区启动器](004-workspace-launcher.md) |
| 005 | [Windows 可执行文件打包](005-executable-packaging.md) |
| 008 | [运行时错误定位](008-runtime-source-locations.md) |
| 009 | [项目配置](009-project-configuration.md) |
| 010 | [项目预览](010-project-preview.md) |
| 012 | [离线 HTML 预览](012-offline-preview.md) |
| 013 | [浏览器项目文件](013-preview-project-files.md) |
| 014 | [原生自动化 API](014-native-automation-api.md) |
| 016 | [工作区布局](016-workspace-layouts.md) |
| 017 | [可读的集合输出](017-readable-output.md) |
| 019 | [预览中的项目路径别名](019-preview-project-configuration.md) |
| 020 | [预览中的 TypeScript 编辑](020-typescript-editor.md) |
| 090 | [可安装的源码包](090-source-packages.md) |
| 093 | [内嵌 JavaScript 包](093-embedded-javascript-packages.md) |
| 095 | [WebView2 窗口](095-webview.md) |
| 125 | [Test262 语法早期错误](125-test262-early-errors.md) |
| 131 | [未解析标识符的运行时行为](131-unresolved-runtime-identifiers.md) |

## 模块

| 里程碑 | 规范 |
| --- | --- |
| 015 | [模块组合](015-module-composition.md) |
| 049 | [顶层 await 与模块初始化](049-top-level-await.md) |
| 050 | [模块命名空间值](050-module-namespace-values.md) |
| 051 | [动态模块导入](051-dynamic-import.md) |
| 052 | [循环模块求值](052-cyclic-modules.md) |
| 062 | [计算式动态导入](062-computed-import.md) |
| 074 | [JSON 模块导入属性](074-json-import-attributes.md) |
| 075 | [基于项目的动态导入](075-project-dynamic-imports.md) |
| 081 | [通配符路径别名的固定目标](081-fixed-path-aliases.md) |
| 082 | [静态 JSON 命名空间导入](082-json-namespace-imports.md) |

## 函数、控制流与迭代

| 里程碑 | 规范 |
| --- | --- |
| 011 | [循环与字符串模板](011-loops-and-templates.md) |
| 018 | [箭头函数值](018-function-expressions.md) |
| 021 | [控制流与更新运算符](021-control-flow-and-operators.md) |
| 022 | [分支与异常](022-branching-and-exceptions.md) |
| 023 | [空值与可选访问](023-nullish-values.md) |
| 024 | [函数参数与展开](024-functions-and-spread.md) |
| 025 | [解构](025-destructuring.md) |
| 027 | [TypeScript 运行时声明](027-typescript-declarations.md) |
| 032 | [标签模板与 var 绑定](032-tagged-templates-and-var.md) |
| 033 | [显式资源管理](033-explicit-disposal.md) |
| 038 | [字符串与数组的迭代形式](038-iteration.md) |
| 053 | [捕获循环绑定的闭包](053-loop-closures.md) |
| 054 | [循环头中的资源声明](054-loop-resources.md) |
| 055 | [可选成员调用](055-optional-member-calls.md) |
| 057 | [用户定义的迭代器协议](057-iterator-protocols.md) |
| 058 | [可迭代对象展开](058-iterable-spread.md) |
| 059 | [可迭代对象解构](059-iterable-destructuring.md) |
| 060 | [迭代结果对象](060-iterator-result-objects.md) |
| 076 | [标准类装饰器](076-standard-decorators.md) |
| 117 | [Function 原型上的调用方法](117-function-prototype-invocation.md) |
| 135 | [函数参数数量反射](135-runtime-function-length.md) |
| 136 | [函数与类的运行时名称](136-runtime-function-names.md) |
| 142 | [Function 构造器](142-function-constructor.md) |
| 143 | [字面量 eval](143-literal-eval.md) |

## 异步函数与生成器

| 里程碑 | 规范 |
| --- | --- |
| 030 | [异步函数与 await](030-async-functions.md) |
| 031 | [同步生成器](031-generators.md) |
| 039 | [同步循环形式中的 await](039-async-loops.md) |
| 040 | [同步循环形式中的生成器挂起](040-generator-loops.md) |
| 041 | [集合循环中的挂起](041-suspended-enumeration.md) |
| 042 | [跨 await 的异常处理](042-async-exception-regions.md) |
| 043 | [跨 yield 的生成器完成语义](043-generator-exception-regions.md) |
| 044 | [消费生成器时的挂起](044-suspended-generator-iteration.md) |
| 045 | [表达式中的 await 与 yield](045-suspended-expressions.md) |
| 046 | [switch 与带标签语句中的挂起](046-suspended-branches.md) |
| 047 | [异步生成器与异步迭代](047-async-generators.md) |
| 048 | [挂起前后的资源清理](048-async-disposal.md) |
| 061 | [thenable 解析](061-thenable-resolution.md) |
| 067 | [类定义中的挂起](067-suspended-class-definitions.md) |
| 073 | [解构中的挂起](073-suspended-destructuring.md) |
| 126 | [Date 与 Promise 内置对象](126-date-promise-intrinsics.md) |

## 对象、类与反射

| 里程碑 | 规范 |
| --- | --- |
| 007 | [记录对象](007-records.md) |
| 026 | [类与继承](026-classes.md) |
| 029 | [记录对象的计算属性键与迭代](029-record-operations.md) |
| 034 | [对象方法与访问器](034-object-methods-and-accessors.md) |
| 063 | [运行时类](063-runtime-classes.md) |
| 064 | [私有成员检查](064-private-members.md) |
| 065 | [通过 super 写入](065-super-writes.md) |
| 066 | [计算类成员名](066-computed-class-keys.md) |
| 077 | [对象原型](077-object-prototypes.md) |
| 078 | [记录对象的属性描述符](078-property-descriptors.md) |
| 079 | [类原型反射](079-class-prototypes.md) |
| 080 | [内置值的原型反射](080-built-in-prototypes.md) |
| 083 | [类对象的原型变更](083-class-prototype-mutation.md) |
| 100 | [对象条目与 Promise 组合](100-object-entries-and-promise-combinators.md) |
| 104 | [普通记录的完整性与反射](104-record-integrity-and-reflection.md) |
| 114 | [Error 构造器的身份](114-error-intrinsics.md) |
| 115 | [Object 构造器和静态方法的身份](115-object-intrinsics.md) |
| 118 | [自有属性查询](118-own-property-observation.md) |
| 119 | [构造与 new.target](119-construction.md) |
| 121 | [Symbol 函数与原型](121-symbol-intrinsics.md) |
| 123 | [属性枚举](123-property-enumeration.md) |
| 124 | [类方法作为值](124-class-method-values.md) |
| 132 | [对象与字符串原型方法](132-object-and-string-prototype-methods.md) |
| 140 | [Proxy 操作](140-proxy-operations.md) |
| 141 | [全局对象](141-global-object.md) |

## 数组、集合与二进制数据

| 里程碑 | 规范 |
| --- | --- |
| 006 | [稠密数组](006-arrays.md) |
| 035 | [稀疏数组语法](035-sparse-arrays.md) |
| 085 | [Map 与 Set](085-keyed-collections.md) |
| 087 | [定长 SharedArrayBuffer](087-shared-array-buffer.md) |
| 091 | [数组搜索、归约与展平](091-array-search-and-reduction.md) |
| 092 | [ArrayBuffer 和 Uint8Array](092-byte-arrays.md) |
| 097 | [运行时数据操作](097-runtime-data-operations.md) |
| 099 | [集合与文本操作](099-collection-and-text-operations.md) |
| 102 | [类型化数组元素格式](102-typed-array-elements.md) |
| 109 | [可调整大小的缓冲区和视图边界](109-resizable-buffers.md) |
| 110 | [共享整数视图的等待与通知](110-atomic-waits.md) |
| 111 | [原子整数操作](111-atomic-integer-operations.md) |
| 113 | [Array 构造器和静态方法的身份](113-array-intrinsics.md) |
| 116 | [类型化数组构造器和原型的身份](116-typed-array-intrinsics.md) |
| 122 | [二进制存储构造器](122-binary-storage-intrinsics.md) |
| 127 | [缓冲区特性检测](127-buffer-feature-detection.md) |
| 128 | [数组属性与通用方法](128-array-property-and-generic-methods.md) |
| 129 | [类型化数组原型方法](129-typed-array-prototype-methods.md) |
| 130 | [数组和类型化数组的属性描述符](130-array-and-typed-array-descriptors.md) |
| 133 | [Map 和 Set 内建对象](133-map-set-intrinsics.md) |
| 137 | [弱集合与 JSON 对象身份](137-weak-collections-and-json-identity.md) |
| 139 | [Atomics 与 BigInt 内建对象](139-atomics-and-bigint-intrinsics.md) |

## 值、文本与国际化

| 里程碑 | 规范 |
| --- | --- |
| 028 | [值运算符](028-value-operators.md) |
| 036 | [正则表达式字面量](036-regular-expressions.md) |
| 037 | [BigInt 字面量与算术](037-bigint.md) |
| 056 | [BigInt 位运算](056-bigint-bitwise.md) |
| 068 | [Unicode 正则表达式与匹配索引](068-unicode-regexp.md) |
| 069 | [抽象相等](069-abstract-equality.md) |
| 070 | [关系比较](070-relational-comparison.md) |
| 071 | [Number 特殊值](071-number-special-values.md) |
| 072 | [算术类型转换](072-arithmetic-coercion.md) |
| 084 | [正则表达式反向引用](084-regexp-backreferences.md) |
| 086 | [字符串转换与操作](086-string-operations.md) |
| 088 | [Date 值与 UTC 转换](088-date.md) |
| 089 | [国际化](089-internationalization.md) |
| 101 | [全局数值函数与 Math](101-global-number-and-math.md) |
| 103 | [URI 编解码](103-uri-encoding.md) |
| 105 | [BigInt 构造与位宽转换](105-bigint-conversion.md) |
| 106 | [字符串构造与反向搜索](106-string-construction.md) |
| 107 | [日期字段、修改与格式化](107-date-attributes.md) |
| 108 | [字符串迭代与正则匹配](108-string-iterators.md) |
| 112 | [Math 内置对象与函数的身份](112-math-intrinsics.md) |
| 120 | [Number 和 Boolean 构造器](120-scalar-constructors.md) |
| 134 | [正则表达式原型方法](134-regexp-prototype-methods.md) |
| 138 | [RegExp 构造与反射](138-regexp-constructor.md) |

## 基准测试与优化

| 里程碑 | 规范 |
| --- | --- |
| 094 | [基准测试](094-benchmarks.md) |
| 096 | [运行性能](096-runtime-performance.md) |
| 098 | [原生数值函数](098-native-numeric-functions.md) |
| 144 | [自动优化与整体验收](144-automatic-optimization.md) |
| 145 | [运行时按需链接](145-runtime-tree-shaking.md) |
| 146 | [运行时依赖图与按需装配](146-runtime-dependency-graph.md) |
| 147 | [内建协议与公开方法分离](147-intrinsic-protocols.md) |
| 148 | [运行时依赖环清零](148-runtime-cycle-elimination.md) |
| 149 | [默认按需激活内建能力](149-automatic-intrinsic-demand.md) |

Windows 工作区启动器综合验收多文件 TypeScript 输入、类型化原生 GUI 事件、显示器选择、窗口布局和 EXE 打包。 [工作区启动器示例](../examples/workspace/main.ts)

每次变更通过编号规范定义可观察行为、兼容性和验收用例。先在规范旁补充验收用例，再实现行为。若有意改变原有约定，请在规范中记录。
