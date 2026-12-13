# Host 路由、认证授权与流式响应

> ✅ 0.3.0-rc.1 证据见[版本对照](compat.md)；旧版参考为 2026-12-07 `host/Service listService {service:"webServer"}` 和 `{service:"connection"}`。发布前按目标部署精查签名、认证和可用载体。`typert` 的历史例子另见 [RPC](typert.md)。

## 1. 选择适合的载体

| 需求 | 契约 |
|---|---|
| 标准 Node HTTP 路由 | `webServer.register({kind, path, handler})`；精确优先于最长前缀。重复 `(kind,path)` 会抛错，不抢官方 fallback。 |
| Host 连接提供的 Fetch 路由 | 当前 `connection.fetch.register(route)` 可注册精确 Fetch 路由（核对 `methods`、`requestBody`、异步 disposer）。是否被目标 carrier/协议转发要实测。 |
| 类型化请求/流式业务能力 | 核对 Host 注册契约、Client 调用契约与实际部署，不因存在 `connection.rpc` 就推断 Client 暴露相同 API。 |

下面示例只返回无业务数据的认证健康探针；有资源/写操作时必须继续鉴权。

```js
export const inject = ['webServer', 'connection']

export function apply(ctx) {
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: '/api/my-plugin/health',
    handler(request, response, peer) {
      const admission = peer ? { peer } : ctx.connection.admit(request)
      if ('rejection' in admission) return response.writeHead(admission.rejection).end()
      if (admission.peer?.principal?.kind !== 'owner' || admission.peer.signal?.aborted) return response.writeHead(403).end()
      if (request.method !== 'GET') return response.writeHead(405, { allow: 'GET' }).end()
      response.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' })
      response.end(JSON.stringify({ ok: true }))
    },
  }), 'my-plugin: health route')
}
```

## 2. 授权顺序

1. **适配载体的认证**。0.3.0-rc.1 的默认受保护路由消费 WebServer 传入的第三参 Peer。旧载体只在已核实的签名上调用 `connection.admit(request)`，拒绝时原样返回 `rejection`。上面骨架策略为仅允许已认证 owner，不等价于“只限浏览器”。如业务限特定载体，另从宿主验证其身份，缺证明则拒绝。`browserPeer.id`、设备记录、交互模式和自定义头都不能单独证明浏览器或桌面来源。
2. **操作与资源授权**。按 Peer 对该操作授权，再核对业务资源、工作区/会话绑定和读写状态。客户端 `Origin`、带前缀的路径、项目 ID、本机地址和自定义 header 都不是授权凭证。`webServer.readResource` 自身不检查 cookie/Host/Origin，调用方必须先准入。
3. **业务输入与边界**。校验方法、结构、大小、时间与目标范围；用白名单控制上游地址，不从请求挑任意目标；固定对外错误并携脱敏关联 ID。本机专用写入可额外加 loopback/同源/自定义头等约束，但不要把它们复制给代理或自定义协议场景。不要用允许所有来源来修 CORS。

## 3. 取消、流式与重载

- 流式准入完成再发响应头。按经过授权的业务地址订阅；丢弃超范围事件，限制积压与连接数量。Node SSE 用响应 `close` 管断开；还要在 Host 停用时主动结束挂住的响应和后台订阅。Fetch/typed streaming 把载体的信号贯穿到实际工作。
- 注册只管理自己的路由，收 disposer；冲突诊断 owner 而不是移除别人的行。查询可重试；写入是否安全重试要由幂等策略决定。断线重连只恢复读状态，不能自动重发 prompt。
- 临时 profile 用 mock 验认证拒绝、错误 Peer/资源、坏输入、异常/慢连接、不重复写、关闭/停用释放。上线还要测反向代理、HTTPS/自定义协议及实际其他插件共存。
