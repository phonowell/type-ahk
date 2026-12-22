# type-ahk

[English](README.md) · 中文

用 TypeScript 编写 Windows 自动化程序，生成可读的 AutoHotkey v2 脚本。

[![CI](https://github.com/phonowell/type-ahk/actions/workflows/ci.yml/badge.svg)](https://github.com/phonowell/type-ahk/actions/workflows/ci.yml)

## 快速开始

使用 Node.js 22 或更新版本。在项目目录中从 npm 公共仓库安装编译器。如果项目还没有 `package.json`，先运行 `pnpm init`。 [npm 包](https://www.npmjs.com/package/type-ahk)

```sh
pnpm add -D type-ahk
```

将下面的代码保存为 `main.ts`。

```ts
import { Hotkey, MsgBox } from 'type-ahk/ahk'

Hotkey('^!F11', () => MsgBox('Hello from TypeScript'))
```

```sh
pnpm exec type-ahk main.ts
```

编译器会在 `main.ts` 的同级目录生成 `main.ahk`。在 Windows 上用 AutoHotkey v2 运行该脚本，然后按 **Ctrl+Alt+F11**。Windows、macOS 和 Linux 都可以编译脚本。 [AutoHotkey v2](https://www.autohotkey.com/)

## 实时预览

从成功的 CI 运行中下载 `type-ahk-playground` 构建产物，打开其中的 `playground.html`。也可以在仓库目录中使用 `package.json` 指定的 pnpm 版本自行构建。

```sh
pnpm install --frozen-lockfile
pnpm run preview:build
```

直接打开 `dist/playground.html` 即可离线使用。若要通过本地服务访问同一页面，运行 `pnpm preview`，然后打开终端显示的地址。 [CI 运行记录](https://github.com/phonowell/type-ahk/actions/workflows/ci.yml)

可以编辑内置示例，也可以选择 **Open folder** 打开自己的项目。编辑 TypeScript 时，AHK 面板会实时显示生成代码和带有原始位置的编译诊断。按 **Ctrl+Space** 触发补全，悬停查看推断类型，按 **F12** 跳转到定义。**Download script** 会保存 AHK 脚本，或将脚本和原生库打包下载为 ZIP。 [浏览器项目规范](specs/013-preview-project-files.md) · [编辑器规范](specs/020-typescript-editor.md)

## 试用工作区启动器

在仓库目录中运行以下命令。

```sh
pnpm install --frozen-lockfile
pnpm run build
node dist/cli.js examples/workspace/main.ts -o examples/workspace/workspace.ahk
```

在 Windows 上用 AutoHotkey v2 打开生成的脚本，按 **Ctrl+Alt+Space**。输入搜索词，用上、下方向键选择工作区，再按回车。启动器会在鼠标指针所在的显示器上打开并排列应用。工作区及其窗口的相对位置和尺寸可在目录配置中添加。 [目录配置](examples/workspace/catalog.ts)

Windows CI 会构建 `workspace-windows-x64` 产物。在 Windows 上自行构建 EXE 时，把 `AHK2EXE` 和 `AHK_EXE` 分别设为 `Ahk2Exe.exe` 和 AutoHotkey v2 可执行文件的路径。给上面的编译命令加上 `--exe`，并将输出路径改为以 `.exe` 结尾。 [打包规范](specs/005-executable-packaging.md)

工作区配置示例读取 EXE 同级的 `workspaces.json`，保留启用的条目，按名称排序并保存。每条记录包含字符串 `id`、`label` 和布尔值 `enabled`。用 `pnpm exec type-ahk examples/workspace/config/main.ts --exe` 构建。 [配置示例](examples/workspace/config/main.ts)

## WebView2 窗口

在安装了 Microsoft Edge WebView2 Runtime 的 x64 Windows 上运行 WebView2 应用。把 HTML、CSS 和 JavaScript 放在专用目录，并在 `main.ts` 中传入相对于该文件的字面量路径。编译器按需把页面目录、浏览器端通信脚本和微软加载器打包进 `.ahk` 或 EXE。WebView2 项目使用 CLI 或读取磁盘文件的编译 API 构建。 [WebView2 规范](specs/095-webview.md) · [微软运行时](https://developer.microsoft.com/microsoft-edge/webview2/)

```ts
import { openWebView } from 'type-ahk/ahk'

await openWebView('./ui/index.html', {
  title: 'Hello WebView',
  actions: { greet: (name: string) => 'Hello ' + name },
})
```

将下面的内容保存为 `ui/index.html`。编译器会提供 `type-ahk-webview.js`。

```html
<!doctype html>
<meta charset="utf-8">
<p id="greeting"></p>
<script type="module">
  import { callHost } from './type-ahk-webview.js'
  document.querySelector('#greeting').textContent = await callHost('greet', 'Windows')
</script>
```

运行 `pnpm exec type-ahk main.ts -o app.ahk`，或配置 Windows 打包工具后运行 `pnpm exec type-ahk main.ts --exe -o app.exe`。生成的文件可以脱离源码目录运行。 [打包规范](specs/005-executable-packaging.md)

页面通过 `expose()` 注册函数，宿主通过 `view.call()` 调用。窗口对象提供 `show()`、`hide()`、`close()`、`minimize()`、`maximize()`、`restore()` 和 `setSize()`。托盘应用可以设置 `hideOnClose`，再次打开时继续使用同一页面。 [工作区启动器示例](examples/workspace/webview.ts) · [Windows CI 产物](https://github.com/phonowell/type-ahk/actions/runs/47285548819#artifacts)

## 编译器 API

```ts
import { compile } from 'type-ahk'

const result = compile({ entry: 'main.ts' })
if (result.ok) {
  console.log(result.code)
} else {
  console.error(result.diagnostics)
}
```

CLI 支持 `-o path/to/output.ahk`，写入带 BOM 的 UTF-8 文件。API 则直接返回生成的脚本文本。TypeScript 和编译器诊断都会报告对应的源码位置。

## TypeScript 源码包

用 `pnpm add <package>` 安装 type-ahk 源码包，按包名或导出的子路径引用。发布库时，在 `package.json` 的 `exports` 中指向采用严格 ESM 语义的 `.ts` 实现。将这些源码、运行时使用的 `.json` 文件、原生 `.ahk` 文件及其同级声明文件纳入发布包。编译应用时，编译器会解析传递依赖，输出包含原生库引用的 AHK 脚本。 [源码包规范](specs/090-source-packages.md)

### JavaScript 模块与包

可直接导入本地 JavaScript 文件中的函数，也可用 `pnpm add <package>` 安装带 TypeScript 声明的纯 JavaScript 包。CLI 和读取磁盘项目的 `compile()` API 都会自动打包 JavaScript 导入。本地文件的类型可从源码和 JSDoc 推断。若存在同名 `foo.ts`，`./foo.js` 仍按 TypeScript 的规则解析到它。

```sh
pnpm exec type-ahk src/main.ts -o app.ahk
```

在 x64 Windows 上，把 `type-ahk-js.dll` 放在 `app.ahk` 同一目录。可以从 CI 的 `type-ahk-js-windows-x64` 产物下载，也可以在源码目录用 CMake 和 Visual Studio 的 C/C++ 工具链构建。

```powershell
cmake -S native/javascript -B build/type-ahk-js -A x64
cmake --build build/type-ahk-js --config Release --target type-ahk-js
$env:TYPE_AHK_JS_DLL = (Resolve-Path build/type-ahk-js/Release/type-ahk-js.dll).Path
pnpm exec type-ahk src/main.ts --exe -o app.exe
```

导入 JavaScript 的项目会把 DLL 和打包后的代码嵌入 EXE。首次调用导入函数时启动 QuickJS，后续调用共用模块状态。同步接口按值复制基本类型、稠密数组、普通记录和 Uint8Array 视图。JavaScript 抛出的错误会传给 TypeScript 调用方，导入 Node 内置模块会在构建时报出诊断。JavaScript 模块须能仅依靠 ECMAScript API 运行。 [JavaScript 模块规范](specs/093-embedded-javascript-packages.md)

要离线打开带已安装依赖的项目，先在项目中运行 `pnpm exec type-ahk src/main.ts --preview-project`。在预览页面用 **Open project snapshot** 打开生成的 `src/main.preview.json`，其中包含编译时读取的源码与依赖。

要调用手写库中的函数，从相对 `.ahk` 路径导入，并在同级 `.d.ahk.ts` 文件中声明签名。若通过 API 将脚本写入入口所在目录之外的位置，用 `compile({ entry, output })` 指定输出路径，让生成的 `#Include` 定位到库文件。 [原生库规范](specs/002-native-libraries.md)

从 `type-ahk/ahk` 导入 `RunWait`、`Gui`、显示器查询和类型化 `DllCall`。`RunWait` 返回进程退出码，`outNumber()` 为显示器或 GUI 查询提供可复用的输出槽，`NativePointer` 在原生调用之间保留指针值。工作区启动器演示了类型化 GUI 事件、显示器选择和窗口布局。 [原生自动化 API](specs/014-native-automation-api.md) · [工作区启动器](examples/workspace/main.ts)

## 语言支持与诊断

type-ahk 已基本实现严格模式和 ES 模块下的现代 TypeScript 核心语言特性及 ECMAScript 2024 运行时语义。TypeScript 6.0.3 合规语料中，符合项目编译条件的 1,212 条用例全部编译通过。

在项目固定的 39,977 条 Test262 适用用例中，除四类暂缓能力涉及的 333 条外，其余 **39,644 条均已在 Windows 上通过验证**，其中 1 条经单独复测通过。暂缓范围为运行时生成源码的 `eval`、动态 `Function` 构造、跨 agent 共享内存与原子同步，以及独立 Realm。语料之外仍有已知限制。 [语法覆盖](docs/syntax-coverage.zh.md) · [运行时结果与限制](docs/runtime-coverage.zh.md) · [验收规范](specs/README.zh.md)

编译器使用固定的严格 TypeScript 检查规则，从入口就近读取 `tsconfig.json` 中的项目路径和别名，也可用 `-p` 选用其他配置。

使用 `--source-map` 生成用于调试的脚本，再运行 `pnpm exec type-ahk --locate script.ahk 42`，即可将 AutoHotkey 报出的行号映射回 TypeScript 源码。 [运行时错误定位](specs/008-runtime-source-locations.md)

模块解析和依赖类型信息的转换属于 TypeScript 前端。AutoHotkey 目标表示和代码生成由后端负责。在 Windows、macOS 和 Linux 上都可以用 Node.js 编译脚本。

## 基准测试

运行 `pnpm exec type-ahk main.ts --native-numbers`，符合条件的数值函数在 Windows x64 上可执行原生代码。生成脚本保留 AutoHotkey 实现以供回退。 [原生数值构建选项](specs/098-native-numeric-functions.md)

运行 `pnpm benchmark` 测量构建开销和产物体积。Windows 套件还测量启动、工作区交互、常驻资源以及 QuickJS 调用。 [实测结论与复现方法](docs/benchmarks.zh.md)

## 参与开发

运行 `pnpm test` 检查编译器、CLI 和预览。在 Windows 上设置 `AHK_EXE` 后运行 `pnpm run test:windows` 做原生验收。再设置 `AHK2EXE` 即可同时验收 EXE 打包。变更行为时，请更新对应的编号验收规范。 [验收规范索引](specs/README.zh.md) · [开发交接](docs/HANDOFF.md)

发布标签从 `v0.0.1` 开始，每次递增一位补丁号。推送下一个标签会触发验收、发布到 npm，并创建 GitHub Release。 [发版流程与 npm 配置](docs/release.zh.md)
