# type-ahk 基准测试

[English](benchmarks.md)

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
```

三方对照使用 `--compare`，设置 `AHK_EXE` 即可运行，Node.js 使用启动 benchmark 的同一个二进制文件。也可在 GitHub Actions 手动运行 **CI**，启用 `benchmark_compare` 采三方对照，或启用 `benchmark` 采完整原生套件。结果均可从 `type-ahk-benchmark-windows-x64` 下载。 [CI 工作流](../.github/workflows/ci.yml)

默认报告写到 `dist/benchmark.json`。可用 `--output` 指定文件，`--samples` 与 `--warmups` 分别控制保留样本数及预热次数，默认 20 和 2。资源采样默认空闲 60 秒，可用 `--idle-seconds` 缩短冒烟测试。报告包含命令选项、环境、完整样本、统计摘要与缺失工具导致的跳过项。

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
