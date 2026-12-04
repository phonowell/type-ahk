# ECMAScript 运行时覆盖

[English](runtime-coverage.md)

严格 TypeScript 合规语料验证编译行为。Windows 运行时套件用 Node.js 和 type-ahk 编译生成的 AutoHotkey 执行同一份用例，比较稀疏数组、回调修改、UTF-16 字符串、二进制视图和异常行为。 [语法覆盖](syntax-coverage.zh.md) · [Windows 差分套件](../test/windows.js)

| API 类别 | 已覆盖行为 | 审计确认的缺口 |
| --- | --- | --- |
| Array | 构造、索引、修改、迭代、映射、过滤、搜索、归约、谓词、连接、展平和稳定的 `sort`、`toSorted` | `toSpliced` 等其余复制式修改 |
| Map 和 Set | 查找、修改、SameValueZero 键比较、迭代和 `forEach` | `union`、`intersection` 等集合运算 |
| String | UTF-16 索引和切片、搜索、去除首尾空白、大小写转换、重复、填充、`split`、`replaceAll` 和正则表达式操作 | Unicode 规范化及自定义分隔或替换协议 |
| 二进制数据 | 定长 `ArrayBuffer` 和 `SharedArrayBuffer`，以及 `Uint8Array` 的构造、索引、重叠复制、视图、切片和迭代，定长 `DataView` 的整数和浮点读写 | DataView 的 Float16 和 BigInt 读写、其他类型化数组、可调整大小的缓冲区和原子操作 |
| Object 和 JSON | 属性描述符、原型、枚举、静态 JSON 模块、`JSON.parse` 和 `JSON.stringify` | JSON reviver 的源码上下文和运行时创建的 NUL 属性键 |
| 数值、日期和 Intl | 数值转换、数字格式化、部分 Math、Date UTC 和 ISO 操作、部分 Intl API | 其余 Math 和 Intl API |

内嵌 JavaScript 引擎为打包的 JavaScript 包提供 ECMAScript API。同步调用接口及可传输值的范围见对应规范。 [JavaScript 包规范](../specs/093-embedded-javascript-packages.md)
