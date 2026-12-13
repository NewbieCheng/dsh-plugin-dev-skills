<!-- GENERATED from shared/ by scripts/sync-shared.mjs — edit the source, not this copy. -->

# 改完代码，怎样确认 DSH 用的是新产物？

✅ 下文 L 指 [DeepSeek Harness《开发指南》固定版本](https://github.com/deepseek-ai/deepseek-harness/blob/bb6cdc38265d7e445b9ae6e18ff025cc918a9b87/docs/development.zh.md#L1-L248)。上游命令只适用于该源码检出根目录；换版本先比对根包 scripts。独立插件与真机复验按[团队流程](official-workflow.md)操作，不要求下载整仓。

## 先选路线（团队流程第 1–4 步）

记录原窗口地址、profile、运行版、已加载插件版本及安装来源。先复现一次，写明改哪个控件、什么动作应改变、什么状态要保留。

- **独立插件或桌面安装版**：在插件源码目录读 `package.json` 的 `scripts`、`exports`、`dsh.client`。沿 `./client` 查到浏览器产物，沿 `.` 查 Host 入口。按本包锁文件和脚本安装依赖、测试、构建；例如仅在声明 `build:client` 且只改前端时运行 `pnpm run build:client`。没有此脚本就查本包构建入口，不改生成文件或安装目录。直接跳到「验证热更」。
- **官方源码或同版 fork**：改动属于工作区包、Web 壳或构建脚本才走以下源码命令。安装版能启动，不代表本地检出已具备编译条件。

## 源码首次搭建（L11–55）

用 `node -v`、`pnpm --version`、`git --version` 核对：Node 24.x ≥24.22.3 或 ≥26.13.1，pnpm 11.28.5，Git ≥2.26。pnpm 无法解析先查 Corepack，必要时 `corepack enable`。Windows 与 WSL 各自在本系统文件盘检出、安装，别共用依赖。根目录依次运行 `pnpm install`、`pnpm run typecheck`。后者通过只证明搭建通过。依赖齐备后 DevTools 前端可本地离线编译，不代表首次安装或真实 API 测试离线可用。

## 按改动选择检查（L97–145、157、163–175、183、189–191）

下表脚本均以 `pnpm run` 开头。先跑直接覆盖改动的测试，再按需加检查；提交钩子不会代跑行为测试。

| 要回答的问题 | 选择与边界 |
|---|---|
| 只查类型？ | `typecheck` 生成 Typert 元数据并检查两侧，不更新运行时 bundle。 |
| 需要可运行产物？ | `build:artifacts`。契约改动先生成 Host 元数据，再编译打包 Host、Desktop、Client，最后构建 Web。不要手动并行覆盖共享声明。 |
| 测试和脚本类型也通过了吗？ | 最新产物后跑 `build:check`；它不会补建过期声明。包源码又变了就重新构建。完整构建用 `build`，不等于测试全过。 |
| 文档或发布入口改了？ | 文档跑 `doc-sync`，仅检查代码围栏用 `doc-typecheck`；`hygiene` 消费实际包入口和声明，先跑 `build`。 |
| 真实调用测了吗？ | `test:e2e` 涉及真实服务，获准后再跑。缺 `DEEPSEEK_API_KEY` 会跳过相关套件，报告为未验。 |

## 验证热更（L131、213–224；团队流程第 4–5 步）

源码 `start:web`、`start:desktop` 复用已有产物；`dev:desktop` 先构建再启动。`pnpm run dev:web` 会构建、开服务并持续重建客户端。已有同检出服务只需监听时用 `pnpm run dev:web --no-serve`；`--skip-build` 只适用于已有可用产物。不要为验证旧窗口另起服务。

**页面还是旧的？按顺序找断点：**

1. 保存一处可撤销的文案变化。没重建先看监听范围；挂载盘丢文件事件时，源码 `dev:web` 加 `--poll`，编译器用默认 `typescript6`，否则可能只首次输出。
2. 产物变了，核对当前实例实际加载的包路径与版本。项目中源码版本领先于运行版本时，先分清链接目录和安装副本。副本未更新须经授权用插件管理器更新，按应用结果重载，不能靠反复刷新解决。
3. 原窗口未刷新就出现新文案才记热更成功；否则重建后刷新原窗口，记为手动加载。Host、清单和 Web 壳另验，不承诺状态保留。撤销探针，再测操作、切会话与停用恢复，按[验收清单](acceptance.md)记下结果。

## 构建失败先看首错（L13–15、73–93、112、131、226）

- 配置文件无法加载：排除 `NODE_OPTIONS` 禁用类型剥离。类型合并冲突：分开检查 Host、Client，不把根 solution 展平成单一程序；终端用 `pnpm exec tsc-compat`，不用裸 `tsc`。
- 内存不足：设置 `DSH_GATE_CONCURRENCY=1` 串行重试。堆快照和诊断报告可能含凭据、会话正文，不上传。
- 发布检查拒绝构建记录：停止写入产物的监听器，重新完整构建，勿手改记录。交接写清命令、失败或跳过项、实际加载证据和回退办法。
