# 145 · 运行时按需链接

延续 [144](144-automatic-optimization.md) 的全部门槛。CLI、API、预览与 EXE 使用同一后端，不提供选择优化的选项。

1. 以最终语句、回退分支、启动钩子及原生辅助代码为根，保留引用传递闭包。函数为独立单元，类连同继承、属性、静态初始化与方法作为整体。不能只找调用括号，须保留函数值、绑定、类型检测、构造器和相互递归。按 AHK 大小写规则解析，保留定义顺序。无法识别的顶层结构保守保留，源码映射随裁剪重新定位。不得裁剪用户源码、外部库或删除许可证。
2. 生成前按目标绑定证明本地集合及其别名、标量元素和操作范围。只允许已知数组、Map 操作和受限回调。不能仅凭类型注解消除外部容器、访问器、原型、迭代或 species 行为。向外部传递对象、未知调用、动态键、反射、方法借用、嵌套容器、闭包泄漏必须保持通用语义。允许已声明的标量宿主函数与标量输入输出；不根据文件名、变量名、样本长度或种子选择路径。
3. 封闭时省去不可观察的原型安装与动态分发，保留空洞、负零、NaN、字符串和数值键区分、查找缺失、删除、重复写入、实时映射、数值转换和能力不可用时的回退。优化与普通代码均要检查依赖完整性。
4. 冻结裁剪前参考 fd363bd014a1377295e9dcc91bc474e5850f7958。小程序、动态反例和真实入口逐项记录默认输出 UTF-8 字节、定义数、重复与缺失引用。主组计量包含分发依赖，沿用固定原始基线与两次独立 Windows 对照；普通和混合均需 ≤100000 B，六项综合及两组总提速均 ≥20×。保留变化输入、应用、构建资源、Windows 脚本与 EXE、Test262 全量证据。不得把缩小的封闭样本外推到动态程序。

## 验证链路

- 运行 `pnpm test`，覆盖绑定、互递归、类继承、注释与字符串、顶层启动语句、开放集合、源码映射、WebView 消息编解码和外部 AHK 库。WebView 宿主代码在分析前合入。原生库引用运行时、包含嵌套 include 或无法读取时保留完整的已选模板，禁止替换集合实现。
- 从根目录执行 `node benchmark/tree-shaking.js > audit.json`。需要参考提交对象、已安装依赖、Git、tar 及 pnpm。脚本解包并构建参考版本，给两个编译器输入同一批源码，为注册表用例安装固定依赖。遍历 benchmark/fixtures 的非声明 TS、examples 的 main.ts、test/fixtures 根 TS 和子目录 main.ts。七个探针单独报告。逐个断言两版编译成功、当前版源码映射不改变输出、当前版无重复定义、无未解析的直接调用与对已移除符号的静态引用，且 UTF-8 字节不增加。先检查退出码，再读取报告。字节口径为 API 返回代码，排除 BOM 和分发依赖。
- 使用 Windows 验收验证脚本、回退、EXE、WebView2 和应用工作区。配对测量单独按部署口径计入 BOM 与时钟文件。Test262 在相同修订和分片下逐路径比较范围和结果，单列初次失败与定向复验。外部引用和动态分派需由执行结果交叉验证。

Ordinary programs omit IsHTMLDDA handling even when using truthiness, typeof and loose equality. Preserve all four operator paths (including comparison to null) for opaque native libraries that can supply exotic host objects directly or through nested includes.
