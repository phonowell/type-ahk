# ECMAScript 运行时覆盖

[English](runtime-coverage.md)

严格 TypeScript 合规语料验证编译行为。Windows 运行时套件用 Node.js 和 type-ahk 编译生成的 AutoHotkey 执行同一份用例，比较稀疏数组、回调修改、UTF-16 字符串、二进制视图和异常行为。 [语法覆盖](syntax-coverage.zh.md) · [Windows 差分套件](../test/windows.js)

| API 类别 | 已覆盖行为 | 审计确认的缺口 |
| --- | --- | --- |
| Array | 构造、索引、修改、迭代、映射、过滤、搜索、归约、谓词、连接和展平 | 排序及 `toSorted`、`toSpliced` 等返回修改后副本的方法 |
| Map 和 Set | 查找、修改、SameValueZero 键比较、迭代和 `forEach` | `union`、`intersection` 等集合运算 |
| String | UTF-16 索引和切片、搜索、去除首尾空白、大小写转换、重复、填充和正则表达式操作 | `split`、`replaceAll` 和 Unicode 规范化 |
| 二进制数据 | 定长 `ArrayBuffer` 和 `SharedArrayBuffer`，以及 `Uint8Array` 的构造、索引、重叠复制、视图、切片和迭代 | `DataView`、其他类型化数组、可调整大小的缓冲区和原子操作 |
| Object 和 JSON | 属性描述符、原型、枚举和静态 JSON 模块 | 通用的 `JSON.parse` 和 `JSON.stringify` |
| 数值、日期和 Intl | 数值转换、数字格式化、部分 Math、Date UTC 和 ISO 操作、部分 Intl API | 其余 Math 和 Intl API |

内嵌 JavaScript 引擎为打包的 JavaScript 包提供 ECMAScript API。同步调用接口及可传输值的范围见对应规范。 [JavaScript 包规范](../specs/093-embedded-javascript-packages.md)
