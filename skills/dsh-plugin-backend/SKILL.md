---
name: dsh-plugin-backend
description: 开发、重构或排查 DeepSeek Harness（DSH）Host/Cordis 插件。覆盖官方开发者工具、NodeJS Inspector、会话诊断与发布验证。用于普通开发会话、多 Agent 协同开发、Agent Teams、子会话、批量作业、引擎与资源分发、创作工作台、原生对话与断线续接、Agent 预设、动态工具与 Skill Provider、权限审批、存储、Web/RPC/SSE、ACP、bundle/profile 与停用清理。界面配合 dsh-ui-extension。
---

# DSH 插件后端

先用 `cordis_inspect {}` 发现当前 provider，再查目标 Host 的 Service、Event、Config 与工具契约。无证据不猜服务名、参数、事件或远程权限。前端落座加载 `dsh-ui-extension`；这里决定状态、授权和生命周期。

跨版本先用 `host/Runtime.getVersion` 确认运行版，按[升级核对](reference/compat.md)区分旧快照与当前契约。

## 按任务读取本地手册

- 首次开发、临时加载、依赖、配置覆盖或发布 → [插件从零到交付](reference/shared/package-playbook.md)。
- 空白页、组件职责、远程动作、切会话和重连 → [Web 客户端手册](reference/shared/client-playbook.md)。
- 构建、HMR 或源码改了没生效 → [构建与复验](reference/shared/build-playbook.md)。

常规开发不必逐篇访问 GitHub。新建、调试或发布先按[官方开发路线与工具](reference/shared/official-workflow.md)选步骤。用[诊断流程](reference/diagnostics.md)区分未加载、未授权、执行失败和界面未刷新；未经授权不启用调试捕获。

## 先决定哪些代码不用写

- 新会话接手或多人分工先读[独立开发与交接](reference/shared/parallel-development.md)；业务团队、任务板、子 Agent、批量生产及离线资源先读[团队和业务执行](reference/team-execution.md)。开发不要求开启产品创作模式。

- 从用户动作出发，写清「哪个主体，对哪个资源，改变什么，以哪个事件为准」。只做 UI 就不加 Host；跨端共享一个业务动作，不维护双份状态或备用会话引擎。
- 创作工作台、动态能力或工具选错：先读[原生复用与工具策略](reference/runtime-first.md)。普通对话由 DSH 管，插件管项目归属；用户选择、模型阶段、批量作业和授权分开。不要把某个项目的模式名、工具名前缀或目录规则当 DSH 标准。
- 只支持当前宿主时，不预建旧版适配。删除分支前核实调用点和实际版本范围，不删除用户历史或配置。缺必要契约就明确停用该能力。

## 按任务读参考

| 要做什么 | 首选与证据入口 |
|---|---|
| 新建插件、安装或升级 | [Host 骨架](assets/skeleton-host/README.md)、[Manifest 与 profile 层序](reference/manifest.md)、[生命周期](reference/lifecycle.md)、[兼容](reference/compat.md) |
| 加 Host 服务、模型工具或业务动作 | [服务发现](reference/services.md)；同一业务逻辑服务多个入口，不让工具和 UI 各自写一份 |
| 前端读写、嵌入 bootstrap、HTTP 或实时响应 | [认证与路由](reference/routes-auth.md)、[类型化 RPC](reference/typert.md)、[工作台 Host](reference/workbench-host.md)；只用已验证的客户端载体 |
| 持久偏好、插件详情和 DSH 设置 | [设置](reference/settings.md)、[存储](reference/storage.md)；表单策略、数据源、UI 位置分别决定 |
| 原生对话与跨入口同步 | [原生会话](reference/native-session.md)、[原生数据](reference/session-data.md)；要跨进程协议互操作才考虑 [ACP](reference/acp.md) |
| 工作台专用 Agent、技能/权限隔离 | [预设隔离](reference/preset-isolation.md)；技能引用不授予权限 |
| 跨版本兼容或排查故障 | 先选[公用契约与版本对照](reference/compat.md)；用[日志与排障](reference/diagnostics.md)关联 GUI、Host、上游和会话 |

## 底线

- 模块顶层不启动 IO；硬依赖才声明 `inject`，可选服务查 `ctx.get()` 并明确降级。Host/Client 各自持有其 effect，停用能释放路由、连接、监听、计时器与子进程。注册部分失败不能留下半套资源。
- 认证、Peer/操作授权、业务资源归属、参数校验分别处理。浏览器 ID、iframe、loopback、自定义头和 RPC 不是业务授权。密钥留在 Host，日志不记密钥、完整正文和不必要的路径。
- 按业务地址绑定明确的 DSH 会话，不找「最近一条」兜底；每次读写复核范围。会话原生数据通过官方服务访问，不直接改工件。切 UI 区不复制、归档、删除或迁移会话。
- 文件、构建、运行、推送和发布是不同证据；不拿 mock 或 mtime 证明目标 GUI 已加载。

## 从零开工

1. 记 `dsh --version`，查 [inspect](reference/shared/inspect-usage.md)；区分「业务能力」「运行位置（Host 或 Agent preset）」「传输（RPC、HTTP/SSE）」。先按权限和数据寿命画清边界，不默认加代理或子进程。
2. 使用最小骨架改包名、行 ID、版本范围和命名空间。用支持版本已验证的共同接口做一条有界只读能力，连同结构化启动/停用日志跑假宿主；编好所需 Client 产物后再装到临时 profile。显式核对生效的组合层和 Config，不把 profile patch 当数据库。参见 [冲突矩阵](reference/shared/conflict-matrix.md)。
3. 接受一个受控写入，用同一个业务模块给 UI/工具调用；设置保存处理 revision 和实际生效值。保留/暂停/停止、取消请求和业务完成是不同状态。原生对话先做 snapshot/事件，再接临时流投影与重连，不静默重发。
4. 参照 [测试与发布](reference/testing.md) 跑 mock、临时 HOME、授权失败/隔离/重复请求/卸载；不默认打真实模型。按 [验收](reference/shared/acceptance.md) 验实际运行版本、回退和日志。安装、重启或发布按用户授权分别执行。
