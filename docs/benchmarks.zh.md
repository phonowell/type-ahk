# type-ahk 基准测试

[English](benchmarks.md) · [编译产物性能研究](runtime-performance-research.zh.md)

以下各节按实验记录排列。每轮使用各自的基线，耗时变化不能跨轮相加。

## 运行时裁剪审计

执行 `pnpm test` 后运行 `node benchmark/tree-shaking.js > audit.json`。按[规格 145](../specs/145-runtime-tree-shaking.md)比较固定参考和本地默认编译器。[逐入口结果](benchmark-data/tree-shaking-z.json)记录生成代码字节、全局运行时定义数、重复及未解析引用。探针与项目入口分开统计。部署口径和实际耗时见[验收台账](optimization-acceptance.zh.md)。

按[规格 149](../specs/149-automatic-intrinsic-demand.md)验证国际化默认按需激活。对照 Y 查看每项的 `demandDelta`、`previousIntlBytes`、`graph.intlBytes` 和 `graph.startupBytes`。后两项存在重叠。

运行 `node benchmark/runtime-graph.js > graph.json` 获取[符号依赖与组件](benchmark-data/runtime-graph-z.json)。[规格 146](../specs/146-runtime-dependency-graph.md)说明如何追溯依赖、比较 145 参考与 R 两个版本、区分固定模板和宿主代码。原有 142 个入口、新增 Windows 入口和探针分开统计。

按[规格 148](../specs/148-runtime-cycle-elimination.md)检查装配表、四种模板组合和默认产物。运行 `node benchmark/runtime-cuts.js` 复现[逐边拆环模拟](benchmark-data/runtime-cuts-z.json)。模拟不代表实际节省。

[规格 147](../specs/147-intrinsic-protocols.md)新增 S 对照。`baselineBytes` 是 S 默认代码字节，`delta` 是相对 S 减少的字节。运行时图另列固定协议版本 `protocol`，可与 `generic`、`privateStorage` 比较相同根的可达范围。原有 142 个入口、新增两个 Windows 入口和 18 个探针分开统计。

## 固定优化基线

[规格 144](../specs/144-automatic-optimization.md) 和[验收台账](optimization-acceptance.zh.md)记录六项速度、两组总耗时、部署体积和应用场景回退。Windows CI 自动构建固定基线与候选。计算对照另构建父版本。报告的 `optimization` 使用固定基线逐轮配对，`-speedup` 指标使用父版本。整体验收要求同一候选独立复测。

应用保护指标另列 [array-changing](../benchmark/fixtures/array-changing.ts)。每轮更换输入并修改稀疏副本，归约后按轮次加权校验，防止误用稳定输入的缓存收益。该项独立报告，六项主分保持不变。

[运行时优化实验记录](benchmarks-runtime.zh.md)收录数组、集合、数值运算、文本处理和循环优化的逐轮测量结果。

## 数值更新优化复测

Windows x64 同场交错对比默认编译的 AHK 脚本 `71dee1f`、`a624f66`、调优手写 AHK 2.0.33 和 Node.js 22.23.5。每项先预热两次，再保留 12 个样本。下表为运算段 p50，单位为毫秒。 [三方计算原始样本](benchmark-data/windows-numeric-flow-compare.json) · [Windows CI](https://github.com/phonowell/type-ahk/actions/runs/47324147537)

| 用例 | 基线 type-ahk | 当前 type-ahk | 手写 AHK | Node.js |
| --- | ---: | ---: | ---: | ---: |
| 固定输入逐项累加 | 578.77 | 88.71 | 39.87 | 3.45 |
| 数组流水线 | 138.04 | 138.13 | 8.27 | 1.54 |
| 数字键 Map | 206.17 | 205.87 | 15.44 | 3.94 |
| 运行时输入数值迭代 | 207.90 | 209.06 | 12.52 | 3.45 |
| 稀疏数组与回调改写 | 24.02 | 24.09 | 4.01 | 0.72 |
| 混合键 Map 与删除 | 147.74 | 135.06 | 13.88 | 2.17 |

固定输入的逐项累加提速 **6.52×**，混合键 Map 用例 p50 降低 **8.6%**。编译器证明变量在到达更新的路径上都持有浮点数后，直接生成 `+=`、`-=` 或 `*=`。循环逐项执行并保留中间舍入和更新顺序。被闭包引用的绑定、表示不确定的输入和涉及类型转换的更新继续使用原有路径。另一次 Windows 同场测量在第一版实现上观察到固定循环 560.34 → 76.96 ms。 [独立复测](https://github.com/phonowell/type-ahk/actions/runs/47323978394) · [语义规格](../specs/096-runtime-performance.md)

固定和混合计算的脚本部署分别从 46,400 B 降到 45,867 B、从 50,259 B 降到 49,642 B。最小常驻脚本为 836 B，启动 p50 为 22.09 → 22.03 ms。单次资源采样的私有内存增加 4 KiB，峰值工作集减少 8 KiB，空闲 CPU 时间均记录为 0 ms。两版 macOS CLI 在 12 次交错采样中的固定计算脚本构建 p50 为 276.48 → 276.08 ms。

真实场景与工作区配置的默认 EXE 体积均与各自基线相同。下表为从启动到退出的 p50 / p95，单位为毫秒。四类真实场景的最大规模 p50 变化均在 1.5% 内。归档和剪贴板的单次峰值工作集各增加 12 KiB，定时器的 p95 从 45.77 ms 增至 59.10 ms。 [真实场景原始样本](benchmark-data/windows-numeric-flow-scenarios.json) · [Windows CI](https://github.com/phonowell/type-ahk/actions/runs/47324153110)

| 场景 | 基线 EXE p50 / p95 | 当前 EXE p50 / p95 | 当前 EXE 字节 |
| --- | ---: | ---: | ---: |
| 归档 384 个文件 | 313.72 / 622.87 | 311.74 / 342.44 | 1,140,736 |
| 汇总 12,000 行日志 | 292.90 / 303.63 | 288.75 / 295.28 | 1,194,496 |
| 格式化 512 行剪贴板 | 50.84 / 56.29 | 50.51 / 51.58 | 1,147,904 |
| 128 个定时器回调 | 45.15 / 45.77 | 44.43 / 59.10 | 1,150,976 |
| 2,048 条工作区配置 | 351.85 / 384.54 | 351.83 / 366.79 | 1,172,992 |

## 文本运行时优化复测

在 Windows x64 上交错运行 `745a6aa` 和 `71dee1f` 生成的默认 EXE。真实场景每项预热两次并保留 12 个样本。用例和输入生成规则沿用四类真实场景基准，每次运行校验完整输出。表中为启动到退出的 p50 / p95，单位为毫秒。 [真实场景原始样本](benchmark-data/windows-text-runtime-scenarios.json) · [Windows CI](https://github.com/phonowell/type-ahk/actions/runs/47320080000)

| 场景 | 基线 EXE | 当前 EXE | 手写 AHK | Node.js |
| --- | ---: | ---: | ---: | ---: |
| 文件归档 · 384 | 313.07 / 1,204.73 | 320.04 / 2,659.53 | 285.58 / 1,045.08 | 335.91 / 684.46 |
| Unicode 日志 · 100 | 53.82 / 54.73 | 42.35 / 44.71 | 29.46 / 30.66 | 64.40 / 66.10 |
| Unicode 日志 · 2,000 | 152.32 / 161.66 | 80.54 / 81.95 | 34.90 / 36.03 | 66.85 / 70.93 |
| Unicode 日志 · 12,000 | 2,547.94 / 2,833.81 | 287.11 / 291.38 | 63.81 / 75.68 | 79.91 / 81.59 |
| 剪贴板 · 512 | 53.18 / 59.65 | 46.39 / 49.88 | 30.42 / 33.37 | — |
| 定时器 · 128 | 45.31 / 59.85 | 44.93 / 61.63 | 43.74 / 44.41 | 79.03 / 80.77 |

12,000 行日志的整程序 p50 提速 **8.87×**。`split()` 在分割前检查内嵌 NUL，满足条件时使用 AHK 原生分割。`replaceAll()` 复用文本边界和 NUL 检查。ASCII 大小写使用 Windows 不变区域设置，其他 UTF-16 输入沿用固定 Unicode 映射。修剪调用使用 ECMAScript 空白集合。编译器按调用发出分割、替换、搜索和 RegExp 迭代所需的辅助代码。 [AHK StrSplit 实现](https://github.com/AutoHotkey/AutoHotkey/blob/v2.0.33/source/lib/string.cpp#L408) · [Windows 大小写 API](https://learn.microsoft.com/en-us/windows/win32/api/winnls/nf-winnls-lcmapstringw)

下表为当前相对基线的资源变化。每个版本在最大规模采集一次进程资源快照，空闲窗口为 5 秒，各项空闲 CPU 时间增量均记录为 0 ms。

| 场景 | EXE 体积变化（B） | 峰值工作集变化（KiB） | 完成后私有内存变化（KiB） |
| --- | ---: | ---: | ---: |
| 文件归档 | -3,072 | -20 | +132 |
| Unicode 日志 | -6,144 | -636 | -632 |
| 剪贴板 | -3,072 | -92 | -472 |
| 定时器 | -3,072 | -36 | -16 |

四类场景的 EXE 体积和单次峰值工作集均下降。归档的私有内存快照增加 132 KiB，384 文件用例的尾延迟出现长样本。归档复测的波动和私有内存变化需要更多采样才能确定趋势。

另一次 Windows 运行复测工作区配置和三方计算对照。工作区 2,048 条的 p50 为 327.83 → 327.73 ms，EXE 体积变化 +512 B，AHK 脚本变化 +101 B。下表为计算段 p50，单位为毫秒。 [计算与配置原始样本](benchmark-data/windows-text-runtime-compare.json) · [Windows CI](https://github.com/phonowell/type-ahk/actions/runs/47320079595)

| 用例 | 基线 type-ahk | 当前 type-ahk | 调优手写 AHK | Node.js |
| --- | ---: | ---: | ---: | ---: |
| 数值循环 | 517.39 | 515.40 | 36.74 | 4.45 |
| 数组流水线 | 116.36 | 116.32 | 8.20 | 1.56 |
| 数字键 Map | 172.87 | 172.59 | 14.28 | 4.36 |

## 默认 EXE 的运行时优化

在同一台 Windows Server 2022 x64 runner 上，交错运行由 `2fd237f` 和 `eababe2` 默认编译的工作区配置 EXE。每版先预热 2 次，再保留 12 个样本。每轮更换数据种子和 JSON 排版，并校验 stdout 和写回文件的完整内容。计时覆盖从启动进程到退出。 [工作区配置程序](../examples/workspace/config/main.ts) · [原始样本](benchmark-data/windows-default-runtime.json) · [Windows CI](https://github.com/phonowell/type-ahk/actions/runs/47310143360)

| 指标 | 基线 | 优化后 |
| --- | ---: | ---: |
| 64 条，完整运行 p50 / p95 | 59.11 / 61.60 ms | 50.22 / 52.67 ms |
| 2,048 条，完整运行 p50 / p95 | 1,953.94 / 2,733.73 ms | 327.75 / 348.14 ms |
| AHK 脚本 | 89,371 B | 89,878 B |
| 独立 EXE | 1,172,480 B | 1,172,480 B |
| 处理期间峰值工作集 p50 | 17,260,544 B | 17,334,272 B |
| 处理结束后的私有内存 p50 | 7,819,264 B | 7,016,448 B |
| 5 秒空闲 CPU 时间 p50 | 0 ms | 0 ms |

2,048 条的完整运行耗时降到原来的约六分之一。另用带就绪标记的 AHK 脚本，各运行 5 次采样资源。峰值工作集 p50 增加 72 KiB，私有内存 p50 减少 784 KiB。另一台 AMD runner 上只应用 JSON 和字符串比较优化时，2,048 条的完整运行 p50 从 1,566.93 ms 降到 460.99 ms。每个加速比均使用同一次运行内的基线。 [AMD runner 复测](https://github.com/phonowell/type-ahk/actions/runs/47309654003)

在单独编译的计时脚本中插入 QueryPerformanceCounter，单独执行 2,048 条用例。各阶段 p50 为各自样本的中位数。

| 阶段 | 基线 p50 | 优化后 p50 |
| --- | ---: | ---: |
| 读取与 JSON 解析 | 1,176.36 ms | 72.42 ms |
| 记录校验 | 25.86 ms | 14.60 ms |
| 筛选与稳定排序 | 292.72 ms | 102.21 ms |
| JSON 序列化与原子写回 | 100.88 ms | 89.12 ms |
| 生成和写入 stdout | 9.73 ms | 6.63 ms |

JSON 解析在递归调用间共享输入。CRT 按 UTF-16 码元扫描当前字符串片段，数字正则只接收候选数字。记录自有数据属性直接查底层 Map，读取继承属性或访问器时仍按原型链处理。关系比较和默认排序共用带显式长度的 Windows 序数比较。 [分段计时代码](https://github.com/phonowell/type-ahk/blob/eababe229cb6277dd41b7ecd7cf9d6095b527786/benchmark/programs.js) · [Win32 UTF-16 比较规则](https://learn.microsoft.com/en-us/openspecs/windows_protocols/ms-ucoderef/ba172a49-1971-4448-855e-448f8804127e)

同一次 Windows 运行也复测了数值循环、数组和 Map。下表采用最佳手写 AHK 实现，按运算段 p50 计时。type-ahk 这三项与基线的偏差均在 0.5% 内，距离超越手写 AHK 和整程序 100× 的目标仍有差距。 [原始样本](benchmark-data/windows-default-runtime.json)

| 用例 | Node.js 22.23.5 | 手写 AHK 2.0.33 | type-ahk 基线 | type-ahk 优化后 |
| --- | ---: | ---: | ---: | ---: |
| 固定整数逐项累加 | 3.90 ms | 34.61 ms | 559.63 ms | 559.04 ms |
| 数组映射、筛选与归约 | 1.63 ms | 7.58 ms | 126.10 ms | 126.08 ms |
| 数字键 Map | 3.83 ms | 14.02 ms | 191.50 ms | 192.44 ms |

## 默认产物的整程序基准

同一台 Windows Server 2022 x64 runner 交错运行基线 `543b022` 和当前版本 `2fd237f` 生成的工作区配置 EXE，使用默认编译选项。计时从启动进程到退出，涵盖读取、解析、校验、筛选、稳定排序、写回以及 stdout。每轮改变数据种子和 JSON 排版，并校对 stdout 以及写回文件的完整内容。每项预热 2 次并保留 8 个样本。 [工作区配置程序](../examples/workspace/config/main.ts) · [原始样本](benchmark-data/windows-program-performance.json) · [Windows CI](https://github.com/phonowell/type-ahk/actions/runs/47303505684)

| 指标 | 基线 | 当前 |
| --- | ---: | ---: |
| 64 条配置，完整运行 p50 / p95 | 49.91 / 52.84 ms | 47.27 / 50.03 ms |
| 2,048 条配置，完整运行 p50 / p95 | 1,655.81 / 2,172.71 ms | 1,259.51 / 1,945.59 ms |
| 默认 AHK 脚本 | 88,825 B | 89,371 B |
| 独立 EXE | 1,171,968 B | 1,172,480 B |
| 2,048 条处理结束后的私有内存 | 8,826,880 B | 7,802,880 B |
| 2,048 条处理期间的峰值工作集 | 17,096,704 B | 17,227,776 B |

大输入的完整运行 p50 下降 **23.9%**。改动覆盖通用 JSON 字符串处理及数组排序的数字比较器。内存使用带就绪标记的 AHK 脚本单独采样，完成 2,048 条输入后保留 5 秒，每版各取一次。两次空闲窗口的 CPU 时间增量均为 0 ms。EXE 体积增加 512 B，单次峰值工作集增加 128 KiB。整程序验收应继续报告这些取舍，并覆盖其他真实任务。

## Windows x64 原生数值构建

默认构建会把符合条件的数值函数编译成 SSE2 指令。编译器支持局部变量、算术、比较、分支、循环和标准 `Uint8Array` 只读访问，按源码顺序执行运算。视图读取使用原有缓冲区及其偏移，每次读取都检查索引。生成脚本内置 AHK 回退路径。 [编译规格](../specs/098-native-numeric-functions.md) · [Windows x64 ABI](https://learn.microsoft.com/en-us/cpp/build/x64-calling-convention)

在同一台 Windows Server 2022 x64 runner 上交错测量原生执行、同一生成脚本的 AHK 回退和 Node.js。每项使用 12 个样本和 2 次预热，输入种子由命令行传入。测量区间包含调用与边界转换，字节视图构建在计时区间之外。 [原始样本](benchmark-data/windows-native-numbers.json) · [Windows CI](https://github.com/phonowell/type-ahk/actions/runs/47299700279)

| 用例 | AHK 回退 p50 | 原生 p50 | 原生 p95 | Node.js p50 | 加速比 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 数值循环首次调用 | 372.4056 ms | 0.8099 ms | 0.9207 ms | 2.0963 ms | 460× |
| 数值循环稳态 | 370.4183 ms | 0.7103 ms | 0.8001 ms | 0.2183 ms | 522× |
| 带分支的浮点递推 | 301.3720 ms | 0.7752 ms | 0.8583 ms | 1.6147 ms | 389× |
| 带跳转的嵌套循环 | 360.7008 ms | 0.8002 ms | 0.9034 ms | 0.2853 ms | 451× |
| 加权扫描 65,487 字节的子视图 | 167.2648 ms | 0.2624 ms | 0.2854 ms | 0.0947 ms | 637× |

加速比为 AHK 回退 p50 除以原生 p50。首次调用包括机码装载。四个稳态用例验证了符合条件的数值函数，普通数组回调、Map 和完整自动化流程的性能仍由下节覆盖。

本用例的脚本及本地依赖从 **50,736 B** 增至 **56,734 B**，其中包含回退实现。两种执行路径分别完成全部运算后，约 10 秒空闲采样的私有内存为 **3,284,992 B**（AHK）和 **3,543,040 B**（原生），峰值工作集分别为 **11,931,648 B** 和 **11,960,320 B**。两次采样的 CPU 时间增量均为 0 ms。以上为历史对照数据。当前版本自动检测运行环境并在需要时回退。 [Win32 可执行内存契约](https://learn.microsoft.com/en-us/windows/win32/api/memoryapi/nf-memoryapi-virtualalloc)

## 通用路径复测

当前编译器逐项执行数值循环。Windows 在同一台 runner 上交错执行 Node.js、两种手写 AHK v2、旧版共享运行时 `52e3d35` 和当前版本 `08f416b`。旧版对照也已移除等差和改写。每项预热 2 次并保留 12 个样本。混合用例每轮从命令行读取种子，覆盖动态数值迭代、回调填补和删除稀疏数组元素，以及通过别名访问含数字与字符串键的 Map。 [原始数据](benchmark-data/windows-general-runtime.json) · [Windows CI](https://github.com/phonowell/type-ahk/actions/runs/47295267920)

| 用例 | Node.js p50 | 手写 AHK p50 | 调优手写 AHK p50 | 旧版 type-ahk p50 | 当前 type-ahk p50 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 固定整数逐项累加 | 3.12 ms | 28.45 ms | 28.49 ms | 425.78 ms | 426.82 ms |
| 数组映射、筛选与归约 | 1.25 ms | 10.63 ms | 5.49 ms | 99.75 ms | 99.86 ms |
| 数字键 Map | 2.79 ms | 10.64 ms | 10.55 ms | 152.37 ms | 151.99 ms |
| 运行时输入数值迭代 | 2.87 ms | 8.40 ms | 8.36 ms | 152.45 ms | 154.80 ms |
| 稀疏数组与回调修改 | 0.54 ms | 2.74 ms | 2.76 ms | 17.26 ms | 16.77 ms |
| 混合键 Map 与删除 | 1.75 ms | 10.40 ms | 10.45 ms | 107.24 ms | 107.33 ms |

本轮可复现的主要收益是产物体积。直接调用 `slice`、`reduce`、`reduceRight` 时独立引入需要的辅助代码，固定计算脚本及本地依赖从 **53,886 B 降至 46,297 B**，混合计算从 **56,638 B 降至 50,156 B**。回调接收者在数组方法入口绑定一次。仍未测得跨负载的稳定提速，六项耗时也仍高于手写 AHK。

最小常驻用例为 765 B，启动 p50 从 19.70 ms 到 19.37 ms，空闲私有内存单次快照增加 8 KiB，约 10 秒的空闲 CPU 时间两版都记录为 0 ms。Windows 差分验收覆盖原有语义及共享 Map 别名。

## 历史运行时优化复测

Windows 在同一台 runner 上交错运行旧编译器 `7a9bc72`、新编译器 `1060f63`、手写 AHK v2 和 Node.js。计时各保留 12 个样本，先预热两次。用例及结果校验沿用三方基准。该版本曾把整数累加改写为等差和。当前编译器已移除此转换，以下数值记录历史实验。 [Windows 原始样本](benchmark-data/windows-runtime-performance.json) · [Windows 验收和基准](https://github.com/phonowell/type-ahk/actions/runs/47289609794)

| 固定计算用例 | 优化前 p50 / p95 | 优化后 p50 / p95 | 手写 AHK v2 p50 | Node.js p50 |
| --- | ---: | ---: | ---: | ---: |
| 50 万次数值累加 | 3,049.05 / 4,529.36 ms | 0.0213 / 0.0250 ms | 28.10 ms | 3.13 ms |
| 数组映射、筛选与归约 | 192.85 / 338.12 ms | 99.01 / 119.29 ms | 10.67 ms | 1.28 ms |
| Map 写入与读取 | 569.93 / 670.75 ms | 151.79 / 218.47 ms | 10.56 ms | 2.82 ms |

- **精确整数累加的 p50 约为手写 AHK 循环的 1/1,319。** 编译器证明范围和每一步都精确后，用等差和替代逐项迭代。小数、超出精确整数范围或需要类型转换的累加仍执行原有顺序。
- **数组 p50 下降 48.7%，Map p50 下降 73.4%。** 数组收益来自归约回调绑定与数值余数路径。Map 改用精确键编码、缩短槽位查找，并在 `clear()` 释放旧条目。两项 p50 仍分别为手写 AHK 的 9.3 倍和 14.4 倍。

| Windows 对照指标 | 优化前 | 优化后 |
| --- | ---: | ---: |
| 计算用例脚本及本地依赖 | 54,218 B | 54,032 B |
| 最小常驻脚本及本地依赖 | 716 B | 716 B |
| 最小常驻启动 p50 / p95 | 19.58 / 27.91 ms | 19.21 / 22.20 ms |
| 最小常驻空闲私有内存 | 2.40 MiB | 2.34 MiB |
| 最小常驻峰值工作集 | 10.52 MiB | 10.47 MiB |
| 最小常驻空闲约 10 秒 CPU 时间 | 0 ms | 0 ms |

macOS Apple M4 和 Node.js 26.8.1 下交错构建两个版本。每项保留 12 个样本，预热两次。构建中位数及峰值 RSS 处于同一量级，四个脚本体积都持平或减小。运行资源表覆盖最小常驻进程，工作区和 QuickJS 行记录构建期指标。 [macOS 构建样本](benchmark-data/macos-performance-builds.json)

| 本地构建 | CLI 耗时中位数，前 → 后 | CLI 峰值 RSS 中位数，前 → 后 | 默认 `.ahk`，前 → 后 |
| --- | ---: | ---: | ---: |
| 计数器 | 271.63 → 272.20 ms | 193,696 → 193,752 KiB | 1,355 → 1,355 B |
| 工作区 | 299.99 → 300.10 ms | 198,408 → 198,032 KiB | 65,729 → 65,485 B |
| 计算用例 | 275.60 → 274.74 ms | 194,440 → 194,200 KiB | 53,583 → 53,397 B |
| QuickJS 回传用例 | 307.64 → 299.01 ms | 207,016 → 206,256 KiB | 55,595 → 55,177 B |

Windows 可用 `TYPE_AHK_BASELINE_CLI` 指向已构建的旧版本 `dist/cli.js`，再运行 `pnpm benchmark --compare` 同机复测。 [优化规格](../specs/096-runtime-performance.md)

## Node.js、手写 AHK v2 与 type-ahk 对比

三种方式在同一台 Windows Server 2022 x64 runner 上交错执行。环境为 Node.js 22.23.5、AutoHotkey 2.0.33、4 个逻辑 CPU（AMD EPYC 9V74）和约 16 GiB 内存，版本为 `7a9bc72`。延迟每项保留 20 个样本，预热两次。 [三方原始数据](benchmark-data/windows-runtime-comparison.json) · [Windows CI 运行](https://github.com/phonowell/type-ahk/actions/runs/47285339378)

### 相同计算负载

| 用例 | Node.js p50 / p95 | 手写 AHK v2 p50 / p95 | type-ahk p50 / p95 |
| --- | ---: | ---: | ---: |
| 500,000 次数值累加 | 3.10 / 3.33 ms | 28.43 / 29.10 ms | 3,048.48 / 4,078.53 ms |
| 30 轮数组映射、筛选与归约 | 1.23 / 1.32 ms | 10.56 / 11.04 ms | 188.50 / 322.45 ms |
| 30 轮 Map 写入与读取 | 2.81 / 3.05 ms | 10.61 / 10.80 ms | 562.62 / 588.37 ms |

Node.js 执行同一份 TypeScript 用例转换出的 ES2022，只替换计时和校验绑定。手写 AHK 用原生循环、数组与 Map 实现相同的计算。三方用固定输入和相同的结果校验，计时覆盖进程内的计算。每个样本启动新进程，Node.js 样本包含该进程内的 V8 即时编译。 [TypeScript 和 Node.js 共用的计算用例](../benchmark/fixtures/compute.ts) · [手写 AHK 实现](../benchmark/fixtures/compute.ahk)

在这三项计算中，**type-ahk 的中位耗时为 Node.js 的约 153–984 倍、手写 AHK 的约 18–107 倍**。数值累加差距最大，生成代码在循环内调用通用数值更新与加法辅助函数。数组和 Map 同时包含 JavaScript 语义实现的成本。

### 最小常驻进程

| 指标 | Node.js | 手写 AHK v2 | type-ahk |
| --- | ---: | ---: | ---: |
| 启动至就绪 p50 / p95 | 48.29 / 49.76 ms | 18.31 / 18.92 ms | 18.84 / 22.38 ms |
| 空闲 60 秒 CPU 时间 | 0 ms | 0 ms | 0 ms |
| 空闲私有内存 | 15.55 MiB | 2.24 MiB | 2.23 MiB |
| 峰值工作集 | 34.38 MiB | 10.47 MiB | 10.47 MiB |

三种进程输出同一个就绪标记后保持空闲。用例没有 GUI 或热键。资源数据每种进程取一个约 60 秒的空闲窗口。这个用例中 type-ahk 与手写 AHK 的启动中位数相差约 0.5 ms，两者空闲内存接近。Node.js 的空闲私有内存约为 type-ahk 的 7 倍。

### 部署体积

| 指标 | Node.js | 手写 AHK v2 | type-ahk |
| --- | ---: | ---: | ---: |
| 常驻用例脚本及本地依赖 | 518 B | 699 B | 716 B |
| 计算用例脚本及本地依赖 | 1,526 B | 1,619 B | 54,218 B |
| 常驻用例含解释器 | 83.04 MiB | 1.05 MiB | 1.05 MiB |
| 计算用例含解释器 | 83.05 MiB | 1.05 MiB | 1.10 MiB |

部署体积按脚本和随附本地文件的字节数求和，包含计时辅助文件。含解释器一栏再加上实际使用的 `node.exe`（87,077,704 B）或 `AutoHotkey64.exe`（1,096,704 B）。Windows 上设置 `AHK_EXE` 后可以运行 `pnpm benchmark --compare` 复测。

## 首批实测结论

macOS 使用 Apple M4、16 GiB 内存、Node.js 26.8.1 和无头 Chromium 158。编译器及示例来自 `549eb28`，采样工具位于开发中的工作区。每项延迟保留 20 个样本并先预热两次。 [macOS 原始样本](benchmark-data/macos-arm64.json)

| 场景 | CLI 墙钟 p50 / p95 | CLI CPU p50 / p95 | CLI 峰值 RSS p50 / p95 | 默认 `.ahk` | 带源映射 `.ahk` |
| --- | ---: | ---: | ---: | ---: | ---: |
| 计数器 | 275 / 279 ms | 486 / 494 ms | 189 / 190 MiB | 1,355 B | 1,696 B |
| 工作区启动器 | 305 / 318 ms | 538 / 563 ms | 193 / 195 MiB | 65,729 B | 72,202 B |
| 100 模块 + 源码包 | 295 / 297 ms | 520 / 527 ms | 192 / 192 MiB | 36,994 B | 39,922 B |
| QuickJS 回传用例 | 303 / 312 ms | 495 / 507 ms | 202 / 204 MiB | 55,688 B | 56,627 B |

- **一次 CLI 构建中位数为 275–305 ms，峰值 RSS 中位数为 189–202 MiB。** 100 模块用例是线性依赖链，每个文件只做一次加法。这个结果提供构建规模的固定参照，也记录了类型检查与运行时帮助函数对真实工作区构建的总影响。
- **离线 Playground 为 9,443,833 B（9.01 MiB）。** 工作区编辑到新 AHK 的 p50/p95 为 300.5/311.7 ms，编辑到诊断显示为 305.3/311.8 ms。250 ms 防抖约占有效编辑中位延迟的 83%。

## Windows x64 实测

GitHub Actions 在提交 `38cba80` 上测量原生 AutoHotkey GUI 版工作区启动器。运行环境为 Windows Server 2022、4 个逻辑 CPU（AMD EPYC 9V45）、约 16 GiB 内存、Node.js 22.23.5、AutoHotkey 2.0.33 和 Ahk2Exe 1.1.37.02a2。每项延迟保留 20 个样本，预热两次。每种常驻进程采一次约 60 秒的空闲窗口。 [Windows 原始样本](benchmark-data/windows-x64.json) · [CI 运行](https://github.com/phonowell/type-ahk/actions/runs/47283140064)

### 产物与构建

| 场景 | 默认 `.ahk` | 带源映射 `.ahk` | 脚本部署，已装 AHK | 脚本部署，含解释器 | 独立 `.exe` |
| --- | ---: | ---: | ---: | ---: | ---: |
| 计数器 | 1,373 B | 1,714 B | 1,373 B | 1,098,077 B | 1,097,728 B |
| 工作区启动器 | 65,761 B | 72,234 B | 65,761 B | 1,162,465 B | 1,153,024 B |
| 100 模块 + 源码包 | 36,994 B | 39,894 B | 36,994 B | 1,133,698 B | 1,128,960 B |
| QuickJS 回传用例 | 55,660 B | 56,599 B | 1,229,227 B | 2,325,931 B | 2,317,824 B |

**工作区启动器为 64.2 KiB 脚本或 1.10 MiB 独立 EXE。** 对小型脚本，独立部署体积主要由 1,096,704 B 的 AutoHotkey 解释器决定。QuickJS DLL 为 1,172,992 B，计入脚本完整部署并嵌入 EXE。Windows 上的离线 Playground 为 9,445,074 B。

| 场景 | CLI 墙钟 p50 / p95 | CLI CPU p50 / p95 | CLI 峰值 RSS p50 / p95 |
| --- | ---: | ---: | ---: |
| 计数器 | 701 / 718 ms | 1,421 / 1,515 ms | 122 / 124 MiB |
| 工作区启动器 | 762 / 787 ms | 1,530 / 1,686 ms | 127 / 128 MiB |
| 100 模块 + 源码包 | 752 / 778 ms | 1,515 / 1,639 ms | 125 / 127 MiB |
| QuickJS 回传用例 | 748 / 759 ms | 1,452 / 1,499 ms | 133 / 133 MiB |

### 启动、交互与常驻资源

| 进程模式 | 启动 p50 / p95 | 空闲 CPU 时间 | 空闲私有内存 | 采样结束私有内存 | 峰值工作集 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 手写计数器 `.ahk` | 14.8 / 16.8 ms | 0 ms | 2.30 MiB | 2.30 MiB | 10.53 MiB |
| 生成计数器 `.ahk` | 16.8 / 26.6 ms | 0 ms | 2.41 MiB | 2.41 MiB | 10.55 MiB |
| 生成计数器 `.exe` | 17.0 / 18.0 ms | 0 ms | 2.49 MiB | 2.49 MiB | 10.59 MiB |
| 原版工作区 `.ahk` | 45.7 / 46.1 ms | 0 ms | 3.73 MiB | 3.73 MiB | 12.31 MiB |
| 原版工作区 `.exe` | 46.2 / 46.6 ms | 0 ms | 3.86 MiB | 3.86 MiB | 12.36 MiB |
| 受控工作区 `.ahk` | 30.8 / 46.3 ms | 0 ms | 3.63 MiB | 4.18 MiB | 17.12 MiB |

| 受控工作区操作 | p50 / p95 |
| --- | ---: |
| 热键到搜索框可输入 | 15.9 / 16.3 ms |
| 输入到筛选结果刷新 | 16.4 / 16.5 ms |
| 确认到两个已有窗口就位 | 124.1 / 125.0 ms |

**原版工作区 EXE 约 46 ms 就绪，空闲私有内存为 3.86 MiB。** 受控工作区批量交互后私有内存比空闲快照高约 0.55 MiB，17.12 MiB 的峰值工作集包含交互过程。所有六个空闲窗口的 CPU 计数增量都记录为 0 ms。每种模式只有一个资源采样窗口，数值适合作为本次基线。

### 生成代码与 QuickJS

| 固定计算负载 | 生成 AHK p50 / p95 | 手写 AHK p50 / p95 | 中位耗时倍数 |
| --- | ---: | ---: | ---: |
| 数值循环 | 2,229 / 3,350 ms | 17.7 / 18.3 ms | 125.8× |
| 数组映射、筛选与归约 | 136.5 / 246.1 ms | 7.4 / 7.5 ms | 18.5× |
| Map 写入与读取 | 400.9 / 422.6 ms | 7.5 / 7.9 ms | 53.3× |

**这三个计算用例的中位耗时为手写 AHK 的 18.5–125.8 倍。** 数值用例中，生成代码在每次迭代调用数值更新和加法语义辅助函数，手写用例使用 AHK 的 `Loop`、`A_Index` 和原生加法。数组与 Map 用例同时包含各自的运行时实现成本，表中的倍数适用于这里的固定负载。 [生成代码的 TypeScript 用例](../benchmark/fixtures/compute.ts) · [手写 AHK 对照](../benchmark/fixtures/compute.ahk)

| QuickJS 调用 | p50 / p95 |
| --- | ---: |
| 首次调用，含初始化 | 1.014 / 1.121 ms |
| 稳态回传数字 | 24.6 / 26.0 µs/次 |
| 稳态回传含 256 项数组的对象 | 2.098 / 2.153 ms/次 |

QuickJS 的数字和对象用例执行同一个回传函数。两项稳态耗时反映对应数据量下的同步桥接成本，256 项对象用例还访问返回值以完成校验。

## 用例集扩展

### 上游用例来源

AutoHotkey 的公开源码仓库和官方组织仓库中，未找到覆盖语言性能与 Windows 自动化的统一基准套件。AutoHotkeyUX 随 v2 分发的 Window Spy、Launcher 和 Dash 提供了官方桌面程序，可以用来定义窗口查询、进程启动和界面交互的输入与输出。仓库内的 `identify-tests.ahk` 专门测试脚本识别器。 [AutoHotkey 官方组织](https://github.com/AutoHotkey) · [AutoHotkeyUX](https://github.com/AutoHotkey/AutoHotkeyUX) · [脚本识别测试](https://github.com/AutoHotkey/AutoHotkeyUX/blob/main/tools/identify-tests.ahk)

| 来源 | 可补充的覆盖 |
| --- | --- |
| TC39 Test262 | ECMAScript 语义验收，覆盖语言、内建对象和国际化。项目已有固定版本的 Windows 适配。 [Test262](https://github.com/tc39/test262) · [适配范围](runtime-coverage.zh.md) |
| JetStream 3 | 上游公布 77 个默认工作负载。可从 `FlightPlanner`、`gaussian-blur` 和 `async-fs` 提取正则、类型化数组和异步迭代的负载。其浏览器总分采用上游自己的运行环境和计分规则。 [工作负载清单](https://browserbench.org/JetStream3.0/in-depth.html) |
| Node.js Core Benchmarks | 官方核心模块基准可提供文件系统、流、子进程、定时器和网络场景的输入规模与操作组合。移植时以相同输入和可观察输出建立三方对照。 [Node.js Core Benchmarks](https://github.com/nodejs/node/blob/main/benchmark/README.md) |

Windows 基准用 Node.js 官方工作负载作为目录树扫描、子进程、二进制流和 HTTP 的参考，用 AutoHotkeyUX 工作流作为窗口查询与激活、GUI 事件的参考。六类负载使用本仓库的可重复输入、结果校验和计时器。报告保留上游版本。AHK 两个版本均执行桌面操作，Node.js 参加和它们具有相同任务结果的七类场景。

### 跨语言计算与 Windows 场景

跨语言计算基准优先移植 Are We Fast Yet 的 DeltaBlue、Richards、Havlak、Storage 和 NBody，分别覆盖对象与方法调用、任务派发、图遍历、分配和浮点计算。保留上游算法和结果校验，用相同规模运行 Node.js、手写 AHK v2 和默认 type-ahk。JetStream 3 的 Unicode 正则、Promise 和异步迭代用例可用于补充语言路径。现有 Test262 用于验收这些路径的语言语义。 [Are We Fast Yet](https://github.com/smarr/are-we-fast-yet#current-status) · [JetStream 3](https://browserbench.org/JetStream3.0/in-depth.html) · [Test262 适配](runtime-coverage.zh.md)

| Windows 场景 | 代表用例 | 主要测量 |
| --- | --- | --- |
| 短命令与常驻脚本 | 最小脚本启动、托盘进程空闲、定时器触发和事件突发 | 启动与事件延迟 p50/p95、空闲 CPU、私有内存 |
| 桌面自动化 | 工作区启动器、剪贴板格式化、窗口与进程编排 | 热键到界面就绪、操作到结果可见、超时与退出码 |
| 本地批处理 | 配置改写、批量文件归档、CSV 或日志清洗与汇总 | 完整进程耗时、吞吐、峰值工作集 |
| 字节处理与原生调用 | 文件签名检查、DataView 读写、Win32 DllCall | 每次调用耗时、缓冲区吞吐、峰值内存 |
| WebView2 与外部运行时 | 搜索界面首屏、消息往返、QuickJS 批量传值 | 首次与稳态延迟、子进程资源、完整部署体积 |

工作区配置改写、启动器交互、常驻进程和 QuickJS 已有采样。`--scenarios` 包含批量文件归档、Unicode 日志汇总、剪贴板格式化、定时器事件突发，以及上面六类负载。文件归档按扩展名移动文件，并逐一校验分类、文件名和完整字节。日志汇总按级别与类别统计，检查无效行和完整汇总。剪贴板使用合成的 Unicode TSV，通过真实 Windows 剪贴板读写并在正常执行结束时恢复原内容。定时器校验每个回调恰好执行一次。

每项在三档规模上交错运行。计时前准备输入，进程退出后校验结果。独立种子 271 额外验证输出，其耗时排除在统计之外。设置 `TYPE_AHK_BASELINE_CLI` 指向旧版构建后的 `dist/cli.js` 即可加入同场对照。剪贴板、窗口和 GUI 对照使用 Windows 原生操作。窗口激活需要交互式 Windows 桌面。

### 十类 Windows 场景实测

新增六类场景都在 Windows x64 上运行。每档规模预热 2 次，采集 12 个样本，再用独立种子验证一次。下表使用从进程启动到退出的 p50 / p95，单位为毫秒。目录树和二进制文件在计时前生成，本地 HTTP 服务在计时前就绪。窗口和控件均由各自的基准程序创建。 [报告修订 `350a19d`](https://github.com/phonowell/type-ahk/commit/350a19d04e17ab18b12c0a5ba7739bcb12877d62) · [原始 Windows 样本](benchmark-data/windows-expanded-scenarios.json) · [Windows CI](https://github.com/phonowell/type-ahk/actions/runs/47510949650)

| 场景与规模 | type-ahk EXE | 手写 AHK | Node.js | 基线 type-ahk EXE |
| --- | ---: | ---: | ---: | ---: |
| 目录树扫描 · 32 | 39.34 / 40.87 | 31.68 / 33.52 | 74.71 / 78.75 | 39.34 / 41.63 |
| 目录树扫描 · 256 | 44.86 / 49.83 | 33.14 / 33.99 | 98.48 / 106.52 | 45.68 / 63.41 |
| 目录树扫描 · 1,024 | 63.79 / 84.71 | 34.98 / 53.15 | 166.29 / 171.83 | 63.22 / 77.43 |
| 子进程 · 2 | 124.41 / 127.12 | 122.79 / 123.32 | 120.94 / 124.62 | 122.77 / 138.60 |
| 子进程 · 8 | 406.07 / 419.08 | 404.19 / 405.49 | 275.84 / 282.39 | 404.68 / 410.24 |
| 子进程 · 24 | 1,155.62 / 1,169.48 | 1,154.77 / 1,186.67 | 686.27 / 720.17 | 1,154.84 / 1,161.41 |
| 二进制流 · 4,096 B | 45.95 / 51.36 | 30.68 / 38.84 | 69.23 / 85.62 | 45.34 / 52.65 |
| 二进制流 · 32,768 B | 121.36 / 154.12 | 39.23 / 45.26 | 71.71 / 76.55 | 117.51 / 171.67 |
| 二进制流 · 131,072 B | 357.22 / 478.97 | 64.17 / 83.97 | 71.45 / 100.66 | 356.19 / 414.73 |
| 本地 HTTP · 8 | 51.31 / 52.85 | 43.24 / 49.23 | 177.57 / 180.13 | 50.56 / 60.24 |
| 本地 HTTP · 32 | 64.13 / 66.48 | 56.84 / 58.51 | 178.55 / 190.54 | 63.62 / 65.29 |
| 本地 HTTP · 96 | 95.88 / 98.71 | 87.59 / 92.12 | 188.18 / 193.14 | 95.93 / 101.46 |
| 窗口查询与激活 · 2 | 107.55 / 108.52 | 92.45 / 108.33 | — | 108.32 / 114.41 |
| 窗口查询与激活 · 8 | 201.77 / 204.36 | 198.92 / 201.86 | — | 201.48 / 217.82 |
| 窗口查询与激活 · 24 | 452.59 / 469.23 | 449.75 / 466.68 | — | 452.78 / 483.52 |
| GUI 事件链 · 4 | 74.23 / 77.27 | 67.43 / 69.91 | — | 75.21 / 76.84 |
| GUI 事件链 · 16 | 84.82 / 88.44 | 76.68 / 80.12 | — | 85.20 / 92.41 |
| GUI 事件链 · 64 | 121.34 / 130.39 | 112.84 / 117.37 | — | 122.48 / 132.08 |

在最大输入下，二进制流用例的 type-ahk EXE 耗时约为手写 AHK 的 5.57 倍。该用例每个字节都通过 `NumGet` 读取，覆盖了小粒度原生调用和数值累加。24 次子进程调用的 type-ahk 与手写 AHK p50 仅差 0.85 ms。目录树扫描和 HTTP 的 type-ahk EXE p50 低于本轮 Node.js 对照。目录扫描采用各平台的原生遍历接口，HTTP 采用 WinHTTP 和 Node.js `fetch`，数字包含各自的宿主接口开销。 [原始 Windows 样本](benchmark-data/windows-expanded-scenarios.json)

窗口和 GUI 的独立计时从开始执行操作到最后一次结果确认。窗口用例检查目标句柄与前台状态。GUI 用例向测试按钮发送 Windows 消息，检查每次回调的增减结果和标签文本。数值为 p50 / p95，单位为毫秒。 [原始 Windows 样本](benchmark-data/windows-expanded-scenarios.json) · [Windows CI](https://github.com/phonowell/type-ahk/actions/runs/47510949650)

| 场景与规模 | type-ahk EXE | 手写 AHK | 基线 type-ahk EXE |
| --- | ---: | ---: | ---: |
| 窗口查询与激活 · 24 | 381.17 / 398.89 | 388.09 / 403.47 | 382.53 / 401.91 |
| GUI 事件链 · 64 | 64.04 / 72.89 | 62.08 / 68.69 | 64.95 / 71.64 |

每个版本在最大规模各测一次进程资源，下表列出默认 type-ahk 产物。私有内存与 CPU 在任务完成后的 2 秒窗口采集。资源快照以主进程为口径，子进程与基准共用的本地 HTTP 服务在此口径之外。手写 AHK、Node.js 和基线 EXE 的体积与资源数据在原始报告中。 [原始 Windows 样本](benchmark-data/windows-expanded-scenarios.json) · [Windows CI](https://github.com/phonowell/type-ahk/actions/runs/47510949650)

| 场景 | EXE（B） | 脚本与辅助文件（B） | 峰值工作集（KiB） | 完成后私有内存（KiB） | 空闲 CPU（ms） |
| --- | ---: | ---: | ---: | ---: | ---: |
| 目录树扫描 | 1,135,616 | 45,781 | 12,820 | 3,856 | 0 |
| 子进程 | 1,148,416 | 60,501 | 11,808 | 3,364 | 0 |
| 二进制流 | 1,129,984 | 39,148 | 11,412 | 2,876 | 0 |
| 本地 HTTP | 1,147,392 | 59,832 | 14,824 | 4,336 | 0 |
| 窗口查询与激活 | 1,148,928 | 61,296 | 14,468 | 3,600 | 0 |
| GUI 事件链 | 1,152,512 | 65,363 | 13,196 | 3,488 | 0 |

### 四类真实场景的 Windows 基线

同一台 Windows Server 2022 x64 runner 交错运行 Node.js 22.23.5、手写 AHK 2.0.33、由上一版编译器 `2fd237f` 和当前 `745a6aa` 生成的默认 EXE。每项预热 2 次后保留 12 个样本。下表为进程启动到退出的 p50 / p95，单位为毫秒。 [原始样本](benchmark-data/windows-real-scenarios.json) · [Windows CI](https://github.com/phonowell/type-ahk/actions/runs/47316083939)

| 场景与规模 | Node.js | 手写 AHK | 上一版 type-ahk EXE | 当前 type-ahk EXE |
| --- | ---: | ---: | ---: | ---: |
| 文件归档 · 12 | 75.17 / 92.22 | 39.51 / 41.64 | 46.80 / 48.80 | 46.69 / 49.57 |
| 文件归档 · 96 | 139.21 / 164.57 | 98.92 / 443.06 | 113.32 / 166.56 | 111.01 / 393.22 |
| 文件归档 · 384 | 327.06 / 932.80 | 277.20 / 290.01 | 320.27 / 754.82 | 305.60 / 682.12 |
| Unicode 日志 · 100 | 63.92 / 66.44 | 29.23 / 31.23 | 52.72 / 58.02 | 53.54 / 56.61 |
| Unicode 日志 · 2,000 | 65.90 / 75.03 | 34.89 / 36.31 | 154.41 / 156.85 | 153.71 / 156.34 |
| Unicode 日志 · 12,000 | 78.53 / 85.78 | 64.10 / 71.03 | 2,679.34 / 2,825.20 | 2,657.58 / 2,871.91 |
| 剪贴板格式化 · 8 | — | 29.90 / 31.08 | 38.34 / 52.35 | 38.31 / 39.30 |
| 剪贴板格式化 · 64 | — | 29.86 / 33.21 | 40.06 / 43.64 | 40.48 / 49.51 |
| 剪贴板格式化 · 512 | — | 30.96 / 34.70 | 54.64 / 55.83 | 54.18 / 56.08 |
| 定时器突发 · 8 | 79.76 / 95.17 | 44.84 / 45.75 | 45.19 / 58.84 | 43.04 / 59.55 |
| 定时器突发 · 32 | 79.31 / 94.97 | 44.55 / 45.23 | 45.34 / 46.41 | 43.41 / 45.90 |
| 定时器突发 · 128 | 79.47 / 94.45 | 44.09 / 45.27 | 45.19 / 45.82 | 44.34 / 59.40 |

12,000 行日志的默认 EXE p50 是手写 AHK 的 **41.5 倍**，也是 Node.js 的 **33.8 倍**。输入从 2,000 行增至 12,000 行时，默认 EXE 耗时增加约 17.3 倍。文件归档在 384 个文件时 p50 为 305.60 ms，样本间波动较大。128 次定时器的派发与回调阶段 p50 分别为 4.96 ms（默认 EXE）、13.96 ms（手写 AHK）和 9.27 ms（Node.js）。该阶段使用各平台的计时器，完整耗时见上表。

最大规模完成后保留进程 5 秒，每种实现采一次资源快照。部署体积包含手写 AHK 的解释器与脚本。默认 EXE 包含运行所需文件。所有观察窗口的 CPU 时间增量均记录为 0 ms。Node.js 的部署字节和资源也保留在原始样本中。

| 场景 | 手写 AHK / 当前 EXE 部署字节 | 手写 AHK / 当前 EXE 峰值工作集 | 手写 AHK / 当前 EXE 完成后私有内存 |
| --- | ---: | ---: | ---: |
| 文件归档 | 1,098,489 B / 1,143,808 B | 10.64 MiB / 11.40 MiB | 2.54 MiB / 3.12 MiB |
| Unicode 日志 | 1,098,770 B / 1,200,640 B | 17.46 MiB / 21.01 MiB | 3.58 MiB / 11.83 MiB |
| 剪贴板格式化 | 1,098,639 B / 1,150,976 B | 11.07 MiB / 12.38 MiB | 2.68 MiB / 3.52 MiB |
| 定时器突发 | 1,099,514 B / 1,154,048 B | 10.64 MiB / 11.70 MiB | 2.45 MiB / 3.46 MiB |

## 复现

```sh
pnpm install --frozen-lockfile
pnpm benchmark
pnpm benchmark --browser
```

默认命令构建项目和离线 Playground，再测编译器和产物大小。浏览器测量需要 `agent-browser` 和可用的 Chromium，使用隔离的临时浏览器会话。

Windows 原生测量需要有交互桌面的 x64 Windows 会话。GUI 驱动移动鼠标、发送按键并操作两个自建测试窗口。配置工具路径后，在 PowerShell 运行以下命令。

```powershell
$env:AHK_EXE = 'C:/path/to/AutoHotkey64.exe'
$env:AHK2EXE = 'C:/path/to/Ahk2Exe.exe'
$env:TYPE_AHK_JS_DLL = 'C:/path/to/type-ahk-js.dll'
pnpm benchmark --windows
pnpm benchmark --compare
pnpm benchmark --scenarios --samples 12 --idle-seconds 5
```

三方计算对照使用 `--compare`，真实场景对照使用 `--scenarios`。设置 `AHK_EXE` 即可运行，提供 `AHK2EXE` 时场景套件测量默认 EXE。GitHub Actions 的 **CI** 对应输入为 `benchmark_compare`、`benchmark_scenarios` 和 `benchmark`，最后一项运行原生套件。原始数据从 `type-ahk-benchmark-windows-x64` 下载。 [CI 工作流](../.github/workflows/ci.yml)

默认报告写到 `dist/benchmark.json`。可用 `--output` 指定文件，`--samples` 与 `--warmups` 分别控制保留样本数及预热次数，默认 20 和 2。资源采样默认空闲 60 秒，可用 `--idle-seconds` 缩短冒烟测试。报告包含命令选项、环境、完整样本、统计摘要与缺失工具导致的跳过项。

## 编译器与运行时的优化经验

| 项目 | 实现方式 | 对 type-ahk 的启发 |
| --- | --- | --- |
| V8 数组 | 根据元素表示选择访问路径。`reduce` 在快路径中检查数组状态和当前长度，失效时带着当前索引和累加值接续通用循环。 [元素表示](https://v8.dev/blog/elements-kinds) · [`reduce` 实现](https://github.com/v8/v8/blob/main/src/builtins/array-reduce.tq) | 优先让符合条件的数组索引读取少做属性查询和转换。覆盖空洞、显式 `undefined`、回调改长度及别名写入，保持回调次数和顺序。 |
| CPython、Luau | CPython 给高频操作配置专用指令和内联缓存，反复失配时退回通用路径。Luau 的内建函数 fastcall 用已知的函数和参数类型跳过部分通用调用开销。 [PEP 659](https://peps.python.org/pep-0659/) · [Luau fastcall](https://luau.org/performance/#specialized-builtin-function-calls) | 根据数据流证明或低成本的运行时检查精简热路径上的调用、查找和数值转换。先确认省下的工作多于新增检查。 |
| V8 有序哈希表 | 哈希桶用来查找，按插入顺序排列的条目用来遍历，扩容时维护仍在使用的迭代器。 [有序哈希表布局](https://chromium.googlesource.com/v8/v8/+/refs/heads/main/src/objects/ordered-hash-table.h) | 分别测量键归一化、哈希查找和条目分配的成本。调整布局时保留 `SameValueZero`、插入顺序和遍历期间的增删行为。 |
| LLVM 循环优化 | 编译器可在循环入口检查缓冲区是否重叠，满足条件时执行优化版本，重叠时执行标量版本。浮点归约受运算顺序约束。 [LLVM 循环向量化](https://llvm.org/docs/Vectorizers.html#runtime-checks-of-pointers) | 扩展已有 Windows x64 原生数值后端时，以整个循环或函数为单位跨过 AHK 与机器码的调用边界。在计时中纳入装载、参数转换和可能的数据复制。 |

默认产物的数组流水线 p50 为 123.52 ms，约为调优手写 AHK 的 15.0 倍。Map 读写为 172.40 ms，约为调优手写 AHK 的 11.2 倍。另一个原生数值专项中，符合条件的计算稳态相对同一生成脚本的 AHK 回退加速 389–637 倍。两次测量使用不同负载和对照，原生专项的倍数仅适用于该专项计时段。 [默认路径原始样本](benchmark-data/windows-native-remainder-compare.json) · [原生数值原始样本](benchmark-data/windows-native-numbers.json)

下一轮先对 Windows 上的数组、Map 和至少一个真实计算场景采集 CPU 调用栈及等待时间。若解释器调用栈无法区分脚本内的辅助函数，再用独立诊断构建记录分阶段耗时和快路径命中率。每项改动同时在默认产物、调优手写 AHK 和适用的 Node.js 对照上复测，覆盖小输入、混合输入和大输入。原生构建另外与同脚本的 AHK 回退交错采样。结论同时列出 p50、p95、冷启动、部署体积和进程资源。按端到端时间计算，即使某段计算提速 500 倍，它也要原先占总耗时约 99.2%，才可能令整个场景提速 100 倍。 [Windows CPU 与等待分析](https://learn.microsoft.com/en-us/troubleshoot/windows-server/support-tools/support-tools-xperf-wpa-wpr)

## 测量口径

| 场景 | 口径 |
| --- | --- |
| **CLI 构建** | 依次测计数器、原版工作区启动器、100 个项目模块加一个本地 TS 源码包、带本地 JS 导入的脚本。每个样本启动新的 Node 进程，磁盘缓存自然保留。墙钟时间覆盖启动、类型检查、代码生成和写盘。CPU 时间累计 Node 主进程的线程耗时，可能超过墙钟。峰值 RSS 也取主进程，JS bundler 的子进程开销计入墙钟。 |
| **产物** | 读取逻辑字节数。脚本默认启用 UTF-8 BOM，输出放在入口文件同目录，带源映射的脚本单列。源映射记录相对路径，源码换行和相对路径长度都可能影响字节数。部署体积计入随附的 AHK 库和 DLL，并列出首次部署所需的解释器。独立 EXE 使用项目默认的无压缩打包。离线 Playground 按 HTML 文件字节数计。 |
| **冷启动** | 每次启动一个新进程。父进程从调用 spawn 到收到热键注册后的 stdout 就绪标记计时。工作区同时完成原生 GUI 初始化。每轮停止对应进程，系统文件缓存自然保留。 |
| **工作区交互** | 复用现有原生验收的两项搜索目录和两个预先打开的窗口。检查搜索框获得焦点、列表只剩 Sketch，以及左右窗口实际达到目标坐标。布局计时从按下确认开始，外部应用冷启动不在该区间内。通过 Win32 高精度时钟和条件轮询读取完成时刻。 |
| **常驻资源** | 每个程序测最后一次启动中的一个空闲窗口。CPU 毫秒为该进程用户态与内核态 CPU 时间差，空闲私有内存是区间末尾的提交量。峰值工作集覆盖启动至最后一次读取。对受控工作区，再取完成一轮批量交互并恢复空闲后的私有内存。 |
| **计算负载** | 分别计时 500,000 次求和、30 轮数组映射/筛选/归约、30 轮各 1,000 个 Map 键的写入和读取。生成代码与手写 AHK 使用同输入和校验和。手写数组负载保留中间数组，所以比较的是这两份等价实现的实际开销。 |
| **QuickJS** | 每个进程首次回传一个数字，再回传 1,000 个数字和 100 个各带 256 项数组的对象。报告初始化和首调的总时间、后两段按调用摊销的耗时。用例校验返回值。 |
| **Playground** | 在真实 Chromium 打开离线 HTML，编辑工作区入口文件。从在编辑器提交修改开始，到新 AHK 或指定诊断出现在输出面板为止。包含现有的 250 ms 编辑防抖。 |

延迟使用最近秩法计算 p50 和 p95。以 20 个样本为例，p95 为从小到大第 19 个。资源快照目前每个进程模式采一组，读取原始值即可。手写 AHK 对照用于计数器和计算负载。工作区的交互时间用于同环境的版本回归，Windows 托管 runner 的数据用于建立首个可复现基线。 [Windows 高精度计时](https://learn.microsoft.com/en-us/windows/win32/api/profileapi/nf-profileapi-queryperformancecounter) · [Windows 进程内存指标](https://learn.microsoft.com/en-us/windows/win32/memory/memory-performance-information) · [Windows 进程 CPU 时间](https://learn.microsoft.com/en-us/windows/win32/api/processthreadsapi/nf-processthreadsapi-getprocesstimes)

按[规格 149](../specs/149-automatic-intrinsic-demand.md)运行 `pnpm build && node benchmark/class-methods.js > docs/benchmark-data/class-methods.json`。该报告按 class 方法边界记录正文、运行时引用和字段访问，不能把 class 总字节当作方法级裁剪结果。
