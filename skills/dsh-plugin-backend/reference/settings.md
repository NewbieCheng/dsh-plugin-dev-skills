# 插件设置：Config、DSH 设置、插件管理和业务偏好

> ✅ 证据：2026-12-07 `host/Service listService {service:"settings"}`、`host/Event listEvents {event:"settings/document-updated"}`、`host/Config listConfigs` 和 `client/Slots` 精查 `plugins.bundle.config` / `plugins.row.config` / `sidebar`。目标宿主重新查。

## 1. 选数据源，再选 UI

| 需求 | 数据源 | UI |
|---|---|---|
| 安装级的少量开关、枚举、端点 | 导出 Host `Config`（Schemastery），检查目标 entry 的 schema 是否可投影 | 默认自动表单 / 插件详情；无需写一个 Client 面板 |
| DSH 设置里一条偏好 | 用同一 Host 偏好或当前允许的 Config 操作 | `settings.general.item`（list） |
| DSH 设置里完整一页 | Host `Config`、Host 偏好或业务存储，随实际语义 | `settings.section`（list）；`settings.section.icon` 用相同 `id` |
| 插件管理的包级设置 | 插件自身的 settings adapter，不向其他包派发 | `plugins.bundle.config`，key 是自己的完整包名，只在 `view:'page'` |
| 插件管理的单行设置 | 能用 owner 提供的 `form` 就用它；检查可选值及当前契约 | `plugins.row.config`，key 为 `<包名>#<bundle patch 中的 row id>`。区分 `view:'summary'` 的一行描述和 `view:'page'` 的保存表单 |
| 每项目/每会话数据或频繁变化状态 | 业务存储或官方服务 | 独立工作台，不把 profile 文档当数据库 |

✅ 0.3.0-rc.1 `client/Slots.listSubTree` 未列出旧插件设置标签槽；`plugins.tab` 是插件管理页本身的标签。自定义展示页不等于替换自动表单。只在确实为同一实例提供完整替代并验证恢复时，用 `ctx.effect(() => ctx.settings.configure({ auto: false }), 'my-plugin: settings policy')` 持有策略；确认注入 `settings`（或取可选依赖）。`auto:false` 不删除 schema、已存数据或其他插件的表单。

## 2. Config 提交契约

- `host/Config` 先查目录，再按返回的 Loader entry `id` 查询；包已加载与 `Config` 状态 `absent` 可以同时成立。不要从 Client UI 判断 Host schema 是否投影。
- `describe({redactSecrets:true})` 是为需要脱敏的查询选择；不把完整 Host describe 结果直接转给浏览器。权限、可见字段与所属 entry 必须明确校验。
- `update(ns, patch, expectedRevision?)` 合并可编辑字段；`replace(ns, section, expectedRevision?)` 重置 live 字段后应用；`mutate(ns, ops, expectedRevision?)` 适合按路径改动，不重述脱敏秘密。`ns` 用 describe 返回的命名空间，不能拿包名/row id 猜。客户端携带 snapshot revision，遇冲突重读并展示差异，不自动用旧表单覆盖。
- `settings/document-updated` 是 `(ns, revision)` 失效通知；读最新状态，不假设收到的是配置快照或 Host 已整体重启。业务偏好另用插件存储与已核实的 RPC/路由，不直接写用户 patch 文件。别把凭据当普通表单字段回显。

## 3. 两个入口共用一次状态变更

案例：No996 Studio `src/studio/studio-entry.js:241–256` 在 DSH 设置和自身 bundle 详情挂同一视图。通用化时，用薄适配器注入容器 props（自动 `form` 和自有后端模型是不同输入），复用字段布局/保存逻辑/状态。保证任一入口保存，另一处重入时读 Host 权威值；测试未保存、冲突、加载失败、停用恢复及插件不在目标 profile 的降级。发布设置说明须讲清「立即生效」和「重启后应用」各是哪一种。
