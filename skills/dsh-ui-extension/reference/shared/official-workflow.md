<!-- GENERATED from shared/ by scripts/sync-shared.mjs — edit the source, not this copy. -->

# DSH 官方插件开发路线：从页面点选到可回退的安装包

先加载运行安装自带的 `dsh-doc`（若有），用 [inspect 操作](inspect-usage.md) 查目标实例。下面链接指向 DeepSeek 官方 master，用于导航，不保证与安装版本相同。冲突时以目标运行时、同版包文档和源码为准；接口不存在就注明如何验证，不靠猜测补齐。以下操作顺序是团队规范，不是 DSH 对所有插件的强制选型。

## 官方文档建议阅读顺序

首次开发按序走一遍；局部修改按问题跳读，不要求每轮下载所有文档。

| 顺序与官方原文 | 读完要做的决定 |
|---|---|
| 1. [官方中文 README](https://github.com/deepseek-ai/deepseek-harness/blob/master/README.zh.md) | 是桌面安装版、Web 运行版还是源码检出？记录目标 GUI、profile、Host 版本，另记 CLI 和插件实际加载版本。 |
| 2. [编写第一个插件](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/develop/basic/index.zh.md) | 区分教学用临时 patch 与持久 bundle。先验证一个入口、一个动作和一次卸载。 |
| 3. [官方开发者工具](https://github.com/deepseek-ai/deepseek-harness/tree/master/packages/experimental/inspector-profile) | 要查位置、请求、会话记录还是耗时？按下节选工具；仅做静态分析不必启用。 |
| 4. [Web 客户端架构](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/subsystems/web-client.zh.md) | 确认模块加载、React 插槽、会话状态、Host 通信的责任边界。 |
| 5. [官方开发与构建指南](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/development.zh.md) | 找到实际构建入口、监听范围、产物与目标加载路径。不要照搬 monorepo 命令到独立包。 |
| 6. [插件发布规范](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/develop/basic/publish.zh.md) | 核对兼容范围、依赖共享、分发清单和安装方式；先试装再发布。 |

## 开启和使用官方工具

✅ 入口依据：上表第 3 项及 DSH 0.3.0-rc.1 随包 `@deepseek-ai/dsh-experimental-inspector-profile/README.md:27–33`。这是可选 Web 界面功能，不保证所有客户端都提供。

- 先说明风险：启用会启动本地调试后端并捕获未脱敏的 Host fetch，可能包含密钥或正文。仅经授权在可信本机使用，优先测试账号和合成数据；不要上传原始抓包、Props 或日志。结束后恢复此次临时改变的设置。
- 入口：插件 → 实验性插件 → 同行右侧「更多」→ 开发者工具。按界面提示重载，返回实际业务页，按 `Ctrl+Shift+.`（macOS `Cmd+Shift+.`，英文句号）开关底部面板。找不到时先查版本、启用结果、目标窗口和焦点；别为定位问题自动安装别的插件。
- **位置**：[Slot Inspector](https://github.com/deepseek-ai/deepseek-harness/tree/master/packages/experimental/client-ui-slot-inspector) → Slots → 检查模式 → 悬停 → 单击；Esc 取消。看 Properties 中声明者、注册包、是否生效、实例、可见的 React 参数。选中行可能高亮多个实例，改前锁定具体实例。无实例先打开所属页面。依据同版 `@deepseek-ai/dsh-client-ui-slot-inspector/README.md:27–34`。
- **运行**：[NodeJS Inspector](https://github.com/deepseek-ai/deepseek-harness/tree/master/packages/experimental/inspector) 看 Host 调试上下文和请求；[Session Inspector](https://github.com/deepseek-ai/deepseek-harness/tree/master/packages/experimental/session-inspector) 从侧栏查看会话记录；[Statistics](https://github.com/deepseek-ai/deepseek-harness/tree/master/packages/experimental/client-ui-stats) 比较轮次、步骤、缓存及工具成本。统计不能代替调用链或 CPU 性能证据。
- **没有面板**：仍可只读查询 `cordis_inspect {}`，再查 `host/Runtime.getVersion`、`client/Slots.listSubTree`（传实际 root）或目标 Host 契约。声明存在不等于页面已显示。无连接时报告静态证据和待用户验证动作。

## 一次改动的标准流程

1. 写一句验收条件：谁在什么状态下点哪里、看到什么、哪些行为必须保持。先核对工作区、安装来源和版本，避免改 A 看 B。只问操作方法就停在说明，不改配置。
2. 选最小路径：纯视觉只改 Client；涉及持久化、授权或外部调用，先定义 Host 输入、返回、错误、取消和数据归属。分别记录 UI 入口与实际执行者。
3. 新插件在工作区做最小包；先查清清单、语法、类型、测试及构建结果。经授权用插件管理器「添加插件」选本地包目录，或使用可用的 `plugin_manager` 安装；不直接写 profile。检查 `application` 和 `warnings` 并按提示操作。首个预览看真实宿主，已有插件先复现，不重复安装。依据同版 `dsh-doc/references/plugin-development.md:15–22`。
4. 小步改动，验证实际加载：见 [Client Modules](https://github.com/deepseek-ai/deepseek-harness/tree/master/packages/client/modules)、[Client HMR](https://github.com/deepseek-ai/deepseek-harness/tree/master/packages/client/hmr) 和 [CLI 参考](https://github.com/deepseek-ai/deepseek-harness/blob/master/apps/cli/reference/README.zh.md)。源码仓库根 `pnpm run dev:web` 会启动服务；已有匹配服务时可用 `pnpm run dev:web --no-serve` 只监听。未经要求不另起替代服务。独立包先看自身 scripts；确认对应检出监听了该包、产物被当前实例消费、原窗口的改动可见，才可称热更新成功。否则重建并按实际加载方式刷新或重新加载；Host、清单和 Web 壳另验。不能承诺组件状态不丢失。
5. 在原窗口复测成功、失败、切会话和停用恢复。先检查是否允许改动当前 profile，无法实测则列出未验项。用 [验收清单](acceptance.md) 留下可重复操作和结果。
6. 发布前检查 `engines.dsh`（含预发布版本）、peer 与开发依赖、patch、exports、locale、图标、详情和实际包内容。确认不带凭据、测试数据、开发探针与调试入口。用干净测试环境试装分发包，验证启停和上版回退；安装、推送、发布分别授权。

交接模板：`目标与版本 → 点选的槽/业务动作 → 修改的源组件或服务 → 构建与加载证据 → 原窗口复验 → 未验项与回退办法`。只交付能复现的结论，不把安装成功当成交互通过。
