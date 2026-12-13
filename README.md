# DSH Plugin Dev Skills · DeepSeek Harness 插件开发技能

[GitHub 仓库](https://github.com/NewbieCheng/dsh-plugin-dev-skills) · 后端、前端与工程实践

> 两套可直接安装的 DSH skill：**改界面** 和 **写后端**。
> 不绑定具体插件；给任何在 DSH 上做扩展的人或 AI 用。
> 最近采集：DSH Host **0.3.0-rc.1** 与当前 GUI 的 live inspect；数量及区域见[生成表](skills/dsh-ui-extension/reference/slots.generated.md)，证据边界见[兼容记录](COMPAT.md)。
>
> 从 [OpenFilm 工作台案例](docs/CASE-openfilm-workbench.md) 学习嵌入与沉浸、工作区搜索、账号/齿轮/诊断和双设置入口。文件拖放问题见[拖放分层排查](docs/CASE-drop-refused.md)。

常规开发可离线查阅：[首个插件与发布](shared/package-playbook.md) · [Web 客户端](shared/client-playbook.md) · [构建与热更](shared/build-playbook.md)。两套 Skill 均内置完整手册。另见 [官方六篇文档与实操流程](shared/official-workflow.md)：开发者工具在哪里、怎样点选插槽、如何区分热更新与重启、发布前验证什么。

## 两套 skill

| skill | 覆盖 | 什么时候用 |
|---|---|---|
| [`dsh-ui-extension`](skills/dsh-ui-extension/SKILL.md) | 插槽选择、元素能力地图、替换与回退、DOM 兜底、主题 token、客户端构建 | “把 DSH 某个位置换成我的组件”“加按钮/面板/设置页”“改主题”“嵌进我的壳” |
| [`dsh-plugin-backend`](skills/dsh-plugin-backend/SKILL.md) | bundle/profile、生命周期、Host 服务、认证授权、RPC、设置与存储、原生会话、跨版本公用契约与关联日志 | “给插件加后端”“接自己的服务/模型”“存插件数据”“发成可安装包” |

两者共享一份 `shared/`（inspect 用法、冲突矩阵、验收），由脚本生成到各自 `reference/shared/`，保证单独安装也自足。

## 让 AI 从一条完整的用户操作开始

1. [后端复用指南](skills/dsh-plugin-backend/reference/runtime-first.md)：确认谁能对哪个资源做什么。原生会话、工具调用、技能和存储优先交给 DSH；插件只写业务差异。
2. [前端交互指南](skills/dsh-ui-extension/reference/interaction-flow.md)：找公开插槽和状态来源，分离选择、导航与提交，处理异步串会话、布局跳动、重复挂载和白屏。
3. [集中验收与交接模板](shared/acceptance.md)：用假宿主复现失败路径，按范围确认构建、加载与实际交互，不把文件写入当成功上线。

示例请求：`用 dsh-plugin-backend 和 dsh-ui-extension 为创作工作台增加会话级选择器。先列出能直接复用的运行时契约；切换不得新建会话或触发发送。用延迟回包、取消和重复挂载验证。`

## 安装

```sh
node scripts/install-skills.mjs --force                 # 暂存校验，备份后替换两套 skill
node scripts/install-skills.mjs --force --remove-legacy  # 同时删掉旧名字（dsh-ui-remix / dsh-backend-bridge）
```

装到 `$DSH_HOME/skills/<name>/`（默认 `~/.dsh/skills`）。安装器复制完整目录，原版备份在 `$DSH_HOME/skill-backups/`。在下一次技能目录读取时确认两项可用；当前已注入对话的旧文本不会被追溯替换。

## 维护

先将 host/Runtime.getVersion 返回的运行版本设为 DSH_RUNTIME_VERSION，不要把 CLI 版本当桌面版本。

```sh
node scripts/extract-slots.mjs --from-inspect slots.tree.json --version "$DSH_RUNTIME_VERSION"
node scripts/sync-shared.mjs          # shared/ → 各 skill
node scripts/verify-skills.mjs        # 死链、未知槽、Factory 误用、禁用词、行数上限
node scripts/extract-slots.mjs --check # 检查快照和生成文档；不代表实时树已核对
node --test tests/*.test.mjs skills/dsh-plugin-backend/assets/skeleton-host/tests/*.test.mjs
```

- 事实写进 `reference/`，`SKILL.md` 只放决策（≤320 行）；
- 每条断言标来源：`✅ 源码` / `🟡 真机` / `⛔ 待验证`；
- 待验证项集中在 [`COMPAT.md`](COMPAT.md) §3，不要在正文里假装确定；
- 升级 DSH：重生成 → 看 diff → 改文档 → 真机回归。

## 目录

```
.
├─ README.md  AGENTS.md  COMPAT.md
├─ shared/                     # 单一事实源（生成到两个 skill）
│  ├─ inspect-usage.md
│  ├─ conflict-matrix.md
│  └─ acceptance.md
├─ skills/
│  ├─ dsh-ui-extension/{SKILL.md, reference/*, assets/skeleton}
│  └─ dsh-plugin-backend/{SKILL.md, reference/*, assets/skeleton-host}
├─ scripts/{extract-slots,sync-shared,verify-skills,install-skills}.mjs
└─ docs/{CASE-codex-ui.md, CASE-archive-manager.md, CASE-drop-refused.md, AUDIT-2026-11.md}
```

## 边界

- 不改 DSH 本体（`app.asar`、源码、`vendor/dsh`）；
- 覆盖/替换必须带默认关闭的回退开关与本版本已验证的恢复路径；
- 注入层不承载权限、凭据、业务写操作；
- 未在真机看到行为，不写“已完成”。
