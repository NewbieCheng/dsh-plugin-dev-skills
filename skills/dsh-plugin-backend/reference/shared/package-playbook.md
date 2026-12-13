<!-- GENERATED from shared/ by scripts/sync-shared.mjs — edit the source, not this copy. -->

# 从第一个插件到可回退的交付包

下文依据官方中文文档固定版本 `bb6cdc38265d7e445b9ae6e18ff025cc918a9b87`。行号对应所链原文；示例是本手册的最小练习，并非已验证的目标环境。一般任务无需联网。先辨别当前版本与授权范围，命令是可选路径，不是要求启动新服务或改用户环境。

## 1. 先选开发入口

依据：[官方中文 README 5–50、72–78](https://github.com/deepseek-ai/deepseek-harness/blob/bb6cdc38265d7e445b9ae6e18ff025cc918a9b87/README.zh.md#L5-L78)。DSH 是 Cordis 插件组合，预览版可能有破坏性变更。先读目标项目约束与安全提示，再选路径：

| 现在手里有什么 | 做什么 | 如何避免看错结果 |
|---|---|---|
| 已运行桌面/Web 和独立插件 | 记录原窗口、profile、包来源、当前显示的版本和工作区版本。改已有插件先复现，新包从工作区经插件管理器接入 | 不改安装本体，不启动替代页面。版本不同时先定位实际加载目录，检查链接、拷贝还是压缩包 |
| 只想单独试用 Web | 经许可可用 `npx @deepseek-ai/dsh web`；`--no-open` 不弹浏览器。默认回环端口 3080，SSH 由客户端转发 | 以启动输出为准；不是桌面当前实例，也不代表版本相同 |
| 官方源码检出 | 在检出根按锁文件准备依赖：`pnpm install` → `pnpm run build` → `pnpm dsh web`。持续开发见[构建手册](build-playbook.md) | 最后一条只运行已有产物，不重新构建。临时 overlay 练习可直接用下一节命令替代最后一步 |

## 2. 先证明能加载、能卸载

依据：[第一个插件 5–138](https://github.com/deepseek-ai/deepseek-harness/blob/bb6cdc38265d7e445b9ae6e18ff025cc918a9b87/docs/user/develop/basic/index.zh.md#L5-L138)。常规插件用命名导出；已有项目也可用默认导出对象封装 name、inject、apply。只有要对其他插件提供长期服务时才考虑继承 Service、用 static inject 和同步构造初始化。必需服务在 inject 声明，等待依赖就绪，不要在模块顶层抢跑。

**练习：仅限独立、已构建的官方源码检出。** 新建 `scratch-plugin/src/probe.ts`：

```ts
import type { Context } from '@deepseek-ai/cordis'
export const name = 'local-load-probe'
export function apply(ctx: Context) {
  ctx.effect(() => {
    console.info('[probe] ready')
    const timer = setInterval(() => console.info('[probe] tick'), 5000)
    return () => { clearInterval(timer); console.info('[probe] disposed') }
  })
}
```

再创建 `scratch-plugin/cordis.yml`。将 name 换成真实绝对路径，Windows 可用正斜杠：

```yaml
- insert:
    - id: local-load-probe
      name: '/absolute/path/to/deepseek-harness/scratch-plugin/src/probe.ts'
```

在检出根执行 `pnpm dsh web --patch ./scratch-plugin/cordis.yml`。`--patch` 不会把解析根切换到临时项目。先看 ready，再看 tick；在测试实例正常卸载后应有 disposed 且不再 tick，再启用只有一条计时链。经 ctx 托管的注册随作用域释放；原生计时器、连接等自行创建的资源要返回清理函数。不要在生产包保留心跳。Host 输出只证明模块运行，界面另按[客户端手册](client-playbook.md)查挂载。

## 3. 把实验转成可安装包

依据：[打包与安装 5–118](https://github.com/deepseek-ai/deepseek-harness/blob/bb6cdc38265d7e445b9ae6e18ff025cc918a9b87/docs/user/develop/basic/publish.zh.md#L5-L118)。把探针换成一个真实、只读、可撤销的业务动作。不要把测试机器的绝对路径发给别人。

1. **包**回答贡献什么。`package.json` 需要唯一 name、version、与产物一致的 type/main/exports、包含实际入口与 patch 的 files；声明 `"dsh":{"bundle":{"patch":"./cordis.patch.yml"}}`。独立库不声明 bundle 只装依赖，不激活。浏览器入口另配 `dsh.client` 和 `./client`，不能只发 TSX。
2. **层**回答装哪些行。沿用上面的 insert 形状，将 name 换成可解析的包名；id 是稳定的行标识，不是任意目录。bundle 的 patch 可为有序文件数组，同一层依次应用；其中相对插件路径以各 patch 文件为基准。与教学 overlay 的绝对路径分开记。
3. **profile**回答用户运行哪组包。它用 `dsh.profile.bundles` 排序，与 bundle 分开。由管理器维护，不手改用户 profile，不为排错重置。运行版必须满足 `engines.dsh`；缺失时还会检查 DSH peer。预发布版本单测安装及启动，不能照抄旧范围或靠豁免发版。
4. **依赖**：必须共享实例的 DSH 包同时列入 peerDependencies 和 devDependencies；前者对接宿主，后者供本地类型和测试。独立第三方或无状态工具进 dependencies。链接开发目录保留自己的 node_modules；从实际 importer 查更近的物理副本，不能认为写了 peer 就能消除所有重复。显式 resolve paths 走原生查找，不能单独证明实际共享，已加载模块也不会因此失效。

## 4. 先看组合，再看实际进程

依据：[安装、层序与应用参数 77–159](https://github.com/deepseek-ai/deepseek-harness/blob/bb6cdc38265d7e445b9ae6e18ff025cc918a9b87/docs/user/develop/basic/publish.zh.md#L77-L159)。以下是给开发者在全新测试 profile 手工演练的 CLI，不代替当前会话的安装授权；源码检出把 `dsh` 换为 `pnpm dsh`。先确认示例名没被使用。

```sh
dsh plugin --profile demo add ./hello-plugin
dsh --profile demo --dump-config
dsh --profile demo
```

- 在包含包目录的父目录执行。首次创建通常以 base 为起点，不代表包含完整 Web UI。只在本机检查输出，确认包层、最终行和启用状态，再查 live 注册；不要粘贴配置全文。演练结束确认后用 `dsh plugin --profile demo remove dsh-hello-plugin` 移除依赖和层，包名必须与实际清单一致。
- 低到高：有序 bundles → profile patch → home 共用 patch → 按命令行顺序的 overlays。按行覆盖，config **整值替换**。例如原值 `{limit:10, mode:'safe'}`，后层只给 `{limit:20}`，不能假定 mode 保留。需要保留就显式重述，另查 schema 默认值。配错时找最后写同一 id 的层，不先改源代码。
- 应用 flag 不是额外 patch。仅在编写可运行应用时考虑声明 `cmdlineArgs`，由提供方通过 `parseCmdline` 解析不可变参数、在 action 提供服务；消费行先注入服务再求值配置。帮助模式不提供该服务，依赖行不激活。普通业务插件不用修改启动器。

## 5. 分发与失败回退

依据：[GitHub、npm 与 tarball 161–186](https://github.com/deepseek-ai/deepseek-harness/blob/bb6cdc38265d7e445b9ae6e18ff025cc918a9b87/docs/user/develop/basic/publish.zh.md#L161-L186)。

| 分发路径 | 交付前验证 | 常见错因 |
|---|---|---|
| 本地链接 | 改一个可见标识，核实构建与当前加载路径 | 链接成功不等于会监听；本机依赖掩盖漏包 |
| 预构建 tarball / npm | 先构建，用 `pnpm pack` 检查实际包内容，在干净环境用生成的 tgz 试装；npm 发布另行授权 | files 漏 patch、入口、图标、翻译、样式或运行依赖 |
| GitHub 源码 | 固定 `github:owner/repo#完整提交哈希`；缺预编译入口时提供能脱离父仓库运行的 prepare | 不会自动跑任意 build。pnpm 10 起可能拦截 prepare；仅对已审查的精确包键请求明确构建授权。脚本可在 Agent 沙箱外运行，不允许就改发预构建包 |

团队验收：先记旧版来源与配置恢复方法。测试正常、拒绝、取消、重复启停和真实显示。新包失败先停用测试版本，经批准恢复上个可信产物，重新验证加载和用户数据；不清空用户存储。Git 推送、npm 发布、用户安装分别报告。公开仓库可加 `dsh-plugin` 话题，向官方反馈时只交脱敏最小复现。
