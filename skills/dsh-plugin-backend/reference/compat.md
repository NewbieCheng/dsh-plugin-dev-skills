# Host 版本差异、公用契约与发版闸门

## 0.3.0-rc.1：运行中 Host，2026-12-13

✅ `host/Runtime.getVersion`，下表路径均相对安装目录的 `@deepseek-ai`。按能力检测，不凭版本字符串改授权。

| 旧假设 | 实测契约与迁移 | 安装源码 |
|---|---|---|
| `connection.requestRejection` 或固定 `browserPeer.id` 就能判断登录 | 默认 WebServer 先认证，再交给 `handler(req,res,peer)`；没有已认证 Peer 的载体查 `connection.admit`。`browserPeer` 只表示进程内主体；不要在已登录请求上重复认证。 | `dsh-host-webserver/lib/index.js:493–509`，`dsh-client-connection/lib/index.js:379–422`，`host/Service.listService` 的 `connection` |
| 所有 owner 都是浏览器，或都能查到设备 | 桌面凭据由专用验证器核验，对应独立 owner；浏览器按登录建立 Peer，API 也能有 owner。设备信息不替代认证，且不能要求桌面一定绑定设备。按[路由](routes-auth.md)划分权限。 | `dsh-host-authentication-desktop/lib/index.js:14–30`，`dsh-host-authentication-token/lib/index.js:704–720,784,1120–1124,1158–1166` |
| `sessionController.modelCatalog()` | 见[模型选择](native-session.md)：全局目录与会话级选择分开。目录失败、无可用模型和列表读取失败分开诊断。 | `dsh-api-settings-controller/lib/index.js:376`，`dsh-api-session-controller/lib/index.js:3787` |
| 收到 400 说明请求体错 | 宿主分派未捕获异常且未发响应头也会产生空 400。先看 Host 异常与路由签名；401/403 不绕过，503 区分认证不可用和上游未就绪。 | `dsh-host-webserver/lib/index.js:501–526` |

## 历史版本对照：CLI 0.2.2-rc.5，Host 采集 2026-12-07

`dsh --version` 只证明 CLI 版本；记录当前运行 Host/profile 的检查结果。下面的「公用优先」是推荐实现，不表示永久兼容。旧版证据来自仓库记录的 0.2.1-rc.2 源码及 0.2.2-rc.3 inspect，未重跑旧二进制。未证实签名变化不标「新版才有」。

| 契约 | 旧版证据 | rc.5 现查结果 | 选型 |
|---|---|---|---|
| `webServer.register` + disposer，`connection.requestRejection` | rc.2 源码 / rc.3 记录 | 仍可精查；URL 路由重名拒绝 | **公用优先**：命名独立路由 + 认证 + effect。涉及 Peer/资源仍另查。 |
| `connection.admit`、`connection.fetch` / `.rpc` | `admit` 有旧版源码证据；后两项没有本轮旧版对照 | admission 精确返回 `{peer}` 或 `{rejection}`；本机目录也暴露 Fetch/RPC | 不假设载体跨版本共有；新载体放可选 adapter，核心业务逻辑不依赖它。 |
| Config 与 `settings.configure` | 旧源码记录有自动表单策略 | 现查为每实例策略，返回 disposer；`describe/update/replace/mutate` 带校验/修订契约；更新事件为失效通知 | **公用优先**：能投影就用自动表单；新增表单动作时核对 revision、脱敏与真实 schema。 |
| `sessionController` 原生会话 | rc.3 记录有 `create/prompt/follow/cancel/modelCatalog/projections` | 同名可查，但看精确参数和帧类型，当前 `follow` 输入没有裸 `cursor` | **核心业务不耦合 wire**：只在 adapter 使用差异字段；必要能力缺失则停用该入口，不切换会话/模型来伪装兼容。 |
| `typert.register` vs 浏览器 Remote | 旧样例观察过 Host 注册；rc.3 未列出 Client `remote` | Host 注册可查，有 `schemas`、`model`、`invocations` 和异步 disposer；目标 GUI 精查 `remote` 返回未 catalogued | **不能把 Host 成功当 Client 已可用**。先打通真实两端；未核实就选已验证路由，不依赖历史 `$mount`。 |
| 日志能力与私有诊断 | 无可比对的旧公共日志目录证据 | `logger` 未被当前 Host inspect catalog 列为 Service | 不写死内部日志/诊断路径或符号，适配已核实 sink，统一插件事件字段。见[日志与排障](diagnostics.md)。 |

证据：`host/Service listService` 精查 `webServer`、`connection`、`sessionController`、`settings`、`typert`、`logger`；`host/Event listEvents` 精查 `settings/document-updated`；`client/Service listService` 精查 `remote`。**已核实**意为契约或源码证据；**观察**不能支撑生产依赖；**待验证**要写清如何复现。

## 如何避免把版本差异扩散到业务层

1. 在目标支持范围的最低版本和当前版本分别检查服务、方法参数、Config 与权限；只在证据相交处选默认通路。Bus/路由/模型等不是所有 profile 都一定有。
2. `ctx.get()` 和方法存在性只是第一关；参照实际签名、测试请求/返回与错误语义，再启用适配器。把适配器集中在 Host 边界，不在 UI/业务层撒版本条件。缺可选能力时日志记一次 `unsupported-host`，无副作用地隐藏或降级入口。
3. 不存在等价回退时，不私接内部 API、补造签名或放松鉴权。确需新能力时提高 `engines.dsh` 最低版本并验证安装拒绝。预发布范围和上界按实际覆盖测试决定，别复制宽泛骨架范围；不要常态使用版本豁免。
4. 验证两个主路径：旧宿主的共用通路；新宿主的共用通路及显式开启的可选路径。至少加缺服务、同名不同语义、错误归属、卸载重载四类 mock；真实版本的证据另记。

## 生效与回退

| 改动 | 做法 | 证据 |
|---|---|---|
| Host 代码/Config | 按安装方式重载；缓存未更新或返回 `restart-required` 时保存工作后完整重启 | 已加载路径、版本、启动/清理日志、Config inspect 和真实行为 |
| Client 代码 | 构建后刷新原 GUI；只在确证 watcher 重建时依赖 HMR | 验实际加载的 bundle 和交互，不只看 mtime |
| patch / 依赖升级 | 应用实际组合层，按需要重新安装/重启 | `--dump-config`、profile 的真实包来源与 Loader entry |
| 插件自有存储 | 迁移要有备份/幂等、失败保留旧数据 | 临时目录验失败恢复；不手改 DSH 原生工件 |
| 插件不可用 | 用户可禁用或退回已验证版本 | 官方界面恢复，业务凭据、项目与历史不被动迁移 |
