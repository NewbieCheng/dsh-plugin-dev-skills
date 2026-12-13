# 构建静态 client 半（`__ModuleLoader__` 契约）

> 静态插件 = npm 包 + 构建好的 `lib/client.js` + `dsh.client` 声明。
> 宿主不认识你的 TSX，只认一个东西：**执行时调用 `window.__ModuleLoader__.load({ id, factory })`**。

## 1. package.json 声明

下面是旧版示例，范围不含 0.3.0-rc.1。先按[构建与复验](shared/build-playbook.md)确定工程类型，按目标运行版重核版本范围、模块表和注入项。

```json
{
  "name": "my-plugin",
  "type": "module",
  "main": "src/index.js",
  "exports": { ".": "./src/index.js", "./client": "./lib/client.js" },
  "files": ["src/index.js", "lib", "cordis.patch.yml"],
  "engines": { "dsh": ">=0.2.0-rc.1 <0.3.0-0" },
  "dsh": {
    "manifestVersion": 1,
    "bundle": { "patch": "./cordis.patch.yml" },
    "client": {
      "platform": "web",
      "inject": ["@deepseek-ai/dsh-client-ui-conversation"],
      "external": []
    }
  }
}
```

| 字段 | 作用 |
|---|---|
| `exports["./client"]` | 浏览器半入口；宿主按包名到 `/plugins/<pkg>/client.js` 提供 |
| `dsh.client.platform` | `web`（Web 客户端消费） |
| `dsh.client.inject` | **包名依赖**（不是 Cordis 服务注入），保证被依赖的 client 包先就绪 |
| `dsh.client.external` | 需要共享模块表之外的精确模块请求；纯类型 import 不留请求 |
| `dsh.bundle.patch` | 这个包贡献的配置层（可给数组，按序应用） |

## 2. 产物形状（照抄，不要自创）

源码构建时必须包成：

```js
window.__ModuleLoader__.load({
  id: "my-plugin",
  factory: (require) => {
    var module = { exports: {} }; var exports = module.exports;
    /* 你的打包结果，对外部模块用 require("react") 取 */
    return module.exports;
  }
});
```

- `id` = 包名；
- `factory` 内**不能有顶层副作用**（只有注册，首次物化才执行）；
- 外部依赖只能 `require` 共享模块表里的名字。

## 3. 共享模块表（可直接 import/require）

```
react, react/jsx-runtime, react-dom, react-dom/client,
@deepseek-ai/cordis, zod, @tanstack/react-virtual,
@deepseek-ai/dsh-client-store,
@deepseek-ai/dsh-client-ui-slots,
@deepseek-ai/dsh-client-ui-primitives,
@deepseek-ai/dsh-client-ui-dockkit
```

表外的模块：要么打进 bundle，要么登记到 `dsh.client.external`（由别的包提供）。

## 4. esbuild 最小构建脚本

```js
// scripts/build-client.mjs
import { build } from 'esbuild'
import { readFileSync } from 'node:fs'

const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
const banner =
  `window.__ModuleLoader__.load({ id: ${JSON.stringify(pkg.name)}, factory: (require) => {\n` +
  `var module = { exports: {} }; var exports = module.exports;`
const footer = `\nreturn module.exports; } });`

await build({
  entryPoints: ['src/client/index.tsx'],
  bundle: true,
  format: 'cjs',
  platform: 'browser',
  target: 'es2022',
  outfile: 'lib/client.js',
  external: ['react', 'react-dom', 'react/jsx-runtime', '@deepseek-ai/cordis',
    '@deepseek-ai/dsh-client-ui-slots', '@deepseek-ai/dsh-client-ui-primitives'],
  banner: { js: banner },
  footer: { js: footer },
  sourcemap: true,
  jsx: 'automatic',
})
```

产物自检：

```sh
node -e "const s=require('fs').readFileSync('lib/client.js','utf8'); if(!s.startsWith('window.__ModuleLoader__.load')) throw new Error('bad wrapper')"
```

⚠️ 官方第一方包用的是 tsdown + 内部 `clientBundle()`（`packages/client/tsdown.client.ts`），产出同样的 banner/intro/footer；esbuild 只是**等价替代**，用于不引入 DSH 构建链的第三方插件。

## 5. 样式

- 组件样式随包：`import './panel.css'` 会被 esbuild 抽成独立文件，但**宿主不会自动加载它**；
- 可靠做法：在 client 入口用 `document.head.append(<style>)` 注入一份带 `data-<plugin>` 标记的 CSS，并在 disposer 里移除；
- 动态包没有构建，用 `styles.insert(css)`（见 `Builtin` provider）。

## 6. Host 半与安装

```yaml
# cordis.patch.yml
- insert:
    - id: my-plugin
      name: my-plugin
```

```sh
npm run build                           # 产出 lib/client.js，Host 源码按 manifest 加载
npm pack --dry-run                      # 检查 Host、Client 和 patch 都进入包
npm pack                                # 只生成本机 tgz，不发布
dsh plugin --profile demo add <绝对路径.tgz>
dsh --profile demo --dump-config         # 确认本次目标 profile 的组合层
```

## 7. 生效路径

| 改了 | 要做什么 |
|---|---|
| client 源码 | 构建 → 刷新；只有同一 checkout 的对应 watcher 已确认运行且重建时才可依赖 HMR |
| host 源码（ESM，无 build） | 按部署重载；缓存未更新时保存工作后完整重启，再验原 GUI |
| `cordis.patch.yml` | 重新 `dsh plugin add` 或重启 Host |
| 只改 CSS 文件 | 若走运行时注入，保存+刷新；若打进 bundle，重新 build |

## 8. 常见失败

| 现象 | 原因 |
|---|---|
| 页面里完全没有你的代码 | `exports["./client"]` 没指到产物，或 `dsh.client` 没声明 |
| `Cannot read properties of undefined (reading '__ModuleLoader__')` | 打包时把 wrapper 打丢了（banner/footer 没加） |
| `require is not defined` | 产物用了 ESM 输出，没走 CJS + factory 形态 |
| React 两份、hooks 报错 | 把 react 打进 bundle 了（应在 external） |
| 插件装了但界面没变 | 没有 `insert` 行，或 id 与 patch 不一致 |

## 9. 本地预览热更新端口（静态 bundle 的样式调试回路）

> 适用：第三方静态 client 插件、只调样式/版式时不想每次「构建 → 装包 → 重启 DSH」。
> 这是**组件级预览**，不是目标 GUI 的 HMR——真机生效路径仍是 §7。

做法（一个 Node http server，约 150 行，放插件自己的 scripts/ 目录，文件名 preview-dev-server.mjs）：

1. **按请求 SSR 渲染**：用现成的 `window.__ModuleLoader__` 桩加载构建产物，取 `__wx2` 导出，用 `react-dom/server` 的 `renderToStaticMarkup` 把组件渲染成 HTML，并把组件自带样式表（`<style data-*>`）一并输出。
2. **注入宿主主题替身**：页面头注入一组 `--dsw-alias-*` 变量的深/浅两套值。组件若用 `light-dark()` 兜底最好，缺变量时预览仍诚实；不要把替身值写进产品代码。
3. **监听源码并重建**：`fs.watch(srcDir, { recursive: true })` 监听 `.js/.css`，防抖后执行本包的 `build:client` 脚本，随后递增一个 `version` 计数。
4. **浏览器自动刷新**：页面注入小脚本，轮询 `/__version`，版本变化即 `location.reload()`。
5. **只覆盖能独立渲染的面**：登录页、门禁卡、纯展示页面（props/actions 用替身）。依赖 Host 状态选择器、槽位注入或真实数据的面在预览里只能部分验证，需回真机按 §7 验收。整壳多页也可进预览：给根组件传一个替身 `app` 对象（状态快照 + 空动作 + 翻译函数），按「页 × 状态（空/就绪）× 深色」组合出路由；替身只供版式与空态核对，不要据此宣称数据流已通。

踩过的坑（照着避）：

| 现象 | 原因与解法 |
|---|---|
| 第二次 `require('./lib/client.js')` 导出为空 | CJS 缓存键在 Windows 上路径大小写不一致，`delete require.cache[resolved]` 删不掉。改用 `vm.runInThisContext(readFileSync(bundle))` 直接执行源码、每次从 `__ModuleLoader__` 桩取 factory；或只加载一次、重建后重启渲染进程。 |
| 渲染抛错后服务器崩溃（ERR_HTTP_HEADERS_SENT） | 先把 HTML 渲染完再 `writeHead`；catch 里写 500 前先判 `res.writableEnded`。 |
| 包名是 ESM（`"type":"module"`）里 `require is not defined` | 用 `createRequire(import.meta.url)` 建一个 require 再传给 factory；相对路径 `'./lib/client.js'` 是按脚本所在目录解析的，用绝对路径或相对包根拼。 |
| iframe/页面里看不到样式 | 组件的 `<style>` 是运行时注入的，SSR 输出里要把它一起带上（抓 `renderToStaticMarkup` 的 style 标签文本），或在预览页直接注入组件样式表组件。 |

截图版（不需要常驻服务）：同一套渲染生成独立 `.html` 文件后，Chrome 无头模式拍照：

```powershell
& 'C:\Program Files\Google\Chrome\Application\chrome.exe' --headless=new --disable-gpu --hide-scrollbars --window-size=1100,720 --screenshot=out.png "file:///.../page.html"
```

报告时写清：预览端口只证明组件在替身主题下的版式/颜色；目标 GUI 的生效证据仍按[验收](shared/acceptance.md)记。

### 9.1 表面分类与端口覆盖

先按落座点给表面分六类，再决定能不能进预览端口（案例：dsh-wechat-ro 插件的预览服务器脚本，2026-12 实测）：

| 类 | 表面 | 端口渲染 | 证据边界 |
|---|---|---|---|
| 1 | 登录页、侧栏登录门禁 | 登录表单可独立 SSR；微信案例侧栏门禁是布局替身 | 验证码用静态 SVG 替身，SSR 不运行 effect；不验证账号动作、门禁逻辑或权限 |
| 2 | 主面板整壳多页 | ✅ 替身 `app` 按「页 × 空/就绪 × 深色」出路由 | 只供版式与空态；数据流、焦点、切页保活回真机 |
| 3 | 右侧原生侧栏 | ⚠️ 快捷头、门禁卡可替身渲染；深层会话帧依赖宿主 props（会话选择器、信号），不可完整复现 | 帧内行为回真机 |
| 4 | 插件设置页 / 详情页（`plugins.bundle.config` 等落座） | ✅ 只渲染页面本体 | 宿主外壳、槽位派发与选中态是宿主的，预览里不存在 |
| 5 | 工具调用卡片 | ✅ 组件导出后替身注入宿主 props | 宿主注入的 prop（如 `useDisclosure`）要用同等替身，缺了直接抛错而不是降级 |
| 6 | 宿主原生页（设置主页、插件管理列表等） | ⛔ 不可端口渲染 | 属于 DSH 本体，只能在目标 GUI 真机验收；在分类页里显式列出「不可渲染」以免误报覆盖 |

索引页按类分组，并给第 6 类留一行说明——「覆盖范围」要能被读者一眼看全，包括覆盖不到的部分。

<a id="preview-workflow"></a>

### 9.2 可复制的样式调试工作流

**起步。** 从本技能 [预览引擎](../assets/preview/preview-kit.mjs) 和 [适配入口](../assets/preview/preview-dev-server.mjs) 复制两个文件到插件 `scripts/`。若已有入口，保留业务替身，仅接入 `preview()`。在插件根目录用 Node 24 运行：

```sh
node scripts/preview-dev-server.mjs --demo --port=5199
```

打开 `http://127.0.0.1:5199/` 查看分类、主题、视口选择器；`/surfaces.html` 列出双主题直链和未接入项。演示只显示占位，不计入产品覆盖。停止演示后配置 `preview:dev` 为 `node scripts/preview-dev-server.mjs`，再执行 `pnpm preview:dev`。端口被占时传 `--port=5200`。不要暴露公网，不要加载不可信 bundle：VM 在本地 Node 进程内执行，不是沙箱。

**适配。** 默认启动时执行插件内的 `node scripts/build-client.mjs`，加载 `lib/client.js`，按已声明的适配器过滤可用表面，不扫描或猜测宿主槽。`__preview` 是示例约定，不是 DSH API。优先修改入口的 `adapters(client)`，复用已有组件导出；不必把替身打进发布包。例如入口引入项目自己的 React、`renderToStaticMarkup` 及本地 `makeProps` 后，可返回：

```js
return {
  login: ({ state, dark }) => renderToStaticMarkup(
    h(React.Fragment, null, h(client.Styles), h(client.Login, makeProps(state, dark)))
  ),
}
```

按实际组件改名和状态；多页用 `pages` 展开 `{type, path, label, width, note, render(client,dark,query)}`，每个路径唯一，以 `/` 开始、`.html` 结束。构建脚本、源码目录、语言包监听可用 `build`、`source`、`extraWatch` 指定。入口、路由表和引擎有变化要重启预览；普通组件保存则重建并整页刷新。主题只提供最小替身，按实际 token 扩充。禁止使用真实聊天、凭证、登录请求或写入宿主状态。

**逐面验收。** 先比对 Host 输出和页面读取字段，再查 HTML 中的真实文案与数值，不只看 200。登录检查错误、验证码和空态是否不同；侧栏用 320/390 宽及不同连接状态；主面板逐页对照空态与有数据状态，报告与跟踪项用一致 ID，未执行查询时不计搜索结果态；插件设置区分未登录、已登录、游客；工具卡使用实际语言包和折叠状态替身。切换主题后检查文字对比度、滚动和截断。给源码加一个临时可见标记，确认 `/__version` 递增且页面出现标记，恢复后再确认消失。失败看终端与 `failure`，不能将旧页面作为成功证据。

**批量截图。** 停止同端口服务，运行 `node scripts/preview-dev-server.mjs --shots`，完成自动退出；按推荐宽度和双主题输出到 `.preview/<时间戳>/`，仅截图时停用动画。可设 `CHROME_PATH` 指定可信 Chrome 或 Chromium headless shell 可执行文件；`PREVIEW_FILTER` 按 URL 子串筛选，如 `toolcard`。截图和用户数据不入库。最后在原 GUI 验证真实槽位、点击、焦点、重连和权限；将这些结果与 SSR 报告分列。

依据：本节随附引擎的 `preview`、`dashboard`、`loadClient`，适配入口的 `definitions`、`adapters`；微信案例 `plugin/scripts/preview-dev-server.mjs` 中的 `loginPage`、`railGate`、`makeStubApp` 和 `toolCardPage`。
