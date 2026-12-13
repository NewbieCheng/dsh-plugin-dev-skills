# 原生团队、子会话和批量业务

## 事实边界

✅ DSH 0.3.0-rc.1，2026-12-13：运行中 `host/Service.listService` 输入 `{"service":"agentTeams"}`；安装版 `@deepseek-ai/dsh-cordis-host-runner/lib/index.js:1208–1300,10023–10241` 的服务描述。下列为该版契约摘要，不是目标预设实测。实施前再查 `subagents` 与 `agentTeams` 的完整参数、资源权限和 provider 能力，不把 Host 方法自动暴露给 Client。

- `agentTeams.isEnabled` 读调用者所属树的选择；`setEnabled` 要求真实活跃根 Agent。切换关闭不会停止已有子 Agent 或删除任务。选择可能在落盘前已生效，失败先核对，不靠本地开关推定最终状态。
- `createTask` 新建未领取任务；`getTask` 可读删除标记，`listTasks` 不列已删项；`updateTask` 以 `expectedRevision` 做授权状态迁移。`blockedBy` 表示依赖，`writeScopes` 是提示不是锁。`TEAM_TASK_PERSISTENCE_UNCONFIRMED` 先回读，不能盲目重复创建。
- `subagents.capacityOf`、`getProvider`、`startActivation`、`listDescendants` 用于容量、提供方、启动与树发现；`sendMessage` 是成员间通信，用户续聊、停止与选模分别核实 `prompt`、`interruptByUser`、`selectModelByUser` 的远程授权。真实调用者不可用客户端拼出的 id 对象代替。

## 建议做法（非宿主 API）

1. 根会话和共享板按 `(leadSessionId, taskId)` 寻址；直接父级、根、子会话、执行尝试、作品分支和修订分别存。批次描述交付内容，不是团队开关。单作品可有多执行者，单执行者也可完成多项。不要另建聊天历史或复制权威任务板。
2. 先确权和校验阶段，确认计划、目标和费用，再存意图、按容量派发、登记真实 childId、回读成果。无回执只核对，不自动重发；旧尝试晚到不能覆盖新修订。任务完成、Agent 停止、业务验收、最终文件交付分别举证。关闭 UI 不等于停止执行。
3. 每次操作取父权限、角色、工具、目标范围与预算的交集。多人写入先提交独立候选，按基线修订合并；锁冲突返回当前版本。若任意文件工具可绕开策略，在受限工作目录和执行边界验证前不开放并行写主线。
4. 原生工作台可复用内核模块或受限本地服务，不等于删除引擎。先清点动态资源、预览、保存、导出与许可；退役旧入口要有替代测试。固定版本和资源摘要；联网安装后离线使用与空缓存断网安装分开测。不要让开发端口、映射或授权凭据进入生产包。

⛔ 待验证：普通子 Agent 不一定就是同一团队成员。临时根＋模拟模型，用目标预设验证两成员看到同板、同时认领仅一个成功、关开关后存量任务可核对、非法操作拒绝、重启不重复派发。缺成员能力时标记仅支持普通委派，不能包装为团队。参见[会话](native-session.md)和[原生复用](runtime-first.md)。
