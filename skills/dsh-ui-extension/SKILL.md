---
name: dsh-ui-extension
description: 设计、开发或排查 DeepSeek Harness（DSH）Web/桌面 Client 插件（原 dsh-ui-remix）。覆盖官方开发者工具、Slot Inspector、React/TSX 局部微调。用于普通开发会话、多 Agent 协同开发、原生聊天挂载、子会话成果、开发端口、小手元素定位、HMR、创作工作台、侧栏与搜索、输入框按钮、模式切换、会话同步、嵌入式 iframe、空白页、布局跳动、主题、设置与插件详情。Host 动作配合 dsh-plugin-backend。
---

# DSH UI 扩展

先用 `cordis_inspect {}` 发现 provider，再查目标 GUI 的 `client/Slots`、必要的 Client Service 和 Theme；CLI 版本与 live profile 分别记。只读 inspect 不是业务 API；快照、源码案例和真机交互证据不能互相代替。

跨版本先用 `host/Runtime.getVersion` 确认运行版，按[升级核对](reference/compat.md)区分旧快照与当前契约。

## 按任务读取本地手册

- 首次开发、临时加载、依赖、配置覆盖或发布 → [插件从零到交付](reference/shared/package-playbook.md)。
- 空白页、组件职责、远程动作、切会话和重连 → [Web 客户端手册](reference/shared/client-playbook.md)。
- 构建、HMR 或源码改了没生效 → [构建与复验](reference/shared/build-playbook.md)。插件样式调试、全表面预览、批量截图 → [预览工作流与模板](reference/build-client.md#preview-workflow)。按登录、主面板、侧栏、插件设置、工具卡分类；宿主原生页单列，组件预览不是 GUI HMR。

常规开发不必逐篇访问 GitHub。新建、调试或发布先按[官方开发路线与工具](reference/shared/official-workflow.md)选步骤。点选或微调先读[定位与局部修改](reference/native-surface.md)，区分插槽、业务组件和作品元素；先在真实宿主验证最小入口。

## 先画用户操作，再选组件

- 新会话接手或多人分工先读[独立开发与交接](reference/shared/parallel-development.md)；原生对话挂载、子会话联动、开发台和定位先读[双入口与元素定位](reference/native-surface.md)。无需开启产品创作模式。

- 确认目标在 DSH 原生页、插件面板还是子应用。区分「切换视图」「选择会话」「提交操作」；一个按钮只做它承诺的事。不要为刷新 UI 创建会话、重挂 iframe 或改写历史。
- 模式按钮、创作工作台、跨会话晚回包、启动白屏：先读[交互与状态配方](reference/interaction-flow.md)。优先复用当前槽提供的状态选择器，插件只保留草稿、焦点和未确认交互；业务真值归 Host。
- 先按需查目标子树，位置不明或涉及替换再查全树。没有合适槽就优先自有入口，不默认扫描、遮盖或搬运原生节点。

## 选扩展方式

| 任务 | 默认方案 | 读哪里 |
|---|---|---|
| 精确定位按钮、现有列表、输入区、消息、右栏 | 找 owner 和 props，选最小公开槽 | [元素地图](reference/elements.md)、[按区导航](reference/slots.by-area.md)、[生成表](reference/slots.generated.md) |
| 左边新增区、调整区切换、原生搜索、账号齿轮和诊断 | 首选独立面板或追加按钮；没有独立搜索槽就不要冒充有 | [侧栏和搜索](reference/sidebar-and-search.md) |
| 采用嵌入或沉浸、切页保活、外部 iframe/WebView | 先决定谁拥有导航、焦点、草稿、生命周期，区分三种接入 | [工作台集成](reference/workbench-integration.md) |
| 通用设置新一行、设置独立页、插件详情 | 选对应落座点，复用业务状态，不复制配置 | [设置区域](reference/slots.by-area.md#6-设置)、[配方](reference/recipes.md)；Host 契约加载 `dsh-plugin-backend` |
| 紧凑账号行、搜索展开、主题或样式插入 | 局部样式 + 语义 token，iframe 主题用明确契约 | [视觉配方](reference/visual-recipes.md)、[主题](reference/theming.md) |
| 官方无 slot/service，且位置非做不可 | 版本受限、默认关闭、可逆的 DOM 适配；失败不影响原生 | [DOM 锚点](reference/dom-anchors.md) |

## 四条底线

1. 不改 DSH 本体、已生成的 bundle 或第三方发布产物。自己的壳/上游 fork 有源码时，从源码改，固定版本、重放补丁再构建。
2. **能加就不换**。新 `list` id 才是追加；`keyed` 需要 owner 实际派发并且当前未占的 key。`single` 检查 occupants，明确替换才考虑 priority；`hoc` 保留 children；`chain` 是选择，不是并排。Factory 只能按其使用契约消费，不是落座点。
3. 已占的位置默认不抢。明确替换时查被遮蔽的功能和子树，提供默认关闭、失败跳过和实时恢复；关闭、离开区域或卸载时释放注册、节点、监听、定时器和样式。不修改用户原生工作区/会话数据来伪造 UI。
4. 用户能看到的完成以目标 GUI 证据为准。不用 CSS 遮住权限和错误，不把新起的页面当成旧 GUI 已更新。

## 从零开工

1. 用 `Slots.listSubTree` 定位；用 `{root:"实际槽"}` 查 `selected` 中的 kind、scope、owner props、occupants、key domain。`root` scope 不代表始终被渲染；owner 没挂载，子槽就不在。对照 [inspect 用法](reference/shared/inspect-usage.md) 与 [冲突矩阵](reference/shared/conflict-matrix.md)。
2. 正式插件从 [Client 骨架](assets/skeleton/README.md) 起步，换唯一包名/标识，使用 [静态 Client 构建](reference/build-client.md)。动态包仅在目标宿主实际可用时采用，按其 Builtin/Guard 约束写，别把动态样式机制当静态服务。
3. 第一轮只加一个面板或按钮。组件使用宿主公开 props，依赖在注册的 `inject` 注入；注册用 `ctx.slots.inject` 等声明，返回 disposer。面板的导航 `id` 与主区 `key` 一致。按实际需要再加样式、设置与 Host 通道。
4. 静态 Client 改完构建并刷新原 GUI；只有相关 watcher 已确认重建才依赖 HMR；重启/安装按 [兼容矩阵](reference/compat.md)。
5. 按 [验收](reference/shared/acceptance.md) 验开关恢复、窄屏、亮暗、键盘/焦点、多次启用、切区/切会话。报告版本、落座点、替换范围、证据及未验事项。
