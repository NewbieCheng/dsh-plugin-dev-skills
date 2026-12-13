# UI 兼容、生效与升级

最近采集见 [生成表](slots.generated.md)；它描述当前 GUI 的公开拓扑，不保证各 profile 的 occupant 与交互相同。声明者/props/占位在目标机器精查，旧源码不是活契约。

| 改动层 | 生效步骤 | 判断 |
|---|---|---|
| 静态 Client 源码或打包 CSS | 构建模块 → 目标 GUI 刷新/按要求重载 | 页面实际加载的 bundle/行为更新；只有同一 checkout 的 watcher 重建并推送已确认时才依赖 HMR |
| Host ESM | 按安装方式重载；模块缓存或收到 `restart-required` 时保存工作、完整重启 | Host 版本/路径/日志和功能一致；不要把 `touch` 当通用 HMR 契约 |
| bundle manifest / Loader patch | 应用配置或重新安装，再按宿主提示重启 | 目标 profile 真实配置及插件层已应用 |
| 插件自有或上游固定版本 iframe | 构建目标壳；检查版本和资源清单后刷新 frame | 没有手改生成产物；上游升级从干净固定版重放 |
| DSH Web shell / plain packages | 这不是插件改造；维护宿主时需重建受影响产物，验证原 GUI | 新起一个 Vite/CLI 服务不会更新现有桌面 |

## 0.3.0-rc.1 现场差异（2026-12-13）

✅ `host/Runtime.getVersion` 和 `client/Slots.listSubTree` 全树与 2026-12-07 存档比较。只说明这两个环境的差异，不把 profile 差异认定为所有部署的删除。

- 模型选择器仍是 `conversation.input.model` 单占。追加菜单项查 `conversation.input.model.options`；详情页查 `conversation.input.model.pane` 的 key 和派发者；空输入提示用 `conversation.input.placeholder` 的 `select`，不要覆盖输入框。会话模型与全局目录分开读。
- `sidebar.panellist.trailing` 是面板行尾的非交互内容，不是任意按钮。通用设置可用 `settings.general.group` 或现有分组的 `.item`，默认组兼容 `settings.general.item`。未看到旧 `settings.plugins.tab` 和 `conversation.session.header.actions.subagent.footer`；精查 `plugins.tab`、`conversation.session.panel.section` 的用途再决定迁移，不能直接改名替换。
- 工作台启动、列表加载、模型菜单分开验收：任一成功不证明另两条成功。桌面壳转发请求时携带私有凭据、移除原 Origin（桌面 `lib/main.js:21472–21499`）。前端不要读取凭据、伪造身份或根据 400 切到未授权端口。核查 Host 登录与权限、取消超时、响应格式及渲染异常；保留上次成功列表，给出重试和脱敏错误码。

## 升级核对

1. 记录 `dsh --version`、安装来源、profile 与目标 GUI；`cordis_inspect {}` → 全树/精查与 Service、Theme，对比真实打包的 API。
2. 检查 slot 是否由预期 owner 挂载，`ctx.slots.inject` 依其实际契约等声明；没有该能力时保留原生并隐藏/替换自有入口。方法存在不证明参数语义不变。
3. 技能仓维护者按仓库 README 重新生成完整树、同步共享文档、跑校验。不要把只查单槽的 JSON 填成全树；未取得完整捕获则不能改写基线。
4. 临时 profile 复验开→关、亮暗、窄屏、私有锚点、设置、搜寻、键盘焦点和面板切换。分别记录「构建」「安装」「目标 GUI 交互」结果。

给 `engines.dsh` 使用实际测试过的版本范围，包含合适的预发布边界；不要复制骨架范围当兼容性证明。用户必须能退回原生；不支持时给一次清楚的诊断，而不是静默抢优先级。
