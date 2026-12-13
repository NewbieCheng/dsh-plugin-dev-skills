# Host 服务：先查目录，再查精确契约

> ✅ 以 2026-12-07 的 0.2.2-rc.5 为历史参考，0.3.0-rc.1 变动见[兼容记录](compat.md)。列表不是完整枚举，换 profile 后重新查询。不要把当前 profile 的服务数量写进插件设计。

1. `cordis_inspect {}`：确认 `host/Service` 在当前会话可用。
2. `cordis_inspect {query:{platform:"host",provider:"Service",method:"listService",input:{}}}`：读目录，选精确 key。
3. 同一方法传 `input:{service:"<key>"}`：读 access、methods、referencedTypes，确认返回值、错误和清理。事件用 `host/Event` 精查 mode 与参数；配置用 `host/Config` 精查实际 Loader entry。

| 能力 | 查谁 | 已核实重点 |
|---|---|---|
| 浏览器认证与 Peer | `connection` | 0.3.0-rc.1：`admit(request)` 返回 `{peer}` 或 `{rejection}`。另有 `rpc` 与 `fetch` 的注册载体；客户端是否能接入须另查。 |
| 部署自己的 HTTP 路由 | `webServer` | `register(route)` 返回清理；同 `(kind,path)` 冲突。精确与前缀路由可组合，不抢 fallback。`tapIndex` 不是常规 UI 插槽。 |
| Config 投影/写入策略 | `settings` | `describe(options?)`、`update(ns, patch, expectedRevision?)`、`replace`、`mutate`、`configure({auto})`。跨远程边界必须脱敏，策略调用持有 disposer。 |
| 官方会话 | `sessionController` | `list`/`search`、`events`、`follow`、`prompt`、`cancel`、`selectModel`、`projections`。传输层的 `@Remote` 不表示任意调用方都获授权。 |

模型目录走 `modelController.catalog()`，不是读取会话（见[原生会话](native-session.md)）。其他能力按任务读 [存储](storage.md)、[RPC](typert.md)、[预设](preset-isolation.md)、[会话工件](session-data.md)；旧版本的调用样例只能作线索。硬依赖放 `inject`；可选能力用 `ctx.get()`，查不到时显式降级。不要通过替换官方 Service 来接入本来能由自己业务模块处理的能力。
