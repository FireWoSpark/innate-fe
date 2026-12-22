# UC10 · 参考 registry：克隆 examples 仓跑 orders profile

**目标**：回答「框架仓怎么在不提交 submodule 的前提下，引用另一个仓的插件源码」——
`plugins.registry.yaml` 顶层 `references` 段怎么写、克隆脚本怎么用、`orders` profile
为什么存在、CI 怎么保证克隆一直就位。协议与打包机制本身（profile 字段、gen、静态部署）
见 [09](./09-profile-packaging-and-independent-domains.md)。

**profile**：`orders`（`plugins.registry.yaml`）

---

## 一、references schema（顶层段，不参与选包）

`plugins.registry.yaml` 顶层多了一个 `references` 段：它是指向外部 git 仓的**克隆指针**，
告诉 `scripts/clone-reference.mjs` 要克隆谁、克隆到哪。协议解析器
`parsePackagingRegistry` 静默忽略未知顶层键，所以它**不参与选包**——谁进包仍然只由
`profiles` 决定（L1 分层不变，见 [AGENTS.md](../../AGENTS.md) 架构规则 4）。

```yaml
references:
  innate-fe-examples:
    repo: https://github.com/qdriven/innate-fe-examples.git # 必填：git URL
    path: innate-fe-examples # 选填：相对仓根的目标目录，缺省 = 键名
    ref: main # 选填：分支或 tag（不支持 commit SHA），缺省 main
    depth: 1 # 选填：浅克隆深度，0 = 完整克隆，缺省 1
```

字段表：

| 字段    | 必填 | 缺省   | 语义                                                               |
| ------- | ---- | ------ | ------------------------------------------------------------------ |
| `repo`  | 必填 | —      | git URL（尾部 `.git` 有无视为等价）                                |
| `path`  | 选填 | 键名   | 相对仓根的目标目录；逃逸仓根（`../`、绝对路径）直接报错            |
| `ref`   | 选填 | `main` | 分支或 tag，**不支持 commit SHA**                                  |
| `depth` | 选填 | `1`    | 浅克隆深度；`0` = 完整克隆（此时不带 `--depth`/`--single-branch`） |

`references` 缺失或为 null → 脚本打印「没有 references 段，跳过」并 exit 0（老仓不被破坏）。

## 二、clone 脚本用法

脚本是 `scripts/clone-reference.mjs`（零依赖、bun 直跑，根 `package.json` 有别名）：

```bash
pnpm clone:reference                        # = bun scripts/clone-reference.mjs
bun scripts/clone-reference.mjs --update    # 拉最新（脏树拒绝）
bun scripts/clone-reference.mjs --check     # 只验存在，缺失 exit 1
bun scripts/clone-reference.mjs --root <dir> # 覆盖仓根（测试用）
bun scripts/clone-reference.mjs -h          # 帮助
```

**幂等**：目标已是匹配的 git 检出（`.git` 存在且 `origin` 与 `repo` 匹配）就跳过，重复跑
不重复克隆。每条结果打印 `[clone] <key>: cloned|skipped|updated → <相对路径>`。

每个目标先分类再行动：

| 状态      | 判定                                            | default      | `--update`                        | `--check`   |
| --------- | ----------------------------------------------- | ------------ | --------------------------------- | ----------- |
| `absent`  | 目录不存在                                      | 克隆         | 克隆                              | 计入缺失    |
| `empty`   | 存在但空目录                                    | 清空后重克隆 | 同左                              | 计入缺失    |
| `git`     | 含 `.git` 且 origin 与配置 repo 匹配            | 跳过         | fetch + `reset --hard FETCH_HEAD` | ok          |
| `foreign` | 非空无 `.git`，**或**有 `.git` 但 origin 不匹配 | 报错 exit 1  | 报错 exit 1                       | 报错 exit 1 |

**`foreign` 绝不 `rm` 用户内容**：报「目标目录已存在且不是本参考仓的检出，请手动移除或修正」
后退出，删不删由人决定。**`--update` 遇脏树**（克隆内 `git status --porcelain` 非空）也拒绝
该条并 exit 1——保护克隆里开发中的改动，不被 `reset --hard` 抹掉。

git 一律 `spawnSync("git", [参数数组])` 不走 shell；克隆命令是
`git clone --depth <n> --branch <ref> --single-branch <repo> <dest>`。

退出码：`0` = 全部就位/跳过；`1` = 克隆失败 / yaml 非法 / foreign / 脏树 / `--check` 缺失；
`2` = 未知 flag。

## 三、orders profile 与场景测试

```yaml
orders:
  domains:
    - id: order-admin
      from: innate-fe-examples/examples/order-admin
  iframes: []
```

`orders` 是**参考 registry 场景测试用**的 profile：它的 `from` 指向 gitignored 的克隆目录
`innate-fe-examples/`（第一节的 `references` 指针负责把它克隆出来），验证「插件源码住在
另一个仓、靠 `from` 路径接进来」这条集成链路。日常空壳构建（默认 `empty`）不碰它。

跑法：

```bash
pnpm clone:reference                          # 1. 克隆（幂等）
bun innate-fe-cli/src/index.ts gen --profile orders   # 2. 复制进 domains/ 打包面 + 写接缝
```

## 四、ci-check 接入点

`pnpm ci:check`（`scripts/ci-check.mjs`）里，克隆步骤插在**入库接缝 / lockfile 校验之后、
profile 循环之前**：orders 的源在克隆里，全新检出不先克隆，生成 `orders` 必失败。
`--fast` 也执行（profile 循环本身不受 `FAST` 影响）。

配套的两条也在门禁里：

- **scripts 单测**：`bun test scripts/`（与根 `verify:codegen` 对齐），自动覆盖
  `scripts/clone-reference.test.mjs`——纯函数 `parseReferences` / `resolveDest` /
  `classifyTarget` / `planActions` 有独立单测，不碰真实克隆目录。
- **手动同步**：`pnpm clone:reference -- --update` 拉新 examples 仓（脏树会拒绝）。

## 五、与 09 的分工

| 篇目                                                                                                 | 管什么                                                                                |
| ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| [09-profile-packaging-and-independent-domains.md](./09-profile-packaging-and-independent-domains.md) | **协议与打包机制**：profile 字段语义、gen / prepare / all、静态站部署                 |
| 本篇（10）                                                                                           | **框架 ↔ examples 集成**：`references` 指针、克隆生命周期、`orders` 场景测试、CI 接入 |

## 六、约束

- **克隆内 examples 新增的 workspace 依赖必须是框架仓已有的包**：`gen` 把 domain 复制进
  `domains/` 后自动跑的 `pnpm install` 只能链接 workspace 成员，框架没有的包装不动。
- **两套门禁交替跑时，之间要重跑对应仓的 `pnpm install`**：克隆的 examples workspace 用
  `../packages/*` 把框架 `packages/*` 拉进自己的 workspace，它的 `pnpm install` 会把框架包的
  `node_modules` 重链到克隆侧的 store；框架包随后在框架门禁里解析到两套 React（壳测试报
  `useSyncExternalStore` of null）。顺序固定为：examples 门禁 → 框架 `pnpm install --force` →
  框架 `pnpm ci:check`（普通 `pnpm install` 报「Already up to date」时不换链，要 `--force`）。
  sibling 布局（`../../framework/innate-fe` glob）存在同样的争用，只是嵌套布局下必然遇到。
- 克隆目录（`innate-fe-examples/`）**gitignored、不入库、不用 submodule**（`.gitignore` /
  `.prettierignore` / `.oxfmtignore` 都已兜底）。
- `ref` 只支持分支或 tag，不支持 commit SHA。
- 入库红线不变：`pnpm-lock.yaml` 不得有 `domains/*` importer，接缝入库的只有空壳接缝
  （`pnpm ci:check` 会拦，`orders` 跑完由门禁复位回 `empty`）。

## 相关

- [09-profile-packaging-and-independent-domains.md](./09-profile-packaging-and-independent-domains.md) —— profile 协议与打包机制
- [03-domains-in-shell.md](./03-domains-in-shell.md) —— domain 轨道与 `from` 语义
- [plugins.registry.yaml](../../plugins.registry.yaml) —— `references` 段与 `orders` profile 事实源
- [scripts/clone-reference.mjs](../../scripts/clone-reference.mjs) —— 克隆脚本；`innate-fe-cli/README.md` —— 命令与 flag 事实源
