# ECMAScript 运行时覆盖

[English](runtime-coverage.md)

严格 TypeScript 合规语料验证编译行为。Windows 运行时套件用 Node.js 和 type-ahk 编译生成的 AutoHotkey 执行同一份用例，比较稀疏数组、回调修改、UTF-16 字符串、二进制视图和异常行为。 [语法覆盖](syntax-coverage.zh.md) · [Windows 差分套件](../test/windows.js)

## Windows 工程验收与 Test262 基线

[修订 `09de2ca` 的 CI](https://github.com/phonowell/type-ahk/actions/runs/50970710339) 通过了 Windows 工程验收。下表的 Test262 数据来自较早的修订 `96066b6`。项目按严格脚本和 ES 模块语义运行固定语料。下表保留全量结果，单独列出复测。

| 验证范围 | 通过数 | 说明 |
| --- | ---: | --- |
| [Test262 全量运行](https://github.com/phonowell/type-ahk/actions/runs/50957716489) | 39,643／39,977（99.16%） | 333 条结果不符，1 条超时，工作流报告失败 |
| [超时用例单独复测](https://github.com/phonowell/type-ahk/actions/runs/50959212441) | 1／1 | `intl402/supportedLocalesOf-consistent-with-resolvedOptions.js` 在原 10 秒时限内用时 7.176 秒 |
| 非暂缓用例，含复测 | **39,644／39,644** | 按用例路径去重，覆盖全部非暂缓用例 |

333 条结果不符的用例与 `5c0cfde` 的失败路径一致，涉及独立 Realm 175 条、跨 agent 操作 112 条、动态 `eval` 44 条和动态 `Function` 2 条。覆盖率仅描述固定语料。迁移项目时仍需验证 Promise 任务顺序、弱引用回收、动态正则语法、内置对象子类和反射，以及时区与国际化行为。

暂缓支持运行时生成源码的 `eval` 和 `Function` 构造器、跨 agent 共享内存与原子等待及唤醒、多个独立 Realm 的创建与交互。保留已有字面量求值和函数构造、单进程原子操作及其回归测试。相关失败继续计入固定 Test262 分母，其他宿主接口和普通函数语义照常推进。出现实际 AHK 项目迁移需求时再评估。

## 已知限制与支持范围

| API 类别 | 已覆盖行为 | 审计确认的缺口 |
| --- | --- | --- |
| Array | 稀疏索引读写、从原型读取空槽、类数组对象的回调与迭代方法，以及搜索、切片、稳定排序、索引和名称属性描述符、长度锁定、完整性操作及构造器与方法身份 | 种属分配及其余内置行为 |
| Map 和 Set | 查找、修改、SameValueZero 键比较、迭代、`forEach`、可作为函数值调用的 `Map.groupBy`、构造器与方法身份及原型反射 | 迭代器原型反射和子类构造 |
| String 和 RegExp | UTF-16 索引和切片、字符串构造、搜索、首尾空白处理、大小写转换、分隔、替换、Unicode 规范化、字符串迭代、正则构造与反射、五种正则符号方法的自定义分派和 `exec`、分割和匹配迭代的种属构造、正则实例的属性描述符、Unicode 17.0.0 属性成员关系，以及带描述符 raw 段的冻结模板对象 | 动态模式的完整 ECMAScript 语法和正则子类的边界情况 |
| 二进制数据 | 缓冲区的扩缩容、转移和分离，11 种 ES2024 类型化数组的构造、索引、视图、迭代、构造器身份、共享原型的方法和访问器及规范数字索引描述符，`ArrayBuffer`、`SharedArrayBuffer` 和 `DataView` 的构造器、访问器与方法反射，DataView 索引与存储值的校验顺序，已分离或越界视图的 byteLength 和 byteOffset 返回零，以及单进程内的原子操作、共享的 `Atomics` 对象和 `isLockFree` 查询 | 跨 agent 的共享内存、二进制存储的种属覆盖及类型化数组原型的其余反射行为 |
| Object、Reflect 和 JSON | `Object` 构造器、静态方法和原型方法的身份，普通对象和支持索引的内置对象的描述符查询，原型、普通对象完整性和带接收者的反射读写、自有属性枚举和分组、对象解构和剩余属性、共享 JSON 对象和独立调用解析与序列化方法，以及经 Proxy 分派数组长度与属性操作的 JSON reviver 遍历 | 其余特异对象的描述符修改、Proxy 和运行时创建的 NUL 属性键 |
| WeakMap 和 WeakSet | 构造器身份、对象和未注册符号键、接收者类型校验，以及插入失败时关闭输入迭代器 | Ephemeron 垃圾回收和子类构造 |
| Function | `Function.prototype` 上的 `call`、`apply`、`bind` 和 `toString` 可作为函数值使用，支持函数与类的名称推断、`name` 和 `length` 反射、普通函数构造、`Reflect.construct`、`new.target`、严格模式的 `arguments` 对象和提取类方法后调用 | 运行时编译函数源码、跨对象表示的构造分配、重新定义源码函数属性描述符 |
| 原始值构造器 | `Number` 和 `Boolean` 转换与装箱，数值常量和判断方法，`Number.prototype` 格式化方法及 2 到 36 进制转换，以及 `Symbol` 函数身份、注册表和原型属性 | 数值派生类的原型身份及自定义 `newTarget` 的反射构造 |
| 数值、日期和 Intl | 数值格式化、ES2024 Math 函数、可直接调用的 BigInt 内置函数、位宽转换、支持 2 到 36 进制的原型方法、Date 本地和 UTC 字段及修改、日期 setter 在参数转换前读取存储时间、Date 构造器和方法反射、部分 Intl API | 完整的历史时区与夏令时边界、Intl API 和内置函数的反射行为 |
| Promise | 解析、拒绝、组合、`withResolvers` 及构造器、静态方法和原型反射 | 种属分配、跨构造器操作和完整任务时序 |
| 生成器 | 同步和异步生成器请求、借用生成器请求方法、委托给动态类型的迭代对象，以及 `for await` | 每个生成器函数的独立原型身份和迭代协议的其余边界 |

内嵌 JavaScript 引擎为打包的 JavaScript 包提供 ECMAScript API。同步调用接口及可传输值的范围见对应规范。 [JavaScript 包规范](../specs/093-embedded-javascript-packages.md)

## 兼容性总清单

以 ECMA-262 第 15 版和 ECMA-402 第 11 版为固定基准。纳入依据是正式标准是否定义了可观察行为，以及该行为在严格模式或模块语义下是否适用。按标准条款纳入每个 API 的构造器、静态成员、原型成员、实例属性和可观察的内置对象身份。已实现、部分实现和待实现的行为共用这一清单。 [ECMA-262](https://262.ecma-international.org/15.0/) · [ECMA-402](https://402.ecma-international.org/11.0/)

| 标准条款 | 完整目录 |
| --- | --- |
| ECMA-262 §19 全局对象 | `globalThis`、`Infinity`、`NaN`、`undefined`，`eval`、`isFinite`、`isNaN`、`parseFloat`、`parseInt`、`decodeURI`、`decodeURIComponent`、`encodeURI`、`encodeURIComponent`。全局构造器和命名空间见以下各行。 |
| §20 基础对象 | `Object`、`Function`、`Boolean`、`Symbol`，以及 `Error`、`EvalError`、`RangeError`、`ReferenceError`、`SyntaxError`、`TypeError`、`URIError`、`AggregateError`。包括原型链、完整性等级、属性描述符、符号协议及运行时函数构造。 |
| §21 数值与日期 | `Number`、`BigInt`、`Math`、`Date`。包括转换、格式化、特殊值、整型精度、标准规定的近似误差、日期解析和时区。 |
| §22 文本 | `String`、`RegExp`。包括 UTF-16、Unicode 规范化、全部标准正则标志、捕获、索引和可重载的匹配、搜索、分割与替换协议。 |
| §23 索引集合 | `Array`、`%TypedArray%`，以及 `Int8Array`、`Uint8Array`、`Uint8ClampedArray`、`Int16Array`、`Uint16Array`、`Int32Array`、`Uint32Array`、`BigInt64Array`、`BigUint64Array`、`Float32Array`、`Float64Array`。包括稀疏项、迭代器原型、构造协议和视图边界。 |
| §24 键控集合 | `Map`、`Set`、`WeakMap`、`WeakSet`。包括键相等性、插入顺序、迭代中修改、弱引用键及所属迭代器。 |
| §25 结构化数据 | `ArrayBuffer`、`SharedArrayBuffer`、`DataView`、`Atomics`、`JSON`。包括调整大小、增长、转移与分离、共享视图、原子操作和序列化。 |
| §26 内存管理 | `WeakRef`、`FinalizationRegistry`。验收行为遵循标准允许的回收与清理时机。 |
| §27 控制抽象 | `Promise`、同步与异步迭代器、生成器与异步生成器、`GeneratorFunction`、`AsyncGeneratorFunction`、`AsyncFunction` 及其可观察内置对象。包括任务队列、拒绝传播、挂起恢复和关闭协议。 |
| §28 反射 | `Reflect`、`Proxy`、模块命名空间对象。包括代理陷阱及其不变量、对象操作的接收者、命名空间实时绑定。 |
| §6–18、§29 和附录 B 中适用于严格语义的行为 | 值、运算、控制流、函数与类、环境记录、realm、任务和 agent、脚本与模块、共享内存模型，以及适用的标准可选兼容行为。 |
| ECMA-402 第 11 版 | `Intl.getCanonicalLocales`、`Intl.supportedValuesOf`、`Intl.Collator`、`Intl.DateTimeFormat`、`Intl.DisplayNames`、`Intl.ListFormat`、`Intl.Locale`、`Intl.NumberFormat`、`Intl.PluralRules`、`Intl.RelativeTimeFormat`、`Intl.Segmenter`，以及标准规定的 `String`、`Number`、`BigInt`、`Date` 本地化方法。 |

Test262 固定到 `44cb9212bee64bec2775f53af2c988662818eb66`。候选用例来自 `test/built-ins`、`test/intl402`、`test/language` 和 `test/annexB`，按对应标准条款和用例元数据确定适用性，再运行基线。普通脚本执行严格版本，模块用例按模块语义执行。每个候选用例保留原始路径，记录适用条款、运行结果及适用性依据。当前编译器缺功能、测试适配失败或 Windows 行为不符的适用用例均计入分母。按上游断言验证返回值、异常、顺序和副作用，并保留已有 Windows 回归。 [固定 Test262 语料](https://github.com/tc39/test262/tree/44cb9212bee64bec2775f53af2c988662818eb66/test) · [Test262 运行规则](https://github.com/tc39/test262/blob/main/INTERPRETING.md) · [Windows 差分套件](../test/windows.js)

用 `pnpm run build` 构建编译器后，运行 `node test/runtime-api-probe.js` 可以复跑 678 个公开 API 编译探针。基线通过 307 个（45.3%），修订 `729046f` 通过 585 个（86.3%）。编译探针只记录 API 调用或属性读取是否生成 AHK。

运行 `node test/test262.js <固定版本的 Test262 检出目录> --inventory` 可导出候选用例及其适用性。当前清单有 52,507 个文件，纳入 39,977 个用例，另外记录 286 个夹具。`pnpm test262:fetch` 可将固定语料取到 `.cache/test262`。GitHub Actions 的 CI 工作流选择 `test262=full` 可在 Windows 分片运行；全量默认使用 16 个分片，每个分片同时运行 2 个用例，并保留逐条进度记录。选择 `test262=targeted` 并在 `test262_filter` 填入一个或多个路径片段，可只跑单个分片；定向运行会跳过编译器和 Windows 验收任务，只要匹配的用例有失败，这个任务就会失败。工作流还可覆盖 `test262_shards` 和 `test262_workers`。汇总产物包含未通过用例的路径和简短失败信息，`node test/test262-compare.js <previous> <current>` 可比较两个汇总或分片结果目录。本地使用 `--parse-only` 可在没有 AutoHotkey 的环境中验证语法负例。报告保留编译器匹配的语法诊断及其原始源码位置。执行器暂无法验证的宿主接口、语法和模块解析用例仍计入分母。 [执行器](../test/test262.js) · [比较工具](../test/test262-compare.js) · [早期错误验证](../specs/125-test262-early-errors.md) · [CI](../.github/workflows/ci.yml)

执行器记录每条用例的 AutoHotkey 耗时。为构造完整 Unicode 输入的生成用例提供 30 秒预算，其他运行时用例为 10 秒。

Windows 基线 `27da388` 在 39,977 条适用用例中通过 3,995 条（10.0%）。`5eadf2a` 全量通过 28,532 条（71.37%），较 `729046f` 的 28,474 条（71.23%）增加 58 条。该轮有 3,602 个编译器拒绝、579 个辅助代码编译失败、6,207 个实际结果不符、613 个适配失败和 444 个执行失败。单条五秒的执行限制仍影响 Unicode 正则用例。部分 Promise 竞速和 await 用例在已测修订之间也出现了通过与失败交替。`5eadf2a` 已通过 Windows 验收。 [首次全量](https://github.com/phonowell/type-ahk/actions/runs/47311374826) · [上次全量](https://github.com/phonowell/type-ahk/actions/runs/47548570267) · [全量与 Windows 验收](https://github.com/phonowell/type-ahk/actions/runs/47608072227)

Windows 修订 `57c041e` 通过 31,194／39,977 条（78.03%），比 `5eadf2a`（71.37%）净增 2,662 条。2,675 条新通过用例中，有 1,522 条来自类表达式和类语句。该修订已通过 Windows 验收。 [全量与 Windows 验收](https://github.com/phonowell/type-ahk/actions/runs/48728806175)

Windows 修订 `d288076` 通过 31,809／39,977 条（79.57%），比 `57c041e` 净增 615 条。620 条新通过用例中有 200 条来自 Proxy。后续修订 `f13902c` 修正了 `Proxy.revocable` 的静态调用并通过 Windows 验收。 [全量结果](https://github.com/phonowell/type-ahk/actions/runs/48732034173) · [修复后的 Windows 验收](https://github.com/phonowell/type-ahk/actions/runs/48732849988)

Windows 修订 `0cac2da` 通过 32,290／39,977 条（80.77%），比 `d288076` 净增 481 条。这批覆盖数组、类型化数组及缓冲区切片的结果构造和种属选择，同时通过了 Windows 验收。 [全量与 Windows 验收](https://github.com/phonowell/type-ahk/actions/runs/48736279464)

Windows 修订 `ddf06c6` 通过 32,483／39,977 条（81.25%），比 `0cac2da` 净增 193 条。这批覆盖 Promise 能力记录、thenable 解析和组合方法，625 条适用的 Promise 用例通过 500 条，Windows 验收也已通过。 [全量与 Windows 验收](https://github.com/phonowell/type-ahk/actions/runs/48737938375)

Windows 修订 `3e0f4d5` 通过 32,643／39,977 条（81.65%），比 `ddf06c6` 净增 160 条。这次修订补齐了 Number 原型的格式化方法，并通过了 Windows 验收。 [全量与 Windows 验收](https://github.com/phonowell/type-ahk/actions/runs/48739949204)

Windows 修订 `42ce3ca` 通过 34,918／39,977 条（87.35%），比 `3e0f4d5` 净增 2,275 条。这批扩展了 Unicode 匹配、运行时反射和语法检查，加入 `globalThis`、字面量 `Function` 构造和直接字面量 `eval`。Windows 验收通过。 [全量与 Windows 验收](https://github.com/phonowell/type-ahk/actions/runs/48747804722)

Windows 修订 `7b9983b` 通过 35,315／39,977 条（88.34%），比 `3e0f4d5` 净增 2,672 条。与 `42ce3ca` 相比，406 条转为通过，9 条失去通过状态。该修订扩展了字面量 `eval` 完成值、可观察的迭代器属性读取、Unicode 匹配及异步和生成器函数构造器的身份。Windows 验收通过，Test262 全量门槛还差 4,662 条。 [全量与 Windows 验收](https://github.com/phonowell/type-ahk/actions/runs/48750732884)

Windows 修订 `9106d697b` 通过 36,706／39,977 条（91.82%）。与 `7b9983b` 相比，1,396 条转为通过，5 条失去通过状态。放宽执行时间后，448 条生成的 Unicode 属性用例中有 353 条通过、20 条超时、75 条结果不符。Windows 差分验收发现模块错误诊断回归。修订 `475137869` 修复了诊断，同时补齐 TypedArray 在参数转换中遇到缓冲区缩容的行为，并通过 Windows 验收。全量 Test262 数字对应 `9106d697b`。 [全量结果](https://github.com/phonowell/type-ahk/actions/runs/48762138663) · [Windows 复验](https://github.com/phonowell/type-ahk/actions/runs/48763667939)

Windows 修订 `71c3f9f87` 通过 37,158／39,977 条（92.95%）。与 `9106d697b` 相比，472 条转为通过，20 条失去通过状态。与 `7b9983b` 相比累计净增 1,843 条。Windows 差分发现 ICU 保留了 NaN 的符号位，修订 `f9cb83ec1` 修复了输出并通过 Windows 验收。全量数字对应 `71c3f9f87`。 [全量结果](https://github.com/phonowell/type-ahk/actions/runs/48772780582) · [Windows 复验](https://github.com/phonowell/type-ahk/actions/runs/48774307681)

Windows 修订 `c5355c802` 通过 37,430／39,977 条（93.63%）。与 `71c3f9f87` 相比，281 条转为通过，9 条失去通过状态，其中 7 条超时。以 `7b9983b` 为起点，本轮净增 2,115 条。修订 `2a966962e` 修正了 Intl 差分用例的类型声明和 Windows ICU 的 `DisplayNames` 回退行为，并通过 Windows 验收。全量数字对应 `c5355c802`。 [全量结果](https://github.com/phonowell/type-ahk/actions/runs/48969121345) · [Windows 复验](https://github.com/phonowell/type-ahk/actions/runs/48970657905)

Windows 修订 `7fe1127` 通过 38,419／39,977 条（96.10%），比 `c5355c802`（93.63%）净增 989 条。该轮记录 1,196 条实际结果不符、295 条编译器拒绝、14 条辅助代码编译失败、45 条执行失败和 8 条适配失败。同一轮 Windows 验收通过。这批修订将 Unicode 属性数据对齐到 Unicode 17.0.0，修正 DataView 索引与元数据校验、私有成员写入与重复初始化报错、属性键转换时机、算术左操作数转换和日期 setter 顺序，并将生成的 Unicode 属性用例预算提高到 30 秒。 [全量与 Windows 验收](https://github.com/phonowell/type-ahk/actions/runs/49744193454)

Windows 修订 `397c9d6` 通过 38,480／39,977 条（96.26%），比 `7fe1127` 净增 61 条。该轮记录 1,142 条实际结果不符、295 条编译器拒绝、14 条辅助代码编译失败、38 条执行失败和 8 条适配失败。同一轮 Windows 验收通过。这批修订让复合与逻辑赋值的私有成员写入经过校验，将模板对象表示为带描述符 raw 段的冻结数组，并让 JSON reviver 遍历通过普通对象操作（含 Proxy 陷阱）执行。 [全量与 Windows 验收](https://github.com/phonowell/type-ahk/actions/runs/49750841436)

Windows 修订 `811b6c0` 通过 38,486／39,977 条（96.27%），比 `397c9d6` 净增 6 条。该轮记录 1,154 条实际结果不符、295 条编译器拒绝、14 条辅助代码编译失败、20 条执行失败和 8 条适配失败。将默认运行时预算提高到 10 秒后，6 条缓慢用例通过。16 分片运行耗时 12.6 分钟，此前 8 分片为 22.6 分钟。同一轮 Windows 验收通过。 [全量与 Windows 验收](https://github.com/phonowell/type-ahk/actions/runs/49773450665)

Windows 修订 `42added` 通过 39,006／39,977 条（97.57%），比 `811b6c0` 净增 520 条。剩余 971 条包括 912 条实际结果不符、26 条编译器拒绝、4 条辅助代码编译失败、21 条执行失败和 8 条适配失败。暂缓项仍计入分母。[全量与 Windows 验收](https://github.com/phonowell/type-ahk/actions/runs/50755096139)

Windows 修订 `29254df` 通过 39,350／39,977 条（98.43%），比 `811b6c0` 净增 864 条。剩余 627 条包括 584 条实际结果不符、15 条编译器拒绝、4 条辅助代码编译失败、16 条执行失败和 8 条适配失败。暂缓项仍计入分母。该轮工程验收暴露了 ICU 对省略值的处理差异，已在 `4f5ced2` 修复并通过验收。[全量报告](https://github.com/phonowell/type-ahk/actions/runs/50767329603) · [后续 Windows 验收](https://github.com/phonowell/type-ahk/actions/runs/50768527675)

Windows 修订 `3e90cc6` 通过 39,434／39,977 条（98.64%），比 `811b6c0` 净增 948 条。剩余 543 条包括 503 条实际结果不符、15 条编译器拒绝、2 条辅助代码编译失败、15 条执行失败和 8 条适配失败。暂缓项仍计入分母。Windows 工程验收通过。[全量报告与工程验收](https://github.com/phonowell/type-ahk/actions/runs/50774393270)

Windows 修订 `da60d37` 通过 39,534／39,977 条（98.89%），比 `811b6c0` 净增 1,048 条。按同一固定语料重跑本轮起点 `0d2143e`，通过 38,521 条。逐路径对比，1,014 条从失败转为通过（语言 374、内置对象 304、Intl 263、附录 B 73），新增 1 条超时（`intl402/supportedLocalesOf-unicode-extensions-ignored.js`），**本轮净增 1,013 条**。

剩余 443 条包括 419 条实际结果不符、10 条执行失败、6 条编译器拒绝和 8 条适配失败。暂缓项仍计入分母。Windows 工程验收通过，Test262 全量任务仍因未通过用例报告失败。[本轮起点](https://github.com/phonowell/type-ahk/actions/runs/50785171663) · [全量报告与工程验收](https://github.com/phonowell/type-ahk/actions/runs/50785467679)

[专项复跑](https://github.com/phonowell/type-ahk/actions/runs/50789641068)中，该 Intl 用例仍超时，encodeURI 用例通过。全量统计保留原始结果。

本轮以 `da60d37` 的失败路径为准。443 条中有 340 条涉及暂缓项，包括独立 Realm 175 条、跨 agent 操作 112 条、动态 `eval` 51 条和动态 `Function` 2 条。其余 103 条按路径跟踪，包括语言 53 条、内置对象 35 条、国际化 13 条和附录 B 2 条。复测时继续保留全部 39,977 条，单独检查此前通过的路径是否回退。

Windows 修订 `5c0cfde` 通过 39,644／39,977 条（99.17%）。与 `da60d37` 逐路径比较，103 条目标用例全部通过，另有 7 条原归入动态 `eval` 的用例通过，净增 110 条，新增失败 0 条。剩余 333 条均为实际结果不符，涉及独立 Realm 175 条、跨 agent 操作 112 条、动态 `eval` 44 条、动态 `Function` 2 条。本轮没有调整适用范围或超时上限。

[合并专项](https://github.com/phonowell/type-ahk/actions/runs/50806424461)通过 124／124 条。[Windows 工程验收](https://github.com/phonowell/type-ahk/actions/runs/50806431886/job/156793277375)与编译器检查通过。暂缓项仍计入分母，因此 [Test262 全量任务](https://github.com/phonowell/type-ahk/actions/runs/50806431886)仍报告失败。

字面量脚本和受限的注释插值在编译期处理。测试宿主可在同一全局环境执行预编译的 `$262.evalScript` 字面量。一般的运行时源码求值仍暂缓。`Intl.DurationFormat` 目前仅解析语言环境、数字系统和样式，尚未实现时长格式化和分单位选项。

后续修订 `5a57b61` 修正了 `BigInt.prototype.toString.length` 的描述符，并通过 Windows 差分用例验证了描述符的四个字段。 [修复后的 Windows 验收](https://github.com/phonowell/type-ahk/actions/runs/47546481791)

项目运行时还包括 Windows 与 AHK 互操作、WebView2、TypeScript 源码包与 QuickJS 桥接。接口以项目规范和真实 Windows 用例验收。Web 平台编码 API 以 WHATWG Encoding 和 WPT 为依据。 [原生互操作](../specs/014-native-automation-api.md) · [WebView2](../specs/095-webview.md) · [源码包](../specs/090-source-packages.md) · [QuickJS](../specs/093-embedded-javascript-packages.md) · [WPT 编码测试](https://wpt.live/encoding/)
